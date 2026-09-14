@AGENTS.md

# Deep Field — project conventions

## Non-negotiables

- **Course accents are a measured set of six.** `--c1`..`--c6` in globals.css.
  The last three were chosen by search, not by eye: maximise the _minimum_
  pairwise CIE ΔE across normal, protanopic and deuteranopic vision
  (Viénot–Brettel–Mollon), holding the first three fixed. Nothing in the
  palette is closer than **ΔE 22** for any of those. Re-run
  `scratchpad/palette.mjs` before adding a seventh — hand-picking fails here in
  ways that are invisible to normal vision: violet was the obvious sixth until
  measurement showed it sits **ΔE 7** from `--c1`, because to a red-blind eye
  violet _is_ blue. Two things it does not fix, both pre-existing: tritanopia
  (ember/citrus were already ΔE 1.6 apart there) and accent-as-text contrast on
  a bright panel (2.3–3.1:1; the newer three are ~4.1:1). Both are tolerable
  only because the course code is drawn beside the colour everywhere it is
  used — colour is never the sole cue. Do not make it one.
- **Semantic colour is separate from course colour.** `--ok/--warn/--danger`
  signal urgency. Never reuse a course accent to mean "late".
- **A surface is a flat fill, a hairline border, and the blur behind it.**
  That is the whole recipe and there is nothing else in it — no sheen band, no
  inset ring, no lit bevel. Those were all tried: stacked up they read as
  glossy moulded plastic, and thinning the _fill_ never fixed it, because the
  weight was coming from the highlights, not the tint. Removing them also
  _raised_ measured contrast on every surface (panel 6.25 → 7.66:1, card
  5.95 → 7.35:1), since what came off was light being added to the surface.
  If a surface starts needing a gradient to look like a surface, the fill or
  the border is wrong.
- **The row lists are the reference.** An even `--panel` fill per row, 1px
  gaps between rows, a hairline border round the group. Everything else —
  `.panel`, `.card`, `.glass` — is tuned to sit in that family; if a surface
  starts looking heavier than one of those lists, it has drifted. Note the
  gaps: a list is filled rows separated by slots of the page showing through,
  which is _not_ the same as one filled pane with rules drawn on it. That
  substitution was tried and it changed the look enough to be wrong.
- **Only the bar casts a shadow.** It genuinely floats over a scrolling page.
  Panels and cards sit _in_ the page, so they get none.
