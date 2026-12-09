# DataShadow

DataShadow is a personal loan pre-check that does the sensitive work in your browser. You enter your identity details, income, a bank statement, the loan you want and optional health answers for loan cover. The browser classifies every field, decides where each computation runs, and sends the server only bands, a region code, a random token and a 3-character hash prefix. The server answers with pricing rules, and the browser turns them into an exact, personalised offer. A Traditional mode sends everything raw so you can compare the two side by side.

**Live demo:** https://data-shadow-web-iota.vercel.app

The API runs on a free server that sleeps when idle, so the first request can take up to a minute.

All data in this project, including the three demo personas, is fake.

## The problem

Challenge SNH-WD-03, "DataShadow Web: Zero-Trust Personal Data Architecture", asks for a web app that identifies sensitive fields, decides what can run locally and what needs the server, transforms data before it leaves the browser, keeps working with poor connectivity, and still produces the full result.

Most apps send the whole profile to the server because their architecture is built around central processing. In India, the Digital Personal Data Protection Act now lists data minimisation and purpose limitation among its core principles, so collecting less is no longer just good practice.

## How it works

```mermaid
flowchart LR
  subgraph Browser
    F[Form and statement CSV] --> C[Classifier and X-ray]
    C --> P[Policy engine]
    P -->|LOCAL| W[Web worker: statement analysis, EMI, tenure table]
    P -->|transform| T[Bands, region, token, hash prefix, redaction]
    T --> S[PII scan in api.ts]
    S -->|offline| Q[(Outbox in IndexedDB)]
    V[(Encrypted vault, AES-GCM)]
    F --- V
    R[Exact offer rebuilt locally]
  end
  subgraph Server
    G[PII guard and strict zod schemas] --> Q2[Quote rules, blocklist bucket, applications]
    Q2 --> DB[(PostgreSQL)]
  end
  S -->|derived shapes only| G
  Q -->|when back online| G
  Q2 -->|rule for your bands| R
```

One Balanced pre-check, step by step:

1. Priya fills the form. The X-ray panel classifies each field live (PAN, Aadhaar with a Verhoeff check, phone, email, health terms in free text).
2. Her bank statement is parsed in a web worker. Verified income, existing EMIs and bounces stay in the browser.
3. The browser sends `{ ageBand, incomeBand, emiRatioBand, regionCode, employmentType, purpose, repaymentFlag, riskTier }` to `/api/ds/quote`. The server applies public and server-only adjustments and returns the rule for those bands.
4. The browser applies the rule to her exact income and EMIs and shows ₹5,00,000 at 11.65%, EMI ₹16,524. That is the same result Traditional mode gets from the raw profile.
5. Her PAN is checked against a blocklist by sending only the first 3 hex characters of its SHA-256. The server returns a padded, shuffled bucket and the match happens in the browser.
6. If she sends the pre-check to the lender, the lender sees bands, a random PAN token and the offer summary. The Payloads tab shows "Raw sensitive values sent: 0".

## Privacy techniques

