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

const SESSION = "session-1";

interface Entry {
  readonly id: string;
  readonly path: string;
}

interface Registry {
  readonly resolveRequiredChildExtensions: (sessionId: string) => readonly Entry[];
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

/** The paths that the peer loads in a foreground child of an agent with an extension of its own. */
async function plannedPaths(
  cwd: string,
  agentExtension: string,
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
