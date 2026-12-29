/**
 * @fileoverview The session that the tests of the MCP session steps seed: a
 * hermetic home with the local marketplace `mp` and its plugin `demo`, and the
 * writers of its install records and its manifest.
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { mock, when } from "strong-mock";

import { STATE_SCHEMA_VERSION } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithSoftDeps } from "../../shared/notification-run-seeds.ts";

import type { PluginInstallRecord } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type {
  ActiveMcpImplementation,
  ExtensionContext,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { HermeticEnvironment } from "../../platform/hermetic-environment.ts";
import type { TestContext } from "node:test";

export type ScopeName = "user" | "project";

/** A stdio server whose argument and `env` name variables. */
export const STUB_SERVER = {
  command: "node",
  args: ["${CLAUDE_PLUGIN_ROOT}/server.js"],
  env: { TOKEN: "${PI_CM_STEP_TOKEN}" },
};

/** A run whose snapshot names `mcpImplementation` as the active one. */
export function runOf(mcpImplementation: ActiveMcpImplementation): NotificationRun {
  return runWithSoftDeps({
    piSubagentsLoaded: false,
    mcpImplementation,
    workflowEngineLoaded: false,
  });
}

/** The enabled record of a plugin at `resolvedSource` that declares `servers`. */
export function installRecord(
  resolvedSource: string,
  servers: PluginInstallRecord["mcpServerConfigs"] = [{ name: "stub", config: STUB_SERVER }],
): PluginInstallRecord {
  return {
    version: "1.0.0",
    resolvedSource,
    compatibility: { installable: true, notes: [], supported: ["mcpServers"], unsupported: [] },
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-11-04T00:00:00.000Z",
    updatedAt: "2026-11-04T00:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: servers,
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
  };
}

/** A session with the local marketplace `mp` under `{root}/marketplaces/mp`, holding `demo`. */
export interface Session {
  readonly environment: HermeticEnvironment;
  readonly marketplaceRoot: string;
  readonly pluginRoot: string;
  readonly roots: Readonly<Record<ScopeName, string>>;
}

/** Seeds the session, with `PI_CM_STEP_TOKEN` set in Pi's environment for the test. */
export async function session(t: TestContext): Promise<Session> {
  const environment = await createHermeticEnvironment(t, "mcp-session-records-");
  const hadToken = Object.hasOwn(process.env, "PI_CM_STEP_TOKEN");
  const previousToken = process.env.PI_CM_STEP_TOKEN;
  t.after(() => {
    if (hadToken) {
      process.env.PI_CM_STEP_TOKEN = previousToken;
    } else {
      delete process.env.PI_CM_STEP_TOKEN;
    }
  });
  process.env.PI_CM_STEP_TOKEN = "t$1";
  const marketplaceRoot = path.join(environment.root, "marketplaces", "mp");
  const pluginRoot = path.join(marketplaceRoot, "plugins", "demo");
  await mkdir(pluginRoot, { recursive: true });
  return {
    environment,
    marketplaceRoot,
    pluginRoot,
    roots: {
      user: path.join(environment.agentDir, "pi-claude-marketplace"),
      project: path.join(environment.cwd, ".pi", "pi-claude-marketplace"),
    },
  };
}

/** Writes `document` as JSON, and makes its folder. */
export async function writeJson(filePath: string, document: unknown): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(document));
}

/** The marketplace record of `mp`: the local marketplace unless a test names another. */
export interface MarketplaceShape {
  readonly source: unknown;
  readonly marketplaceRoot: string;
}

/** Writes the state file of `scope`, whose marketplace `mp` lists `plugins`. */
export async function writeState(
  fixture: Session,
  scope: ScopeName,
  plugins: Readonly<Record<string, PluginInstallRecord>>,
  shape: MarketplaceShape = {
    source: { kind: "path", raw: fixture.marketplaceRoot },
    marketplaceRoot: fixture.marketplaceRoot,
  },
): Promise<void> {
  const { marketplaceRoot } = shape;
  await writeJson(path.join(fixture.roots[scope], "state.json"), {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: {
        name: "mp",
        scope,
        source: shape.source,
        addedFromCwd: fixture.environment.cwd,
        manifestPath: path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
        marketplaceRoot,
        lastSuccessfulManifest: JSON.stringify({ name: "mp", plugins: [] }),
        plugins,
      },
    },
  });
}

/** Writes the marketplace manifest of `mp`, listing `plugins`. */
export async function writeManifest(
  fixture: Session,
  plugins: readonly Readonly<Record<string, unknown>>[],
): Promise<void> {
  await writeJson(path.join(fixture.marketplaceRoot, ".claude-plugin", "marketplace.json"), {
    name: "mp",
    plugins,
  });
}

/** The data folder of the plugin `demo` in `scope`. */
export function dataDir(fixture: Session, scope: ScopeName): string {
  return path.join(fixture.roots[scope], "data", "mp", "demo");
}

/** A context that is asked once for its folder and once for the project's trust. */
export function sessionContext(fixture: Session, trusted: boolean): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
  when(() => ctx.cwd).thenReturn(fixture.environment.cwd);
  when(() => ctx.isProjectTrusted()).thenReturn(trusted);
  return ctx;
}
