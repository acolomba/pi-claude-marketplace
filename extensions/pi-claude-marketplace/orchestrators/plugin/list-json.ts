import { lstat, readdir } from "node:fs/promises";
import path from "node:path";

import { locationsFor } from "../../persistence/locations.ts";
import { displayText } from "../../shared/display-text.ts";
import { redactCredentials } from "../../shared/redact-credentials.ts";

import type { MarketplaceRows } from "../../shared/notify-context.ts";
import type { Scope } from "../../shared/types.ts";
import type { ListMsg } from "./list.messaging.ts";

async function dataBytes(directory: string): Promise<number> {
  let bytes = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      // eslint-disable-next-line no-await-in-loop -- keep one directory walk in flight
      bytes += await dataBytes(file);
    } else if (entry.isFile()) {
      // eslint-disable-next-line no-await-in-loop -- keep one stat in flight
      bytes += (await lstat(file)).size;
    }
  }

  return bytes;
}

function readableSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} bytes`;
  }

  const unit = Math.min(4, Math.floor(Math.log2(bytes) / 10));
  return `${Number((bytes / 1024 ** unit).toFixed(1))}${["bytes", "KB", "MB", "GB", "TB"][unit]}`;
}

async function measure(
  scope: Scope,
  cwd: string,
  marketplace: string,
  name: string,
  requested: boolean,
): Promise<object> {
  if (!requested) {
    return {};
  }

  try {
    const directory = await locationsFor(scope, cwd).pluginDataDir(marketplace, name);
    const bytes = await dataBytes(directory);
    return bytes === 0 ? {} : { dataDirSize: { bytes, human: readableSize(bytes) } };
  } catch {
    // Missing or unreadable folders have no measurement.
    return {};
  }
}

/** Projects list rows without the notification labels, markers or tally. */
export async function pluginInventory(
  marketplaces: readonly MarketplaceRows<Exclude<ListMsg, { status: "failed" }>>[],
  options: {
    readonly cwd: string;
    readonly available?: boolean;
    readonly dataSize?: true | string;
  },
): Promise<object> {
  const failed = marketplaces.find((mp) => mp.status === "failed");
  if (failed) {
    return {
      command: "list",
      outcome: "failed",
      message: `Could not read marketplace "${redactCredentials(failed.name)}".`,
    };
  }

  const installed = [];
  const available = [];
  const { dataSize } = options;
  for (const mp of marketplaces) {
    for (const row of mp.plugins) {
      const name = redactCredentials(row.name);
      const marketplaceName = redactCredentials(mp.name);
      const id = `${name}@${marketplaceName}`;
      if (
        row.status === "available" ||
        row.status === "unavailable" ||
        row.status === "partially-available" ||
        row.status === "remote"
      ) {
        available.push({ pluginId: id, name, marketplaceName });
        continue;
      }

      const scope = row.scope ?? mp.scope;
      // eslint-disable-next-line no-await-in-loop -- measure one plugin at a time
      const size = await measure(
        scope,
        options.cwd,
        mp.name,
        row.name,
        dataSize === true || dataSize === id,
      );
      installed.push({
        id,
        version: displayText(redactCredentials(row.version ?? "unknown")),
        scope,
        enabled: row.status !== "disabled",
        ...size,
      });
    }
  }

  if (typeof dataSize === "string" && !installed.some((row) => row.id === dataSize)) {
    return {
      command: "list",
      outcome: "failed",
      message: "--data-size names a plugin that is not installed",
    };
  }

  return options.available ? { installed, available } : installed;
}
