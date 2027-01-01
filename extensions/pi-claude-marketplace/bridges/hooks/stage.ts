// bridges/hooks/stage.ts
//
// Hooks bridge read/write/remove primitives (LIFE-03 / D-63-02).
//
// The hooks bridge owns exactly one file per installed plugin:
//   <scopeRoot>/pi-claude-marketplace/hooks/<plugin>/hooks.json
// so a single tmp+rename via `atomicWriteJson` is sufficient (NFR-1) -- no
// staging directory, no two-phase commit shape. `writeHookConfig` walks the
// plugin's `<pluginRoot>/hooks/` subtree BEFORE the write and refuses any
// symlink whose `fs.realpath` escapes the source boundary (LIFE-03); the read-side
// walk is belt-and-suspenders to the write-side `assertPathInside` + the
// `assertSafeName` guard on the plugin name. `removeHookConfig` is a single
// `fs.rm(..., { recursive: true, force: true })` and is idempotent (NFR-3).

import { readFile, rm } from "node:fs/promises";
import path from "node:path";

import { checkedComponentTarget } from "../../domain/component-paths.ts";
import { copyManifestBoundary, type ManifestBoundary } from "../../domain/manifest-containment.ts";
import { assertSafeName } from "../../domain/name.ts";
import { atomicWriteJson } from "../../shared/atomic-json.ts";
import { isPathInside } from "../../shared/path-containment.ts";
import {
  PathContainmentError,
  SymlinkRefusedError,
  assertPathInside,
} from "../../shared/path-safety.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";
import type { Dirent, Stats } from "node:fs";

/** Required read-only filesystem operations for inspecting a hooks tree. */
export interface HooksTreeInspector {
  readonly lstat: (target: string) => Promise<Stats>;
  readonly readdir: (directory: string) => Promise<Dirent[]>;
  readonly readlink: (target: string) => Promise<string>;
  readonly realpath: (target: string) => Promise<string>;
}

/**
 * Single source of truth for the hooks bridge WRITE path, consumed by
 * `writeHookConfig`.
 *
 * The readers do not route through it: `bridges/hooks/index.ts` keeps this
 * helper off the barrel, so the hydrate path in `event-router.ts` and
 * `stagedHooksPath` in `orchestrators/plugin/shared.ts` compose the same
 * one-line join themselves (D-57-03). They stay in step because
 * `resources.hooks` carries the generated name this function joins. NFR-10
 * containment is carried by each caller's `assertPathInside` chokepoint, not
 * by the composer.
 */
function hookConfigPathFor(locations: ScopedLocations, plugin: string): string {
  return path.join(locations.hooksDir, plugin, "hooks.json");
}

/**
 * The real implementation of the hooks bridge's read port (`HooksFileReader`):
 * one utf-8 read of the path it is given and nothing else.
 *
 * The composition root supplies it to both hooks factories and it is never
 * defaulted into a parameter (D-09-05), so a call site that forgets the port
 * fails to compile rather than falling back to a live filesystem boundary.
 *
 * NFR-10: the path arrives already contained. This function performs no
 * resolution, joining or normalization, so containment stays where it is --
 * the caller's `assertPathInside` chokepoint -- and an injected reader buys no
 * path authority.
 */
export function readHooksJson(hooksJsonPath: string): Promise<string> {
  return readFile(hooksJsonPath, "utf8");
}

function hookLinkRoot(
  link: string,
  configs: readonly string[],
  configRoot: string,
  pluginRoot: string,
): string {
  return configs.some((file) => isPathInside(link, file)) ? configRoot : pluginRoot;
}

/**
 * Check the hooks directory before reading it. Inside it, check the target
 * of each link against the source boundary and stop at the link. This also
 * catches a link buried in a folder that holds hook scripts.
 */
async function assertNoSymlinkEscapeInHooksSubtree(
  inspector: HooksTreeInspector,
  boundary: ManifestBoundary,
  namedFiles: readonly string[],
): Promise<void> {
  const { pluginRoot } = boundary;
  const hooksRoot = path.join(pluginRoot, "hooks");
  const checkedRoot = await checkedComponentTarget(
    pluginRoot,
    hooksRoot,
    "hooks directory",
    boundary,
  );
  const stack: string[] = [checkedRoot];
  const configs = [
    path.join(hooksRoot, "hooks.json"),
    ...namedFiles.map((file) => path.resolve(pluginRoot, file)),
  ];
  const configRoot = boundary.roots[1] ?? pluginRoot;

  while (stack.length > 0) {
    const dir = stack.slice(-1).join("");
    stack.pop();

    // eslint-disable-next-line no-await-in-loop -- each pop reads subdirs an earlier pass pushed
    const entries = await readEntriesOrSkip(inspector, dir);
    if (entries === null) {
      continue;
    }

    for (const entry of entries) {
      const linkPath = path.join(dir, entry.name);
      // `lstat` (NOT `stat`) so we never follow a symlink target. This is
      // the core of the containment guarantee: we MUST be able to detect
      // "this entry is a symlink" without issuing any FS call against the
      // target it points to.
      // eslint-disable-next-line no-await-in-loop -- the first escaping symlink throws and ends the walk
      const stat = await inspector.lstat(linkPath);

      if (stat.isSymbolicLink()) {
        // Only links on the way to a hooks file can reach a shared file.
        const declared = path.join(hooksRoot, path.relative(checkedRoot, linkPath));
        const root = hookLinkRoot(declared, configs, configRoot, pluginRoot);
        // eslint-disable-next-line no-await-in-loop -- the first escaping symlink ends the walk
        await assertSymlinkEntryContained(inspector, root, linkPath);
        // Even if the symlink resolves INSIDE pluginRoot, we do NOT push
        // it onto the walk stack. Every symbolic link is a boundary -- the
        // walker never descends through one.
        continue;
      }

      if (stat.isDirectory()) {
        stack.push(linkPath);
      }
      // Regular files: nothing to check; the walker is only looking for
      // symbolic links.
    }
  }
}

