import Type from "typebox";
import { Compile } from "typebox/compile";

import { manifestFault } from "./components/plugin.ts";
import { installedManifest, readPluginJson } from "./installed-manifest.ts";

import type { ManifestBoundary } from "./manifest-containment.ts";

/** A monitor starts with the session unless it names a skill. */
export interface PluginMonitor {
  readonly name: string;
  readonly command: string;
  readonly description: string;
  readonly skill?: string;
}

const SKILL_PREFIX = "on-skill-invoke:";
const TEXT = Type.String({ pattern: String.raw`\S` });
const MONITOR = Compile(
  Type.Object(
    {
      name: TEXT,
      command: TEXT,
      description: TEXT,
      when: Type.Optional(
        Type.Union([
          Type.Literal("always"),
          Type.String({ pattern: String.raw`^on-skill-invoke:\S+$` }),
        ]),
      ),
    },
    { additionalProperties: false },
  ),
);

function monitorsOf(entries: unknown): PluginMonitor[] {
  const monitors = new Map<string, PluginMonitor>();
  if (!Array.isArray(entries)) {
    return [];
  }

  for (const entry of entries) {
    if (
      !MONITOR.Check(entry) ||
      monitors.has(entry.name) ||
      entry.command.includes("${user_config.")
    ) {
      continue;
    }

    const { name, command, description, when } = entry;
    const skill = when?.startsWith(SKILL_PREFIX) ? when.slice(SKILL_PREFIX.length) : undefined;
    monitors.set(name, { name, command, description, ...(skill !== undefined && { skill }) });
  }

  return [...monitors.values()];
}

const MANIFEST = Compile(
  Type.Object({
    experimental: Type.Optional(Type.Object({ monitors: Type.Optional(Type.Unknown()) })),
  }),
);

/** Reads the same monitor declarations at resolution and session start. An explicit source replaces the default. */
export async function readMonitors(
  root: string | ManifestBoundary,
  source?: {
    readonly manifest: Readonly<Record<string, unknown>> | null;
    readonly readText: (file: string) => Promise<string | undefined>;
  },
): Promise<readonly PluginMonitor[]> {
  try {
    const manifest = source === undefined ? await installedManifest(root) : (source.manifest ?? {});
    if (!MANIFEST.Check(manifest) || manifestFault(manifest) !== undefined) {
      return [];
    }

    const declared = manifest.experimental?.monitors ?? "./monitors/monitors.json";
    if (typeof declared !== "string") {
      return monitorsOf(declared);
    }

    const pluginRoot = typeof root === "string" ? root : root.pluginRoot;
    return monitorsOf(await readPluginJson(pluginRoot, declared, source?.readText));
  } catch {
    // A damaged or unavailable file must never arm a different monitor.
    return [];
  }
}
