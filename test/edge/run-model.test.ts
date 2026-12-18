import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import { resolveRunModel } from "../../extensions/pi-claude-marketplace/edge/run-model.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type { ExtensionContext } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type ModelRegistry = ExtensionContext["modelRegistry"];
type RegistryModel = ReturnType<ModelRegistry["getAll"]>[number];

/** A model of the scripted provider with the id `id`, as Pi's registry lists it. */
function fauxModel(id: string): RegistryModel {
  return {
    id,
    name: id,
    api: "faux",
    provider: "faux",
    baseUrl: "http://localhost:0",
    reasoning: true,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 128000,
    maxTokens: 16384,
  };
}

/**
 * A context whose session model and registry a resolve reads once each, with
 * `all` as every model and `available` as those with a key.
 */
function registryContext(
  session: RegistryModel,
  all: readonly RegistryModel[],
  available: readonly RegistryModel[],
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
  return { ctx, registry };
}

test("D-RG7-02: no value reads nothing of the context and gives no model", () => {
  // arrange
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });

  // act
  const target = resolveRunModel(ctx, undefined);

  // assert
  assert.strictEqual(target, undefined);
  verify(ctx);
});

test("D-RG7-02: a value gives the model with a key that Pi's registry offers for it", () => {
  // arrange
  const session = fauxModel("faux-1");
  const haiku = fauxModel("claude-haiku-5-5");
  const { ctx, registry } = registryContext(session, [session, haiku], [session, haiku]);

  // act
  const target = resolveRunModel(ctx, "haiku");

  // assert
  assert.strictEqual(target, haiku);
  verify(ctx);
  verify(registry);
});

for (const { label, raw, available } of [
  { label: "names no model of the registry", raw: "banana", available: true },
  { label: "names a model that has no key", raw: "haiku", available: false },
  { label: "is inherit", raw: "inherit", available: true },
]) {
  test(`D-RG7-02: a value that ${label} gives no model`, () => {
    // arrange
    const session = fauxModel("faux-1");
    const haiku = fauxModel("claude-haiku-5-5");
    const { ctx } = registryContext(
      session,
      [session, haiku],
      available ? [session, haiku] : [session],
    );

    // act
    const target = resolveRunModel(ctx, raw);

    // assert
    assert.strictEqual(target, undefined);
    verify(ctx);
  });
}

test("NFR-2: a registry read that throws gives no model and one debug line", (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const registry = mock<ModelRegistry>({ exactParams: true, name: "model registry" });
  when(() => ctx.model)
    .thenReturn(fauxModel("faux-1"))
    .times(1);
  when(() => ctx.modelRegistry)
    .thenReturn(registry)
    .times(1);
  when(() => registry.getAll())
    .thenThrow(new TypeError("no models"))
    .times(1);

  // act
  const target = resolveRunModel(ctx, "haiku");

  // assert
  assert.strictEqual(target, undefined);
  assert.deepStrictEqual(diagnostics, ["[run-settings] model lookup failed: TypeError"]);
  verify(ctx);
  verify(registry);
});

test("NFR-2: a registry read that throws a value that is no Error gives no model and one debug line", (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const inner = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => inner.model)
    .thenReturn(fauxModel("faux-1"))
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
  const target = resolveRunModel(ctx, "haiku");

  // assert
  assert.strictEqual(target, undefined);
  assert.deepStrictEqual(diagnostics, ["[run-settings] model lookup failed: string"]);
  verify(inner);
});
