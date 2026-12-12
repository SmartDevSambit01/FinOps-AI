# FinSaathi (FinOps AI)

A full-stack financial reconciliation and operations platform built with React, TypeScript, Express, Prisma, and the Model Context Protocol (MCP).

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Chart.js, Lucide React
- **Backend:** Node.js (`>=20.11`), Express, TypeScript, Zod
- **Database:** Prisma ORM (SQLite for local development)
- **MCP Integration:** `@modelcontextprotocol/sdk` (`/mcp` endpoint)

## Project Structure

```text
FinSaathi/
├── src/                    # React frontend (components, pages, engine, store, api, utils)
├── backend/                # Express API, Prisma schema/migrations, MCP server, tests
│   ├── prisma/             # Prisma schema, migrations, and seed script
│   ├── src/                # Backend source code
│   └── tests/              # Backend & MCP test suites
├── public/                 # Static assets
├── DEPLOY.md               # Deployment guide (Vercel + Render)
├── BACKEND_ARCHITECTURE.md # Backend architecture documentation
└── render.yaml             # Render deployment blueprint
```

## Getting Started

### Prerequisites

- Node.js `>=20.11`
- npm

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Configure `backend/.env` as needed (defaults work out of the box for local SQLite, with `FINOPS_MCP_INTERNAL_TOKEN` required if using `/mcp`):

```env
DATABASE_URL="file:./dev.db"
PORT=4000
CORS_ORIGIN="http://127.0.0.1:5173,http://localhost:5173"
HOST=127.0.0.1
FINOPS_MCP_INTERNAL_TOKEN=
```

Initialize the database and start the backend dev server:

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
npm run dev
```

The API server runs on `http://127.0.0.1:4000`.

### 2. Frontend Setup

From the repository root:

```bash
npm install
cp .env.example .env
npm run dev
```

The Vite dev server runs on `http://localhost:5173` and proxies `/api` requests to port `4000`.

## Available Scripts

### Frontend (Root)

- `npm run dev` — Start the Vite development server
- `npm run build` — Typecheck (`tsc -b`) and build for production
- `npm run preview` — Preview the production build locally
- `npm run typecheck` — Run TypeScript typechecking

### Backend (`backend/`)

- `npm run dev` — Start the backend with `tsx watch`
- `npm run build` — Compile TypeScript to `dist/`
- `npm run start` — Run the compiled production server
- `npm run typecheck` — Run TypeScript typechecking
- `npm run prisma:generate` — Generate Prisma Client
- `npm run prisma:migrate` — Apply database migrations
- `npm run prisma:seed` — Seed the database
- `npm test` — Run backend and MCP tests (`tests/backend.test.ts`, `tests/mcp.test.ts`)

## Deployment

See [DEPLOY.md](./DEPLOY.md) and [render.yaml](./render.yaml) for production deployment instructions.
