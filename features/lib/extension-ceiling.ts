/**
 * @fileoverview A Pi extension that stands in for one that limits a session's
 * subagents, such as a plan mode. It registers a capability ceiling with
 * pi-subagents that denies extensions, so pi-subagents loads no extension in
 * a subagent of the session (D-FCH-01). The ceiling is pi-subagents' own, from
 * the package in the optional peer cache.
 */

import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { resolveCompanion } from "./companions.ts";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** The absolute path of the extension that registers the ceiling. */
export const EXTENSION_CEILING_EXTENSION = fileURLToPath(import.meta.url);

// The part of `pi-subagents/capability-ceiling` that the extension calls.
interface CapabilityCeilings {
  readonly registerSubagentCapabilityCeiling: (options: {
    readonly sessionId: string;
    readonly source: string;
    readonly ceiling: { readonly denyExtensions: true };
  }) => { dispose(): void };
}

async function loadCapabilityCeilings(): Promise<CapabilityCeilings> {
  const { root } = await resolveCompanion("pi-subagents");
  const module = createRequire(path.join(root, "package.json")).resolve(
    "pi-subagents/capability-ceiling",
  );
  return (await import(pathToFileURL(module).href)) as CapabilityCeilings;
}

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default async function extensionCeiling(pi: ExtensionAPI): Promise<void> {
  const { registerSubagentCapabilityCeiling } = await loadCapabilityCeilings();
  let ceiling: { dispose(): void } | undefined;
  pi.on("session_start", (_event, ctx) => {
    ceiling = registerSubagentCapabilityCeiling({
      sessionId: ctx.sessionManager.getSessionId(),
      source: "extension-ceiling",
      ceiling: { denyExtensions: true },
    });
  });
  pi.on("session_shutdown", () => {
    ceiling?.dispose();
  });
}
