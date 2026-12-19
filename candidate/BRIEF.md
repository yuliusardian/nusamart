# Take home test: 72 hours building the NusaMart Store Portal

## Your role

You have just joined NusaMart as a senior full stack engineer and solution architect. NusaMart is a retail chain with 2,400 stores and one online shopping app. Your first day is Monday 5 October 2026.

The company has no internal application for sales numbers. Everything is still compiled by hand in Excel. You are asked to build the **Store Portal**, a web application where store managers and the finance team see daily sales they can trust.

The `inbox/` folder holds 14 messages from different people: feature requests, complaints and information. The `data/` folder holds sample data for September 2026 from 40 stores. The `docs/` folder holds the notes that exist.

## What you should know before you start

**There are more requests than you have time for, and that is deliberate.** You have 3 calendar days, but the test is designed for about 10 hours of work. Treat it as a hackathon. No candidate is expected to build everything.

What we value most is **what you choose to build first, what you postpone or refuse, and how strong your reasoning is**. A small application that is correct, secure and works end to end is worth more than many half finished features.

A few more things to know.

- Not every problem is mentioned in the inbox. Some only show up when you open the data or think about who uses the application.
- Not every message matters equally, and some messages are really about the same problem.
- Some requests should not be fulfilled in the form they were asked.
- Every candidate gets a different dataset.

## Company constraints

- The infrastructure budget for the portal and its data processing is at most USD 2,000 per month.
- The operations team is 2 people and nobody is on call at night.
- Yesterday's sales numbers must be visible before 07:00 WIB.
- Many users open the portal on a phone with a slow connection.
- Customer data must stay in Indonesia and is subject to the Personal Data Protection Law.
- Production volume today is about 15 million store transaction rows and 3 million online events per day. The sample you receive is far smaller.

## What to submit

Submit one git repository with its real commit history. Do not squash it into one commit, because we also read the order in which you worked.

### 1. `TRIAGE.md` (at most 2 pages)

A list of every request and problem you found, including those that are not in the inbox. For each item write

- the evidence or reason, with numbers from the data where possible
- the impact, in rupiah, risk, or who is harmed
- the estimated effort
- your decision: build now, schedule, refuse, or need more information
- the order of work

**Commit the first version of this file before you start building.** At the end, add a section "What changed from the first plan and why".

### 2. A working application

Language, framework and database are your choice. The requirements are

- it runs on an ordinary laptop with one command written in `README.md`, with no cloud account and no paid service
- it has a web interface, an API and a real database, not data baked into the interface
- it loads the data from the `data/` folder
- it has login with at least two roles, store manager and finance. Provide sample accounts in `README.md`
- it shows daily net revenue per store for September 2026 according to the finance definition
- it offers an export of `daily_sales.csv` with `store_id`, `business_date`, `net_revenue_idr`, and the exported file is included in the repository. **We check this file against the per store per day ledger that you do not receive.**
- it has automated tests for the parts you consider most risky

Any feature beyond this list is your choice. Explain that choice in `TRIAGE.md`.

### 3. `ARCHITECTURE.md` (at most 3 pages)

A design for production scale, including the expansion and flash sale plans in the inbox. It must cover

- an overview of the components from the POS and the online app to the user's screen
- the main data model and the reasoning behind it
- how duplicate files, late data and format changes from the source are handled
- the access control design and the handling of personal data
- data size, request volume and throughput calculations, with their assumptions
- the separation between the application's transactional load and the big data analytics load, and when that separation becomes necessary
- the estimated monthly cost against the budget, with its assumptions
- how a team of 2 operates, monitors and releases it
- what changes if the volume grows 10 times

Explain with component categories first, for example relational database, object storage, message queue or columnar query engine. You may name products as examples, but your decisions must still make sense if a product is swapped for an equivalent one. We do not assess memorised knowledge of specific products.

### 4. `REPLIES.md`

Replies to 3 inbox messages of your choice, at most 120 words each, written for a non technical reader. At least one of them must be a refusal or a counter proposal.

### 5. `NOTES.md`

- What you are unsure about, and how you would confirm it.
- What you deliberately did not build.
- The weaknesses of your application that you know of.
- Your use of AI. Which parts AI helped with, and where you corrected or rejected its answer.

### 6. A screen recording (at most 5 minutes)

Record yourself demonstrating the application in your own voice. Show the main flow, then explain the single hardest decision you made. Put the link in `README.md`.

## On using AI

Use it as much as you like, and using it does not lower your score. But you are fully responsible for every line of code and every decision you submit.

The technical interview carries more weight than this take home. There you will explain your application without opening the code, add a feature and fix a bug in your own code live without AI assistance, and design a system on a whiteboard. Submit only what you understand.

## How we assess the take home

| What is assessed | Weight |
|---|---|
| Order of priorities and strength of the reasoning | 30% |
| Application working end to end and code quality | 25% |
| Correct numbers, security, and care in finding problems | 20% |
| Architecture, sizing and cost | 15% |
| Communication and honesty about what is unfinished | 10% |

## Folder contents

| Folder | Contents |
|---|---|
| `inbox/` | 14 messages from stakeholders |
| `data/pos_batch/` | Store sales files, one folder per upload date |
| `data/events/` | Stream of order events from the online app |
| `data/reference/` | Store master and product master |
| `data/finance/` | Rounded September ledger total and the definition of net revenue |
| `docs/` | The old data dictionary and a note on how things work today |

Cashier notes in the data are written in Indonesian, as they are in the real stores. If something is unclear, make a reasonable assumption and write it down. Good luck.
