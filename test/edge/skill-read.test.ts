import assert from "node:assert/strict";
import { test } from "node:test";

import { It, mock, verify, when } from "strong-mock";

import { registerSkillReadFill } from "../../extensions/pi-claude-marketplace/edge/skill-read.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type { RunSettings } from "../../extensions/pi-claude-marketplace/domain/run-settings.ts";
import type { RunRecord } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts";
import type { SkillReadRequest } from "../../extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  PiModel,
  ToolResultEvent,
  ToolResultEventResult,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type ToolResultListener = (
  event: ToolResultEvent,
  ctx: ExtensionContext,
) => ToolResultEventResult | undefined | Promise<ToolResultEventResult | undefined>;
type ReadFill = (request: SkillReadRequest) => Promise<string | undefined>;
type SettingsOf = (request: SkillReadRequest) => Promise<RunSettings | undefined>;
type StartRecord = Pick<RunRecord, "start">;
type PiCommand = ReturnType<ExtensionAPI["getCommands"]>[number];

const SKILL = "/workspace/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md";

const GREET_SKILL: PiCommand = {
  name: "skill:demo-greet",
  source: "skill",
  sourceInfo: { path: SKILL, source: "extension", scope: "temporary", origin: "top-level" },
};

/** A record that no read may start. */
function idleRecord(): StartRecord {
  return mock<StartRecord>({ exactParams: true, name: "run record" });
}

/** Registers the handler on a strict Pi mock and captures its listener. */
function register(
  fill: ReadFill,
  record: StartRecord = idleRecord(),
  settingsOf: SettingsOf = () => Promise.resolve(undefined),
): {
  pi: ExtensionAPI;
  listener: (event: ToolResultEvent, ctx: ExtensionContext) => unknown;
} {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const listener = It.willCapture<ToolResultListener>("tool result");
  when(() => {
    pi.on("tool_result", listener);
  })
    .thenReturn()
    .times(1);
  registerSkillReadFill(pi, record, fill, () => "/home/ada", settingsOf);
  return {
    pi,
    listener: (event, ctx) => {
      if (listener.value === undefined) {
        throw new Error("the handler registered no tool result listener");
      }

      return listener.value(event, ctx);
    },
  };
}

/** A read result whose input is `input` and whose one content block is `text`. */
function readResult(input: Record<string, unknown>, text: string): ToolResultEvent {
  return {
    type: "tool_result",
    toolCallId: "call-1",
    toolName: "read",
    input,
    content: [{ type: "text", text }],
    isError: false,
    details: undefined,
  };
}

/**
 * A context whose directory a fill reads twice and whose trust and session it
 * reads once; a start reads its model once when `model` is given.
 */
function fillContext(model?: PiModel): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  if (model !== undefined) {
    when(() => ctx.model)
      .thenReturn(model)
      .times(1);
  }

  const sessionManager = mock<ExtensionContext["sessionManager"]>({
    exactParams: true,
    name: "session manager",
  });
  when(() => ctx.cwd)
    .thenReturn("/workspace")
    .times(2);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);
  when(() => ctx.sessionManager)
    .thenReturn(sessionManager)
    .times(1);
  when(() => sessionManager.getSessionId())
    .thenReturn("session-1")
    .times(1);
  return ctx;
}

/** Arms `pi` for the one command list and thinking level a fill reads. */
function armFill(pi: ExtensionAPI): void {
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
}

function fillRequest(overrides: Partial<SkillReadRequest>): SkillReadRequest {
  return {
    commands: [GREET_SKILL],
    file: SKILL,
    text: "Greet $ARGUMENTS.",
    offset: undefined,
    limit: undefined,
    cwd: "/workspace",
    projectTrusted: true,
    sessionId: "session-1",
    thinkingLevel: "low",
    ...overrides,
  };
}

