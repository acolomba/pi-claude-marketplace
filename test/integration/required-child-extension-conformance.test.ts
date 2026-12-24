// test/integration/required-child-extension-conformance.test.ts
//
// Peer conformance (ITSCOPE-01). pi-subagents does not document the registry
// that the adapter writes, and a scenario would show a changed shape only as
// a child without hooks. These cases read the registry with the peer's own
// functions, so a changed shape fails here (D-FCH-01).

import assert from "node:assert/strict";
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { createRequiredChildExtension } from "../../extensions/pi-claude-marketplace/platform/required-child-extensions.ts";

import { importPeerModule } from "./optional-peer.ts";
import { findPiSubagentsPackage } from "./pi-subagents-peer.ts";

import type { TestContext } from "node:test";

const REGISTRY = Symbol.for("pi-subagents.required-child-extensions.v1");

const CEILINGS = Symbol.for("pi-subagents.capability-ceiling.v1");

const SESSION = "session-1";

interface Entry {
  readonly id: string;
  readonly path: string;
}

interface Registry {
  readonly registerRequiredChildExtensions: (input: {
    readonly sessionId: string;
    readonly extensions: readonly Entry[];
  }) => { readonly dispose: () => void };
  readonly resolveRequiredChildExtensions: (sessionId: string) => readonly Entry[];
}

interface Ceilings {
  readonly registerSubagentCapabilityCeiling: (options: {
    readonly sessionId: string;
    readonly source: string;
    readonly ceiling: { readonly denyExtensions: boolean };
  }) => { readonly dispose: () => void };
  readonly resolveCurrentSubagentCapabilityCeiling: (sessionId: string) => unknown;
}

interface Planner {
  readonly buildInProcessChildLaunch: (input: object) => {
    readonly session: { readonly extensionPaths: readonly string[] };
  };
}

/** Puts back what `globalThis` holds under the peer's symbol when the case ends. */
function keepGlobal(t: TestContext, key: symbol): void {
  const before = Object.getOwnPropertyDescriptor(globalThis, key);
  Reflect.deleteProperty(globalThis, key);
  t.after(() => {
    Reflect.deleteProperty(globalThis, key);
    if (before !== undefined) {
      Object.defineProperty(globalThis, key, before);
    }
  });
}

/** A folder with the named extension files, by their real paths. */
async function extensionFiles<Name extends string>(
  t: TestContext,
  names: readonly Name[],
): Promise<{ readonly cwd: string; readonly files: Readonly<Record<Name, string>> }> {
  const cwd = await realpath(await mkdtemp(path.join(tmpdir(), "required-extension-")));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const files = Object.fromEntries(
    names.map((name) => [name, path.join(cwd, `${name}.ts`)]),
  ) as Record<Name, string>;
  await Promise.all(
    names.map((name) => writeFile(files[name], "export default () => undefined;\n")),
  );
  return { cwd, files };
}

async function loadRegistry(): Promise<Registry> {
  return importPeerModule<Registry>(
    await findPiSubagentsPackage(),
    "src",
    "shared",
    "required-child-extensions.js",
  );
}

async function loadCeilings(): Promise<Ceilings> {
  return importPeerModule<Ceilings>(
    await findPiSubagentsPackage(),
    "src",
    "runs",
    "shared",
    "capability-ceiling.js",
  );
}

/**
 * The paths that the peer loads in a foreground child of an agent with an
 * extension of its own, under the ceiling that holds for the session.
 */
async function plannedPaths(
  cwd: string,
  agentExtension: string,
  capabilityCeiling: (sessionId: string) => unknown = () => undefined,
): Promise<(sessionId: string) => readonly string[]> {
  const planner = await importPeerModule<Planner>(
    await findPiSubagentsPackage(),
    "src",
    "runs",
    "shared",
    "child-launch.js",
  );
  return (sessionId) =>
    planner.buildInProcessChildLaunch({
      host: "parent",
      cwd,
      childAgentName: "helper",
      childIndex: 0,
      sessionEnabled: false,
      parentSessionId: sessionId,
      extensions: [agentExtension],
      capabilityCeiling: capabilityCeiling(sessionId),
      systemPrompt: "Inspect",
    }).session.extensionPaths;
}

test("D-FCH-01: pi-subagents loads the entry after the agent's own extension, in that session only", async (t) => {
  // arrange
  keepGlobal(t, REGISTRY);
  const { cwd, files } = await extensionFiles(t, ["entry", "agent"]);
  const registry = await loadRegistry();
  const planned = await plannedPaths(cwd, files.agent);
  const extension = createRequiredChildExtension({ id: "demo-host", path: files.entry });

  // act
  extension.refresh(SESSION);

  // assert
  assert.deepStrictEqual(registry.resolveRequiredChildExtensions(SESSION), [
    { id: "demo-host", path: files.entry },
  ]);
  assert.deepStrictEqual(registry.resolveRequiredChildExtensions("session-2"), []);
  assert.deepStrictEqual(planned(SESSION), [files.agent, files.entry]);
  assert.deepStrictEqual(planned("session-2"), [files.agent]);
});

test("FCH-07: pi-subagents refuses a launch with the entry under a denying ceiling and plans it after a refresh", async (t) => {
  // arrange
  keepGlobal(t, REGISTRY);
  keepGlobal(t, CEILINGS);
  const { cwd, files } = await extensionFiles(t, ["entry", "agent"]);
  const ceilings = await loadCeilings();
  const planned = await plannedPaths(cwd, files.agent, (sessionId) =>
    ceilings.resolveCurrentSubagentCapabilityCeiling(sessionId),
  );
  const extension = createRequiredChildExtension({ id: "demo-host", path: files.entry });
  extension.refresh(SESSION);
  const ceiling = ceilings.registerSubagentCapabilityCeiling({
    sessionId: SESSION,
    source: "probe",
    ceiling: { denyExtensions: true },
  });
  assert.throws(() => planned(SESSION), {
    message: "Capability ceiling from probe denies extensions but this host requires: demo-host.",
  });

  // act
  extension.refresh(SESSION);
  const denied = planned(SESSION);
  ceiling.dispose();
  extension.refresh(SESSION);
  const allowed = planned(SESSION);

  // assert
  assert.deepStrictEqual(denied, []);
  assert.deepStrictEqual(allowed, [files.agent, files.entry]);
});

test("D-FCH-01: another host's own registration stays valid beside the entry and after it", async (t) => {
  // arrange
  keepGlobal(t, REGISTRY);
  const { files } = await extensionFiles(t, ["entry", "other"]);
  const registry = await loadRegistry();
  const other = { id: "other-host", path: files.other };
  const registration = registry.registerRequiredChildExtensions({
    sessionId: SESSION,
    extensions: [other],
  });
  const extension = createRequiredChildExtension({ id: "demo-host", path: files.entry });

  // act
  extension.refresh(SESSION);
  const beside = registry.resolveRequiredChildExtensions(SESSION);
  extension.withdraw();
  const after = registry.resolveRequiredChildExtensions(SESSION);
  registration.dispose();
  const disposed = registry.resolveRequiredChildExtensions(SESSION);

  // assert
  assert.deepStrictEqual(beside, [other, { id: "demo-host", path: files.entry }]);
  assert.deepStrictEqual(after, [other]);
  assert.deepStrictEqual(disposed, []);
});
