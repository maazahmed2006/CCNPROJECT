# PakNet: Complete Project Guide

**PakNet: Pakistan Disaster Response & Emergency Communication Network Simulator**
Computer Communication Networks (CCN) semester project.

This guide explains what the project is, how it works, every feature, and how to rebuild the
same network in **Cisco Packet Tracer** step by step. All data is fictional; nothing connects to
real government or emergency infrastructure.

---

## 1. What the project is

PakNet is a web-based network simulator, a simplified Packet Tracer. Its scenario is an emergency
communication network for four cities:

| Site | Role |
|---|---|
| Islamabad | Central Disaster Management Headquarters; hosts the emergency server `10.10.50.10` |
| Muzaffarabad | Regional Emergency Response Centre |
| Abbottabad | Regional Emergency Response Centre |
| Gilgit | Regional Emergency Response Centre |

Each city has departments separated into VLANs:

| VLAN | Department |
|---|---|
| 10 | Police |
| 20 | Rescue |
| 30 | Medical |
| 40 | Administration |
| 50 | Servers |

In the web app a user can draw a network, configure IPs, VLANs, ACLs and DHCP, send pings,
break WAN links and watch the network recover. The **Python backend calculates every decision**
(subnet check, gateway, VLAN path, route lookup, ACL, TTL). The browser only animates the result
the backend returns; it never invents a path.

### Questions the project answers
- How does a PC decide whether a destination is local or remote?
- Why does it send a packet to its default gateway?
- How does a router choose a route (longest-prefix match, link cost)?
- What happens when a WAN link fails, and how is the backup path found?
- Why can two devices in different VLANs not talk directly?
- Why did an ACL block a packet, and which rule did it?
- How does DHCP hand out an address (Discover, Offer, Request, Acknowledge)?

---

## 2. Technology and architecture

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, React Flow (`@xyflow/react`), Zustand, Recharts | Topology canvas, editors, packet animation, dashboard |
| API | Python, FastAPI, Pydantic | REST endpoints under `/api/v1`, validation |
| Simulation engine | Pure Python (`ipaddress` module) | All networking logic; no web or database code |
| Storage | SQLite via SQLAlchemy | Saved projects (topology stored as JSON) |
| Tests | Pytest (60 tests), Vitest + React Testing Library (36 tests) | Engine, API, scenarios, UI logic |

```
Browser (React)  ──HTTP JSON──►  FastAPI (/api/v1)  ──►  simulator/ (engine)
   draws + animates                validates               computes paths, routes,
                                   + saves (SQLite)        ACLs, DHCP, traces
```

Backend folders (`backend/simulator/`):

| Folder | What it does |
|---|---|
| `core/` | Device, interface, link and topology models; structural checks; configuration analysis |
| `addressing/` | IPv4 parsing, subnet, broadcast and host range |
| `switching/` | Layer 2 forwarding with VLANs (access and trunk ports) |
| `routing/` | Connected routes, OSPF-style link-state routing with Dijkstra, longest-prefix match |
| `security/` | Ordered ACL evaluation |
| `services/` | DHCP pools, leases, DORA |
| `packets/` | Packet forwarding engine producing the hop-by-hop trace |
| `scenarios/` | Seeded Pakistan network and the 8 guided scenarios |

---

## 3. Features

### Topology editor
- Add routers, switches, PCs and servers (drag from the palette or click).
- Drag between devices to link them; the first free port on each side is used.
- Select, move, delete; box select; zoom, pan, fit; minimap.
- Undo/redo, Ctrl+S save, JSON export/import, unsaved-changes badge.
- Projects are saved in the backend and the last project reopens on refresh.

