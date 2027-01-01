import { createHash } from "node:crypto";
import { lstat, mkdir, readFile, realpath } from "node:fs/promises";
import path from "node:path";

import { writeCacheJson } from "../shared/atomic-json.ts";
import { pathExists } from "../shared/fs-utils.ts";
import { isPathInside } from "../shared/path-containment.ts";
import { assertPathInside } from "../shared/path-safety.ts";

import { locationsFor } from "./locations.ts";

import type { Scope } from "../shared/types.ts";

/** The fields that bind one producer approval. The scope root is canonical. */
export interface ProducerTarget {
  readonly scope: Scope;
  readonly scopeRoot: string;
  readonly marketplace: string;
  readonly marketplaceIdentity: string;
  readonly plugin: string;
  readonly command: string;
  readonly cwd: string;
}

function digest(fields: string[]): string {
  return createHash("sha256").update(JSON.stringify(fields)).digest("hex");
}

async function privatePath(cwd: string, filename: string): Promise<string | undefined> {
  const { scopeRoot, extensionRoot } = locationsFor("user", cwd);
  const owner = process.getuid?.();
  const agent = await realpath(scopeRoot);
  if (
    owner === undefined ||
    agent !== path.resolve(scopeRoot) ||
    isPathInside(await realpath(cwd), agent)
  ) {
    return undefined;
  }

  const file = path.join(extensionRoot, filename);
  await assertPathInside(scopeRoot, file, "plugin command approval");
  const root = await lstat(scopeRoot);
  if (root.uid !== owner || (root.mode & 0o022) !== 0) {
    return undefined;
  }

  await mkdir(extensionRoot, { recursive: true, mode: 0o700 });
  const folder = await lstat(extensionRoot);
  if (folder.uid !== owner || (folder.mode & 0o022) !== 0) {
    return undefined;
  }

  if (await pathExists(file)) {
    const stored = await lstat(file);
    if (
      !stored.isFile() ||
      stored.uid !== owner ||
      stored.nlink !== 1 ||
      (stored.mode & 0o077) !== 0 ||
      stored.size > 128
    ) {
      return undefined;
    }
  }

  return file;
}

/** Reads the last approval for a named plugin. A changed command replaces it. */
export async function producerApproval(
  target: ProducerTarget,
): Promise<{ readonly matches: boolean; readonly remember: () => Promise<void> } | undefined> {
  const { plugin, marketplace, scope, scopeRoot, marketplaceIdentity, command, cwd } = target;
  const filename = "source-approval-" + digest([plugin, marketplace]) + ".json";
  const fingerprint = digest([scope, scopeRoot, plugin, marketplace, marketplaceIdentity, command]);
  const file = await privatePath(cwd, filename);
  if (file === undefined) {
    return undefined;
  }

  const matches =
    (await pathExists(file)) &&
    (await readFile(file, "utf8")) === JSON.stringify(fingerprint) + "\n";
  return {
    matches,
    async remember(): Promise<void> {
      if ((await privatePath(cwd, filename)) === file) {
        await writeCacheJson(file, fingerprint, undefined, 0o600);
      }
    },
  };
}
