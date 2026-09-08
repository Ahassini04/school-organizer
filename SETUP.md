# Setup

Two external services were in the plan. **One is ready today, the other is
not yet built** — read the Supabase section before you create a project.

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

## 2. Supabase — not wired up yet

**Do not create a project expecting sync to work.** `@supabase/supabase-js`
is installed and `src/lib/data/adapter.ts` defines the interface a cloud
adapter would satisfy, but the adapter itself does not exist. Setting
`NEXT_PUBLIC_SUPABASE_*` today does nothing at all.

Right now all data lives in **IndexedDB in one browser**. Your laptop and
your phone each have their own separate copy. Use *Settings → Your data →
Export* to move between them, and keep a backup regardless.

Making sync real needs, roughly in order:

- `supabase/migrations/0001_init.sql` — the eleven tables, each with a
  `user_id` column and a row-level-security policy of `user_id = auth.uid()`.
- `src/lib/data/supabase-adapter.ts` — the same seven methods as
  `localAdapter`, so no view has to learn which one is in use.
- Magic-link auth plus a sign-in gate, since RLS needs a real `auth.uid()`.
- A one-time "push this browser's data up" migration, or the first sign-in
  silently starts from an empty cloud.
- Turning `getAdapter()` back into a real choice, and `isCloudBacked` back
  into a real check.

It is a genuine chunk of work and it cannot be tested without a project. Say
the word and I'll build it; then the steps below become live.

<details>
<summary>What you'll do once it exists</summary>

1. **supabase.com** → New project. Pick the region closest to Toronto
   (`us-east-1`). Save the database password somewhere.
2. **Settings → API**: copy the *Project URL* and the *anon public* key. The
   anon key is public by design — it is safe in the client, because RLS is
   what actually protects the rows.
3. **SQL Editor**: paste and run `supabase/migrations/0001_init.sql`.
4. **Authentication → URL Configuration**: add both
   `http://localhost:3000` and your `pages.dev` URL as redirect URLs, or the
   magic link will bounce.
5. Put the two values in `.env.local` locally, and in Cloudflare under
   *Environment variables → Production*:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
6. Redeploy, sign in on both devices, confirm a task made on one shows up on
   the other.

</details>

---

## 3. Things only you can do

- **Real course codes.** `CSC488` / `ECE344` / `MAT389` are placeholders.
  Replace them in *Settings → Courses & schedule* (meeting times and rooms
  too) — nothing is hard-coded, it is all editable in the app.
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
npm run test:e2e     # Playwright; reuses a dev server if one is running
```

First run of the e2e suite needs the browser once: `npx playwright install chromium`.
