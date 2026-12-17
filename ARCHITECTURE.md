# Production Architecture — NusaMart Store Portal

**Scope:** 2,400 -> 2,800 stores (~6,000 users), 15M -> 17.5M POS rows/day, 3M online events/day, 12.12 flash sale (20× online for 6h on `S001`), Indonesia data residency (UU PDP), 07:00 WIB SLA, 2-person Ops (no night on-call), hard cap **USD 2,000/month**.  
*(Component categories are primary; product names in parentheses are swappable equivalents hosted in an Indonesia cloud region, e.g., Jakarta `ap-southeast-3` / `asia-southeast2`.)*

---

## 1. End-to-End Component Overview

```text
[2,800 Store POS] --(HTTPS pre-signed CSV)--> [Object Storage: Raw Zone (Jakarta, 30d TTL)]
                                                    | (event trigger + 01:00-04:00 WIB batch)
                                                    v
                                         [Scheduled Batch Columnar Worker]
                                         (schema v1/v2, strip PII/VAT, dedup)
                                              |                       |
[Online App] --(HTTPS)--> [Managed Message Queue] (key: order_id)     |
                               |                                      |
                               v                                      v
                 [Bounded Stream Consumers] ---> [Object Storage: Curated Parquet (PII-Free)]
                 (strip PII, dedup, 1-min agg)            |                 ^
                               |                          |        (Authenticated SQL)
                               v                          v                 |
                  [Managed Relational DB (PostgreSQL)] <--+          [Data Science]
                  (TB_M_*, TB_R_DAILY_SALES, TB_H_*)
                               |
                               v
         [In-Memory Cache (Redis)] <--- [Stateless API Containers (Serverless, max-capped)]
                                                   ^
                                                   | (/api/*)
[6,000 Users on 3G Phones] ---> [CDN + Reverse Proxy (Brotli)] ---> [Static Web Bundle (~40 KB)]
```

- **Edge & Presentation:** CDN + Reverse Proxy with Brotli/Gzip serves the ~40 KB Vue + Tailwind bundle with immutable `/assets/*` caching for slow 3G phones (`S017`), proxying `/api/*` to the backend.
- **Application Compute (Managed Serverless Containers, e.g., Cloud Run / ECS Fargate):** Runs the stateless NestJS API with 2 warm instances (zero cold starts) and hard `max_instances` caps. Chosen over self-managed or Managed Kubernetes today so 2 Ops staff manage zero VM nodes or K8s upgrades.
- **Serving Data Tier:** Managed Relational DB (PostgreSQL) holds only master, serving-aggregate, and audit tables; Managed In-Memory Cache (Redis) absorbs read spikes with fail-open fallback.
- **Ingestion & Analytics Tier:** Object Storage (Raw + Curated Parquet) + Managed Message Queue (e.g., Kafka/PubSub/SQS) + Scheduled Batch Columnar Worker (e.g., DuckDB container) + Serverless Columnar SQL (e.g., Athena/BigQuery).

---

## 2. Main Data Model & Reasoning

| Tier | Tables / Store | Granularity & Key Design Reasoning |
|---|---|---|
| **Curated Lake (OLAP)** | Object Storage Parquet (`business_date=YYYY-MM-DD/`) | Stores all **6.5B+ rows/year** of PII-stripped POS lines and online events compressed ~6× (ZSTD). Partitioned by `business_date` — **never by `store_id`** — to prevent `S001` skew (40.3% of online today, ~95% on 12.12). |
| **Master (OLTP)** | `TB_M_STORE`, `TB_M_USER` | `TB_M_STORE` intentionally uses natural PK `STORE_ID` (`VARCHAR(16)`, `'S001'`) rather than UUID: eliminates `code -> UUID` joins across 18M rows/day, saves ~100 GB/yr in index/table space, and matches POS/`daily_sales.csv` 1-to-1. Internal entities (`TB_M_USER`, `TB_H_INGESTION_RUN`) use UUID PKs. |
| **Serving (OLTP)** | `TB_R_DAILY_SALES` | PK `(STORE_ID, BUSINESS_DATE)` + composite index `(BUSINESS_DATE DESC, STORE_ID ASC)`. Only **~1.02M rows/year** for 2,800 stores (<200 MB), keeping portal reads <5 ms. |
| **Audit (OLTP)** | `TB_H_INGESTION_RUN`, `TB_H_DAILY_SALES_CHANGE`, `TB_H_MANUAL_ADJ` (Ph 2) | Append-only run provenance & revenue delta log (`INITIAL` / `REVISED`), wrapped in `@Transactional()` with `REQUIRES_NEW` run-status logging so `FAILED` runs survive rollback. |

---

## 3. Duplicates, Late Data, Revisions & Upstream Format Changes

