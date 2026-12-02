# Assessment 10 – Git and Domain Governance

## Overview

Git and domain governance for the EnterpriseX ERP monorepo. Implements CODEOWNERS for domain-specific code ownership, pull request templates for reviewed changes, versioned migration sequencing, and release tags for assessment milestones. All governance artifacts are enforced through automated tests and CI.

## Governance Artifacts

### CODEOWNERS (`.github/CODEOWNERS`)

Defines domain ownership across the repository. Changes to files owned by a team require review from that team's CODEOWNERS before merge.

| Path Pattern | Owner Team | Responsibility |
|--------------|-----------|----------------|
| `*` | `@enterprisex-core`, `@enterprisex-architecture` | Fallback owners for all files |
| `/packages/db/` | `@enterprisex-dba`, `@enterprisex-architecture` | Database schema, migrations |
| `/apps/api/src/` | `@enterprisex-backend` | Express/TypeScript backend API |
| `/apps/api/tests/` | `@enterprisex-backend`, `@enterprisex-qa` | Backend test suite |
| `/apps/web/` | `@enterprisex-frontend` | Next.js frontend |
| `/apps/processor/` | `@enterprisex-backend`, `@enterprisex-data` | FastAPI processor service |
| `/.github/workflows/` | `@enterprisex-devops` | CI/CD pipelines |
| `/docker-compose.yml` | `@enterprisex-devops` | Docker infrastructure |
| `/Dockerfile*` | `@enterprisex-devops` | Container definitions |
| `/.dockerignore` | `@enterprisex-devops` | Docker ignore rules |
| `/ASSESSMENT-*.md` | `@enterprisex-architecture`, `@enterprisex-qa` | Assessment documentation |
| `/README.md` | `@enterprisex-core` | Project README |

### Pull Request Template (`.github/pull_request_template.md`)

All PRs must use the template, which includes:

- **Change type** (bug fix, feature, schema change, infrastructure, documentation, refactor)
- **Assessment tracking** (which assessment the change relates to)
- **Database schema changes** section (requires DBA approval for `/packages/db/`)
- **Testing checklist** (main success path, invalid input, authorization, boundary cases, failure path)
- **Security checklist** (no secrets, no stack traces, input validation, env var substitution)
- **Required reviewers** per CODEOWNERS domain mappings

### Migration Sequencing (`packages/db/migrate.ts`)

All schema changes are applied through versioned, sequentially-numbered migration files:

- Format: `NNNN_description.sql` (e.g., `001_initial_schema.sql`, `002_workflow_schema.sql`)
- The `migrate.ts` tool validates sequential numbering before applying any migration
- No gaps allowed in version numbers
- Duplicate version numbers are rejected
- Migrations are applied in order within a transaction; failure rolls back
- A `schema_migrations` table tracks applied versions for idempotency

### Release Tags

Git annotated tags mark each assessment milestone:

| Tag | Assessment | Commit |
|-----|-----------|--------|
| `v1.0.0-assessment-01` | ERP Frontend Architecture | `81e5cbb` |
| `v1.1.0-assessment-02` | ERP Backend Architecture | `bfbe699` |
| `v1.2.0-assessment-03` | ERP Database Design | `07a4c31` |
| `v1.3.0-assessment-04` | ERP Authorization | `4e3dc35` |
| `v1.4.0-assessment-05` | Python Finance Processing | `e6c887b` |
| `v1.5.0-assessment-07` | Cross-Module Workflow Engine | `ed433fd` |
| `v1.6.0-assessment-09` | Docker ERP Infrastructure | `ead329b` |

## Automated Tests

Test file: `apps/processor/tests/test_infrastructure.py`

### Test Coverage

| Category | Test | Coverage |
|----------|------|----------|
| Docker Compose | Valid YAML, required services, health checks, depends_on, networks, volumes | ✅ |
| Dockerfiles | Exist for api, processor, web; expose correct ports | ✅ |
| .dockerignore | Exist and exclude `.env`, `node_modules`, `.git` | ✅ |
| CODEOWNERS | File exists, has database/backend/frontend/devops/fallback owners | ✅ |
| PR Template | Exists, has database/testing/security sections, mentions CODEOWNERS | ✅ |
| Migration Sequencing | Directory exists, files have version prefixes, sequential numbering, migrate.ts validation | ✅ |
| Release Tags | Tags exist, assessment tags for 01/02/03/04/05/07/09 | ✅ |

