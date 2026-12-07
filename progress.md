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
**Overall status:** Phase 0 complete (pending user agreement on the
Phase 1 plan)\
**Current phase:** Phase 0 --- Repository inspection and plan\
**Last updated:** 2026-12-07\
**Last verified commit:** None (repository has no commits yet)\
**Active branch:** `master` (no commits)

## Current one-line summary

The repository was inspected in Session 1. It contains only
`project.md` and `progress.md`; there is no application code. The
Phase 1 plan, first data models and API contracts are recorded in
section 4. Phase 1 implementation starts once the user approves the
plan.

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

------------------------------------------------------------------------

# 3. Current implementation checklist

The items below are **not yet verified as implemented**. Update them
only after inspecting or building the code.

## Repository and setup

-   [ ] Repository inspected
-   [ ] Existing code and dependencies identified
-   [ ] Frontend run command verified
-   [ ] Backend run command verified
-   [ ] README setup instructions written
-   [ ] Git status and active branch recorded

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

-   [ ] FastAPI application
-   [ ] Health-check endpoint
-   [ ] Pydantic request/response schemas
-   [ ] Database connection
-   [ ] Project persistence
-   [ ] Topology persistence
-   [ ] Device/interface/link domain models
-   [ ] WebSocket simulation events

## Simulation engine

-   [ ] Engine independent of FastAPI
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

**Status:** Not started

### Next task --- do this first

Inspect the repository without changing or deleting existing files.

Record: - Current folder/repository structure. - Existing frontend
framework and package manager. - Existing backend framework and Python
version. - Dependency files and installed libraries. - Current database,
if any. - Existing run commands. - Existing tests and their current
results. - Git branch and uncommitted changes, if Git is initialized. -
Any existing features that overlap with `project.md`.

Then give the user a concise repository assessment and propose the
smallest Phase 1 plan.

**Do not scaffold a second frontend or backend if one already exists. Do
not replace existing code blindly.**

### Phase 0 exit criteria

-   [ ] Repository inspected
-   [ ] Existing implementation documented
-   [ ] Run commands identified or clearly marked unknown
-   [ ] Initial architecture agreed
-   [ ] Phase 1 task list prepared

## Phase 1 --- Runnable skeleton and topology editor

**Status:** Blocked until Phase 0 inspection is complete.

Expected work: - \[ \] Frontend starts successfully. - \[ \] Backend
starts successfully. - \[ \] Frontend can call backend health
endpoint. - \[ \] Main application layout exists. - \[ \] React Flow
canvas exists. - \[ \] User can add basic device nodes. - \[ \] User can
connect nodes. - \[ \] Topology can be saved through backend. - \[ \]
Topology can be reloaded from backend. - \[ \] Basic tests pass.

Do not begin Phase 2 until Phase 1 acceptance criteria in `project.md`
are met or the user explicitly changes priorities.

------------------------------------------------------------------------

# 5. Known issues and blockers

No implementation issues have been verified yet.

Record each issue using this format:

  ID    Issue           Impact   Status   Next action
  ----- --------------- -------- -------- --------------------------
  ---   None recorded   ---      ---      Inspect repository first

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
                                                  paths

  Database                SQLite initially        Simple local
                                                  development

  Persistence             SQLAlchemy              Database abstraction

  Frontend state          Zustand                 Shared UI state

  Live events             WebSockets              Simulation event stream

  Testing                 Pytest; Vitest/RTL      Backend and frontend
                                                  verification

  Routing model           Educational             Do not claim full OSPF
                          OSPF-inspired           compliance
                          link-state model        
  -----------------------------------------------------------------------

When a decision changes, record the date, old decision, new decision and
reason. Do not silently change architecture.

------------------------------------------------------------------------

# 7. Commands and environment

Fill these in after inspecting the repository. Never invent commands.

## Frontend

-   Install command: Not yet verified
-   Development command: Not yet verified
-   Build command: Not yet verified
-   Test command: Not yet verified

## Backend

-   Python version: Not yet verified
-   Environment setup command: Not yet verified
-   Install command: Not yet verified
-   Development command: Not yet verified
-   Test command: Not yet verified

## Database

-   Database: Not yet verified
-   Migration/setup command: Not yet verified

## Environment variables

Record variable names and safe example values only. Never write API
keys, passwords, tokens or other secrets into this file.

------------------------------------------------------------------------

# 8. Test and verification record

No project tests have been run yet.

Use this table to record actual test runs:

  Date   Area   Command   Result    Notes
  ------ ------ --------- --------- -------------------------------
  ---    ---    ---       Not run   Repository inspection pending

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

### Next session must

1.  Read both Markdown files.
2.  Inspect the existing repository.
3.  Record actual project structure and environment.
4.  Start Phase 0 and plan Phase 1.

------------------------------------------------------------------------

# 10. Handoff note to the next agent

You are continuing an existing project plan. Do not start from
assumptions.

**First action:** inspect the repository and compare it with
`project.md` and this file.

**Current task:** Phase 0 --- Repository inspection and plan.

**Do not:** generate the complete application, overwrite existing files,
claim networking features work without tests, or mark unverified work as
complete.

**After making progress:** update this file with the exact state of the
code, tests, blockers and next task so another agent can continue
without relying on chat history.
