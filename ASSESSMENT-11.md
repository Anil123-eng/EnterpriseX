# Assessment 11 – ERP CI/CD

## Overview

Dependency-aware CI/CD pipelines for the EnterpriseX ERP monorepo. Implements unit, integration, contract, migration, security, and deployment checks with reproducible configuration across local, staging, and production-like environments. No secrets are committed to version control — all sensitive values use environment variable substitution.

## Pipeline Stages

The GitHub Actions workflow (`.github/workflows/ci.yml`) defines 10 dependency-aware stages:

| Stage | Purpose | Depends On |
|-------|---------|------------|
| `lint` | ESLint for API and web | — |
| `typecheck` | TypeScript `tsc --noEmit` for API and web | lint |
| `test-api-unit` | API unit tests with PostgreSQL + Redis services | typecheck |
| `test-api-integration` | API integration tests (email, document, vendor mock, accounting) | test-api-unit |
| `test-contracts` | API route schema validation (Zod) | test-api-integration |
| `test-migrations` | Database migration sequencing validation | typecheck |
| `security` | Dependency audit, secret detection, Dockerfile security scan | typecheck |
| `deploy-check` | Docker build, compose validation, health check verification | security, test-contracts, test-migrations |
| `deploy-staging` | Staging deployment simulation | deploy-check |
| `deploy-production` | Production deployment (manual gate via GitHub environments) | deploy-staging |

### Dependency Chain

```
lint → typecheck → test-api-unit → test-api-integration → test-contracts → deploy-check → deploy-staging → deploy-production
                                  ↘                                           ↘
                                   test-migrations ────────────────────────────→
                                  ↘
                                   security ───────────────────────────────────→
```

## Environment Configuration

Environment-specific configuration is provided as `.example` templates (never committed with real secrets):

| File | Purpose |
|------|---------|
| `.env.example` | Local development defaults with placeholder secrets |
| `.env.staging.example` | Staging environment using `${STAGING_*}` variable substitution |
| `.env.production.example` | Production environment using `${PROD_*}` variable substitution |

### Secret Handling

- All secrets (`JWT_SECRET`, database passwords, SMTP credentials) use `${VARIABLE}` substitution
- `.env`, `.env.staging`, `.env.production` are listed in `.gitignore` and `.dockerignore`
- CI validates that `.env` is not tracked by git
- CI scans for hardcoded AWS keys, GitHub tokens, and other secret patterns

## Automated Tests

Test file: `apps/processor/tests/test_cicd_pipeline.py`

### Test Coverage (34 tests)

| Category | Test | Coverage |
|----------|------|----------|
| CI Workflow | Workflow exists, valid YAML, required stages, dependency chain, production gate | ✅ |
| Environment Config | `.env.example`, `.env.staging.example`, `.env.production.example` exist, variable substitution, no hardcoded secrets, .env not committed | ✅ |
| Dockerfile Security | All 3 Dockerfiles exist, no insecure `ADD http`, no `chmod 777`, minimal base images | ✅ |
| Migration Sequencing | Migrations directory exists, version prefixes, sequential numbering, `migrate.ts` validation | ✅ |
| Docker Compose | Valid YAML, required services, health checks, `service_healthy` dependencies, no hardcoded secrets | ✅ |
| CODEOWNERS | Exists, domain owners (dba, backend, frontend, devops, architecture, core), covers CI workflows and database | ✅ |
| No Secrets Committed | `.env` not tracked by git, no AWS access keys in repository | ✅ |

**Total: 34 tests, all passing**

### Running Tests

```bash
cd apps/processor
pip install -r requirements.txt
pytest tests/test_cicd_pipeline.py -v
```

### CI Test Results

All 34 CI/CD pipeline validation tests pass. Combined with the existing 62 infrastructure tests from Assessment 10, the processor test suite runs 96 tests total, all passing.

## Setup Instructions

### 1. Configure GitHub Secrets

In the GitHub repository, go to Settings → Secrets and variables → Actions and add:

| Secret | Description |
|--------|-------------|
| `STAGING_DB_PASSWORD` | Staging database password |
| `STAGING_REDIS_PASSWORD` | Staging Redis password |
| `STAGING_JWT_SECRET` | Staging JWT signing secret |
| `STAGING_SMTP_HOST` | Staging SMTP host |
| `STAGING_SMTP_PORT` | Staging SMTP port |
| `STAGING_SMTP_USER` | Staging SMTP username |
| `STAGING_SMTP_PASSWORD` | Staging SMTP password |
| `PROD_DB_PASSWORD` | Production database password |
| `PROD_REDIS_PASSWORD` | Production Redis password |
| `PROD_JWT_SECRET` | Production JWT signing secret |
| `PROD_SMTP_HOST` | Production SMTP host |
| `PROD_SMTP_PORT` | Production SMTP port |
| `PROD_SMTP_USER` | Production SMTP username |
| `PROD_SMTP_PASSWORD` | Production SMTP password |

### 2. Configure GitHub Environments

Create two environments in Settings → Environments:

- **staging**: No required reviewers, URL `https://staging.enterprisex.example.com`
- **production**: Required reviewers (e.g., `@enterprisex-devops`), URL `https://api.enterprisex.example.com`

### 3. Local Development

```bash
# Copy environment template
cp .env.example .env
# Edit .env with local values (never commit .env)

# Start infrastructure
docker compose up -d postgres redis

# Run migrations
cd apps/api
npm run migrate:up

# Run tests
npm test
npm run lint
npx tsc --noEmit
```

### 4. Staging Deployment

Push to `main` branch — the `deploy-staging` job runs automatically after all checks pass.

### 5. Production Deployment

Push to `main` branch — the `deploy-production` job requires manual approval in the GitHub production environment.

## Design Decisions

### 1. Dependency-Aware Pipeline

Each CI stage declares explicit `needs` dependencies, creating a directed acyclic graph (DAG) of execution. This ensures:
- Fast feedback: lint and typecheck run first
- No wasted compute: integration tests don't run if unit tests fail
- Deployment gates: production deployment requires all prior stages to pass

### 2. Environment Variable Substitution

All secrets use `${VARIABLE}` syntax in `.env.staging.example`, `.env.production.example`, and `docker-compose.yml`. Actual values are injected at runtime via:
- GitHub Actions secrets (CI)
- Host environment variables (local/staging/production)
- Docker secrets or mounted config files (container deployments)

### 3. Security-First Dockerfiles

- All Dockerfiles use Alpine or slim base images to minimize attack surface
- No `ADD http://` — only `COPY` for local files
- No `chmod 777` — restrictive file permissions
- `.dockerignore` excludes `.env*`, `node_modules`, `.git`, logs

### 4. Migration Safety

The `migrate.ts` tool validates sequential migration numbering before applying any migration. Gaps, duplicates, and missing version prefixes are rejected. All migrations run in transactions with automatic rollback on failure.

### 5. Deployment Gates

- **Staging**: Automatic on main branch push after all CI checks pass
- **Production**: Manual approval required via GitHub Environments, preventing accidental production deploys

## Commit History

- `Assessment 11: ERP CI/CD pipelines` — Dependency-aware CI/CD with unit, integration, contract, migration, security, and deployment checks; environment config templates; 34 automated pipeline validation tests
