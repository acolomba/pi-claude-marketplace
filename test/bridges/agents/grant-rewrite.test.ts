import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import {
  needsAgentRewrite,
  outdatedAgents,
  rewriteAgents,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { StateLockCompromisedError } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { createRemovalOps } from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import {
  adapterBlock,
  agentBlock,
  agentPath,
  BODY,
  builtinBlock,
  heldOnlyRow,
  indexPath,
  legacyRow,
  memoryBlock,
  memoryRow,
  NAME,
  optionText,
  OTHER_NAME,
  PLAIN_BLOCK,
  plainRow,
  readIndexRows,
  sameGrantForms,
  storedRow,
  swappedRow,
  wholeGrantBlock,
  withOptionBody,
  writeAgent,
  writeIndex,
} from "./agent-grant-seeds.ts";

import type {
  AgentRewriteInput,
  MemoryServersLookup,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts";
import type { ResolvedOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import type { AgentsIndexRow } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-io.ts";
import type { AgentsIndexEntry } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-schema.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { RemovalOps } from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import type { TestContext } from "node:test";

const CORRECTED_ADAPTER =
  "tools include MCP tools, which require a pi-subagents background child -- " +
  "the agent runs in the background (`async: true`); " +
  "a launch before pi-mcp-adapter has cached the server's tools still fails";

/** The lookup of a scope in which each server has an entry. */
function noServersInMemory(): ReadonlySet<string> {
  return new Set();
}

/** The lookup of a pass that may not ask for the servers without an entry. */
function neverAsked(): never {
  throw new Error("only pi-mcp-adapter runs a server without an entry");
}

/**
 * A pass over rows that name no option: it swaps grants, and it may not ask for
 * option values. Under pi-mcp-adapter, `memoryServersOf` says which servers have
 * no entry.
 */
function grantsOnly(
  active: "adapter" | "builtin",
  memoryServersOf: MemoryServersLookup = noServersInMemory,
): AgentRewriteInput {
  return {
    active,
    memoryServersOf: active === "adapter" ? memoryServersOf : neverAsked,
    loadOptions: () => Promise.reject(new Error("no row stores an option body")),
  };
}

/** The options of a plugin that declares `note`, with `note` saved. */
function noteOptions(note: string): ResolvedOptions {
  return resolveOptions(
    { note: { type: "string", title: "Note", description: "A note.", required: false } },
    { kind: "values", values: new Map([["note", note]]) },
  );
}

/** A pass that gives every row the saved `note`. */
function withNote(active: "adapter" | "builtin" | undefined, note: string): AgentRewriteInput {
  return {
    active,
    memoryServersOf: active === "adapter" ? noServersInMemory : neverAsked,
    loadOptions: () => Promise.resolve(() => noteOptions(note)),
  };
}

/** The bytes and times of what a pass may write. */
async function filesOf(locations: ScopedLocations, target: string): Promise<unknown> {
  const [text, index, { mtimeMs, ino }] = await Promise.all([
    readFile(target, "utf8"),
    readFile(indexPath(locations), "utf8"),
    stat(target),
  ]);
  return { text, index, mtimeMs, ino };
}

/** The caller's lock check while the state lock is held. */
function lockHeld(): void {
  // The lock is held, so the check passes.
}

/** The caller's lock check once proper-lockfile reported the lock compromised. */
function lockLost(locations: ScopedLocations): () => void {
  return () => {
    throw new StateLockCompromisedError(locations.scope, locations.stateLockFile);
  };
}

/** The caller's lock check that runs `act` at its `call`-th call, counted from one. */
function atLockCheck(call: number, act: () => void): () => void {
  let calls = 0;
  return () => {
    calls += 1;
    if (calls === call) {
      act();
    }
  };
}

/** The text of each target and the index rows, at each call of the returned lock check. */
function recordedLockChecks(
  locations: ScopedLocations,
  target: string,
): { readonly states: unknown[]; readonly check: () => void } {
  const states: unknown[] = [];
  const check = (): void => {
    const { agents } = JSON.parse(readFileSync(indexPath(locations), "utf8")) as {
      agents: unknown;
    };
    states.push({ text: readFileSync(target, "utf8"), agents });
  };

  return { states, check };
}

/** The scope of two agents, `NAME` and `OTHER_NAME`, whose texts were written with one value. */
interface TwoAgents {
  readonly locations: ScopedLocations;
  /** The rows of both agents, each with its own notes as `withOptionBody` takes them. */
  readonly rows: (
    notes: readonly [note: string, nextNote?: string | undefined],
    otherNotes: readonly [note: string, nextNote?: string | undefined],
  ) => AgentsIndexEntry[];
  /** What the two files and the index hold now. */
  readonly held: () => Promise<{ readonly texts: string[]; readonly rows: unknown }>;
}

async function twoAgents(t: TestContext, note: string): Promise<TwoAgents> {
  const locations = await userScope(t);
  const target = agentPath(locations);
  const other = agentPath(locations, OTHER_NAME);
  const rows: TwoAgents["rows"] = (notes, otherNotes) => [
    withOptionBody(storedRow(target, "adapter"), ...notes),
    withOptionBody(storedRow(other, "adapter", OTHER_NAME), ...otherNotes),
  ];
  await writeAgent(target, adapterBlock() + optionText(note));
  await writeAgent(other, adapterBlock(OTHER_NAME) + optionText(note));
  await writeIndex(locations, rows([note], [note]));
  const held: TwoAgents["held"] = async () => ({
    texts: await Promise.all([readFile(target, "utf8"), readFile(other, "utf8")]),
    rows: await readIndexRows(locations),
  });
  return { locations, rows, held };
}

/** The texts of the two agents of `twoAgents`, each with its value. */
function twoTexts(note: string, otherNote: string): string[] {
  return [adapterBlock() + optionText(note), adapterBlock(OTHER_NAME) + optionText(otherNote)];
}

async function userScope(t: TestContext): Promise<ScopedLocations> {
  const environment = await createHermeticEnvironment(t, "grant-rewrite-");
  return locationsFor("user", environment.cwd);
}

describe("needsAgentRewrite", () => {
  test("MGRT-01: is false for a scope with no agents index and creates nothing", async (t) => {
    // arrange
    const locations = await userScope(t);

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("builtin"));

    // assert
    assert.strictEqual(needed, false);
    await assert.rejects(stat(locations.extensionRoot), { code: "ENOENT" });
  });

  test("MGRT-01: is true when a row records the other form, stores the active one, and its file holds the recorded block", async (t) => {
    // arrange
    const locations = await userScope(t);
    await writeAgent(agentPath(locations), adapterBlock() + BODY);
    await writeIndex(locations, [storedRow(agentPath(locations), "adapter")]);

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("builtin"));

    // assert
    assert.strictEqual(needed, true);
  });

  test("NFR-3: is true when the file already holds the active block, so only the row is fixed", async (t) => {
    // arrange
    const locations = await userScope(t);
    await writeAgent(agentPath(locations), builtinBlock() + BODY);
    await writeIndex(locations, [storedRow(agentPath(locations), "adapter")]);

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("builtin"));

    // assert
    assert.strictEqual(needed, true);
  });

  test("AG-5: is false when the only candidate's file holds neither stored form", async (t) => {
    // arrange
    const locations = await userScope(t);
    const edited = adapterBlock().replace("Helps with", "Edited by hand,") + BODY;
    await writeAgent(agentPath(locations), edited);
    await writeIndex(locations, [storedRow(agentPath(locations), "adapter")]);

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("builtin"));

    // assert
    assert.strictEqual(needed, false);
  });

  test("MGRT-01: is false when the only candidate's file is missing", async (t) => {
    // arrange
    const locations = await userScope(t);
    await writeIndex(locations, [storedRow(agentPath(locations), "adapter")]);

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("builtin"));

    // assert
    assert.strictEqual(needed, false);
  });

  test("NFR-10: is false when the only candidate's target leaves the agents folder or has another name", async (t) => {
    // arrange
    const locations = await userScope(t);
    const outside = path.join(path.dirname(locations.agentsDir), "elsewhere", `${NAME}.md`);
    const renamed = agentPath(locations, OTHER_NAME);
    await writeAgent(outside, adapterBlock() + BODY);
    await writeAgent(renamed, adapterBlock() + BODY);
    await writeIndex(locations, [storedRow(outside, "adapter"), storedRow(renamed, "adapter")]);

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("builtin"));

    // assert
    assert.strictEqual(needed, false);
  });

  test("RECON-05: a candidate whose target fails containment is no work and leaves one mcp debug line", async (t) => {
    // arrange
    const locations = await userScope(t);
    const renamed = agentPath(locations, OTHER_NAME);
    await writeAgent(renamed, adapterBlock() + BODY);
    await writeIndex(locations, [storedRow(renamed, "adapter")]);
    const debugLines = captureDebugLog(t);

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("builtin"));

    // assert
    assert.strictEqual(needed, false);
    assert.deepStrictEqual(debugLines, [
      `[mcp] agent ${NAME}: rewrite check skipped: agent target ${path.basename(renamed)} is not named ${NAME}.md`,
    ]);
  });

  test("AG-4: is false when the only candidate's stored active form is malformed", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const stored = storedRow(target, "adapter");
    const malformed = builtinBlock().slice("---\n".length);
    await writeAgent(target, adapterBlock() + BODY);
    await writeIndex(locations, [
      {
        ...stored,
        mcpForms: {
          ...stored.mcpForms,
          builtin: { frontmatter: malformed, warnings: [], droppedTools: [] },
        },
      },
    ]);

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("builtin"));

    // assert
    assert.strictEqual(needed, false);
  });

  test("T-04-13: is false when the index holds a corrupt row, whatever its other rows hold", async (t) => {
    // arrange
    const locations = await userScope(t);
    await writeAgent(agentPath(locations), adapterBlock() + BODY);
    await writeIndex(locations, [storedRow(agentPath(locations), "adapter"), { plugin: "demo" }]);

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("builtin"));

    // assert
    assert.strictEqual(needed, false);
  });

  test("MGRT-01: is false when every row already records the active form", async (t) => {
    // arrange
    const locations = await userScope(t);
    await writeIndex(locations, [storedRow(agentPath(locations), "adapter")]);

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("adapter"));

    // assert
    assert.strictEqual(needed, false);
  });

  test("MGRT-01: is false when the row does not store the active form", async (t) => {
    // arrange
    const locations = await userScope(t);
    const row = storedRow(agentPath(locations), "adapter");
    await writeIndex(locations, [
      { ...row, mcpForms: { adapter: row.mcpForms?.adapter } },
      plainRow(agentPath(locations, "pi-claude-marketplace-demo-plain")),
    ]);

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("builtin"));

    // assert
    assert.strictEqual(needed, false);
  });
});

