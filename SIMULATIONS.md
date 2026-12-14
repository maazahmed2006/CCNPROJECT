# PakNet: Simulations Explained

This document walks through every simulation in PakNet: what you click, what the network does at
each step, and what to say while presenting. The hop-by-hop traces below were produced by running
the real engine on the seeded network, so they match what you will see on screen.

Companion files: `PAKNET_GUIDE.md` (full design and Packet Tracer build), `docs/networking-model.md`
(what is simplified).

---

## 0. Before you start

### The network in one picture

```
                    R-GLT  (Gilgit)
                 10 /        \ 30
        R-ABT ──────── 15 ──────── R-MZD
   (Abbottabad)                  (Muzaffarabad)
                 10 \        / 10
                    R-ISB  (Islamabad HQ)
                       │
              SRV-ISB-Emergency  10.10.50.10
```

The numbers are WAN link costs. Lower is preferred. Every city has one router, one switch and PCs
in department VLANs (10 Police, 20 Rescue, 30 Medical, 40 Administration, 50 Servers). Every router's
LAN gateway is `.1` of its subnet, for example `10.20.20.1` for Muzaffarabad Rescue.

### Devices used in the simulations

| Name | IP | VLAN | Gateway |
|---|---|---|---|
| PC-MZD-Rescue | 10.20.20.10/24 | 20 | 10.20.20.1 |
| PC-MZD-Police | 10.20.10.10/24 | 10 | 10.20.10.1 |
| PC-GLT-Rescue | none, gets it by DHCP | 20 | given by DHCP |
| SRV-ISB-Emergency | 10.10.50.10/24 | 50 | 10.10.50.1 |

### How to run a simulation in the app
1. Start the backend and frontend (see `README.md`) and open http://localhost:5173.
2. In the left panel click **Load Pakistan network**.
3. Under **Scenarios** click a scenario. The canvas switches to the seeded network and the **trace panel** opens at the bottom.
4. Use ▶ / ❚❚ and ◀ ▶ to step hop by hop. Click any row to jump to that hop. The right side of the panel shows TTL, interfaces, VLAN and the route used.
5. In the left panel the scenario's steps are listed; click a ping step to replay its trace.

### How to read the trace panel

| Column / label | Meaning |
|---|---|
| **Start** (`originate`) | The sending device decides where the message goes: straight to the target, or to its gateway |
| **Switch** (`switch`) | A switch passes the message along inside one VLAN (a separate group of devices) |
| **Router** (`route`) | A router looks up the best route and sends the message on; the TTL (time limit) goes down by 1 |
| **Arrived** (`deliver`) | The destination has the address and accepts the message |
| **Stopped** (`drop`) | The message is thrown away; the text says why in plain words |
| "The message goes out" / "The reply comes back" | A ping is two messages: the request out, then the reply back (the reply is blue on the canvas) |

Every step's text is written in simple words and matches what the animation shows at that moment.
The big box on the right of the panel repeats the current step's explanation in larger text.
| TTL | Starts at 64, minus 1 at every router. At 0 the packet is dropped |

**Key message for the audience:** the backend works out every hop and every drop reason. The browser
only replays that result. Nothing on screen is scripted.

### Drop reasons

On screen these appear as plain labels, for example "Blocked by a security rule" for ACL denied and
"No route known" for no matching route.

| Reason | What it means |
|---|---|
| No default gateway | Destination is outside the PC's subnet and no gateway is set |
| No matching route | A router has no route to the destination |
| Destination unreachable | Nothing answers for that address on the local network |
| VLAN isolation | Source and destination are in different VLANs |
| ACL denied | An access list blocked it (the trace names the rule) |
| TTL expired | TTL reached 0 before the packet arrived |
| Link down / Device offline | A cable is down or a device is switched off |
| Invalid configuration | Bad IP, or a gateway outside the PC's subnet |

---

## Scenario 1: Inter-city communication

**Goal:** show the normal case. Muzaffarabad Rescue PC reaches the Islamabad emergency server across the WAN.

**Concepts:** local vs remote decision, default gateway, VLANs on the switch, routing table lookup, longest-prefix match, TTL.

**What the user does:** run scenario 1. One ping: `PC-MZD-Rescue → 10.10.50.10`.

### What happens

Echo request (`10.20.20.10 → 10.10.50.10`):

