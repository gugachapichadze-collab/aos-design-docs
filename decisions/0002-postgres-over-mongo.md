# ADR 0002 — Postgres over MongoDB for the AOS data layer

**Status:** Accepted (active)
**Date:** 2026-04-30
**Context:** Initial AOS data layer design (Session 1)

## The decision

Postgres 16 as the primary datastore. Not MongoDB, not a hybrid.

## Why this even came up

The temptation with MongoDB is that AOS has several entities with optional / studio-specific fields (KPIs, policy documents, custom approval rules). A document store *feels* like it would map well: each studio shapes its KPIs differently, each policy document has different structure. Why force a schema?

I considered it for half a session. Then rejected it.

## Why Postgres wins

### 1. The data is relational
The core operational model is *relations between entities* — staff to projects, time entries to phases, invoices to clients. Postgres expresses that with foreign keys; MongoDB does it with manual references or denormalization. Either way, MongoDB adds friction for the 95% of the data that's straightforwardly relational.

### 2. JSONB exists
For the genuinely flexible fields (KPI formula DSL, policy document metadata, approval rule conditions), Postgres has `JSONB` columns. I get document-store flexibility *where I need it* without giving up relational integrity *everywhere else*. Best of both, with no foreign-key gymnastics.

### 3. Transactions across entities
Approving a change order changes a `ChangeOrder` row, creates an `Approval` row, possibly updates a `Project.target_margin_pct`, and triggers an `Invoice` adjustment. That's a multi-table transaction. Postgres does this natively. MongoDB has multi-document transactions now, but they're not the default mental model.

### 4. Multi-tenancy patterns are well-trodden
Row-level multi-tenancy in Postgres is a well-understood pattern (see [ADR 0003](./0003-row-level-multi-tenancy.md)). Multi-tenancy in MongoDB is more often "collection per tenant" or "database per tenant," both of which have operational downsides at scale.

### 5. Reporting and analytics
KPI rollups and project profitability calculations are SQL-shaped. `SELECT SUM(hours * billing_rate) FROM time_entries WHERE ...` is one query in Postgres. The equivalent MongoDB aggregation pipeline is longer, slower to write, and harder to read.

### 6. SQL is hireable, BI tools are SQL-native
If AOS ever exposes "connect your BI tool" or "export to data warehouse", every BI tool speaks SQL. MongoDB-compatible BI is narrower.

## What MongoDB would have been good for

I want to be honest: there's exactly one place MongoDB would have been simpler — the `PolicyDocument` body, which is markdown plus arbitrary metadata. But that's one column. `JSONB` handles it.

## Trade-offs accepted

- **Schema migrations exist.** Every model change is an Alembic migration. Slower than "just add a field" in Mongo. Worth it because the schema *is* a design artifact, not an accident.
- **No horizontal scaling without sharding.** Postgres scales vertically very far. AOS at projected scale (200 studios × ~30 staff × ~10 years of data) doesn't approach the limits.
- **JSONB still has trade-offs.** Querying inside JSONB columns is slower than into proper columns. The rule: anything you might filter or aggregate on goes in a proper column. JSONB only for genuinely structured-but-flexible payloads.

## When to revisit

- If AOS grows to a scale where Postgres write throughput becomes a bottleneck (we'd be talking ~10M time entries/day — not a real risk in this domain).
- If a future feature genuinely needs document-store semantics (eventually-consistent free-form sync, large nested mutation patterns). Even then, the right answer is probably to add a second store for that workload, not to migrate everything.