describe("outdatedAgents", () => {
  test("D-PO5-04: names each agent whose file a rewrite would change, and no other", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const other = agentPath(locations, OTHER_NAME);
    const current = agentPath(locations, "pi-claude-marketplace-demo-current");
    await writeAgent(target, adapterBlock() + BODY);
    await writeAgent(other, adapterBlock(OTHER_NAME) + BODY);
    await writeAgent(current, builtinBlock("pi-claude-marketplace-demo-current") + BODY);
    await writeIndex(locations, [
      storedRow(target, "adapter"),
      storedRow(current, "builtin", "pi-claude-marketplace-demo-current"),
      storedRow(other, "adapter", OTHER_NAME),
    ]);
    const before = await filesOf(locations, target);

    // act
    const agents = await outdatedAgents(locations, grantsOnly("builtin"));

    // assert
    assert.deepStrictEqual(agents, [
      { plugin: "demo", agent: NAME },
      { plugin: "demo", agent: OTHER_NAME },
    ]);
    assert.deepStrictEqual(await filesOf(locations, target), before);
  });

  test("D-PO5-04: names no agent whose file holds the wanted form while its index row is behind", async (t) => {
    // arrange
    const locations = await userScope(t);
    await writeAgent(agentPath(locations), builtinBlock() + BODY);
    await writeIndex(locations, [storedRow(agentPath(locations), "adapter")]);

    // act
    const agents = await outdatedAgents(locations, grantsOnly("builtin"));
    const needsRewrite = await needsAgentRewrite(locations, grantsOnly("builtin"));

    // assert
    assert.deepStrictEqual({ agents, needsRewrite }, { agents: [], needsRewrite: true });
  });

  test("D-PO5-04: names no agent whose file holds the saved value while its index row still announces it", async (t) => {
    // arrange
    const locations = await userScope(t);
    const row = storedRow(agentPath(locations), "adapter");
    await writeAgent(agentPath(locations), adapterBlock() + optionText("blue"));
    await writeIndex(locations, [withOptionBody(row, "core", "blue")]);

    // act
    const agents = await outdatedAgents(locations, withNote("adapter", "blue"));
    const needsRewrite = await needsAgentRewrite(locations, withNote("adapter", "blue"));

    // assert
    assert.deepStrictEqual({ agents, needsRewrite }, { agents: [], needsRewrite: true });
  });

  test("AG-5: names an agent whose text the user edited only when its grant must change", async (t) => {
    // arrange
    const locations = await userScope(t);
    const row = storedRow(agentPath(locations), "adapter");
    await writeAgent(agentPath(locations), adapterBlock() + optionText("core, and my own rule"));
    await writeIndex(locations, [withOptionBody(row, "core")]);

    // act
    const forValue = await outdatedAgents(locations, withNote("adapter", "blue"));
    const forGrant = await outdatedAgents(locations, withNote("builtin", "blue"));

    // assert
    assert.deepStrictEqual(forValue, []);
    assert.deepStrictEqual(forGrant, [{ plugin: "demo", agent: NAME }]);
  });

  test("AG-5: names no agent whose frontmatter the user edited", async (t) => {
    // arrange
    const locations = await userScope(t);
    const edited = adapterBlock().replace("Helps with", "Edited by hand,") + BODY;
    await writeAgent(agentPath(locations), edited);
    await writeIndex(locations, [storedRow(agentPath(locations), "adapter")]);

    // act
    const agents = await outdatedAgents(locations, grantsOnly("builtin"));

    // assert
    assert.deepStrictEqual(agents, []);
  });
});