| Hop | Device | Action | TTL | What happens |
|---|---|---|---|---|
| 1 | PC-MZD-Rescue | originate | 64 | 10.10.50.10 is outside 10.20.20.0/24, so the PC sends the packet to its default gateway 10.20.20.1 |
| 2 | SW-MZD | switch | 64 | Frame enters in VLAN 20 and is forwarded only to the router port in VLAN 20 |
| 3 | R-MZD | route | 64→63 | Longest match is 10.10.50.0/24 via next hop 10.255.0.1 (R-ISB), out the serial WAN link |
| 4 | R-ISB | route | 63→62 | 10.10.50.0/24 is directly connected, so forward out the server-VLAN interface (the ACL allows this source) |
| 5 | SW-ISB | switch | 62 | Forwarded in VLAN 50 to the server's port |
| 6 | SRV-ISB-Emergency | deliver | 62 | The server owns 10.10.50.10 and accepts the request |

The echo reply returns along the same path (server → R-ISB → R-MZD → PC), ending with TTL 62.

**Result:** success, 6 hops each way.

### What to say
- "The PC compares the destination with its own subnet. It is outside, so it hands the packet to the gateway instead of trying to find the server itself."
- "The switch only moves the frame inside VLAN 20. Only a router can take it to another network."
- "Each router subtracts one from the TTL, so you can see how many routers the packet crossed."
- "R-MZD chose the direct link to Islamabad because it has the lowest cost (10)."

### Likely questions
- **Why is the TTL 62 at the end, not 64?** Two routers (R-MZD and R-ISB) each decreased it by 1.
- **Why does the reply take the same path?** Each router has its own routing table, and the costs are the same in both directions, so both directions pick the cheapest path.

---

## Scenario 2: VLAN isolation

**Goal:** show that VLANs separate devices even when they are in the same IP subnet.

**Concepts:** VLAN as a separate broadcast domain, Layer 2 isolation, why a router is needed between VLANs.

**What the user does:** run scenario 2. Two steps.
1. The scenario sets PC-MZD-Rescue to `10.20.10.50/24` with gateway `10.20.10.1`. That is the **Police** subnet, but the PC is still plugged into a **VLAN 20** (Rescue) port.
2. Ping `PC-MZD-Rescue → 10.20.10.10` (PC-MZD-Police, VLAN 10).

### What happens

| Hop | Device | Action | What happens |
|---|---|---|---|
| 1 | PC-MZD-Rescue | originate | 10.20.10.10 is in the PC's own subnet (10.20.10.0/24), so it tries to send directly with no gateway |
| 2 | PC-MZD-Rescue | **drop** | PC-MZD-Police is in VLAN 10. VLANs are isolated at Layer 2; a router is needed between them |

**Result:** dropped, reason **VLAN isolation**. The packet never leaves the Rescue VLAN.

### What to say
- "From the PC's point of view the destination is on its own network, so it never uses the gateway. It only broadcasts on its own VLAN."
- "The switch keeps VLAN 20 and VLAN 10 completely separate, so nobody in VLAN 10 ever hears the request."
- "The IP address alone does not decide connectivity. The switch port's VLAN does."

### Likely questions
- **How do you fix it?** Put the PC back in the Rescue subnet (10.20.20.0/24) so traffic goes via the gateway, which is scenario 3.
- **Is the real switch the same?** Yes. In Packet Tracer the same setup also fails because the ARP request never leaves VLAN 20.

---

## Scenario 3: Authorized inter-VLAN routing

**Goal:** show how devices in different VLANs communicate: through their router.

**Concepts:** inter-VLAN routing, one router interface per VLAN, switch ports and router ports in the same VLAN.

**What the user does:** run scenario 3. One ping: `PC-MZD-Police (10.20.10.10) → 10.20.20.10` (PC-MZD-Rescue).

### What happens

Request:

| Hop | Device | Action | TTL | What happens |
|---|---|---|---|---|
| 1 | PC-MZD-Police | originate | 64 | Destination is in a different subnet, so send to gateway 10.20.10.1 |
| 2 | SW-MZD | switch | 64 | VLAN 10: forwarded to the router's VLAN 10 port |
| 3 | R-MZD | route | 64→63 | 10.20.20.0/24 is directly connected on the Rescue interface |
| 4 | SW-MZD | switch | 63 | The same switch again, now in VLAN 20, towards PC-MZD-Rescue |
| 5 | PC-MZD-Rescue | deliver | 63 | Delivered |

The reply comes back the same way (VLAN 20 → R-MZD → VLAN 10).

**Result:** success. The packet goes up to the router in one VLAN and comes back down in the other, so SW-MZD appears twice in the trace.

### What to say
- "Scenario 2 failed because the VLANs were separate. Here the router is the only bridge between them, and it connects each VLAN with its own interface (`.1` of each subnet)."
- "The router is the policy point. That is why we can control who talks to whom, which is what scenario 4 does."

---

## Scenario 4: Unauthorized access (ACL)

