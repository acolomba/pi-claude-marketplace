// orchestrators/skill-hooks.ts
//
// D-RG10-01 / FMRUN-06: the start of a plugin skill's frontmatter hooks. The
// start reader (`skillHooksStartOf`) takes what a start needs from the
// skill's staged frontmatter; the starter finds the skill's plugin record in
// the scope that staged the file and hands the record's raw `hooks` value to
// the hooks routing, which parses and routes it (D-RG10-03). The trust gate
// and the off switch of the plugin's other hooks apply: a project scope is
// read only when Pi trusts the project, and a disabled plugin starts none.
// Every start of a skill whose scope is known ends the skill's earlier start,
// whatever its outcome (D-RG10-02). Every start that registers nothing writes
// one debug line, which names the skill and a reason and never a command, and
// no failure leaves the starter (NFR-2).

import { readFile } from "node:fs/promises";
import path from "node:path";

import { readSkillRecord } from "../bridges/skills/skill-names.ts";
import { forkFrontmatterOf } from "../domain/fork-plan.ts";
import { assertSafeName } from "../domain/name.ts";
import { asAbsolutePluginRoot } from "../domain/plugin-root.ts";
import { locationsFor } from "../persistence/locations.ts";
import { recordLocations } from "../persistence/scope-roots.ts";
import { isRecordedButDisabled, loadState } from "../persistence/state-io.ts";
import { getAgentDir, parseFrontmatter } from "../platform/pi-api.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { assertPathInside } from "../shared/path-safety.ts";

import { scopeRootsDistinct } from "./scope-roots.ts";
import { stagedResourcesDir } from "./skill-alias-state.ts";
import {
  appendSkillHooksEntry,
  skillHooksDigest,
  liveSkillStarts,
  removeSkillStarts,
  skillStartKey,
  skillHooksEntriesSinceBoundary,
} from "./skill-hooks-entry.ts";

import type { HooksRouting } from "../bridges/hooks/index.ts";
import type { HooksRuntime } from "../bridges/hooks/runtime.ts";
import type { MarketplaceOrigin } from "../persistence/option-owner.ts";
import type { PluginInstallRecord } from "../persistence/state-io.ts";
import type { ExtensionAPI, ExtensionContext, SessionStartEvent } from "../platform/pi-api.ts";
import type { Scope } from "../shared/types.ts";
import type { LiveSkillStart, SkillHooksEntry, SkillIdentity } from "./skill-hooks-entry.ts";

/** What one start of a skill's hooks needs from the skill's staged file. */
export interface SkillHooksStart {
  /** The generated skill name, as the plugin record lists it. */
  readonly skill: string;
  /** The staged `SKILL.md`. */
  readonly file: string;
  /** The raw `hooks` value of the staged record; `undefined` when it has none. */
  readonly hooks: unknown;
  /** Whether the staged frontmatter has a `hooks` key. */
  readonly declared: boolean;
}

type StarterContext = Pick<ExtensionContext, "cwd" | "isProjectTrusted">;

/** Starts the hooks of one skill; the start never rejects. */
export interface SkillHookStarter {
  readonly start: (
    start: SkillHooksStart | undefined,
    ctx: Pick<ExtensionContext, "cwd" | "isProjectTrusted">,
  ) => Promise<void>;
}

/** D-RG10-01: a pi-subagents child starts no skill hook. */
export const NO_SKILL_HOOK_STARTER: SkillHookStarter = {
  start: () => Promise.resolve(),
};

/** The reads of the starter and the replay. */
export interface SkillHookDependencies {
  readonly loadState: (extensionRoot: string) => Promise<{
    readonly marketplaces: Readonly<
      Record<
        string,
        MarketplaceOrigin & {
          readonly scope: Scope;
          readonly plugins: Readonly<
            Record<
              string,
              Pick<PluginInstallRecord, "resolvedSource" | "enabled" | "userConfig"> & {
                readonly resources: { readonly skills: readonly string[] };
              }
            >
          >;
        }
      >
    >;
  }>;
  readonly readFile: (file: string) => Promise<string>;
  readonly getAgentDir: () => string;
}

const DEFAULT_DEPENDENCIES: SkillHookDependencies = {
  loadState,
  getAgentDir,
  readFile: (file) => readFile(file, "utf8"),
};

