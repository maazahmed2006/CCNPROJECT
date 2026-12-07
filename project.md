# PakNet --- Project Specification

## Pakistan Disaster Response & Emergency Communication Network Simulator

**Project type:** Computer Communication Networks (CCN)\
**Application:** Full-stack interactive web-based network simulator\
**Project name:** PakNet\
**Status:** Initial specification\
**Primary scenario:** Islamabad HQ connected to Muzaffarabad, Abbottabad
and Gilgit regional emergency centres

------------------------------------------------------------------------

# 1. Instructions for the AI Coding Agent

You are the senior full-stack engineer responsible for building PakNet.
This repository is a continuing project, not a one-shot code-generation
task.

## Mandatory continuity protocol

At the beginning of **every** work session, before changing code:

1.  Read `project.md` completely.
2.  Read `progress.md` completely.
3.  Inspect the actual repository, current branch and existing files.
4.  Compare the repository with the last recorded progress checkpoint.
5.  Identify the current phase and the single highest-priority next
    task.
6.  Briefly tell the user what is already implemented, what you
    verified, and what you plan to do next.
7.  Do not assume that a task is complete just because `progress.md`
    says so. Verify important claims against the code and tests.

At the end of **every** work session:

1.  Run relevant tests and checks.
2.  Record what was actually implemented in `progress.md`.
3.  Record commands run and their results.
4.  Record known bugs, incomplete work and risks.
5.  Update the current phase and next exact task.
6.  Include the files changed and important implementation decisions.
7.  Do not mark work complete if it was not tested or verified.
8.  Leave the repository in a runnable state where reasonably possible.

If interrupted, update `progress.md` at the next safe opportunity. Never
erase previous history; append a concise session entry and update the
current-state section.

**`progress.md` is the handoff record. `project.md` is the product
specification.** If implementation reality differs from the
specification, do not silently rewrite requirements or pretend the
feature exists. Record the difference in progress and ask the user when
a product decision is needed.

## Working rules

-   Work in small, verifiable phases.
-   Do not generate the entire application in one pass.
-   Do not overwrite working code without inspecting it.
-   Explain significant architectural changes before making them.
-   Keep the networking engine independent from FastAPI and the
    frontend.
-   Backend simulation results are the source of truth.
-   Do not fake packet paths, routing decisions, ACL outcomes or
    failover for visual effect.
-   Write tests alongside networking features.
-   Use typed models, validation and clear error messages.
-   Avoid unnecessary abstractions, dependencies and refactors.
-   Do not add authentication, cloud deployment, multi-user
    collaboration or payment features to the MVP unless explicitly
    requested.
-   Never claim full Cisco IOS or full standards-compliant OSPF
    behaviour unless it is actually implemented and verified.
-   If a feature is simplified for teaching, clearly document the
    simplification in the UI and documentation.

## Git and contribution rules

These rules come from the project owner and apply to every session.

-   **Never run `git push`**, and never add or change git remotes. The
    project owner pushes every change personally so that they remain
    the contributor on GitHub.
-   **Do not create commits.** Leave changes uncommitted in the working
    tree for the owner to review, commit and push.
-   **As soon as a feature is finished and verified, stop and tell the
    owner it is ready to push.** Include the files changed, the tests
    and checks run with their results, and a suggested commit message.
-   **Give ready-to-run PowerShell commands** for committing: one
    `git add <specific paths>` plus `git commit -m "..."` pair per
    logical feature, so the owner can paste them and push. Do this
    regularly, after each finished feature, not only at the end.
-   Wait for the owner before starting the next feature.

## Pace (owner preference, 2026-12-07)

This is a university semester project. Work fast and keep token use
low: a few focused tests per feature plus type check/build, no long
manual or browser verification runs, short reports.

------------------------------------------------------------------------

# 2. Product vision

PakNet is an educational network simulator built around a
realistic-inspired disaster-response communication scenario in Pakistan.

A user should be able to visually create a network, configure devices
and network services, send packets, inspect routing decisions, test
security policies, break network links and observe how the network
responds.

The application should combine:

-   A visual network topology editor.
-   A backend network simulation engine.
-   A packet-by-packet inspection and visualization experience.
-   A network monitoring dashboard.
-   Guided CCN demonstration scenarios.

This is not merely a network diagramming tool. Devices, interfaces,
links, addressing, VLANs, routing and ACLs must have meaningful
simulated behaviour.

## Core value

A student should be able to answer questions such as:

