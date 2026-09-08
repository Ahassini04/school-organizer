# Deep Field

A personal semester organizer for **Fall 2026** at the University of Toronto —
calendar, kanban board, per-course pages and grade projection, all in one
place.

Named for its visual direction: navy ground, three magnitudes of star, a faint
galactic band. No glow, hairline borders, tight type — the sky recedes and lets
the work sit in front of it.

## Running it

```bash
nvm use          # Node 22.23.2, pinned in .nvmrc
npm install
npm run dev      # http://localhost:3000
```

| Script | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Static export into `out/` |
| `npm run test` | Vitest — date logic and grade maths |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run test:e2e` | Playwright — the board wiring, in a real browser |

**Deploying it, and putting it on your phone: see [SETUP.md](SETUP.md).**
That also explains what is and is not wired up for cross-device sync.

## The views

- **Overview** — where you are in the term, today's classes, what's next, what's at risk.
  The full month calendar lives here too — named month by month, with class
  occurrences expanded from recurring meetings and holidays and reading week
  shaded.
- **Board** — kanban across To do / In progress / Blocked / Done, drag to move, filter by course, six cards to a column with the rest a click away.
- **Courses** — per-course progress, weekly schedule, assessments, materials checklist.
- **Grades** — weighted standing per course, UofT 4.0-scale GPA, and "what do I need on the rest to finish at 85".

## How it is built

Next.js 16 (App Router, TypeScript) exported as a **static site**, Tailwind v4
with CSS custom-property tokens, TanStack Query for state, dnd-kit for the
board, date-fns anchored to `America/Toronto`.

### Why a static export

Cloudflare's Next.js tooling is mid-transition: `@cloudflare/next-on-pages` is
deprecated, `@opennextjs/cloudflare` is GA, and Cloudflare's current
recommendation (`vinext`) is still in beta. A static export sidesteps all of it
— it is just files on a CDN. Nothing here needs a server: the app talks to its
data layer from the browser.

One consequence: dynamic routes can't be prerendered for IDs that don't exist at
build time, so course detail is `/courses?c=<id>` rather than `/courses/<id>`.
Deep links still survive a hard refresh, because `trailingSlash: true` emits a
real `index.html` per route.

### Data

`src/lib/data/` defines a `DataAdapter` interface with two implementations:

- **`localAdapter`** (IndexedDB) — the default. Zero setup, works offline, data lives in this browser.
- **Supabase** — swap in by setting `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see `.env.example`). The anon key is public by design and guarded by row-level security.

Views never learn which adapter is in use, so switching is a one-line change in
`src/lib/data/index.ts`.

## ⚠️ Term dates

`src/lib/seed/uoft-fall-2026.ts` seeds UofT's Fall 2026 sessional dates,
confirmed against the SGS calendar and cross-checked against a second source
(`artsci.calendar.utoronto.ca` blocked automated access):

| Date | Event |
|---|---|
| Mon 7 Sep 2026 | Labour Day — closed |
| Tue 8 Sep 2026 | Classes begin |
| Mon 12 Oct 2026 | Thanksgiving — closed |
| **Mon 26 – Fri 30 Oct 2026** | **Fall Reading Week** |
| Tue 8 Dec 2026 | Last day of classes |
| Thu 10 – Tue 22 Dec 2026 | Final examinations |
| Thu 24 Dec – Tue 5 Jan | Closed |

**Check these against your own faculty.** UTM and UTSC observe a *different*
fall reading week, and add/drop deadlines vary. The file is plain commented
TypeScript.

The rule that classes stop generating during reading week, on holidays, and
after the last day of term is unit-tested in
`src/lib/calendar/occurrences.test.ts`, along with the November DST boundary.

## Colour

Course accents are `#3d8adb`, `#c94f5e`, `#b08a1e`. They were machine-checked
for colourblind separation against Deep Field's `#071426` ground — worst-case
ΔE 9.1 under deuteranopia, across all pairs. A fourth course needs the palette
re-validated rather than a new hue invented.

Semantic colour (ok / warn / danger) is deliberately separate from course hue,
so urgency never reads as a course.
