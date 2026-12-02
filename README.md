# EnterpriseX ERP

Integrated Finance, Procurement, Inventory & Sales ERP system.

## Architecture

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js App Router, TypeScript, Tailwind CSS, TanStack Query |
| Core API | Node.js, Express.js, REST |
| Processing Service | Python FastAPI, Pydantic |
| Database | PostgreSQL |
| Cache & Jobs | Redis, BullMQ |
| Auth | JWT, refresh tokens, RBAC |
| Testing | Jest, React Testing Library, Supertest, pytest, HTTPX, Playwright |
| DevOps | Docker, Docker Compose, GitHub Actions |

## Services

- `apps/web` - Next.js frontend
- `apps/api` - Express core API
- `apps/processor` - FastAPI processing/analytics service
- `packages/db` - PostgreSQL schema & migrations

## Getting Started

```bash
# Copy environment config
cp .env.example .env

# Start all services
docker compose up --build

# Run tests
docker compose exec api npm test
docker compose exec web npm test
docker compose exec processor pytest
```

## Environment

See `.env.example` for required variables. Never commit real secrets.
