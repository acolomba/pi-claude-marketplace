import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import { resolveRunModel } from "../../extensions/pi-claude-marketplace/edge/run-model.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type { ForkSubject } from "../../extensions/pi-claude-marketplace/edge/fork-output.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type ModelRegistry = ExtensionContext["modelRegistry"];
type RegistryModel = ReturnType<ModelRegistry["getAll"]>[number];

const SKILL: ForkSubject = { kind: "skill", shown: "/skill:demo-review", commandId: "skill" };

const COMMAND: ForkSubject = { kind: "command", shown: "/demo:deploy", commandId: "demo:deploy" };

const INVOCATION_ID = "invocation-1";

/** A model of the provider `provider` with the id `id`, as Pi's registry lists it. */
function registryModel(id: string, provider = "faux"): RegistryModel {
  return {
    id,
    name: id,
    api: "faux",
    provider,
    baseUrl: "http://localhost:0",
    reasoning: true,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 128000,
    maxTokens: 16384,
  };
}

/** An extension API that fails the case on any call. */
function strictPi(): ExtensionAPI {
  return mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
}

/** The extension API's inventory reads of one notification run. */
function expectNoticeRun(pi: ExtensionAPI): void {
  when(() => pi.getAllTools())
    .thenReturn([])
    .times(3);
  when(() => pi.getCommands())
    .thenReturn([])
    .times(1);
}

/** The one warning diagnostic entry that an RPC client receives. */
function expectWarning(pi: ExtensionAPI, subject: ForkSubject, header: string, line: string): void {
  when(() => {
    pi.appendEntry("claude-plugin", {
      schemaVersion: 1,
      kind: "diagnostic",
      origin: { kind: "command", commandId: subject.commandId, invocationId: INVOCATION_ID },
      severity: "warning",
      needsReload: false,
      header,
      lines: [line],
    });
  })
    .thenReturn()
    .times(1);
}

/**
 * A context whose session model and registry a resolve reads once each, with
 * `all` as every model and `available` as those with a key, and whose mode a
 * notice reads `modeReads` times.
 */
function registryContext(
  session: RegistryModel,
  all: readonly RegistryModel[],
  available: readonly RegistryModel[],
  modeReads = 0,
): { readonly ctx: ExtensionContext; readonly registry: ModelRegistry } {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const registry = mock<ModelRegistry>({ exactParams: true, name: "model registry" });
  when(() => ctx.model)
    .thenReturn(session)
    .times(1);
  when(() => ctx.modelRegistry)
    .thenReturn(registry)
    .times(2);
  when(() => registry.getAll())
    .thenReturn([...all])
    .times(1);
  when(() => registry.getAvailable())
    .thenReturn([...available])
    .times(1);
  if (modeReads > 0) {
    when(() => ctx.mode)
      .thenReturn("rpc")
      .times(modeReads);
  }

  return { ctx, registry };
}

function invocationId(): string {
  return INVOCATION_ID;
}

test("D-RG7-02: no value reads nothing of the context and gives no model", () => {
  // arrange
  const pi = strictPi();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });

  // act
  const target = resolveRunModel(pi, ctx, undefined, SKILL, invocationId);

  // assert
  assert.strictEqual(target, undefined);
  verify(pi);
  verify(ctx);
});

test("D-RG7-02: a value gives the model with a key that Pi's registry offers for it and warns nothing", (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const pi = strictPi();
  const session = registryModel("faux-1");
  const haiku = registryModel("claude-haiku-5-5");
  const { ctx, registry } = registryContext(session, [session, haiku], [session, haiku]);

  // act
  const target = resolveRunModel(pi, ctx, "haiku", SKILL, invocationId);

  // assert
  assert.strictEqual(target, haiku);
  assert.deepStrictEqual(diagnostics, []);
  verify(pi);
  verify(ctx);
  verify(registry);
});