type SkillHookState = Awaited<ReturnType<SkillHookDependencies["loadState"]>>;

/**
 * D-RG10-01: the start of a skill's hooks that its staged frontmatter gives,
 * or `undefined` when there is nothing to start: the frontmatter has no
 * `hooks` key and the record holds no `hooks` member.
 */
export function skillHooksStartOf(
  skill: string,
  file: string,
  frontmatter: Readonly<Record<string, unknown>>,
): SkillHooksStart | undefined {
  // D-RG10-01: a skill whose frontmatter forks starts no hooks on any path.
  if (forkFrontmatterOf(frontmatter) !== undefined) {
    return undefined;
  }

  const record = readSkillRecord(frontmatter);
  const declared = Object.hasOwn(frontmatter, "hooks");
  if (!declared && (record === undefined || !Object.hasOwn(record, "hooks"))) {
    return undefined;
  }

  return { skill, file, hooks: record?.hooks, declared };
}

type StarterRouting = Pick<HooksRouting, "startSkillHooks" | "endSkillHooks" | "pluginHookDrops">;

interface FoundScope {
  readonly scope: Scope;
  readonly root: string;
}

/**
 * The scope whose staged skills directory holds the skill's own `SKILL.md`,
 * found by path alone; the caller applies the trust gate.
 */
function scopeOf(
  start: SkillHooksStart,
  ctx: StarterContext,
  dependencies: SkillHookDependencies,
): FoundScope | undefined {
  const scopes = [
    { scope: "user" as const, root: dependencies.getAgentDir() },
    { scope: "project" as const, root: path.join(ctx.cwd, ".pi") },
  ];
  const file = path.resolve(start.file);
  return scopes.find(
    ({ root }) => file === path.resolve(stagedResourcesDir(root, "skill"), start.skill, "SKILL.md"),
  );
}

/** One plugin of a scope's records, with the marketplace that offers it. */
export interface RecordedPlugin<Plugin> {
  /** The marketplace's name. */
  readonly marketplace: string;
  /** The scope that the marketplace's record names. */
  readonly scope: Scope;
  /** The plugin's name in its marketplace. */
  readonly pluginId: string;
  readonly plugin: Plugin;
  /** Where the marketplace comes from, which says whose saved option values the plugin gets (D-PO-06). */
  readonly origin: MarketplaceOrigin;
}

/** Every plugin that `state` records, in the order of its marketplaces and their plugins. */
export function recordedPlugins<Plugin>(state: {
  readonly marketplaces: Readonly<
    Record<
      string,
      MarketplaceOrigin & {
        readonly scope: Scope;
        readonly plugins: Readonly<Record<string, Plugin>>;
      }
    >
  >;
}): readonly RecordedPlugin<Plugin>[] {
  return Object.entries(state.marketplaces).flatMap(([marketplace, origin]) =>
    Object.entries(origin.plugins).map(([pluginId, plugin]) => ({
      marketplace,
      scope: origin.scope,
      pluginId,
      plugin,
      origin,
    })),
  );
}

/**
 * The plugin whose record lists `skill` in the store of `scope`, as the hooks
 * hydrate reads a record: one of the scope, or any one of a user store that
 * the project of `cwd` shares (D-SI-01).
 */
async function pluginOf(state: SkillHookState, scope: Scope, skill: string, cwd: string) {
  const owners = recordedPlugins(state).filter(({ plugin }) =>
    plugin.resources.skills.includes(skill),
  );
  for (const owner of owners) {
    // eslint-disable-next-line no-await-in-loop -- the first record that belongs to the store counts
    if ((await recordLocations(locationsFor(scope, cwd), owner.scope)) !== undefined) {
      return owner;
    }
  }

  return undefined;
}

/**
 * The reason of a start whose routing registered nothing, or `undefined` when
 * it registered, when the hooks parser wrote the line, or when the skill
 * declares no hooks. D-RG10-02: a skill that declares hooks its staged record
 * does not hold was staged by an earlier release.
 */
function outcomeReason(
  start: SkillHooksStart,
  plugin: string,
  outcome: ReturnType<HooksRouting["startSkillHooks"]>,
): string | undefined {
  if (start.hooks === undefined) {
    return start.declared
      ? `the skill declares hooks that its staged copy does not hold; run /claude:plugin reinstall ${plugin} --keep-data, or update the plugin to a new version, to stage them`
      : undefined;
  }

  return outcome.kind === "none" ? outcome.reason : undefined;
}

