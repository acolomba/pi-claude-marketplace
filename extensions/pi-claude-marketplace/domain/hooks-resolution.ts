import { homedir } from "node:os";
import path from "node:path";

import { hookDebugLog } from "../shared/debug-log.ts";

import { resolveContainedComponentPath, type ComponentPathResolution } from "./component-paths.ts";
import {
  parseHooksConfig,
  type DroppedHook,
  type HooksConfig,
  type MismatchedHook,
} from "./components/hooks.ts";
import { composeHooks, type ComposedHooks } from "./hooks-composition.ts";

import type { StatKindReader } from "./resolver-types.ts";

/** Mutable resolver fields owned by hooks configuration resolution. */
export interface HooksResolution extends Pick<ComponentPathResolution, "supported" | "notes"> {
  unsupported: string[];
  /**
   * HSRC-01 / HSRC-05: the supported subset of the composed hooks of every
   * source, present when it holds at least one event. Install, update, and
   * reinstall stage this value.
   */
  hooksValue?: HooksConfig;
  /**
   * HSRC-05: the declared events of a plugin whose composed hooks stage
   * nothing, so info still shows each one. Absent when `hooksValue` is set.
   */
  hooksDeclaredEvents?: string[];
  /**
   * HSRC-02: each file that a manifest path names and that the composer
   * loaded, relative to the plugin root. The stage step checks each again.
   */
  hooksNamedFiles?: string[];
  /**
   * HSRC-02 / D-RG2-02: Claude Code's reason for a manifest hooks element it
   * refuses, for the first note of info. Absent when `hooks/hooks.json`
   * itself fails. Never saved.
   */
  hooksRefusal?: string;
  orphanRewake?: boolean;
  droppedHooks?: DroppedHook[];
  /**
   * HTYP-01 / D-RG1-02: hooks whose type Claude Code does not run on their
   * event, in declaration order. They are not unsupported, so they never move
   * the plugin to `partially-available`.
   */
  hookTypeMismatches?: MismatchedHook[];
  /** Set when a hooks file declares a hooks module. */
  declaresHookModule?: boolean;
}

interface HooksReadDependencies {
  readonly statKind: StatKindReader;
  readonly readFileText: (path: string) => Promise<string>;
}

const DEFAULT_HOOKS_RELATIVE_PATH = path.join("hooks", "hooks.json");

// Reports whether one hooks file declares a hooks module. A missing or
// unparsable file declares nothing.
async function fileDeclaresModule(
  hooksPath: string,
  dependencies: HooksReadDependencies,
): Promise<boolean> {
  if ((await dependencies.statKind(hooksPath)) !== "file") {
    return false;
  }

  // Read failures retain their identity for the outer probe classifier.
  const raw = await dependencies.readFileText(hooksPath);
  const cwd = process.cwd();
  const ifContext = { homedir: homedir(), cwd, projectRoot: cwd };
  const noopCompileIf = JSON.parse.bind(JSON, "null") as () => null;
  const parsed = parseHooksConfig(raw, ifContext, noopCompileIf, { skipIfMap: true });
  return parsed.ok && parsed.declaresModule;
}

/**
 * Lists the raw hooks-file paths that a `hooks` field names. A string names
 * one file and an array names its string elements. An inline matcher record
 * is not a hooks file, so it names nothing.
 */
function hooksFieldPaths(field: unknown): readonly string[] {
  if (typeof field === "string") {
    return [field];
  }

  if (Array.isArray(field)) {
    return field.filter((element): element is string => typeof element === "string");
  }

  return [];
}

/**
 * Reports whether one referenced hooks file declares a hooks module. A path
 * that `resolveContainedComponentPath` rejects (absolute, or escaping the
 * plugin root, symlinks included) and a path in `probed` are never read. A
 * missing or unparsable file declares nothing.
 */
async function referenceDeclaresModule(
  pluginRoot: string,
  raw: string,
  probed: Set<string>,
  dependencies: HooksReadDependencies,
): Promise<boolean> {
  const contained = await resolveContainedComponentPath(pluginRoot, raw, "hooks reference");
  if (!contained.ok || probed.has(contained.absolutePath)) {
    return false;
  }

  probed.add(contained.absolutePath);
  return fileDeclaresModule(contained.absolutePath, dependencies);
}