-   How does a PC decide whether a destination is local or remote?
-   Why does it send a packet to its default gateway?
-   How does a router select a route?
-   What happens when a WAN link fails?
-   Why can two devices in different VLANs not communicate directly?
-   Why did an ACL block a packet?
-   How does DHCP allocate an address?
-   What changes when an alternative route becomes available?

The simulator should make these decisions visible and explainable.

------------------------------------------------------------------------

# 3. Scenario and network locations

The initial seeded network represents four sites.

  Site           Role
  -------------- ------------------------------------------
  Islamabad      Central Disaster Management Headquarters
  Muzaffarabad   Regional Emergency Response Centre
  Abbottabad     Regional Emergency Response Centre
  Gilgit         Regional Emergency Response Centre

Islamabad hosts the centralized emergency information server and central
network services.

Each site has departmental networks:

    VLAN ID Department
  -------------------------
         10 Police
         20 Rescue
         30 Medical
         40 Administration
         50 Server network

The initial network should contain routers, switches, endpoint PCs, a
central server and redundant WAN paths. The exact graph and link costs
must be explicitly defined in the seeded topology so that primary and
alternative paths can be demonstrated.

Do not imply that PakNet connects to actual government or
emergency-management infrastructure. All data and operations are
simulated.

------------------------------------------------------------------------

# 4. Product requirements

## 4.1 Dashboard

Display: - Total devices and links. - Online/offline devices. -
Active/failed links. - Reachable/unreachable sites. - Packets sent,
delivered and dropped. - Recent simulation events. - Current network
health. - Quick access to the topology lab and scenarios.

Statistics must come from actual backend state or simulation events, not
hard-coded display values.

## 4.2 Interactive topology editor

Use React Flow (`@xyflow/react`) for the canvas.

Users should be able to: - Add routers, Layer 2 switches, PCs and
servers. - Move devices on the canvas. - Connect compatible interfaces
using links. - Select nodes and links. - Delete nodes and links. - Zoom,
pan and fit the topology to screen. - View online/offline and link
status. - Open a configuration panel for the selected device or link. -
Save and reload a project. - Load the Pakistan disaster-response example
topology.

The frontend graph must map cleanly to backend domain models. React
Flow's node and edge objects are presentation objects; they must not
become the only place where network configuration or simulation logic
exists.

## 4.3 Device configuration

Support appropriate configuration for each device type.

Common device properties: - Name and stable ID. - Device type. -
Site/location. - Operational state. - Interfaces.

Interface properties: - Interface name and stable ID. - Administrative
state. - Operational state. - IPv4 address and subnet mask, where
applicable. - MAC address, if implemented. - VLAN membership or trunk
configuration, where applicable. - Associated link.

Router configuration: - Interface addressing. - Routing participation. -
Link costs. - Routing table inspection. - ACL attachment and direction.

Switch configuration: - VLAN definitions. - Access-port VLAN
assignment. - Trunk-port allowed VLANs. - Layer 2 forwarding behaviour,
to the extent implemented.

Endpoint configuration: - Static IP or DHCP. - Subnet mask. - Default
gateway. - DNS server, if implemented.

Server configuration: - IP configuration. - Simulated services, such as
HTTP and DNS, if implemented.

## 4.4 IPv4 addressing and subnetting

Use Python's standard `ipaddress` library.

Implement: - IPv4 address validation. - Subnet mask and prefix
validation. - Network address and broadcast address. - Usable host
range. - Same-subnet checks. - Default gateway validation. - Detection
of relevant overlapping or inconsistent subnets. - Clear validation
messages.

## 4.5 VLANs and switching

Implement an educational Layer 2 model.

Requirements: - Access ports belong to one VLAN. - Trunk ports carry
only configured/allowed VLANs. - Different VLANs are isolated at Layer
2. - Same-VLAN communication requires a valid Layer 2 path. - Inter-VLAN
communication requires a configured Layer 3 gateway or router-on-a-stick
arrangement. - Invalid VLAN or port configurations must be detected.

If MAC learning is implemented, show the switch's learned forwarding
information. Do not claim MAC learning exists if frames are simply
forwarded through a generic graph.

## 4.6 Packet model and forwarding

Start with ICMP echo request/reply and a generic IP packet model.

A packet should include: - Packet ID. - Source IP. - Destination IP. -
Protocol/type. - TTL. - Current device/hop. - Hop history. - Status. -
Drop reason, if dropped. - Simulation ID.

