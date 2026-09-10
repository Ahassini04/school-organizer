# Setup

Two external services: Cloudflare Pages for hosting, Supabase for
cross-device sync. Both are implemented — what follows is what only you can do,
in the dashboards.

---

## 1. Cloudflare Pages — ready now, ~3 minutes

The app is a static export: `npm run build` writes a plain `out/` directory
of HTML, CSS and JS. Cloudflare serves it directly with no Next.js adapter in
the loop, which is why none of the OpenNext/vinext churn can break it.

1. **dash.cloudflare.com** → **Compute (Workers & Pages)** → **Create** →
   **Pages** → **Connect to Git**.
2. Authorise the Cloudflare GitHub app. The repo is private, so grant it
   access to `school-organizer` specifically (or all repos, your call).
3. Pick `school-organizer`, production branch `main`.
4. Build settings:

   | Field | Value |
   | --- | --- |
   | Framework preset | **None** |
   | Build command | `npm run build` |
   | Build output directory | `out` |
   | Root directory | *(leave empty)* |

5. **Add one environment variable** under *Environment variables →
   Production*: `NODE_VERSION` = `22.23.2`. Cloudflare's default Node is
   older than Next 16 supports, and without this the first build fails with a
   confusing engine error. (`22.23.2` is what `.nvmrc` pins.)
6. **Save and Deploy.**

After that, every push to `main` deploys automatically and every branch gets
its own preview URL. You'll get a `*.pages.dev` address.

**Check after the first deploy:** open a deep link directly, e.g.
`your-app.pages.dev/courses/`, and hard-refresh. That is the one classic
static-export failure mode; `trailingSlash: true` plus per-route HTML is what
handles it, and it's worth confirming once.

### Put it on your phone

Open the `pages.dev` URL in Safari → Share → **Add to Home Screen**. The
manifest and icons are already in `public/`, so it installs as a standalone
app with the right icon and no browser chrome.

---

## 2. Supabase — built, needs a project

Sync is implemented. Until you give it a project the app has **no accounts at
all** and everything stays in IndexedDB — which is the point of the local
adapter, and why none of this is required to start using the app.

### What you do

1. **supabase.com** → **New project**. Region: pick the one closest to
   Toronto (`East US (North Virginia)`). Save the database password
   somewhere; you won't need it for this, but you can't see it again.
2. **SQL Editor** → **New query** → paste the whole of
   [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)
   → **Run**. It creates one `records` table with row-level security. It's
   idempotent, so running it twice is harmless.
3. **Project Settings → API** (or *API Keys*): copy the **Project URL** and
   the **anon / public** key. The anon key is public by design — it ships in
   the JavaScript bundle. RLS is what actually protects your rows, which is
   why step 2 is not optional.
4. **Authentication → URL Configuration**: set *Site URL* to your
   `pages.dev` address, and add **both** of these under *Redirect URLs*:
   - `http://localhost:3000/**`
   - `https://your-app.pages.dev/**`

   Miss this and the magic link lands on an error page instead of the app.
5. Add the two values in **two** places:
   - Locally, in `.env.local` (copy `.env.example`)
   - In Cloudflare, under *Settings → Environment variables → Production*

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```

   These are inlined **at build time**, so after adding them in Cloudflare you
   must trigger a new deploy — an existing deploy will not pick them up.
6. Reload. You'll get a sign-in screen; enter your email, click the link that
   arrives, and you're in.

### What happens to the data you already have

On your **first** sign-in, if the cloud is empty and this browser has data,
the app uploads that browser's contents wholesale and then works from the
cloud. It only ever does this when the cloud is genuinely empty, so signing
in on a second device pulls down rather than overwriting.

**So: sign in first on the device that has your real data.** If you sign in
on a fresh phone first, that empty-ish browser becomes the seed. If that
happens, it's recoverable — Export from the good browser, sign in, Import.

### What does not sync

Uploaded course files. `StoredFile` holds a real `Blob`, which cannot be a
JSON row; they stay in IndexedDB on whichever device you uploaded them from.
Everything else — courses, meetings, tasks, assessments, grades, labels,
term dates, focus sessions — syncs.

*Settings → Sync* always states which of the two is actually happening.

---

## 3. Things only you can do

- **Put your real courses in.** `CSC488` / `ECE344` / `MAT389` and everything
  hanging off them are sample data. *Settings → Your data → **Start fresh***
  clears the sample courses, meetings, materials, assessments and tasks in one
  go, keeping the term dates, the closures and the labels. Then add your own
  under *Settings → Courses & schedule*. (*Reset to sample data* is the other
  direction — it puts the demo content back.)
- **Check the term dates.** They are seeded from UofT's published sessional
  calendar, but **UTM and UTSC observe a different fall reading week** and
  add/drop deadlines vary by faculty. Worth eyeballing Sep 8, Oct 26–30 and
  Dec 22 against your own faculty's calendar once, in
  *Settings → Term dates & closures*.
- **Export a backup** after you've entered real data, and again now and then.
  One browser profile is one bad cache-clear away from nothing.

---

## Local development

```bash
npm run dev          # http://localhost:3000
npm run typecheck && npm run lint && npm run test   # before committing
npm run test:e2e     # Playwright, against a fresh static export
```

`test:e2e` builds `out/` with the cloud switched off and serves it itself, so
it tests the artifact that ships and is unaffected by whatever is in your
`.env.local`. First run needs the browser once: `npx playwright install chromium`.
