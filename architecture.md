# Architecture

## System topology

```
┌─────────────────────────────────────────────────────────────────┐
│                        Browser (React/Next)                      │
│  - SSR for marketing pages                                       │
│  - CSR for the authenticated app                                 │
│  - shadcn/ui + Tailwind                                          │
└────────────────────────────────┬────────────────────────────────┘
                                 │
                                 │  JSON over HTTPS
                                 │  (JWT in Authorization header)
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                    FastAPI backend (Python 3.12)                 │
│                                                                  │
│   ┌──────────────────────────────────────────────────────────┐  │
│   │  Routers per domain                                       │  │
│   │  - /auth   /projects  /clients  /staff                    │  │
│   │  - /tasks  /time-entries  /invoices  /kpis  ...           │  │
│   └────────────────────┬─────────────────────────────────────┘  │
│                        │                                         │
│   ┌────────────────────┴─────────────────────────────────────┐  │
│   │  Service layer — business logic, RBAC enforcement         │  │
│   │  - Project profitability calculations                     │  │
│   │  - KPI aggregations                                       │  │
│   │  - Approval workflows                                     │  │
│   └────────────────────┬─────────────────────────────────────┘  │
│                        │                                         │
│   ┌────────────────────┴─────────────────────────────────────┐  │
│   │  SQLAlchemy 2.0 (async) — repositories                    │  │
│   │  - All queries filtered by studio_id (multi-tenancy)      │  │
│   └────────────────────┬─────────────────────────────────────┘  │
└────────────────────────┼─────────────────────────────────────────┘
                         │
                         │  asyncpg
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Postgres 16 (Docker, port 5433)               │
│                                                                  │
│  15 tables, all with studio_id NOT NULL + indexed                │
│  Alembic-managed migrations                                      │
│  Row-level multi-tenancy enforced at the SQLAlchemy layer        │
└─────────────────────────────────────────────────────────────────┘
```

## Stack & rationale

| Layer | Choice | Why | ADR |
|---|---|---|---|
| Language (backend) | Python 3.12 | Existing operator skill (Claude API work + automation experience); FastAPI ecosystem | — |
| Web framework | FastAPI | Async-first, OpenAPI auto-generated, type hints natively enforced | [0001](./decisions/0001-fastapi-over-django.md) |
| ORM | SQLAlchemy 2.0 (async) | Mature, async-native, sane migrations via Alembic | — |
| DB | Postgres 16 | JSONB for flex fields, row-level security future option, mature multi-tenant patterns | [0002](./decisions/0002-postgres-over-mongo.md) |
| Multi-tenancy | Row-level (`studio_id` column) | Simpler than schema-per-tenant for <100 tenants | [0003](./decisions/0003-row-level-multi-tenancy.md) |
| Package manager | `uv` (Astral) | 10–100x faster than pip, lockfile-first, replaces pip + pip-tools + virtualenv | [0004](./decisions/0004-uv-over-pip.md) |
| Auth | JWT (access + refresh) | Stateless, standard, no session store needed | — |
| Frontend | React + Next.js | Standard, hireable, good SSR/CSR mix for marketing + app | — |
| UI library | shadcn/ui + Tailwind | Owned source (not a dependency), modern look, fast to compose | — |
| Local dev | Docker Compose | One `docker compose up` brings the whole stack | — |
| Migrations | Alembic | Standard for SQLAlchemy, auto-generates from model changes | — |

## Multi-tenancy

Every table has `studio_id UUID NOT NULL` indexed first. Every SQLAlchemy query is filtered by `studio_id = current_user.studio_id` at the repository layer. A request never touches data from another studio, and the SQL is structurally incapable of returning cross-tenant rows because the filter is enforced before the query is executed.

The trade-off is that adding a new column to a "shared" reference table (e.g., a global list of `Discipline` types — architect, structural engineer, MEP) requires deciding whether it's per-tenant or global. Default to per-tenant unless certain. Global tables have no `studio_id` and are read-only to all tenants.

ADR [0003](./decisions/0003-row-level-multi-tenancy.md) covers this in depth.

## Authentication & authorization

**Authentication:** JWT, 15-minute access tokens + 7-day refresh tokens. Refresh tokens are stored as a rotating chain (each refresh invalidates the previous one) so a stolen refresh token has a narrow useful window.

**Authorization:** RBAC with four roles:

| Role | Scope |
|---|---|
| `studio_admin` | Everything within the studio |
| `project_lead` | Read/write on assigned projects; read on others |
| `staff` | Read/write on own time entries, read on assigned projects |
| `viewer` | Read-only across the studio (used for accountants, advisors) |

Permission checks happen at the service layer, not in route decorators. The service knows the requesting user and the action; the route just dispatches.

## Local development

```bash
git clone https://github.com/REDACTED/aos.git   # private repo
cd aos
docker compose up -d              # Postgres on :5433
uv sync                           # install Python deps from lockfile
uv run alembic upgrade head       # apply migrations
uv run uvicorn aos.main:app --reload --port 8000
```

The OpenAPI docs at `localhost:8000/docs` are the truth for the API shape during development.

## What's NOT documented here

- Specific endpoint shapes (in OpenAPI / private repo)
- DB column-level details (in Alembic migrations / private repo)
- Business logic specifics (e.g., the exact KPI calculation formulas)

This repo is the architectural overview, not the implementation manual.
