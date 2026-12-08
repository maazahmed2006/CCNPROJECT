"""Deterministic packet forwarding over a Topology.

Each call walks one packet from its source until it is delivered or dropped
and returns every decision as a ``Hop`` with a human-readable explanation.
The frontend only animates this trace; it never computes paths itself.

Packets are simulated instantly against the current topology. There are no
in-flight packets, so a link change only affects packets sent afterwards.
"""

from __future__ import annotations

import itertools
import uuid
from dataclasses import dataclass, field
from enum import StrEnum
from ipaddress import IPv4Address, IPv4Interface

from simulator.addressing.ipv4 import AddressError, parse_host
from simulator.core.network import Network, Port
from simulator.core.topology import DeviceStatus, DeviceType, Topology
from simulator.routing.table import Route, build_routing_table, longest_prefix_match
from simulator.security.acl import evaluate_acl
from simulator.switching.l2 import L2Failure, resolve_l2

DEFAULT_TTL = 64
MAX_L3_HOPS = 255


class HopAction(StrEnum):
    ORIGINATE = "originate"
    SWITCH = "switch"
    ROUTE = "route"
    DELIVER = "deliver"
    DROP = "drop"


@dataclass
class RouteInfo:
    prefix: str
    next_hop: str | None
    interface: str
    source: str
    metric: int


@dataclass
class Hop:
    seq: int
    device_id: str
    device_name: str
    action: HopAction
    explanation: str
    ttl: int
    ingress_interface: str | None = None
    egress_interface: str | None = None
    link_id: str | None = None  # link the packet arrived on (None for the first hop)
    vlan: int | None = None
    route: RouteInfo | None = None


@dataclass
class PacketTrace:
    packet_id: str
    simulation_id: str
    protocol: str
    kind: str  # "echo-request" | "echo-reply"
    src_ip: str | None
    dst_ip: str
    ttl_start: int
    status: str = "in_progress"  # delivered | dropped
    drop_reason: str | None = None
    hops: list[Hop] = field(default_factory=list)
    delivered_to: str | None = None  # device id
    acl_checks: list[dict] = field(default_factory=list)
    denied_by: dict | None = None


@dataclass
class PingResult:
    simulation_id: str
    success: bool
    summary: str
    request: PacketTrace
    reply: PacketTrace | None


class _Tracer:
    def __init__(self, trace: PacketTrace) -> None:
        self.trace = trace
        self._seq = itertools.count(1)

    def hop(self, port_or_device, action: HopAction, explanation: str, ttl: int, **kw) -> Hop:
        device = port_or_device.device if isinstance(port_or_device, Port) else port_or_device
        hop = Hop(next(self._seq), device.id, device.name, action, explanation, ttl, **kw)
        self.trace.hops.append(hop)
        return hop

    def drop(self, device, reason: str, explanation: str, ttl: int, **kw) -> PacketTrace:
        self.hop(device, HopAction.DROP, explanation, ttl, **kw)
        self.trace.status = "dropped"
        self.trace.drop_reason = reason
        return self.trace

    def deliver(self, port: Port, explanation: str, ttl: int, **kw) -> PacketTrace:
        self.hop(port, HopAction.DELIVER, explanation, ttl, ingress_interface=port.interface.name, **kw)
        self.trace.status = "delivered"
        self.trace.delivered_to = port.device.id
        return self.trace


def _route_info(route: Route) -> RouteInfo:
    return RouteInfo(str(route.prefix), str(route.next_hop) if route.next_hop else None, route.interface_name,
                     str(route.source), route.metric)


def _check_acl(t: _Tracer, router, acl_name: str, direction: str, iface_name: str, src, dst, ttl: int,
               **kw) -> PacketTrace | None:
    acl = next((a for a in router.acls if a.name == acl_name), None)
    decision = evaluate_acl(acl, acl_name, src, dst, "icmp")
    where = f"ACL '{acl_name}' {direction} on {router.name} {iface_name}"
    rule = f"rule {decision.rule_index}: {decision.rule_text}" if decision.rule_index else decision.rule_text
    t.trace.acl_checks.append({"device_id": router.id, "device_name": router.name, "acl": acl_name,
                               "direction": direction, "interface": iface_name, "permitted": decision.permitted,
                               "rule_index": decision.rule_index, "rule": decision.rule_text})
    if decision.permitted:
        return None
    t.trace.denied_by = {"device_id": router.id, "acl": acl_name, "direction": direction, "interface": iface_name,
                         "rule_index": decision.rule_index, "rule": decision.rule_text}
    return t.drop(router, "acl_denied", f"{where} denies {src} → {dst} ({rule}).", ttl, **kw)


