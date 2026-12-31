import { readFileSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { isDeepStrictEqual } from "node:util";

import { DefaultPackageManager, parsePiArgs, SettingsManager } from "../../platform/pi-api.ts";
import { terminalSafeHookNotice } from "../../shared/notification-resolve.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  InputEvent,
  ResolvedResource,
} from "../../platform/pi-api.ts";
import type { HookExecResult } from "./exec-result.ts";
import type { ClaudeSessionStartEvent } from "./payloads/session-start.ts";

// A handled input or failed authentication starts no turn, so Pi sends no
// agent_settled. Once the turn starts, wait for Pi to finish it.
const START_WAIT_MS = 10_000;

function nativePaths(
  resources: ResolvedResource[],
  roots: string[],
  kind: "skills" | "prompts",
): string[] {
  const directories = roots.map((root) => join(root, kind) + sep);
  return resources
    .filter(({ enabled, path }) => enabled && directories.some((dir) => path.startsWith(dir)))
    .map(({ path }) => path);
}

/** The outputs that a SessionStart hook leaves for discovery and the first prompt. */
export class SessionOutput {
  private initial: string | undefined = undefined;
  private reload = false;
  private release: (() => void) | undefined = undefined;
  private timer: ReturnType<typeof setTimeout> | undefined = undefined;

  settled(): void {
    clearTimeout(this.timer);
    this.release?.();
    this.release = undefined;
  }

  record(
    event: ClaudeSessionStartEvent,
    outcomes: readonly HookExecResult[],
    pi: Pick<ExtensionAPI, "setSessionName"> | undefined,
  ): void {
    this.reload ||= outcomes.some((outcome) => outcome.reloadSkills);
    if (event.newPluginsOnly || event.source === "clear" || event.source === "compact") {
      return;
    }

    const title = outcomes.find((outcome) => outcome.sessionTitle)?.sessionTitle;
    if (title && pi) {
      pi.setSessionName(terminalSafeHookNotice(title));
    }

    this.initial ??= outcomes.find((outcome) => outcome.initialUserMessage)?.initialUserMessage;
  }

  // fallow-ignore-next-line unused-class-member -- index.ts calls this through the injected runtime in resources_discover.
  async discover(
    pi: Pick<ExtensionAPI, "getSettings">,
    user: Pick<ScopedLocations, "scopeRoot">,
    project?: Pick<ScopedLocations, "scopeRoot" | "cwd">,
    args = process.argv.slice(2),
  ): Promise<{ skillPaths: string[]; promptPaths: string[] }> {
    if (!this.reload) {
      return { skillPaths: [], promptPaths: [] };
    }

    this.reload = false;
    // Pi exposes only merged settings. Read each scope without taking a
    // filesystem lock, and skip a refresh when its selection is uncertain.
    const options = { projectTrusted: project !== undefined };
    const disk = SettingsManager.fromStorage(
      {
        withLock(scope, read) {
          const root = scope === "project" && project ? project.scopeRoot : user.scopeRoot;
          const file = join(root, "settings.json");
          read(statSync(file, { throwIfNoEntry: false }) ? readFileSync(file, "utf8") : undefined);
        },
      },
      options,
    );
    if (disk.drainErrors().length > 0) {
      return { skillPaths: [], promptPaths: [] };
    }

    // Pi applies both positive and negative patterns within each scope.
    // Give the resolver only local selections, never package sources.
    const personal = disk.getGlobalSettings();
    const local = disk.getProjectSettings();
    const settingsManager = SettingsManager.inMemory(
      {
        skills: personal.skills ?? [],
        prompts: personal.prompts ?? [],
      },
      options,
    );
    const roots = [user.scopeRoot];
    if (project) {
      roots.push(project.scopeRoot);
      settingsManager.setProjectSkillPaths(local.skills ?? []);
      settingsManager.setProjectPromptTemplatePaths(local.prompts ?? []);
    }

    const manager = new DefaultPackageManager({
      cwd: project?.cwd ?? user.scopeRoot,
      agentDir: user.scopeRoot,
      settingsManager,
    });
    const { skills, prompts } = await manager.resolve();
    const { noSkills, noPromptTemplates } = parsePiArgs(args);
    const effective = pi.getSettings();
    const stored = disk.getSettings();
    return {
      skillPaths:
        noSkills || !isDeepStrictEqual(stored.skills, effective.skills)
          ? []
          : nativePaths(skills, roots, "skills"),
      promptPaths:
        noPromptTemplates || !isDeepStrictEqual(stored.prompts, effective.prompts)
          ? []
          : nativePaths(prompts, roots, "prompts"),
    };
  }

  // A load alone must stay offline. Pi sends the user's input as soon as
  // this handler returns, so wait here for the hook's turn to finish.
  async beforeInput(
    event: InputEvent,
    ctx: Pick<ExtensionContext, "mode" | "isIdle">,
    pi: Pick<ExtensionAPI, "sendUserMessage">,
  ): Promise<void> {
    if (!this.initial || event.source === "extension" || ctx.mode === "tui" || !ctx.isIdle()) {
      return;
    }

    const message = this.initial;
    this.initial = undefined;
    const wait = new Promise<void>((resolve) => {
      this.release = resolve;
    });
    // Pi becomes busy before compaction and before_agent_start. Either can
    // outlast this check or fail without a turn_start or agent_settled.
    const checkIdle = (): void => {
      if (ctx.isIdle()) {
        this.settled();
      } else {
        this.timer = setTimeout(checkIdle, START_WAIT_MS);
      }
    };

    this.timer = setTimeout(checkIdle, START_WAIT_MS);
    try {
      pi.sendUserMessage(message);
      await wait;
    } finally {
      this.settled();
    }
  }

  started(): void {
    clearTimeout(this.timer);
  }

  close(): void {
    this.initial = undefined;
    this.reload = false;
    this.settled();
  }
}