The engine should implement: 1. Source endpoint determines whether
destination is local or remote. 2. Local destinations use the local
Layer 2 path. 3. Remote destinations require a valid default gateway. 4.
Routers perform longest-prefix route lookup. 5. The selected route
determines next hop and outgoing interface. 6. TTL is decremented at
each Layer 3 forwarding hop. 7. ACL rules are evaluated at their
configured enforcement point and direction. 8. A packet is delivered or
dropped based on actual network state.

Possible drop reasons: - No default gateway. - No matching route. -
Destination unreachable. - Link down. - Interface down. - VLAN isolation
or mismatch. - ACL denied. - TTL expired. - Invalid or incomplete
configuration.

Every decision should include a human-readable explanation and relevant
device/interface/rule information.

The frontend animates the actual backend-generated trace. It must not
calculate or invent the path.

## 4.7 Routing and OSPF-inspired behaviour

Implement an educational link-state routing model.

Minimum behaviour: - Routers participate in a configured routing
domain. - The engine builds a topology graph from operational links. -
Links have configurable routing costs. - Dijkstra's shortest-path
algorithm calculates paths. - Routing tables show destination prefix,
next hop, outgoing interface, metric and route source. - Routes are
recalculated after relevant link/interface/topology changes. -
Lower-cost available routes are preferred.

Be precise about scope. A Dijkstra-based teaching model demonstrates
important OSPF concepts, but it is not automatically a full OSPF
implementation. Unless genuinely implemented, do not claim support for
complete LSA packet formats, neighbour state machines, areas, timers,
authentication or all RFC behaviour.

Document exactly what is modelled and simplified.

## 4.8 WAN redundancy and failover

Users must be able to disable and restore links.

When a link fails: - Mark it unavailable in the network model. -
Recalculate routes using remaining operational links. - Record the route
change and convergence event. - New packets use the newly calculated
best route when one exists. - If no path remains, report the destination
as unreachable. - Show old route, failed link and new route.

Do not hard-code a backup route. It must be calculated from the topology
and configured costs.

Define and document whether in-flight packets are dropped or rerouted.
Do not imply that existing packets are seamlessly rerouted unless
implemented.

## 4.9 ACL security

Implement ordered IPv4 ACL rules with: - Permit/deny action. - Source
address or subnet. - Destination address or subnet. - Protocol
selector. - Rule order. - Optional description.

Evaluate rules at a configured enforcement point and direction. Define
the default behaviour, such as implicit deny after the configured rules.

For a denied packet, show: - The device where it was denied. - The
matching ACL rule. - The reason. - The packet source and destination.

## 4.10 DHCP

Implement a basic DHCP model: - Address pool and subnet. -
Excluded/reserved addresses. - Default gateway. - DNS option, if
supported. - Lease allocation and lease table. - Pool exhaustion
handling. - Simplified DORA trace: Discover, Offer, Request,
Acknowledge.

Only claim DHCP relay or full broadcast behaviour if implemented.
Document any abstraction.

## 4.11 Central emergency information server

Seed a simulated server in Islamabad. Allow authorized endpoints to test
access to its simulated service.

The server is fictional and local to the simulation. Do not connect to
real emergency services.

## 4.12 Packet inspector and event log

Allow users to inspect a packet and see: - Source/destination IP. -
Protocol. - TTL changes. - Hop-by-hop trace. - Route selected at each
router. - ACL evaluation. - Final delivery/drop status. - Explanation of
each decision.

Maintain an ordered event log for link changes, route recalculation,
packet forwarding, ACL denial and DHCP allocation.

## 4.13 Guided scenarios

Include these repeatable demonstrations:

1.  **Successful inter-city communication:** Muzaffarabad Rescue
    endpoint to Islamabad server.
2.  **VLAN isolation:** Attempt communication across VLANs without Layer
    3 routing.
3.  **Authorized inter-VLAN communication:** Configure a gateway and
    policy that permits a flow.
4.  **Unauthorized access:** Attempt a restricted flow and show the ACL
    denial.
5.  **DHCP allocation:** Show the simplified DORA process and assigned
    lease.
6.  **WAN failover:** Send a packet, disable the primary link,
    recalculate routes and send another packet through the available
    alternative.
7.  **No available route:** Disable enough links to isolate a site and
    show why it is unreachable.
8.  **Link restoration:** Restore connectivity and show route
    recalculation.

Scenarios must use the same simulation engine as user-created
topologies. Do not implement fake, scenario-specific outcomes.

------------------------------------------------------------------------

