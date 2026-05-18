# Roadmap

## Session-by-session plan

AOS development is organized into "Sessions" — focused work blocks, each producing a coherent vertical slice or layer. Sessions are roughly 1–2 weeks of focused work.

### S1 — Foundation ✅ Complete
- Repository scaffolding (`uv` project, FastAPI app skeleton, ruff + black + mypy config)
- Postgres in Docker Compose (port 5433 to avoid conflict with local Postgres)
- Alembic configured for async SQLAlchemy
- Basic health check endpoints
- `.env` loading pattern, settings via `pydantic-settings`

### S2 — Domain model + migrations ✅ Complete
- All 15 entities defined as SQLAlchemy 2.0 declarative models
- Alembic migration generating the full schema
- Constraints: every table indexed on `studio_id`, FK indexes added explicitly
- Seed data fixture for local dev (1 studio, 3 staff, 2 clients, 5 projects)

### S3 — Auth + RBAC ✅ Complete
- User registration + login (email + password, bcrypt hash)
- JWT access tokens (15min) + refresh tokens (7d, rotating chain)
- Four roles: studio_admin, project_lead, staff, viewer
- `current_user` dependency injection in FastAPI routes
- Permission checks at service layer (not route decorators)

### S4 — CRUD across all entities ✅ Complete
- Full CRUD endpoints for all 15 entities
- Filtering by `studio_id` enforced at repository layer
- Role-based filtering (e.g., `staff` sees only assigned projects)
- OpenAPI docs auto-generated, used as living spec
- Pydantic schemas for request/response (separate from DB models)

### S5 — Frontend foundation 🔜 Next
- Next.js app with TypeScript, Tailwind, shadcn/ui
- Auth flow against backend (login, refresh, logout)
- Layout shell (navigation, studio context indicator)
- 3 core screens fully working: Projects list, Project detail, Time entries
- Marketing page (landing, pricing placeholder)

### S6 — Billing
- Stripe Checkout for subscription signup
- Stripe Customer Portal for self-service plan changes
- Webhook handler for subscription lifecycle events (created, updated, canceled, payment_failed)
- Plan-gated feature flags (e.g., number of staff allowed)
- Internal `studio.billing_plan` and `subscription_status` columns kept in sync with Stripe

### S7 — Email + deployment
- Transactional email (Postmark or Resend) for: signup, password reset, invitations to studio, approval requests
- Email templates as HTML + plaintext (Postmark templates or in-repo)
- Production deployment: backend on Railway or Fly.io, DB on managed Postgres, frontend on Vercel
- Domain + TLS
- Environment-specific config (dev / staging / prod)

### S8 — Testing
- API tests with `pytest` + `httpx` (async client)
- Factory fixtures via `pytest-factoryboy`
- E2E tests with Playwright for the 5 critical user journeys (signup, login, create project, log time, view profitability)
- CI on push (GitHub Actions): lint + tests + migrations smoke test
- Coverage targeting: >70% for service layer, >50% for routers

### S9 — Polish + beta-ready
- Observability: structured logging (JSON), error tracking via Sentry
- Audit log for sensitive actions
- Rate limiting on auth endpoints
- Email deliverability QA
- Performance: explain plans on hot queries, indexes verified
- Closed beta onboarding: invite DMARK first, then 3–5 more design partners

## Post-S9 — Beta to GA

### Closed beta (3 months)
- DMARK as anchor tenant (existing relationship, deep operational knowledge)
- 4–5 EU studios via warm intro
- Weekly feedback calls
- Free during closed beta in exchange for documented usage + testimonials
- Focus: validate that v1 model genuinely fits the operational shape of multiple studios, not just DMARK's

### Open beta (3 months)
- Paid (€99–€199/mo/studio range, depending on staff seats)
- Self-serve signup
- Onboarding email sequence
- One in-app tour, no live demo gate

### General availability
- Pricing finalized
- Public marketing site with case studies
- Sales motion: depends on what closed beta teaches about acquisition cost vs LTV

## Open strategic questions

| Question | Resolution path |
|---|---|
| Willingness to pay beyond DMARK? | Validated in closed beta with 4–5 paid commitments before GA |
| Pricing model: per-studio, per-staff, or hybrid? | Test all three with closed beta studios |
| Default to "configurable" or "opinionated"? | Default opinionated; allow override only where studios genuinely diverge |
| Geo focus: EU-only initially or US too? | EU-only through year 1. US needs different timezone, invoicing, integration patterns |
| Build a marketplace of disciplines later? | Out of scope for v1. Revisit if studios ask. |

## What this roadmap deliberately doesn't promise

- A mobile app. Web responsive is enough for v1.
- Integrations with CAD/BIM. Studios already have those.
- AI features as primary value. They'll come in v2+ (KPI anomaly detection, project profitability forecasting), but v1 lives or dies on the operational model fit, not on AI gloss.
- A free tier. The cost to support a free tier on a vertical SaaS at this scale isn't worth the funnel benefit.

## How to follow progress

- This `roadmap.md` updates when sessions complete.
- The code repo is private; this docs repo is the public surface.
- Closed beta announcements will go on [guga-consulting.com](https://guga-consulting.com) and on the maintainer's LinkedIn.