function failedReason(error: unknown): string {
  // T-10-12: the error's name only, as its message may hold a command.
  return `the start failed (${error instanceof Error ? error.name : "not an Error"})`;
}

/**
 * Why a project skill starts no hooks, or `undefined` when its scope loads.
 * ISO-04: a project of a shared store is not loaded, because the user scope
 * already reads that store.
 */
async function skippedProject(
  ctx: Pick<ExtensionContext, "cwd" | "isProjectTrusted">,
): Promise<string | undefined> {
  if (!ctx.isProjectTrusted()) {
    return "Pi does not trust the project";
  }

  return (await scopeRootsDistinct(ctx.cwd))
    ? undefined
    : "this project's .pi folder is, or may be, the Pi agent folder";
}

type StartResult =
  | string
  | {
      scope: Scope;
      marketplace: string;
      plugin: string;
      outcome: ReturnType<HooksRouting["startSkillHooks"]>;
    };

async function startInScope(
  start: SkillHooksStart,
  found: FoundScope,
  ctx: StarterContext,
  routing: StarterRouting,
  dependencies: SkillHookDependencies,
  replay?: LiveSkillStart,
): Promise<StartResult> {
  const end = (reason: string): string => {
    routing.endSkillHooks(found.scope, start.skill);
    return reason;
  };

  const skipped = found.scope === "project" ? await skippedProject(ctx) : undefined;
  if (skipped !== undefined) {
    return end(skipped);
  }

  // D-RG10-02: taken before the read, so a plugin drop during the read makes
  // the routing refuse the start.
  const drops = routing.pluginHookDrops();
  const state = await dependencies.loadState(path.join(found.root, "pi-claude-marketplace"));
  const owner = await pluginOf(state, found.scope, start.skill, ctx.cwd);
  if (owner === undefined) {
    return end(`no plugin of the ${found.scope} scope lists it`);
  }

  if (
    replay !== undefined &&
    (owner.marketplace !== replay.marketplace || owner.pluginId !== replay.plugin)
  ) {
    return "the recorded plugin no longer owns the skill";
  }

  const plugin = `${owner.pluginId}@${owner.marketplace}`;
  if (isRecordedButDisabled(owner.plugin)) {
    return end(`its plugin ${plugin} is disabled`);
  }

  const outcome = routing.startSkillHooks({
    scope: found.scope,
    marketplace: owner.marketplace,
    pluginId: owner.pluginId,
    skill: start.skill,
    resolvedSource: asAbsolutePluginRoot(owner.plugin.resolvedSource),
    hooks: start.hooks,
    cwd: ctx.cwd,
    drops,
    ...(replay === undefined ? {} : { spent: replay.spent }),
  });
  return { scope: found.scope, marketplace: owner.marketplace, plugin: owner.pluginId, outcome };
}

/** The skill hooks of one extension load: the starter and the session start replay. */
export interface SkillHookSession {
  readonly starter: SkillHookStarter;
  readonly sessionStart: (
    event: SessionStartEvent,
    ctx: Pick<ExtensionContext, "cwd" | "isProjectTrusted"> & {
      readonly sessionManager: Pick<ExtensionContext["sessionManager"], "getEntries">;
    },
  ) => Promise<void>;
}

function report(skill: string, reason: string | undefined): void {
  if (reason !== undefined) {
    hookDebugLog(`skill ${skill} starts no hooks: ${reason}`, "skill-hooks");
  }
}

/**
 * Creates the skill hook session, which records each start in the session and
 * replays the live starts on reload. D-RG10-02: Pi restores the session before
 * it discovers extension skills, so replay reads each staged file itself.
 */