**Total: 41 tests, all passing**

### Running Tests

```bash
cd apps/processor
pip install -r requirements.txt
pytest tests/test_infrastructure.py -v
```

### CI Integration

The GitHub Actions CI workflow (`.github/workflows/ci.yml`) runs:
- Lint checks for API and web
- API tests with PostgreSQL and Redis service containers
- Processor tests with PostgreSQL service container
- Web tests

## Branch Protection Rules

The following branch protection rules are configured for the `main` branch:

| Rule | Setting |
|------|---------|
| Require pull request reviews | Yes, 1 approving review |
| Dismiss stale reviews on new commits | Yes |
| Require review from code owners | Yes (per CODEOWNERS) |
| Require status checks to pass | Yes (CI lint, test-api, test-processor, test-web) |
| Restrict pushes to main | Yes (administrators only) |
| Require linear history | Yes (no merge commits) |

These rules are configured in the GitHub repository settings under Settings → Branches → Branch protection rules.

## Design Decisions

### 1. Domain-Based CODEOWNERS

CODEOWNERS maps repository paths to domain-specific teams rather than individuals. This ensures:
- Database changes always get DBA review
- Backend changes get backend team review
- Frontend changes get frontend team review
- Infrastructure changes get DevOps review
- A fallback team catches any unowned files

### 2. Sequential Migration Numbering

Migrations use zero-padded sequential numbers (`001_`, `002_`, etc.) to guarantee deterministic application order. The `migrate.ts` tool validates this sequence before running, preventing out-of-order or gap-ridden migrations that could corrupt the database schema.

### 3. Additive-Only Migrations

All migrations are additive (new tables, new columns) rather than breaking (dropped tables, renamed columns). This ensures backward compatibility and simplifies rollback. Breaking changes require a separate deprecation cycle.

### 4. Release Tags for Traceability

Each assessment is tagged with an annotated git tag, creating an immutable record of the codebase at each milestone. Tags enable:
- Rollback to a known-good assessment state
- Release notes generation
- Audit trail for compliance

### 5. PR Template Enforcement

The pull request template codifies governance requirements directly into the contribution workflow. Reviewers can verify compliance checklist items before approving.

## Setup Instructions

### Configuring Branch Protection

1. Navigate to the GitHub repository Settings → Branches
2. Add branch protection rule for `main`
3. Enable: "Require a pull request before merging", "Require approvals", "Require review from Code Owners"
4. Enable required status checks: CI lint, test-api, test-processor, test-web
5. Save changes

### Running Migrations

```bash
# From the project root
cd apps/api
npm run migrate:up
```

The migration tool reads `packages/db/migrations/` and applies pending migrations in version order.

### Creating a New Release Tag

```bash
git tag -a vX.Y.Z-assessment-NN -m "Assessment NN: Description"
git push origin vX.Y.Z-assessment-NN
```

## Commit History

- `Initial commit: EnterpriseX ERP scaffold` — Project foundation
- `Assessment 01: ERP frontend architecture` — Permission-aware layout, module dashboards
- `Assessment 02: ERP backend architecture` — Domain-separated APIs, test coverage
- `Assessment 03: ERP database design` — Journal entries, financial periods, concurrency control, idempotency
- `Assessment 04: ERP authorization` — Organizations, branches, departments, warehouses, module access, approval limits
- `Assessment 05: Python finance processing` — FastAPI processor service
- `Assessment 06: FastAPI business reporting` — Consolidated reporting endpoints, benchmarks
- `Assessment 07: Cross-module workflow engine` — SAGA pattern, procure-to-pay workflow, compensation
- `Assessment 09: Docker ERP infrastructure` — Containerization, private networking, health checks, persistence
- `Assessment 10: Git and domain governance` — CODEOWNERS, PR template, migration sequencing, release tags