| Technique | Where it is used | What the server sees |
| --- | --- | --- |
| Bands | Age, income, EMI-to-income ratio, loan amount (coarser bands in Strict) | A band id such as `INC_75K_1L` |
| Region and zone | PIN code | A state code in Balanced, a postal zone in Strict |
| Tokenisation | PAN, for the lender record | A random token that can't be reversed |
| Hash-prefix lookup | PAN blocklist check | 3 hex characters shared by many PANs |
| Local reconstruction | Offer, EMI, fee, cover premium, tenure table | Only the rule request; the exact numbers are computed in the browser |
| Redaction | Free-text notes (Balanced; Strict doesn't send them) | Text with phone numbers, emails, ids and health terms replaced by tags |
| Randomized response | Tobacco use and existing loans, for lender insights | A noisy bit; only the population rate can be estimated |
| Encrypted vault | Drafts, results and references in the browser | Nothing; data rests in IndexedDB under a non-extractable AES-GCM key |
| Server PII guard | Every `/api/ds/*` request | Requests with raw PII are rejected with 422; only JSON paths and detector types are logged |

## Features

- Three modes: Traditional (labelled baseline), Balanced (default) and Strict.
- Live X-ray panel with category, level, reason and transform status for every field.
- Payloads tab with every request, a raw-value counter and a "Test server guard" button.
- Decisions tab with the placement and a plain-English reason for every computation.
- Works offline: cached rate card, indicative offer, outbox of transformed requests, and an in-place update when the live quote arrives. It is installable as a PWA.
- Server View: what the server stored, what it never received, and a side-by-side Traditional comparison.
- Privacy Report built in the browser, with export to PDF and JSON.
- Lender dashboard with review actions and insights from bands and randomized answers.
- Classifier Playground that runs entirely offline.

## Tech stack

- **Client:** React, Vite, React Router, Tailwind CSS, Zustand, React Hook Form with zod, Comlink web workers, Dexie (IndexedDB), PapaParse, Recharts, jsPDF, vite-plugin-pwa
- **Server:** Node, Express, Prisma with PostgreSQL, zod, JWT and bcrypt for lender login, helmet, CORS, rate limiting
- **Shared:** `@datashadow/shared`, a TypeScript package for fields, detectors, classifier, bands, finance, transforms, schemas and the policy engine
- **Crypto:** the Web Crypto API only
- **Tests:** Vitest, supertest, Testing Library, fake-indexeddb

## Run locally

Prerequisites: Node.js 22 or newer, npm 10 or newer, and PostgreSQL 16 (local, Docker or Neon).

```sh
npm install
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Edit `server/.env` and set `DATABASE_URL`, `JWT_SECRET`, `LENDER_EMAIL` and `LENDER_PASSWORD`. To use the bundled Postgres, run `docker compose up -d` and keep the default `DATABASE_URL`. To use Neon, paste its connection string instead.

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

The API runs on http://localhost:4000 and the app on http://localhost:5173. Use the Demo menu in the top bar to fill the form as one of the personas. The seed is safe to run more than once.

| Script | What it does |
| --- | --- |
| `npm run dev` | Shared package in watch mode, API with reload, and the Vite dev server |
| `npm run build` | Builds shared, server and client |
| `npm test` | Runs every package's tests |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript checks |
| `npm run db:migrate` / `npm run db:seed` | Applies migrations and loads demo data |

## Tests

- **Invariant tests** build the payload for every persona in Balanced and Strict and check that no raw value of a MEDIUM or HIGH field appears anywhere in it, and that each payload passes its strict schema.
- **Parity tests** run each persona through the Traditional path and the banded quote plus local reconstruction, and check that the offer is identical. A separate test checks that Strict bands get the more conservative rule.
- **Guard tests** send raw PANs (also in nested paths), Aadhaar numbers, emails (also as keys) and extra keys to the `/api/ds/*` endpoints and expect a 422 or 400, with only paths and detector types in the stored receipt.
- **Policy tests** cover the placement decision table for each computation and mode: online, offline, and on a low-end device.
- **Vault and outbox tests** check encryption at rest with a non-extractable key, and that the outbox refuses anything that doesn't match its strict schema.

Database integration tests run only when `TEST_DATABASE_URL` is set.

## Demo script (3 minutes)

1. Switch to **Traditional**, pick Priya from the Demo menu and run the pre-check. Open Payloads: the counter shows 15 raw sensitive values.
2. Switch to **Balanced** and run it again. Same offer, "Same result as Traditional", counter at 0, and about 277 B sent instead of 5.9 KB.
3. Open the **Decisions** tab and read why the statement analysis ran locally and the PAN went through a private lookup.
4. Open **Server View**, run the Traditional comparison, and compare the two records: bands and a token against raw fields in red.
5. In the Demo menu set Network to **Offline**, load Arjun and run the pre-check. You get an indicative offer from the cached rate card and 2 requests queued.
6. Set Network back to **Auto**. The queue flushes and the result updates in place to the live rate with its adjustments.
7. Open the **Privacy Report** and export the PDF.

## Deployment

The client goes to Vercel, the server to Render and the database to Neon.

1. **Neon:** create a database and copy its connection string.
2. **Render:** create a Blueprint from `render.yaml`. Set `DATABASE_URL`, `JWT_SECRET`, `LENDER_EMAIL`, `LENDER_PASSWORD` and `CORS_ORIGIN` (the Vercel URL). The build runs `prisma migrate deploy`.
3. **Seed once:** from your machine, run `npm run db:seed` with `DATABASE_URL` pointing at the Neon database.
4. **Vercel:** import the repo with `client` as the root directory, and set `VITE_API_URL` to the Render URL. `client/vercel.json` installs from the repo root, builds the shared package first, and rewrites every route to `index.html`.

A free Render instance sleeps when idle, so the first request after a while can take up to about a minute.

## Limitations

- All data is fake. This is a demonstration, not a lending product.
- In a pre-check the blocklist result comes from the browser. A real lender would verify identity again at KYC, with consent.
- The PIN to state table is approximate, based on postal circles from the first two digits.
- Randomized-response estimates need large samples; with a handful of applicants the range is wide.
- The browser can be tampered with. The server guard is a defence in depth, not a reason to trust the client.

## Author

Rohit Parmar
