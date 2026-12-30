import { lstat } from "node:fs/promises";

import { snapshotKeyOf } from "../../domain/clone-key.ts";
import { assertPathInside } from "../../shared/path-safety.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";

/** Only a present, unredirected directory under the recorded owner can be reused. */
export async function hasRecordedSnapshot(
  locations: ScopedLocations,
  record: Parameters<typeof snapshotKeyOf>[0],
): Promise<boolean> {
  if (snapshotKeyOf(record, locations.pluginClonesDir) === undefined) {
    return false;
  }

  try {
    await assertPathInside(locations.scopeRoot, record.resolvedSource, "installed plugin copy");
    return (await lstat(record.resolvedSource)).isDirectory();
  } catch {
    return false;
  }
}