### Device configuration
- **PC / server:** IP address with prefix (`10.20.20.10/24` or `10.20.20.10 255.255.255.0`), default gateway, or **Get address by DHCP**.
- **Router:** IP per interface, link-state routing on/off, routing table view, ACLs (inbound/outbound per interface), DHCP pools.
- **Switch:** VLAN list (one-click PakNet department VLANs), each port as access (one VLAN) or trunk (allowed VLAN list).
- **Link:** up/down state and routing cost (lower is preferred).
- Each IP shows its network, mask, broadcast and usable host range.

### Live configuration checks
Errors and warnings appear as you type. Clicking one selects the device or link it refers to:
invalid IP, network/broadcast address used as a host, duplicate IP, overlapping subnets on a
router, linked routers in different subnets, IP on a switch port, undefined VLAN, access/trunk
mismatch, missing or wrong gateway.

### Packet simulation (ping)
- Echo request and echo reply, each traced hop by hop.
- Each hop shows the device, action (originate, switch, route, deliver, drop), TTL, in/out interface, VLAN, the route used and a written explanation.
- Playback controls: play, pause, step; the path lights up on the canvas with a moving packet dot.
- Drop reasons: no default gateway, no route, destination unreachable, link down, interface down, VLAN isolation, ACL denied, TTL expired, device offline, invalid configuration.

### Routing and failover
- Routers find neighbours, run Dijkstra on link costs and install routes.
- Taking a link down recalculates all routes and logs each router's old and new route; the next ping uses the new path.

### ACLs and DHCP
- ACL rules: `permit|deny ip|icmp <source> <destination> # description`. First match wins; unmatched traffic is denied. A denied packet shows the router, ACL, rule and direction.
- DHCP: pools with network, gateway, DNS and excluded ranges; lease table; pool exhaustion; DORA steps shown.

### Guided scenarios and dashboard
- **Load Pakistan network** creates a saved project with the full four-city network.
- 8 guided scenarios run on the same engine (section 7).
- Dashboard: network health, sites that can reach the server, packets sent/delivered/dropped, drop reasons chart and an ordered event log (click a ping to replay it).

---

## 4. Network design

### 4.1 Devices (19 total)

| Site | Router | Switch | End devices |
|---|---|---|---|
| Islamabad | R-ISB | SW-ISB | PC-ISB-Police, PC-ISB-Admin, SRV-ISB-Emergency |
| Muzaffarabad | R-MZD | SW-MZD | PC-MZD-Police, PC-MZD-Rescue |
| Abbottabad | R-ABT | SW-ABT | PC-ABT-Rescue, PC-ABT-Medical |
| Gilgit | R-GLT | SW-GLT | PC-GLT-Rescue (DHCP), PC-GLT-Police |

### 4.2 Addressing plan

Site ranges: Islamabad `10.10.0.0/16`, Muzaffarabad `10.20.0.0/16`, Abbottabad `10.30.0.0/16`,
Gilgit `10.40.0.0/16`. Each department is a /24 where the third octet is the VLAN ID.
The router (gateway) is always `.1`.

| Site | VLAN | Subnet | Gateway (router) | End device | IP |
|---|---|---|---|---|---|
| Islamabad | 10 Police | 10.10.10.0/24 | 10.10.10.1 | PC-ISB-Police | 10.10.10.10 |
| Islamabad | 40 Admin | 10.10.40.0/24 | 10.10.40.1 | PC-ISB-Admin | 10.10.40.10 |
| Islamabad | 50 Servers | 10.10.50.0/24 | 10.10.50.1 | SRV-ISB-Emergency | 10.10.50.10 |
| Muzaffarabad | 10 Police | 10.20.10.0/24 | 10.20.10.1 | PC-MZD-Police | 10.20.10.10 |
| Muzaffarabad | 20 Rescue | 10.20.20.0/24 | 10.20.20.1 | PC-MZD-Rescue | 10.20.20.10 |
| Abbottabad | 20 Rescue | 10.30.20.0/24 | 10.30.20.1 | PC-ABT-Rescue | 10.30.20.10 |
| Abbottabad | 30 Medical | 10.30.30.0/24 | 10.30.30.1 | PC-ABT-Medical | 10.30.30.10 |
| Gilgit | 20 Rescue | 10.40.20.0/24 | 10.40.20.1 | PC-GLT-Rescue | DHCP (gets 10.40.20.100) |
| Gilgit | 10 Police | 10.40.10.0/24 | 10.40.10.1 | PC-GLT-Police | 10.40.10.10 |

