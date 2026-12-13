# PakNet: Technical Guide

How PakNet is built: the tech stack, the database, the API routes, how dragging devices, assigning
IPs and zooming work, and how a simulation and its animation are produced. Use it to explain the
code to someone else.

Related files: `PAKNET_GUIDE.md` (design and Packet Tracer), `SIMULATIONS.md` (the 8 scenarios).

---

## 1. Big picture

```
┌──────────── Browser (React) ────────────┐        ┌──────────── Backend (Python) ─────────────┐
│  Canvas, panels, editors, animation     │  HTTP  │  FastAPI routes  →  simulator/ (engine)   │
│  Zustand stores hold the live state     │ ─────► │  validates JSON     computes everything   │
│  React Flow draws nodes and links       │  JSON  │  SQLAlchemy  →  SQLite file paknet.db     │
└─────────────────────────────────────────┘ ◄───── └───────────────────────────────────────────┘
```

Three rules the project follows:
1. **The backend is the source of truth.** Paths, routes, ACL decisions and drop reasons are calculated in Python. The browser only displays them and never invents a path.
2. **The simulation engine is independent.** `backend/simulator/` imports no FastAPI and no database code, so it can be unit tested alone.
3. **Network data and drawing data are separate.** The network configuration (IPs, VLANs, links) lives in a `topology` object. React Flow nodes and edges only hold IDs and positions.

---

## 2. Tech stack

### Frontend (UI)

| Tool | Version | What we use it for |
|---|---|---|
| React | 19 | Components and rendering |
| TypeScript | 7 | Typed code; the types mirror the backend models (`src/types/topology.ts`) |
| Vite | 8 | Dev server and build; also proxies `/api` to the backend |
| Tailwind CSS | 4 | Styling with utility classes; the light minimal theme is in `src/index.css` |
| React Flow (`@xyflow/react`) | 13 | The network canvas: nodes, links, zoom, pan, minimap, controls |
| Zustand | 5 | State management (seven small stores, see section 7) |
| Recharts | 3 | Dashboard charts (delivered/dropped pie, drop reasons bar) |
| lucide-react | | Icons |
| Vitest + React Testing Library | | Frontend tests (36) |

### Backend

| Tool | Version | What we use it for |
|---|---|---|
| Python | 3.13 | Everything on the server |
| FastAPI | 0.165 | REST API and the interactive docs at `/docs` |
| Pydantic | 2.14 | Models and validation (`Topology`, `Device`, `Link`, ...) |
| SQLAlchemy | 2.1 | Talks to the database |
| SQLite | 3.49 (built into Python) | The database file |
| `ipaddress` (standard library) | | Subnet, mask, broadcast, host range, same-subnet checks |
| uvicorn | 0.55 | Runs the FastAPI app |
| pytest | 9 | Backend tests (60) |

---

## 3. Database

### What and where

| Item | Value |
|---|---|
| Database | **SQLite**, one file |
| Access layer | SQLAlchemy 2 ORM (`backend/app/database/session.py`, `backend/app/models/project.py`) |
| File location | `C:\Users\Hamza 2\Desktop\CCNPROJECT\backend\paknet.db` |
| Created when | The backend starts (`Base.metadata.create_all` in the FastAPI lifespan). No migration step |
| In git? | No, `*.db` is in `.gitignore` |
| Tests | Use an in-memory SQLite database, so your real data is untouched |
| Change it | Set `PAKNET_DATABASE_URL` (for example a PostgreSQL URL); the code does not depend on SQLite specifics |

### The one table: `projects`

| Column | Type | Meaning |
|---|---|---|
| `id` | integer, primary key | Project ID |
| `name` | text (max 100) | Project name |
| `description` | text | Optional notes |
| `topology` | **JSON** | The entire network: devices, interfaces, IPs, VLANs, ACLs, DHCP pools and leases, links with state and cost, and canvas positions (`layout`) |
| `created_at`, `updated_at` | datetime (UTC) | Timestamps |

**Why one JSON column?** The simulator always needs the whole topology at once, so storing it as one
document keeps reads and saves simple. It could be split into tables later without changing the API.

Example of what is inside `topology`:

```json
{
  "version": 2,
  "devices": [ { "id": "router-ab12", "name": "R-MZD", "type": "router", "site": "Muzaffarabad",
                 "interfaces": [ { "id": "...", "name": "Gi0/2", "ip": "10.20.20.1/24" } ],
                 "acls": [], "dhcp_pools": [] } ],
  "links": [ { "id": "wan-isb-mzd", "a": {"device_id": "...", "interface_id": "..."},
               "b": {"device_id": "...", "interface_id": "..."}, "status": "up", "cost": 10 } ],
  "layout": { "router-ab12": { "x": -260, "y": -180 } }
}
```

