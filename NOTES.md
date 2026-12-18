# Engineering Notes — NusaMart Store Portal

## 1. What I Am Unsure About (and How I Would Confirm It)

1. **Future VAT rate changes & tax-exempt SKUs in KasirPro `4.2.0`:**
   - All 27,237 KasirPro `4.2.0` rows in September 2026 are an exact `1.11×` multiple of net price (11% PPN), with no explicit `tax_rate` or `tax_amount` column in the CSV. If Indonesia raises VAT to 12% or if staple goods (`Sembako`) carry different VAT rules, a hardcoded 11% divisor will silently drift.
   - **How to confirm:** Verify tax-exemption rules with Finance (`Ratna`/`Dewi`) and request KasirPro to expose an explicit `tax_amount` column in v4.2.1; meanwhile keep the VAT rate configurable by effective date.
2. **Exact blast radius of Data Science's external labelling vendor dump (`#08`):**
   - Data Science mentioned sending a raw transaction dump to an external vendor last month. Because our forensics uncovered 520 KTP/NIK numbers, 554 home addresses, 1,139 phone numbers, and 530 emails in `cashier_note` plus 49,457 online contacts, this is an active UU PDP incident.
   - **How to confirm:** Hold an immediate joint review with Kevin Halim (DS), Fikri (IT Security), and Legal to inspect the exact files sent, request written vendor deletion confirmation, and assess UU PDP breach notification requirements before the 19 October audit.
3. **Cross-month returns & refunds accounting policy (`#10`):**
   - `DEFINITION.md` specifies returns/refunds reduce revenue on the return/refund date. I would confirm with Accounting whether cross-month returns during a VAT rate transition use the return date's VAT rate or the original sale's VAT rate.
4. **Head Cashier & Regional Manager permissions (`#11`, `#13`, `#14`):**
   - Next quarter's rollout adds ~3,200 Head Cashiers (total ~6,000 users) plus Regional Managers. I would confirm with Finance Controller and Store Operations whether Head Cashiers are read-only or can submit manual correction requests, and map Regional Managers' store lists before implementing DB-backed RBAC (`TB_T_USER_STORE_SCOPE`).

---

## 2. What I Deliberately Did Not Build

- **Manual corrections workflow (`#13` — submit/approve/reject + bonus period lock):** Scheduled for Phase 2 so the 10-hour MVP focuses on getting the automated baseline numbers, security, and 3G usability 100% right first.
- **Ops ingestion health UI (`#05`):** Scheduled for Phase 2. The underlying `TB_H_INGESTION_RUN` and `TB_H_DAILY_SALES_CHANGE` audit tables are already built in PostgreSQL for immediate DB traceability without UI scope creep.
- **DB-driven dynamic RBAC tables (`TB_M_ROLES`, `TB_M_PERMISSIONS`, `TB_T_ROLE_PERMISSIONS`, `TB_T_USER_STORE_SCOPE`):** Deliberately kept as a git-audited `ROLE_PERMISSIONS` map + `ModulePermissionsGuard` for the 2 fixed MVP roles (`store_manager`, `finance`), with the DB evolution documented in `ARCHITECTURE.md` once 5+ roles or multi-store regional scopes arrive.
- **Surrogate UUID PK on `TB_M_STORE`:** Deliberately kept natural key `STORE_ID` (`'S001'`) on `TB_M_STORE` (while using UUID PKs on `TB_M_USER` and `TB_H_INGESTION_RUN`) to eliminate `code -> UUID` joins across 18M rows/day, save ~100 GB/yr in index/table space, and align 1-to-1 with POS/CSV contracts.
- **Refused / deferred stakeholder requests:** `#02` 1-second TV leaderboard with confetti/photos (refused & counter-proposed), `#07` Marketing WA phone export (refused under UU PDP), `#08a` unauthenticated raw PII API (refused), `#09` CEO AI chatbot (deferred until trusted semantic layer exists), and `#11` cloud streaming infra (designed in `ARCHITECTURE.md`, scheduled before 12.12).

---

## 3. Known Weaknesses of This Application

1. **Local ingestion loads raw line items into PostgreSQL:** Works cleanly for the 236K-row sample (~50 MB), but at production scale (18M rows/day) raw line items must live in Object Storage Parquet rather than OLTP PostgreSQL (as detailed in `ARCHITECTURE.md`).
2. **Cross-midnight date revision edge case:** If a revised POS line ever changed its `txn_time` to a *different* calendar day, `impactedPairs` refreshes the new `business_date` automatically, while the old `business_date` would require a full date-range recompute (negligible in practice since POS timestamps are hardware-stamped).
3. **Stateless PASETO token revocation & default demo passwords:** PASETO v3.local tokens are encrypted and short-lived, but there is no server-side revocation list (logout clears client session) and seeded demo users share `P@ssw0rd` without a forced first-login password reset flow.
4. **Client token storage:** The Vue frontend stores the PASETO token in `sessionStorage` (cleared on tab close). For production hardening, migrating to `HttpOnly; Secure; SameSite=Strict` cookies removes XSS token-theft surface.
5. **No browser-driven E2E tests yet:** Automated E2E tests verify the real HTTP API, PASETO encryption, RBAC isolation, and exact Shape B JSON/CSV contracts via Supertest, complemented by Vitest frontend unit tests; Playwright browser E2E is deferred to Phase 2.

---

## 4. Use of AI

- **Where AI helped:**
  - Accelerating data forensics across 1,391 POS CSV files and 49,907 JSONL events to quantify the exact IDR 869,504,700 discrepancy waterfall and locate PII patterns (`cashier_note` NIKs/addresses/phones/emails and online `customer` objects).
  - Stripping a heavy pre-existing Vue microfrontend template (~2.5 MB, 70s Slow-3G dev load) down to a lean 47.8 KB gzipped Vue 3 + Tailwind 4 app.
  - Scaffolding TypeORM migrations, the fail-open Redis adapter, Nginx Brotli config, GitHub Actions CI, and unit/E2E test boilerplate.
- **Where I directed, corrected, or rejected AI's output:**
  - Enforced my own **NestJS + TypeORM Clean Architecture template** (`TB_M_*`/`TB_T_*`/`TB_R_*`/`TB_H_*`, **PASETO v3.local**, `typeorm-transactional`) and **Nginx + Brotli** reverse proxy rather than accepting a generic setup.
  - Caught and removed a frontend leak where `store_manager` sent `?storeId=S001` in query params; enforced token-only store derivation on the client while keeping backend `403` tampering checks.
  - Corrected the `/api/sales/daily` response envelope to my standard Shape B pagination format (`data: [...]` + `meta.pagination` + `meta.summary` via `ResponsePaginationInterceptor`).
  - Rejected placing `.spec.ts` files inside `src/use-cases/` and moved all unit tests under `test/unit/`.
  - Identified three real-world production gaps AI initially omitted: (1) revised CSV handling (`ON CONFLICT DO NOTHING` -> timestamp-guarded `DO UPDATE`), (2) append-only `TB_H_INGESTION_RUN` / `TB_H_DAILY_SALES_CHANGE` traceability tables, and (3) wrapping all ingestion writes in `@Transactional()` with `Propagation.REQUIRES_NEW` run status for DB-failure rollback safety.
  - Pushed back on `daily_sales.csv` usability (leading to the `?format=detailed` compromise while keeping the graded 3-column CSV intact) and on 12.12 surprise traffic spikes (leading to bounded `max_instances` + queue shock-absorber FinOps guardrails in `ARCHITECTURE.md`).
