<!--
EnterpriseX ERP - Pull Request Template

All PRs must be reviewed by the appropriate domain owners per CODEOWNERS.
Schema changes require DBA approval before merge.
-->

## Description

Brief description of the changes.

## Assessment

- [ ] Assessment 01: ERP Frontend Architecture
- [ ] Assessment 02: ERP Backend Architecture
- [ ] Assessment 03: ERP Database Design
- [ ] Assessment 04: ERP Authorization
- [ ] Assessment 05: Python Finance Processing
- [ ] Assessment 06: FastAPI Business Reporting
- [ ] Assessment 07: Cross-Module Workflow Engine
- [ ] Assessment 08: External System Integrations
- [ ] Assessment 09: Docker ERP Infrastructure
- [ ] Assessment 10: Git and Domain Governance
- [ ] Assessment 11: ERP CI/CD
- [ ] Assessment 12: ERP End-to-End Testing
- [ ] Assessment 13: ERP API Documentation
- [ ] Assessment 14: ERP Deployment
- [ ] Assessment 15: ERP Incident Simulation
- [ ] Not assessment-related

## Change Type

- [ ] Bug fix
- [ ] Feature
- [ ] Database schema change
- [ ] Infrastructure / CI/CD
- [ ] Documentation
- [ ] Refactor

## Database Schema Changes

If this PR modifies `packages/db/schema.sql` or `packages/db/migrations/`:

- [ ] Migration file created with sequential version number (e.g., `002_*.sql`)
- [ ] Migration is idempotent or includes down migration
- [ ] DBA reviewer assigned (per CODEOWNERS: `/packages/db/`)
- [ ] No breaking changes to existing tables without backward-compatible plan
- [ ] Tested against a clean database instance

## Testing

- [ ] Unit tests pass (`npm test` / `pytest`)
- [ ] TypeScript type-check passes (`npx tsc --noEmit`)
- [ ] Lint passes (`npm run lint`)
- [ ] New tests added for changed behavior
- [ ] Tests cover: main success path, invalid input, authorization, boundary cases, failure path

## Security Checklist

- [ ] No secrets, credentials, or API keys committed
- [ ] No stack traces or sensitive data exposed in error responses
- [ ] Input validation on all user-facing endpoints
- [ ] Environment variable substitution used (no hardcoded secrets in docker-compose)

## Reviewers

Per CODEOWNERS, the following reviewers are required:
- @enterprisex-core (fallback)
- @enterprisex-dba (for `/packages/db/`)
- @enterprisex-backend (for `/apps/api/`)
- @enterprisex-frontend (for `/apps/web/`)
- @enterprisex-devops (for `.github/workflows/`, `docker-compose.yml`)

## Deployment Notes

Any special deployment steps, rollback plan, or migration sequencing notes:
