@AGENTS.md

# Deep Field — project conventions

## Non-negotiables

- **Course accents are a validated set of three.** `--c1 #3d8adb`, `--c2 #c94f5e`,
  `--c3 #b08a1e`, checked for CVD separation against `#071426`. Do not add a
  fourth hue without re-running the check; fold extra courses into the existing
  slots or re-validate the whole palette.
- **Semantic colour is separate from course colour.** `--ok/--warn/--danger`
  signal urgency. Never reuse a course accent to mean "late".
- **Deep Field has no glow.** Emphasis comes from weight, spacing and hairlines.
  No box-shadow bloom, no text-shadow, no neon.
- **All academic dates are `America/Toronto`.** Use the helpers in
  `src/lib/calendar/time.ts`; never construct a bare `new Date(...)` for a
  whole-day value — `fromISODate` anchors at midday so DST can't shift the day.

## Architecture

- `src/lib/types.ts` is the single source of truth for the domain model.
- `src/lib/data/` — the `DataAdapter` interface plus implementations. Views must
  go through `src/hooks/use-data.ts`, never touch an adapter directly.
- `src/lib/calendar/occurrences.ts` — recurrence expansion. Any change here needs
  a test; the reading-week and DST cases already exist.
- `src/lib/grades/projection.ts` — weighted standing and the UofT 4.0 scale.
- The calendar, board and timeline are three renderings of **one** `tasks` table.
  `startAt` + `dueAt` is what makes a timeline bar spannable. Don't fork them.

## Constraints

- Static export (`output: "export"`). No server components that fetch, no route
  handlers, no middleware. Dynamic detail views use search params.
- Run `npm run typecheck && npm run lint && npm run test` before committing.
