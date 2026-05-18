# Domain model

AOS is built around 15 core entities. Every entity except `Studio` has a `studio_id` foreign key (row-level multi-tenancy).

## Entity overview

```
Studio
  │
  ├── Staff ──────────────────┬── TimeEntry ─── Project
  │                           │                    │
  │                           │                    ├── Phase
  │                           │                    ├── Task
  │                           │                    ├── Deliverable
  │                           │                    ├── Invoice
  │                           │                    └── ChangeOrder
  │                           │
  │                           └── Approval ─── ApprovalRule
  │
  ├── Client ─── Contact
  │
  ├── Discipline (global ref)
  │
  ├── KPIDefinition ─── KPIMeasurement
  │
  └── PolicyDocument
```

## Entities

### 1. `Studio`
The tenant. Every other table FKs back to this.
Fields: id, name, country, default_currency, billing_plan, fiscal_year_start_month, created_at.

### 2. `Staff`
A person who works at the studio. Different from a system `User` — staff includes anyone whose time/cost the studio tracks, including contractors and interns who may not have login access.
Fields: studio_id, user_id (nullable, FK to system User), name, role, hourly_cost_eur, hourly_billing_rate_eur, employment_type, hire_date, exit_date.

### 3. `Client`
Who the studio is working for.
Fields: studio_id, name, vat_id, country, payment_terms_days, default_currency, notes.

### 4. `Contact`
A person at a client org.
Fields: studio_id, client_id, name, role, email, phone, is_primary.

### 5. `Project`
The work itself. Top of the work hierarchy.
Fields: studio_id, client_id, name, code, status, start_date, end_date, target_margin_pct, contract_type (lump_sum / time_and_materials / hybrid), project_lead_staff_id.

### 6. `Phase`
RIBA-style or custom phasing within a project.
Fields: project_id, name, sequence, start_date, end_date, budget_eur, status.

### 7. `Task`
Work item within a phase.
Fields: phase_id, title, assigned_staff_id, estimated_hours, status, due_date.

### 8. `TimeEntry`
Hours logged against a task or phase by a staff member.
Fields: staff_id, task_id (nullable), phase_id (nullable), project_id (denormalized for query speed), date, hours, description, billable, locked.

### 9. `Deliverable`
A discrete output owed to the client (drawings, models, reports). Has its own status track.
Fields: phase_id, name, format, status, sent_date, accepted_date.

### 10. `Invoice`
Billable items sent to the client.
Fields: project_id, number, issue_date, due_date, status, subtotal_eur, vat_eur, total_eur, paid_date.

### 11. `ChangeOrder`
A scope/cost change requested mid-project. Requires approval flow.
Fields: project_id, requested_by_staff_id, description, delta_eur, delta_days, status, approved_by_staff_id, approved_date.

### 12. `Approval` / `ApprovalRule`
A specific approval action (Approval) against a rule (ApprovalRule) that defines who can approve what.
ApprovalRule fields: studio_id, resource_type, threshold_eur, approver_role.
Approval fields: rule_id, resource_id, requested_by_staff_id, approved_by_staff_id, status, requested_at, decided_at, note.

### 13. `Discipline` (global)
The kind of architecture work (Architecture, Structural, MEP, Interior, Landscape, Urban Design, etc.). Global table, not per-studio. Studios pick which disciplines they offer.
Fields: id, name, category.

### 14. `KPIDefinition` / `KPIMeasurement`
KPIDefinition: studio-defined metric template (formula, target, frequency).
KPIMeasurement: time-stamped value of that metric.
KPIDefinition fields: studio_id, name, formula_dsl, target_value, target_direction (higher_better / lower_better), measurement_frequency, owner_staff_id.
KPIMeasurement fields: kpi_definition_id, period_start, period_end, value, note.

### 15. `PolicyDocument`
Internal regulations, onboarding manual sections, role descriptions. Versioned.
Fields: studio_id, title, category, body_markdown, version, effective_date, superseded_by_id, owner_staff_id.

## Why 15 and not more

Two principles:

1. **No entity for something you can derive from queries.** "Project profitability" is not an entity — it's a calculation over `TimeEntry`, `Invoice`, `Phase`, and `Staff.hourly_cost_eur`. Adding a `ProjectFinancialSummary` table would create cache invalidation problems.
2. **No entity for things the studio's existing tools own.** No `Drawing` entity (CAD owns that). No `Email` entity (Gmail owns that). No `Meeting` entity (calendar owns that). AOS records the operational shape; it doesn't try to replace adjacent specialist tools.

## What's missing (intentionally, for now)

- **Document storage.** Files (drawings, contracts) reference external URLs, not in-app uploads. Studios already pay for Dropbox or Drive.
- **Calendar integration.** Out of scope for v1. Studios use Google Calendar.
- **CRM.** A simple `Client` + `Contact` model is enough for v1. Studios who need real CRM use Pipedrive.

These may be added later. They're not in v1 because each one is a quarter of work and the MVP-validating question is whether the core operational model is useful, not whether AOS can replace every adjacent tool.

## Indexing

Every table has `studio_id` as the first column in a composite primary key or as a separately indexed column. Every query starts with `WHERE studio_id = ?` — the planner can use that index immediately.

Foreign keys also have indexes on the FK columns (Postgres doesn't auto-create these). Standard.
