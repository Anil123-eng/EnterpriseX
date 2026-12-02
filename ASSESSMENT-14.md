# Assessment 14 – ERP Deployment

## Overview

EnterpriseX ERP deployment infrastructure covering private networking, automated backups,
monitoring/alerting, controlled schema migrations, and environment-specific configuration
across local, staging, and production environments.

No secrets are committed to version control. All environment-specific values are provided
via `.env.*.example` files with placeholder variables to be filled from a secrets manager.

## Architecture

### Service Diagram

```
┌─────────┐      ┌─────────┐      ┌─────────┐
│   Nginx │────▶│   Web   │────▶│   API   │
│ (80/443)│      (Next.js)     (Express)    │
└─────────┘      └─────────┘      └────┬────┘
                                        │
                   ┌────────────────────┼────────────────────┐
                   │                    │                    │
              ┌────▼────┐          ┌────▼────┐          ┌────▼────┐
              │Postgres │          │  Redis  │          │Processor│
              │  (DB)   │          │ (Cache) │          │ (FastAPI)│
              └─────────┘          └─────────┘          └────┬────┘
                                                             │
                                                    ┌────────▼────────┐
                                                    │   Prometheus    │
                                                    │   (9090)        │
                                                    └─────────┬───────┘
                                                            │
                                                    ┌────────▼────────┐
                                                    │    Grafana      │
                                                    │    (3001)       │
                                                    └─────────────────┘
```

All services communicate over the internal `enterprisex-net` bridge network. Only
explicitly mapped ports are exposed to the host.

### Networks

| Network | Driver | Purpose |
|---------|--------|---------|
| `enterprisex-net` | bridge | Internal service communication |

### Volumes

| Volume | Purpose |
|--------|---------|
| `postgres_data` | PostgreSQL data persistence |
| `redis_data` | Redis data persistence |
| `backup_data` | Encrypted database backups |
| `prometheus_data` | Prometheus TSDB storage |
| `grafana_data` | Grafana dashboards and config |

## Environment-Specific Configuration

### Configuration Files

| File | Purpose | Secrets |
|------|---------|---------|
| `.env.example` | Local development template | Placeholder values |
| `.env.staging.example` | Staging environment template | `${VARIABLE}` placeholders |
| `.env.production.example` | Production environment template | `${VARIABLE}` placeholders |

### Setup

```bash
# Local development
cp .env.example .env
# Edit .env with local values (no real secrets needed for dev)

# Staging
cp .env.staging.example .env.staging
# Fill in STAGING_* variables from your secrets manager

# Production
cp .env.production.example .env.production
# Fill in PROD_* variables from your secrets manager
```

### Security Rules

- **Never commit** `.env`, `.env.local`, `.env.staging`, or `.env.production` files
- All secrets use `${VARIABLE}` syntax in example files
- `docker-compose.yml` references `${JWT_SECRET}` — never inline values
- Error responses never expose stack traces, credentials, or connection strings

## Private Networking

All containers run on the `enterprisex-net` bridge network. Service-to-service
communication uses internal Docker DNS (e.g., `postgres:5432`, `redis:6379`).

### Port Exposure

| Service | Internal Port | Host Port | Exposed? |
|---------|--------------|-----------|----------|
| PostgreSQL | 5432 | 5432 | Yes (local dev) |
| Redis | 6379 | 6379 | Yes (local dev) |
| API | 4000 | 4000 | Yes |
| Processor | 8000 | 8000 | Yes |
| Web | 3000 | 3000 | Yes |
| Nginx | 80/443 | 80/443 | Yes |
| Prometheus | 9090 | 9090 | Yes (monitoring) |
| Grafana | 3000 | 3001 | Yes (monitoring) |

## Backup Strategy

### Automated PostgreSQL Backups

The backup service runs on a daily cron schedule (02:00 UTC) and:

1. Runs `pg_dump` against the PostgreSQL service
2. Compresses the dump with `gzip`
3. Stores timestamped backup files (`enterprisex_YYYYMMDD_HHMMSS.sql.gz`)
4. Rotates backups older than `BACKUP_RETENTION_DAYS` (default: 7 days)

### Files

| File | Purpose |
|------|---------|
| `docker/backup/Dockerfile` | Backup container (postgres:15-alpine + cron + gzip) |
| `docker/backup/backup.sh` | Backup script with pg_dump, gzip, rotation |
| `docker-compose.backup.yml` | Compose override adding backup service |

### Usage

```bash
# Start with backup service
docker-compose -f docker-compose.yml -f docker-compose.backup.yml up -d

# View backup logs
docker logs enterprisex-backup

# List backups
docker run --rm --volumes-from enterprisex-backup alpine ls -la /backups
```

## Monitoring

### Health Endpoints

| Service | Endpoint | Auth Required |
|---------|----------|---------------|
| API | `GET /health` | No |
| API | `GET /metrics` | No |
| Processor | `GET /health` | No |

### Prometheus + Grafana

| File | Purpose |
|------|---------|
| `docker/monitoring/prometheus.yml` | Prometheus scrape config + alert rules |
| `docker/monitoring/rules.yml` | Alerting rules (APIDown, ProcessorDown, PostgresDown, RedisDown) |
| `docker-compose.monitoring.yml` | Compose override adding Prometheus + Grafana |