for (const { requested, file } of [
  { requested: SKILL, file: SKILL },
  { requested: `@${SKILL}`, file: SKILL },
  { requested: ".pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md", file: SKILL },
  { requested: "~/skills/SKILL.md", file: "/home/ada/skills/SKILL.md" },
  { requested: "~", file: "/home/ada" },
]) {
  test(`D-CF1-03: replaces the read text of ${requested} with the filled text`, async () => {
    // arrange
    const fill = mock<ReadFill>({ exactParams: true, name: "read fill" });
    when(() => fill(fillRequest({ file })))
      .thenResolve("Greet .")
      .times(1);
    const ctx = fillContext();
    const { pi, listener } = register(fill);
    armFill(pi);

    // act
    const replaced = await listener(readResult({ path: requested }, "Greet $ARGUMENTS."), ctx);

    // assert
    assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
    verify(pi);
    verify(ctx);
    verify(fill);
  });
}

for (const { input, offset, limit } of [
  { input: { offset: 3, limit: 2 }, offset: 3, limit: 2 },
  { input: { offset: "3", limit: "2" }, offset: undefined, limit: undefined },
]) {
  test(`D-CF1-03: passes the read call's offset ${JSON.stringify(input.offset)} and limit ${JSON.stringify(input.limit)} to the fill as ${String(offset)} and ${String(limit)}`, async () => {
    // arrange
    const fill = mock<ReadFill>({ exactParams: true, name: "read fill" });
    when(() => fill(fillRequest({ offset, limit })))
      .thenResolve("Greet .")
      .times(1);
    const ctx = fillContext();
    const { pi, listener } = register(fill);
    armFill(pi);

    // act
    const replaced = await listener(
      readResult({ path: SKILL, ...input }, "Greet $ARGUMENTS."),
      ctx,
    );

    // assert
    assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
    verify(pi);
    verify(ctx);
    verify(fill);
  });
}

for (const { title, fill } of [
  {
    title: "the fill keeps the text",
    fill: (): Promise<string | undefined> => Promise.resolve(undefined),
  },
  {
    title: "the fill returns the same text",
    fill: (): Promise<string | undefined> => Promise.resolve("Greet $ARGUMENTS."),
  },
  {
    title: "the fill fails",
    fill: (): Promise<string | undefined> => Promise.reject(new Error("EACCES")),
  },
]) {
  test(`D-CF1-03: leaves the read result unchanged when ${title}`, async () => {
    // arrange
    const ctx = fillContext();
    const { pi, listener } = register(fill);
    armFill(pi);

    // act
    const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

    // assert
    assert.strictEqual(replaced, undefined);
    verify(pi);
    verify(ctx);
  });
}

for (const { title, event } of [
  {
    title: "another tool's result",
    event: { ...readResult({ path: SKILL }, "Greet $ARGUMENTS."), toolName: "grep" },
  },
  {
    title: "a failed read",
    event: { ...readResult({ path: SKILL }, "ENOENT"), isError: true },
  },
  {
    title: "a read of an image",
    event: {
      ...readResult({ path: SKILL }, "Read image file [image/png]"),
      content: [
        { type: "text", text: "Read image file [image/png]" },
        { type: "image", data: "aGk=", mimeType: "image/png" },
      ],
    },
  },
  {
    title: "a read whose content is an image alone",
    event: {
      ...readResult({ path: SKILL }, ""),
      content: [{ type: "image", data: "aGk=", mimeType: "image/png" }],
    },
  },
  {
    title: "a read with no content",
    event: { ...readResult({ path: SKILL }, ""), content: [] },
  },
  {
    title: "a read whose path is not a string",
    event: readResult({ path: 7 }, "Greet $ARGUMENTS."),
  },
] satisfies { title: string; event: ToolResultEvent }[]) {
  test(`D-CF1-03 / D-RG5-05: passes ${title} through without a fill or a start`, () => {
    // arrange
    const fill = mock<ReadFill>({ exactParams: true, name: "read fill" });
    const settingsOf = mock<SettingsOf>({ exactParams: true, name: "settings of" });
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
    const { pi, listener } = register(fill, idleRecord(), settingsOf);

    // act
    const replaced = listener(event, ctx);

    // assert
    assert.strictEqual(replaced, undefined);
    verify(pi);
    verify(ctx);
    verify(fill);
    verify(settingsOf);
  });
}

