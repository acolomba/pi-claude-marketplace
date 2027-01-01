import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import { createContentOptions } from "../../extensions/pi-claude-marketplace/orchestrators/content-options.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { readSavedOptions } from "../../extensions/pi-claude-marketplace/persistence/saved-options.ts";
import {
  loadState,
  STATE_SCHEMA_VERSION,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { ContentOptionsUnavailableError } from "../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { marketplaceRecord, pluginRecord, savedKey, seedState } from "./scope-state-seeds.ts";

import type { ContentOptions } from "../../extensions/pi-claude-marketplace/domain/option-fill.ts";
import type {
  ContentItem,
  ContentOptionsDependencies,
  ContentOptionsHolder,
} from "../../extensions/pi-claude-marketplace/orchestrators/content-options.ts";
import type { PluginInstallRecord } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { Scope } from "../../extensions/pi-claude-marketplace/shared/types.ts";
import type { TestContext } from "node:test";

/** A record that lists `skills` and declares the option `note` with no default. */
function noteRecord(
  skills: readonly string[],
  overrides: Partial<PluginInstallRecord> = {},
): PluginInstallRecord {
  const record = pluginRecord("/plugins/demo", true);
  return {
    ...record,
    resources: { ...record.resources, skills: [...skills] },
    userConfig: {
      note: { type: "string", title: "Note", description: "A note.", required: false },
    },
    ...overrides,
  };
}

interface Session {
  readonly cwd: string;
  readonly holder: ContentOptionsHolder;
  readonly seed: (
    scope: Scope,
    plugins: Record<string, PluginInstallRecord>,
    recordScope?: Scope,
  ) => Promise<void>;
  readonly save: (values: Readonly<Record<string, Record<string, unknown>>>) => Promise<void>;
}

async function createSession(
  t: TestContext,
  overrides: Partial<ContentOptionsDependencies> = {},
): Promise<Session> {
  const { cwd } = await createHermeticEnvironment(t, "content-options-");
  return {
    cwd,
    holder: createContentOptions({ loadState, readSavedOptions, ...overrides }),
    seed: (scope, plugins, recordScope = scope) =>
      seedState(locationsFor(scope, cwd).extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: { catalog: marketplaceRecord("catalog", recordScope, cwd, plugins) },
      }),
    save: async (values) => {
      const { baseConfigJsonPath } = locationsFor("user", cwd);
      const pluginConfigs = Object.fromEntries(
        Object.entries(values).map(([id, options]) => [savedKey(id, cwd), { options }]),
      );
      await mkdir(path.dirname(baseConfigJsonPath), { recursive: true });
      await writeFile(baseConfigJsonPath, JSON.stringify({ pluginConfigs }), "utf8");
    },
  };
}

function skillItem(cwd: string, overrides: Partial<ContentItem> = {}): ContentItem {
  return { kind: "skills", name: "demo-greet", scope: "user", cwd, ...overrides };
}

describe("shellDisabled", () => {
  test("uses the current project's trust decision even when it changed after load", async (t) => {
    // arrange
    const { cwd, holder } = await createSession(t);
    const user = locationsFor("user", cwd);
    const project = locationsFor("project", cwd);
    await mkdir(project.scopeRoot);
    await writeFile(user.baseConfigJsonPath, '{"disableSkillShellExecution":true}');
    await writeFile(project.baseConfigJsonPath, '{"disableSkillShellExecution":false}');

    // act
    const beforeLoad = await holder.shellDisabled(cwd, true);
    await holder.load(cwd, true);
    const untrusted = await holder.shellDisabled(cwd, false);
    const elsewhere = await holder.shellDisabled(path.join(cwd, "elsewhere"), true);
    await holder.load(cwd, false);
    const trusted = await holder.shellDisabled(cwd, true);

    // assert
    assert.deepStrictEqual(
      { beforeLoad, trusted, elsewhere, untrusted },
      { beforeLoad: false, trusted: false, elsewhere: true, untrusted: true },
    );
  });
});