All masks are `255.255.255.0`. The server's DNS option given by DHCP is `10.10.50.10`.

### 4.3 WAN links (point-to-point /30, mask 255.255.255.252)

| Link | End A | End B | Subnet | Cost | Purpose |
|---|---|---|---|---|---|
| ISB–MZD | R-ISB 10.255.0.1 | R-MZD 10.255.0.2 | 10.255.0.0/30 | 10 | Muzaffarabad primary |
| ISB–ABT | R-ISB 10.255.0.5 | R-ABT 10.255.0.6 | 10.255.0.4/30 | 10 | Abbottabad primary |
| MZD–ABT | R-MZD 10.255.0.9 | R-ABT 10.255.0.10 | 10.255.0.8/30 | 15 | Muzaffarabad backup |
| ABT–GLT | R-ABT 10.255.0.13 | R-GLT 10.255.0.14 | 10.255.0.12/30 | 10 | Gilgit primary |
| MZD–GLT | R-MZD 10.255.0.17 | R-GLT 10.255.0.18 | 10.255.0.16/30 | 30 | Gilgit backup |

```
               R-GLT (Gilgit)
           10 /            \ 30
     R-ABT ─────── 15 ─────── R-MZD
   (Abbottabad)            (Muzaffarabad)
           10 \            / 10
               R-ISB (Islamabad HQ) ── SRV 10.10.50.10
```

Best paths to the Islamabad server (sum of costs):
- Muzaffarabad: direct = **10** (primary); via Abbottabad = 15 + 10 = 25 (backup).
- Abbottabad: direct = **10**.
- Gilgit: via Abbottabad = 10 + 10 = **20** (primary); via Muzaffarabad = 30 + 10 = 40 (backup).

### 4.4 Security policy (ACL `SERVER-ACCESS` on R-ISB)

Applied **outbound** on R-ISB's server-VLAN interface (traffic going to the server):

| # | Action | Source | Meaning |
|---|---|---|---|
| 1 | permit | 10.10.40.0/24 | Islamabad Administration |
| 2 | permit | 10.20.20.0/24 | Muzaffarabad Rescue |
| 3 | permit | 10.30.20.0/24 | Abbottabad Rescue |
| 4 | permit | 10.30.30.0/24 | Abbottabad Medical |
| 5 | permit | 10.40.20.0/24 | Gilgit Rescue |
| 6 | deny | any | Everyone else (all Police subnets) |

### 4.5 DHCP (on R-GLT)

Pool `GLT-RESCUE`: network 10.40.20.0/24, default gateway 10.40.20.1, DNS 10.10.50.10,
excluded 10.40.20.1 – 10.40.20.99. The first client gets **10.40.20.100**.

---

## 5. Rebuilding the network in Cisco Packet Tracer

PakNet's simulator uses one router interface per VLAN. Packet Tracer needs real hardware port
names, so this section uses the following models and port plan.

### 5.1 Devices to place

| Device | Packet Tracer model | Extra modules |
|---|---|---|
| R-ISB | 2911 router | 1 × HWIC-2T (slot 0) |
| R-MZD, R-ABT | 2911 router | 2 × HWIC-2T (slots 0 and 1) |
| R-GLT | 2911 router | 1 × HWIC-2T (slot 0) |
| SW-ISB, SW-MZD, SW-ABT, SW-GLT | 2960-24TT switch | none |
| PCs | PC-PT | none |
| SRV-ISB-Emergency | Server-PT | none |

To add a module: click the router → **Physical** tab → turn the power off → drag **HWIC-2T** into an
empty slot → turn the power on.

