import { statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createLimitCompiler, namedRules } from "../run-settings/limit-rules.ts";

import {
  deleteForkLaunch,
  forkLaunchLoaded,
  readForkLaunch,
  setForkLaunch,
} from "./fork-launch.ts";

import type { HooksRuntime } from "../../bridges/hooks/runtime.ts";
import type { ExtensionContext } from "../../platform/pi-api.ts";

const CHILD_ENTRY = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "fork-child.ts",
);
const INSPECTION = ["read", "grep", "find", "ls"] as const;
const MARKS = Symbol.for("pi-claude-marketplace.fork-launch-loaded.v1");

function snapshot(openLimits: () => readonly string[]): string[] {
  const rules = openLimits();
  if (!Array.isArray(rules)) {
    throw new Error("Missing run limits");
  }

  const copy = Array.from<unknown>(rules);
  if (!copy.every((rule): rule is string => typeof rule === "string" && rule.trim() !== "")) {
    throw new Error("Invalid run limit");
  }

  return copy;
}

// A path rule cannot be represented by a native tool name. Remove every
// tool it can match before the child starts, even if the entry never loads.
function inspectionTools(rules: readonly string[], ctx: ExtensionContext) {
  const { limits } = createLimitCompiler([])(rules, ctx);
  const excluded = new Set<string>();
  for (const limit of limits) {
    if (limit.kind === "tool" || limit.kind === "command") {
      excluded.add(limit.piName);
    } else if (limit.kind === "path" && limit.predicate.kind === "path-tool") {
      for (const name of limit.predicate.piEvents) {
        excluded.add(name);
      }
    }
  }

  return {
    tools: INSPECTION.filter((name) => !excluded.has(name)),
    excludeTools: INSPECTION.filter((name) => excluded.has(name)),
  };
}

/**
 * D-RG13-01: acquire one waiting child's guard from the run open at
 * launch. An uncertain policy or unavailable child entry refuses the check.
 */
export function createAgentGuard(
  openLimits: () => readonly string[],
  {
    slot = globalThis,
    entryExists = () => statSync(CHILD_ENTRY).isFile(),
  }: {
    readonly slot?: object;
    readonly entryExists?: () => boolean;
  } = {},
): NonNullable<HooksRuntime["acquireAgentGuard"]> {
  return (name, ctx) => {
    try {
      const marks: unknown = Reflect.get(slot, MARKS);
      if (!entryExists() || (marks !== undefined && (!(marks instanceof Set) || marks.has(name)))) {
        return undefined;
      }

      const active = snapshot(openLimits);
      const native = inspectionTools(active, ctx);
      // D-RG17-06: the launch holds the rules that `*` stands for and not `*`,
      // under which the child's judge would refuse the result tool too, so the
      // hook would give no verdict.
      const rules = [...new Set([...namedRules(active), "Agent", "Workflow"])];
      if (setForkLaunch(name, { rules }, slot) !== "set") {
        return undefined;
      }

      const registered = readForkLaunch(name, slot);
      if (registered.kind !== "launch") {
        deleteForkLaunch(name, slot);
        return undefined;
      }

      const launch = registered.launch;
      let released = false;
      function ownsLaunch(): boolean {
        const read = readForkLaunch(name, slot);
        return !released && read.kind === "launch" && read.launch === launch;
      }

      return {
        ...native,
        subagentOnlyExtensions: [CHILD_ENTRY],
        current(): boolean {
          try {
            const live = snapshot(openLimits);
            return (
              ownsLaunch() &&
              live.length === active.length &&
              live.every((rule, i) => rule === active[i])
            );
          } catch {
            return false;
          }
        },
        loaded: () => ownsLaunch() && forkLaunchLoaded(name, slot),
        release(): void {
          if (ownsLaunch()) {
            released = true;
            deleteForkLaunch(name, slot);
          }
        },
      };
    } catch {
      return undefined;
    }
  };
}
