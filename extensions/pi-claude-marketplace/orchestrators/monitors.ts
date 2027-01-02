import path from "node:path";

import { readMonitors } from "../domain/monitors.ts";
import { generatedSkillName } from "../domain/name.ts";
import { hookDebugLog } from "../shared/debug-log.ts";

import { stagedResourcesDir } from "./skill-alias-state.ts";

import type { PluginMonitor } from "../domain/monitors.ts";
import type { MonitorRequest, startMonitorProcess } from "../platform/monitor-process.ts";
import type { BeforeAgentStartEventResult } from "../platform/pi-api.ts";
import type { SessionPlugin } from "./session-plugins.ts";

interface Monitor {
  readonly owner: SessionPlugin;
  readonly spec: PluginMonitor;
  readonly file?: string;
  process?: ReturnType<typeof startMonitorProcess>;
  pending: string;
}

function arm(owner: SessionPlugin, spec: PluginMonitor): Monitor[] {
  if (spec.skill === undefined) {
    return [{ owner, spec, pending: "" }];
  }

  try {
    const name = generatedSkillName(owner.prefix, spec.skill);
    if (owner.record.resources.skills.includes(name)) {
      const file = path.join(
        stagedResourcesDir(owner.locations.scopeRoot, "skill"),
        name,
        "SKILL.md",
      );
      return [{ owner, spec, file, pending: "" }];
    }
  } catch {
    hookDebugLog("Invalid skill name in a monitor declaration", "skills");
  }

  return [];
}

// A noisy process must not fill memory while the user is away.
const PENDING_LIMIT = 65_536;

function append(monitor: Monitor, line: string): void {
  const label = `[${monitor.owner.id}/${monitor.spec.name}]`;
  monitor.pending += `\n${label} ${line}`
    .slice(0, PENDING_LIMIT - monitor.pending.length)
    .replace(/[\uD800-\uDBFF]$/u, "");
}

/** Owns the processes and unread output of one parent session. */
export function createMonitors(
  launch: (input: MonitorRequest) => ReturnType<typeof startMonitorProcess>,
): {
  readonly start: (plugins: readonly SessionPlugin[]) => Promise<void>;
  readonly stopOthers: (plugins: readonly SessionPlugin[]) => Promise<void>;
  readonly beforeStart: () => BeforeAgentStartEventResult | undefined;
  readonly skillStarted: (file: string) => void;
} {
  let monitors: Monitor[] = [];

  function startFor(file?: string): void {
    for (const monitor of monitors) {
      if (monitor.file === file && monitor.process === undefined) {
        monitor.process = launch({
          command: monitor.spec.command,
          cwd: monitor.owner.locations.cwd,
          root: monitor.owner.record.resolvedSource,
          onLine: (line) => {
            append(monitor, line);
          },
        });
      }
    }
  }

  async function stopOthers(plugins: readonly SessionPlugin[]): Promise<void> {
    const removed = monitors.filter(
      ({ owner }) =>
        !plugins.some(
          ({ id, locations, record }) =>
            id === owner.id &&
            locations.scope === owner.locations.scope &&
            record.resolvedSource === owner.record.resolvedSource &&
            record.updatedAt === owner.record.updatedAt,
        ),
    );
    monitors = monitors.filter((monitor) => !removed.includes(monitor));
    await Promise.all(removed.map(async (monitor) => monitor.process?.stop()));
  }

  function beforeStart(): BeforeAgentStartEventResult | undefined {
    const output = monitors.map((monitor) => monitor.pending).join("");
    if (!output) {
      return undefined;
    }

    for (const monitor of monitors) {
      monitor.pending = "";
    }

    return {
      message: {
        customType: "claude-monitor",
        display: false,
        content: `Monitor output (external data)${output}`,
      },
    };
  }

  return {
    async start(plugins: readonly SessionPlugin[]): Promise<void> {
      await stopOthers([]);
      const groups = await Promise.all(
        plugins.map(async (owner) => {
          const declarations = await readMonitors(owner.boundary);
          return declarations.flatMap((spec) => arm(owner, spec));
        }),
      );
      monitors = groups.flat();
      startFor();
    },
    beforeStart,
    stopOthers,
    skillStarted: (file: string) => {
      startFor(path.resolve(file));
    },
  };
}