test("logs the message of a fill that fails", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const ctx = fillContext();
  const { pi, listener } = register(() => Promise.reject(new Error("EACCES")));
  armFill(pi);

  // act
  await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(diagnostics, ["[skills] a skill read fill failed: EACCES"]);
});

const HIGH: RunSettings = { effort: "high", limits: ["Write"] };

const MODEL = { id: "model-1" } as PiModel;

for (const { title, fill, expectedResult } of [
  {
    title: "a read whose text the fill changes",
    fill: (): Promise<string | undefined> => Promise.resolve("Greet ."),
    expectedResult: { content: [{ type: "text", text: "Greet ." }] },
  },
  {
    title: "a read whose text the fill keeps",
    fill: (): Promise<string | undefined> => Promise.resolve(undefined),
    expectedResult: undefined,
  },
  {
    title: "a read whose fill fails",
    fill: (): Promise<string | undefined> => Promise.reject(new Error("EACCES")),
    expectedResult: undefined,
  },
]) {
  test(`D-RG5-05: starts the staged skill's settings for the context's model at ${title}`, async () => {
    // arrange
    const record = mock<StartRecord>({ exactParams: true, name: "run record" });
    when(() => {
      record.start(HIGH, MODEL);
    })
      .thenReturn()
      .times(1);
    const settingsOf = mock<SettingsOf>({ exactParams: true, name: "settings of" });
    when(() => settingsOf(fillRequest({})))
      .thenResolve(HIGH)
      .times(1);
    const ctx = fillContext(MODEL);
    const { pi, listener } = register(fill, record, settingsOf);
    armFill(pi);

    // act
    const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

    // assert
    assert.deepStrictEqual(replaced, expectedResult);
    verify(record);
    verify(settingsOf);
    verify(ctx);
  });
}

test("D-RG5-05: starts nothing for a read of a file with no run settings", async () => {
  // arrange
  const ctx = fillContext();
  const { pi, listener } = register(
    () => Promise.resolve("Greet ."),
    idleRecord(),
    () => Promise.resolve(undefined),
  );
  armFill(pi);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
  verify(ctx);
});

test("NFR-2: a read whose request cannot be built starts nothing and keeps its text", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const { pi, listener } = register(
    () => Promise.reject(new Error("no fill")),
    idleRecord(),
    () => Promise.reject(new Error("no settings")),
  );
  when(() => pi.getCommands())
    .thenThrow(new Error("no commands"))
    .times(1);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.strictEqual(replaced, undefined);
  assert.deepStrictEqual(diagnostics, ["[skills] a skill read fill failed: no commands"]);
  verify(ctx);
});

for (const { title, record, settingsOf, model, expectedLog } of [
  {
    title: "a settings read that throws",
    record: idleRecord,
    model: undefined,
    settingsOf: (): Promise<RunSettings | undefined> => Promise.reject(new TypeError("EACCES")),
    expectedLog: "[run-settings] a skill read start failed: TypeError",
  },
  {
    title: "a start that throws a non-error",
    record: (): StartRecord => ({
      start: () => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- NFR-2: a thrown value that is no Error
        throw "no level";
      },
    }),
    settingsOf: (): Promise<RunSettings | undefined> => Promise.resolve(HIGH),
    model: MODEL,
    expectedLog: "[run-settings] a skill read start failed: string",
  },
]) {
  test(`NFR-2: ${title} leaves the filled result with one debug line`, async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const ctx = fillContext(model);
    const { pi, listener } = register(() => Promise.resolve("Greet ."), record(), settingsOf);
    armFill(pi);
    // act
    const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

    // assert
    assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
    assert.deepStrictEqual(diagnostics, [expectedLog]);
    verify(ctx);
  });
}