### Alerts

| Alert | Condition | Severity |
|-------|-----------|----------|
| APIDown | API service unavailable > 1m | Critical |
| ProcessorDown | Processor service unavailable > 1m | Critical |
| PostgresDown | PostgreSQL unavailable > 1m | Critical |
| RedisDown | Redis unavailable > 1m | Warning |

### Usage

```bash
# Start with monitoring
docker-compose -f docker-compose.yml -f docker-compose.monitoring.yml up -d

# Access Prometheus: http://localhost:9090
# Access Grafana: http://localhost:3001 (admin / changeme)
```

## Controlled Migrations

### Migration System

Migrations are versioned SQL files in `packages/db/migrations/` with the naming
convention `NNNN_description.sql`. Each migration must have a corresponding
`.down.sql` file for rollback.

### Files

| File | Purpose |
|------|---------|
| `packages/db/migrations/001_initial_schema.sql` | Initial schema (references schema.sql) |
| `packages/db/migrations/001_initial_schema.down.sql` | Full rollback of initial schema |
| `packages/db/migrations/002_workflow_schema.sql` | Workflow tables (references schema.sql) |
| `packages/db/migrations/002_workflow_schema.down.sql` | Rollback of workflow tables |
| `packages/db/migrate.ts` | Migration runner (up/down commands) |

### Commands

```bash
# Apply all pending migrations
cd apps/api
npm run migrate:up

# Rollback last 1 migration
npm run migrate:down 1

# Rollback last 3 migrations
npm run migrate:down 3
```

### Migration Rules

1. **Sequential numbering**: Migrations must be numbered 001, 002, 003... with no gaps
2. **No duplicates**: Each version number must be unique
3. **Idempotent**: Up migrations use `CREATE TABLE IF NOT EXISTS` / `CREATE EXTENSION IF NOT EXISTS`
4. **Transactional**: Each migration runs in a transaction; failure rolls back
5. **Tracked**: Applied migrations are recorded in `schema_migrations` table
6. **Reversible**: Every up migration has a corresponding down migration

## Running the Full Stack

### Local Development

```bash
# Copy environment config
cp .env.example .env

# Start all services
docker-compose up -d

# Run migrations
cd apps/api
npm run migrate:up

# View logs
docker-compose logs -f api
```

### With Backups

```bash
docker-compose -f docker-compose.yml -f docker-compose.backup.yml up -d
```

### With Monitoring

```bash
docker-compose -f docker-compose.yml -f docker-compose.monitoring.yml up -d
```

### With Everything

```bash
docker-compose -f docker-compose.yml -f docker-compose.backup.yml -f docker-compose.monitoring.yml up -d
```

## Automated Tests

### Test File

`apps/api/tests/assessment-14.test.ts` — 34 tests covering:

| Category | Tests |
|----------|-------|
| Environment Configuration | 5 tests (env files, no secrets committed, no secrets in compose) |
| Private Networking | 3 tests (bridge network, service placement, port exposure) |
| Backup Strategy | 5 tests (Dockerfile, script, pg_dump, rotation, compose override) |
| Monitoring | 7 tests (health endpoint, metrics endpoint, Prometheus config, alert rules, compose override) |
| Controlled Migrations | 6 tests (sequential versioning, down files, idempotency, up/down commands) |
| Safe Error Handling | 4 tests (no stack traces, no credentials, 401 on protected routes, requestId) |
| Docker Compose | 4 tests (services, healthchecks, restart policies, YAML structure) |

### Running Tests

```bash
cd apps/api
npm test -- tests/assessment-14.test.ts --no-coverage --forceExit
```

### Test Results

```
Tests:       34 passed, 34 total
Test Suites: 1 passed, 1 total
```

## Design Decisions

1. **Bridge network for private networking**: All services on `enterprisex-net` with
   internal Docker DNS. No service is directly reachable from outside the network
   except through explicitly mapped ports.

2. **Placeholder secrets in example files**: `.env.*.example` files use `${VARIABLE}`
   syntax so no real secrets are ever committed. Operators copy to `.env.*` and fill
   from their secrets manager (AWS Secrets Manager, HashiCorp Vault, etc.).

3. **Backup container with cron**: A dedicated lightweight container runs `pg_dump`
   on a daily schedule. Backups are compressed and rotated automatically.

4. **Prometheus + Grafana for monitoring**: Industry-standard open-source monitoring
   stack with alerting rules for service availability.

5. **Down migrations for every up migration**: Full rollback capability ensures
   controlled deployments. Down migrations drop tables in reverse dependency order
   to respect foreign key constraints.

6. **No stack traces in errors**: Express error handler sanitizes all error responses
   to prevent information disclosure to end users.

7. **Health checks with dependencies**: `depends_on: condition: service_healthy`
   ensures services start in the correct order (postgres → redis → api → processor → web).

## Commit History

- `Assessment 14: ERP deployment` — Private networking (enterprisex-net),
  automated PostgreSQL backups with cron + rotation, Prometheus + Grafana
  monitoring with alerting, controlled migrations with up/down support,
  environment-specific configs with placeholder secrets, 34 automated
  deployment validation tests