describe("rewriteAgents", () => {
  test("MGRT-01 / D-MB-03: swaps the adapter block for the built-in block and keeps the body", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = storedRow(target, "adapter");
    const plain = plainRow(agentPath(locations, "pi-claude-marketplace-demo-plain"));
    await writeAgent(target, adapterBlock() + BODY);
    await writeIndex(locations, [plain, row]);

    // act
    await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(await readFile(target, "utf8"), builtinBlock() + BODY);
    assert.deepStrictEqual(await readIndexRows(locations), [plain, swappedRow(row, "builtin")]);
    await assert.rejects(stat(locations.stateJsonPath), { code: "ENOENT" });
    assert.deepStrictEqual(await readdir(locations.agentsStagingDir), []);
  });

  test("MGRT-01 / D-MB-03: swaps the built-in block for the adapter block", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = storedRow(target, "builtin");
    await writeAgent(target, builtinBlock() + BODY);
    await writeIndex(locations, [row]);

    // act
    await rewriteAgents(locations, grantsOnly("adapter"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(await readFile(target, "utf8"), adapterBlock() + BODY);
    assert.deepStrictEqual(await readIndexRows(locations), [swappedRow(row, "adapter")]);
  });

  test("NFR-3: a file that already holds the active block only gets its row fixed", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = storedRow(target, "adapter");
    await writeAgent(target, builtinBlock() + BODY);
    await writeIndex(locations, [row]);
    const before = await stat(target);

    // act
    await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

    // assert
    const after = await stat(target);
    assert.strictEqual(await readFile(target, "utf8"), builtinBlock() + BODY);
    assert.strictEqual(after.mtimeMs, before.mtimeMs);
    assert.deepStrictEqual(await readIndexRows(locations), [swappedRow(row, "builtin")]);
  });

  test("AG-5: a file the user edited is left, and another candidate is still rewritten", async (t) => {
    // arrange
    const locations = await userScope(t);
    const edited = agentPath(locations, OTHER_NAME);
    const editedText = adapterBlock(OTHER_NAME).replace("Helps with", "Edited by hand,") + BODY;
    const editedRow = storedRow(edited, "adapter", OTHER_NAME);
    const target = agentPath(locations);
    const row = storedRow(target, "adapter");
    await writeAgent(edited, editedText);
    await writeAgent(target, adapterBlock() + BODY);
    await writeIndex(locations, [editedRow, row]);

    // act
    await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(await readFile(edited, "utf8"), editedText);
    assert.strictEqual(await readFile(target, "utf8"), builtinBlock() + BODY);
    assert.deepStrictEqual(await readIndexRows(locations), [editedRow, swappedRow(row, "builtin")]);
  });

  test("a one-byte user edit preserves the file and recorded provenance", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = storedRow(target, "adapter");
    const edited = adapterBlock().replace("Helps", "helps") + BODY;
    await writeAgent(target, edited);
    await writeIndex(locations, [row]);
    const originalIndex = await readFile(indexPath(locations), "utf8");
    const debugLines = captureDebugLog(t);

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("builtin"));
    await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(needed, false);
    assert.strictEqual(await readFile(target, "utf8"), edited);
    assert.strictEqual(await readFile(indexPath(locations), "utf8"), originalIndex);
    assert.deepStrictEqual(debugLines, [`[mcp] agent ${NAME}: the file holds neither stored form`]);
  });

  for (const { held, active, heldBlock, activeBlock } of [
    { held: "adapter", active: "builtin", heldBlock: adapterBlock, activeBlock: builtinBlock },
    { held: "builtin", active: "adapter", heldBlock: builtinBlock, activeBlock: adapterBlock },
  ] as const) {
    test(`GRANTFORMGAP-01 / AG-11: a switch to ${active} leaves a row that stores no ${active} form, and its file, as they are`, async (t) => {
      // arrange
      const locations = await userScope(t);
      const target = agentPath(locations);
      const other = agentPath(locations, OTHER_NAME);
      const heldOnly = heldOnlyRow(target, held);
      const otherRow = storedRow(other, held, OTHER_NAME);
      await writeAgent(target, heldBlock() + BODY);
      await writeAgent(other, heldBlock(OTHER_NAME) + BODY);
      await writeIndex(locations, [heldOnly, otherRow]);

      // act
      await rewriteAgents(locations, grantsOnly(active), createRemovalOps(), lockHeld);

      // assert
      assert.strictEqual(await readFile(target, "utf8"), heldBlock() + BODY);
      assert.strictEqual(await readFile(other, "utf8"), activeBlock(OTHER_NAME) + BODY);
      assert.deepStrictEqual(await readIndexRows(locations), [
        heldOnly,
        swappedRow(otherRow, active),
      ]);
    });
  }

  test("MGRT-01: a row whose file is missing is left as it is", async (t) => {
    // arrange
    const locations = await userScope(t);
    const row = storedRow(agentPath(locations), "adapter");
    await writeIndex(locations, [row]);
    const indexBefore = await readFile(indexPath(locations), "utf8");

    // act
    await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(await readFile(indexPath(locations), "utf8"), indexBefore);
    await assert.rejects(stat(agentPath(locations)), { code: "ENOENT" });
  });

  test("NFR-10: a row whose target leaves the agents folder is left, and another candidate is rewritten", async (t) => {
    // arrange
    const locations = await userScope(t);
    const outside = path.join(path.dirname(locations.agentsDir), "elsewhere", `${NAME}.md`);
    const outsideRow = storedRow(outside, "adapter");
    const target = agentPath(locations, OTHER_NAME);
    const row = storedRow(target, "adapter", OTHER_NAME);
    await writeAgent(outside, adapterBlock() + BODY);
    await writeAgent(target, adapterBlock(OTHER_NAME) + BODY);
    await writeIndex(locations, [outsideRow, row]);

    // act
    await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(await readFile(outside, "utf8"), adapterBlock() + BODY);
    assert.strictEqual(await readFile(target, "utf8"), builtinBlock(OTHER_NAME) + BODY);
    assert.deepStrictEqual(await readIndexRows(locations), [
      outsideRow,
      swappedRow(row, "builtin"),
    ]);
  });

  test("NFR-10: a row whose target file has another name is left as it is", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations, OTHER_NAME);
    const row = storedRow(target, "adapter");
    await writeAgent(target, adapterBlock() + BODY);
    await writeIndex(locations, [row]);
    const indexBefore = await readFile(indexPath(locations), "utf8");

    // act
    await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(await readFile(target, "utf8"), adapterBlock() + BODY);
    assert.strictEqual(await readFile(indexPath(locations), "utf8"), indexBefore);
  });

  for (const { label, frontmatter } of [
    { label: "no opening line", frontmatter: builtinBlock().slice("---\n".length) },
    { label: "no closing line", frontmatter: builtinBlock().slice(0, -"---\n".length) },
    {
      label: "no generated marker",
      frontmatter: builtinBlock().replace("  generatedBy: pi-claude-marketplace\n", ""),
    },
  ]) {
    test(`AG-4: a stored active form with ${label} is never written`, async (t) => {
      // arrange
      const locations = await userScope(t);
      const target = agentPath(locations);
      const stored = storedRow(target, "adapter");
      const row: AgentsIndexEntry = {
        ...stored,
        mcpForms: { ...stored.mcpForms, builtin: { frontmatter, warnings: [], droppedTools: [] } },
      };
      await writeAgent(target, adapterBlock() + BODY);
      await writeIndex(locations, [row]);
      const indexBefore = await readFile(indexPath(locations), "utf8");

      // act
      await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

      // assert
      assert.strictEqual(await readFile(target, "utf8"), adapterBlock() + BODY);
      assert.strictEqual(await readFile(indexPath(locations), "utf8"), indexBefore);
    });
  }

  for (const { label, frontmatter } of [
    { label: "that is empty", frontmatter: "" },
    {
      label: "with no generated marker",
      frontmatter: adapterBlock().replace("  generatedBy: pi-claude-marketplace\n", ""),
    },
  ]) {
    test(`AG-4: a stored recorded form ${label} is never matched, and the row is no candidate`, async (t) => {
      // arrange
      const locations = await userScope(t);
      const target = agentPath(locations);
      const stored = storedRow(target, "adapter");
      const row: AgentsIndexEntry = {
        ...stored,
        mcpForms: { ...stored.mcpForms, adapter: { frontmatter, warnings: [], droppedTools: [] } },
      };
      await writeAgent(target, adapterBlock() + BODY);
      await writeIndex(locations, [row]);
      const indexBefore = await readFile(indexPath(locations), "utf8");

      // act
      await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

      // assert
      assert.strictEqual(await readFile(target, "utf8"), adapterBlock() + BODY);
      assert.strictEqual(await readFile(indexPath(locations), "utf8"), indexBefore);
      assert.strictEqual(await needsAgentRewrite(locations, grantsOnly("builtin")), false);
    });
  }

  test("T-04-13: a re-read that reports a corrupt row saves nothing and writes no file", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    await writeAgent(target, adapterBlock() + BODY);
    await writeIndex(locations, [storedRow(target, "adapter"), { plugin: "demo" }]);
    const indexBefore = await readFile(indexPath(locations), "utf8");

    // act
    await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(await readFile(target, "utf8"), adapterBlock() + BODY);
    assert.strictEqual(await readFile(indexPath(locations), "utf8"), indexBefore);
  });

  test("NFR-2: a staging cleanup that fails still leaves the rewritten file and saved row", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = storedRow(target, "adapter");
    await writeAgent(target, adapterBlock() + BODY);
    await writeIndex(locations, [row]);
    const ops = { rm: () => Promise.reject(new Error("rm refused")) } satisfies RemovalOps;

    // act
    await rewriteAgents(locations, grantsOnly("builtin"), ops, lockHeld);

    // assert
    assert.strictEqual(await readFile(target, "utf8"), builtinBlock() + BODY);
    assert.deepStrictEqual(await readIndexRows(locations), [swappedRow(row, "builtin")]);
  });

  test("D-06: a lock lost before the rename writes no file and saves nothing", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    await writeAgent(target, adapterBlock() + BODY);
    await writeIndex(locations, [storedRow(target, "adapter")]);
    const indexBefore = await readFile(indexPath(locations), "utf8");

    // act
    const rewrite = rewriteAgents(
      locations,
      grantsOnly("builtin"),
      createRemovalOps(),
      lockLost(locations),
    );

    // assert
    await assert.rejects(rewrite, StateLockCompromisedError);
    assert.strictEqual(await readFile(target, "utf8"), adapterBlock() + BODY);
    assert.strictEqual(await readFile(indexPath(locations), "utf8"), indexBefore);
    assert.deepStrictEqual(await readdir(locations.agentsStagingDir), []);
  });

  test("D-06: a lock lost before the index save leaves the index as it was", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    await writeAgent(target, builtinBlock() + BODY);
    await writeIndex(locations, [storedRow(target, "adapter")]);
    const indexBefore = await readFile(indexPath(locations), "utf8");

    // act
    const rewrite = rewriteAgents(
      locations,
      grantsOnly("builtin"),
      createRemovalOps(),
      lockLost(locations),
    );

    // assert
    await assert.rejects(rewrite, StateLockCompromisedError);
    assert.strictEqual(await readFile(indexPath(locations), "utf8"), indexBefore);
  });

  test("RMV-05: a row that stores no grant forms is not a candidate and its file and row stay as they are", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const text = agentBlock("tools: mcp:plugin_demo_stub_/echo", [CORRECTED_ADAPTER]) + BODY;
    await writeAgent(target, text);
    await writeIndex(locations, [legacyRow(target, [CORRECTED_ADAPTER])]);
    const indexBefore = await readFile(indexPath(locations), "utf8");

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("builtin"));
    await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(needed, false);
    assert.strictEqual(await readFile(target, "utf8"), text);
    assert.strictEqual(await readFile(indexPath(locations), "utf8"), indexBefore);
  });

  test("MGRT-01 / RMV-05: a row whose two stored forms are the same is not a candidate and is never rewritten", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const text = PLAIN_BLOCK + BODY;
    await writeAgent(target, text);
    await writeIndex(locations, [{ ...legacyRow(target, []), ...sameGrantForms(PLAIN_BLOCK) }]);
    const indexBefore = await readFile(indexPath(locations), "utf8");

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("builtin"));
    await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(needed, false);
    assert.strictEqual(await readFile(target, "utf8"), text);
    assert.strictEqual(await readFile(indexPath(locations), "utf8"), indexBefore);
  });
});

