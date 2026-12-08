"""Router routing tables: connected routes plus an OSPF-inspired link-state model.

Modelled (teaching model, not real OSPF):
- Routers with ``routing_enabled`` form one routing domain (one area).
- Two routers are neighbours when they have interfaces in the same subnet
  that can reach each other at Layer 2 over operational links.
- The cost of an adjacency is the cost of the egress link (default 10).
- Every router runs Dijkstra over the neighbour graph (full knowledge of
  the domain, as if LSAs had flooded instantly) and installs a route to each
  remote router's connected networks via the first-hop neighbour.

Not modelled: hello/dead timers, neighbour state machine, LSA packets, DR/BDR,
areas, authentication, equal-cost multipath (ties break by router ID).
Routes are recalculated from scratch whenever the topology changes.
"""

from __future__ import annotations

import heapq
from dataclasses import dataclass
from enum import StrEnum
from ipaddress import IPv4Address, IPv4Network

from simulator.core.network import Network
from simulator.core.topology import DeviceStatus, DeviceType


class RouteSource(StrEnum):
    CONNECTED = "connected"
    LINK_STATE = "link-state"


@dataclass(frozen=True)
class Route:
    prefix: IPv4Network
    interface_id: str
    interface_name: str
    source: RouteSource
    metric: int
    next_hop: IPv4Address | None = None  # None = directly connected
    path: tuple[str, ...] = ()  # router names along the shortest path

    def describe(self) -> str:
        via = f"via {self.next_hop}" if self.next_hop else "directly connected"
        return f"{self.prefix} {via} on {self.interface_name} ({self.source}, metric {self.metric})"


@dataclass(frozen=True)
class Adjacency:
    neighbor_id: str
    local_interface_id: str
    neighbor_ip: IPv4Address
    cost: int


def _connected(network: Network, router_id: str) -> list[Route]:
    routes = []
    for port, addr in network.l3_ports(router_id):
        if network.is_operational(port.interface.id):
            routes.append(Route(addr.network, port.interface.id, port.interface.name, RouteSource.CONNECTED, 0))
    return routes


def _routers(network: Network) -> list[str]:
    return [d.id for d in network.topology.devices
            if d.type == DeviceType.ROUTER and d.status == DeviceStatus.ONLINE and d.routing_enabled]


def adjacencies(network: Network) -> dict[str, list[Adjacency]]:
    cached = network.cache.get("adjacencies")
    if cached is not None:
        return cached
    from simulator.switching.l2 import L2Success, resolve_l2  # local import avoids a cycle

    routers = _routers(network)
    result: dict[str, list[Adjacency]] = {r: [] for r in routers}
    for r in routers:
        for port, addr in network.l3_ports(r):
            if not network.is_operational(port.interface.id):
                continue
            link = network.link_of[port.interface.id]
            for other in routers:
                if other == r:
                    continue
                for oport, oaddr in network.l3_ports(other):
                    if oaddr.network != addr.network or not network.is_operational(oport.interface.id):
                        continue
                    l2 = resolve_l2(network, port, oaddr.ip)
                    if isinstance(l2, L2Success) and l2.target.interface.id == oport.interface.id:
                        result[r].append(Adjacency(other, port.interface.id, oaddr.ip, link.cost))
    network.cache["adjacencies"] = result
    return result


def _dijkstra(adj: dict[str, list[Adjacency]], source: str) -> dict[str, tuple[int, Adjacency, tuple[str, ...]]]:
    """Shortest cost to every router: (cost, first-hop adjacency, path of router ids)."""
    best: dict[str, tuple[int, Adjacency, tuple[str, ...]]] = {}
    heap: list[tuple[int, tuple[str, ...], str, Adjacency | None]] = [(0, (source,), source, None)]
    done: set[str] = set()
    while heap:
        cost, path, node, first = heapq.heappop(heap)
        if node in done:
            continue
        done.add(node)
        if first is not None:
            best[node] = (cost, first, path)
        for a in adj.get(node, []):
            if a.neighbor_id not in done:
                heapq.heappush(heap, (cost + a.cost, (*path, a.neighbor_id), a.neighbor_id, first or a))
    return best


def build_routing_table(network: Network, router_id: str) -> list[Route]:
    key = f"table:{router_id}"
    if key in network.cache:
        return network.cache[key]
    routes = _connected(network, router_id)
    device = network.devices[router_id]
    if device.routing_enabled and router_id in _routers(network):
        known = {r.prefix for r in routes}
        adj = adjacencies(network)
        names = {d.id: d.name for d in network.topology.devices}
        candidates: dict[IPv4Network, Route] = {}
        for target, (cost, first, path) in sorted(_dijkstra(adj, router_id).items()):
            for prefix_route in _connected(network, target):
                prefix = prefix_route.prefix
                if prefix in known:
                    continue
                iface = network.ports[first.local_interface_id].interface
                route = Route(prefix, iface.id, iface.name, RouteSource.LINK_STATE, cost, first.neighbor_ip,
                              tuple(names[p] for p in path))
                if prefix not in candidates or cost < candidates[prefix].metric:
                    candidates[prefix] = route
        routes.extend(candidates.values())
    routes.sort(key=lambda r: (-r.prefix.prefixlen, int(r.prefix.network_address)))
    network.cache[key] = routes
    return routes


def longest_prefix_match(routes: list[Route], destination: IPv4Address) -> Route | None:
    matches = [r for r in routes if destination in r.prefix]
    if not matches:
        return None
    return min(matches, key=lambda r: (-r.prefix.prefixlen, r.metric))


def all_tables(network: Network) -> dict[str, list[Route]]:
    return {d.id: build_routing_table(network, d.id) for d in network.topology.devices if d.type == DeviceType.ROUTER}