- **Refraction is not worth it here, and this is measured.** `feDisplacementMap`
  does run inside a `backdrop-filter` in Chrome. It changes nothing: A/B'd on
  the panel it moved the mean pixel by **0.08/255 at scale 18 and 0.28/255 at
  scale 90** (stronger than the reference article's 77). Displacement can only
  reveal structure that is already there, and behind our panels is a _blurred,
  near-black, low-contrast_ sky — the demos that sell this effect bend
  colourful photographs. Don't re-add it without changing what is behind the
  glass first.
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
  _lighten_ what was behind it, and over the lit corner of a panel that put
  `--faint` at 3.96:1. A surface with a barrier pulls toward its own tint
  instead: lighter over dark sky, darker over a bright patch.
- **To make the glass more transparent, thin the veil, not the barrier.**
  The barrier is close in colour to the sky behind it, so it barely moves the
  composite — 0.30 to 0.14 shifts the surface by two units. The veil is what
  makes a panel look like a slab. Thinning it makes the panel _both_ more
  transparent and higher contrast, because the surface gets darker under light
  text; the two goals pull the same way. Re-run the numbers before shipping a
  change to any fill: the floor is `--faint` over the brightest patch a
  blurred star cluster produces, not over a typical one.
- **Blur is what buys legibility, and there is a window.** Measured against the
  real star field (`scratchpad/blurprobe`, sampling peak luminance over
  glyph-sized windows): with _no fill at all_ `--faint` sits at 1.88:1 unblurred,
  2.41:1 at 4px, 3.54:1 at 8px and first clears 4.5:1 at **12px**. Those are
  worst-case-on-worst-case (brightest star window assumed to sit on the
  brightest gradient), so they read pessimistic; measured on the real page,
  panels at 5px blur with a thin fill sit at 5.7:1. Panels run 5px. When the
  fill has to get lighter and the blur lower at the same time, the lever that
  serves both is the _text ramp_ — lighter type on a dark surface gains
  contrast, so it pays for transparency elsewhere.
  There is a ceiling too: past ~20px the backdrop is so flat that transparent
  and opaque look identical, and the material stops reading as glass at all.
- **Verify surfaces by sampling rendered pixels, not by modelling them.**
  `scratchpad/surface.mjs` blanks every glyph, screenshots, masks out children
  that paint their own background (accent chips read as the surface otherwise
  — the first run reported a "panel" of rgb(58,132,211), which was a course
  pill) and reports the worst contrast each ramp token gets on each glass
  class. The hand-built composite model was off by ~1.0 in both directions.
  The probe reads the ramp off the live custom properties; it used to hardcode
  them, which meant that after a token change it silently kept scoring the old
  colours and reported "no change" from an edit that had in fact worked.
  This is stable enough to spend the margin on, because the star field is
  `mulberry32` off a fixed seed — the peak it finds is the real worst case for
  that sky, not one sample of a random one.
- **Clear over the sky, frosted over content.** `.glass` is nearly unfilled,
  because behind it is only our own dark low-contrast sky, so legibility is
  predictable. `.glass-menu` is near-opaque, because translucency over unknown
  content gives a contrast ratio you cannot predict — Apple hit this and
  answered it by adding frost between betas. Never let `backdrop-filter` do
  load-bearing work either way: it does not paint under a software renderer.
- **Elevation, not glow.** Panels are raised off the sky with a lit top edge,
  a hairline border and a dark downward shadow. That is depth. What stays
  banned is _bloom_: coloured light leaking outward from an element,
  text-shadow, and neon. A shadow that is dark and falls down is fine; a halo
  that is bright and spreads out is not.
- **No diffraction spikes in the star field.** The four-point cross is a
  telescope artefact, not something the eye sees looking up, and it reads as a
  strange cross rather than as a star. Stars are round points with a soft
  halo on the brighter layers.
- **All academic dates are `America/Toronto`.** Use the helpers in
  `src/lib/calendar/time.ts`; never construct a bare `new Date(...)` for a
  whole-day value — `fromISODate` anchors at midday so DST can't shift the day.

- **Radius comes off one ladder too.** `--r-xs/-sm/-card/-panel` (6/10/18/26px),
  exposed as `rounded-xs`/`rounded-sm`/`rounded-card`/`rounded-panel`. This was
  invented per call site and the app carried 2, 3, 4, 6, 7, 8, 10 and 12px as
  separate values; a 3px chip inside a 26px lens is what makes a glass surface
  read as a rectangle with rounded corners rather than a moulded object.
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
- **Cloud storage is one JSONB table, deliberately.** `records(user_id, store,
id, data)` maps 1:1 onto `DataAdapter`. The plan wanted a table per entity
  with typed columns, and that would be right if anything queried this
  server-side — nothing does; the app is a static export and every read is
  "give me the whole collection". Eleven relational mappers would have been
  eleven things to get wrong with no way to test them until a project exists.
  Swapping to relational later is a migration, not a rewrite, because the app
  never sees the storage shape.
- **There is no materials feature.** The weekly slides/readings matrix, the
  `resources` and `courseWeeks` stores, `Resource`, `CourseWeek` and
  `ResourceKind` are all gone. A course is meetings, assessments and tasks.
  Nothing in the model holds a binary either, which is what lets every
  collection sync and a JSON export be genuinely complete — if files are ever
  wanted they belong in Supabase Storage, not a JSONB column and not
  IndexedDB.
- **The cloud adapter is written against a gateway, not against supabase-js.**
  `makeCloudAdapter` takes a `RecordsGateway`, so the routing, the replace
  semantics of `restore`, and the write batching are unit-tested with a fake.
  `supabase-adapter.ts` is the boring implementation; keep logic out of it.
- **`AuthGate` wraps `Providers`, not the other way round.** The adapter has to
  be chosen before `bootstrap()` runs, or a signed-in user gets seeded into
  IndexedDB and then switched to an empty cloud.
- **First sign-in uploads only into an empty cloud.** That is what makes it
  one-way and one-time by construction rather than by a flag — signing in on a
  second device pulls down instead of clobbering.
- `src/lib/calendar/occurrences.ts` — recurrence expansion. Any change here needs
  a test; the reading-week and DST cases already exist.
- `src/lib/grades/projection.ts` — weighted standing and the UofT 4.0 scale.
- **Repeats are rows, not a rule.** A weekly quiz becomes ten `assessments`
  sharing a `seriesId`; a weekly reading becomes ten `tasks`. Meetings go the
  other way — `expandMeetings` generates them at render time — and that is
  right there, because a meeting carries no state: it is the same fact every
  week. A task is not. Each week's copy has its own status, board position and
  completion, and each quiz has its own mark; a virtual occurrence has nowhere
  to put any of that, and the board, the grade projection and the calendar
  would all have to learn about series to work around it. Two rules inside
  `planRepeat`: a date that lands in reading week or on a closure is _dropped,
  not moved_, so the cadence keeps its phase instead of walking forward a week;
  and the first date is kept even when it is closed, because the user typed it.
  `MAX_OCCURRENCES` is 60 — a term holds ~14, so anything near it is a
  mistyped year, and the cost of that mistake is rows deleted by hand.
- **A repeating assessment's weight is per occurrence.** Ten quizzes at 2% is
  20% of the course, so the dialog multiplies before reporting the running
  total; without that it would say "weights total 100%" while writing 1000%.
  The mark goes on the first occurrence only — copying it forward would invent
  grades for quizzes not yet written. Repeat controls are offered on creation
  only: on an edit, "repeat this" could plausibly mean copy-forward or
  reschedule-the-series, and a control that might mean either will eventually
  do the wrong one silently.
- **Assessments list in due order everywhere** — course page, grades page,
  calendar. The grades page shipped sorting by insertion order, which put a
  term of quizzes in whatever sequence they were typed.
- The calendar and the board are two renderings of **one** `tasks` table.
  Don't fork them. (A timeline view was a third; it was removed.)
- **A task with a start date is a window, and both views say so.** `startAt`
  and `dueAt` more than a day apart is time set aside, not a second date to
  file away: `src/lib/calendar/spans.ts` turns the pair into a bar the
  calendar draws across those days and a phrase the board prints ("day 3 of
  7"). A windowed task leaves the day list on the calendar — drawing the bar
  *and* the due pill says the same thing twice on the deadline. Two things
  about the bars. They are laid out one week row at a time, because a month
  row wraps and a three-week window is therefore three bars that each have to
  know whether they carry the start cap, the deadline, or neither. And they
  live in an overlay over the week rather than inside a day cell, which is
  what makes one bar a single element spanning real days — so every cell
  reserves the same lane height at the same offset (the four constants at the
  top of `calendar-grid.tsx`), and every bar is pinned to `grid-row: 1`, or
  auto-placement drops an overlapping pair into a second implicit row and the
  lanes stack on a row height nobody asked for.
- **The board moves a card with one animation, not two.** dnd-kit's default
  `dropAnimation` flies the overlay back to where the _original_ node still
  is — the old column — and only then does React put the card in its new one,
  so you see the move happen twice. `dropAnimation={null}` plus a shared
  `layoutId` on the card hands the whole movement to Motion, and the cards
  left behind close the gap on the same spring. Do not wrap those cards in
  `AnimatePresence` with an `exit`: the exiting node stays alive while the new
  one mounts, and two live nodes sharing a `layoutId` render as a ghost card.
- **Statuses are To do / In progress / Blocked / Done.** Backlog was removed.
  Dropping a status needs a migration in `bootstrap.ts`, not just a constant
  edit — a task left on a status with no column stops appearing at all — and
  that migration must run even when `hasUserTouched()`, because unlike a seed
  refresh it cannot lose anything.
- **Columns page.** Six cards, then a "N more" button. Done runs to dozens of
  rows by December and nothing below the fold there is worth scrolling past.
- **The calendar is anchored on a date, not an offset from today.**
  `calendarRange(view, anchor)` and `shiftAnchor(view, anchor, by)` in
  `src/lib/calendar/range.ts`, so the header can name the month it is showing.
  A month step normalises to the 1st before adding, which is what stops
  31 January from landing in March.

## Constraints

- Static export (`output: "export"`). No server components that fetch, no route
  handlers, no middleware. Dynamic detail views use search params.
- Run `npm run typecheck && npm run lint && npm run test` before committing.
