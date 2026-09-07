"use client";

import { useSyncExternalStore } from "react";

/** Nothing to subscribe to — these values are fixed once the client runs. */
const never = () => () => {};

/**
 * True only after hydration. `useSyncExternalStore` rather than a
 * `useState` + `useEffect` pair, which React 19 flags as a cascading render.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}

export function useIsMac(): boolean {
  return useSyncExternalStore(
    never,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );
}
