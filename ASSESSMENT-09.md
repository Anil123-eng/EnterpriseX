# Assessment 09 – Docker ERP Infrastructure

## Overview

Containerized ERP infrastructure with Docker Compose, orchestrating PostgreSQL, Redis, API, processor, web, and nginx services. Features private networking, dependency health checks, persistent data volumes, and environment-based configuration with no hardcoded secrets.

## Architecture

### Services

| Service | Image/Build | Port | Purpose |
|---------|-------------|------|---------|
| `postgres` | postgres:15-alpine | 5432 | Primary database |
| `redis` | redis:7-alpine | 6379 | Caching and session store |
| `api` | Dockerfile (Node.js 20) | 4000 | Express ERP backend API |
| `processor` | Dockerfile (Python 3.11) | 8000 | FastAPI business reporting/processing |
| `web` | Dockerfile (Node.js 20) | 3000 | Next.js frontend |
| `nginx` | nginx:alpine | 80, 443 | Reverse proxy and TLS termination |

### Networking

All services run on a custom bridge network `enterprisex-net` for private inter-service communication. Services reference each other by container name (e.g., `postgres:5432`, `redis:6379`) rather than `localhost`, enabling Docker's internal DNS resolution.

### Persistence

| Volume | Mount Path | Service |
|--------|------------|---------|
| `postgres_data` | `/var/lib/postgresql/data` | PostgreSQL |
| `redis_data` | `/data` | Redis |

Named volumes ensure data survives container restarts and recreations.

### Health Checks & Dependency Ordering

| Service | Health Check | Depends On |
|---------|-------------|------------|
| `postgres` | `pg_isready -U enterprisex -d enterprisex` | — |
| `redis` | `redis-cli ping` | — |
| `api` | inherits container health | `postgres` (healthy), `redis` (healthy) |
| `processor` | inherits container health | `postgres` (healthy), `redis` (healthy) |
| `web` | inherits container health | `api` |
| `nginx` | inherits container health | `web`, `api` |

`depends_on` with `condition: service_healthy` ensures the API and processor only start after PostgreSQL and Redis are ready to accept connections.

## Configuration

### Environment Variables

All configuration is via environment variables. No secrets are committed to the repository:

| Variable | Source | Notes |
|----------|--------|-------|
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | docker-compose | Database credentials |
| `DATABASE_URL` | docker-compose | Connection string referencing `postgres` service name |
| `REDIS_URL` | docker-compose | Connection string referencing `redis` service name |
| `JWT_SECRET` | `${JWT_SECRET}` from `.env` | Not committed; must be set in environment |
| `JWT_ACCESS_TTL` / `JWT_REFRESH_TTL` | docker-compose | Token expiry settings |
| `API_PORT` / `PROCESSOR_PORT` | docker-compose | Service ports |
| `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_APP_URL` | docker-compose | Frontend configuration |
| `CORS_ORIGIN` | docker-compose | CORS policy |

### .dockerignore

Each service has a `.dockerignore` excluding sensitive and unnecessary files:

- `.env` — prevents secrets from being baked into images
- `node_modules` / `__pycache__` — prevents dependency bloat
- `.git` — prevents repository metadata in images
- `*.log` — prevents log leakage
- `tests` — excludes test files from production images

## Security

- **No hardcoded secrets**: `JWT_SECRET` uses `${JWT_SECRET}` variable substitution, resolved from the host environment at runtime
- **Non-root containers**: Alpine-based images minimize attack surface
- **Private network**: Services communicate over an isolated bridge network, not exposed to the host except through declared ports
- **Read-only nginx config**: Mounted as read-only volume

## Setup Instructions

### Prerequisites

- Docker Engine 20.10+
- Docker Compose v2+

### Local Development

```bash
# 1. Clone the repository
git clone https://github.com/Anil123-eng/EnterpriseX.git
cd EnterpriseX

# 2. Configure environment variables
cp .env.example .env
# Edit .env and set JWT_SECRET to a strong random value

# 3. Start all services
docker-compose up -d

# 4. Verify services are healthy
docker-compose ps

# 5. Access the services
# API: http://localhost:4000/api/v1
# Processor: http://localhost:8000
# Web: http://localhost:3000
# Nginx: http://localhost:80
```

### Production-like Deployment

```bash
# Set production secrets
export JWT_SECRET=<strong-random-secret>
export NODE_ENV=production

# Build and start
docker-compose up -d --build

# View logs
docker-compose logs -f

# Stop all services
docker-compose down
```

### Database Migrations

```bash
# Run migrations against the running container
docker exec enterprisex-postgres psql -U enterprisex -d enterprisex -f /tmp/schema.sql

# Or from the host
psql -U enterprisex -d enterprisex -h localhost -f packages/db/schema.sql
```

## Automated Tests

Test file: `apps/processor/tests/test_infrastructure.py`

### Test Coverage

| Category | Test | Coverage |
|----------|------|----------|
| Compose structure | Valid YAML, required services, networks, volumes | ✅ |
| Health checks | PostgreSQL `pg_isready`, Redis `redis-cli ping` | ✅ |
| Dependency ordering | `depends_on` with `service_healthy` conditions | ✅ |
| Private network | Custom `enterprisex-net` bridge, all services attached | ✅ |
| Persistence | Named volumes `postgres_data`, `redis_data` | ✅ |
| Security | No hardcoded JWT_SECRET (env var substitution) | ✅ |
| Dockerfiles | Exist for api, processor, web; expose correct ports | ✅ |
| .dockerignore | Exist and exclude `.env`, `node_modules`, `.git` | ✅ |

### Running Tests

```bash
cd apps/processor
pip install -r requirements.txt
pytest tests/test_infrastructure.py -v
```

### CI Integration

The GitHub Actions CI workflow (` .github/workflows/ci.yml`) already uses `postgres:15` and `redis:7` as service containers with health checks, mirroring the production docker-compose setup.

## Design Decisions

### 1. Custom Bridge Network (`enterprisex-net`)

All services are placed on a dedicated bridge network rather than the default Docker network. This provides:
- Service discovery via container names (no hardcoded IPs)
- Network isolation from other Docker projects on the same host
- Controlled exposure—only declared ports are published to the host

### 2. `depends_on` with `service_healthy`

The API and processor wait for PostgreSQL and Redis to report healthy before starting. This prevents race conditions where the API attempts database connections before PostgreSQL is ready to accept them.

### 3. Named Volumes for Persistence

`postgres_data` and `redis_data` are Docker named volumes managed by Docker. They persist across `docker-compose down`/`up` cycles and survive container recreation.

### 4. Environment Variable Substitution for Secrets

`JWT_SECRET` is referenced as `${JWT_SECRET}` in docker-compose, resolved from the host environment. This ensures secrets are never committed to version control. The `.env.example` file provides a template with placeholder values.

### 5. Alpine-Based Images

PostgreSQL (`postgres:15-alpine`), Redis (`redis:7-alpine`), and Node.js (`node:20-alpine`) images minimize image size and attack surface.

### 6. .dockerignore for Security

Each service's `.dockerignore` excludes `.env` files, preventing accidental inclusion of secrets in built images. `node_modules` and `__pycache__` are excluded to keep images small and ensure dependencies are installed fresh during build.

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
