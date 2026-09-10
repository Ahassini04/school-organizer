"use client";

import { useEffect, useState } from "react";
import { setSignedIn } from "@/lib/data";
import { cloudConfigured, supabase } from "@/lib/data/supabase-client";
import { uploadLocalIfCloudEmpty } from "@/lib/data/cloud-migrate";
import { clearLocalData } from "@/lib/data/bootstrap";
import { forgetUser } from "@/lib/data/supabase-adapter";

type Phase = "checking" | "signed-out" | "sent" | "preparing" | "ready";

/**
 * Whether this browser has already resolved the "is the cloud empty?"
 * question. Kept per-browser rather than per-account: a different account
 * signing in here should not have this browser's leftovers uploaded into it.
 */
const FIRST_RUN_KEY = "deep-field:cloud-first-run";

function firstRunDone(): boolean {
  try {
    return localStorage.getItem(FIRST_RUN_KEY) === "1";
  } catch {
    // Private mode: treat as not done. The check is idempotent, so the cost of
    // being wrong here is one extra round-trip, not a wrong answer.
    return false;
  }
}

function markFirstRunDone(): void {
  try {
    localStorage.setItem(FIRST_RUN_KEY, "1");
  } catch {
    /* nothing to do */
  }
}

function clearFirstRun(): void {
  try {
    localStorage.removeItem(FIRST_RUN_KEY);
  } catch {
    /* nothing to do */
  }
}

/** Which account last used this browser, so a change of account is detectable. */
const LAST_USER_KEY = "deep-field:last-user";

function lastUser(): string | null {
  try {
    return localStorage.getItem(LAST_USER_KEY);
  } catch {
    return null;
  }
}

function rememberUser(uid: string): void {
  try {
    localStorage.setItem(LAST_USER_KEY, uid);
  } catch {
    /* nothing to do */
  }
}

/**
 * Sign-in, only when there is a project to sign in to.
 *
 * With no Supabase env vars this component is a pass-through and the app has
 * no accounts at all — which is the whole point of the local adapter: it works
 * before any of this is set up.
 *
 * It wraps `Providers` rather than sitting inside it, because the adapter has
 * to be chosen before the bootstrap runs. Bootstrapping against IndexedDB and
 * then switching to the cloud would seed the wrong store.
 */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>(cloudConfigured ? "checking" : "ready");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cloudConfigured) return;

    // Two things here exist to keep a refresh instant.
    //
    // `handled` deduplicates: `getSession()` resolving and the
    // `INITIAL_SESSION` event that `onAuthStateChange` fires the moment you
    // subscribe both describe the same session, so without this every load
    // did the work twice.
    //
    // `firstRunDone()` is the bigger one. The first-run upload has to ask the
    // server whether the cloud is empty, which is a network round-trip with
    // the whole app blocked behind it — and the answer can only change once,
    // on the very first sign-in in a given browser. Asking again on every
    // page load bought nothing and cost a visible pause every time.
    let handled: string | null | undefined;

    async function adopt(session: { user?: { id?: string } } | null) {
      const uid = session?.user?.id ?? null;
      if (handled !== undefined && handled === uid) return;
      handled = uid;

      if (!uid) {
        setSignedIn(false);
        forgetUser();
        setPhase("signed-out");
        return;
      }

      // A different account on this browser. Cloud collections refetch per
      // user, so they were never the risk — but `files` is local-only, and
      // one person's uploaded course materials would otherwise still be
      // sitting there for the next person who signs in.
      if (lastUser() && lastUser() !== uid) {
        setPhase("preparing");
        try {
          await clearLocalData();
        } catch (e) {
          console.error("clearing the previous account's local data failed", e);
        }
        clearFirstRun();
      }
      rememberUser(uid);

      setSignedIn(true);

      if (firstRunDone()) {
        setPhase("ready");
        return;
      }

      setPhase("preparing");
      try {
        await uploadLocalIfCloudEmpty();
        markFirstRunDone();
      } catch (e) {
        // A failed first upload must not lock anyone out of their own app;
        // surface it and carry on, the local copy is still intact. Not marked
        // done, so it is retried on the next load rather than skipped forever.
        console.error("first-run upload failed", e);
        setError(e instanceof Error ? e.message : String(e));
      }
      setPhase("ready");
    }

    supabase()
      .auth.getSession()
      .then(({ data }) => adopt(data.session))
      .catch((e) => {
        setError(e instanceof Error ? e.message : String(e));
        setPhase("signed-out");
      });

    const { data: sub } = supabase().auth.onAuthStateChange((_event, session) => {
      void adopt(session);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (phase === "ready") return <>{children}</>;

  return (
    <div className="grid min-h-screen place-items-center px-5">
      <div className="panel w-full max-w-[420px] p-6">
        <h1 className="text-h3 font-semibold tracking-tight">Uni Planner</h1>

        {phase === "checking" && (
          <p className="label mt-3 animate-pulse">Checking your session…</p>
        )}

        {phase === "preparing" && (
          <p className="label mt-3 animate-pulse">Opening the field…</p>
        )}

        {phase === "sent" && (
          <p className="text-ink-dim text-body mt-3">
            Check <span className="num">{email}</span> for a sign-in link. It opens
            straight back into the app — you can close this tab.
          </p>
        )}

        {phase === "signed-out" && (
          <>
            <p className="text-muted text-body mt-2">
              Sign in to sync this term across your devices. No password — you get a link
              by email.
            </p>
            <form
              className="mt-4 flex flex-col gap-2.5"
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                const { error: err } = await supabase().auth.signInWithOtp({
                  email: email.trim(),
                  options: { emailRedirectTo: window.location.origin },
                });
                if (err) setError(err.message);
                else setPhase("sent");
              }}
            >
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="border-line bg-sunken text-body text-ink placeholder:text-faint rounded-sm border px-2.5 py-2 focus:border-[var(--info)] focus:outline-none"
              />
              <button
                type="submit"
                className="text-body text-ink rounded-sm border border-[var(--info)] bg-[rgba(61,138,219,0.16)] px-3 py-2 transition-colors hover:bg-[rgba(61,138,219,0.26)]"
              >
                Email me a link
              </button>
            </form>
          </>
        )}

        {error && <p className="text-danger text-meta mt-3">{error}</p>}
      </div>
    </div>
  );
}
