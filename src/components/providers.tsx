"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { bootstrap } from "@/lib/data/bootstrap";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 },
        },
      }),
  );
  const [ready, setReady] = useState(false);

  useEffect(() => {
    bootstrap()
      .catch((e) => console.error("bootstrap failed", e))
      .finally(() => setReady(true));
  }, []);

  return (
    <QueryClientProvider client={client}>
      {ready ? children : <BootSplash />}
    </QueryClientProvider>
  );
}

function BootSplash() {
  return (
    <div className="grid min-h-screen place-items-center">
      <p className="label animate-pulse">Opening the field…</p>
    </div>
  );
}