describe("optionsOf", () => {
  for (const scope of ["user", "project"] as const) {
    test(`D-PO2-01 / D-PO1-01: joins the ${scope} scope's record with the values of the user scope's file`, async (t) => {
      // arrange
      const session = await createSession(t);
      await session.seed(scope, {
        first: noteRecord(["first-greet"]),
        demo: noteRecord(["demo-greet"]),
      });
      await session.save({
        "first@catalog": { note: "of another plugin" },
        "demo@catalog": { note: "blue sky" },
      });

      // act
      const content = await session.holder.optionsOf(skillItem(session.cwd, { scope }));

      // assert
      assert.deepStrictEqual(
        [content.plugin, content.options.declared, content.options.values],
        ["demo@catalog", true, new Map([["note", "blue sky"]])],
      );
    });
  }

  test("D-PO-06: takes the values saved for the source of the marketplace and not those of another source", async (t) => {
    // arrange
    const session = await createSession(t);
    const { baseConfigJsonPath } = locationsFor("user", session.cwd);
    await session.seed("user", { demo: noteRecord(["demo-greet"]) });
    const pluginConfigs = {
      [savedKey("demo@catalog", "/elsewhere")]: { options: { note: "of another source" } },
      [savedKey("demo@catalog", session.cwd)]: { options: { note: "blue sky" } },
    };
    await writeFile(baseConfigJsonPath, JSON.stringify({ pluginConfigs }), "utf8");

    // act
    const { options } = await session.holder.optionsOf(skillItem(session.cwd));

    // assert
    assert.deepStrictEqual(options.values, new Map([["note", "blue sky"]]));
  });

  test("D-PO2-01: finds the owner of a command in the prompts of the records", async (t) => {
    // arrange
    const session = await createSession(t);
    const { resources } = noteRecord([]);
    await session.seed("user", {
      first: noteRecord(["demo:greet"]),
      demo: noteRecord([], { resources: { ...resources, prompts: ["demo:greet"] } }),
    });

    // act
    const content = await session.holder.optionsOf(
      skillItem(session.cwd, { kind: "prompts", name: "demo:greet" }),
    );

    // assert
    assert.strictEqual(content.plugin, "demo@catalog");
  });

  test("ISO-01: finds the owner in a shared store whose record names the other scope", async (t) => {
    // arrange
    const session = await createSession(t);
    await session.seed("user", { demo: noteRecord(["demo-greet"]) }, "project");

    // act
    const content = await session.holder.optionsOf(skillItem(session.cwd));

    // assert
    assert.strictEqual(content.plugin, "demo@catalog");
  });

  test("D-PO2-07: takes the enabled plugin when a disabled one lists the same item", async (t) => {
    // arrange
    const session = await createSession(t);
    await session.seed("user", {
      off: noteRecord(["demo-greet"], { enabled: false }),
      demo: noteRecord(["demo-greet"]),
    });

    // act
    const content = await session.holder.optionsOf(skillItem(session.cwd));

    // assert
    assert.strictEqual(content.plugin, "demo@catalog");
  });

  test("D-PO2-07: refuses an item that no enabled plugin of the scope owns", async (t) => {
    // arrange
    const session = await createSession(t);
    await session.seed("user", { off: noteRecord(["demo-greet"], { enabled: false }) });

    // act & assert
    await assert.rejects(
      session.holder.optionsOf(skillItem(session.cwd)),
      new ContentOptionsUnavailableError(
        "demo-greet",
        "no enabled plugin of the user scope owns it.",
      ),
    );
  });

  test("D-PG10-25: gives the options of a record that do not parse as unreadable", async (t) => {
    // arrange
    const session = await createSession(t);
    await session.seed("user", { demo: noteRecord(["demo-greet"], { userConfig: "broken" }) });

    // act
    const { options } = await session.holder.optionsOf(skillItem(session.cwd));

    // assert
    assert.deepStrictEqual(
      [options.unreadable, options.declared, options.values],
      [true, true, new Map()],
    );
  });

  for (const { title, failure, expectedLog } of [
    {
      title: "an error, whose text can hold a path",
      failure: new TypeError("/secret/path is broken"),
      expectedLog: "content options: the project scope can't be read: TypeError",
    },
    {
      title: "a value that is no error",
      failure: "/secret/path is broken",
      expectedLog: "content options: the project scope can't be read: string",
    },
  ]) {
    test(`D-PO2-07 / D-PO1-09: refuses an item when the state read fails with ${title}`, async (t) => {
      // arrange
      const logged = captureDebugLog(t);
      const { cwd, holder } = await createSession(t, {
        // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the case covers a rejection that is no error.
        loadState: () => Promise.reject(failure),
      });

      // act & assert
      await assert.rejects(
        holder.optionsOf(skillItem(cwd, { scope: "project" })),
        new ContentOptionsUnavailableError(
          "demo-greet",
          "state.json of the project scope can't be read.",
        ),
      );
      assert.deepStrictEqual(logged, [`[env] ${expectedLog}`]);
    });
  }
});