**Goal:** show a security policy blocking one department while allowing another.

**Concepts:** extended ACL, ordered rules, first match wins, implicit/explicit deny, ACL direction and location.

**The policy:** ACL `SERVER-ACCESS` on R-ISB, applied **outbound** on the interface towards the server VLAN:

| # | Action | Source | Meaning |
|---|---|---|---|
| 1 | permit | 10.10.40.0/24 | Islamabad Administration |
| 2 | permit | 10.20.20.0/24 | Muzaffarabad Rescue |
| 3 | permit | 10.30.20.0/24 | Abbottabad Rescue |
| 4 | permit | 10.30.30.0/24 | Abbottabad Medical |
| 5 | permit | 10.40.20.0/24 | Gilgit Rescue |
| 6 | deny | any | everyone else (includes all Police subnets) |

**What the user does:** run scenario 4. Two pings to the server `10.10.50.10`.

### Ping A: PC-MZD-Police (10.20.10.10), blocked

| Hop | Device | Action | TTL | What happens |
|---|---|---|---|---|
| 1 | PC-MZD-Police | originate | 64 | Sends to its gateway |
| 2 | SW-MZD | switch | 64 | VLAN 10 |
| 3 | R-MZD | route | 64→63 | Routes to R-ISB over the WAN |
| 4 | R-ISB | **drop** | 62 | `ACL 'SERVER-ACCESS' out ... denies 10.20.10.10 → 10.10.50.10 (rule 6: deny ip any any)` |

**Result:** dropped, reason **ACL denied**. The trace also records which router, which ACL, which direction, which interface and which rule number.

### Ping B: PC-MZD-Rescue (10.20.20.10), allowed

The same path as scenario 1. On R-ISB the source matches **rule 2 (permit)** before reaching the deny rule, so it is delivered.

### What to say
- "The router checks the rules from top to bottom and stops at the first match. Rescue matches rule 2, Police only matches the last rule."
- "The packet is dropped at R-ISB, so it already crossed the WAN. In a real design you would put an inbound ACL closer to the source to save bandwidth. Here the policy sits next to the server so there is one place to manage it."
- "The trace shows the exact rule, so we can prove why access was denied."

### Likely questions
- **What if no rule matches?** There is an implicit deny at the end of every ACL.
- **Does the ACL block replies too?** The ACL is applied outbound towards the server VLAN, so it filters requests going to the server. Replies leaving the server are not filtered by it.
- **Why is Islamabad Police also blocked?** It is not listed. Only Admin is permitted in Islamabad. (You can try it: `PC-ISB-Police → 10.10.50.10` is denied.)

---

## Scenario 5: DHCP allocation

**Goal:** show how a PC with no IP address gets one automatically, then uses it.

**Concepts:** DHCP, the DORA exchange, address pool, excluded range, default gateway and DNS options.

**The setup:** R-GLT has pool `GLT-RESCUE`: network 10.40.20.0/24, gateway 10.40.20.1, DNS 10.10.50.10, **excluded 10.40.20.1 – 10.40.20.99**. PC-GLT-Rescue starts with no IP address.

**What the user does:** run scenario 5. Step 1 is DHCP, step 2 is a ping.

### Step 1: the DORA exchange

| # | Message | From → To | What happens |
|---|---|---|---|
| 1 | **D**ISCOVER | PC → broadcast | "Is there a DHCP server?" (source 0.0.0.0, destination 255.255.255.255) |
| 2 | **O**FFER | R-GLT → PC | Offers 10.40.20.100/24 from pool GLT-RESCUE with gateway 10.40.20.1 and DNS 10.10.50.10 |
| 3 | **R**EQUEST | PC → broadcast | "I accept 10.40.20.100 from server 10.40.20.1" |
| 4 | **A**CK | R-GLT → PC | Lease confirmed. The PC now has 10.40.20.100/24 |

The first free address is **10.40.20.100** because .1 – .99 are excluded.

### Step 2: ping with the new address

`PC-GLT-Rescue (10.40.20.100) → 10.10.50.10`. Path: PC → SW-GLT (VLAN 20) → **R-GLT → R-ABT → R-ISB** → SW-ISB (VLAN 50) → server. TTL ends at 61 (three routers). The ACL allows Gilgit Rescue (rule 5).

**Result:** success, with 7 hops each way.

### What to say
- "The PC has no address, so it broadcasts. Only a device in its VLAN can answer, and R-GLT is in VLAN 20, so it does."
- "Excluding the first 99 addresses keeps the router, servers and static devices safe from being handed out."
- "The same address then passes the ACL, because the ACL permits the Gilgit Rescue subnet."

