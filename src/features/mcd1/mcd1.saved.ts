import { useSyncExternalStore } from "react";
import { createMcd1Store, type Mcd1Snapshot } from "./mcd1.store";

// Made on first use in the browser; the server has no saved builds.
let store: ReturnType<typeof createMcd1Store> | undefined;
export const getMcd1Store = () =>
  (store ??= createMcd1Store(() => window.localStorage));
const subscribe = (listener: () => void) => {
  const remove = getMcd1Store().subscribe(listener);
  window.addEventListener("storage", listener);
  return () => {
    remove();
    window.removeEventListener("storage", listener);
  };
};
/** Null while the server renders. */
export const useMcd1Saved = () =>
  useSyncExternalStore<Mcd1Snapshot | null>(
    subscribe,
    () => getMcd1Store().read(),
    () => null,
  );