### 5.2 Port and cable plan

**Router LAN ports** (copper straight-through cable to the switch):

| Router | Port | IP | VLAN | Connects to |
|---|---|---|---|---|
| R-ISB | G0/0 | 10.10.10.1/24 | 10 | SW-ISB Fa0/21 |
| R-ISB | G0/1 | 10.10.40.1/24 | 40 | SW-ISB Fa0/22 |
| R-ISB | G0/2 | 10.10.50.1/24 | 50 | SW-ISB Fa0/23 |
| R-MZD | G0/0 | 10.20.10.1/24 | 10 | SW-MZD Fa0/21 |
| R-MZD | G0/1 | 10.20.20.1/24 | 20 | SW-MZD Fa0/22 |
| R-ABT | G0/0 | 10.30.20.1/24 | 20 | SW-ABT Fa0/21 |
| R-ABT | G0/1 | 10.30.30.1/24 | 30 | SW-ABT Fa0/22 |
| R-GLT | G0/0 | 10.40.20.1/24 | 20 | SW-GLT Fa0/21 |
| R-GLT | G0/1 | 10.40.10.1/24 | 10 | SW-GLT Fa0/22 |

**End devices** (copper straight-through to the switch):

| Device | Switch port | VLAN |
|---|---|---|
| PC-ISB-Police | SW-ISB Fa0/1 | 10 |
| PC-ISB-Admin | SW-ISB Fa0/2 | 40 |
| SRV-ISB-Emergency | SW-ISB Fa0/3 | 50 |
| PC-MZD-Police | SW-MZD Fa0/1 | 10 |
| PC-MZD-Rescue | SW-MZD Fa0/2 | 20 |
| PC-ABT-Rescue | SW-ABT Fa0/1 | 20 |
| PC-ABT-Medical | SW-ABT Fa0/2 | 30 |
| PC-GLT-Rescue | SW-GLT Fa0/1 | 20 |
| PC-GLT-Police | SW-GLT Fa0/2 | 10 |

**WAN links** (use the **Serial DCE** cable and click the DCE end, End A, first):

| Link | End A (DCE, sets clock) | End B | Cost |
|---|---|---|---|
| ISB–MZD | R-ISB S0/0/0 10.255.0.1 | R-MZD S0/0/0 10.255.0.2 | 10 |
| ISB–ABT | R-ISB S0/0/1 10.255.0.5 | R-ABT S0/0/0 10.255.0.6 | 10 |
| MZD–ABT | R-MZD S0/0/1 10.255.0.9 | R-ABT S0/0/1 10.255.0.10 | 15 |
| ABT–GLT | R-ABT S0/1/0 10.255.0.13 | R-GLT S0/0/0 10.255.0.14 | 10 |
| MZD–GLT | R-MZD S0/1/0 10.255.0.17 | R-GLT S0/0/1 10.255.0.18 | 30 |

### 5.3 Switch configuration

Run on each switch (CLI tab → `enable` → `configure terminal`).

**SW-ISB**
```
hostname SW-ISB
vlan 10
 name Police
vlan 40
 name Administration
vlan 50
 name Servers
exit
interface range fa0/1 , fa0/21
 switchport mode access
 switchport access vlan 10
interface range fa0/2 , fa0/22
 switchport mode access
 switchport access vlan 40
interface range fa0/3 , fa0/23
 switchport mode access
 switchport access vlan 50
end
write memory
```

**SW-MZD**
```
hostname SW-MZD
vlan 10
 name Police
vlan 20
 name Rescue
exit
interface range fa0/1 , fa0/21
 switchport mode access
 switchport access vlan 10
interface range fa0/2 , fa0/22
 switchport mode access
 switchport access vlan 20
end
write memory
```

