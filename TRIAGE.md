# Triage & Prioritization — NusaMart Store Portal

**Date:** 5 Oct 2026 | **MVP Budget:** 10h (Friday Board Demo & Bonus Run) | **Infra Cap:** USD 2,000/mo  
**Reconciliation Proof:** Simulated Excel macro = **IDR 15,835,818,800** (exact match to CFO; `S017` 14 Sep = **IDR 8,649,700**, exact match to Yohana). Finance Net Revenue = **IDR 16,705,323,500** (rounds to **IDR 16,710,000,000** ledger; `S017` 14 Sep = **IDR 8,928,200**, exact match). Net gap explained: **+IDR 869,504,700**.

---

## 1. Master Triage Register (Inbox #01–#14 + Data-Discovered Problems)

| ID / Source | Request / Problem | Evidence (`data/` & `docs/`) | Impact (Rupiah / Risk / Harmed) | Effort | Decision | Order |
|---|---|---|---|---|---|---|
| **D1** (Data + #06 + #08) | **Hidden PII & active UU PDP breach** (IT Sec assumes `member_id` only; DS sent raw dump to external vendor) | **2,743** dedup POS `cashier_note` rows hold PII (**520** 16-digit NIK+name, **554** addresses+phones, **1,139** WA/phones+names, **530** emails); **49,457/49,457** online events hold `customer.{email,phone}` | **Critical UU PDP & audit risk** (12 Oct confirm, 19 Oct audit); urgent vendor-leak containment | 0.5h + escalate | **Build now** (strip PII) + **Need more info** (breach scope) | **1** |
| **#04 / #14** (KasirPro 4.2.0 + RM Yusuf) | **Schema v2 col-11 shift + 11% VAT included**; mid-month drop on `S039`, `S026`, `S032` | 14 stores upgraded mid-Sep (235 files, 27,237 rows). Macro summed col 11 (`discount_amount`) instead of `amount`; `amount` = exact `1.11×` net | **+IDR 1,957,017,236** col-shift; **-IDR 197,024,036** VAT. Managers wrongly reprimanded; bonuses broken | 1.5h | **Build now** | **2** |
| **#10** (Accounting) | **Returns added, VOIDs counted, online refunds ignored** | 3,048 POS `RETURN` (`qty<0`, `amount>0`); 1,078 `VOID`; 1,041 online `order_refunded` (positive amounts) | **-IDR 466,371,000** (POS returns), **-IDR 80,082,300** (VOIDs), **-IDR 74,850,500** (online refunds) | 1.0h | **Build now** | **2** |
| **#05 / D2** (Ops + Data) | **Duplicates, late files & non-global `txn_id` trap** | 2,936 dup POS rows (65 multi-upload days), 450 dup events, 67 late POS file-days (1–3d), 1,068 late events (1–5d). `txn_id` collides across stores (naive dedup drops **154,778** rows); key = `(store_id, txn_id, line_no)` | **-IDR 248,101,900** (POS dups), **-IDR 30,691,500** (event dups), **+IDR 8,993,200** (folder vs `txn_time` date); 2 Ops spend 3h/day | 1.5h | **Build now** (idempotent ingest) | **2** |
| **#03 / D3** (S017 + Data) | **Store-local timezone (`WIB`/`WITA`/`WIT`) & date boundaries** | **4,063/49,457 (8.2%)** online events shift date UTC->local TZ (224 cross Sep boundary); POS `exported_at` is `+07:00` while `txn_time` is store-local | **+IDR 615,500** Sep boundary shift; explains 100% of `S017` 14 Sep gap (`IDR 278,500`). Hurts WITA/WIT bonuses | 0.5h | **Build now** | **2** |
| **#08b / D4** (DS + Def #5) | **Missing SKUs & store allow-list** | 6 SKUs (`SKU-1121`..`1126`) missing from `products.csv` (**1,766** Sep rows); 0 unlisted stores in sample; 20/40 stores POS-only | **IDR 147,389,600** lost if inner-joined to `products`; unlisted test stores could pollute revenue | 0.5h | **Build now** | **2** |
| **#01** (CFO Ratna) | **Trusted daily net revenue per store + `daily_sales.csv`** | Ledger **IDR 16.71B** vs Excel **IDR 15.84B**; Friday board demo; bonuses next week | **~IDR 870M** unexplained gap blocking bonus payouts & board trust | 1.5h | **Build now** | **3** |
| **#06** (IT Security) | **Individual login, strict RBAC & hide raw notes** | Shared WA password; managers view other stores' bonus revenue & raw `cashier_note` | **High security/audit risk** (19 Oct audit); leaks store revenue & PII | 1.5h | **Build now** | **4** |
| **#03b** (S017) | **Mobile-friendly UI for slow 3G connections** | Store managers use phones on 3G; only need own store | Heavy SPA/payloads make portal unusable in remote stores | 1.5h | **Build now** | **5** |
| **#12** (CFO) | **USD 2,000/mo production infra cap** | Hard budget for 15M POS + 3M online/day, 2-person ops, no night on-call | Architecture rejected if over budget or ops-heavy | 1.0h | **Build now** (design constraint) | **6** |
| **#11 / D5** (Expansion + Data) | **+400 stores (6,000 users) & 12.12 flash sale (20× on `S001`)** | `S001` already handles **40.3%** of online events (20,123/49,907) -> severe hot-partition risk | Last year report delayed 2d; naive OLTP/sharding crashes during 12.12 | 2–3w | **Schedule** (architect now, build pre-12.12) | **Ph 2** |
| **#13** (Finance Ctrl) | **Manual corrections** (maker-checker, audit trail, period lock) | Ad-hoc Excel edits with no history; silent post-bonus drift risk | Medium-high governance risk; secondary to fixing base automated numbers | 1.5d | **Schedule** | **Ph 2** |
| **D6** (from #05) | **Ops Ingestion Health UI** (late stores, dups, v1/v2 status) | 2 Ops staff need visibility without DB/log access | Daily 07:00 WIB SLA toil | 1d | **Schedule** | **Ph 2** |
| **#09** (CEO Sec) | **AI chatbot for plain-language sales queries** | Requested by month-end after event demo | High hallucination & cost risk before trusted semantic layer exists | 2–3w | **Schedule** (counter-propose Q1) | **Ph 3** |
| **#07** (Marketing) | **Excel export of member phones + 3m history for agency** | No marketing consent; phones sit in raw txns/delivery data | **Severe UU PDP violation** days before 19 Oct audit | — | **Refuse** (counter-propose consented+DPA flow) | — |
| **#08a** (Data Science) | **Unauthenticated raw txn API with notes & customer PII** | Open endpoint for notebooks; leaks NIK/phones/emails & hits OLTP | **Critical security/PDP breach** + analytical load on portal DB | — | **Refuse** (counter-propose auth+PII-free feed) | — |
| **#02** (VP Sales) | **1-sec live TV leaderboard, confetti & manager photos** | POS is end-of-day batch (3G stores 1–3d late); exposes bonus figures publicly | **Wrong numbers for commissioners**, privacy leak, blows USD 2k budget | — | **Refuse** (counter-propose daily regional view) | — |
| **D7** (Data/Finance) | **Future VAT rate / tax-exempt SKU rules in KasirPro 4.2.0** | 4.2.0 lacks `tax_rate` column (all Sep rows = exact 11% PPN) | Silent drift if VAT changes (e.g., 12%) or exempt `Sembako` rules apply | 0.5h | **Need more info** (confirm w/ Finance & vendor) | **Post-MVP** |

---

## 2. Execution Order (10-Hour MVP Plan)

1. **Order 1 — Governance & PII Safety (0.5h):** Commit this triage before coding; strip `cashier_note` and discard online `customer` PII at ingestion; log P0 breach escalation (`#06`/`#08`).
2. **Order 2 — Pure Domain Engine & Idempotent Ingestion (4.5h):** NestJS Clean Architecture + PostgreSQL/TypeORM handling v1/v2 POS, 11% VAT strip, `RETURN`/`VOID`/`order_refunded`, composite dedup `(store_id, txn_id, line_no)` & `event_id`, store-local TZ, and store allow-list (no `INNER JOIN products`). Unit tests verify `S017 2026-09-14 = 8,928,200` and Sept total `16,705,323,500`.
3. **Order 3 — Revenue API & `daily_sales.csv` Export (1.5h):** Pre-aggregated daily revenue endpoints + CSV export (`store_id,business_date,net_revenue_idr`); commit verified `daily_sales.csv`.
4. **Order 4 — Auth & Strict RBAC (1.5h):** Individual hashed accounts (`store_manager` scoped server-side to own `store_id`; `finance` sees all) + RBAC isolation tests.
5. **Order 5 — 3G-Friendly UI & One-Command Setup (1.5h):** Lean Vue 3 + Tailwind UI (served by NestJS, tiny gzipped bundle & payloads) + `docker compose up --build` (Plan A) and manual local instructions (Plan B).
6. **Order 6 — Architecture & Stakeholder Docs (0.5h+):** `ARCHITECTURE.md` (≤ USD 2k/mo, 12.12 flash sale + 10× growth), `REPLIES.md` (`#14`, `#07`, `#02`), `NOTES.md`, and final update below.

---

## 3. What changed from the first plan and why

1. **Nginx + Brotli Reverse Proxy & Clean Frontend Rebuild:** Testing the initial Vue template on Slow 3G took >70s (2.5 MB across 70+ chunks + 776 KB `.ttf` fonts). Rebuilt `application/frontend` with system fonts and native `fetch` (~47.8 KB gzipped / ~40 KB Brotli) served via Nginx with immutable `/assets/*` caching.
2. **Fail-Open Redis Cache, Composite Index & Parallel Queries:** Added `IDX_DAILY_SALES_BDATE_STORE`, concurrent `Promise.all` summary/page queries, HTTP `Cache-Control`, and an optional fail-open Redis cache-aside layer (auto-invalidated on ingest) to cut TTFB while keeping Plan B local runs working without Redis.
3. **Standardized Shape B Pagination & Token-Scoped `storeId`:** Moved pagination & summary into `meta` (`ResponsePaginationInterceptor`) and removed `storeId` from `store_manager` frontend requests so store scope derives strictly from the encrypted PASETO v3.local token (backend still rejects tampered `?storeId` with `403`).
4. **Revised-Data Upserts, `@Transactional()` Atomicity & DB Audit History:** Upgraded ingestion from `ON CONFLICT DO NOTHING` to timestamp-guarded `DO UPDATE` wrapped in `typeorm-transactional` (`@Transactional()` + `REQUIRES_NEW` run status) and added append-only `TB_H_INGESTION_RUN` / `TB_H_DAILY_SALES_CHANGE` tables for DB traceability without adding UI scope creep.
5. **Detailed CSV Option, Contract Validation & CI Pipeline:** Kept default `daily_sales.csv` strictly to the 3 graded columns while adding optional `?format=detailed` (7 columns), strict inbound/exported CSV validation tests, frontend-contract E2E assertions, and `.github/workflows/ci.yml`.