# 5. Technology stack

## Frontend

-   React
-   TypeScript
-   Vite
-   Tailwind CSS
-   `@xyflow/react`
-   Zustand
-   Recharts

## Backend

-   Python
-   FastAPI
-   Pydantic
-   NetworkX where useful for graph algorithms
-   SQLAlchemy

## Database

-   SQLite initially.
-   Keep the data layer adaptable to PostgreSQL.

## Tests

-   Pytest for backend and simulation engine.
-   Vitest and React Testing Library for frontend.

Choose compatible stable versions and record actual versions in the
repository's dependency files.

------------------------------------------------------------------------

# 6. Architecture

Keep four responsibilities separate:

1.  **Frontend:** User interaction and visualization.
2.  **API layer:** HTTP/WebSocket contracts, validation and
    orchestration.
3.  **Simulation engine:** Networking domain logic and deterministic
    simulation.
4.  **Persistence:** Projects, configurations and optional simulation
    history.

The simulation engine must not depend on FastAPI, React or a database
session. It should be possible to instantiate a topology in a unit test
and simulate packet forwarding without starting a web server.

The backend is the source of truth for: - Device configuration. - Link
status. - Routing tables. - Packet paths. - ACL decisions. - DHCP
leases. - Simulation events and outcomes.

Use REST for project/configuration commands and WebSockets for live
simulation events where useful.

Potential event types: - `packet_created` - `packet_forwarded` -
`packet_dropped` - `packet_delivered` - `link_state_changed` -
`route_recalculation_started` - `route_updated` - `acl_denied` -
`dhcp_lease_allocated`

Each event should have a simulation ID, ordered sequence number,
relevant entity IDs and explanatory message. Use deterministic
simulation steps where practical; UI animation timing must not determine
networking correctness.

------------------------------------------------------------------------

# 7. Initial IP addressing plan

Use the site ranges from the project proposal:

  Site           Site range
  -------------- ----------------
  Islamabad      `10.10.0.0/16`
  Muzaffarabad   `10.20.0.0/16`
  Abbottabad     `10.30.0.0/16`
  Gilgit         `10.40.0.0/16`

Use /24 departmental networks consistently:

  Department       Subnet pattern
  ---------------- ---------------------
  Police           `10.<site>.10.0/24`
  Rescue           `10.<site>.20.0/24`
  Medical          `10.<site>.30.0/24`
  Administration   `10.<site>.40.0/24`
  Servers          `10.<site>.50.0/24`

Here, `<site>` is 10 for Islamabad, 20 for Muzaffarabad, 30 for
Abbottabad and 40 for Gilgit. For example, Islamabad Police is
`10.10.10.0/24`.

Define explicit gateway addresses and endpoint addresses in the seeded
topology. Use separate non-overlapping point-to-point subnets for WAN
links. Validate all addresses and avoid overlaps.

The seeded topology must be fully configured enough for its guided
scenarios to work. Do not leave it as a decorative diagram.

------------------------------------------------------------------------

# 8. Suggested API contract areas

Use `/api/v1`.

### Projects

-   Create, list, retrieve, update and delete projects.
-   Retrieve and update a project's topology.
-   Load or clone the example scenario.

### Devices and links

-   Add/update/delete devices.
-   Add/update/delete links.
-   Configure interfaces.
-   Change interface or link state.

### Configuration

-   Configure VLANs and switch ports.
-   Configure IP addresses.
-   Configure ACLs.
-   Configure DHCP pools.
-   Retrieve routing tables and interface status.

### Diagnostics and simulation

-   Run ping/packet simulation.
-   Retrieve simulation state and packet trace.
-   Step, pause, resume and reset a simulation.
-   Enable/disable a link.
-   Stream simulation events over WebSocket.

Possible endpoint names should be designed and documented during
implementation. Do not implement every endpoint before the associated
feature exists. Validate all input and keep response shapes consistent.

------------------------------------------------------------------------

# 9. Suggested repository structure

Adapt to the actual repository if it already exists; do not force a
refactor just to match this example.

