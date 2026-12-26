import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import {
  needsAgentRewrite,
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
  NAME,
  optionText,
  OTHER_NAME,
  PLAIN_BLOCK,
  plainRow,
  readIndexRows,
  sameGrantForms,
  storedRow,
  swappedRow,
  withOptionBody,
  writeAgent,
  writeIndex,
} from "./agent-grant-seeds.ts";

import type { AgentRewriteInput } from "../../../extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts";
import type { ResolvedOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import type { AgentsIndexEntry } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-schema.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { RemovalOps } from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import type { TestContext } from "node:test";

const CORRECTED_ADAPTER =
  "tools include MCP tools, which require a pi-subagents background child -- " +
  "the agent runs in the background (`async: true`); " +
  "a launch before pi-mcp-adapter has cached the server's tools still fails";

/** A pass over rows that name no option: it swaps grants, and it may not ask for option values. */
function grantsOnly(active: "adapter" | "builtin"): AgentRewriteInput {
  return {
    active,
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
  return { active, loadOptions: () => Promise.resolve(() => noteOptions(note)) };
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
    const lockChecks: string[] = [];
    const lockCheck = (): void => {
      lockChecks.push(readFileSync(target, "utf8"));
    };

    // act
    await rewriteAgents(locations, withNote("builtin", "blue"), createRemovalOps(), lockCheck);

    // assert: one check stands before the one rename, and one before the save
    const expectedText = builtinBlock() + optionText("blue");
    assert.deepStrictEqual(lockChecks, [adapterBlock() + optionText("core"), expectedText]);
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
      input: { active: "adapter", loadOptions: () => Promise.resolve(() => undefined) },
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

  for (const { label, held } of [
    { label: "before the rename", held: "core" },
    { label: "before the index save", held: "blue" },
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