**SW-ABT**
```
hostname SW-ABT
vlan 20
 name Rescue
vlan 30
 name Medical
exit
interface range fa0/1 , fa0/21
 switchport mode access
 switchport access vlan 20
interface range fa0/2 , fa0/22
 switchport mode access
 switchport access vlan 30
end
write memory
```

**SW-GLT**
```
hostname SW-GLT
vlan 20
 name Rescue
vlan 10
 name Police
exit
interface range fa0/1 , fa0/21
 switchport mode access
 switchport access vlan 20
interface range fa0/2 , fa0/22
 switchport mode access
 switchport access vlan 10
end
write memory
```

### 5.4 Router configuration

OSPF is used as the real-world equivalent of PakNet's link-state routing. Link costs are set
with `ip ospf cost` on **both** ends of each WAN link.

**R-ISB**
```
enable
configure terminal
hostname R-ISB
interface g0/0
 description Police VLAN 10
 ip address 10.10.10.1 255.255.255.0
 no shutdown
interface g0/1
 description Administration VLAN 40
 ip address 10.10.40.1 255.255.255.0
 no shutdown
interface g0/2
 description Servers VLAN 50
 ip address 10.10.50.1 255.255.255.0
 no shutdown
interface s0/0/0
 description WAN to R-MZD
 ip address 10.255.0.1 255.255.255.252
 clock rate 64000
 ip ospf cost 10
 no shutdown
interface s0/0/1
 description WAN to R-ABT
 ip address 10.255.0.5 255.255.255.252
 clock rate 64000
 ip ospf cost 10
 no shutdown
exit
ip access-list extended SERVER-ACCESS
 remark Islamabad Administration
 permit ip 10.10.40.0 0.0.0.255 any
 remark Muzaffarabad Rescue
 permit ip 10.20.20.0 0.0.0.255 any
 remark Abbottabad Rescue
 permit ip 10.30.20.0 0.0.0.255 any
 remark Abbottabad Medical
 permit ip 10.30.30.0 0.0.0.255 any
 remark Gilgit Rescue
 permit ip 10.40.20.0 0.0.0.255 any
 deny ip any any
exit
interface g0/2
 ip access-group SERVER-ACCESS out
exit
router ospf 1
 router-id 1.1.1.1
 network 10.0.0.0 0.255.255.255 area 0
 passive-interface g0/0
 passive-interface g0/1
 passive-interface g0/2
end
write memory
```

**R-MZD**
```
enable
configure terminal
hostname R-MZD
interface g0/0
 description Police VLAN 10
 ip address 10.20.10.1 255.255.255.0
 no shutdown
interface g0/1
 description Rescue VLAN 20
 ip address 10.20.20.1 255.255.255.0
 no shutdown
interface s0/0/0
 description WAN to R-ISB
 ip address 10.255.0.2 255.255.255.252
 ip ospf cost 10
 no shutdown
interface s0/0/1
 description WAN to R-ABT (backup)
 ip address 10.255.0.9 255.255.255.252
 clock rate 64000
 ip ospf cost 15
 no shutdown
interface s0/1/0
 description WAN to R-GLT (Gilgit backup)
 ip address 10.255.0.17 255.255.255.252
 clock rate 64000
 ip ospf cost 30
 no shutdown
exit
router ospf 1
 router-id 2.2.2.2
 network 10.0.0.0 0.255.255.255 area 0
 passive-interface g0/0
 passive-interface g0/1
end
write memory
```

**R-ABT**
```
enable
configure terminal
hostname R-ABT
interface g0/0
 description Rescue VLAN 20
 ip address 10.30.20.1 255.255.255.0
 no shutdown
interface g0/1
 description Medical VLAN 30
 ip address 10.30.30.1 255.255.255.0
 no shutdown
interface s0/0/0
 description WAN to R-ISB
 ip address 10.255.0.6 255.255.255.252
 ip ospf cost 10
 no shutdown
interface s0/0/1
 description WAN to R-MZD
 ip address 10.255.0.10 255.255.255.252
 ip ospf cost 15
 no shutdown
interface s0/1/0
 description WAN to R-GLT
 ip address 10.255.0.13 255.255.255.252
 clock rate 64000
 ip ospf cost 10
 no shutdown
exit
router ospf 1
 router-id 3.3.3.3
 network 10.0.0.0 0.255.255.255 area 0
 passive-interface g0/0
 passive-interface g0/1
end
write memory
```

