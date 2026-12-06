import lockfile from "proper-lockfile";

import type { ScopedLocations } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";

export type ReleaseStateLock = () => Promise<void>;

export function holdStateLock(locations: ScopedLocations): Promise<ReleaseStateLock> {
  return lockfile.lock(locations.extensionRoot, {
    lockfilePath: locations.stateLockFile,
    realpath: false,
  });
}

export async function whileStateLockHeld<T>(
  locations: ScopedLocations,
  action: () => Promise<T>,
): Promise<T> {
  const release = await holdStateLock(locations);
  try {
    return await action();
  } finally {
    await release();
  }
}

export function stateLockHeldCause(locations: ScopedLocations): string {
  return `Another pi-claude-marketplace operation is in progress for ${locations.scope} scope (${locations.stateLockFile}). Retry after it completes.`;
}
