"use client";

import { useEffect, useState } from "react";
import { setSignedIn } from "@/lib/data";
import { cloudConfigured, supabase } from "@/lib/data/supabase-client";
import { uploadLocalIfCloudEmpty } from "@/lib/data/cloud-migrate";
import { forgetUser } from "@/lib/data/supabase-adapter";

type Phase = "checking" | "signed-out" | "sent" | "preparing" | "ready";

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

    async function adopt(session: unknown) {
      if (!session) {
        setSignedIn(false);
        forgetUser();
        setPhase("signed-out");
        return;
      }
      setSignedIn(true);
      setPhase("preparing");
      try {
        await uploadLocalIfCloudEmpty();
      } catch (e) {
        // A failed first upload must not lock anyone out of their own app;
        // surface it and carry on, the local copy is still intact.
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
              Sign in to sync this term across your devices. No password — you get a
              link by email.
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
