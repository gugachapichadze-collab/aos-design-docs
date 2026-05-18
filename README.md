# AOS — Architecture Operating System

A vertical SaaS for architecture studios — the operating system that runs a 30-person practice. Project profitability tracking, KPI governance, project lifecycle management, internal regulations, onboarding.

**Status as of May 2026:** Sessions 1–4 complete (FastAPI skeleton, 15-entity domain model with row-level multi-tenancy, JWT auth, full CRUD with RBAC). Session 5 (React/Next frontend) is next. Design partner: DMARK Architecture, Tbilisi.

**Code:** private. **Design:** here.

This repo contains the architectural decisions, domain model, and roadmap for AOS. The reasoning is public so the design can be critiqued, forked into other vertical-SaaS projects, or simply read by anyone who wants to see how a non-engineer ops operator approaches building a SaaS from scratch.

---

## Why a vertical SaaS for architecture studios

Architecture firms 10–50 people are too small for enterprise PM tools (Deltek, Newforma) and too complex for generic ones (Monday, ClickUp). The actual operational problems are specific and repeatable:

- **Project profitability is opaque.** Studios bid on phases, charge against time, and discover at month-end whether each project was profitable. Mid-month is too late to course-correct.
- **Onboarding is artisanal.** New hires take 60–90 days to be useful because there's no canonical "how we run projects here" document. The doc usually exists, but only as one person's Google Drive folder.
- **KPI governance is inconsistent.** Managing partners want delivery metrics, billable utilization, client satisfaction, cash flow. Each lives in a different spreadsheet. None update automatically.
- **Internal regulations and approval flows are ad-hoc.** "Who can approve this change order?" gets answered by Slack, not by a documented role matrix.

AOS encodes the operating system I built at DMARK Architecture over 9 years — Project Profitability Calculator, 9-criterion KPI matrix, Internal Regulations Handbook, 90-day Onboarding Manual, full project lifecycle on Monday/ClickUp — into a multi-tenant SaaS. DMARK is the design partner; the goal is to serve 5–20 similar studios across EU.

## Reading order

1. **[architecture.md](./architecture.md)** — system topology, tech stack, why each choice
2. **[domain-model.md](./domain-model.md)** — the 15 core entities and how they relate
3. **[roadmap.md](./roadmap.md)** — Session 5 → general availability
4. **[decisions/](./decisions/)** — ADRs covering specific technology choices

## Status

| Component | State | Notes |
|---|---|---|
| Domain model | Locked at 15 entities | See [domain-model.md](./domain-model.md) |
| Backend skeleton | Done (Sessions 1–4) | FastAPI + async SQLAlchemy + Alembic + asyncpg + Postgres 16 |
| Multi-tenancy | Done | Row-level via `studio_id` discriminator on all tables |
| Auth | Done | JWT (access + refresh), RBAC with 4 roles |
| CRUD | Done | All 15 entities, full controllers with role-based filtering |
| Frontend | Next (Session 5) | React/Next, TypeScript, Tailwind |
| Payments | Planned (Session 6) | Stripe Checkout + customer portal |
| Email | Planned (Session 7) | Postmark or Resend |
| Testing | Planned (Session 8) | pytest + httpx for API; Playwright for E2E |
| Polish | Planned (Session 9) | UX, observability, billing edge cases |
| Closed beta | After S9 | DMARK first, then 4–5 more design partners |

## What this isn't

- **Not a general project management tool.** Monday and ClickUp are general PM tools. AOS makes opinionated choices about how an architecture studio should operate. Configurability is intentionally limited.
- **Not a financial planning tool.** It tracks project profitability against the studio's billing model, but it isn't an accounting system, isn't tax-aware, and doesn't replace the studio's bookkeeper.
- **Not a CAD/BIM tool.** It sits next to Archicad / Revit / AutoCAD, not on top of them.

## License (for this docs repo)

CC BY 4.0. The thinking is public; attribute if you reuse substantially. The implementation code is proprietary.

## About

Built by Guga Chapichadze, ex-COO equivalent at DMARK Architecture (Tbilisi, 9 years), now Barcelona-based. More at [guga-consulting.com](https://guga-consulting.com).