/**
 * One level of `readdir(dir, { withFileTypes: true })` with ENOENT/ENOTDIR
 * translated to a `null` skip signal. Any other I/O error propagates.
 */
async function readEntriesOrSkip(
  inspector: HooksTreeInspector,
  dir: string,
): Promise<Dirent[] | null> {
  try {
    return await inspector.readdir(dir);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") {
      return null;
    }

    throw err;
  }
}

/**
 * Run the `realpath` + `assertPathInside` containment check for one
 * symlink entry. The pass-through `assertPathInside` ALREADY throws
 * `SymlinkRefusedError` when an intermediate segment from `pluginRoot`
 * down to `resolved` is itself a symlink (e.g. the pluginRoot tmpdir on
 * macOS resolving through `/private/var`). The translation block below
 * only converts the plain containment-only failure case to a
 * `SymlinkRefusedError`, preserving the LIFE-03 rejection contract so
 * callers can `instanceof`-discriminate a symlink-escape from a generic
 * containment failure. `SymlinkRefusedError` inherits
 * `PathContainmentError` so PI-14 instance-check handling propagates
 * (D-17).
 */
async function assertSymlinkEntryContained(
  inspector: HooksTreeInspector,
  pluginRoot: string,
  linkPath: string,
): Promise<void> {
  // Resolve both sides so the string-prefix check in assertPathInside
  // works on macOS where /var is a symlink to /private/var: realpath of
  // linkPath yields /private/var/... but pluginRoot is still /var/...
  // unless we also resolve it, causing a false containment failure.
  const [resolved, resolvedRoot] = await Promise.all([
    inspector.realpath(linkPath),
    inspector.realpath(pluginRoot),
  ]);
  try {
    await assertPathInside(resolvedRoot, resolved, `hooks subtree symlink ${linkPath}`);
  } catch (err) {
    if (err instanceof SymlinkRefusedError) {
      throw err;
    }

    if (err instanceof PathContainmentError) {
      const linkTarget = await readSymlinkTargetSafe(inspector, linkPath);
      throw new SymlinkRefusedError(
        pluginRoot,
        resolved,
        `hooks subtree symlink ${linkPath}`,
        linkPath,
        linkTarget,
      );
    }

    throw err;
  }
}

async function readSymlinkTargetSafe(
  inspector: HooksTreeInspector,
  linkPath: string,
): Promise<string> {
  try {
    return await inspector.readlink(linkPath);
  } catch {
    return "<unreadable>";
  }
}

export interface WriteHookConfigInput {
  readonly locations: ScopedLocations;
  readonly pluginName: string;
  readonly pluginRoot: string;
  readonly hooksValue: unknown;
  /**
   * HSRC-02: each hooks file that a manifest path names, relative to
   * `pluginRoot`, as the resolver loaded it.
   */
  readonly namedFiles: readonly string[];
  readonly boundary?: ManifestBoundary | undefined;
}

export interface WriteHookConfigResult {
  readonly written: true;
  readonly path: string;
}

/**
 * LIFE-03 / D-63-02 hooks bridge write. Order of operations:
 *   1. `assertSafeName(pluginName)` -- rejects "/", "\", ".", "..", control chars.
 *   2. Subtree walk over `<pluginRoot>/hooks/` -- rejects escaping symlinks.
 *   3. Check each manifest path again in case its target changed.
 *   4. `assertPathInside(hooksDir, target)` -- belt-and-suspenders NFR-10
 *      containment on the constructed target path.
 *   5. `atomicWriteJson` -- single tmp+rename+fsync (NFR-1).
 *
 * Idempotent: a second call with the same input produces the same final
 * file content (NFR-3).
 */
export function createWriteHookConfig(
  inspector: HooksTreeInspector,
): (input: WriteHookConfigInput) => Promise<WriteHookConfigResult> {
  return async function writeHookConfig(
    input: WriteHookConfigInput,
  ): Promise<WriteHookConfigResult> {
    const { locations, pluginName, pluginRoot, hooksValue, namedFiles } = input;

    assertSafeName(pluginName, "hooks bridge plugin name");
    const boundary = input.boundary ?? copyManifestBoundary(pluginRoot);
    await assertNoSymlinkEscapeInHooksSubtree(inspector, boundary, namedFiles);
    await Promise.all(
      namedFiles.map((file) =>
        checkedComponentTarget(
          pluginRoot,
          path.resolve(pluginRoot, file),
          "hooks named file",
          boundary,
        ),
      ),
    );

    const target = hookConfigPathFor(locations, pluginName);
    await assertPathInside(locations.hooksDir, target, "hooks bridge write target");
    await atomicWriteJson(target, hooksValue);

    return { written: true, path: target };
  };
}

export interface RemoveHookConfigInput {
  readonly locations: ScopedLocations;
  readonly pluginName: string;
}

export interface RemoveHookConfigResult {
  readonly removed: string;
}

/**
 * LIFE-03 / D-63-02 hooks bridge remove. Idempotent (NFR-3) via
 * `{ recursive: true, force: true }` -- ENOENT is swallowed and the
 * result still names the plugin.
 */
export async function removeHookConfig(
  input: RemoveHookConfigInput,
): Promise<RemoveHookConfigResult> {
  const { locations, pluginName } = input;

  assertSafeName(pluginName, "hooks bridge plugin name");

  const dir = path.join(locations.hooksDir, pluginName);
  await assertPathInside(locations.hooksDir, dir, "hooks bridge unstage target");
  await rm(dir, { recursive: true, force: true });

  return { removed: pluginName };
}