### How to look at the database

1. **DB Browser for SQLite** (free GUI, sqlitebrowser.org): *Open Database* → choose `backend\paknet.db` → *Browse Data* tab → table `projects`. Click a `topology` cell to see the JSON.
2. **VS Code extension**: install "SQLite Viewer", then click `paknet.db` in the explorer.
3. **Terminal** (from the `backend` folder, venv active):
   ```powershell
   python -c "import sqlite3,json; c=sqlite3.connect('paknet.db'); [print(r[0], r[1], len(json.loads(r[2])['devices']), 'devices') for r in c.execute('select id,name,topology from projects')]"
   ```
4. **Through the API** (backend running): open http://127.0.0.1:8000/docs → `GET /api/v1/projects`, or `GET /api/v1/projects/{id}/topology`.

You may see old test projects named `E2E Lab ...` from earlier browser testing. Delete them with the
trash icon in the top bar.

The browser also stores one small value, `paknet.lastProjectId`, in `localStorage`, so the last project reopens on refresh.

---

## 4. API (FastAPI)

All routes start with `/api/v1`. Interactive docs: `/docs`. Errors always have one shape:
`{"error": {"code", "message", "details": [...]}}`. Code is in `backend/app/api/`.

| Method | Route | What it does | Used by |
|---|---|---|---|
| GET | `/health` | Backend and database status | Status bar (checked every 10 s) |
| GET | `/device-types` | Device templates: router, switch, PC, server and their interface names | Device palette |
| GET | `/projects` | List projects with device and link counts | Project picker |
| POST | `/projects` | Create a project (optionally with a topology) | New project, Load Pakistan network |
| GET | `/projects/{id}` | One project with its topology | Open project |
| PATCH | `/projects/{id}` | Rename or change description | Edit project |
| DELETE | `/projects/{id}` | Delete a project | Delete button |
| GET | `/projects/{id}/topology` | Only the topology | API use |
| PUT | `/projects/{id}/topology` | **Save**: replace the topology (structurally validated; invalid ones are rejected with 422 and not saved) | Save button, Ctrl+S |
| POST | `/topology/analyze` | Check IPs, gateways, VLANs; return errors, warnings and subnet details | Live checks while editing |
| POST | `/topology/routes` | Routing table of every router | Router panel |
| POST | `/topology/status` | Which sites can reach the central server | Dashboard |
| POST | `/simulate/ping` | Run a ping and return the full trace | Ping button |
| POST | `/simulate/link-change` | Set a link up/down; return the new topology and every route change | Link up/down toggle |
| POST | `/simulate/dhcp` | Run DORA for a client; return the steps and the updated topology | "Get address by DHCP" |
| GET | `/example-topology` | The seeded four-city network | Load Pakistan network |
| GET | `/scenarios` | List the 8 scenarios | Scenario panel |
| POST | `/scenarios/{id}/run` | Run a scenario and return every step | Scenario buttons |

### Which routes are used for what you asked about

| Feature | Backend route(s) |
|---|---|
| **Dragging a device onto the canvas** | **None.** It happens only in the browser. The only related call is `GET /device-types` at startup. Positions are saved later with `PUT /projects/{id}/topology` (in `layout`) |
| **Linking two devices** | None until Save |
| **Assigning an IP** | `POST /topology/analyze` after each edit (live validation); `PUT .../topology` on Save; or `POST /simulate/dhcp` for DHCP |
| **Zoom, pan, minimap** | None; React Flow does it in the browser |
| **Sending a ping** | `POST /simulate/ping` |
| **Failing a link** | `POST /simulate/link-change` |

Other backend pieces: CORS is enabled for `localhost:5173`; in development Vite also proxies `/api`
to the backend (`vite.config.ts`, default `127.0.0.1:8000`, override with `PAKNET_BACKEND_URL`).

---

## 5. Frontend features: how each is built

### 5.1 Dragging devices onto the canvas

Files: `features/devices/DevicePalette.tsx`, `features/topology/TopologyCanvas.tsx`, `stores/editorStore.ts`, `lib/topology.ts`.

