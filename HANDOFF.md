# FENAVEGA Convite — Handoff

Fullstack web app that recreates the FENAVEGA invitation/registration dashboard for the launch ceremony on 18 June 2026 at OAB-RO, Porto Velho. Built from the `website-building/webapp` template with persistent server-side storage in SQLite, replacing the original `window.storage` API.

## Project path

`/home/user/workspace/fenavega`

## Commands

| Action | Command |
| --- | --- |
| Install | `npm install` |
| Dev (port 5000, Express + Vite) | `npm run dev` |
| Type check | `npm run check` |
| Build | `npm run build` |
| Start production server | `NODE_ENV=production node dist/index.cjs` |

The production server serves the API on `/api/*` and the built SPA from `dist/public/`. The deploy pipeline (`deploy_website` + start_server on port 5000) is what the main agent should use.

## Key files

| File | Purpose |
| --- | --- |
| `shared/schema.ts` | Drizzle SQLite table `inscricoes` + Zod insert schema (`InsertInscricao`) |
| `server/storage.ts` | `DatabaseStorage` with idempotent `CREATE TABLE IF NOT EXISTS` bootstrap, `listInscricoes`, `createInscricao` |
| `server/routes.ts` | `GET /api/inscricoes`, `POST /api/inscricoes` (Zod-validated) |
| `client/src/pages/home.tsx` | Single page with hero, three launch cards, callout, tabs (Confirmar presença / Painel de inscrições), contact, footer; React state + `@tanstack/react-query` + `apiRequest` |
| `client/src/App.tsx` | Wouter hash router with `/` → `Home` |
| `client/src/index.css` | Original FENAVEGA navy/gold institutional styles preserved verbatim + mobile breakpoints, focus rings, error/success styling, shadcn token scaffold for `Toaster`/`Tooltip` |
| `client/index.html` | Title, meta description, Open Graph tags, Inter font preload, SVG favicon |
| `client/public/favicon.svg` | Custom navy + gold geometric mark |

## Storage / database design

SQLite via `better-sqlite3` + Drizzle ORM. Single file `data.db` is created on first server boot (table bootstrap runs unconditionally with `CREATE TABLE IF NOT EXISTS`, so no `db:push` is needed in production).

Table `inscricoes`:

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INTEGER PK autoincrement | server-assigned |
| `nome` | TEXT NOT NULL | min 2 chars |
| `email` | TEXT NOT NULL | validated as email |
| `telefone` | TEXT NOT NULL | min 8 chars |
| `empresa` | TEXT NULL | optional |
| `cargo` | TEXT NULL | optional |
| `cidade` | TEXT NOT NULL | "Cidade / UF" |
| `categoria` | TEXT NOT NULL | one of the 8 categorias |
| `data_inscricao` (`dataInscricao`) | TEXT NOT NULL | server-set ISO timestamp |

API contract:

- `GET /api/inscricoes` → `Inscricao[]`, newest first (ordered by `id DESC`)
- `POST /api/inscricoes` → `Inscricao` (201). Body validated with Zod; `id` and `dataInscricao` are server-generated. Returns `400 { error, details }` on validation failure.

## What was preserved from the original

- Navy `#0B2545` / gold `#C5A572` institutional palette, all original CSS variables
- Hero with FENAVEGA marca, kicker, serif title, evento box with date/location, both ornament rules
- Opening paragraph (`fen-abertura`)
- Three numbered launch cards with full text (Projeto Nacional, INB, Frente Parlamentar)
- Navy callout with "Sua presença em Porto Velho é parte deste marco histórico"
- Tabs: Confirmar presença / Painel de inscrições
- All eight categoria options, all field labels in caps
- Stats grid (INSCRITOS, EMPRESAS, CIDADES, MAIOR GRUPO)
- Search input, Atualizar, Exportar CSV (same column order/headers, BOM-prefixed UTF-8, `;` separator, same filename `fenavega_inscricoes_18jun2026.csv`)
- Three contact cards (TELEFONE, E-MAIL, SITE) with same values
- Footer realização + apoio

## What was improved

- **Persistent server-side storage** — registrations survive page reloads and cross-device. No `window.storage`, no `localStorage`, no cookies, no `indexedDB`.
- **Dynamic share link** — `window.location.origin + pathname + search` (hash stripped) populated on mount. Copy button uses `navigator.clipboard` with `execCommand` fallback and shows "Copiado!" confirmation.
- **Mobile responsiveness** — added `@media (max-width: 640px)` breakpoint: stacked form rows, single-column contact grid, two-column stats, smaller hero/title, full-width evento box, vertical tabs.
- **Accessibility** — `<label htmlFor>` associations on every input, `aria-selected` on tabs, `role="tab"` / `role="tabpanel"`, `aria-live="polite"` on feedback, keyboard focus rings (gold outline) on tabs/buttons/inputs, semantic `<main>` / `<section>` / `<article>` / `<aside>` / `<footer>`, `aria-hidden` on decorative icons, descriptive `<title>` and meta description, `lang="pt-BR"`.
- **SEO / meta** — descriptive title and meta description, Open Graph tags for social sharing, SVG favicon.
- **data-testid** attributes on every interactive and dynamic element (tabs, all inputs, submit, search, export, refresh, copy, list rows, stats, share URL, feedback, contact links).
- **CSV export safety** — quotes are doubled (RFC 4180), BOM ensures Excel reads UTF-8 correctly.
- **Form UX** — submit button shows "ENVIANDO..." while pending and is disabled; success feedback auto-dismisses after 12s; error feedback distinct styling.

## QA performed

- Type check: clean (`npm run check`)
- Production build: clean (`npm run build`) — 288kb JS / 71kb CSS (gzipped 94kb / 12kb)
- API: `POST /api/inscricoes` + `GET /api/inscricoes` round-trip verified via curl
- Dev server: form submission inserts row, dashboard stats update (1 → 2 INSCRITOS, EMPRESAS, CIDADES), search filters list, dynamic share URL shows current origin
- Playwright screenshots saved at `/home/user/workspace/fenavega_desktop.png` and `/home/user/workspace/fenavega_mobile.png` — visual identity matches original

## Limitations / notes

- No authentication. Dashboard is publicly visible exactly as the original. Anyone with the link can see the inscritos list and export the CSV — match the original behavior, per the task brief. If R Holanda wants gating later, add a simple shared-key check on the dashboard tab.
- SQLite file lives next to the server process. On the platform's deployed sandbox the data persists for the lifetime of the deployed instance; if redeployed, the volume may reset. For permanent durability, swap `server/storage.ts` to a hosted Postgres (Supabase template included in the webapp skill).
- The data model intentionally has no `unique` constraint on email — the original allowed multiple confirmations from the same address. Add `.unique()` in `shared/schema.ts` if needed.
- Hero `<h2 class="sr-only">` is kept as a screen-reader summary (matches original); the visible H1 is "Brasil em Movimento, a Nação que Navega para o Futuro".