const LATER = "2026-09-01T00:00:00.000Z";

/** The value that `note` has in the content of the skill `demo-greet` now. */
async function noteOf(
  { holder, cwd }: Session,
  overrides: Partial<ContentItem> = {},
): Promise<ContentOptions["options"]["values"]> {
  return (await holder.optionsOf(skillItem(cwd, overrides))).options.values;
}

function note(value: string): ReadonlyMap<string, string> {
  return new Map([["note", value]]);
}

/** A saved-options reader that counts its reads in `reads`. */
function countingStore(): {
  readonly reads: () => number;
  readonly readSavedOptions: ContentOptionsDependencies["readSavedOptions"];
} {
  let count = 0;
  return {
    reads: () => count,
    readSavedOptions: (user) => {
      count += 1;
      return readSavedOptions(user);
    },
  };
}

const IDLE = (): Promise<void> => Promise.resolve();

describe("load", () => {
  test("D-PO2-01: gives a start the value of the load, also after the user saved another one", async (t) => {
    // arrange
    const session = await createSession(t);
    await session.seed("user", { demo: noteRecord(["demo-greet"]) });
    await session.save({ "demo@catalog": { note: "core" } });
    await session.holder.load(session.cwd, false);
    await session.save({ "demo@catalog": { note: "blue" } });

    // act
    await session.holder.followAfter(IDLE)();
    const held = await noteOf(session);
    await session.holder.load(session.cwd, false);
    const loaded = await noteOf(session);

    // assert
    assert.deepStrictEqual([held, loaded], [note("core"), note("blue")]);
  });

  test("D-PO2-01: reads the store once for both scopes, and no start reads it again", async (t) => {
    // arrange
    const store = countingStore();
    const session = await createSession(t, { readSavedOptions: store.readSavedOptions });
    await session.seed("user", { demo: noteRecord(["demo-greet"]) });
    await session.seed("project", { demo: noteRecord(["demo-greet"]) });
    await session.save({ "demo@catalog": { note: "core" } });

    // act
    await session.holder.load(session.cwd, true);
    const values = [await noteOf(session), await noteOf(session, { scope: "project" })];

    // assert
    assert.deepStrictEqual(values, [note("core"), note("core")]);
    assert.strictEqual(store.reads(), 1);
  });

  test("D-PO2-01: leaves out a project that does not load, whose start takes and keeps the value of that moment", async (t) => {
    // arrange
    const session = await createSession(t);
    await session.seed("project", { demo: noteRecord(["demo-greet"]) });
    await session.save({ "demo@catalog": { note: "core" } });
    await session.holder.load(session.cwd, false);
    await session.save({ "demo@catalog": { note: "blue" } });

    // act
    const first = await noteOf(session, { scope: "project" });
    await session.save({ "demo@catalog": { note: "green" } });
    const second = await noteOf(session, { scope: "project" });

    // assert
    assert.deepStrictEqual([first, second], [note("blue"), note("blue")]);
  });

  test("D-PO2-01: drops the values of a project that the next load leaves out", async (t) => {
    // arrange
    const session = await createSession(t);
    await session.seed("project", { demo: noteRecord(["demo-greet"]) });
    await session.save({ "demo@catalog": { note: "core" } });
    await session.holder.load(session.cwd, true);
    await session.save({ "demo@catalog": { note: "blue" } });

    // act
    await session.holder.load(session.cwd, false);
    const values = await noteOf(session, { scope: "project" });

    // assert
    assert.deepStrictEqual(values, note("blue"));
  });

  test("D-PO2-01 / NFR-2: a load and a command over a state.json that does not load keep what is held, with one debug line each", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    let broken = false;
    const session = await createSession(t, {
      loadState: (extensionRoot) =>
        broken
          ? Promise.reject(new TypeError(`${extensionRoot} is broken`))
          : loadState(extensionRoot),
    });
    await session.seed("user", { demo: noteRecord(["demo-greet"]) });
    await session.save({ "demo@catalog": { note: "core" } });
    await session.holder.load(session.cwd, false);
    await session.save({ "demo@catalog": { note: "blue" } });

    // act
    broken = true;
    await session.holder.load(session.cwd, false);
    await session.holder.followAfter(IDLE)();
    broken = false;
    const held = await noteOf(session);

    // assert
    assert.deepStrictEqual(held, note("core"));
    const line = "[env] content options: the user scope can't be read: TypeError";
    assert.deepStrictEqual(logged, [line, line]);
  });
});

