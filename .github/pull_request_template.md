## Description

Brief description of the changes.

## Change Type

- [ ] Bug fix
- [ ] Feature
- [ ] Schema change
- [ ] Infrastructure
- [ ] Documentation
- [ ] Refactor

## Assessment Tracking

Assessment: __________

## Database Schema Changes

(Required for changes under `/packages/db/`. Requires DBA approval per CODEOWNERS.)

- [ ] Migration file added (`packages/db/migrations/NNNN_description.sql`)
- [ ] Sequential version numbering verified (no gaps)
- [ ] `migrate.ts` sequence validation passes
- [ ] Down migration provided (`.down.sql`)
- [ ] Schema changes are additive only (no dropped/renamed tables/columns)

## Testing Checklist

- [ ] Main success path tested
- [ ] Invalid input tested (422/400 responses)
- [ ] Authorization tested (401 no token, 403 wrong role)
- [ ] Boundary cases tested
- [ ] Failure path tested (404, 503, etc.)
- [ ] All existing tests still pass

## Security Checklist

- [ ] No secrets or credentials committed
- [ ] No stack traces exposed to clients
- [ ] Input validation on all user-provided data
- [ ] Environment variable substitution used (no hardcoded values)
- [ ] Error messages return safe, generic content

## CODEOWNERS Review

Per [CODEOWNERS](.github/CODEOWNERS), the following team reviews are required:

- [ ] Database changes: `@enterprisex-dba`
- [ ] Backend changes: `@enterprisex-backend`
- [ ] Frontend changes: `@enterprisex-frontend`
- [ ] Infrastructure changes: `@enterprisex-devops`

## Checklist

- [ ] Lint passes (`npm run lint` or equivalent)
- [ ] TypeScript checks pass (`npm run typecheck` or `tsc --noEmit`)
- [ ] Tests pass for affected modules
- [ ] Documentation updated (ASSESSMENT-*.md if applicable)