describe("rewriteAgents memory form", () => {
  test("D-PO5-04 / MGRT-01: a switch to the built-in form replaces the memory block, keeps both base forms, and drops the memory form", async (t) => {
    // arrange
    const locations = await userScope(t);
    const row = memoryRow(agentPath(locations));
    await writeAgent(agentPath(locations), memoryBlock() + BODY);
    await writeIndex(locations, [row]);

    // act
    await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

    // assert
    const { memoryForm: _left, ...base } = row;
    assert.strictEqual(await readFile(agentPath(locations), "utf8"), builtinBlock() + BODY);
    assert.deepStrictEqual(await readIndexRows(locations), [swappedRow(base, "builtin")]);
  });

  test("AG-5 / D-PO5-04: a file that the user edited keeps its bytes and its row keeps the memory form", async (t) => {
    // arrange
    const locations = await userScope(t);
    const row = memoryRow(agentPath(locations));
    const edited = memoryBlock().replace("Helps with", "Edited by hand,") + BODY;
    await writeAgent(agentPath(locations), edited);
    await writeIndex(locations, [row]);

    // act
    await rewriteAgents(locations, grantsOnly("builtin"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(await readFile(agentPath(locations), "utf8"), edited);
    assert.deepStrictEqual(await readIndexRows(locations), [row]);
  });

  const WARNINGS = memoryRow("").warnings;
  const STUB = "plugin_demo_stub_";
  const FILES = "plugin_demo_files_";
  const TWO_SERVERS = agentBlock(`tools: read,mcp:${STUB},mcp:${FILES}`, WARNINGS);
  const STUB_IN_MEMORY = agentBlock(`tools: read,mcp__${STUB},mcp:${FILES}`, WARNINGS);
  const BOTH_IN_MEMORY = agentBlock(`tools: read,mcp__${STUB},mcp__${FILES}`, WARNINGS);
  const ECHO_LEFT_OUT =
    `the agent does not get these tools of the server "${STUB}": echo. The command, arguments, ` +
    "or address of the server hold a secret, so the server runs without an entry, and " +
    "pi-subagents can give an agent only all tools of such a server. To give the agent all of " +
    `them, name mcp__${STUB} in the tools of a pi-subagents agent override.`;
  const NO_ECHO = agentBlock("tools: read", [
    ...WARNINGS,
    `"${ECHO_LEFT_OUT.replaceAll('"', '\\"')}"`,
  ]);

  /** The row of an agent that grants two whole servers, with the memory form `block`. */
  function twoServerRow(targetPath: string, block?: string): AgentsIndexRow {
    const { memoryForm, ...row } = memoryRow(targetPath);
    const { adapter, builtin } = row.mcpForms;
    assert.ok(memoryForm !== undefined && adapter !== undefined && builtin !== undefined);
    return {
      ...row,
      mcpImplementation: "adapter",
      mcpForms: { adapter: { ...adapter, frontmatter: TWO_SERVERS }, builtin },
      ...(block !== undefined && { memoryForm: { ...memoryForm, frontmatter: block } }),
    };
  }

  /** The row of `memoryRow` while its server has an entry. */
  function wholeGrantRow(targetPath: string): AgentsIndexRow {
    const { memoryForm: _none, ...row } = memoryRow(targetPath);
    return row;
  }

  /** The row of `memoryRow` while its file holds the built-in form. */
  function builtinRow(targetPath: string): AgentsIndexRow {
    const { mcpForms, ...row } = wholeGrantRow(targetPath);
    const { adapter, builtin } = mcpForms;
    assert.ok(adapter !== undefined && builtin !== undefined);
    return {
      ...row,
      warnings: [...builtin.warnings],
      droppedTools: [...builtin.droppedTools],
      mcpImplementation: "builtin",
      mcpForms: { adapter, builtin },
    };
  }

  /** The row of an agent that grants one tool of a server without an entry. */
  function noEchoRow(targetPath: string): AgentsIndexEntry {
    const row = storedRow(targetPath, "adapter");
    const warnings = [...row.warnings, ECHO_LEFT_OUT];
    return {
      ...row,
      warnings,
      memoryForm: {
        frontmatter: NO_ECHO,
        warnings,
        droppedTools: [],
        agent: NAME,
        leftOut: [{ server: STUB, tools: ["echo"] }],
        starts: true,
      },
    };
  }

  const TOLD_ECHO = [{ server: STUB, tools: ["echo"] }];
  const LOSES_ECHO = {
    kind: "agent-grant-left-out",
    scope: "user",
    plugin: "demo",
    agent: NAME,
    server: STUB,
    serverTool: `mcp__${STUB}`,
    tools: ["echo"],
    starts: true,
  };

  /** One row and its file before a pass, the servers without an entry, and what the pass leaves. */
  interface GrantCase {
    readonly label: string;
    readonly block: string;
    readonly row: (targetPath: string) => AgentsIndexEntry;
    readonly servers: readonly string[] | undefined;
    readonly nextBlock: string;
    readonly nextRow: (targetPath: string) => AgentsIndexEntry;
    /** What the pass tells the user; nothing when it is absent. */
    readonly notices?: readonly unknown[];
  }

  for (const { label, block, row, servers, nextBlock, nextRow, notices = [] } of [
    {
      label: "a server that lost its entry gives its own tool",
      block: wholeGrantBlock(),
      row: wholeGrantRow,
      servers: [STUB],
      nextBlock: memoryBlock(),
      nextRow: memoryRow,
    },
    {
      label: "a server that lost its entry gives no single tool",
      block: adapterBlock(),
      row: (targetPath) => storedRow(targetPath, "adapter"),
      servers: [STUB],
      nextBlock: NO_ECHO,
      nextRow: noEchoRow,
      notices: [LOSES_ECHO],
    },
    {
      label: "a file that leaves the tool out already is recorded and named",
      block: NO_ECHO,
      row: (targetPath) => storedRow(targetPath, "adapter"),
      servers: [STUB],
      nextBlock: NO_ECHO,
      nextRow: noEchoRow,
      notices: [LOSES_ECHO],
    },
    {
      label: "a grant that a save named is left out without a second notice",
      block: adapterBlock(),
      row: (targetPath) => ({ ...storedRow(targetPath, "adapter"), toldLeftOut: TOLD_ECHO }),
      servers: [STUB],
      nextBlock: NO_ECHO,
      nextRow: noEchoRow,
    },
    {
      label:
        "a row whose server got its entry back before the file changed forgets what a save named",
      block: adapterBlock(),
      row: (targetPath) => ({ ...storedRow(targetPath, "adapter"), toldLeftOut: TOLD_ECHO }),
      servers: [],
      nextBlock: adapterBlock(),
      nextRow: (targetPath) => storedRow(targetPath, "adapter"),
    },
    {
      label: "a switch from Pi's built-in MCP names the tool that the agent loses",
      block: builtinBlock(),
      row: (targetPath) => storedRow(targetPath, "builtin"),
      servers: [STUB],
      nextBlock: NO_ECHO,
      nextRow: noEchoRow,
      notices: [LOSES_ECHO],
    },
    {
      label: "a server that got its entry back gives the stored grant",
      block: memoryBlock(),
      row: memoryRow,
      servers: [],
      nextBlock: wholeGrantBlock(),
      nextRow: wholeGrantRow,
    },
    {
      label: "a server that got its entry back gives its single tool again",
      block: NO_ECHO,
      row: noEchoRow,
      servers: [],
      nextBlock: adapterBlock(),
      nextRow: (targetPath) => storedRow(targetPath, "adapter"),
    },
    {
      label: "a second server that lost its entry gives another memory form",
      block: STUB_IN_MEMORY,
      row: (targetPath) => twoServerRow(targetPath, STUB_IN_MEMORY),
      servers: [STUB, FILES],
      nextBlock: BOTH_IN_MEMORY,
      nextRow: (targetPath) => twoServerRow(targetPath, BOTH_IN_MEMORY),
    },
    {
      label: "a file that still holds the stored grant gets another memory form",
      block: TWO_SERVERS,
      row: (targetPath) => twoServerRow(targetPath, STUB_IN_MEMORY),
      servers: [STUB, FILES],
      nextBlock: BOTH_IN_MEMORY,
      nextRow: (targetPath) => twoServerRow(targetPath, BOTH_IN_MEMORY),
    },
    {
      label: "a switch from Pi's built-in MCP gives the memory form at once",
      block: builtinBlock(),
      row: builtinRow,
      servers: [STUB],
      nextBlock: memoryBlock(),
      nextRow: memoryRow,
    },
    {
      label: "a switch from Pi's built-in MCP with unknown servers gives the stored grant",
      block: builtinBlock(),
      row: builtinRow,
      servers: undefined,
      nextBlock: wholeGrantBlock(),
      nextRow: wholeGrantRow,
    },
  ] satisfies readonly GrantCase[]) {
    test(`D-PO5-04: ${label}, and the next pass has no work`, async (t) => {
      // arrange
      const locations = await userScope(t);
      const target = agentPath(locations);
      await writeAgent(target, block + BODY);
      await writeIndex(locations, [row(target)]);
      const input = grantsOnly("adapter", () => servers && new Set(servers));

      // act
      const needed = await needsAgentRewrite(locations, input);
      const told = await rewriteAgents(locations, input, createRemovalOps(), lockHeld);

      // assert
      assert.strictEqual(needed, true);
      assert.deepStrictEqual(told, notices);
      assert.strictEqual(await readFile(target, "utf8"), nextBlock + BODY);
      assert.deepStrictEqual(await readIndexRows(locations), [nextRow(target)]);
      assert.strictEqual(await needsAgentRewrite(locations, input), false);
    });
  }

  for (const { label, servers } of [
    { label: "nobody can tell which servers have an entry", servers: undefined },
    { label: "the recorded form is the wanted one", servers: new Set([STUB]) },
  ]) {
    test(`D-PO5-04: a row with a memory form keeps it, and no file is read, while ${label}`, async (t) => {
      // arrange
      const locations = await userScope(t);
      await writeIndex(locations, [memoryRow(agentPath(locations))]);
      const indexBefore = await readFile(indexPath(locations), "utf8");
      const debugLines = captureDebugLog(t);
      const input = grantsOnly("adapter", () => servers);

      // act
      const needed = await needsAgentRewrite(locations, input);
      await rewriteAgents(locations, input, createRemovalOps(), lockHeld);

      // assert
      assert.strictEqual(needed, false);
      assert.strictEqual(await readFile(indexPath(locations), "utf8"), indexBefore);
      assert.deepStrictEqual(debugLines, []);
    });
  }

  test("D-PO5-04: asks for the servers of the plugin and marketplace of the row", async (t) => {
    // arrange
    const locations = await userScope(t);
    await writeIndex(locations, [memoryRow(agentPath(locations))]);
    const asked: string[] = [];
    const input = grantsOnly("adapter", ({ plugin, marketplace }) => {
      asked.push(`${plugin}@${marketplace}`);
      return undefined;
    });

    // act
    await needsAgentRewrite(locations, input);

    // assert
    assert.deepStrictEqual(asked, ["demo@mp"]);
  });

  test("D-PO5-04 / D-PO2-05: one pass writes the grant of a server that got its entry back and a changed value", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    await writeAgent(target, memoryBlock() + optionText("core"));
    await writeIndex(locations, [withOptionBody(memoryRow(target), "core")]);

    // act
    await rewriteAgents(locations, withNote("adapter", "blue"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(await readFile(target, "utf8"), wholeGrantBlock() + optionText("blue"));
    assert.deepStrictEqual(await readIndexRows(locations), [
      withOptionBody(wholeGrantRow(target), "blue"),
    ]);
  });

  test("AG-5 / D-PO5-04: a file that the user edited keeps its grant when its server loses the entry", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    await writeAgent(target, wholeGrantBlock().replace("Helps with", "Edited by hand,") + BODY);
    await writeIndex(locations, [wholeGrantRow(target)]);
    const before = await filesOf(locations, target);
    const debugLines = captureDebugLog(t);
    const input = grantsOnly("adapter", () => new Set([STUB]));

    // act
    const needed = await needsAgentRewrite(locations, input);
    const notices = await rewriteAgents(locations, input, createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(needed, false);
    assert.deepStrictEqual(notices, []);
    assert.deepStrictEqual(await filesOf(locations, target), before);
    assert.deepStrictEqual(debugLines, [`[mcp] agent ${NAME}: the file holds neither stored form`]);
  });

  test("AG-4 / D-PO5-04: a stored grant without the generated marker is neither matched nor written", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = twoServerRow(target, STUB_IN_MEMORY);
    const { adapter } = row.mcpForms;
    assert.ok(adapter !== undefined);
    const foreign = TWO_SERVERS.replace("  generatedBy: pi-claude-marketplace\n", "");
    await writeAgent(target, STUB_IN_MEMORY + BODY);
    await writeIndex(locations, [
      { ...row, mcpForms: { ...row.mcpForms, adapter: { ...adapter, frontmatter: foreign } } },
    ]);
    const before = await filesOf(locations, target);
    const debugLines = captureDebugLog(t);

    // act
    await rewriteAgents(
      locations,
      grantsOnly("adapter", () => new Set([STUB, FILES])),
      createRemovalOps(),
      lockHeld,
    );

    // assert
    assert.deepStrictEqual(await filesOf(locations, target), before);
    assert.deepStrictEqual(debugLines, [`[mcp] agent ${NAME}: a stored grant form is malformed`]);
  });
});

describe("rewriteAgents option values", () => {
  test("D-PO2-05: writes a changed value into the text, keeps the block, and saves the row", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = storedRow(target, "adapter");
    const plain = plainRow(agentPath(locations, "pi-claude-marketplace-demo-plain"));
    await writeAgent(target, adapterBlock() + optionText("core"));
    await writeIndex(locations, [plain, withOptionBody(row, "core")]);

    // act
    const needed = await needsAgentRewrite(locations, withNote("adapter", "blue"));
    await rewriteAgents(locations, withNote("adapter", "blue"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(needed, true);
    assert.strictEqual(await readFile(target, "utf8"), adapterBlock() + optionText("blue"));
    assert.deepStrictEqual(await readIndexRows(locations), [plain, withOptionBody(row, "blue")]);
    assert.deepStrictEqual(await readdir(locations.agentsStagingDir), []);
  });

  test("D-PO2-05: writes a changed value while no MCP implementation is active, and swaps no grant", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = storedRow(target, "builtin");
    await writeAgent(target, builtinBlock() + optionText("core"));
    await writeIndex(locations, [withOptionBody(row, "core")]);

    // act
    const needed = await needsAgentRewrite(locations, withNote(undefined, "blue"));
    await rewriteAgents(locations, withNote(undefined, "blue"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(needed, true);
    assert.strictEqual(await readFile(target, "utf8"), builtinBlock() + optionText("blue"));
    assert.deepStrictEqual(await readIndexRows(locations), [withOptionBody(row, "blue")]);
  });

  test("D-PO2-05 / MGRT-01: one pass writes a new grant form and a changed value together", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = storedRow(target, "adapter");
    await writeAgent(target, adapterBlock() + optionText("core"));
    await writeIndex(locations, [withOptionBody(row, "core")]);
    const { states, check } = recordedLockChecks(locations, target);

    // act
    await rewriteAgents(locations, withNote("builtin", "blue"), createRemovalOps(), check);

    // assert: one check stands before each save, and one before the one rename
    const oldText = adapterBlock() + optionText("core");
    const expectedText = builtinBlock() + optionText("blue");
    assert.deepStrictEqual(states, [
      { text: oldText, agents: [withOptionBody(row, "core")] },
      { text: oldText, agents: [withOptionBody(row, "core", "blue")] },
      { text: expectedText, agents: [withOptionBody(row, "core", "blue")] },
    ]);
    assert.strictEqual(await readFile(target, "utf8"), expectedText);
    assert.deepStrictEqual(await readIndexRows(locations), [
      withOptionBody(swappedRow(row, "builtin"), "blue"),
    ]);
  });

  test("D-PO2-05 / MGRT-01: a swap keeps a text that the user edited, and what the row stores of it", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = withOptionBody(storedRow(target, "adapter"), "core");
    await writeAgent(target, adapterBlock() + optionText("core, and my own rule"));
    await writeIndex(locations, [row]);

    // act
    await rewriteAgents(locations, withNote("builtin", "blue"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(
      await readFile(target, "utf8"),
      builtinBlock() + optionText("core, and my own rule"),
    );
    assert.deepStrictEqual(await readIndexRows(locations), [swappedRow(row, "builtin")]);
  });

  test("NFR-3: a file that already holds the changed value only gets its row fixed", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = storedRow(target, "adapter");
    await writeAgent(target, adapterBlock() + optionText("blue"));
    await writeIndex(locations, [withOptionBody(row, "core")]);
    const before = await stat(target);

    // act
    const needed = await needsAgentRewrite(locations, withNote("adapter", "blue"));
    await rewriteAgents(locations, withNote("adapter", "blue"), createRemovalOps(), lockHeld);

    // assert
    const after = await stat(target);
    assert.strictEqual(needed, true);
    assert.deepStrictEqual([after.ino, after.mtimeMs], [before.ino, before.mtimeMs]);
    assert.strictEqual(await readFile(target, "utf8"), adapterBlock() + optionText("blue"));
    assert.deepStrictEqual(await readIndexRows(locations), [withOptionBody(row, "blue")]);
  });

  const EDITED_BLOCK = adapterBlock().replace("Helps with", "Edited by hand,");
  for (const { label, text, input, lines } of [
    {
      label: "no value changed",
      text: adapterBlock() + optionText("core"),
      input: withNote("adapter", "core"),
      lines: [],
    },
    {
      label: "the plugin of the row has no options to give",
      text: adapterBlock() + optionText("core"),
      input: {
        active: "adapter",
        memoryServersOf: noServersInMemory,
        loadOptions: () => Promise.resolve(() => undefined),
      },
      lines: [],
    },
    {
      label: "the user edited the text",
      text: adapterBlock() + optionText("core, and my own rule"),
      input: withNote("adapter", "blue"),
      lines: [`[mcp] agent ${NAME}: the user edited the text, so it keeps its option values`],
    },
    {
      label: "the user edited the block",
      text: EDITED_BLOCK + optionText("core"),
      input: withNote("adapter", "blue"),
      lines: [`[mcp] agent ${NAME}: the file holds neither stored form`],
    },
  ] satisfies {
    readonly label: string;
    readonly text: string;
    readonly input: AgentRewriteInput;
    readonly lines: readonly string[];
  }[]) {
    test(`D-PO2-05: writes nothing and is no work when ${label}`, async (t) => {
      // arrange
      const locations = await userScope(t);
      const target = agentPath(locations);
      await writeAgent(target, text);
      await writeIndex(locations, [withOptionBody(storedRow(target, "adapter"), "core")]);
      const before = await filesOf(locations, target);
      const debugLines = captureDebugLog(t);

      // act
      const needed = await needsAgentRewrite(locations, input);
      await rewriteAgents(locations, input, createRemovalOps(), lockHeld);

      // assert
      assert.strictEqual(needed, false);
      assert.deepStrictEqual(await filesOf(locations, target), before);
      assert.deepStrictEqual(debugLines, lines);
    });
  }

  test("NFR-10: writes no value into a file outside the agents folder", async (t) => {
    // arrange
    const locations = await userScope(t);
    const outside = path.join(path.dirname(locations.agentsDir), "elsewhere", `${NAME}.md`);
    await writeAgent(outside, adapterBlock() + optionText("core"));
    await writeIndex(locations, [withOptionBody(storedRow(outside, "adapter"), "core")]);
    const before = await filesOf(locations, outside);

    // act
    const needed = await needsAgentRewrite(locations, withNote("adapter", "blue"));
    await rewriteAgents(locations, withNote("adapter", "blue"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(needed, false);
    assert.deepStrictEqual(await filesOf(locations, outside), before);
  });

  test("D-PO2-05: a row whose file is missing stays, and no file is made", async (t) => {
    // arrange
    const locations = await userScope(t);
    const row = withOptionBody(storedRow(agentPath(locations), "adapter"), "core");
    await writeIndex(locations, [row]);

    // act
    const needed = await needsAgentRewrite(locations, withNote("adapter", "blue"));
    await rewriteAgents(locations, withNote("adapter", "blue"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(needed, false);
    assert.deepStrictEqual(await readIndexRows(locations), [row]);
    await assert.rejects(stat(agentPath(locations)), { code: "ENOENT" });
  });

  test("AG-4: a row whose recorded form is malformed gets no value", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const stored = withOptionBody(storedRow(target, "adapter"), "core");
    const row: AgentsIndexEntry = {
      ...stored,
      mcpForms: {
        ...stored.mcpForms,
        adapter: { frontmatter: "", warnings: [], droppedTools: [] },
      },
    };
    await writeAgent(target, optionText("core"));
    await writeIndex(locations, [row]);
    const before = await filesOf(locations, target);

    // act
    const needed = await needsAgentRewrite(locations, withNote("adapter", "blue"));
    await rewriteAgents(locations, withNote("adapter", "blue"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(needed, false);
    assert.deepStrictEqual(await filesOf(locations, target), before);
  });

  test("T-04-13: an index with a corrupt row gets no value, and nobody asks for the options", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    await writeAgent(target, adapterBlock() + optionText("core"));
    await writeIndex(locations, [
      withOptionBody(storedRow(target, "adapter"), "core"),
      { plugin: "demo" },
    ]);
    const before = await filesOf(locations, target);

    // act
    const needed = await needsAgentRewrite(locations, grantsOnly("adapter"));
    await rewriteAgents(locations, grantsOnly("adapter"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(needed, false);
    assert.deepStrictEqual(await filesOf(locations, target), before);
  });

  test("MGRT-01 / NFR-3: a swap of the grant form alone saves the index only after the rename", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = withOptionBody(storedRow(target, "adapter"), "core");
    await writeAgent(target, adapterBlock() + optionText("core"));
    await writeIndex(locations, [row]);
    const { states, check } = recordedLockChecks(locations, target);

    // act
    await rewriteAgents(locations, withNote("builtin", "core"), createRemovalOps(), check);

    // assert: one check stands before the rename, and one before the only save
    assert.deepStrictEqual(states, [
      { text: adapterBlock() + optionText("core"), agents: [row] },
      { text: builtinBlock() + optionText("core"), agents: [row] },
    ]);
    assert.deepStrictEqual(await readIndexRows(locations), [swappedRow(row, "builtin")]);
  });

  for (const { label, held } of [
    { label: "before the new text is announced", held: "core" },
    { label: "before the only index save", held: "blue" },
  ]) {
    test(`D-06: a lock lost ${label} changes neither the file nor the index`, async (t) => {
      // arrange
      const locations = await userScope(t);
      const target = agentPath(locations);
      await writeAgent(target, adapterBlock() + optionText(held));
      await writeIndex(locations, [withOptionBody(storedRow(target, "adapter"), "core")]);
      const before = await filesOf(locations, target);

      // act
      const rewrite = rewriteAgents(
        locations,
        withNote("adapter", "blue"),
        createRemovalOps(),
        lockLost(locations),
      );

      // assert
      await assert.rejects(rewrite, StateLockCompromisedError);
      assert.deepStrictEqual(await filesOf(locations, target), before);
    });
  }
});

describe("rewriteAgents after an interrupted start", () => {
  for (const { label, call, texts, nextNote } of [
    { label: "before the first save", call: 1, texts: twoTexts("core", "core") },
    {
      label: "before the first rename",
      call: 2,
      texts: twoTexts("core", "core"),
      nextNote: "blue",
    },
    { label: "between two renames", call: 3, texts: twoTexts("blue", "core"), nextNote: "blue" },
    { label: "before the last save", call: 4, texts: twoTexts("blue", "blue"), nextNote: "blue" },
  ] satisfies {
    readonly label: string;
    readonly call: number;
    readonly texts: readonly string[];
    readonly nextNote?: string;
  }[]) {
    test(`NFR-3 / D-PO2-05: a lock lost ${label} leaves files that a later start gives another value`, async (t) => {
      // arrange
      const { locations, rows, held } = await twoAgents(t, "core");
      const interrupted = rewriteAgents(
        locations,
        withNote("adapter", "blue"),
        createRemovalOps(),
        atLockCheck(call, lockLost(locations)),
      );
      await assert.rejects(interrupted, StateLockCompromisedError);
      const heldAfterStop = await held();
      const later = withNote("adapter", "green");

      // act
      const needed = await needsAgentRewrite(locations, later);
      await rewriteAgents(locations, later, createRemovalOps(), lockHeld);

      // assert
      assert.strictEqual(needed, true);
      assert.deepStrictEqual(await held(), {
        texts: twoTexts("green", "green"),
        rows: rows(["green"], ["green"]),
      });
      assert.strictEqual(await needsAgentRewrite(locations, later), false);
      assert.deepStrictEqual(heldAfterStop, {
        texts,
        rows: rows(["core", nextNote], ["core", nextNote]),
      });
    });
  }

  test("NFR-3 / MGRT-01: a new block and a new value that lost the last save still get another value", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = storedRow(target, "adapter");
    await writeAgent(target, adapterBlock() + optionText("core"));
    await writeIndex(locations, [withOptionBody(row, "core")]);
    const interrupted = rewriteAgents(
      locations,
      withNote("builtin", "blue"),
      createRemovalOps(),
      atLockCheck(3, lockLost(locations)),
    );
    await assert.rejects(interrupted, StateLockCompromisedError);
    assert.strictEqual(await readFile(target, "utf8"), builtinBlock() + optionText("blue"));

    // act
    await rewriteAgents(locations, withNote("builtin", "green"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(await readFile(target, "utf8"), builtinBlock() + optionText("green"));
    assert.deepStrictEqual(await readIndexRows(locations), [
      withOptionBody(swappedRow(row, "builtin"), "green"),
    ]);
  });

  for (const { label, note } of [
    { label: "the same value", note: "blue" },
    { label: "another value", note: "green" },
    { label: "the value that the file still holds", note: "core" },
  ]) {
    test(`NFR-3: a rename that fails gives its row the hash of the held text again, and the next start writes ${label}`, async (t) => {
      // arrange
      const { locations, rows, held } = await twoAgents(t, "core");
      const withoutStagedFile = atLockCheck(2, () => {
        rmSync(locations.agentsStagingDir, { recursive: true });
      });
      const ops = createRemovalOps();
      await rewriteAgents(locations, withNote("adapter", "blue"), ops, withoutStagedFile);
      const heldAfterFailure = await held();

      // act
      await rewriteAgents(locations, withNote("adapter", note), ops, lockHeld);

      // assert
      assert.deepStrictEqual(heldAfterFailure, {
        texts: twoTexts("core", "blue"),
        rows: rows(["core"], ["blue"]),
      });
      assert.deepStrictEqual(await held(), {
        texts: twoTexts(note, note),
        rows: rows([note], [note]),
      });
    });
  }

  test("NFR-3 / MGRT-01: a swap that fails keeps the row of a stopped start, whose file may hold either text", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = withOptionBody(storedRow(target, "adapter"), "core", "blue");
    await writeAgent(target, adapterBlock() + optionText("blue"));
    await writeIndex(locations, [row]);
    const input: AgentRewriteInput = {
      active: "builtin",
      memoryServersOf: neverAsked,
      loadOptions: () => Promise.resolve(() => undefined),
    };

    // act
    await rewriteAgents(locations, input, createRemovalOps(), () => {
      rmSync(locations.agentsStagingDir, { recursive: true });
    });

    // assert
    assert.strictEqual(await readFile(target, "utf8"), adapterBlock() + optionText("blue"));
    assert.deepStrictEqual(await readIndexRows(locations), [row]);
  });

  test("NFR-3: a first save that fails leaves every file as it was", async (t) => {
    // arrange
    const { locations } = await twoAgents(t, "core");
    const targets = [agentPath(locations), agentPath(locations, OTHER_NAME)];
    const unwritableIndex = atLockCheck(1, () => {
      rmSync(indexPath(locations));
      mkdirSync(indexPath(locations));
    });

    // act
    const rewrite = rewriteAgents(
      locations,
      withNote("adapter", "blue"),
      createRemovalOps(),
      unwritableIndex,
    );

    // assert
    await assert.rejects(rewrite, { code: "EISDIR" });
    assert.deepStrictEqual(
      await Promise.all(targets.map((target) => readFile(target, "utf8"))),
      twoTexts("core", "core"),
    );
  });

  for (const { label, held } of [
    { label: "the written text", held: "core" },
    { label: "the announced text", held: "blue" },
  ]) {
    test(`NFR-3: a start with no new value settles a row whose file holds ${label}, and the next start has no work`, async (t) => {
      // arrange
      const locations = await userScope(t);
      const target = agentPath(locations);
      const row = storedRow(target, "adapter");
      await writeAgent(target, adapterBlock() + optionText(held));
      await writeIndex(locations, [withOptionBody(row, "core", "blue")]);
      const before = await stat(target);
      const input = withNote("adapter", held);

      // act
      const needed = await needsAgentRewrite(locations, input);
      await rewriteAgents(locations, input, createRemovalOps(), lockHeld);

      // assert
      const after = await stat(target);
      assert.strictEqual(needed, true);
      assert.deepStrictEqual([after.ino, after.mtimeMs], [before.ino, before.mtimeMs]);
      assert.deepStrictEqual(await readIndexRows(locations), [withOptionBody(row, held)]);
      assert.strictEqual(await needsAgentRewrite(locations, input), false);
    });
  }

  for (const { label, note } of [
    { label: "the written value", note: "core" },
    { label: "the announced value", note: "blue" },
    { label: "another value", note: "green" },
  ]) {
    test(`D-PO2-05: a text that the user edited after an interrupted start stays, with ${label} saved`, async (t) => {
      // arrange
      const locations = await userScope(t);
      const target = agentPath(locations);
      await writeAgent(target, adapterBlock() + optionText("blue, and my own rule"));
      await writeIndex(locations, [withOptionBody(storedRow(target, "adapter"), "core", "blue")]);
      const before = await filesOf(locations, target);

      // act
      const needed = await needsAgentRewrite(locations, withNote("adapter", note));
      await rewriteAgents(locations, withNote("adapter", note), createRemovalOps(), lockHeld);

      // assert
      assert.strictEqual(needed, false);
      assert.deepStrictEqual(await filesOf(locations, target), before);
    });
  }

  test("D-PO2-05: an edit that the user saves during the pass stays, in this start and the next", async (t) => {
    // arrange
    const locations = await userScope(t);
    const target = agentPath(locations);
    const row = storedRow(target, "adapter");
    const edited = adapterBlock() + optionText("core, and my own rule");
    await writeAgent(target, adapterBlock() + optionText("core"));
    await writeIndex(locations, [withOptionBody(row, "core")]);
    const debugLines = captureDebugLog(t);
    const editing = atLockCheck(1, () => {
      writeFileSync(target, edited, "utf8");
    });

    // act
    await rewriteAgents(locations, withNote("adapter", "blue"), createRemovalOps(), editing);
    await rewriteAgents(locations, withNote("adapter", "green"), createRemovalOps(), lockHeld);

    // assert
    assert.strictEqual(await readFile(target, "utf8"), edited);
    assert.deepStrictEqual(await readIndexRows(locations), [withOptionBody(row, "core")]);
    assert.deepStrictEqual(debugLines, [
      `[mcp] agent ${NAME}: rewrite skipped: the file changed during the rewrite`,
      `[mcp] agent ${NAME}: the user edited the text, so it keeps its option values`,
    ]);
  });
});