for (const { raw, shown } of [
  { raw: "opus", shown: '"opus"' },
  { raw: "\topus\t", shown: '"\\topus\\t"' },
]) {
  test(`D-CPL4-09: ${shown} gives an older version with one debug line and no notice`, (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const pi = strictPi();
    const session = registryModel("faux-1");
    const older = registryModel("claude-opus-5-5");
    const { ctx, registry } = registryContext(session, [session, older], [session, older]);

    // act
    const target = resolveRunModel(pi, ctx, raw, SKILL, invocationId);

    // assert
    assert.strictEqual(target, older);
    assert.deepStrictEqual(diagnostics, [
      `[run-settings] model ${shown}: no provider with a key offers claude-opus-5-6, so faux/claude-opus-5-5 runs`,
    ]);
    verify(pi);
    verify(ctx);
    verify(registry);
  });
}

for (const { label, raw } of [
  { label: "is inherit", raw: "inherit" },
  { label: "is empty", raw: "" },
]) {
  test(`D-RG7-02: a value that ${label} gives no model and warns nothing`, () => {
    // arrange
    const pi = strictPi();
    const session = registryModel("faux-1");
    const { ctx } = registryContext(session, [session], [session]);

    // act
    const target = resolveRunModel(pi, ctx, raw, SKILL, invocationId);

    // assert
    assert.strictEqual(target, undefined);
    verify(pi);
    verify(ctx);
  });
}

for (const { label, raw, subject, header, line } of [
  {
    label: "names no model of the registry",
    raw: "banana",
    subject: SKILL,
    header: "The skill /skill:demo-review runs on this session's model.",
    line: 'pi has no model named "banana".',
  },
  {
    label: "is default",
    raw: "default",
    subject: COMMAND,
    header: "The command /demo:deploy runs on this session's model.",
    line: 'pi has no model named "default".',
  },
  {
    label: "is 70 characters long and starts with a control character",
    raw: `\u009b${"a".repeat(69)}`,
    subject: SKILL,
    header: "The skill /skill:demo-review runs on this session's model.",
    line: `pi has no model named "\\u{9B}${"a".repeat(63)}...".`,
  },
]) {
  test(`D-RG7-03 / T-03-25: a value that ${label} gives no model and one warning that pi has no model of that name`, () => {
    // arrange
    const pi = strictPi();
    const session = registryModel("faux-1");
    const { ctx } = registryContext(session, [session], [session], 1);
    expectNoticeRun(pi);
    expectWarning(pi, subject, header, line);

    // act
    const target = resolveRunModel(pi, ctx, raw, subject, invocationId);

    // assert
    assert.strictEqual(target, undefined);
    verify(pi);
    verify(ctx);
  });
}

test("D-RG7-03: a value that only a provider without a key offers gives no model and one warning that the key is missing", () => {
  // arrange
  const pi = strictPi();
  const session = registryModel("faux-1");
  const keyless = registryModel("claude-opus-5-6", "keyless");
  const { ctx } = registryContext(session, [session, keyless], [session], 1);
  expectNoticeRun(pi);
  expectWarning(
    pi,
    COMMAND,
    "The command /demo:deploy runs on this session's model.",
    'No provider with a key offers the model "opus".',
  );

  // act
  const target = resolveRunModel(pi, ctx, "opus", COMMAND, invocationId);

  // assert
  assert.strictEqual(target, undefined);
  verify(pi);
  verify(ctx);
});

test("NFR-2: a registry read that throws gives no model, no warning, and one debug line", (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const pi = strictPi();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const registry = mock<ModelRegistry>({ exactParams: true, name: "model registry" });
  when(() => ctx.model)
    .thenReturn(registryModel("faux-1"))
    .times(1);
  when(() => ctx.modelRegistry)
    .thenReturn(registry)
    .times(1);
  when(() => registry.getAll())
    .thenThrow(new TypeError("no models"))
    .times(1);

  // act
  const target = resolveRunModel(pi, ctx, "haiku", SKILL, invocationId);

  // assert
  assert.strictEqual(target, undefined);
  assert.deepStrictEqual(diagnostics, ["[run-settings] model lookup failed: TypeError"]);
  verify(pi);
  verify(ctx);
  verify(registry);
});