**R-GLT**
```
enable
configure terminal
hostname R-GLT
interface g0/0
 description Rescue VLAN 20 (DHCP)
 ip address 10.40.20.1 255.255.255.0
 no shutdown
interface g0/1
 description Police VLAN 10
 ip address 10.40.10.1 255.255.255.0
 no shutdown
interface s0/0/0
 description WAN to R-ABT (primary)
 ip address 10.255.0.14 255.255.255.252
 ip ospf cost 10
 no shutdown
interface s0/0/1
 description WAN to R-MZD (backup)
 ip address 10.255.0.18 255.255.255.252
 ip ospf cost 30
 no shutdown
exit
ip dhcp excluded-address 10.40.20.1 10.40.20.99
ip dhcp pool GLT-RESCUE
 network 10.40.20.0 255.255.255.0
 default-router 10.40.20.1
 dns-server 10.10.50.10
exit
router ospf 1
 router-id 4.4.4.4
 network 10.0.0.0 0.255.255.255 area 0
 passive-interface g0/0
 passive-interface g0/1
end
write memory
```

If Packet Tracer says `clock rate` is not allowed, that end is DCE-less; move the command to the
other end of the same cable (check with `show controllers s0/0/0`).

### 5.5 End devices

For each PC: click it → **Desktop** → **IP Configuration** → **Static**, then enter the IP, mask
`255.255.255.0` and default gateway from the table in 4.2. For **PC-GLT-Rescue** choose **DHCP**;
it should receive 10.40.20.100.

For **SRV-ISB-Emergency**: IP 10.10.50.10, mask 255.255.255.0, gateway 10.10.50.1, DNS 10.10.50.10.
Optional: **Services** → HTTP on, DNS on with a record `emergency.paknet` → 10.10.50.10.

### 5.6 Verification commands

| Command | Where | What to check |
|---|---|---|
| `show vlan brief` | switches | Ports are in the right VLANs |
| `show ip interface brief` | routers | All used interfaces are `up/up` |
| `show ip ospf neighbor` | routers | ISB has 2, MZD 3, ABT 3, GLT 2 neighbours in FULL state |
| `show ip route` | routers | `O` routes to every remote subnet |
| `show access-lists` | R-ISB | Match counters increase when you ping the server |
| `show ip dhcp binding` | R-GLT | Lease 10.40.20.100 |
| `ping` / `tracert` | PC Command Prompt | Reachability and the path taken |

---

## 6. How a packet travels (the explanation to give)

Example: PC-MZD-Rescue (10.20.20.10) pings the server 10.10.50.10.

1. **PC decision:** 10.10.50.10 is not in 10.20.20.0/24, so the PC sends the packet to its default gateway 10.20.20.1.
2. **Switch (SW-MZD):** the frame enters Fa0/2 in VLAN 20 and is forwarded only to ports in VLAN 20, reaching R-MZD G0/1.
3. **R-MZD:** looks up 10.10.50.10. The longest match is 10.10.50.0/24 via 10.255.0.1 (R-ISB), cost 10. TTL 64 → 63.
4. **R-ISB:** 10.10.50.0/24 is directly connected on G0/2. Before sending, ACL `SERVER-ACCESS out` is checked: source 10.20.20.10 matches rule 2 (permit). TTL 63 → 62.
5. **SW-ISB:** forwards in VLAN 50 to the server.
6. **Server:** delivers and sends the echo reply back the same way.

If the PC were a Police PC (10.20.10.10), step 4 would match rule 6 (deny any) and the packet
would be dropped at R-ISB with "ACL denied".