- **Duplicates:** POS lines deduplicate on composite **`(store_id, txn_id, line_no)`** (`txn_id` collides across stores); online events deduplicate on **`event_id`**. Both batch and stream layers are strictly idempotent.
- **Late & Revised Data (1–5 days late):** Business date is always derived from `txn_time` (store local) or `event_time` converted UTC -> `WIB`/`WITA`/`WIT` — never upload folder date. Upserts use timestamp guards (`exported_at >= existing` / `received_at >= existing`) so genuine revisions update impacted `(STORE_ID, BUSINESS_DATE)` rows (logging a `REVISED` delta in `TB_H_DAILY_SALES_CHANGE`) while older stale replays cannot regress newer data. Once Finance locks a bonus period (Phase 2), late revisions route to a variance/adjustment queue rather than mutating finalized payouts silently.
- **Schema / Format Changes (e.g., KasirPro 4.1.3 -> 4.2.0):** Parsers bind strictly by **column header name**, never column position. Incoming files pass a versioned schema contract validator; unknown schema versions or missing required columns fail loudly into a **Dead-Letter / Quarantine bucket** with an automated Ops alert instead of silently corrupting totals. VAT rate is parameterized by effective date & POS version.

---

## 4. Access Control & Personal Data Protection (UU PDP)

- **Authentication & RBAC Evolution:** Per-user hashed accounts (migrating to corporate OIDC/SSO) issuing encrypted **PASETO v3.local** tokens (opaque on the wire). MVP enforces `store_manager` (token-scoped to own `storeId`, `403` on tampering) and `finance` (all stores) via `AuthGuard` + `ModulePermissionsGuard`. As NusaMart scales to 6,000 users (Head Cashiers, Regional Managers, Auditors), RBAC evolves behind the same guard interface to DB tables (`TB_M_ROLES`, `TB_M_PERMISSIONS`, `TB_T_ROLE_PERMISSIONS`, and `TB_T_USER_STORE_SCOPE` for multi-store regional access).
- **UU PDP & Indonesia Data Residency:** All compute, DB, cache, queue, and storage reside strictly in an **Indonesia region (Jakarta)**. At the ingestion boundary, **`cashier_note` (containing NIK/KTP, addresses, phones, emails) and online `customer.{email,phone}` are stripped before persistence** — zero customer PII enters Curated Parquet, Portal DB, Redis, or logs. Raw landing files sit in a locked IAM bucket with KMS encryption and 30-day auto-expiry. Data Science (`#08`) receives authenticated read-only access solely to PII-free Curated Parquet (with `member_id` salted-hashed).

---

## 5. Sizing, Throughput & 12.12 Flash Sale Math

| Workload | Assumptions | Volume / Throughput |
|---|---|---|
| **Daily POS Batch (2,800 stores)** | 15M rows/day (2,400 stores) -> **17.5M rows/day** at 2,800 stores; ~200 B/row raw | **3.5 GB/day raw** -> **~580 MB/day Parquet** (~210 GB/yr). Processed in ~45–90s by 1 batch columnar worker. |
| **Normal Online Stream** | 3M events/day, ~350 B/event JSON, 3× evening peak | **1.05 GB/day raw** -> **~180 MB/day Parquet** (~65 GB/yr). Avg **35 EPS**, peak **~105 EPS**. |
| **12.12 Flash Sale (6h burst)** | **20× normal day in 6h** = **60M events**, ~95% fulfilled by **`S001`** | **21 GB raw** -> ~3.5 GB Parquet. Avg **2,780 EPS**, peak **~8,500–10,000 EPS**. |
| **Portal Reads (07:00 WIB)** | 6,000 users opening portal over 15-min window (2 req/user) | **~13–25 RPS** peak (~3 KB/req). >98% Redis cache hit rate -> **<2 RPS** hits PostgreSQL. |

**Defeating the `S001` 12.12 Hot Partition:** The message queue partitions by **`order_id` (not `store_id`)**, spreading `S001`'s 10,000 EPS evenly across 16–32 partitions. Stream consumers buffer in memory and flush **1-minute aggregated deltas** per `(store_id, business_date)` to PostgreSQL -> **<50 DB writes/sec even at 50× flash sale**, giving the board near-live visibility (1–3 min lag vs. 2 days last year).

---

## 6. Separating Transactional (OLTP) vs. Analytical (OLAP) Load

- **When separation becomes necessary:** The local sample (40 stores, 236K rows, ~50 MB) runs comfortably on one PostgreSQL instance. Once raw volume crosses **~5M rows/day (~150M rows/month)** or Data Science runs multi-month table scans, storing raw lines in OLTP PostgreSQL causes vacuum pressure, index bloat (>1 TB/yr), and query contention during morning logins.
- **Boundary:** Production separates **from day 1** (at 18M rows/day): PostgreSQL serves *only* pre-aggregated `TB_R_DAILY_SALES` + operational tables (<1 GB total), while Object Storage Parquet + Serverless Columnar SQL serves batch ETL, historical backfills, and Data Science analytics independently.