describe("followAfter", () => {
  test("D-PO2-01: a plugin whose record changed gets the values of that moment, and the others keep theirs", async (t) => {
    // arrange
    const session = await createSession(t);
    const other = noteRecord(["other-greet"]);
    await session.seed("user", { demo: noteRecord(["demo-greet"]), other });
    await session.save({ "demo@catalog": { note: "core" }, "other@catalog": { note: "core" } });
    await session.holder.load(session.cwd, false);
    await session.save({ "demo@catalog": { note: "blue" }, "other@catalog": { note: "blue" } });
    const reinstall = session.holder.followAfter(() =>
      session.seed("user", { demo: noteRecord(["demo-greet"], { updatedAt: LATER }), other }),
    );

    // act
    await reinstall();
    await session.save({ "demo@catalog": { note: "green" }, "other@catalog": { note: "green" } });

    // assert
    assert.deepStrictEqual(
      [await noteOf(session), await noteOf(session, { name: "other-greet" })],
      [note("blue"), note("core")],
    );
  });

  for (const { title, away } of [
    {
      title: "disabled and enabled",
      away: { demo: noteRecord(["demo-greet"], { enabled: false }) },
    },
    { title: "removed and installed", away: {} },
  ]) {
    test(`D-PO2-01: a plugin that was ${title} again gets the values of that moment`, async (t) => {
      // arrange
      const session = await createSession(t);
      const present = { demo: noteRecord(["demo-greet"]) };
      await session.seed("user", present);
      await session.save({ "demo@catalog": { note: "core" } });
      await session.holder.load(session.cwd, false);
      await session.save({ "demo@catalog": { note: "blue" } });

      // act
      await session.holder.followAfter(() => session.seed("user", away))();
      await session.holder.followAfter(() => session.seed("user", present))();
      await session.save({ "demo@catalog": { note: "green" } });

      // assert
      assert.deepStrictEqual(await noteOf(session), note("blue"));
    });
  }

  test("D-PO2-01: a start whose record changed after the last read takes the values of that moment", async (t) => {
    // arrange
    const session = await createSession(t);
    await session.seed("user", { demo: noteRecord(["demo-greet"]) });
    await session.save({ "demo@catalog": { note: "core" } });
    await session.holder.load(session.cwd, false);
    await session.seed("user", { demo: noteRecord(["demo-greet"], { updatedAt: LATER }) });
    await session.save({ "demo@catalog": { note: "blue" } });

    // act
    const values = await noteOf(session);

    // assert
    assert.deepStrictEqual(values, note("blue"));
  });

  test("D-PO2-01: reads neither a state.json before the first load nor the store when no plugin changed", async (t) => {
    // arrange
    const store = countingStore();
    let stateReads = 0;
    const session = await createSession(t, {
      readSavedOptions: store.readSavedOptions,
      loadState: (extensionRoot) => {
        stateReads += 1;
        return loadState(extensionRoot);
      },
    });
    await session.seed("user", { demo: noteRecord(["demo-greet"]) });

    // act
    await session.holder.followAfter(IDLE)();
    const before = [stateReads, store.reads()];
    await session.holder.load(session.cwd, false);
    await session.holder.followAfter(IDLE)();

    // assert
    assert.deepStrictEqual(
      [before, [stateReads, store.reads()]],
      [
        [0, 0],
        [2, 1],
      ],
    );
  });

  test("NFR-2: passes the arguments and the failure of the run on, after its own reads", async (t) => {
    // arrange
    const session = await createSession(t);
    await session.seed("user", { demo: noteRecord(["demo-greet"]) });
    await session.save({ "demo@catalog": { note: "core" } });
    await session.holder.load(session.cwd, false);
    await session.save({ "demo@catalog": { note: "blue" } });
    const failure = new Error("the command failed");
    const install = session.holder.followAfter(async (updatedAt: string) => {
      await session.seed("user", { demo: noteRecord(["demo-greet"], { updatedAt }) });
      throw failure;
    });

    // act & assert
    await assert.rejects(install(LATER), failure);
    await session.save({ "demo@catalog": { note: "green" } });
    assert.deepStrictEqual(await noteOf(session), note("blue"));
  });
});