``` text
paknet/
├── project.md
├── progress.md
├── README.md
├── frontend/
│   └── src/
│       ├── components/
│       ├── features/
│       │   ├── topology/
│       │   ├── devices/
│       │   ├── simulation/
│       │   ├── dashboard/
│       │   └── scenarios/
│       ├── api/
│       ├── stores/
│       ├── types/
│       └── pages/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── schemas/
│   │   ├── models/
│   │   ├── services/
│   │   ├── database/
│   │   └── main.py
│   ├── simulator/
│   │   ├── core/
│   │   ├── devices/
│   │   ├── addressing/
│   │   ├── switching/
│   │   ├── routing/
│   │   ├── security/
│   │   ├── services/
│   │   ├── packets/
│   │   └── scenarios/
│   ├── tests/
│   └── requirements.txt
└── docs/
    ├── architecture.md
    ├── networking-model.md
    └── demo-guide.md
```

------------------------------------------------------------------------

# 10. Development phases and acceptance criteria

Do not skip phases merely to make the UI look complete.

## Phase 0 --- Repository inspection and plan

-   Inspect repository and existing code.
-   Identify existing framework, dependencies and run commands.
-   Confirm no work will be overwritten.
-   Propose implementation plan and first milestone.

**Acceptance:** A repository assessment and a concrete Phase 1 plan are
recorded in `progress.md`.

## Phase 1 --- Runnable full-stack skeleton and topology editor

-   Create/verify React frontend and FastAPI backend.
-   Establish frontend-to-backend communication.
-   Build main application layout.
-   Add React Flow canvas.
-   Add basic device nodes and links.
-   Save and reload topology through the backend.

**Acceptance:** A user can create a small topology in the browser,
persist it through the backend and reload it.

## Phase 2 --- Domain model and configuration

-   Define device, interface, link and topology models.
-   Add IP/subnet validation.
-   Add VLAN and port configuration.
-   Validate topology and incompatible configurations.

**Acceptance:** Invalid addressing and invalid device/link
configurations produce useful errors.

## Phase 3 --- Basic packet forwarding

-   Implement endpoint local/remote decision.
-   Implement default gateway handling.
-   Implement basic switching/routing path.
-   Implement route lookup and packet trace.
-   Build packet inspector and visual trace.

**Acceptance:** A packet is delivered only when the configured network
allows it; otherwise the engine provides an accurate drop reason.

## Phase 4 --- VLANs, ACLs and DHCP

-   Implement VLAN isolation and configured Layer 3 routing.
-   Implement ordered ACL evaluation.
-   Implement basic DHCP leases and DORA trace.
-   Add server reachability tests.

**Acceptance:** The guided VLAN, ACL and DHCP scenarios pass automated
tests.

## Phase 5 --- Dynamic routing and failover

-   Implement link-state graph and cost-based routes.
-   Build routing tables.
-   Recalculate routes on topology changes.
-   Add link failure/restoration controls.
-   Stream events to frontend.

**Acceptance:** Disabling the primary link causes a newly simulated
packet to use the calculated alternative path if one exists.

## Phase 6 --- Seeded scenario and dashboard

-   Add the four-site Pakistan topology.
-   Add all guided scenarios.
-   Add monitoring metrics and event log.
-   Polish UX and presentation.

**Acceptance:** The full classroom demonstration runs end-to-end from
the UI.

## Phase 7 --- Testing, documentation and presentation readiness

-   Expand unit/integration tests.
-   Fix edge cases.
-   Document supported protocol behaviour and limitations.
-   Add setup and demo instructions.
-   Prepare repeatable demonstration steps.

**Acceptance:** A new developer can set up the project from the README
and reproduce the main demonstrations.

------------------------------------------------------------------------

# 11. Definition of MVP completion

The MVP is complete when a user can:

1.  Open the web application.
2.  Load the Pakistan emergency network.
3.  Inspect the four sites and their departmental networks.
4.  Configure device interfaces and IP addresses.
5.  Send a packet from a regional endpoint to the Islamabad server.
6.  View the backend-calculated hop-by-hop path.
7.  Inspect router forwarding decisions.
8.  Disable a WAN link.
9.  Observe route recalculation.
10. Send a new packet through the calculated alternative route.
11. Attempt a restricted connection and see the ACL denial.
12. Inspect events and basic network statistics.

All these actions must use real backend simulation logic.

------------------------------------------------------------------------

# 12. First task for the coding agent

**Do not start by implementing the whole specification.**

First: 1. Read `project.md` and `progress.md`. 2. Inspect the
repository. 3. Report what exists and what works. 4. Identify the
current phase. 5. Propose the next small implementation task. 6. Define
the first data models and API contracts. 7. Implement Phase 1 only,
unless progress records that Phase 1 is already complete. 8. Run the
application and tests. 9. Update `progress.md` with verified results.

The priority is a small working application that can be extended safely,
not a large amount of untested generated code.
