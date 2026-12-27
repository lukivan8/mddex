import { z } from "zod";
import { randomId } from "../../lib/random-id";
import { emptyMcd1Build, mcd1BuildSchema, type Mcd1Build } from "./mcd1.build";

/** Kept apart from every MCD2 key, so neither game can touch the other's saves. */
export const MCD1_STORAGE_KEY = "mddex.mcd1.builds.v1";
const savedSchema = z.object({
  activeId: z.string(),
  builds: z.array(mcd1BuildSchema).min(1),
});
export type Mcd1Saved = z.infer<typeof savedSchema>;
export type Mcd1Snapshot = {
  saved: Mcd1Saved;
  error?: string;
  /** What is stored could not be read, so it must never be overwritten. */
  unreadable?: boolean;
};

type Store = Pick<Storage, "getItem" | "setItem">;

export function createMcd1Store(storage: () => Store) {
  const fallback: Mcd1Saved = (() => {
    const build = emptyMcd1Build(randomId());
    return { activeId: build.id, builds: [build] };
  })();
  const listeners = new Set<() => void>();
  let raw: string | null | undefined;
  let snapshot: Mcd1Snapshot = { saved: fallback };

  function read(): Mcd1Snapshot {
    let value: string | null;
    try {
      value = storage().getItem(MCD1_STORAGE_KEY);
    } catch {
      return snapshot;
    }
    if (value === raw) return snapshot;
    raw = value;
    if (value === null) return (snapshot = { saved: fallback });
    try {
      snapshot = { saved: savedSchema.parse(JSON.parse(value)) };
    } catch {
      snapshot = {
        saved: fallback,
        unreadable: true,
        error:
          "Saved builds are unreadable. They have been left untouched, so changes here will not be saved.",
      };
    }
    return snapshot;
  }

  function write(change: (saved: Mcd1Saved) => Mcd1Saved) {
    // Read first: another tab may have saved since this one last looked.
    const current = read();
    const saved = change(current.saved);
    if (current.unreadable) return publish({ ...current, saved });
    const text = JSON.stringify(saved);
    try {
      // Also after a failed save: there may be room again.
      storage().setItem(MCD1_STORAGE_KEY, text);
      raw = text;
    } catch {
      return publish({
        saved,
        error: "This browser did not save the build. Copy its link to keep it.",
      });
    }
    publish({ saved });
  }
  function publish(next: Mcd1Snapshot) {
    snapshot = next;
    listeners.forEach((listener) => listener());
  }

  return {
    read,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    update: (id: string, change: (build: Mcd1Build) => Mcd1Build) =>
      write((saved) => ({
        ...saved,
        builds: saved.builds.map((build) =>
          build.id === id
            ? { ...change(build), updatedAt: new Date().toISOString() }
            : build,
        ),
      })),
    select: (activeId: string) => write((saved) => ({ ...saved, activeId })),
    add(from?: Mcd1Build) {
      const build = {
        ...(from ?? emptyMcd1Build("")),
        id: randomId(),
        updatedAt: new Date().toISOString(),
      };
      write((saved) => ({
        activeId: build.id,
        builds: [...saved.builds, build],
      }));
      return build;
    },
    /** Deleting the last build leaves a new empty one. */
    remove: (id: string) =>
      write((saved) => {
        const rest = saved.builds.filter((build) => build.id !== id);
        const builds = rest.length ? rest : [emptyMcd1Build(randomId())];
        return {
          builds,
          activeId: saved.activeId === id ? builds[0]!.id : saved.activeId,
        };
      }),
  };
}
export const activeMcd1Build = ({ activeId, builds }: Mcd1Saved) =>
  builds.find((build) => build.id === activeId) ?? builds[0]!;
