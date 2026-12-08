# PakNet networking model

PakNet is a teaching model. It shows the decisions real networks make, with these simplifications.

## Packets
- ICMP echo request and reply only. Each ping is simulated instantly against the current topology.
- There are no in-flight packets: a link change only affects packets sent afterwards (no seamless rerouting).
- TTL starts at 64 (configurable) and is decremented by each router that forwards the packet.

## Hosts (PCs, servers)
- If the destination is in the host's subnet it is sent directly; otherwise to the default gateway.
- Drops: no IP, no gateway, gateway outside the subnet.

## Layer 2 switching
- Access ports belong to one VLAN (default VLAN 1). Trunks carry allowed VLANs (empty = all defined); untagged on a trunk = native VLAN 1.
- A switch forwards a VLAN only if the VLAN is defined on it. VLANs never meet at Layer 2.
- Simplified: delivery uses a breadth-first search through switches in place of ARP and flooding.
  There is **no MAC learning table and no STP**. No router-on-a-stick subinterfaces: a router uses one
  physical interface per VLAN.

## Routing (OSPF-inspired, not OSPF)
- Connected routes for every router interface with an address on an up link.
- Routers with routing enabled form one domain. Neighbours are routers with interfaces in the same subnet
  that reach each other at Layer 2. Adjacency cost = the egress link's cost (default 10).
- Each router runs Dijkstra over the neighbour graph and installs routes to remote connected networks via
  the first-hop neighbour. Lookups use longest-prefix match.
- Recalculated from scratch on every change (instant convergence).
- Not modelled: LSAs, hello/dead timers, neighbour states, areas, DR/BDR, authentication, ECMP.

## ACLs
- Ordered rules: permit/deny, protocol `ip` or `icmp`, source and destination (`any`, host, or CIDR).
- First match wins; otherwise **implicit deny**. Applied per router interface, `in` (on arrival) or `out` (before sending).
- A referenced ACL that does not exist permits everything.

## DHCP
- Pools on routers or servers: network, gateway, DNS, excluded addresses/ranges, lease table.
- The server must be in the client's VLAN (**no DHCP relay**). Lowest free address is offered; existing lease reused;
  exhausted pools return NAK. DORA is shown as four messages; no lease timers.

## Seeded network
See `backend/simulator/scenarios/pakistan.py` for every address, VLAN, link cost, ACL and pool.
