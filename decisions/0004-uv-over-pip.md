# ADR 0004 — `uv` over pip for Python package management

**Status:** Accepted (active)
**Date:** 2026-05-01
**Context:** Initial AOS scaffolding (Session 1)

## The decision

[Astral's `uv`](https://github.com/astral-sh/uv) as the package manager + virtual environment tool. Not `pip`, not `pip-tools`, not `poetry`, not `pipenv`.

## What `uv` replaces

In a typical Python project, the toolchain looks like:

- `python -m venv` — create virtual environment
- `pip install -r requirements.txt` — install dependencies
- `pip-compile requirements.in > requirements.txt` — pin transitive deps
- (occasionally) `pip-tools` for lockfile workflow

`uv` does all of that in one binary. It's a Rust-implemented `pip` + `pip-tools` + `virtualenv` replacement.

## Why this matters

### 1. Speed (the headline)
Installing a fresh AOS environment with `pip`: ~45 seconds.
Same install with `uv sync`: ~2.5 seconds.

That's 18x faster. Not theoretically — measured on my machine, fresh download caches purged each time. It compounds: every time I switch branches and re-sync, every time I rebuild a Docker image, every time CI runs.

### 2. Lockfile by default
`uv` produces a `uv.lock` file automatically. It's not a separate tool I have to remember to run. Lockfiles solve "works on my machine" for transitive dependencies — and `uv` removes the friction of using them.

### 3. Disk space
`uv` uses a global content-addressable cache. If I have 5 projects all depending on `requests`, there's one copy on disk, hardlinked into each environment. With `pip`, there were 5 copies.

### 4. One tool, fewer mental contexts
I don't need to remember which combination of `venv` + `pip-tools` + `pip` + `requirements-dev.txt` is canonical this month. `uv` has one workflow.

## Why not poetry

I used poetry for ~6 months on previous projects. Two issues that pushed me away:

1. **Solver is slow on conflicts.** When poetry needs to resolve a conflict between two transitive dependencies, the resolver can take 30+ seconds, sometimes minutes. `uv`'s resolver is dramatically faster.
2. **`pyproject.toml` is the source of truth, lockfile is `poetry.lock`** — fine, but the `poetry install` command does an opinionated dance involving the virtualenv that I never fully internalized. `uv sync` is a noun.

These aren't deal-breakers, but `uv` is strictly better on both axes.

## Why not stay with pip + pip-tools

That's what I'd default to without `uv`. It works. But:

- It's three tools, not one.
- Lockfile workflow is opt-in.
- Speed is plain `pip` speed.

`uv` was strictly faster and simpler in early testing. The switching cost is one afternoon.

## Trade-offs accepted

- **`uv` is young.** First release in early 2024. Some edge cases (private package indexes, esoteric build backends) are still being refined. For AOS (FastAPI + standard PyPI deps), zero issues so far.
- **Less Stack Overflow.** Most Python tutorials show `pip install`. I have to mentally translate. Trivially.
- **Less hireable.** A contractor coming in expects `pip install`. They'd need 10 minutes to internalize `uv sync` / `uv run`. Not a real cost.

## How AOS uses it

The `pyproject.toml` declares dependencies. `uv.lock` pins exact versions. Standard commands:

```bash
uv sync                          # install/refresh env from lock
uv run pytest                    # run a command in the env
uv run uvicorn aos.main:app      # same — no need to "activate"
uv add fastapi-pagination        # add a dep, updates lock automatically
uv lock --upgrade-package fastapi   # upgrade one package, regenerate lock
```

There's no `source .venv/bin/activate` step. `uv run` handles the env automatically.

## When to revisit

- If `uv` is acquired and turned into a paid product (Astral's monetization plans are open-source-aligned so far; revisit if that changes).
- If a future dependency has issues with `uv`'s install strategy and the upstream library doesn't fix it. Highly unlikely for the AOS dependency set.
