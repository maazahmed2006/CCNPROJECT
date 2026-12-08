# PakNet

Educational network simulator built around a fictional Pakistan disaster-response network
(Islamabad HQ, Muzaffarabad, Abbottabad and Gilgit). Build a topology in the browser, configure
IP addresses, VLANs, ACLs and DHCP, send pings, and watch the backend-computed hop-by-hop trace.
All data is simulated; nothing connects to real infrastructure.

## Requirements

- Python 3.13, Node 24 (npm)

## Setup and run (PowerShell)

```powershell
# Backend (terminal 1)
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000

# Frontend (terminal 2)
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. API docs: http://127.0.0.1:8000/docs

## Tests

```powershell
cd backend;  .venv\Scripts\python -m pytest
cd frontend; npm test; npm run build
```

## Demo (classroom walkthrough)

1. Left panel → **Load Pakistan network** (creates a saved project with the seeded topology).
2. Run the guided **Scenarios** in order. Each runs on the same engine as user topologies:
   1. Inter-city: Muzaffarabad Rescue PC → Islamabad server (`10.10.50.10`).
   2. VLAN isolation: a PC in VLAN 20 readdressed into the Police subnet cannot reach Police (L2 isolation).
   3. Inter-VLAN routing: Police ↔ Rescue through R-MZD.
   4. ACL denial: Police → server blocked by `SERVER-ACCESS` on R-ISB; Rescue allowed.
   5. DHCP: Gilgit Rescue PC gets `10.40.20.100` via DORA, then reaches the server.
   6. WAN failover: ISB–MZD link fails, routes recalculate, traffic goes MZD → ABT → ISB.
   7. No route: both Gilgit WAN links fail; R-GLT has no route.
   8. Restoration: the Gilgit primary link comes back and routes return.
3. Click a scenario step to replay its trace; use ◀ ▶ ▶︎ in the trace panel to step hop by hop.
4. Manually: select a PC → **Ping**; select a WAN link → set **Down** → ping again.
5. **Dashboard & events** tab: health, reachable sites, packet counters, drop reasons, event log.

## Layout

- `backend/simulator/` networking engine (no FastAPI/DB imports): addressing, switching, routing,
  security (ACL), services (DHCP), packets (forwarding), scenarios (seed + guided runs)
- `backend/app/` FastAPI API (`/api/v1`) and SQLite persistence
- `frontend/src/` React + TypeScript + React Flow UI
- `docs/networking-model.md` what is modelled and what is simplified