test("NFR-2: a registry read that throws a value that is no Error gives no model and one debug line", (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const pi = strictPi();
  const inner = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => inner.model)
    .thenReturn(registryModel("faux-1"))
    .times(1);
  const ctx = new Proxy(inner, {
    get(target, property, receiver): unknown {
      if (property === "modelRegistry") {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- NFR-2: a thrown value that is no Error
        throw "lost";
      }

      return Reflect.get(target, property, receiver);
    },
  });

  // act
  const target = resolveRunModel(pi, ctx, "haiku", SKILL, invocationId);

  // assert
  assert.strictEqual(target, undefined);
  assert.deepStrictEqual(diagnostics, ["[run-settings] model lookup failed: string"]);
  verify(pi);
  verify(inner);
});

/**
 * A context of a session on the agent model of the family opus, which its
 * registry lists first beside `others`, each with a key.
 */
function agentModelContext(others: readonly RegistryModel[]): ExtensionContext {
  const session = registryModel("opus", "claude-plugins");
  const models = [session, registryModel("haiku", "claude-plugins"), ...others];
  return {
    mode: "rpc",
    model: session,
    modelRegistry: { getAll: () => [...models], getAvailable: () => [...models] },
    sessionManager: { getBranch: () => [] },
  } as unknown as ExtensionContext;
}

test("D-CPL4-09: a start in a session on an agent model prefers the provider of the real model behind it", () => {
  // arrange
  const pi = strictPi();
  const haiku = registryModel("claude-haiku-5-5", "faux");
  const ctx = agentModelContext([
    registryModel("claude-haiku-5-5", "other"),
    haiku,
    registryModel("claude-opus-5-6", "faux"),
  ]);

  // act
  const target = resolveRunModel(pi, ctx, "haiku", SKILL, invocationId);

  // assert
  assert.strictEqual(target, haiku);
  verify(pi);
});

test("D-CPL4-09: a value that names an agent model gives no model and one warning", () => {
  // arrange
  const pi = strictPi();
  expectNoticeRun(pi);
  expectWarning(
    pi,
    SKILL,
    "The skill /skill:demo-review runs on this session's model.",
    'pi has no model named "claude-plugins/haiku".',
  );
  const ctx = agentModelContext([registryModel("claude-opus-5-6", "faux")]);

  // act
  const target = resolveRunModel(pi, ctx, "claude-plugins/haiku", SKILL, invocationId);

  // assert
  assert.strictEqual(target, undefined);
  verify(pi);
});

test("NFR-2: a warning that throws gives no model and one debug line", (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const pi = strictPi();
  const session = registryModel("faux-1");
  const { ctx: inner } = registryContext(session, [session], [session]);
  expectNoticeRun(pi);
  const ctx = new Proxy(inner, {
    get(target, property, receiver): unknown {
      return property === "mode" ? "web" : Reflect.get(target, property, receiver);
    },
  });

  // act
  const target = resolveRunModel(pi, ctx, "banana", SKILL, invocationId);

  // assert
  assert.strictEqual(target, undefined);
  assert.deepStrictEqual(diagnostics, [
    "[run-settings] model warning not shown: UnsupportedModeError",
  ]);
  verify(pi);
  verify(inner);
});

test("NFR-2: a warning that throws a value that is no Error gives no model and one debug line", (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const pi = strictPi();
  const session = registryModel("faux-1");
  const { ctx } = registryContext(session, [session], [session]);

  // act
  const target = resolveRunModel(pi, ctx, "banana", SKILL, () => {
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- NFR-2: a thrown value that is no Error
    throw "lost";
  });

  // assert
  assert.strictEqual(target, undefined);
  assert.deepStrictEqual(diagnostics, ["[run-settings] model warning not shown: string"]);
  verify(pi);
  verify(ctx);
});