export function createSkillHookSession(
  pi: Pick<ExtensionAPI, "appendEntry">,
  routing: Pick<HooksRouting, "startSkillHooks" | "endSkillHooks" | "pluginHookDrops">,
  changes: Pick<HooksRuntime["skillHookChanges"], "listen">,
  dependencies: SkillHookDependencies = DEFAULT_DEPENDENCIES,
): SkillHookSession {
  const starts = new Map<string, SkillIdentity>();

  function record(change: Exclude<SkillHooksEntry, { kind: "boundary" }>): void {
    try {
      if (change.kind !== "removed" || removeSkillStarts(starts, change)) {
        appendSkillHooksEntry(pi, change);
      }
    } catch (error) {
      // OBS-01: the message can name a path, so only the class.
      const failure = error instanceof Error ? error.name : typeof error;
      hookDebugLog(
        `could not record ${change.kind} entry of skill ${change.skill} (${failure})`,
        "skill-hooks",
      );
    }
  }

  changes.listen(record);

  // A refused start may have no current owner. End the recorded owners of
  // this staged skill, including any whose hooks failed to load on replay.
  function endRecordedStarts(scope: Scope, skill: string): void {
    for (const previous of Array.from(starts.values())) {
      if (previous.scope === scope && previous.skill === skill) {
        record({
          kind: "removed",
          scope,
          skill,
          marketplace: previous.marketplace,
          plugin: previous.plugin,
        });
      }
    }
  }

  async function startLive(start: SkillHooksStart, ctx: StarterContext): Promise<StartResult> {
    const found = scopeOf(start, ctx, dependencies);
    if (found === undefined) {
      return "its file lies under no scope's staged skills directory";
    }

    try {
      const result = await startInScope(start, found, ctx, routing, dependencies);
      if (typeof result === "string" || result.outcome.kind !== "registered") {
        endRecordedStarts(found.scope, start.skill);
      }

      return result;
    } catch (error) {
      endRecordedStarts(found.scope, start.skill);
      routing.endSkillHooks(found.scope, start.skill);
      return failedReason(error);
    }
  }

  async function replay(entry: LiveSkillStart, ctx: StarterContext): Promise<void> {
    const { scope, skill } = entry;
    const skipped = scope === "project" ? await skippedProject(ctx) : undefined;
    if (skipped !== undefined) {
      report(skill, skipped);
      return;
    }

    const root = scope === "user" ? dependencies.getAgentDir() : path.join(ctx.cwd, ".pi");
    assertSafeName(skill);
    const directory = stagedResourcesDir(root, "skill");
    const file = path.join(directory, skill, "SKILL.md");
    await assertPathInside(directory, file, "staged skill");
    const { frontmatter } = parseFrontmatter(await dependencies.readFile(file));
    const start = skillHooksStartOf(skill, file, frontmatter);
    if (start === undefined || skillHooksDigest(start.hooks) !== entry.digest) {
      report(skill, "the staged hooks changed");
      return;
    }

    const result = await startInScope(start, { scope, root }, ctx, routing, dependencies, entry);
    if (typeof result === "string") {
      report(skill, result);
    } else {
      report(skill, outcomeReason(start, `${result.plugin}@${result.marketplace}`, result.outcome));
    }
  }

  return {
    starter: {
      async start(start, ctx) {
        if (start === undefined) {
          return;
        }

        try {
          const result = await startLive(start, ctx);
          if (typeof result === "string") {
            report(start.skill, result);
            return;
          }

          const { outcome, ...owner } = result;
          const identity = { ...owner, skill: start.skill };
          if (outcome.kind !== "registered") {
            report(
              start.skill,
              outcomeReason(start, `${owner.plugin}@${owner.marketplace}`, outcome),
            );
            return;
          }

          // The hooks are routed now, so a later removal must find the start
          // even when the append fails.
          starts.set(skillStartKey(identity), identity);
          record({ kind: "started", ...identity, digest: skillHooksDigest(start.hooks) });
        } catch (error) {
          report(start.skill, failedReason(error));
        }
      },
    },
    async sessionStart(event, ctx) {
      // Moving to another branch in /tree keeps the same session and its hook history.
      const entries: readonly SkillHooksEntry[] = skillHooksEntriesSinceBoundary(
        ctx.sessionManager.getEntries(),
      );
      starts.clear();
      if (event.reason !== "reload") {
        if (entries.some((entry) => entry.kind === "started")) {
          appendSkillHooksEntry(pi, { kind: "boundary" });
        }

        return;
      }

      for (const entry of liveSkillStarts(entries)) {
        starts.set(skillStartKey(entry), entry);
        try {
          // eslint-disable-next-line no-await-in-loop -- replay in start order so limits and routing order agree
          await replay(entry, ctx);
        } catch (error) {
          report(entry.skill, failedReason(error));
        }
      }
    },
  };
}
