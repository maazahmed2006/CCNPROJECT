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


def _who(spec: str, anyone: str) -> str:
    return anyone if spec.strip().lower() in ("", "any") else spec


def _plain_rule(rule) -> str:
    """One ACL rule in everyday words, e.g. 'block traffic from anyone to anywhere (everyone else)'."""
    action = "allow" if rule.action == "permit" else "block"
    text = f"{action} traffic from {_who(rule.source, 'anyone')} to {_who(rule.destination, 'anywhere')}"
    return text + (f" ({rule.description})" if rule.description else "")


def _check_acl(t: _Tracer, router, acl_name: str, direction: str, iface_name: str, src, dst, ttl: int,
               **kw) -> PacketTrace | None:
    acl = next((a for a in router.acls if a.name == acl_name), None)
    decision = evaluate_acl(acl, acl_name, src, dst, "icmp")
    t.trace.acl_checks.append({"device_id": router.id, "device_name": router.name, "acl": acl_name,
                               "direction": direction, "interface": iface_name, "permitted": decision.permitted,
                               "rule_index": decision.rule_index, "rule": decision.rule_text})
    if decision.permitted:
        return None
    t.trace.denied_by = {"device_id": router.id, "acl": acl_name, "direction": direction, "interface": iface_name,
                         "rule_index": decision.rule_index, "rule": decision.rule_text}
    way = "leaving through" if direction == "out" else "arriving on"
    if decision.rule_index and acl is not None:
        why = f"Rule {decision.rule_index} says: {_plain_rule(acl.rules[decision.rule_index - 1])}."
    else:
        why = "No rule allows this traffic, so it is blocked by default."
    return t.drop(router, "acl_denied",
                  f"{router.name} has a security list called '{acl_name}' for traffic {way} {iface_name}. "
                  f"{why} The message is stopped here.", ttl, **kw)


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
        return t.drop(source, "invalid_configuration", f"{exc} Please check the address.", ttl)
    if source.status != DeviceStatus.ONLINE:
        return t.drop(source, "device_offline", f"{source.name} is switched off, so it can't send anything.", ttl)
    if source.type == DeviceType.SWITCH:
        return t.drop(source, "invalid_configuration",
                      f"{source.name} is a switch. Switches have no IP address, so they can't start a ping. "
                      f"Choose a PC, server or router instead.", ttl)

    picked = _pick_source(net, source.id, dst)
    if picked is None:
        return t.drop(source, "invalid_configuration",
                      f"{source.name} has no IP address yet, so it can't send anything. "
                      f"Give it an address, or use DHCP.", ttl)
    src_port, src_addr = picked
    trace.src_ip = str(src_addr.ip)

    if any(addr.ip == dst for _p, addr in net.l3_ports(source.id)):
        t.hop(source, HopAction.ORIGINATE, f"{source.name} sends a message to its own address ({dst}).", ttl)
        return t.deliver(src_port, "It arrives right away, because it never leaves the device.", ttl)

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
                                  f"The time limit (TTL) ran out at {current.name}. "
                                  f"The message is thrown away so it can't travel forever.",
                                  0, ingress_interface=ingress_name, link_id=link_in)
            route = longest_prefix_match(routes, dst)
            if route is None:
                prefixes = [str(r.prefix) for r in routes]
                known = ", ".join(prefixes[:4]) + (f" and {len(prefixes) - 4} more" if len(prefixes) > 4 else "")
                return t.drop(current, "no_route",
                              f"{current.name} doesn't know how to reach {dst}. "
                              f"It only knows these networks: {known or 'none'}. The message is dropped.",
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
            via = ("That network is attached to this router, so the message goes straight there."
                   if route.next_hop is None else f"The next stop is the router at {route.next_hop}.")
            if current is source:
                explanation = (f"{current.name} is a router and it starts the message. It looks up {dst} in its "
                               f"list of routes. Best match: network {route.prefix}. {via} "
                               f"It sends the message out of {egress.interface.name}.")
            else:
                explanation = (f"{current.name} is a router. It looks up {dst} in its list of routes. "
                               f"Best match: network {route.prefix}. {via} "
                               f"It sends the message out of {egress.interface.name}. "
                               f"The TTL (time limit) drops from {current_ttl + 1} to {current_ttl}.")
            t.hop(current, action, explanation, current_ttl, ingress_interface=ingress_name,
                  egress_interface=egress.interface.name, link_id=link_in, route=_route_info(route))
        else:
            # PC or server: local or remote?
            if dst in src_addr.network:
                egress, next_hop = src_port, dst
                explanation = (f"{source.name} wants to reach {dst}. That address is on its own network "
                               f"({src_addr.network}), so it sends the message straight there.")
            else:
                if not source.gateway:
                    return t.drop(source, "no_default_gateway",
                                  f"{dst} is on a different network, but {source.name} has no gateway set. "
                                  f"It doesn't know where to send the message, so the message is dropped.",
                                  current_ttl)
                try:
                    gw = parse_host(source.gateway)
                except AddressError as exc:
                    return t.drop(source, "invalid_configuration",
                                  f"{source.name}'s gateway setting is not a valid address. {exc}", current_ttl)
                if gw not in src_addr.network:
                    return t.drop(source, "invalid_configuration",
                                  f"{source.name}'s gateway ({gw}) is not on the same network as {source.name} "
                                  f"({src_addr.network}), so it can't be reached. The message is dropped.",
                                  current_ttl)
                egress, next_hop = src_port, gw
                explanation = (f"{source.name} wants to reach {dst}. That address is on a different network, "
                               f"so it hands the message to its default gateway ({gw}). "
                               f"The gateway is the router that leads out of this network.")
            t.hop(source, HopAction.ORIGINATE, explanation, current_ttl, egress_interface=egress.interface.name)

        # --- Step 2: Layer 2 delivery to the next hop on the egress segment.
        l2 = resolve_l2(net, egress, next_hop)
        if isinstance(l2, L2Failure):
            note = (" " + " ".join(l2.notes)) if l2.notes else ""
            target_dev = net.devices.get(l2.blocked_at or "") or current
            if next_hop == dst:
                what = "the destination"
            elif current.type == DeviceType.ROUTER:
                what = f"the next router ({next_hop})"
            else:
                what = f"its gateway ({next_hop})"
            return t.drop(target_dev, l2.reason, f"The message can't reach {what}. {l2.explanation}{note}",
                          current_ttl, egress_interface=egress.interface.name)
        for h in l2.hops:
            t.hop(h.switch, HopAction.SWITCH,
                  f"{h.switch.device.name} is a switch. The message comes in on {h.switch.interface.name} "
                  f"and the switch sends it out of {h.egress_interface}. "
                  f"It stays inside VLAN {h.vlan}, a separate group of devices.",
                  current_ttl, ingress_interface=h.switch.interface.name, egress_interface=h.egress_interface,
                  link_id=h.link_in, vlan=h.vlan)

        arrived = l2.target
        link_in, ingress_name, ingress_id = l2.final_link, arrived.interface.name, arrived.interface.id

        # --- Step 3: arrived at a Layer 3 device.
        if any(addr.ip == dst for _p, addr in net.l3_ports(arrived.device.id)):
            if kind == "echo-request":
                text = (f"The message has arrived at {arrived.device.name}. This is the destination, "
                        f"so the journey ends here. {arrived.device.name} will now send a reply back.")
            else:
                text = f"The reply has arrived back at {arrived.device.name}. The ping worked!"
            return t.deliver(arrived, text, current_ttl, link_id=link_in)
        if arrived.device.type != DeviceType.ROUTER:
            return t.drop(arrived.device, "destination_unreachable",
                          f"{arrived.device.name} received a message meant for {dst}, but it is not a router, "
                          f"so it can't pass it on. The message is dropped.",
                          current_ttl, ingress_interface=ingress_name, link_id=link_in)
        current = arrived.device

    return t.drop(current, "ttl_expired",
                  "The message passed through too many routers (maybe a loop). It is dropped.", 0)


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
        summary = f"{src} reached {destination_ip} and got a reply back."
    elif request.status == "dropped":
        summary = f"The message was stopped at {request.hops[-1].device_name}."
    elif reply is not None:
        summary = f"The message arrived, but the reply was stopped at {reply.hops[-1].device_name}."
    else:
        summary = "The message arrived, but no reply could be sent."
    return PingResult(sim_id, success, summary, request, reply)
