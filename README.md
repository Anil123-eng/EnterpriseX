# EnterpriseX ERP

**Integrated Finance, Procurement, Inventory & Sales ERP System**

EnterpriseX is a modular, full-stack Enterprise Resource Planning (ERP) application designed to manage and streamline core business operations through a centralized platform. It integrates procurement, inventory, sales, invoicing, finance, approvals, and reporting into a domain-separated architecture.

The project demonstrates enterprise application development using modern web technologies, REST APIs, microservices, database management, authentication, automated testing, and CI/CD practices.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Application Modules](#application-modules)
- [API Documentation](#api-documentation)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Running the Application](#running-the-application)
- [Database & Migrations](#database--migrations)
- [Testing](#testing)
- [CI/CD Pipeline](#cicd-pipeline)
- [Security](#security)
- [Future Enhancements](#future-enhancements)
- [Learning Outcomes](#learning-outcomes)
- [Author](#author)

---

## Project Overview

EnterpriseX provides a centralized system for managing essential business workflows.

The application is organized into independent business domains, allowing different modules to handle their respective responsibilities while communicating through structured APIs.

The primary objectives are:

- Simplify procurement and purchase order management.
- Track inventory quantities, stock movements, and valuation.
- Manage customer sales orders and approval workflows.
- Generate and manage customer invoices and payments.
- Maintain financial accounts and cash flow information.
- Provide a structured foundation for business reporting.
- Demonstrate scalable and maintainable enterprise application architecture.

## Key Features

### Business Operations
- Purchase order creation and management.
- Purchase order submission, approval, and rejection.
- Inventory management and stock adjustments.
- Stock transfers and inventory valuation.
- Sales order creation and management.
- Invoice creation, issuing, and payment recording.
- Centralized approval workflows.
- Financial account management.
- Cash flow and payment summaries.

### Application Features
- Domain-separated REST API architecture.
- JWT-based authentication and refresh tokens.
- Role-Based Access Control (RBAC).
- PostgreSQL database integration.
- Redis caching and background job processing.
- TypeScript-based backend development.
- Python-based processing service.
- Responsive frontend application.
- Automated testing and CI/CD integration.
- Docker-based development environment.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 14, App Router, TypeScript, Tailwind CSS |
| Data Fetching | TanStack Query |
| Core Backend | Node.js, Express.js, TypeScript |
| Processing Service | Python, FastAPI, Pydantic |
| Database | PostgreSQL |
| Caching | Redis |
| Background Jobs | BullMQ |
| Authentication | JWT, Refresh Tokens, RBAC |
| Frontend Testing | React Testing Library |
| Backend Testing | Jest, Supertest |
| Python Testing | pytest, HTTPX |
| End-to-End Testing | Playwright |
| Containerization | Docker, Docker Compose |
| CI/CD | GitHub Actions |
| Version Control | Git, GitHub |

## System Architecture

EnterpriseX follows a modular monorepo architecture with separate frontend, core API, processing service, and shared database components.

```text
                    EnterpriseX ERP
                           |
              +------------+------------+
              |                         |
        Next.js Frontend            API Layer
              |                         |
         TanStack Query          Express.js API
                                        |
                   +--------------------+-------------------+
                   |                    |                   |
              PostgreSQL              Redis           FastAPI
                   |                    |             Processor
              Database             BullMQ Jobs       Analytics
                   |
            Schema & Migrations
```

### Architecture Components

| Component | Responsibility |
|---|---|
| Web Application | User interface and business workflows |
| Core API | Business logic and REST API endpoints |
| Processing Service | Data processing and analytics operations |
| PostgreSQL | Persistent application data |
| Redis | Caching and background job support |
| BullMQ | Asynchronous job processing |
| Database Package | Shared schema and migration management |

## Application Modules

### 1. Procurement Management
- Create and manage purchase orders.
- Add and validate purchase order line items.
- Submit purchase orders for approval.
- Approve or reject purchase orders.
- Retrieve purchase order details.

### 2. Inventory Management
- View inventory records.
- Search inventory items using SKU.
- Adjust stock quantities.
- Transfer stock between inventory items.
- Calculate inventory valuation.

### 3. Sales Management
- Create and manage sales orders.
- Manage sales order line items.
- Submit orders for approval.
- Approve or reject sales orders.
- Validate sales order details.

### 4. Invoicing Management
- Create customer invoices.
- Issue invoices.
- Record customer payments.
- Retrieve invoice records.

### 5. Finance Management
- Manage chart of accounts.
- Retrieve accounts using account codes.
- View cash flow summaries.
- Retrieve payment records.

### 6. Approval Management
- Submit business transactions for approval.
- View pending approval requests.
- Approve submitted transactions.
- Reject approval requests.

### 7. Reporting
- Reporting and analytics capabilities through the processing service.
- Additional reporting endpoints are available for business data analysis.

---

## API Documentation

All domain-specific APIs are organized under the `/api/v1/` base path.

### Procurement API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/purchase-orders` | List purchase orders |
| GET | `/api/v1/purchase-orders/:id` | Get purchase order details |
| POST | `/api/v1/purchase-orders` | Create purchase order |
| POST | `/api/v1/purchase-orders/:id/submit` | Submit for approval |
| POST | `/api/v1/purchase-orders/:id/approve` | Approve purchase order |
| POST | `/api/v1/purchase-orders/:id/reject` | Reject purchase order |
| POST | `/api/v1/purchase-orders/:id/validate-lines` | Validate line items |

### Inventory API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/inventory` | List inventory items |
| GET | `/api/v1/inventory/sku/:sku` | Get item by SKU |
| POST | `/api/v1/inventory/adjust` | Adjust stock |
| POST | `/api/v1/inventory/transfer` | Transfer stock |
| GET | `/api/v1/inventory/valuation` | Get inventory valuation |

### Sales API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/sales-orders` | List sales orders |
| GET | `/api/v1/sales-orders/:id` | Get sales order details |
| POST | `/api/v1/sales-orders` | Create sales order |
| POST | `/api/v1/sales-orders/:id/submit` | Submit for approval |
| POST | `/api/v1/sales-orders/:id/approve` | Approve sales order |
| POST | `/api/v1/sales-orders/:id/reject` | Reject sales order |
| POST | `/api/v1/sales-orders/:id/validate-lines` | Validate line items |

### Invoicing API

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/invoicing` | Create invoice |
| POST | `/api/v1/invoicing/:id/issue` | Issue invoice |
| POST | `/api/v1/invoicing/:id/pay` | Record payment |
| GET | `/api/v1/invoicing` | List invoices |

### Finance API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/finance` | List chart of accounts |
| GET | `/api/v1/finance/code/:code` | Get account by code |
| POST | `/api/v1/finance` | Create account |
| GET | `/api/v1/finance/cash-flow` | Get cash flow summary |
| GET | `/api/v1/finance/payments` | List payments |

### Approvals API

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/approvals/submit` | Submit for approval |
| GET | `/api/v1/approvals/pending` | List pending approvals |
| POST | `/api/v1/approvals/:id/approve` | Approve request |
| POST | `/api/v1/approvals/:id/reject` | Reject request |

**Note:** All protected endpoints require the appropriate authentication and authorization. Refer to the API implementation for request payloads, response formats, validation rules, and access permissions.

---

## Project Structure

```text
EnterpriseX/
│
├── apps/
│   ├── web/                  # Next.js frontend
│   ├── api/                  # Express.js core API
│   └── processor/            # FastAPI processing service
│
├── packages/
│   └── db/
│       ├── migrations/       # Versioned SQL migrations
│       ├── migrate.ts        # Migration runner
│       └── schema.sql        # PostgreSQL database schema
│
├── .github/
│   └── workflows/            # GitHub Actions workflows
│
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Getting Started

### Prerequisites

Install the following tools before running the application:

- Node.js and npm
- Python 3
- PostgreSQL
- Redis
- Docker Desktop
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Anil123-eng/EnterpriseX.git
cd EnterpriseX
```

### 2. Configure Environment Variables

Copy the example environment file:

```bash
cp .env.example .env
```

Update the environment variables according to your local database, Redis, authentication, and service configuration.

### 3. Start the Application

Build and start the services using Docker Compose:

```bash
docker compose up --build
```

To run the services in detached mode:

```bash
docker compose up --build -d
```

To stop the services:

```bash
docker compose down
```

---

## Environment Configuration

The application uses environment variables for service configuration.

Common configuration categories include:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection URL |
| `JWT_SECRET` | Access token signing secret |
| `JWT_REFRESH_SECRET` | Refresh token signing secret |
| `NODE_ENV` | Node.js environment |
| `PORT` | API service port |

Refer to `.env.example` for the actual variable names and required configuration.

**Important:** Never commit real passwords, API keys, database credentials, or production secrets to GitHub.

---

## Running the Application

Start the services using Docker Compose:

```bash
docker compose up --build
```

The frontend, API, and processing service run according to the ports and service configuration defined in the Docker Compose file.

For service-specific commands and local development instructions, refer to the respective `package.json`, Python dependency files, and application configuration.

---

## Database & Migrations

EnterpriseX uses PostgreSQL for persistent data storage.

Database-related files are maintained under `packages/db/`.

- `schema.sql` contains the database schema.
- `migrations/` contains versioned SQL migration files.
- `migrate.ts` manages migration execution and rollback operations.

Migration commands:

```bash
npx tsx packages/db/migrate.ts up
```

To roll back the latest migration:

```bash
npx tsx packages/db/migrate.ts down
```

Run migrations only after configuring a valid PostgreSQL connection through `DATABASE_URL`.

---

## Testing

The project uses multiple testing frameworks to validate different application layers.

| Component | Testing Tools |
|---|---|
| Frontend | React Testing Library |
| Core API | Jest, Supertest |
| Processing Service | pytest, HTTPX |
| End-to-End | Playwright |

Run tests using Docker Compose:

```bash
docker compose exec api npm test
docker compose exec web npm test
docker compose exec processor pytest
```

Run individual test suites using the scripts and commands defined in each service.

---

## CI/CD Pipeline

EnterpriseX integrates GitHub Actions for automated validation and continuous integration.

The CI workflow includes checks for:

- Dependency installation.
- Code linting.
- TypeScript type checking.
- API unit tests.
- Database migration validation.
- Security scanning.
- Additional integration and contract checks where configured.

The pipeline helps identify code quality, compatibility, database, and security issues before deployment.

---

## Security

Security considerations include:

- JWT-based authentication.
- Refresh token handling.
- Role-Based Access Control.
- Environment-based secret management.
- Input validation using typed schemas.
- API-level authorization.
- Dependency security auditing.
- Automated security checks in CI/CD.

---

## Future Enhancements

Potential areas for further development include:

- Advanced dashboards and business analytics.
- More detailed financial reports.
- Enhanced inventory forecasting.
- Supplier and customer management improvements.
- Expanded reporting and export functionality.
- Additional end-to-end business workflow coverage.
- Deployment and production monitoring improvements.

---

## Learning Outcomes

This project demonstrates practical experience with:

- Full-stack application development.
- Next.js and TypeScript.
- REST API design and development.
- Node.js and Express.js backend development.
- Python and FastAPI services.
- PostgreSQL schema and migration management.
- Authentication and authorization.
- Redis and background job processing.
- Automated testing across multiple services.
- Docker-based development.
- GitHub Actions and CI/CD workflows.
- Modular enterprise application architecture.

---

## Author

**M. Anil**

B.Tech – Computer Science and Engineering

GitHub: [Anil123-eng](https://github.com/Anil123-eng)

Project Repository: [EnterpriseX ERP](https://github.com/Anil123-eng/EnterpriseX)

---

*EnterpriseX is a portfolio project developed to demonstrate full-stack engineering, backend development, database management, and enterprise application architecture.*
