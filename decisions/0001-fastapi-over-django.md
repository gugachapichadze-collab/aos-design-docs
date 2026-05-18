# ADR 0001 — FastAPI over Django for the AOS backend

**Status:** Accepted (active)
**Date:** 2026-04-30
**Context:** Initial AOS scaffolding (Session 1)

## The decision

FastAPI as the backend framework. Not Django, not Flask.

## Constraints to satisfy

1. **Operator-built, not engineer-team-built.** I'm the only person writing this code. The framework needs to be approachable for a single Python-comfortable operator, not a 5-person team.
2. **Type hints are leverage.** I'll forget the shape of every model I haven't touched in a week. The framework should use type hints as the source of truth, not as decoration.
3. **API-first.** AOS's frontend will be Next.js; backend is pure JSON API. No server-rendered HTML, no template language, no admin scaffolding.
4. **Async-native.** Several KPI queries will be slow. Async means I can serve other requests while one is computing.

## Why FastAPI wins

- **Type hints drive validation and docs.** Pydantic models double as request/response schemas. `mypy` checks them. OpenAPI is generated automatically and stays correct.
- **Async-first.** Native `async def` routes. No retrofit pain like Django's async support has.
- **Smaller surface area to learn.** No ORM coupling, no template language, no admin app, no signals, no middleware framework. Just routes, dependencies, models. Three concepts.
- **Excellent OpenAPI integration.** The `/docs` UI is the living API spec for me during development.

## Why not Django

- **Django's strength is monolith batteries-included.** I don't need most of those batteries (templates, admin, auth-as-a-framework with views). The strength becomes weight when I'm building a JSON API.
- **DRF is the JSON layer most teams add.** DRF + Django Channels gets you to FastAPI's starting point with more code.
- **Async support is improving but uneven.** Django ORM is sync-first; ORM access from async views still requires `sync_to_async` wrappers.

## Why not Flask

- **No type validation by default.** I'd add Pydantic anyway. At which point I've rebuilt FastAPI poorly.
- **No async-first story.** Flask 2.x supports async, but the ecosystem (extensions, common patterns) is sync-first.
- **No auto OpenAPI.** I'd add `flask-restx` or `apispec`. More dependencies, less coherent.

## Trade-offs I'm accepting

- **Less hireable than Django.** If I ever want to hand this off to a contractor, Django is the safer choice. FastAPI engineers exist but are a smaller pool. Mitigation: the surface area is small enough that an experienced Python dev can be productive in a day.
- **Smaller ecosystem of "framework-aware" libraries.** Django has packages for everything (subscriptions, multi-tenancy, audit logging). FastAPI tends to use general Python libraries directly. Slight friction, no blockers so far.
- **No batteries-included admin.** Django admin is genuinely useful for early ops triage. FastAPI has no equivalent. Mitigation: I'll either build a minimal admin view or query Postgres directly during early operation. Not building an admin shell as a project goal.

## When to revisit

- If AOS reaches the point where multiple non-me engineers contribute, framework popularity becomes a real cost. At that point, weigh the rewrite cost against ongoing hiring friction.
- If FastAPI's type-validation overhead becomes a measurable performance problem (currently it isn't).
