# NusaMart Store Portal

Verified daily net revenue portal for NusaMart Store Managers and Finance — built with **NestJS + TypeORM** (Clean Architecture, **PASETO v3.local**, **PostgreSQL**, fail-open **Redis**), **Vue 3 + Tailwind CSS v4** (~40 KB Brotli bundle for 3G phones), and **Nginx** reverse proxy.

## Demo Video

- **5-minute walkthrough:** [HERE](https://drive.google.com/drive/folders/1b5kAQH20GSEZ66BVmi-wgqcI-3saA4IU?usp=sharing)

---

## Quick Start — One Command (Plan A: Docker Compose, Recommended)

Runs on any ordinary laptop (8–16 GB RAM; stack footprint ~320 MB RAM) with **no cloud account and no paid services**:

```bash
docker compose up --build
```

What this single command does automatically:
1. Starts **PostgreSQL 16** and **Redis 7** (`maxmemory 64mb`, LRU).
2. Builds and starts the **NestJS** API (`http://localhost:3000/api`), automatically running TypeORM migrations, seeding sample accounts, and idempotently ingesting `candidate/data/` (stripping PII, resolving KasirPro 4.1.3/4.2.0 schemas, 11% VAT, returns/voids, store-local timezones, and duplicates).
3. Builds the lean **Vue 3** bundle and serves it via **Nginx + Brotli** at **`http://localhost:8080`** (proxying `/api/*` to the backend).

---

## Fallback Local Run (Plan B: Without Docker)

Requires **Node.js 22+** and **PostgreSQL 16+** (Redis is optional — the backend fails open cleanly to PostgreSQL when `REDIS_HOST` is omitted):

```bash
# 1. Configure backend env (set DB_* and 64-char hex PASETO_SECRET_KEY)
cp application/backend/.env.example application/backend/.env

# 2. Install, migrate, ingest candidate/data/, and start backend (:3000)
cd application/backend
npm ci
npm run ingest
npm run start:prod

# 3. In a second terminal, build and preview the frontend (:4173 -> proxies /api to :3000)
cd application/frontend
npm ci
npm run build:check
npm run preview
```

---

## Sample Login Credentials

Individual accounts replace the previous shared WhatsApp password (change immediately in production):

| Username | Password | Role | Access Scope |
| :--- | :--- | :--- | :--- |
| `finance` | `P@ssw0rd` | `finance` | All 40 stores, filter by store, export `daily_sales.csv` (3-col & detailed) |
| `manager.s017` | `P@ssw0rd` | `store_manager` | Strictly `S017` NusaMart Manokwari (`WIT`) — verify `2026-09-14 = Rp 8.928.200` |
| `manager.s001` | `P@ssw0rd` | `store_manager` | Strictly `S001` NusaMart Flagship Jakarta (`WIB`) — verify `403` cross-store isolation |

---

## Automated Tests

```bash
# Backend unit tests (domain rules, CSV validation, daily_sales.csv contract, RBAC, rollback safety)
cd application/backend && npm test

# Backend E2E tests (real PASETO v3.local auth, 401/403 RBAC isolation, Shape B API & CSV contracts)
cd application/backend && npm run test:e2e

# Frontend type-check, production build, and unit tests
cd application/frontend && npm run build:check && npm run test:unit
```

---

## Submission Deliverables

| File | Description |
| :--- | :--- |
| [TRIAGE.md](TRIAGE.md) | Prioritization of all 14 inbox requests + 7 data-discovered issues, committed first, with post-build change log |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Production scale design (18M rows/day, 12.12 flash sale, ≤ USD 2,000/mo cost model, 2-person ops, 10× growth) |
| [REPLIES.md](REPLIES.md) | Stakeholder replies to `#14` (Regional Manager), `#07` (Marketing refusal), and `#02` (VP Sales counter-proposal) |
| [NOTES.md](NOTES.md) | Open uncertainties, deliberate exclusions, known weaknesses, and transparent AI usage |
| [daily_sales.csv](daily_sales.csv) | Verified September 2026 export (`1,200` store-days; total `IDR 16,705,323,500`; `S017 2026-09-14 = 8,928,200`) |
| [.github/workflows/ci.yml](.github/workflows/ci.yml) | CI pipeline validating build, unit tests, CSV contract, and E2E API contract |