---

## 7. Monthly Cost Estimate vs. USD 2,000 Budget (Jakarta Region)

| Component Category (Swappable Example) | Sizing & Assumptions | Steady-State / mo | 12.12 Peak Month (up to 50×) |
|---|---|---:|---:|
| **Managed Relational DB** (PostgreSQL HA) | 2 vCPU, 8 GB RAM, 100 GB SSD + daily PITR backup (<1 GB active data) | $260 | $260 |
| **Managed In-Memory Cache** (Redis) | 1 GB HA cluster (serves 6,000 morning users + 12.12 board) | $75 | $75 |
| **Serverless API Containers** (Cloud Run/Fargate) | 2 warm instances (1 vCPU/1 GB) + bounded burst (max 6) | $95 | $145 |
| **Batch & Stream Workers** (Serverless Jobs) | Nightly 15m DuckDB batch (8 vCPU/32 GB) + 2 stream workers (max 8 on 12.12) | $140 | $225 |
| **Managed Message Queue** (PubSub/SQS/Managed Kafka) | 90M events/mo normal; +60M–150M burst on 12.12 (~35–85 GB ingest) | $120 | $190 |
| **Object Storage** (Raw 30d + Curated Parquet) | ~150 GB raw rolling + ~300 GB Parquet/yr + requests | $45 | $60 |
| **Serverless Columnar SQL** (Athena/BigQuery) | ~20 TB/mo DS & reconciliation scans ($5/TB) with hard quota cap | $100 | $100 |
| **CDN, Load Balancer & Egress** (Brotli) | 40 KB bundle + ~500 GB/mo Indonesia egress | $115 | $155 |
| **Managed Monitoring, Logs & Secrets/KMS** | Metrics, structured logs (30d retention), PASETO/DB keys | $110 | $130 |
| **Total Estimated Cost** | **Hard Cap: USD 2,000 / month** | **$1,060 / mo** | **$1,340 / mo** |
| **Headroom Under Cap** | **47% steady-state buffer / 33% 12.12 stress buffer** | **+$940** | **+$660** |

**Budget Overrun Guardrails (If 12.12 Exceeds 20× -> 50×):** Hard `max_instances` caps (6 API, 8 consumers) bound compute spend; the durable message queue absorbs excess events cleanly (trading 1-min lag for 3–5 min lag rather than unbounded cost); hard TB-scan quotas cap Data Science SQL; billing alerts fire at 50% / 75% / 90%.

---

## 8. Operating, Monitoring & Releasing With a Team of 2 (No Night On-Call)

- **Zero Server Babysitting:** Every stateful service (Postgres, Redis, Queue, Object Storage, Serverless Containers) is cloud-managed — zero OS patching, zero K8s upgrades, automated failover & daily backups.
- **Morning-Shift SLA Without Night Paging:** Nightly POS ingestion runs 01:00–04:00 WIB with 3 automatic exponential retries and a DLQ for corrupt files. **No overnight alerts fire.** At **06:00 WIB**, an automated readiness check verifies store completeness (flagging late 3G stores separately from pipeline errors) and notifies Ops via Slack/email — leaving a full 1-hour buffer before the 07:00 WIB SLA.
- **Safe Releases:** Infrastructure-as-Code (Terraform) + GitHub Actions CI (unit, CSV contract, and E2E API contract tests) + zero-downtime rolling container deploys + additive-only expand/contract DB migrations (`typeorm migration:run` with instant image rollback).

---

## 9. What Changes at 10× Volume (180M Rows/Day; 12.12 = 600M Events/6h)

1. **Compute (`Serverless -> Managed Kubernetes`):** Sustained 24/7 ingestion (~80K–100K peak EPS on 12.12) makes Reserved/Spot nodes on **Managed Kubernetes (with KEDA queue-lag autoscaling)** cheaper than per-second serverless compute, justifying a 4–6 person platform/data team.
2. **Analytics (`Ephemeral DuckDB -> Distributed Columnar OLAP`):** Replace single-node DuckDB batch with distributed batch processing (Spark/Trino) and a dedicated **Columnar OLAP cluster (e.g., ClickHouse)** for sub-second interactive BI and Phase 3 AI/semantic queries.
3. **Serving DB & Partitioning:** Partition `TB_R_DAILY_SALES` monthly by `BUSINESS_DATE` + add a PostgreSQL read replica for Finance exports, and shard the event stream across 128+ `order_id` partitions with dedicated 12.12 capacity reservation. Monthly budget scales from ~$1.1K to ~$6K–$9K/month.
