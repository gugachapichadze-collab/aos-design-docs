# ADR 0003 — Row-level multi-tenancy via `studio_id` column

**Status:** Accepted (active)
**Date:** 2026-05-02
**Context:** Multi-tenancy architecture (Session 2)

## The decision

Single Postgres database. Single set of tables. Every tenanted table has `studio_id UUID NOT NULL` as the first indexed column. Every query is filtered by `studio_id = current_user.studio_id` at the repository layer.

Not schema-per-tenant. Not database-per-tenant. Not table-per-tenant.

## The three multi-tenancy patterns

| Pattern | Isolation | Operational cost | Migration cost |
|---|---|---|---|
| **Database-per-tenant** | Strongest (separate processes) | High (N databases, N backups, N connections) | High (run every migration N times) |
| **Schema-per-tenant** | Strong (separate logical groups) | Medium (search_path tricks, schema list grows) | Medium |
| **Row-level (`studio_id` column)** | Application-enforced | Lowest | Lowest (one migration applies to all) |

## Why row-level for AOS

### 1. Tenant count is small
AOS targets 5–200 studios over the next 3 years. Schema-per-tenant becomes painful around 50+ schemas; database-per-tenant is overkill below 10,000. Row-level scales smoothly through the whole projected range.

### 2. Migration cost matters
I'm one person. Running every Alembic migration against N databases is friction I'd avoid by deferring schema changes, which is a worse failure mode than the security risk row-level introduces.

### 3. The security risk is bounded and manageable
The risk: a query missing a `WHERE studio_id = ?` filter could leak data across tenants. The mitigations:
- **All queries go through repository functions.** No raw `session.query()` in routes. Repositories enforce the filter.
- **Repository functions take `studio_id` as a required parameter.** Forgetting it is a function-signature error, not a silent bug.
- **Pytest fixtures include cross-tenant data.** Every query is tested against a database with at least two studios' worth of data. A query that returns cross-tenant rows fails its test.
- **Indexes lead with `studio_id`.** Wrong queries are slow, which surfaces in dev.

This is a discipline-vs-isolation trade. I'm choosing discipline because the alternative is migration friction that I will avoid in practice.

### 4. Postgres Row-Level Security as a future safety net
If application-layer enforcement ever feels insufficient, Postgres has native RLS (Row-Level Security) policies that enforce filtering at the DB level — every query, even a buggy one, gets the filter applied. Currently not enabled because it adds connection-pool complexity, but it's there as a defense-in-depth option.

## What this means in practice

Every model declaration:

```python
class Project(Base):
    __tablename__ = "projects"
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    studio_id: Mapped[UUID] = mapped_column(
        ForeignKey("studios.id", ondelete="CASCADE"),
        nullable=False, index=True
    )
    # ... other fields
```

Every repository function:

```python
async def list_projects(session, studio_id: UUID) -> list[Project]:
    return (await session.scalars(
        select(Project).where(Project.studio_id == studio_id)
    )).all()
```

Routes inject the studio_id from the authenticated user:

```python
@router.get("/projects")
async def list_projects(
    user: CurrentUser = Depends(),
    session: AsyncSession = Depends(get_session),
):
    return await project_repo.list_projects(session, user.studio_id)
```

There's no path to a query that forgets `studio_id` — the repository function signature requires it.

## Trade-offs accepted

- **Cross-tenant queries are deliberately hard.** Reports or admin operations that span tenants require explicit code that bypasses the standard repository layer. This is intentional — accidentally writing such code should be hard.
- **`SELECT *` doesn't work casually.** Every casual query during development needs `WHERE studio_id = ?` or it returns mixed data. I've trained myself.
- **Database-per-tenant isolation is genuinely stronger.** A tenant breaking ToS can't accidentally read another tenant's data because they're physically separated. With row-level, an SQL injection or auth bypass would be tenant-crossing. The mitigations above reduce but don't eliminate this risk.

## When to revisit

- If AOS ever has a regulated-data tenant (healthcare, government) that contractually requires physical isolation, that one tenant gets its own database. The remaining tenants stay on row-level.
- If a tenant grows so large that their data degrades query performance for other tenants, schema-per-tenant for that tenant becomes a reasonable surgical move.
- If RLS-at-database-level becomes operationally cheap (improvements to PG connection pooling), enable it as belt-and-braces alongside the app-layer filtering.