1. The palette buttons are `draggable`. On `dragstart` they put the device type in the browser drag data under a custom type (`application/paknet-device`).
2. The canvas wrapper handles `onDragOver` (allows the drop) and `onDrop`.
3. On drop, React Flow's `screenToFlowPosition(...)` converts the mouse position (screen pixels) into canvas coordinates, which account for the current zoom and pan.
4. The store action `addDevice(type, position)` finds the template from the catalog (loaded from `GET /device-types`) and calls `createDevice`:
   - ID such as `router-3fa91c0b2d`, next free name (`R1`, `R2`, ...), and the template's interfaces with unique IDs.
   - Switches start with VLAN 1 and every port in access VLAN 1.
5. It adds the device to `topology.devices` and a React Flow node `{ id, type: 'device', position, data: { deviceId } }` to `nodes`, selects it and marks the project unsaved.
6. **Click-to-add** (clicking instead of dragging) uses `findFreePosition` so new devices don't stack on top of each other.

Moving a device only changes the node's position. Positions are copied into `topology.layout` when saving (`buildTopology`).

### 5.2 Creating links

- Each device card has a green connection handle (shown on hover) and an invisible full-card drop target that is only active while a link is being dragged.
- React Flow calls `onConnect(source, target)`. The store runs `connectDevices`, which takes the **first free interface** on each device and creates a link with status `up` and cost 10. If a device has no free interface, a message is shown.
- Links are custom "floating" edges (`LinkEdge.tsx`): the line is drawn between the borders of the two device cards (`lib/geometry.ts`), parallel links between the same pair are offset, and each end is labelled with its interface name (for example `Gi0/0`). Down links are red, dashed and tagged DOWN.

### 5.3 Assigning IP addresses

Files: `features/devices/ConfigEditors.tsx`, `stores/editorStore.ts`, `stores/analysisStore.ts`, `backend/simulator/core/analysis.py`, `backend/simulator/addressing/ipv4.py`.

```
Click interface row → type "10.20.20.1/24" → Enter / click away
        │
        ▼
CommitInput → editorStore.updateInterface(deviceId, interfaceId, { ip })
        │         (saves an undo snapshot, marks project "unsaved")
        ▼
analysisStore notices topology changed → waits 350 ms → POST /topology/analyze
        │
        ▼
Backend: parse with Python ipaddress, run all checks
        │
        ▼
Response: issues[] + subnets{ network, mask, broadcast, first/last host, count }
        │
        ▼
UI: red/amber messages, subnet details under the interface, error badge on the device card
```

- Both `10.20.20.1/24` and `10.20.20.1 255.255.255.0` are accepted.
- The backend rejects network and broadcast addresses used as host addresses, missing masks, duplicates, overlapping subnets on a router, directly linked interfaces in different subnets, gateways outside the PC's subnet, and more. Problems do not block saving; you can save drafts.
- PCs and servers also have a **default gateway** field. The other way to get an address is **Get address by DHCP**, which calls `POST /simulate/dhcp` and applies the topology it returns.

### 5.4 Viewing, zooming and moving around the network

All of this comes from React Flow, configured in `TopologyCanvas.tsx`:

| Capability | How |
|---|---|
| Zoom | Mouse wheel / pinch, or the **+ / −** buttons (`<Controls>`), limited to 0.2× – 2.5× (`minZoom`, `maxZoom`) |
| Pan | Drag the empty background |
| Fit to screen | The fit button in `<Controls>`; `fitView` also runs on load and after opening a project or loading an example |
| Minimap | `<MiniMap pannable zoomable>`, bottom right; click or drag to jump around; node colours follow device type |
| Dotted grid | `<Background variant="dots">` |
| Snap to grid | `snapToGrid` with a 10 px grid so devices line up |
| Select | Click; **Shift + drag** for a box selection; Ctrl/Cmd/Shift click to add to a selection |
| Delete | Delete or Backspace removes the selection (links attached to a deleted device go too) |
| Undo / redo | Ctrl+Z / Ctrl+Y, up to 50 steps |

The right-hand **Inspector** panel shows the selected device or link, or an overview (counts and
checks) when nothing is selected.

---

## 6. How the simulation works

### 6.1 Request flow for one ping

```
PingForm "Ping" ──► simulationStore.ping()
                         │  POST /simulate/ping
                         │  { topology (current, even unsaved), source_device_id, destination_ip, ttl }
                         ▼
          backend/app/api/simulation.py  → simulator.packets.simulate_ping()
                         │
        ┌────────────────┴─────────────────┐
        ▼                                  ▼
 request packet (src → dst)         reply packet (dst → src), only if the request was delivered
        │
        ▼
 PingResult { success, summary, request{hops[]}, reply{hops[]} }  ──► browser
```