/**
 * Reads the hooks files that the entry `hooks` field names, each at most
 * once, for a hooks module. The composer already read the standard file and
 * every file a manifest path names (`loaded`), so none of them is read again.
 */
async function entryFilesDeclareModule(
  input: { readonly pluginRoot: string; readonly entry: { readonly hooks?: unknown } },
  loaded: readonly string[],
  dependencies: HooksReadDependencies,
): Promise<boolean> {
  const probed = new Set<string>(loaded);
  for (const raw of hooksFieldPaths(input.entry.hooks)) {
    // eslint-disable-next-line no-await-in-loop -- the first module-declaring hooks file ends the probe
    if (await referenceDeclaresModule(input.pluginRoot, raw, probed, dependencies)) {
      return true;
    }
  }

  return false;
}

// A `hooks` value of `undefined`, `null`, or `""` declares nothing.
function declaresHooksValue(value: unknown): boolean {
  return value !== undefined && value !== null && value !== "";
}

function hasOrphanRewake(config: HooksConfig): boolean {
  for (const groups of Object.values(config)) {
    for (const group of groups) {
      for (const handler of group.hooks) {
        const hasRewakeField =
          handler.rewakeMessage !== undefined || handler.rewakeSummary !== undefined;
        if (hasRewakeField && handler.asyncRewake !== true) {
          return true;
        }
      }
    }
  }

  return false;
}

function recordHooksConfig(
  resolution: HooksResolution,
  hooks: Extract<ComposedHooks, { ok: true }>,
): void {
  if (hooks.dropped.length > 0) {
    resolution.unsupported.push("hooks");
    resolution.droppedHooks = [...hooks.dropped];
  }

  if (hooks.mismatched.length > 0) {
    resolution.hookTypeMismatches = [...hooks.mismatched];
  }

  if (Object.keys(hooks.value).length === 0) {
    if (hooks.declaredEvents.length > 0) {
      resolution.hooksDeclaredEvents = [...hooks.declaredEvents];
    }

    return;
  }

  resolution.supported.push("hooks");
  resolution.hooksValue = hooks.value;
  if (hasOrphanRewake(hooks.value)) {
    resolution.orphanRewake = true;
  }
}

/**
 * Resolves the composed hooks, supportability drops, orphan rewake metadata,
 * and the hooks-module declaration. The standard file and each element of the
 * manifest `hooks` field supply command hooks: an inline object, or the file a
 * path names (HSRC-01, HSRC-02). Hooks files that the entry names are read
 * only for a hooks module, and only when no composed source declares one.
 * Hooks that the entry declares add `hooks` to the `unsupported` array once
 * (D-CF5-20).
 */
export async function resolveHooks(
  input: {
    readonly pluginRoot: string;
    readonly entry: { readonly name: string; readonly hooks?: unknown };
    readonly manifest: { readonly hooks?: unknown } | null;
    readonly resolution: HooksResolution;
  },
  dependencies: {
    readonly statKind: StatKindReader;
    readonly readFileText: (path: string) => Promise<string>;
  },
): Promise<boolean> {
  const hooks = await composeHooks(
    { ...input, pluginName: input.entry.name },
    { ...dependencies, debug: hookDebugLog },
  );
  if (!hooks.ok) {
    input.resolution.notes.push(hooks.note);
    if (hooks.refusal !== undefined) {
      input.resolution.hooksRefusal = hooks.refusal;
    }

    return true;
  }

  const loaded = [
    path.join(input.pluginRoot, DEFAULT_HOOKS_RELATIVE_PATH),
    ...hooks.namedFiles.map((file) => path.resolve(input.pluginRoot, file)),
  ];
  if (hooks.declaresModule || (await entryFilesDeclareModule(input, loaded, dependencies))) {
    input.resolution.declaresHookModule = true;
  }

  recordHooksConfig(input.resolution, hooks);
  if (hooks.namedFiles.length > 0) {
    input.resolution.hooksNamedFiles = [...hooks.namedFiles];
  }

  if (!input.resolution.unsupported.includes("hooks") && declaresHooksValue(input.entry.hooks)) {
    input.resolution.unsupported.push("hooks");
  }

  return false;
}
