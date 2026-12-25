import assert from "node:assert/strict";
import { test } from "node:test";

import { Text } from "@earendil-works/pi-tui";
import { It, mock, verify, when } from "strong-mock";

import { registerTypedRefusal } from "../../extensions/pi-claude-marketplace/edge/typed-refusal.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type { TypedRefusalResolver } from "../../extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  InputEvent,
  InputEventResult,
  Theme,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type Renderer = Parameters<ExtensionAPI["registerMessageRenderer"]>[1];
type InputListener = (
  event: InputEvent,
  ctx: ExtensionContext,
) => InputEventResult | Promise<InputEventResult>;

const REFUSAL_CONTENT =
  '/skill:demo-quiet\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.';

const CONTINUE: InputEventResult = { action: "continue" };

/** Registers the refusal on a strict API and returns the API, the renderer, and the listener. */
function registered(resolve: TypedRefusalResolver): {
  readonly pi: ExtensionAPI;
  readonly renderer: { readonly value: Renderer | undefined };
  readonly input: InputListener;
} {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const renderer = It.willCapture<Renderer>("renderer");
  const input = It.willCapture<InputListener>("input");
  when(() => {
    pi.registerMessageRenderer("claude-typed-refusal", renderer);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", input);
  })
    .thenReturn()
    .times(1);
  registerTypedRefusal(pi, resolve);
  return {
    pi,
    renderer,
    input: (event, ctx) => {
      if (input.value === undefined) {
        throw new Error("the refusal registered no input listener");
      }

      return input.value(event, ctx);
    },
  };
}

/** A resolver that expects `text` once and answers `refusal`. */
function resolverOf(
  text: string,
  ctx: ExtensionContext,
  refusal: Promise<{ readonly typedName: string } | undefined>,
): TypedRefusalResolver {
  const resolve = mock<TypedRefusalResolver>({ exactParams: true, name: "refusal resolver" });
  when(() =>
    resolve(
      text,
      It.matches((value) => value === ctx),
    ),
  )
    .thenReturn(refusal)
    .times(1);
  return resolve;
}

function expectRefusalPost(pi: ExtensionAPI): void {
  when(() => {
    pi.sendMessage(
      {
        customType: "claude-typed-refusal",
        content: REFUSAL_CONTENT,
        display: true,
        details: { status: "refused" },
      },
      { triggerTurn: false },
    );
  })
    .thenReturn()
    .times(1);
}

const strictContext = (): ExtensionContext =>
  mock<ExtensionContext>({ exactParams: true, name: "context" });

test("D-RG8-02: a line from another extension passes and asks no resolver", async () => {
  // arrange
  const resolve = mock<TypedRefusalResolver>({ exactParams: true, name: "refusal resolver" });
  const { pi, input } = registered(resolve);
  const ctx = strictContext();

  // act
  const result = await input(
    { type: "input", text: "/skill:demo-quiet", source: "extension" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(result, CONTINUE);
  verify(pi);
  verify(resolve);
});

test("D-RG8-02: a line whose item the user may type passes and posts nothing", async () => {
  // arrange
  const ctx = strictContext();
  const resolve = resolverOf("/demo:cmd a", ctx, Promise.resolve(undefined));
  const { pi, input } = registered(resolve);

  // act
  const result = await input({ type: "input", text: "/demo:cmd a", source: "interactive" }, ctx);

  // assert
  assert.deepStrictEqual(result, CONTINUE);
  verify(pi);
  verify(resolve);
});

for (const event of [
  { type: "input", text: "/skill:demo-quiet a b", source: "interactive" },
  { type: "input", text: "/skill:demo-quiet a b", source: "rpc" },
  { type: "input", text: "/skill:demo-quiet a b", source: "rpc", streamingBehavior: "steer" },
] satisfies InputEvent[]) {
  test(`D-RG8-01: a refused ${event.source} line${event.streamingBehavior === undefined ? "" : " typed during a run"} posts the refusal under the typed name and is handled`, async () => {
    // arrange
    const ctx = strictContext();
    const resolve = resolverOf(event.text, ctx, Promise.resolve({ typedName: "skill:demo-quiet" }));
    const { pi, input } = registered(resolve);
    expectRefusalPost(pi);

    // act
    const result = await input(event, ctx);

    // assert
    assert.deepStrictEqual(result, { action: "handled" });
    verify(pi);
    verify(resolve);
  });
}

test("NFR-2: a resolver that rejects gives one debug line and passes the line on", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const ctx = strictContext();
  const resolve = resolverOf("/skill:demo-quiet", ctx, Promise.reject(new Error("no commands")));
  const { pi, input } = registered(resolve);

  // act
  const result = await input(
    { type: "input", text: "/skill:demo-quiet", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(
    { result, logged },
    { result: CONTINUE, logged: ["[skills] typed refusal skipped: no commands"] },
  );
  verify(pi);
  verify(resolve);
});

test("NFR-2: a refusal whose post throws gives one debug line and is still handled", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const ctx = strictContext();
  const resolve = resolverOf(
    "/skill:demo-quiet",
    ctx,
    Promise.resolve({ typedName: "skill:demo-quiet" }),
  );
  const { pi, input } = registered(resolve);
  when(() => {
    pi.sendMessage(
      {
        customType: "claude-typed-refusal",
        content: REFUSAL_CONTENT,
        display: true,
        details: { status: "refused" },
      },
      { triggerTurn: false },
    );
  })
    .thenThrow(new Error("session gone"))
    .times(1);

  // act
  const result = await input(
    { type: "input", text: "/skill:demo-quiet", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(
    { result, logged },
    {
      result: { action: "handled" },
      logged: ["[skills] claude-typed-refusal message not posted: session gone"],
    },
  );
  verify(pi);
  verify(resolve);
});

test("T-06-05 / D-RG8-01: the registered renderer draws the refusal as plain text", () => {
  // arrange
  const resolve = mock<TypedRefusalResolver>({ exactParams: true, name: "refusal resolver" });
  const { renderer } = registered(resolve);

  // act
  const shown = renderer.value?.(
    {
      role: "custom",
      customType: "claude-typed-refusal",
      content: `${REFUSAL_CONTENT}\u001b[31m`,
      display: true,
      details: { status: "refused" },
      timestamp: 1,
    },
    mock<Parameters<Renderer>[1]>({ exactParams: true, name: "render options" }),
    mock<Theme>({ exactParams: true, name: "theme" }),
  );

  // assert
  assert.deepStrictEqual(shown?.render(400), new Text(REFUSAL_CONTENT).render(400));
});