The backend keeps **no simulation state**. The browser sends the whole current topology with every
call, and the engine simulates it instantly and returns the result. That also means unsaved edits
can be tested.

### 6.2 What the engine does for one packet (`simulator/packets/engine.py`)

1. **Index the network** (`core/network.py`): devices, ports, which link each port uses, parsed IP addresses, and "operational" status (link up and both devices online).
2. **The sender decides** (`originate`):
   - A PC or server checks if the destination is in its own subnet. If yes, it sends directly. If not, it sends to its default gateway. With no gateway it drops with "no default gateway".
   - A router starts with a routing-table lookup.
3. **Layer 2 delivery** (`switching/l2.py`): a breadth-first search through switches finds the device that owns the next-hop IP. It follows access/trunk port rules and only forwards a VLAN the switch defines. If the target is in a different VLAN the packet is dropped with "VLAN isolation". Each switch crossed becomes a `switch` hop.
4. **At a router** (`route` hop):
   - Inbound ACL on the interface it arrived on.
   - TTL minus 1 (drop if it reaches 0).
   - Routing table lookup with **longest-prefix match**; no match means "no route".
   - Outbound ACL on the interface it will leave from.
   - Then Layer 2 delivery to the next hop, and the loop repeats.
5. **Delivery or drop:** if the device owns the destination IP, the packet is delivered; otherwise the loop continues, up to a hop limit.

Every step is saved as a `Hop` with: device, action, TTL, in/out interface, link ID, VLAN, the route
used, and a plain-English explanation.

### 6.3 Routing (`simulator/routing/table.py`)

1. **Connected routes:** each router interface with an IP on an operational link gives a route for its own subnet.
2. **Neighbours:** two routers are neighbours if they have interfaces in the same subnet that can reach each other at Layer 2 over working links. The cost of that adjacency is the link's cost.
3. **Dijkstra:** each router finds the cheapest path to every other router and installs routes to their networks via the first neighbour on that path (the "link-state" routes with their metric).
4. Results are cached for one request, because each request builds a fresh network index.

### 6.4 Link failure and recalculation

When a link is toggled, `POST /simulate/link-change`:
1. computes every router's table for the topology **before** and **after** the change,
2. returns the new topology and a list of route differences (router, prefix, old route, new route),
3. the browser updates the link's state and writes those differences to the event log.

The next ping builds the network from the new link states, so it follows the new best path
automatically. Packets are simulated instantly, so there are no packets "in flight" during a failure.

### 6.5 ACLs and DHCP

- **ACL** (`security/acl.py`): rules are checked in order; the first match decides; no match means deny. The trace records every ACL check and, for a denial, which router, ACL, direction, interface and rule number.
- **DHCP** (`services/dhcp.py`): finds a server with a pool in the client's VLAN, picks the lowest free address that is not excluded or already leased, produces the four DORA messages, and returns an updated topology with the client's IP, its gateway and a lease entry. A full pool returns a NAK.

### 6.6 Scenarios

`simulator/scenarios/pakistan.py` builds the seeded network in code. `scenarios/runner.py` lists each
scenario as a series of actions (ping, link up/down, DHCP, set IP) and runs them with the same engine.
Only the actions are scripted; the outcomes are never scripted.

---

## 7. State management and data flow (frontend)

### The seven Zustand stores (`frontend/src/stores/`)

| Store | Holds | Main actions |
|---|---|---|
| `editorStore` | `topology` (network configuration), `nodes` and `edges` (React Flow), selection, unsaved flag, undo/redo history, device catalog | `addDevice`, `connect`, `updateDevice`, `updateInterface`, `updateLink`, `deleteDevices`, `undo`, `redo`, `openProject` |
| `projectStore` | project list, backend online/offline, busy flags | `open`, `create`, `save`, `reload`, `rename`, `remove`, `checkHealth` |
| `analysisStore` | the latest result of `/topology/analyze` | `startAnalysis` (watches topology changes, debounced 350 ms) |
| `simulationStore` | the current ping result, the current step, playing flag, history | `ping`, `show`, `play`, `pause`, `setStep`, `clear` |
| `eventStore` | event log and packet counters | `logPing`, `logRouteChanges`, `log` |
| `toastStore` | notifications | `toast.success / error / info` |
| `uiStore` | which tab is shown (lab or dashboard) | `setView` |

### Two models, kept in sync

