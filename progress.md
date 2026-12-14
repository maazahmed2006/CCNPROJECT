# PakNet --- Development Progress & Agent Handoff

> **Purpose:** This file preserves the project's actual implementation
> state between AI coding sessions.
>
> **Mandatory:** Every coding agent must read this file before work and
> update it before ending a session. Keep this file factual. Never mark
> a feature complete without verifying it.

------------------------------------------------------------------------

# 1. Current project status

**Project:** PakNet --- Pakistan Disaster Response & Emergency
Communication Network Simulator\
**Specification:** `project.md`\
**Overall status:** MVP feature-complete (Phases 0--6 implemented,
Phase 7 docs written). Verified by automated tests and build only
since Session 4 (owner's pace rule); no browser run of the new UI.\
**Current phase:** Phase 7 --- polish / optional live browser check\
**Last updated:** 2026-12-07\
**Last verified commit:** see `git log`; Session 6 work uncommitted
until the owner pushes\
**Active branch:** `master`, remote `origin` =
`https://github.com/maazahmed2006/CCNPROJECT.git` (the user pushes).

## Current one-line summary

Packet forwarding, VLAN switching, link-state routing with failover,
ACLs, DHCP, the seeded four-site Pakistan network, all 8 guided
scenarios, a dashboard with event log, README and networking-model doc
exist. Backend 60 pytest tests pass (all 8 scenarios asserted);
frontend 36 Vitest tests and `npm run build` pass. Not done: WebSocket
event streaming (events are logged client-side from backend results),
MAC learning, router-on-a-stick, DHCP relay. The owner commits and
pushes personally; see section 2.

------------------------------------------------------------------------

# 2. Read this before continuing

At the beginning of every session:

1.  Read `project.md`.
2.  Read this `progress.md`.
3.  Inspect the actual repository and current git status.
4.  Verify the latest completed work against the code and tests.
5.  Continue from **Next task** below.
6.  Do not recreate or overwrite existing work simply because it is
    unfamiliar.

At the end of every session:

1.  Run the relevant tests, type checks, linting and/or build.
2.  Record exact results, including failures.
3.  Update current status, phase, completed tasks and next task.
4.  Record changed files and important decisions.
5.  Add a dated session entry to the history.
6.  Leave unresolved work clearly marked.

If the agent cannot run a command, say so. Do not claim it passed.

## Git and GitHub rule (set by the user, 2026-12-07)

-   **The agent must never run `git push`** and must not add or change
    git remotes. The user pushes every change personally so that they
    remain the contributor on GitHub.
-   **The agent does not create commits.** Leave changes uncommitted
    in the working tree for the user to review, commit and push.
-   **As soon as a feature is finished and verified, stop and tell the
    user it is ready to push.** List the files changed, the tests run
    and ready-to-run commands (`git add <paths>` and
    `git commit -m "..."`, one pair per feature). Do this regularly
    during a session, not only at the end. Wait for the user before
    starting the next feature.
-   The full rule is also in `project.md` section 1, "Git and
    contribution rules".

------------------------------------------------------------------------

# 3. Current implementation checklist

Items are ticked only after they were built and verified. Notes say how.

## Repository and setup

-   [x] Repository inspected (Session 1)
-   [x] Existing code and dependencies identified (none existed before
    Session 2)
-   [x] Frontend run command verified (`npm run dev`, Session 3)
-   [x] Backend run command verified (uvicorn smoke test, Session 2)
-   [ ] README setup instructions written
-   [x] Git status and active branch recorded

## Frontend

-   [x] React + TypeScript application (Vite 8, React 19, TS 7)
-   [x] Main application layout (top bar, palette, canvas, inspector,
    status bar)
-   [x] React Flow topology canvas (`@xyflow/react` 13)
-   [x] Device palette (catalog from `GET /device-types`; drag or click)
-   [x] Custom router node
-   [x] Custom switch node
-   [x] Custom PC/endpoint node
-   [x] Custom server node (all four are one `DeviceNode` styled by
    type)
-   [x] Link creation and selection (drag from green dot onto any part
    of another device; floating edges with port labels)
-   [x] Device configuration panel (name, site, online/offline,
    interface list; link ports and up/down). Phase 1 fields only.
-   [x] Project save/load integration (verified in browser, Session 3)
-   [x] Extras: undo/redo, JSON export/import, unsaved badge, Ctrl+S,
    last project reopens on refresh, backend health poll, error toasts
    that select the entity the backend complained about
-   [ ] Packet animation driven by backend trace
-   [ ] Packet inspector
-   [ ] Dashboard
-   [ ] Scenario controls

## Backend and persistence

-   [x] FastAPI application (`backend/app/main.py`, `create_app()`)
-   [x] Health-check endpoint (`GET /api/v1/health`, also checks DB)
-   [x] Pydantic request/response schemas (`backend/app/schemas/`)
-   [x] Database connection (SQLite via SQLAlchemy,
    `backend/app/database/session.py`)
-   [x] Project persistence (CRUD, tested)
-   [x] Topology persistence (GET/PUT, round trip tested)
-   [x] Device/interface/link domain models (Phase 1 subset only: no IP,
    VLAN, routing or ACL fields yet)
-   [ ] WebSocket simulation events

## Simulation engine

-   [x] Engine independent of FastAPI (`backend/simulator/` imports only
    Pydantic and the standard library; unit tests run without a server)
-   [ ] IPv4/subnet validation
-   [ ] VLAN model
-   [ ] Layer 2 forwarding
-   [ ] Inter-VLAN routing
-   [ ] Packet data model
-   [ ] Endpoint gateway decision
-   [ ] Longest-prefix route lookup
-   [ ] TTL handling
-   [ ] Packet trace and drop reasons
-   [ ] Routing table
-   [ ] OSPF-inspired link-state calculation
-   [ ] Link failure and route recalculation
-   [ ] ACL evaluation
-   [ ] DHCP allocation and DORA trace
-   [ ] Central simulated server

## Pakistan example scenario

-   [ ] Islamabad HQ
-   [ ] Muzaffarabad regional centre
-   [ ] Abbottabad regional centre
-   [ ] Gilgit regional centre
-   [ ] Police VLAN 10
-   [ ] Rescue VLAN 20
-   [ ] Medical VLAN 30
-   [ ] Administration VLAN 40
-   [ ] Server VLAN 50
-   [ ] Explicit endpoint/gateway addresses
-   [ ] Non-overlapping WAN subnets
-   [ ] Redundant WAN paths and explicit costs
-   [ ] Scenario validated by automated tests

## Demonstrations

-   [ ] Inter-city packet delivery
-   [ ] VLAN isolation
-   [ ] Authorized inter-VLAN communication
-   [ ] ACL denial
-   [ ] DHCP allocation
-   [ ] WAN failover
-   [ ] No-route failure
-   [ ] Link restoration

------------------------------------------------------------------------

# 4. Current phase and next task

## Phase 0 --- Repository inspection and plan

**Status:** Complete. The user approved the Phase 1 plan on 2026-12-07
and asked for a feature-rich result, not a minimal one.

### Repository assessment (Session 1, before any code)

-   Repo root `C:\Users\Hamza 2\Desktop\CCNPROJECT` is the `paknet/`
    folder from `project.md` section 9.
-   It held only `.git/`, `project.md` and `progress.md`. Branch
    `master`, no commits, no remote.

### Local toolchain (verified 2026-12-07)

-   Python 3.13.5 (`python`; the `py` launcher is not installed), pip
    26.1.1, `venv` available, SQLite 3.49.1 bundled with Python.
-   Node v24.21.0, npm 11.19.0. pnpm and yarn are not installed, so
    npm is the package manager.
-   Git 2.53.0.windows.2. GitHub CLI (`gh`) is not installed.
-   Git identity configured: user.name `Maaz`.
-   npm and PyPI are reachable (`npm view vite` → 8.4.1,
    `@xyflow/react` → 13.0.3, PyPI `fastapi` → 0.165.2).

### Phase 0 exit criteria

-   [x] Repository inspected
-   [x] Existing implementation documented
-   [x] Run commands identified
-   [x] Initial architecture agreed
-   [x] Phase 1 task list prepared

## Phase 1 --- Runnable skeleton and topology editor

**Status:** Complete (Session 3). Acceptance criterion met: a user can
create a small topology in the browser, persist it through the backend
and reload it (verified with a headless Edge test, section 8).

### Phase 1 checklist

-   [x] Frontend starts successfully
-   [x] Backend starts successfully (uvicorn on port 8000)
-   [x] Frontend can call backend health endpoint (through Vite proxy)
-   [x] Main application layout exists
-   [x] React Flow canvas exists
-   [x] User can add basic device nodes
-   [x] User can connect nodes
-   [x] Topology can be saved through backend
-   [x] Topology can be reloaded from backend
-   [x] Save/reload works from the browser
-   [x] Backend tests pass (30 passed)
-   [x] Frontend tests pass (34 passed)

## Phase 2 --- Domain model and configuration

**Status:** Done (Session 4). Acceptance met: invalid addressing and
device/link configuration produce clear errors (unit-tested).

-   Schema v2 (`simulator/core/topology.py`): `Interface.ip` (CIDR text,
    or "addr mask"), `mode` access/trunk, `access_vlan`,
    `allowed_vlans` (empty = all); `Device.gateway`, `Device.vlans`;
    `Link.cost` (default 10). v1 documents still load.
-   `simulator/addressing/ipv4.py`: parse/validate with `ipaddress`
    (rejects network/broadcast/no-mask/32), subnet info.
-   `simulator/core/analysis.py` → `POST /api/v1/topology/analyze`:
    errors/warnings, not blocking save. Codes: `invalid_ip`,
    `switch_port_has_ip`, `duplicate_ip`, `overlapping_subnets`,
    `link_subnet_mismatch`, `access_vlan_missing`, `vlan_not_defined`,
    `duplicate_vlan`, `port_mode_mismatch`, `access_vlan_mismatch`,
    `port_mode_ignored`, `endpoint_no_ip`, `no_default_gateway`,
    `invalid_gateway`, `gateway_not_in_subnet`, `gateway_is_self`,
    `gateway_not_router`.
-   Frontend: debounced analysis on every edit (`stores/analysisStore.ts`);
    inspector interface rows expand to edit IP or switch mode/VLAN and
    show network/mask/broadcast/host range; gateway field; switch VLAN
    editor with one-click PakNet department VLANs; link cost; issue
    lists (overview, device, link) that select the entity; red error
    badge and IP on device cards. New switches default to access VLAN 1.

## Phase 3 --- Basic packet forwarding

**Status:** In progress (Session 5, paused by the owner).

-   Backend done and tested (`pytest` 51 passed):
    `simulator/core/network.py` (indexes, operational interfaces),
    `simulator/switching/l2.py` (VLAN-aware L2 BFS; access/trunk,
    native VLAN 1; no MAC learning or STP),
    `simulator/routing/table.py` (connected routes + longest-prefix
    match), `simulator/packets/engine.py` (host local/remote decision,
    gateway, router TTL, drop reasons, echo request + reply),
    `app/api/simulation.py` (`POST /simulate/ping`,
    `POST /topology/routes`), `tests/test_forwarding.py`.
-   Frontend written but **not yet built or tested** (the build was
    interrupted): `stores/simulationStore.ts`,
    `features/simulation/PacketPanel.tsx` (hop list, playback, hop
    details), `features/simulation/PingForm.tsx` (ping form + router
    routing table), trace highlighting in `DeviceNode.tsx` and a moving
    packet dot in `LinkEdge.tsx`, wired into `Inspector.tsx` and
    `TopologyCanvas.tsx`; types and API client updated.
-   Known limitation: only connected routes, so multi-router pings
    drop with `no_route` until Phase 5 (link-state routing).

### Next task

1.  Run `npm run build` and `npm test` in `frontend/`; fix any errors.
2.  Then start Phase 4 (VLAN inter-routing, ACLs, DHCP).

### Original Phase 3 plan

Packet model + engine in `backend/simulator/packets/` (no FastAPI):
endpoint local/remote decision, gateway, L2 path through switches
respecting VLANs, router connected routes + longest-prefix match, TTL,
drop reasons with explanations. `POST /api/v1/simulate/ping` returning
the hop trace. Frontend: ping dialog, hop list inspector, animate the
backend trace on the canvas.

Do not begin Phase 2 until Phase 1 acceptance criteria in `project.md`
are met or the user explicitly changes priorities.

### Agreed Phase 1 plan

Layout (repo root = `paknet/` from the spec):

-   `backend/app/` FastAPI app, SQLite via SQLAlchemy. **Done.**
-   `backend/simulator/core/` Pydantic topology models and structural
    validation with no FastAPI or DB imports. **Done.**
-   `backend/tests/` pytest with FastAPI `TestClient` and an in-memory
    SQLite database. **Done.**
-   `frontend/` Vite + React + TypeScript, Tailwind, `@xyflow/react`,
    Zustand, Vitest + React Testing Library. **Done (Session 3).**

Frontend structure (`frontend/src/`): `types/topology.ts` (mirrors the
backend models), `api/client.ts` (fetch wrapper, `ApiError`),
`lib/topology.ts` (pure edit helpers), `lib/flow.ts` (Topology ↔ React
Flow mapping, free-spot placement), `lib/geometry.ts` (floating
edges), `stores/editorStore.ts` (topology, nodes/edges, selection,
undo/redo), `stores/projectStore.ts` (backend calls), `stores/toastStore.ts`,
`features/topology/` (canvas, `DeviceNode`, `LinkEdge`),
`features/devices/` (palette, inspector), `features/projects/ProjectBar.tsx`,
`components/` (dialog, toasts, status bar). React Flow nodes and edges
carry only IDs; device and link configuration lives in the store's
`topology`. Positions live on React Flow nodes while editing and are
written into `layout` when saving.

Implemented data models (`backend/simulator/core/topology.py`):

-   `Device`: `id`, `name`, `type` (`router` | `switch` | `pc` |
    `server`), `site` (optional), `status` (`online` | `offline`,
    default `online`), `interfaces: Interface[]`.
-   `Interface`: `id`, `name`.
-   `Link`: `id`, `a: {device_id, interface_id}`,
    `b: {device_id, interface_id}`, `status` (`up` | `down`, default
    `up`).
-   `Topology`: `version` (1), `devices`, `links`, `layout` (map of
    device ID to `{x, y}`).
-   IDs must match `^[A-Za-z0-9_.:\-]+$` (1--64 chars). Unknown fields
    are rejected (`extra="forbid"`).
-   `Project` DB row (`backend/app/models/project.py`): `id`, `name`,
    `description`, `topology` (JSON), `created_at`, `updated_at`.

Device catalog (`backend/simulator/core/catalog.py`), default
interfaces per type:

-   Router: `Gi0/0`--`Gi0/3`.
-   Switch: `Fa0/1`--`Fa0/8`, `Gi0/1`--`Gi0/2`.
-   PC: `eth0`.
-   Server: `eth0`, `eth1`.

Structural validation (`backend/simulator/core/validation.py`), error
codes: `duplicate_device_id`, `duplicate_device_name` (case-insensitive),
`duplicate_interface_id`, `duplicate_interface_name`,
`link_unknown_device`, `link_unknown_interface`,
`link_interface_device_mismatch`, `link_same_device`,
`interface_already_linked`, `duplicate_link_id`,
`layout_unknown_device`.

Implemented API (`/api/v1`):

  Method   Path                        Purpose
  -------- --------------------------- ------------------------------
  GET      `/health`                   `{status, version, database}`
  GET      `/device-types`             Device catalog for the palette
  GET      `/projects`                 Summaries with device/link counts
  POST     `/projects`                 Create (optional topology) → 201
  GET      `/projects/{id}`            Project with topology
  PATCH    `/projects/{id}`            Rename / edit description
  DELETE   `/projects/{id}`            Delete → 204
  GET      `/projects/{id}/topology`   Topology only
  PUT      `/projects/{id}/topology`   Replace topology (validated)

All errors use one shape:
`{"error": {"code", "message", "details": [{code, message, entity_id,
location}]}}`. Invalid topologies return 422 `topology_invalid` and are
not saved. Schema errors return 422 `request_validation_failed`.
Missing projects return 404 `project_not_found`. Timestamps are
returned as UTC with a `Z` suffix.

Planned frontend features: header with project picker, backend health
badge, Save and Reload buttons; device palette loaded from
`/device-types`; React Flow canvas with custom router, switch, PC and
server nodes; connect, select, delete, zoom, pan and fit view; a side
panel for the selected device or link (name editable). A Zustand store
converts between the backend `Topology` and React Flow nodes/edges.
Frontend tests: Vitest for the topology ↔ React Flow mapping round
trip; `npm run build` as the type check.

------------------------------------------------------------------------

# 5. Known issues and blockers

  -------------------------------------------------------------------------
  ID   Issue                   Impact             Status   Next action
  ---- ----------------------- ------------------ -------- ----------------
  1    Session 1 edits to      Handoff record     Open     Agents: after
       `progress.md` were      can silently go             editing this
       overwritten on disk,    stale                       file, re-read it
       most likely by an                                   from disk
       older copy open in the                              (`Select-String`
       editor being saved.                                 or
                                                           `Get-Content`)
                                                           to confirm.
                                                           User: avoid
                                                           saving an old
                                                           editor copy.

  2    `requirements.txt`      Fresh install      Resolved Session 3: clean
       not verified in a clean                    (S3)     venv + `pip install
       venv.                                               -r` → 30 passed.

  3    Production JS bundle is None for a local   Open     Optional: split
       506 kB minified; Vite   tool                        vendor chunk.
       prints a size warning.

  4    Vite dev server listens Use                Open     Open the app at
       on `localhost` (IPv6    `localhost:5173`,           `http://localhost:5173`.
       `::1`), not             not
       `127.0.0.1`.            `127.0.0.1:5173`
  -------------------------------------------------------------------------

Do not remove an issue from this table until it is resolved and
verified. Add useful reproduction steps for bugs.

------------------------------------------------------------------------

# 6. Technical decisions

Record decisions that future agents should not casually reverse.

  -----------------------------------------------------------------------
  Area                    Current decision        Reason / notes
  ----------------------- ----------------------- -----------------------
  Frontend                React + TypeScript      Interactive topology UI

  Topology canvas         `@xyflow/react`         Nodes, edges and canvas
                                                  interactions

  Backend                 Python + FastAPI        API and simulation
                                                  orchestration

  Simulation engine       Independent Python      Testable without web
                          package                 server

  Graph algorithms        NetworkX where useful   Topology and shortest
                                                  paths (not installed
                                                  yet; add in Phase 5)

  Database                SQLite initially        Simple local
                                                  development

  Persistence             SQLAlchemy              Database abstraction

  Topology storage        One JSON column per     Agreed 2026-12-07. The
                          project                 simulator loads whole
                                                  topologies; normalize
                                                  later if needed

  Schema creation         `create_all` at app     Agreed 2026-12-07. Add
                          startup                 Alembic when the schema
                                                  stabilizes

  Canvas positions        `Topology.layout`,      Keeps React Flow
                          separate from devices   presentation data out
                                                  of network config

  API errors              `{error: {code,         One shape for every
                          message, details}}`     error response

  Python environment      `backend/.venv`         Agreed 2026-12-07

  Package manager         npm                     Only one installed

  Test HTTP client        `httpx2` instead of     Starlette deprecates
                          `httpx`                 `httpx` for TestClient;
                                                  `httpx2` removed the
                                                  warning

  Frontend state          Zustand                 Shared UI state

  Live events             WebSockets              Simulation event stream

  Testing                 Pytest; Vitest/RTL      Backend and frontend
                                                  verification

  Routing model           Educational             Do not claim full OSPF
                          OSPF-inspired           compliance
                          link-state model

  Git workflow            User commits and        Set by user 2026-12-07
                          pushes; agent never     so the user remains
                          pushes or commits       the GitHub contributor
  -----------------------------------------------------------------------

When a decision changes, record the date, old decision, new decision and
reason. Do not silently change architecture.

------------------------------------------------------------------------

# 7. Commands and environment

All backend commands run from the `backend/` folder in PowerShell.

## Frontend

Run from `frontend/`. Versions: Vite 8.4, React 19.3, TypeScript 7.0
(native compiler: no `baseUrl`, `moduleResolution: "bundler"`),
Tailwind 4.3 (`@tailwindcss/vite`), `@xyflow/react` 13.0, Zustand 5.1,
Vitest 5.1, jsdom 31.

-   Install command: `npm install` (verified)
-   Development command: `npm run dev` → `http://localhost:5173`, proxies
    `/api` to `http://127.0.0.1:8000` (verified). Override the target
    with `PAKNET_BACKEND_URL`.
-   Build command: `npm run build` (runs `tsc -b`, verified)
-   Test command: `npm test` (= `vitest --run`, verified)
-   Note: `npm create vite` hung on an interactive prompt in this
    environment; the frontend config files were written by hand.

## Backend

-   Python version: 3.13.5 (verified)
-   Environment setup command: `python -m venv .venv` (verified)
-   Install command: `.venv\Scripts\python -m pip install -r
    requirements.txt` (verified in a clean venv, Session 3)
-   Development command:
    `.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000`
    (verified without `--reload`)
-   Test command: `.venv\Scripts\python -m pytest` (verified)
-   API docs while running: `http://127.0.0.1:8000/docs`

## Database

-   Database: SQLite file `backend/paknet.db`, created on startup
    (ignored by git). Tests use in-memory SQLite.
-   Migration/setup command: none; tables are created at startup.

## Environment variables

-   `PAKNET_DATABASE_URL` (optional), for example
    `sqlite:///./paknet.db`. Default is `backend/paknet.db`.
-   `PAKNET_CORS_ORIGINS` (optional, comma-separated), default
    `http://localhost:5173,http://127.0.0.1:5173`.

Record variable names and safe example values only. Never write API
keys, passwords, tokens or other secrets into this file.

------------------------------------------------------------------------

# 8. Test and verification record

  -----------------------------------------------------------------------------
  Date         Area      Command                        Result   Notes
  ------------ --------- ------------------------------ -------- --------------
  2026-12-07   Backend   `.venv\Scripts\python -m       Passed   30 passed, 1
                         pytest`                                 deprecation
                                                                 warning from
                                                                 `httpx`

  2026-12-07   Backend   same, after switching to       Passed   30 passed, no
                         `httpx2`                                warnings

  2026-12-07   Backend   uvicorn on port 8000, then     Passed   health ok, DB
                         health, create, list, delete            ok, project
                         via `Invoke-RestMethod`                 created,
                                                                 listed and
                                                                 deleted

  2026-12-07   Frontend  `npm test`                     Passed   34 passed (5
                                                                 files)

  2026-12-07   Frontend  `npm run build` (incl. `tsc    Passed   Bundle-size
                         -b`)                                    warning only

  2026-12-07   Backend   clean venv, `pip install -r    Passed   30 passed
                         requirements.txt`, pytest

  2026-12-07   E2E       headless Edge script via       Passed   See below; no
                         `playwright-core` (kept                 console errors
                         outside the repo in
                         `%LOCALAPPDATA%\Temp\paknet-e2e`)
  -----------------------------------------------------------------------------

E2E browser run (both servers live): create project → add router,
switch and 2 PCs at site Muzaffarabad → drag 3 links → rename router to
`MZD-R1` → set SW1--PC2 link down (DOWN label shown) → Save (unsaved
badge cleared) → full page reload → same 4 nodes, 3 edges, names and
DOWN label; backend API returned 4 devices `@Muzaffarabad`, links
`up, up, down`, 4 layout entries → delete project from the UI. The
first two runs found real bugs, fixed in Session 3 (section 9). The
E2E script is not part of the repo yet.

Frontend tests cover: Topology ↔ React Flow round trip, layout
rounding, grid fallback, non-overlapping placement; name generation,
device creation IDs, connect (free ports, no free ports, self-links),
device removal cascades, local checks, stats; editor store (open,
add, connect, delete cascade, update, undo/redo, redo cleared, select
sync, markSaved); API client (JSON body, error shape, non-JSON errors,
network failure, 204); Inspector (overview, duplicate-name rejection,
rename, link toggle/delete, in-use ports disabled).

Backend tests cover: health; device catalog; project create, list,
rename, delete, 404s; blank name rejection; topology save/reload round
trip (devices, link status, layout); invalid topology rejected with 422
and not saved; schema errors use the standard error shape; every
structural validation code; schema rejection of unknown device types,
bad IDs, blank names, unknown fields and bad link status.

Distinguish: - **Passed:** command completed and relevant checks
passed. - **Failed:** command ran and checks failed. - **Not run:** no
verification performed. - **Blocked:** unable to run due to a recorded
blocker.

A successful frontend build does not prove the backend simulation works.
Test each networking feature independently.

------------------------------------------------------------------------

# 9. Session history

Append a new entry for every meaningful AI coding session. Do not delete
previous entries.

## Session 0 --- Project handoff files prepared

**Date:** 2026-12-07\
**Status:** Specification and progress template created; repository
implementation not inspected.

### Prepared

-   `project.md`: product vision, requirements, architecture, networking
    behaviours, IP plan, development phases and agent instructions.
-   `progress.md`: continuity protocol, implementation checklist,
    current phase, next task, decisions and session history.

### Verified

-   The two planning documents were generated.
-   No application code or runtime behaviour has been verified.

## Session 1 --- Phase 0 repository inspection

**Date:** 2026-12-07\
**Status:** Phase 0 inspection complete; Phase 1 plan proposed.

### Commands run

-   `git status; git branch -a; git log` → branch `master`, no commits,
    both Markdown files untracked.
-   `Get-ChildItem -Force` → only `.git`, `project.md`, `progress.md`.
-   Toolchain versions recorded in section 4.

### Files changed

-   `progress.md` only. Most of these edits were later lost on disk
    (issue 1) and were rewritten in Session 2.

## Session 2 --- Phase 1 backend

**Date:** 2026-12-07\
**Status:** Backend part of Phase 1 done and tested. Frontend not
started. Session paused by the user.

### What happened

1.  User approved the Phase 1 plan and asked for a feature-rich
    project.
2.  Added `.gitignore` (Python, venv, SQLite files, node_modules,
    build output, `.env`).
3.  Created `backend/.venv` and installed FastAPI 0.165.2, uvicorn
    0.55.0, Pydantic 2.14.4, SQLAlchemy 2.1.10, pytest 9.2.0 and
    httpx2 2.18.0.
4.  Implemented the simulator topology models, device catalog and
    structural validation, and the FastAPI app with project and
    topology endpoints (details in section 4).
5.  Ran tests and a live smoke test (section 8).
6.  Made two local commits: `29073be` (docs and `.gitignore`) and
    `36e7dec` (backend). Nothing was pushed; there is no remote.
7.  Started `npm create vite` for the frontend; the user cancelled it
    before it ran.
8.  The user set the git rule in section 2: the agent never commits or
    pushes, and tells the user when a feature is ready to push. Added
    that rule to `project.md` section 1.

### Files changed

-   New: `.gitignore`, `backend/requirements.txt`, `backend/pytest.ini`,
    `backend/app/` (`main.py`, `config.py`, `errors.py`, `api/`,
    `database/`, `models/`, `schemas/`, `services/`),
    `backend/simulator/` (`core/topology.py`, `core/catalog.py`,
    `core/validation.py`), `backend/tests/` (`conftest.py`,
    `test_api.py`, `test_topology_validation.py`).
-   Updated: `progress.md` (rewritten), `project.md` (git rule).
    These two updates are uncommitted for the user to commit and push.

### Next session must

1.  Confirm with the user that the docs update has been pushed, or
    leave it as is.
2.  Start the "Next task" in section 4: scaffold the frontend.

## Session 6 --- Phases 3--7 completed (fast pass)

**Date:** 2026-12-07\
**Status:** MVP features implemented; tests + build pass.

-   Phase 3 frontend built: ping form, trace panel with playback,
    canvas highlighting and moving packet dot, router routing table.
-   Phase 4: ACLs (`simulator/security/acl.py`; first match, implicit
    deny, in/out per router interface; trace records `acl_checks` and
    `denied_by`). DHCP (`simulator/services/dhcp.py`; pools, exclusions,
    leases, exhaustion NAK, DORA trace, same-VLAN only).
-   Phase 5: link-state routing in `simulator/routing/table.py`
    (neighbours via L2 reachability, Dijkstra with link costs,
    `routing_enabled` per router, route `path`). `POST
    /simulate/link-change` returns per-router route diffs.
-   Phase 6: seeded topology `simulator/scenarios/pakistan.py` (4
    routers, 4 switches, 8 PCs, 1 server, 5 WAN links with costs,
    SERVER-ACCESS ACL on R-ISB, Gilgit DHCP pool) and 8 scenarios in
    `simulator/scenarios/runner.py`. Endpoints: `GET /example-topology`,
    `GET /scenarios`, `POST /scenarios/{id}/run`, `POST
    /topology/status`, `POST /simulate/dhcp`. Frontend: scenario panel
    + "Load Pakistan network" in the left sidebar, Dashboard & events
    tab (Recharts 3.11), event store, ACL/DHCP/routing editors.
-   Phase 7: `README.md`, `docs/networking-model.md`.
-   Schema: still version 2 (new fields have defaults): `acl_in`,
    `acl_out`, `Device.acls`, `Device.dhcp_pools`,
    `Device.routing_enabled`.
-   Checks: `pytest` 60 passed; `npm test` 36 passed; `npm run build`
    passed. No browser run.
-   Known gaps: no WebSocket stream; no MAC table/STP; no
    subinterfaces; no DHCP relay; JS bundle size warning.

### Next task

Optional: run both servers and click through the 8 scenarios in the
browser to catch UI issues; otherwise the project is ready to present.

## Session 7 --- Light minimal UI and project guide

-   UI switched from the dark slate/neon theme to a light neutral one:
    every `slate-*` class became `neutral-*` with the scale reversed
    (cards white, text `neutral-900`), accent colours use darker shades
    for text, the primary button is `neutral-900`, hard-coded hex
    colours (links, canvas, charts, minimap) updated, React Flow forced
    to light mode, `text-[10–11px]` raised to `text-xs`, body 14px.
-   Added `PAKNET_GUIDE.md`: project overview, features, full
    addressing/VLAN/WAN/ACL/DHCP plan, Packet Tracer build with switch
    and router IOS configs, scenario steps, PakNet vs PT differences.
-   Checks: `npm run build` passed, `npm test` 36 passed. Not viewed in
    a browser.

-   Added `SIMULATIONS.md`: all 8 scenarios explained step by step
    (hop tables, route changes, what to say, likely questions), extra
    live experiments, a 10-minute presentation order and dashboard
    notes. Traces and experiments were generated by running the real
    engine on the seeded network, not written from memory.

-   Added `TECHNICAL_GUIDE.md`: tech stack, database (SQLite file
    `backend/paknet.db`, one `projects` table with a JSON topology
    column, four ways to view it), all 18 API routes (read from the
    OpenAPI schema), and how drag and drop, linking, IP assignment,
    zoom/pan, simulation, state stores and animation work.

-   Pre-demo browser smoke test (headless Edge, both servers): load
    Pakistan network (17 devices, 23 links), run scenarios 1, 4, 5, 6,
    7, check DHCP button and ping form, open dashboard, delete project;
    no console errors. Found and fixed: overview showed "0 / 17 online"
    because the seeded topology lacked default `status` values (backend
    now returns a validated, fully defaulted topology; frontend treats a
    missing status as online/up); trace panel covered the lower half of
    the network (now a panel below the canvas, view refits when a trace
    opens); seeded layout compacted (Gilgit top-centre). `PacketPanel.tsx`
    was found with scrambled characters on disk (cause unknown) and was
    restored from git and re-themed; a scan of all source files found no
    other corruption. Guide count corrected to 17 devices.
-   Checks: `pytest` 60 passed; `npm test` 36 passed; `npm run build`
    passed.

-   Beginner-friendly wording pass (text only; logic, hops and
    results unchanged): every hop explanation in `packets/engine.py`,
    `switching/l2.py` and `services/dhcp.py`, ping summaries, the 8
    scenario descriptions and step titles/summaries in
    `scenarios/runner.py`, and the trace panel labels in
    `PacketPanel.tsx` (Start/Switch/Router/Arrived/Stopped, plain drop
    reasons, a larger "what is happening" box for the current step).
    Scenario titles, API field names and drop-reason codes are
    unchanged. `pytest` 60 passed, `npm test` 36 passed, build passed.

### Future roadmap (requested by owner, 2026-12-07; not started)

1.  UI polish pass (layout of the seeded network, clearer trace
    panel, better dashboard).
2.  More features (candidates: WebSocket event stream, HTTP/DNS
    services on the server, router-on-a-stick subinterfaces, DHCP
    relay, MAC tables).
3.  Scale from 4 cities to a nationwide emergency network (e.g.
    provincial hubs + many districts), generated from data rather
    than hand-written; check engine performance (routing and L2
    search are recalculated per request) and canvas readability
    (grouping/collapsing sites).

## Session 4 --- Phase 2 addressing and VLAN configuration

**Date:** 2026-12-07\
**Status:** Phase 2 done. Owner asked for faster work with lighter
testing (recorded in `project.md`, "Pace").

-   Checks: backend `pytest` 42 passed (8 new in
    `tests/test_analysis.py`); frontend `npm test` 34 passed;
    `npm run build` passed. No browser run.
-   Files: `backend/simulator/core/topology.py`,
    `backend/simulator/core/analysis.py`, `backend/simulator/addressing/`,
    `backend/app/api/analysis.py`, `backend/app/main.py`,
    `backend/tests/test_analysis.py`, `backend/tests/test_api.py`;
    `frontend/src/types/topology.ts`, `api/client.ts`,
    `lib/topology.ts`, `stores/editorStore.ts`,
    `stores/analysisStore.ts`, `App.tsx`,
    `features/devices/ConfigEditors.tsx`, `features/devices/Inspector.tsx`,
    `features/topology/DeviceNode.tsx`; `project.md`, `progress.md`.

## Session 3 --- Phase 1 frontend and browser verification

**Date:** 2026-12-07\
**Status:** Phase 1 complete and verified end-to-end.

### What happened

1.  The user pushed the Session 2 work (`4b33bf1`) and added remote
    `origin`.
2.  Built the frontend (structure and features in section 4). The user
    committed and pushed it as `16a0ff6`, `e42351b`, `07e033f`,
    `5bd7e2a`.
3.  Ran the app in headless Edge. Bugs found and fixed (uncommitted):
    -   Click-to-add stacked new devices on top of each other. Fix:
        `findFreePosition` in `lib/flow.ts` places them in the nearest
        free spot (unit test added).
    -   Dropping a link onto a device did nothing, because nodes only
        had a source handle. Fix: each `DeviceNode` has a whole-card
        target handle that only takes pointer events while a link is
        being dragged, and highlights valid drop targets.
    -   Reopening the last project on page refresh did nothing, because
        React StrictMode's effect cleanup cancelled the startup
        sequence. Fix in `App.tsx`.
    -   PC nodes showed the type as "Pc". Added `TYPE_LABEL`.
4.  Verified the backend install from `requirements.txt` in a clean
    venv (issue 2 resolved).
5.  A mistaken `npm install` briefly created `package.json`,
    `package-lock.json` and `node_modules/` in the repo root; they were
    removed straight away and never committed.
6.  The user asked to receive ready-to-run `git add`/`git commit`
    commands regularly; added to `project.md` and section 2.

### Files changed (uncommitted)

-   `frontend/src/App.tsx`, `frontend/src/lib/flow.ts`,
    `frontend/src/lib/flow.test.ts`,
    `frontend/src/features/devices/DevicePalette.tsx`,
    `frontend/src/features/topology/DeviceNode.tsx`,
    `frontend/src/features/topology/deviceMeta.ts`, `project.md`,
    `progress.md`.

### Next session must

1.  Check `git status` and confirm the Session 3 fixes were pushed.
2.  Propose the Phase 2 plan (section 4) to the user and wait for
    approval.

------------------------------------------------------------------------

# 10. Handoff note to the next agent

You are continuing an existing project plan. Do not start from
assumptions.

**First action:** read `project.md` and this file, run
`git status` and `git log --oneline`, and run the backend tests.

**Current task:** finish Phase 3: build and test the frontend
(section 4, "Phase 3 → Next task"). Phase 3 backend is done.

**Do not:** push, commit, or change git remotes (section 2); generate
the complete application; overwrite existing files; claim networking
features work without tests; or mark unverified work as complete.

**When a feature is finished and verified:** stop and tell the user it
is ready to push, with the changed files, test results and
ready-to-run `git add <paths>` / `git commit -m "..."` commands.

**After making progress:** update this file with the exact state of the
code, tests, blockers and next task so another agent can continue
without relying on chat history.
