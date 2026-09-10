"use client";

import { useEffect, useState } from "react";
import { Panel } from "@/components/ui/bits";
import { Button } from "@/components/ui/form";
import { isCloudBacked } from "@/lib/data";
import { cloudConfigured, supabase } from "@/lib/data/supabase-client";

/**
 * Says plainly where this browser's data actually lives.
 *
 * Sync is the kind of feature that is dangerous when it is ambiguous: a
 * screen that implies your work is safely in the cloud when it is sitting in
 * one browser profile is worse than one that says nothing. So this reports
 * the real adapter state rather than whether the feature was configured.
 */
export function SyncPanel() {
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!cloudConfigured) return;
    let alive = true;
    supabase()
      .auth.getSession()
      .then(({ data }) => {
        if (alive) setEmail(data.session?.user?.email ?? null);
      })
      .catch(() => {
        /* leaving it null reads as "not signed in", which is the safe default */
      });
    return () => {
      alive = false;
    };
  }, []);

  if (!cloudConfigured) {
    return (
      <Panel className="flex flex-col gap-2 p-4">
        <p className="text-ink-dim text-meta">
          <strong className="text-ink">This device only.</strong> Everything is stored
          in this browser. Another browser, another laptop, or your phone each keep a
          separate copy — moving data between them means Export and Import below.
        </p>
        <p className="text-faint text-meta">
          Cross-device sync needs a Supabase project; see SETUP.md.
        </p>
      </Panel>
    );
  }

  return (
    <Panel className="flex flex-wrap items-center gap-3 p-4">
      <div className="min-w-0 flex-1">
        <p className="text-ink-dim text-meta">
          {isCloudBacked() ? (
            <>
              <strong className="text-ok">Syncing.</strong> Signed in as{" "}
              <span className="num">{email ?? "…"}</span>. Changes reach your other
              devices as they are saved.
            </>
          ) : (
            <>
              <strong className="text-warn">Not signed in.</strong> Working against
              this browser only until you sign in.
            </>
          )}
        </p>
        <p className="text-faint text-micro mt-1">
          Uploaded course files always stay on the device that holds them.
        </p>
      </div>
      {isCloudBacked() && (
        <Button
          onClick={async () => {
            await supabase().auth.signOut();
            window.location.reload();
          }}
        >
          Sign out
        </Button>
      )}
    </Panel>
  );
}