| Model | What it is | Where it lives |
|---|---|---|
| `topology` | The real network: devices, interfaces, IPs, VLANs, ACLs, links, costs | `editorStore.topology` (mirrors the backend `Topology`) |
| `nodes` / `edges` | What React Flow draws: only an ID, a type and a position | `editorStore.nodes` / `edges` |

A device node renders itself by looking up its device in `topology` (`useEditorStore(s => s.topology.devices.find(...))`).
Components subscribe only to the part they need, so editing one device does not re-render the whole canvas.

### One change, end to end (example: renaming a device)

1. User edits the name in the Inspector.
2. `updateDevice` creates a new `topology` object (immutably) and pushes the old one to the undo history; `dirty = true` (the "unsaved" badge appears).
3. The device card re-renders with the new name; `analysisStore` sees the topology change and re-runs the checks after 350 ms.
4. **Save** → `PUT /projects/{id}/topology` with `buildTopology(topology, nodes)` (positions copied into `layout`) → SQLite row updated → `dirty = false`.

Undo/redo: before each edit the store keeps a snapshot (topology plus nodes), up to 50. A whole
dragging gesture counts as one undo step.

---

## 8. How the animation works

The animation is a replay of the backend's hop list. The browser makes no decisions.

Files: `stores/simulationStore.ts`, `features/simulation/PacketPanel.tsx`, `features/topology/DeviceNode.tsx`, `features/topology/LinkEdge.tsx`.

1. **Data:** `allHops(result)` joins the request hops and then the reply hops into one list. `step` is the current index in that list.
2. **Playback:** `play()` starts a timer (`setInterval`, 750 ms) that increases `step` by one until the end. `pause()` stops it. The ◀ ▶ buttons and clicking a row call `setStep(i)`, which stops the timer and jumps there.
3. **Device highlight:** `nodeTraceState(state, deviceId)` returns one of: none, `visited`, `current` (green ring), `current-reply` (blue ring), or `dropped` (red ring). `DeviceNode` turns that into CSS classes (ring colour and a slight scale-up).
4. **Link highlight:** each hop carries the `link_id` it arrived on. `linkTraceState` marks that link `current` and earlier ones `visited`; `LinkEdge` draws them thicker, in green for the request and blue for the reply.
5. **The moving dot:** on the current link, `LinkEdge` renders an SVG circle with `<animateMotion dur="0.7s" fill="freeze" path=...>` along the line's path. Its React `key` changes every hop, so the animation restarts. The direction is chosen by checking whether the current hop's device is this edge's target; if not, the path is reversed.
6. **Detail panel:** `PacketPanel` lists every hop with its explanation. The right side shows the selected hop's TTL, interfaces, VLAN and route. A dropped hop shows the drop reason in red.
7. **Scenarios:** a scenario run returns all its steps at once, and the panel replays the first ping automatically. Clicking a later step replays that ping.

Because the timer only changes `step`, animation timing never affects the simulation result.

---

## 9. Where to find things in the code

| Topic | Files |
|---|---|
| Network data models | `backend/simulator/core/topology.py`, `frontend/src/types/topology.ts` |
| IP and subnet logic | `backend/simulator/addressing/ipv4.py`, `backend/simulator/core/analysis.py` |
| Switching and VLANs | `backend/simulator/switching/l2.py` |
| Routing | `backend/simulator/routing/table.py` |
| Packet engine | `backend/simulator/packets/engine.py` |
| ACL / DHCP | `backend/simulator/security/acl.py`, `backend/simulator/services/dhcp.py` |
| Seeded network and scenarios | `backend/simulator/scenarios/pakistan.py`, `runner.py` |
| API routes | `backend/app/api/projects.py`, `system.py`, `analysis.py`, `simulation.py` |
| Database | `backend/app/database/session.py`, `backend/app/models/project.py`, `backend/app/services/projects.py` |
| Canvas, nodes, links | `frontend/src/features/topology/` |
| Palette and inspector panels | `frontend/src/features/devices/` |
| Packet trace panel | `frontend/src/features/simulation/` |
| Dashboard and scenarios | `frontend/src/features/dashboard/`, `features/scenarios/` |
| State | `frontend/src/stores/` |
| Backend calls | `frontend/src/api/client.ts` |

## 10. Known limits

OSPF-inspired (not full OSPF), ICMP ping only, no MAC address tables or spanning tree, one router
interface per VLAN (no router-on-a-stick), no DHCP relay, and events are logged in the browser rather
than streamed over WebSockets. Details are in `docs/networking-model.md`.
