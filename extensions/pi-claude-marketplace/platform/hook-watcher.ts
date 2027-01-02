import { lstatSync, watch } from "node:fs";
import { basename, isAbsolute, join, normalize, parse, sep } from "node:path";

/** Describes the change to one watched file. */
export type HookFileChange = "add" | "change" | "unlink";

/** Watches one session's files until the session closes. */
export interface HookWatcher {
  /** Resolves after the watcher subscribes and records the initial state. */
  readonly replace: (paths: readonly string[]) => Promise<void>;
  readonly close: () => void;
}

/** Subscribes to one folder and returns a function that releases the subscription. */
export type Observe = (
  folder: string,
  notify: (name: string | null) => void,
  failed: () => void,
) => () => void;

interface Target {
  readonly folder: string;
  readonly identity: string;
  readonly name: string;
  readonly revision?: string;
}

const SETTLE_MS = 30;
const RECHECK_MS = 1000;
const STAT_OPTIONS = { bigint: true, throwIfNoEntry: false } as const;

const OBSERVE: Observe = (folder, notify, failed) => {
  const handle = watch(folder, { persistent: false }, (_event, name) => {
    notify(name);
  });
  handle.on("error", failed);
  return () => {
    handle.close();
  };
};

/** Checks the spelling of an absolute local target before any file access. */
export function localFile(path: string): boolean {
  return (
    isAbsolute(path) &&
    !/^[\\/]{2}/.test(path) &&
    !path.includes("\0") &&
    !path.endsWith(sep) &&
    normalize(path) === path
  );
}

// Stop at the first missing directory or link. Only a change to that name
// can make the rest of the path accessible.
function inspect(path: string): Target {
  let folder = parse(path).root;
  let identity = folder;
  const parts = path.slice(folder.length).split(sep);
  for (const name of parts.slice(0, -1)) {
    const next = join(folder, name);
    const entry = lstatSync(next, STAT_OPTIONS);
    if (!entry?.isDirectory()) {
      return { folder, identity, name };
    }

    folder = next;
    identity = [entry.dev, entry.ino].join(":");
  }

  const target = { folder, identity, name: basename(path) };
  const file = lstatSync(path, STAT_OPTIONS);
  if (!file?.isFile()) {
    return target;
  }

  const revision = [file.dev, file.ino, file.size, file.mtimeNs, file.ctimeNs].join(":");
  return { ...target, revision };
}

function transition(previous: Target, current: Target): HookFileChange {
  if (previous.revision === undefined) {
    return "add";
  }

  return current.revision === undefined ? "unlink" : "change";
}

function subscribe(
  path: string,
  observe: Observe,
  onChange: (event: HookFileChange) => void,
): () => void {
  let previous: Target | undefined;
  let stop: (() => void) | undefined;
  let timer: NodeJS.Timeout | undefined;
  let settling = false;
  let generation = 0;

  function schedule(delay: number): void {
    clearTimeout(timer);
    settling = delay === SETTLE_MS;
    timer = setTimeout(reconcile, delay).unref();
  }

  function detach(): void {
    generation += 1;
    clearTimeout(timer);
    stop?.();
    stop = undefined;
  }

  function attach(target: Target): void {
    detach();
    const owner = generation;
    stop = observe(
      target.folder,
      (name) => {
        // The first notification sets the deadline so a busy writer cannot postpone it.
        if (
          owner === generation &&
          !settling &&
          (name === null || name === target.name || name === basename(target.folder))
        ) {
          schedule(SETTLE_MS);
        }
      },
      () => {
        if (owner === generation) {
          detach();
          schedule(RECHECK_MS);
        }
      },
    );
  }

  function reconcile(): void {
    const before = previous;
    let current: Target;
    let next = RECHECK_MS;
    try {
      current = inspect(path);
      if (!stop || current.identity !== previous?.identity) {
        previous ??= current;
        attach(current);
        // A writer can race the subscription. Take the baseline after it opens.
        const baseline = inspect(path);
        if (baseline.identity !== current.identity) {
          attach(baseline);
          next = SETTLE_MS;
        }

        current = baseline;
      }
    } catch {
      // The parent can disappear while we subscribe. Keep the last known state.
      schedule(RECHECK_MS);
      return;
    }

    // Moving an ancestor can leave the parent watch on a silent inode.
    // Recheck the path even when the parent sends no notification.
    schedule(next);
    previous = current;
    if (before && before.revision !== current.revision) {
      onChange(transition(before, current));
    }
  }

  reconcile();
  return detach;
}

/** Creates a watcher for exact local file paths. */
export function createHookWatcher(
  onChange: (path: string, event: HookFileChange) => void,
  observe?: Observe,
): HookWatcher {
  const stops = new Map<string, () => void>();
  let closed = false;

  function replace(paths: readonly string[]): Promise<void> {
    const targets = new Set(paths.filter(localFile));
    for (const [path, stop] of stops) {
      if (!targets.has(path)) {
        stop();
        stops.delete(path);
      }
    }

    for (const path of targets) {
      if (!closed && !stops.has(path)) {
        stops.set(
          path,
          subscribe(path, observe ?? OBSERVE, (event) => {
            onChange(path, event);
          }),
        );
      }
    }

    return Promise.resolve();
  }

  return {
    replace,
    close: () => {
      closed = true;
      for (const stop of stops.values()) {
        stop();
      }

      stops.clear();
    },
  };
}
