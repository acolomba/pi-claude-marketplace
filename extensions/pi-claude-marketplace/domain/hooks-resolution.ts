import { homedir } from "node:os";
import path from "node:path";

import { resolveContainedComponentPath, type ComponentPathResolution } from "./component-paths.ts";
import {
  parseHooksConfig,
  type DroppedHook,
  type HooksConfig,
  type MismatchedHook,
} from "./components/hooks.ts";

import type { StatKindReader } from "./resolver-types.ts";

/** Mutable resolver fields owned by hooks configuration resolution. */
export interface HooksResolution extends Pick<ComponentPathResolution, "supported" | "notes"> {
  unsupported: string[];
  hooksConfigPath?: string;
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

interface ResolvedHooksConfig {
  readonly value: HooksConfig;
  readonly dropped: readonly DroppedHook[];
  readonly mismatched: readonly MismatchedHook[];
  readonly declaresModule: boolean;
}

interface HooksReadDependencies {
  readonly statKind: StatKindReader;
  readonly readFileText: (path: string) => Promise<string>;
}

const DEFAULT_HOOKS_RELATIVE_PATH = path.join("hooks", "hooks.json");

async function readHooksConfig(
  hooksPath: string,
  dependencies: HooksReadDependencies,
): Promise<{ ok: true; value?: ResolvedHooksConfig } | { ok: false; reason: string }> {
  if ((await dependencies.statKind(hooksPath)) !== "file") {
    return { ok: true };
  }

  // Read failures retain their identity for the outer probe classifier.
  const raw = await dependencies.readFileText(hooksPath);
  const cwd = process.cwd();
  const ifContext = { homedir: homedir(), cwd, projectRoot: cwd };
  const noopCompileIf = JSON.parse.bind(JSON, "null") as () => null;
  const parsed = parseHooksConfig(raw, ifContext, noopCompileIf, { skipIfMap: true });
  if (!parsed.ok) {
    return { ok: false, reason: `malformed hooks.json: ${parsed.reason}` };
  }

  return {
    ok: true,
    value: {
      value: parsed.value,
      dropped: parsed.dropped,
      mismatched: parsed.mismatched,
      declaresModule: parsed.declaresModule,
    },
  };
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
  const hooks = await readHooksConfig(contained.absolutePath, dependencies);
  return hooks.ok && hooks.value?.declaresModule === true;
}

/**
 * Reads the hooks files that the entry and then the manifest
 * `hooks` field name, each at most once, for a hooks module. `defaultPath` is
 * never read again.
 */
async function referencedFilesDeclareModule(
  input: {
    readonly pluginRoot: string;
    readonly entry: { readonly hooks?: unknown };
    readonly manifest: { readonly hooks?: unknown } | null;
  },
  defaultPath: string,
  dependencies: HooksReadDependencies,
): Promise<boolean> {
  const probed = new Set<string>([defaultPath]);
  const references = [
    ...hooksFieldPaths(input.entry.hooks),
    ...hooksFieldPaths(input.manifest?.hooks),
  ];
  for (const raw of references) {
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

/**
 * D-CF5-27: Claude Code skips a manifest `hooks` path that resolves to the
 * convention file, because that file loads on its own. A path that
 * `resolveContainedComponentPath` rejects names another file. The check only
 * resolves the path and never reads it.
 */
async function namesConventionFile(
  pluginRoot: string,
  raw: string,
  defaultPath: string,
): Promise<boolean> {
  const contained = await resolveContainedComponentPath(pluginRoot, raw, "hooks reference");
  return contained.ok && contained.absolutePath === defaultPath;
}

// One string or array element of a manifest `hooks` field declares hooks that
// the convention file does not supply: a path to another file, or an inline
// hooks object.
async function elementDeclaresOtherHooks(
  pluginRoot: string,
  element: unknown,
  defaultPath: string,
): Promise<boolean> {
  if (typeof element === "string" && element !== "") {
    return !(await namesConventionFile(pluginRoot, element, defaultPath));
  }

  return declaresHooksValue(element);
}

/**
 * D-CF5-20: reports whether the marketplace entry or the manifest declares
 * hooks that only the merge Claude Code makes would load. That merge is
 * deferred, because it changes the install, enable, and cascade flows. So
 * the plugin reads as partially available with `unsupported hooks` rather
 * than drop those hooks silently. A
 * marketplace entry `hooks` counts in any form. A manifest `hooks` counts
 * unless every path it names is the convention file (D-CF5-27).
 */
async function declaresUnloadedHooks(
  input: {
    readonly pluginRoot: string;
    readonly entry: { readonly hooks?: unknown };
    readonly manifest: { readonly hooks?: unknown } | null;
  },
  defaultPath: string,
): Promise<boolean> {
  if (declaresHooksValue(input.entry.hooks)) {
    return true;
  }

  const field = input.manifest?.hooks;
  const elements: readonly unknown[] = Array.isArray(field) ? field : [field];
  const verdicts = await Promise.all(
    elements.map((element) => elementDeclaresOtherHooks(input.pluginRoot, element, defaultPath)),
  );
  return verdicts.includes(true);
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

function recordHooksConfig(resolution: HooksResolution, hooks: ResolvedHooksConfig): void {
  if (hooks.dropped.length > 0) {
    resolution.unsupported.push("hooks");
    resolution.droppedHooks = [...hooks.dropped];
  }

  if (hooks.mismatched.length > 0) {
    resolution.hookTypeMismatches = [...hooks.mismatched];
  }

  if (Object.keys(hooks.value).length > 0) {
    resolution.supported.push("hooks");
    resolution.hooksConfigPath = DEFAULT_HOOKS_RELATIVE_PATH;
    if (hasOrphanRewake(hooks.value)) {
      resolution.orphanRewake = true;
    }
  }
}

/**
 * Resolves convention hooks, supportability drops, orphan rewake metadata, and
 * the hooks-module declaration. Only the convention file supplies
 * command hooks. Hooks files that the `hooks` field names are read only for a
 * hooks module, and only when the convention file declares none. Hooks that
 * the entry or the manifest declares besides the convention file add `hooks`
 * to the `unsupported` array once (D-CF5-20).
 */
export async function resolveHooks(
  input: {
    readonly pluginRoot: string;
    readonly entry: { readonly hooks?: unknown };
    readonly manifest: { readonly hooks?: unknown } | null;
    readonly resolution: HooksResolution;
  },
  dependencies: {
    readonly statKind: StatKindReader;
    readonly readFileText: (path: string) => Promise<string>;
  },
): Promise<boolean> {
  const defaultPath = path.join(input.pluginRoot, DEFAULT_HOOKS_RELATIVE_PATH);
  const hooks = await readHooksConfig(defaultPath, dependencies);
  if (!hooks.ok) {
    input.resolution.notes.push(hooks.reason);
    return true;
  }

  if (
    hooks.value?.declaresModule === true ||
    (await referencedFilesDeclareModule(input, defaultPath, dependencies))
  ) {
    input.resolution.declaresHookModule = true;
  }

  if (hooks.value !== undefined) {
    recordHooksConfig(input.resolution, hooks.value);
  }

  if (
    !input.resolution.unsupported.includes("hooks") &&
    (await declaresUnloadedHooks(input, defaultPath))
  ) {
    input.resolution.unsupported.push("hooks");
  }

  return false;
}
