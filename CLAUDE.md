@AGENTS.md

# Deep Field — project conventions

## Non-negotiables

- **Course accents are a validated set of three.** `--c1 #3d8adb`, `--c2 #c94f5e`,
  `--c3 #b08a1e`, checked for CVD separation against `#071426`. Do not add a
  fourth hue without re-running the check; fold extra courses into the existing
  slots or re-validate the whole palette.
- **Semantic colour is separate from course colour.** `--ok/--warn/--danger`
  signal urgency. Never reuse a course accent to mean "late".
- **Glass is highlight + shadow + illumination over a blurred backdrop.** Those
  are Apple's three layers and all three are reproducible. Refraction is not —
  no `backdrop-filter` function displaces a pixel, and the SVG
  `feDisplacementMap` workaround only works as a backdrop-filter in Chrome.
- **Never hand-write `-webkit-backdrop-filter`.** Lightning CSS (Tailwind v4's
  processor) collapses a standard/prefixed pair and, for these targets, kept
  only the `-webkit-` one — so `backdrop-filter` was silently absent from the
  compiled CSS and no glass surface in the app actually blurred for several
  rounds of "make it glassier". Write the standard property alone and let the
  toolchain prefix it. Verify by grepping the built CSS, not by eye: an
  unblurred low-alpha fill looks plausible until you compare it to the real
  thing.
- **Never set `position` in a class in globals.css.** This file is unlayered,
  and unlayered CSS beats Tailwind's layered utilities — a `position: relative`
  on `.glass-menu` silently overrode `fixed` and threw dialogs, the palette and
  the focus pill out of position. If a surface needs a decorative layer, use an
  extra `background` layer rather than an absolutely-positioned pseudo-element.
- **Barrier under the glass.** Every surface that carries text is a solid
  low-opacity fill (`--barrier`) with the veil and blur on top. Blur is
  not separation on its own: over a bright patch of star field, pure
  translucency drops below 4.5:1 and you cannot predict when. `.card` had no
  barrier of its own for a while — it was pure veil, so it could only ever
  *lighten* what was behind it, and over the lit corner of a panel that put
  `--faint` at 3.96:1. A surface with a barrier pulls toward its own tint
  instead: lighter over dark sky, darker over a bright patch.
- **To make the glass more transparent, thin the veil, not the barrier.**
  The barrier is close in colour to the sky behind it, so it barely moves the
  composite — 0.30 to 0.14 shifts the surface by two units. The veil is what
  makes a panel look like a slab. Thinning it makes the panel *both* more
  transparent and higher contrast, because the surface gets darker under light
  text; the two goals pull the same way. Re-run the numbers before shipping a
  change to any fill: the floor is `--faint` over the brightest patch a
  blurred star cluster produces, not over a typical one.
- **Blur is what buys legibility, not opacity.** At 20px the star field behind
  a panel collapses into a smooth wash with no high-frequency detail left to
  fight the type, so a 0.09 fill reads fine. An earlier pass needed a
  near-opaque fill only because its blur was 7px and the stars survived it.
  There is a ceiling too: past ~24px the backdrop is so flat that transparent
  and opaque look identical, and the material stops reading as glass at all.
- **Clear over the sky, frosted over content.** `.glass` is nearly unfilled,
  because behind it is only our own dark low-contrast sky, so legibility is
  predictable. `.glass-menu` is near-opaque, because translucency over unknown
  content gives a contrast ratio you cannot predict — Apple hit this and
  answered it by adding frost between betas. Never let `backdrop-filter` do
  load-bearing work either way: it does not paint under a software renderer.
- **Elevation, not glow.** Panels are raised off the sky with a lit top edge,
  a hairline border and a dark downward shadow. That is depth. What stays
  banned is *bloom*: coloured light leaking outward from an element,
  text-shadow, and neon. A shadow that is dark and falls down is fine; a halo
  that is bright and spreads out is not.
- **No diffraction spikes in the star field.** The four-point cross is a
  telescope artefact, not something the eye sees looking up, and it reads as a
  strange cross rather than as a star. Stars are round points with a soft
  halo on the brighter layers.
- **All academic dates are `America/Toronto`.** Use the helpers in
  `src/lib/calendar/time.ts`; never construct a bare `new Date(...)` for a
  whole-day value — `fromISODate` anchors at midday so DST can't shift the day.

- **Type comes off one ladder.** `--t-micro/meta/body/base/lead/h3/h2/h1` in
  globals.css, exposed to Tailwind as `text-micro` … `text-h1`. Do not invent a
  size at the call site; the file used to carry nine values between 9 and 13px.
  Weight likewise: `--w-body` sits at 450 rather than 400 because light text on
  a dark ground reads thinner than the same weight on white, and headings stop
  at 560 because heavy strokes bloom on dark screens.

## Architecture

- `src/lib/types.ts` is the single source of truth for the domain model.
- **Semester is the top-level scope.** `useSemester()` resolves the active term
  (explicit choice → `isActive` row → newest → the seed constant) and filters
  every collection it returns; meetings, resources and assessments scope by
  which courses survived. Views must take `semesterId` from `s.semester.id`
  when writing, never from the seed constant — that is what keeps a new term
  empty instead of quietly sharing Fall 2026's data.
- `src/lib/data/` — the `DataAdapter` interface plus implementations. Views must
  go through `src/hooks/use-data.ts`, never touch an adapter directly.
- `src/lib/calendar/occurrences.ts` — recurrence expansion. Any change here needs
  a test; the reading-week and DST cases already exist.
- `src/lib/grades/projection.ts` — weighted standing and the UofT 4.0 scale.
- The calendar and the board are two renderings of **one** `tasks` table.
  Don't fork them. (A timeline view was a third; it was removed.)
- **The calendar is anchored on a date, not an offset from today.**
  `calendarRange(view, anchor)` and `shiftAnchor(view, anchor, by)` in
  `src/lib/calendar/range.ts`, so the header can name the month it is showing.
  A month step normalises to the 1st before adding, which is what stops
  31 January from landing in March.

## Constraints

- Static export (`output: "export"`). No server components that fetch, no route
  handlers, no middleware. Dynamic detail views use search params.
- Run `npm run typecheck && npm run lint && npm run test` before committing.
