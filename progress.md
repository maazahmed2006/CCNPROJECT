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
**Overall status:** Phase 1 in progress. Backend part done and tested;
frontend not started.\
**Current phase:** Phase 1 --- Runnable skeleton and topology editor\
**Last updated:** 2026-12-07\
**Last verified commit:** `36e7dec` (backend skeleton, 30 tests passing)\
**Active branch:** `master`. No git remote is configured.

## Current one-line summary

The FastAPI backend, the topology domain models and the project/topology
API exist and pass 30 pytest tests. The React frontend has not been
created yet (no `frontend/` folder). The next task is to scaffold the
frontend. The user pushes to GitHub personally; see section 2.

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
    and a suggested commit message. Wait for the user before starting
    the next feature.
-   The full rule is also in `project.md` section 1, "Git and
    contribution rules".

------------------------------------------------------------------------

# 3. Current implementation checklist

Items are ticked only after they were built and verified. Notes say how.

## Repository and setup

-   [x] Repository inspected (Session 1)
-   [x] Existing code and dependencies identified (none existed before
    Session 2)
-   [ ] Frontend run command verified (frontend does not exist yet)
-   [x] Backend run command verified (uvicorn smoke test, Session 2)
-   [ ] README setup instructions written
-   [x] Git status and active branch recorded

## Frontend

-   [ ] React + TypeScript application
-   [ ] Main application layout
-   [ ] React Flow topology canvas
-   [ ] Device palette
-   [ ] Custom router node
-   [ ] Custom switch node
-   [ ] Custom PC/endpoint node
-   [ ] Custom server node
-   [ ] Link creation and selection
-   [ ] Device configuration panel
-   [ ] Project save/load integration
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

**Status:** In progress. Backend part done; frontend not started.

### Next task --- do this first

Scaffold the frontend in `frontend/`:

1.  `npm create vite@latest frontend -- --template react-ts` from the
    repo root. (This was started in Session 2 and cancelled by the
    user before it ran; no `frontend/` folder exists.)
2.  Add Tailwind CSS, `@xyflow/react`, Zustand, Vitest and React
    Testing Library. Check current docs for `@xyflow/react` 13 and
    the current Tailwind/Vite integration before writing code; these
    versions are newer than common examples.
3.  Configure the Vite dev proxy: `/api` → `http://127.0.0.1:8000`.
4.  Build the layout and topology editor described in the plan below.
5.  When the frontend part is finished and verified, stop and tell the
    user it is ready to push (section 2).

### Phase 1 checklist

-   [ ] Frontend starts successfully
-   [x] Backend starts successfully (uvicorn on port 8000, Session 2)
-   [ ] Frontend can call backend health endpoint
-   [ ] Main application layout exists
-   [ ] React Flow canvas exists
-   [ ] User can add basic device nodes
-   [ ] User can connect nodes
-   [x] Topology can be saved through backend (API level, tested)
-   [x] Topology can be reloaded from backend (API level, tested)
-   [ ] Save/reload works from the browser
-   [x] Backend tests pass (30 passed)
-   [ ] Frontend tests pass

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
    Zustand, Vitest + React Testing Library. **Not started.**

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

  2    `requirements.txt` pins Fresh install not  Open     Run `pip install
       match the installed     yet verified                -r
       packages, but `pip                                  requirements.txt`
       install -r                                          in a clean venv
       requirements.txt` has                               and rerun tests.
       not been run in a
       clean venv.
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

-   Install command: Not yet available (frontend not created)
-   Development command: Not yet available
-   Build command: Not yet available
-   Test command: Not yet available

## Backend

-   Python version: 3.13.5 (verified)
-   Environment setup command: `python -m venv .venv` (verified)
-   Install command: `.venv\Scripts\python -m pip install -r
    requirements.txt` (pins match installed versions; the `-r` command
    itself is not yet verified, see issue 2)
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

  2026-12-07   Frontend  ---                            Not run  Frontend not
                                                                 created
  -----------------------------------------------------------------------------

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

------------------------------------------------------------------------

# 10. Handoff note to the next agent

You are continuing an existing project plan. Do not start from
assumptions.

**First action:** read `project.md` and this file, run
`git status` and `git log --oneline`, and run the backend tests.

**Current task:** Phase 1 frontend (section 4, "Next task").

**Do not:** push, commit, or change git remotes (section 2); generate
the complete application; overwrite existing files; claim networking
features work without tests; or mark unverified work as complete.

**When a feature is finished and verified:** stop and tell the user it
is ready to push, with the changed files, test results and a suggested
commit message.

**After making progress:** update this file with the exact state of the
code, tests, blockers and next task so another agent can continue
without relying on chat history.
