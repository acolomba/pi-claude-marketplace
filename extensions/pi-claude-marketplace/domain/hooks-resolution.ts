import { hookDebugLog } from "../shared/debug-log.ts";

import { recordMcpToolHook } from "./components/hooks/mcp-tool-need.ts";
import { type AgentHookFlags, recordAgentHook } from "./components/hooks/pi-subagents-need.ts";
import { composeHooks, type ComposedHooks } from "./hooks-composition.ts";

import type { ComponentPathResolution } from "./component-paths.ts";
import type {
  DroppedHook,
  HooksConfig,
  MatcherMismatchedHook,
  MismatchedHook,
} from "./components/hooks.ts";
import type { McpToolHookFlags } from "./mcp-implementation.ts";
import type { StatKindReader } from "./resolver-types.ts";

/** Mutable resolver fields owned by hooks configuration resolution. */
export interface HooksResolution extends Pick<
  ComponentPathResolution,
  "supported" | "notes" | "boundary"
> {
  unsupported: string[];
  /**
   * HSRC-01 / HSRC-05: the supported subset of the composed hooks of every
   * source, present when it holds at least one event. Install, update, and
   * reinstall stage this value.
   */
  hooksValue?: HooksConfig;
  agentHookFlags?: AgentHookFlags;
  mcpToolHookFlags?: McpToolHookFlags;
  /** Info lists these hosts separately from the hooks that the plugin stages. */
  skillHttpHookHosts?: string[];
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
   * HSRC-02 / D-RG2-02: the reason that a hooks source is refused, for the
   * first note of info. It names the source: `hooks/hooks.json`, a file that
   * a manifest path names, an inline element of the manifest, or the
   * marketplace entry's inline object. Never saved.
   */
  hooksRefusal?: string;
  /**
   * D-CF5-20: the marketplace entry's `hooks` is a path or an array, which is
   * not read. `hooks` is then unsupported. Never saved.
   */
  hooksEntryFormRefused?: true;
  orphanRewake?: boolean;
  droppedHooks?: DroppedHook[];
  /**
   * HTYP-01 / D-RG1-02: hooks whose type Claude Code does not run on their
   * event, in declaration order. They are not unsupported, so they never move
   * the plugin to `partially-available`.
   */
  hookTypeMismatches?: MismatchedHook[];
  /**
   * HEVT-02 / D-RG3-02: the running hooks under a PostModelSwitch matcher that
   * matches no Claude Code model name, one per handler, in declaration order,
   * those of the plugin's own hooks before those of its skills.
   * They are staged, so they never move the plugin to `partially-available`.
   */
  hookMatcherMismatches?: MatcherMismatchedHook[];
  /** Set when a hooks file declares a hooks module. */
  declaresHookModule?: boolean;
}

/** Lists distinct destinations of admitted HTTP hooks without retaining URL secrets. */
export function httpHookHosts(config: HooksConfig): string[] {
  const hosts = new Set<string>();
  for (const group of Object.values(config).flat()) {
    for (const handler of group.hooks) {
      if (handler.type !== "http") {
        continue;
      }

      const url = typeof handler.url === "string" ? URL.parse(handler.url) : null;
      if (url === null) {
        hosts.add("[redacted URL]");
      } else if (url.protocol === "http:" || url.protocol === "https:") {
        hosts.add(url.host);
      }
    }
  }

  return [...hosts];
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

  if (hooks.matcherMismatched.length > 0) {
    resolution.hookMatcherMismatches = [...hooks.matcherMismatched];
  }

  if (Object.keys(hooks.value).length === 0) {
    if (hooks.declaredEvents.length > 0) {
      resolution.hooksDeclaredEvents = [...hooks.declaredEvents];
    }

    return;
  }

  resolution.supported.push("hooks");
  resolution.hooksValue = hooks.value;
  recordAgentHook(resolution, hooks.value);
  recordMcpToolHook(resolution, hooks.value, "mcpToolHook");
  if (hasOrphanRewake(hooks.value)) {
    resolution.orphanRewake = true;
  }
}

/**
 * Resolves the composed hooks of every source, supportability drops, orphan
 * rewake metadata, and the hooks-module declaration (HSRC-01 to HSRC-04,
 * D-RG2-01). A module counts when `hooks/hooks.json` or a file that a
 * plugin.json path names declares one. No file that the marketplace entry
 * names is ever read: its path and array forms add `hooks` to the
 * `unsupported` array once (D-CF5-20), as a dropped hook does.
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
    { ...input, boundary: input.resolution.boundary, pluginName: input.entry.name },
    { ...dependencies, debug: hookDebugLog },
  );
  if (!hooks.ok) {
    input.resolution.notes.push(hooks.note);
    input.resolution.hooksRefusal = hooks.refusal;
    return true;
  }

  if (hooks.declaresModule) {
    input.resolution.declaresHookModule = true;
  }

  recordHooksConfig(input.resolution, hooks);
  if (hooks.namedFiles.length > 0) {
    input.resolution.hooksNamedFiles = [...hooks.namedFiles];
  }

  if (hooks.entryFormRefused === true) {
    input.resolution.hooksEntryFormRefused = true;
    if (!input.resolution.unsupported.includes("hooks")) {
      input.resolution.unsupported.push("hooks");
    }
  }

  return false;
}
