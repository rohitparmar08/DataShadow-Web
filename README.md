# DataShadow

DataShadow is a personal loan pre-check that does the sensitive work in your browser.
The server only receives the smallest derived data it needs, yet you still get an exact, personalised offer.
A Traditional mode is included as a labelled baseline that sends everything raw, for comparison.

All data in this project, including the three demo personas, is fake.

## Prerequisites

- Node.js 22 or newer, npm 10 or newer
- PostgreSQL 16 (local, Docker, or a hosted database such as Neon)

## Setup

```sh
npm install
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Edit `server/.env` and set `DATABASE_URL`, `JWT_SECRET`, `LENDER_EMAIL` and `LENDER_PASSWORD`.
To use the bundled Postgres instead of your own, run `docker compose up -d` and keep the default `DATABASE_URL`.

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

The API runs on http://localhost:4000 and the app on http://localhost:5173.
Use the Demo menu in the top bar to fill the form as one of the personas.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Shared package in watch mode, API with reload, and the Vite dev server |
| `npm run build` | Builds shared, server and client |
| `npm test` | Runs every package's tests |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript checks |
| `npm run db:migrate` / `npm run db:seed` | Applies migrations and loads demo data (safe to run twice) |

Database integration tests run only when `TEST_DATABASE_URL` is set.

## Notes

- PIN code to state mapping uses an approximate postal-circle table based on the first two digits.