### Likely questions
- **What if the pool runs out?** The server sends a NAK and the PC gets no address (the app shows this).
- **Why must the server be in the same VLAN?** DHCP discovery is a broadcast and broadcasts do not cross VLANs. A relay (`ip helper-address`) would be needed; we did not simulate that.

---

## Scenario 6: WAN failover (the main one)

**Goal:** show that when the primary WAN link fails, routes are recalculated and traffic automatically uses the backup path.

**Concepts:** link-state routing, link cost, Dijkstra shortest path, route recalculation, redundancy.

**What the user does:** run scenario 6. Three steps.
1. Ping `PC-MZD-Rescue → 10.10.50.10` (before).
2. Fail link `ISB–MZD`.
3. Ping again (after).

### Step 1: before the failure

Path: **PC → R-MZD → R-ISB → server**. R-MZD's route to 10.10.50.0/24 is via 10.255.0.1 with metric **10**.

### Step 2: the link fails: routes recalculate

The engine rebuilds the network graph from the links that are still up, and every router recomputes its shortest paths. 11 route entries changed. The important ones:

| Router | Destination | Before | After |
|---|---|---|---|
| R-MZD | 10.10.50.0/24 (server) | via 10.255.0.1, metric 10 | via **10.255.0.10 (R-ABT)**, metric **25** |
| R-MZD | 10.10.10.0/24, 10.10.40.0/24 | via R-ISB, metric 10 | via R-ABT, metric 25 |
| R-ISB | 10.20.10.0/24, 10.20.20.0/24 (Muzaffarabad) | via 10.255.0.2 (R-MZD), metric 10 | via **10.255.0.6 (R-ABT)**, metric **25** |
| All routers | the failed link's own /30 subnet (10.255.0.0/30) | present in the tables | removed from every table, because the link is down |

Where does 25 come from? The backup is MZD → ABT (cost 15) + ABT → ISB (cost 10) = **25**.

### Step 3: after the failure

Path: **PC → R-MZD → R-ABT → R-ISB → server**.

| Hop | Device | TTL | What happens |
|---|---|---|---|
| 3 | R-MZD | 64→63 | Next hop is now 10.255.0.10 (R-ABT), out the MZD–ABT link |
| 4 | R-ABT | 63→62 | Next hop 10.255.0.5 (R-ISB) |
| 5 | R-ISB | 62→61 | Directly connected to the server VLAN |

TTL ends at 61 (one more router than before), and the trace now has 7 hops instead of 6. The reply returns the reverse way (ISB → ABT → MZD).

**Result:** success again over a longer path.

### What to say
- "Nobody told the routers about the backup path. Each router rebuilt the topology from the links that are still up, ran Dijkstra on the costs and picked the cheapest remaining route."
- "10 became 25 because the backup goes through two links (15 + 10). Lower cost wins."
- "A packet already in flight during the failure would not be rerouted in this model. Only packets sent after the failure use the new path. Real OSPF also takes a few seconds to converge."

### Likely questions
- **Is it OSPF?** It is an OSPF-inspired model: link costs and shortest paths. It does not model hello packets, timers, LSAs or areas (see `docs/networking-model.md`). In Packet Tracer you would configure real OSPF and get the same paths.
- **What if the backup also failed?** That is scenario 7.

---

## Scenario 7: No available route

**Goal:** show what happens when a site is completely isolated.

**What the user does:** run scenario 7. First DHCP (so the Gilgit PC has an address), then both Gilgit WAN links fail, then a ping.

### The two failures

| Step | Link failed | What changes for R-GLT |
|---|---|---|
| 2 | ABT–GLT (primary) | Routes to Islamabad change from metric 20 (via R-ABT) to metric **40** via R-MZD (30 + 10). Gilgit survives on its backup |
| 3 | MZD–GLT (backup) | Every remote route on R-GLT is **removed**. It now only knows its own networks |

### The ping

`PC-GLT-Rescue (10.40.20.100) → 10.10.50.10`

| Hop | Device | Action | What happens |
|---|---|---|---|
| 1 | PC-GLT-Rescue | originate | Outside its subnet, so send to the gateway 10.40.20.1 |
| 2 | SW-GLT | switch | VLAN 20 |
| 3 | R-GLT | **drop** | `R-GLT has no route to 10.10.50.10. Known networks: 10.40.10.0/24, 10.40.20.0/24.` |

**Result:** dropped, reason **no matching route**. The trace lists the networks R-GLT does know, so you can explain why.