def _pick_source(net: Network, device_id: str, dst: IPv4Address) -> tuple[Port, IPv4Interface] | None:
    ports = net.l3_ports(device_id)
    for port, addr in ports:
        if dst in addr.network:
            return port, addr
    return ports[0] if ports else None


def simulate_packet(
    topology: Topology,
    source_device_id: str,
    destination_ip: str,
    *,
    ttl: int = DEFAULT_TTL,
    kind: str = "echo-request",
    simulation_id: str | None = None,
    network: Network | None = None,
) -> PacketTrace:
    net = network or Network(topology)
    sim_id = simulation_id or uuid.uuid4().hex[:12]
    trace = PacketTrace(uuid.uuid4().hex[:12], sim_id, "icmp", kind, None, destination_ip, ttl)
    t = _Tracer(trace)

    source = net.devices.get(source_device_id)
    if source is None:
        raise ValueError(f"Unknown source device '{source_device_id}'.")
    try:
        dst = parse_host(destination_ip)
    except AddressError as exc:
        return t.drop(source, "invalid_configuration", str(exc), ttl)
    if source.status != DeviceStatus.ONLINE:
        return t.drop(source, "device_offline", f"{source.name} is offline and cannot send packets.", ttl)
    if source.type == DeviceType.SWITCH:
        return t.drop(source, "invalid_configuration",
                      f"{source.name} is a Layer 2 switch with no IP address; send from a PC, server or router.", ttl)

    picked = _pick_source(net, source.id, dst)
    if picked is None:
        return t.drop(source, "invalid_configuration", f"{source.name} has no valid IP address configured.", ttl)
    src_port, src_addr = picked
    trace.src_ip = str(src_addr.ip)

    if any(addr.ip == dst for _p, addr in net.l3_ports(source.id)):
        t.hop(source, HopAction.ORIGINATE, f"{source.name} creates an ICMP {kind} to its own address.", ttl)
        return t.deliver(src_port, f"{dst} is local to {source.name} (loopback).", ttl)

    # --- Step 1: the originating host or router decides where to send the packet.
    current = source
    current_ttl = ttl
    link_in: str | None = None
    ingress_name: str | None = None
    ingress_id: str | None = None

    for _ in range(MAX_L3_HOPS):
        if current.type == DeviceType.ROUTER:
            routes = build_routing_table(net, current.id)
            if current is not source and ingress_id:
                ingress_iface = net.ports[ingress_id].interface
                if ingress_iface.acl_in:
                    denied = _check_acl(t, current, ingress_iface.acl_in, "in", ingress_iface.name, src_addr.ip, dst,
                                        current_ttl, ingress_interface=ingress_name, link_id=link_in)
                    if denied:
                        return denied
            if current is not source:
                current_ttl -= 1
                if current_ttl <= 0:
                    return t.drop(current, "ttl_expired",
                                  f"TTL reached 0 at {current.name}; the packet is discarded (ICMP time exceeded).",
                                  0, ingress_interface=ingress_name, link_id=link_in)
            route = longest_prefix_match(routes, dst)
            if route is None:
                known = ", ".join(str(r.prefix) for r in routes) or "none"
                return t.drop(current, "no_route",
                              f"{current.name} has no route to {dst}. Known networks: {known}.",
                              current_ttl, ingress_interface=ingress_name, link_id=link_in)
            egress = net.ports[route.interface_id]
            next_hop = route.next_hop or dst
            if egress.interface.acl_out:
                denied = _check_acl(t, current, egress.interface.acl_out, "out", egress.interface.name, src_addr.ip,
                                    dst, current_ttl, ingress_interface=ingress_name, link_id=link_in,
                                    route=_route_info(route))
                if denied:
                    return denied
            action = HopAction.ORIGINATE if current is source else HopAction.ROUTE
            explanation = (
                f"{current.name} looks up {dst}: longest-prefix match is {route.prefix} "
                f"({'directly connected' if route.next_hop is None else f'next hop {route.next_hop}'}). "
                f"Forwarding out {egress.interface.name}"
                + ("" if current is source else f", TTL {current_ttl + 1} → {current_ttl}") + "."
            )
            t.hop(current, action, explanation, current_ttl, ingress_interface=ingress_name,
                  egress_interface=egress.interface.name, link_id=link_in, route=_route_info(route))
        else:
            # PC or server: local or remote?
            if dst in src_addr.network:
                egress, next_hop = src_port, dst
                explanation = (f"{source.name} ({src_addr}) sees {dst} is in its own subnet {src_addr.network}, "
                               f"so it sends directly on the local network.")
            else:
                if not source.gateway:
                    return t.drop(source, "no_default_gateway",
                                  f"{dst} is outside {source.name}'s subnet {src_addr.network} and no default "
                                  f"gateway is configured.", current_ttl)
                try:
                    gw = parse_host(source.gateway)
                except AddressError as exc:
                    return t.drop(source, "invalid_configuration", f"{source.name}: {exc}", current_ttl)
                if gw not in src_addr.network:
                    return t.drop(source, "invalid_configuration",
                                  f"{source.name}'s gateway {gw} is not in its subnet {src_addr.network}.",
                                  current_ttl)
                egress, next_hop = src_port, gw
                explanation = (f"{source.name} ({src_addr}) sees {dst} is outside {src_addr.network}, "
                               f"so it sends the packet to its default gateway {gw}.")
            t.hop(source, HopAction.ORIGINATE, explanation, current_ttl, egress_interface=egress.interface.name)

        # --- Step 2: Layer 2 delivery to the next hop on the egress segment.
        l2 = resolve_l2(net, egress, next_hop)
        if isinstance(l2, L2Failure):
            note = (" " + " ".join(l2.notes)) if l2.notes else ""
            target_dev = net.devices.get(l2.blocked_at or "") or current
            what = "destination" if next_hop == dst else f"next hop {next_hop}"
            return t.drop(target_dev, l2.reason, f"Cannot reach {what}: {l2.explanation}{note}", current_ttl,
                          egress_interface=egress.interface.name)
        for h in l2.hops:
            t.hop(h.switch, HopAction.SWITCH,
                  f"{h.switch.device.name} receives the frame on {h.switch.interface.name} in VLAN {h.vlan} "
                  f"and forwards it out {h.egress_interface}.",
                  current_ttl, ingress_interface=h.switch.interface.name, egress_interface=h.egress_interface,
                  link_id=h.link_in, vlan=h.vlan)

        arrived = l2.target
        link_in, ingress_name, ingress_id = l2.final_link, arrived.interface.name, arrived.interface.id

        # --- Step 3: arrived at a Layer 3 device.
        if any(addr.ip == dst for _p, addr in net.l3_ports(arrived.device.id)):
            return t.deliver(arrived, f"{arrived.device.name} owns {dst}; the ICMP {kind} is delivered.",
                             current_ttl, link_id=link_in)
        if arrived.device.type != DeviceType.ROUTER:
            return t.drop(arrived.device, "destination_unreachable",
                          f"{arrived.device.name} received a packet for {dst} but is not a router, so it "
                          f"does not forward it.", current_ttl, ingress_interface=ingress_name, link_id=link_in)
        current = arrived.device

    return t.drop(current, "ttl_expired", "Hop limit exceeded (possible routing loop).", 0)


def simulate_ping(topology: Topology, source_device_id: str, destination_ip: str, *, ttl: int = DEFAULT_TTL) -> PingResult:
    net = Network(topology)
    sim_id = uuid.uuid4().hex[:12]
    request = simulate_packet(topology, source_device_id, destination_ip, ttl=ttl, simulation_id=sim_id, network=net)
    reply = None
    if request.status == "delivered" and request.delivered_to and request.src_ip:
        reply = simulate_packet(topology, request.delivered_to, request.src_ip, ttl=ttl, kind="echo-reply",
                                simulation_id=sim_id, network=net)
        # The reply must come from the address that was pinged.
        reply.src_ip = destination_ip
    success = request.status == "delivered" and reply is not None and reply.status == "delivered"
    src = net.devices[source_device_id].name
    if success:
        summary = f"Reply from {destination_ip}: {src} reached it in {len(request.hops) - 1} hop(s)."
    elif request.status == "dropped":
        summary = f"Request dropped: {request.drop_reason}."
    else:
        summary = f"Request delivered but the reply was dropped: {reply.drop_reason if reply else 'unknown'}."
    return PingResult(sim_id, success, summary, request, reply)
