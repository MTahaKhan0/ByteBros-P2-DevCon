# 🏥 ByteBros-P2-DevCon: Hospital OR Scheduler

> **Intelligent Operating Room Scheduling Platform** with ML-powered duration prediction, constraint-based optimization, and real-time collaboration — built for multi-tenant hospital environments.

[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com/)
[![Next.js](https://img.shields.io/badge/Next.js-14-000000?logo=next.js&logoColor=white)](https://nextjs.org/)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)](https://python.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://postgresql.org/)

---

## 📋 10 Core Requirements Checklist

| # | Requirement | Status | Module |
|---|-------------|--------|--------|
| 1 | **Multi-Tenant Architecture** — Tenant isolation via middleware; Hospital A cannot see Hospital B data | ✅ Scaffolded | `apps/api/src/modules/multi-tenancy/` |
| 2 | **Constraint-Based Scheduling Engine** — Hard constraints (no double-booking, OR hours, equipment) + Soft constraints (surgeon preference, utilization, wait time) | ✅ Scaffolded | `apps/api/src/modules/scheduler/engine/` |
| 3 | **ML-Powered Duration Prediction** — XGBoost/Scikit-learn model predicting surgery duration with confidence intervals | ✅ Scaffolded | `apps/ml-engine/` |
| 4 | **Interactive Gantt Timeline** — FullCalendar-based drag-and-drop OR schedule visualization | ✅ Scaffolded | `apps/web/src/components/gantt/` |
| 5 | **Surgery Management CRUD** — Create, list, update status, cancel surgeries with priority handling | ✅ Scaffolded | `apps/api/src/modules/surgery-management/` |
| 6 | **Equipment Tracking** — Track availability, sterilization status, and maintenance schedules | ✅ Scaffolded | `apps/api/src/modules/equipment/` |
| 7 | **Real-Time Notifications** — WebSocket gateway + Redis Pub/Sub for live schedule updates and conflict alerts | ✅ Scaffolded | `apps/api/src/modules/notifications/` |
| 8 | **WebAuthn (FIDO2) Authentication** — Passwordless login with hardware security keys + JWT sessions | ✅ Scaffolded | `apps/api/src/modules/auth/webauthn/` |
| 9 | **Offline Support (PWA)** — Service worker for cache-first static assets, IndexedDB for offline schedule viewing | ✅ Scaffolded | `apps/web/src/service-worker/`, `apps/web/src/lib/offline/` |
| 10 | **Shared Type System** — Enums, interfaces, and constraint types shared between frontend and backend | ✅ Scaffolded | `packages/common/` |

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                      Frontend (Next.js)                │
│   Gantt Timeline │ Dashboard │ Surgery Mgmt │ PWA/SW   │
└──────────┬───────────────────────────────┬──────────────┘
           │ REST + WebSocket              │
┌──────────▼───────────────────────────────▼──────────────┐
│                   API Gateway (NestJS)                  │
│  ┌─────────┐ ┌──────────┐ ┌─────────┐ ┌─────────────┐ │
│  │ Multi-  │ │ Surgery  │ │Scheduler│ │Notifications│ │
│  │ Tenant  │ │ Mgmt     │ │ Engine  │ │  (WS+Redis) │ │
│  └─────────┘ └──────────┘ └────┬────┘ └─────────────┘ │
│  ┌─────────┐ ┌──────────┐     │                        │
│  │ Auth/   │ │Equipment │     │ CSP: Hard + Soft       │
│  │ WebAuthn│ │ Tracking │     │ Constraints            │
│  └─────────┘ └──────────┘     │                        │
└───────────┬───────────────────┼────────────────────────┘
            │                   │
    ┌───────▼───────┐   ┌──────▼────────┐
    │  PostgreSQL   │   │  ML Engine    │
    │  (Prisma ORM) │   │  (FastAPI)    │
    └───────────────┘   │  XGBoost/SKL  │
    ┌───────────────┐   └───────────────┘
    │    Redis      │
    │  (Pub/Sub)    │
    └───────────────┘
```

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** ≥ 20.x
- **Python** ≥ 3.12
- **Docker** & **Docker Compose**
- **npm** ≥ 10.x

### 1. Clone & Install

```bash
git clone https://github.com/your-org/ByteBros-P2-DevCon.git
cd ByteBros-P2-DevCon

# Copy environment variables
cp .env.example .env

# Install Node.js dependencies (monorepo)
npm install
```

### 2. Start Infrastructure (Docker)

```bash
# Start PostgreSQL + Redis
docker compose up -d postgres redis

# Wait for healthy status
docker compose ps
```

### 3. Setup Database

```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# Seed sample data
npm run db:seed
```

### 4. Start Development Servers

```bash
# Start all services (API + Web)
npm run dev

# Or start individually:
# API:  http://localhost:4000  (Swagger: http://localhost:4000/api/docs)
# Web:  http://localhost:3000
```

### 5. Start ML Engine

```bash
cd apps/ml-engine
python -m venv .venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
pip install -r requirements.txt

# Start FastAPI server
uvicorn app.main:app --reload --port 8000
# ML API: http://localhost:8000/docs
```

### 6. Full Docker Stack (Production-like)

```bash
docker compose up -d --build
```

---

## 📂 Project Structure

```
ByteBros-P2-DevCon/
├── apps/
│   ├── api/                          # NestJS Backend API
│   │   ├── prisma/
│   │   │   ├── schema.prisma         # Database schema (PostgreSQL)
│   │   │   └── seed.ts               # Sample data seeder
│   │   └── src/
│   │       ├── main.ts               # App entry point
│   │       ├── app.module.ts          # Root module
│   │       ├── prisma/               # Prisma service (global)
│   │       └── modules/
│   │           ├── auth/             # JWT + WebAuthn authentication
│   │           │   ├── strategies/   # Passport JWT strategy
│   │           │   └── webauthn/     # FIDO2 handlers
│   │           ├── multi-tenancy/    # Tenant middleware & service
│   │           ├── surgery-management/ # Surgery CRUD
│   │           ├── scheduler/        # Scheduling engine
│   │           │   └── engine/       # CSP constraint engine
│   │           │       ├── constraint-engine.ts
│   │           │       ├── hard-constraints.ts
│   │           │       └── soft-constraints.ts
│   │           ├── equipment/        # Equipment tracking
│   │           └── notifications/    # WebSocket + Redis notifications
│   │
│   ├── web/                          # Next.js 14 Frontend
│   │   └── src/
│   │       ├── app/                  # App Router pages
│   │       │   ├── dashboard/
│   │       │   └── scheduler/
│   │       ├── components/
│   │       │   └── gantt/            # FullCalendar Gantt timeline
│   │       ├── lib/
│   │       │   ├── api-client.ts     # Axios API client
│   │       │   └── offline/          # IndexedDB schemas
│   │       └── service-worker/       # PWA service worker
│   │
│   └── ml-engine/                    # Python ML Service (FastAPI)
│       ├── app/
│       │   ├── api/                  # API routes
│       │   ├── inference/            # Model inference
│       │   ├── features/            # Feature engineering
│       │   └── training/            # Training scripts
│       ├── models/                  # Serialized models (.joblib)
│       ├── data/                    # Training data
│       └── requirements.txt
│
├── packages/
│   └── common/                      # Shared types & interfaces
│       └── src/
│           ├── enums.ts             # Priority, Status, Role enums
│           ├── types.ts             # Tenant, Surgery, Staff, etc.
│           ├── constraints.ts       # HardConstraint & SoftConstraint interfaces
│           └── index.ts             # Public API
│
├── docker/
│   ├── api.Dockerfile
│   ├── ml-engine.Dockerfile
│   ├── db.Dockerfile
│   └── init-db/
│       └── 01-extensions.sql
│
├── docker-compose.yml               # Full stack orchestration
├── turbo.json                       # Turborepo pipeline config
├── package.json                     # Root workspace config
├── tsconfig.json                    # Base TypeScript config
├── .env.example                     # Environment template
└── .gitignore
```

---

## 🔧 Key Technologies

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Monorepo** | Turborepo | Build orchestration & caching |
| **Backend** | NestJS + TypeScript | Modular API with dependency injection |
| **Database** | PostgreSQL + Prisma | Relational data with type-safe ORM |
| **Cache/PubSub** | Redis | Real-time notifications & caching |
| **Frontend** | Next.js 14 (App Router) | SSR/SSG React with Tailwind CSS |
| **Calendar** | FullCalendar | Resource Gantt timeline with drag-drop |
| **ML** | FastAPI + XGBoost/Scikit-learn | Duration prediction & risk models |
| **Auth** | Passport JWT + WebAuthn | Token-based + passwordless auth |
| **Offline** | Service Worker + IndexedDB | PWA with cache-first strategy |
| **Containers** | Docker Compose | Multi-service orchestration |

---

## 🧠 Constraint Satisfaction Engine

The scheduler uses a **CSP (Constraint Satisfaction Problem)** approach:

### Hard Constraints (must satisfy)
- **No Double Booking** — Room cannot have overlapping surgeries
- **Surgeon Availability** — Surgeon must not be in another surgery
- **Operating Hours** — Slot must fall within configured OR hours
- **Equipment Availability** — All required equipment must be sterile & available
- **Room Capability** — Room must support the surgery type

### Soft Constraints (optimize)
| Constraint | Weight | Description |
|-----------|--------|-------------|
| Minimise Wait Time | 5 | Prefer earlier available slots |
| Maximise Utilisation | 3 | Fill gaps in the daily schedule |
| Surgeon Room Preference | 2 | Match surgeon's preferred OR |
| Complex Procedure Timing | 2 | Schedule long surgeries in AM |
| Specialty Clustering | 1 | Group same-type surgeries |

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/auth/login` | User login (JWT) |
| `POST` | `/api/v1/auth/webauthn/*` | WebAuthn registration/login |
| `GET` | `/api/v1/surgeries` | List surgeries (filtered) |
| `POST` | `/api/v1/surgeries` | Create surgery request |
| `POST` | `/api/v1/scheduler/schedule/:id` | Schedule a surgery |
| `POST` | `/api/v1/scheduler/auto-schedule` | Auto-schedule all pending |
| `GET` | `/api/v1/scheduler/daily/:date` | Get daily schedule |
| `GET` | `/api/v1/equipment` | List equipment |
| `GET` | `/api/v1/notifications` | Get notifications |
| `POST` | `/api/v1/predict/duration` | ML duration prediction |
| `POST` | `/api/v1/predict/failure-risk` | ML risk prediction |

---

## 📝 License

MIT — ByteBros Team