### What to say
- "Gilgit has two WAN links. The first failure only made the route longer (20 → 40). Only the second failure cut it off."
- "The router tells us exactly what it knows: only its two local networks. The site is still alive locally, but unreachable from outside."
- "This is why the design has redundancy: one failure is survivable, two are not."

---

## Scenario 8: Link restoration

**Goal:** show the network healing when a link comes back.

**What the user does:** run scenario 8. DHCP, then both Gilgit links fail (as in scenario 7), then the **primary link ABT–GLT is restored**, then a ping.

### What happens
- When ABT–GLT comes back up, 20 route entries are recalculated. R-GLT regains every remote route. Examples: `10.10.50.0/24` returns via 10.255.0.13 (R-ABT) with metric **20**, and the Muzaffarabad networks return with metric 25.
- The backup link MZD–GLT stays down, so the network has recovered with only one link.

### The ping

Path: **PC-GLT-Rescue → R-GLT → R-ABT → R-ISB → server** (7 hops each way, TTL ends at 61).

**Result:** success again.

### What to say
- "Routes were recalculated again when the link came up. It is the same algorithm, so recovery is as automatic as failure."
- "Once the primary is back it is preferred again, since 20 is better than the 40 path through Muzaffarabad."

---

## Extra experiments to try live

These were checked against the engine. Do them from the topology lab by selecting a device or link.

| Try this | How | Result |
|---|---|---|
| TTL expiry | Ping from PC-MZD-Rescue to 10.10.50.10 with **TTL 1** | Dropped at R-MZD: "TTL reached 0" |
| | Same ping with **TTL 2** | Dropped at R-ISB (the second router) |
| Unused address on the LAN | Ping 10.20.20.99 from PC-MZD-Rescue | Destination unreachable: nothing answers for that address |
| Unknown network | Ping 10.99.99.99 from PC-MZD-Rescue | R-MZD has no route; the trace lists the networks it knows |
| Missing gateway | Clear the PC's default gateway, ping the server | "No default gateway": outside the subnet and no gateway |
| Router failure | Set R-ISB to **Offline**, ping the server | No route at R-MZD (the whole HQ is gone) |
| Server failure | Set the server to **Offline**, ping it | Reaches R-ISB, then destination unreachable |
| Change the preferred path | Set the ISB–MZD link cost to 40, ping the server from MZD | Path becomes MZD → ABT → ISB (cost 25 beats 40) |
| Change policy | Add `permit ip 10.20.10.0/24 any` at the top of SERVER-ACCESS on R-ISB | Muzaffarabad Police can now reach the server |
| Other departments | `PC-ISB-Admin → server` works (rule 1). `PC-ISB-Police → server` is denied (rule 6). `PC-ABT-Medical → server` works (rule 4) | Shows the policy is per subnet |
| Mistyped IP | Enter `10.20.20.256/24` on a PC | A red error appears within a moment and the device shows an error badge |

---

## Suggested 10-minute presentation order

| Time | What to do | Message |
|---|---|---|
| 0:00 | Show the topology picture and the addressing idea (third octet = VLAN) | The network and the 5 departments |
| 1:30 | **Scenario 1** | Local vs remote, gateway, VLAN, routing, TTL |
| 3:00 | **Scenarios 2 then 3** | Same VLAN rules: isolated without a router, connected through one |
| 4:30 | **Scenario 4** | Security policy; show the denying rule in the trace |
| 5:30 | **Scenario 5** | DHCP's four steps; the address then works through the ACL |
| 6:30 | **Scenario 6** (take your time) | Failure, recalculation, new path and metric 10 → 25 |
| 8:00 | **Scenarios 7 and 8** | Isolation and recovery |
| 9:00 | **Dashboard & events** tab | Health, sites reachable, delivered/dropped counters, event log |
| 9:30 | State the limits | OSPF-inspired, not full OSPF; ICMP only; no MAC tables |

## The three sentences to remember
1. **Hosts** decide local or remote; remote goes to the gateway.
2. **Switches** keep VLANs apart; **routers** connect networks, lower the TTL and enforce ACLs.
3. **Routing** is recalculated from the links that are up, using link costs, so the network heals itself.

---

## Dashboard and event log (after any simulation)

| Item | Where the number comes from |
|---|---|
| Devices, links, online/offline, failed links | The current topology |
| Sites reachable | The backend pings the central server from a PC at each site |
| Packets sent / delivered / dropped | Every ping you or a scenario ran (request and reply count separately) |
| Drop-reason chart | The reasons returned by the backend |
| Event log | Ordered list: packets, ACL denials, link changes, route updates (old → new), DHCP leases. Click a ping entry to replay its trace |
| Network health | Healthy = all sites reach the server and no link is down; Degraded = something is down; Critical = no site reaches the server |