---

## 7. The 8 guided scenarios (web app and Packet Tracer)

| # | Scenario | In PakNet | In Packet Tracer | Expected result |
|---|---|---|---|---|
| 1 | Inter-city communication | Run scenario 1 | PC-MZD-Rescue: `ping 10.10.50.10`, `tracert 10.10.50.10` | Success; path R-MZD → R-ISB |
| 2 | VLAN isolation | Run scenario 2 | Set PC-MZD-Rescue to 10.20.10.50/24, gateway 10.20.10.1 (it stays in VLAN 20). Ping 10.20.10.10 | Fails: same subnet but different VLAN, ARP never reaches Police |
| 3 | Inter-VLAN routing | Run scenario 3 | Restore PC-MZD-Rescue. From PC-MZD-Police ping 10.20.20.10 | Success through R-MZD |
| 4 | ACL denial | Run scenario 4 | PC-MZD-Police ping 10.10.50.10 (denied), PC-MZD-Rescue ping (allowed). `show access-lists` on R-ISB | Police blocked ("Destination host unreachable"), Rescue works |
| 5 | DHCP | Run scenario 5 | PC-GLT-Rescue → IP Configuration → DHCP; then ping 10.10.50.10 | Gets 10.40.20.100; ping works |
| 6 | WAN failover | Run scenario 6 | `tracert` from PC-MZD-Rescue, then on R-ISB `interface s0/0/0` → `shutdown`, wait for OSPF, `tracert` again | Path changes from R-MZD → R-ISB to R-MZD → R-ABT → R-ISB |
| 7 | No available route | Run scenario 7 | Shut R-GLT s0/0/0 and s0/0/1. PC-GLT-Rescue ping 10.10.50.10 | Fails: R-GLT has no route |
| 8 | Link restoration | Run scenario 8 | `no shutdown` on R-GLT s0/0/0, wait for OSPF | Routes return, ping works again |

In Packet Tracer, use **Simulation** mode with the event filter set to ICMP (and DHCP for scenario 5)
to watch packets hop by hop, which mirrors PakNet's trace panel.

---

## 8. Differences between PakNet and Packet Tracer

PakNet is a teaching model. These are deliberate simplifications (full list in `docs/networking-model.md`):

| Topic | PakNet | Real devices / Packet Tracer |
|---|---|---|
| Routing | Dijkstra on link costs, instant convergence | OSPF with hello/dead timers, LSAs, neighbour states; convergence takes seconds |
| OSPF metric | Sum of WAN link costs | Also adds the cost of the destination LAN interface (usually +1); the chosen paths are the same |
| Layer 2 | VLAN-aware path search | Real ARP, MAC address tables, STP |
| Inter-VLAN | One router interface per VLAN | Same here; router-on-a-stick (subinterfaces + trunk) is not simulated |
| DHCP | Server must be in the client's VLAN | Same unless `ip helper-address` relay is configured |
| Packets | Only ICMP ping; simulated instantly | Many protocols; packets in flight during a failure may be lost |
| Interface names | Gi0/2…, Se0/0… | G0/0…, S0/0/0… (mapped in section 5.2) |

---

## 9. Running the web app

```powershell
# Terminal 1: backend
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 2: frontend
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. To run the backend on another port (for example 8080), set
`$env:PAKNET_BACKEND_URL = "http://127.0.0.1:8080"` in the frontend terminal before `npm run dev`.

Demo order: **Load Pakistan network** → run scenarios 1–8 → open **Dashboard & events**.

Tests: `pytest` in `backend`, `npm test` and `npm run build` in `frontend`.

---

## 10. Future work

- UI polish and more features (live event streaming over WebSockets, HTTP/DNS services, router-on-a-stick, DHCP relay, MAC tables).
- Scale from four cities to a nationwide emergency network (provincial hubs and district centres), generated from data instead of drawn by hand.
