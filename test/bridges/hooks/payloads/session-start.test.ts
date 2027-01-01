// Unit test for the SessionStart payload translator (PAYL-01) and its one
// mapping site (D-CF5-01, D-CF1-10..12, D-PG6-09, D-PG6-14, D-PG6-15).

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  claudeSessionStartSource,
  translateSessionStart,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/session-start.ts";

import type { SessionLaunchFacts } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/session-start.ts";
import type { TranslationContext } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts";
import type { SessionStartSource } from "../../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";
import type { SessionStartEvent } from "../../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

describe("claudeSessionStartSource", () => {
  const launches = [
    { holdsMessages: false, forkedByThisLaunch: false },
    { holdsMessages: true, forkedByThisLaunch: false },
    { holdsMessages: false, forkedByThisLaunch: true },
    { holdsMessages: true, forkedByThisLaunch: true },
  ] as const satisfies readonly SessionLaunchFacts[];

  for (const { reason, source } of [
    { reason: "new", source: "clear" },
    { reason: "resume", source: "resume" },
    { reason: "fork", source: "fork" },
  ] satisfies ReadonlyArray<{
    readonly reason: Exclude<SessionStartEvent["reason"], "reload" | "startup">;
    readonly source: SessionStartSource;
  }>) {
    for (const launch of launches) {
      test(`maps the Pi reason ${reason} to the source ${source} whatever the launch ${JSON.stringify(launch)} shows (D-CF5-01)`, () => {
        // arrange
        const expectedSource = source;

        // act
        const mappedSource = claudeSessionStartSource(reason, launch);

        // assert
        assert.strictEqual(mappedSource, expectedSource);
      });
    }
  }

  for (const { launch, source, shows } of [
    {
      launch: { holdsMessages: false, forkedByThisLaunch: false },
      source: "startup",
      shows: "no message and no fork",
    },
    {
      launch: { holdsMessages: true, forkedByThisLaunch: false },
      source: "resume",
      shows: "a message and no fork",
    },
    {
      launch: { holdsMessages: false, forkedByThisLaunch: true },
      source: "fork",
      shows: "a fork and no message",
    },
    {
      launch: { holdsMessages: true, forkedByThisLaunch: true },
      source: "fork",
      shows: "a fork and its copied messages",
    },
  ] satisfies ReadonlyArray<{
    readonly launch: SessionLaunchFacts;
    readonly source: SessionStartSource;
    readonly shows: string;
  }>) {
    test(`maps the Pi reason startup to the source ${source} when the launch shows ${shows} (D-PG6-14, D-PG6-15)`, () => {
      // arrange
      const expectedSource = source;

      // act
      const mappedSource = claudeSessionStartSource("startup", launch);

      // assert
      assert.strictEqual(mappedSource, expectedSource);
    });
  }
});

describe("translateSessionStart", () => {
  test("emits the complete SessionStart envelope with the startup source", () => {
    // arrange
    const context = {
      sessionId: "session-start-startup",
      transcriptPath: "/sessions/session-start-startup.jsonl",
      cwd: "/workspaces/session-start-startup",
    } satisfies TranslationContext;

    // act
    const payload = translateSessionStart({ source: "startup" }, context);

    // assert
    assert.deepStrictEqual(payload, {
      session_id: "session-start-startup",
      transcript_path: "/sessions/session-start-startup.jsonl",
      cwd: "/workspaces/session-start-startup",
      hook_event_name: "SessionStart",
      source: "startup",
    });
  });

  for (const source of ["resume", "clear", "compact", "fork"] satisfies SessionStartSource[]) {
    test(`writes the Claude-side source ${source} to the SessionStart envelope`, () => {
      // arrange
      const context = {
        sessionId: `session-start-${source}`,
        transcriptPath: `/sessions/session-start-${source}.jsonl`,
        cwd: `/workspaces/session-start-${source}`,
      } satisfies TranslationContext;

      // act
      const payload = translateSessionStart({ source }, context);

      // assert
      assert.deepStrictEqual(payload, {
        session_id: `session-start-${source}`,
        transcript_path: `/sessions/session-start-${source}.jsonl`,
        cwd: `/workspaces/session-start-${source}`,
        hook_event_name: "SessionStart",
        source,
      });
    });
  }

  test("writes no run delivery hint of a compaction to the SessionStart envelope (HKRL-03)", () => {
    // arrange
    const context = {
      sessionId: "session-start-startup",
      transcriptPath: "/sessions/session-start-startup.jsonl",
      cwd: "/workspaces/session-start-startup",
    } satisfies TranslationContext;

    // act
    const payload = translateSessionStart(
      { source: "compact", nextCallReadsSteer: () => true },
      context,
    );

    // assert
    assert.deepStrictEqual(payload, {
      session_id: "session-start-startup",
      transcript_path: "/sessions/session-start-startup.jsonl",
      cwd: "/workspaces/session-start-startup",
      hook_event_name: "SessionStart",
      source: "compact",
    });
  });

  for (const mcpToolHooks of ["left-out", "only"] as const) {
    test(`writes no side ${mcpToolHooks} of the MCP tool hooks to the SessionStart envelope (D-RG14-05)`, () => {
      // arrange
      const context = {
        sessionId: "session-start-clear",
        transcriptPath: "/sessions/session-start-clear.jsonl",
        cwd: "/workspaces/session-start-clear",
      } satisfies TranslationContext;

      // act
      const payload = translateSessionStart({ source: "clear", mcpToolHooks }, context);

      // assert
      assert.deepStrictEqual(payload, {
        session_id: "session-start-clear",
        transcript_path: "/sessions/session-start-clear.jsonl",
        cwd: "/workspaces/session-start-clear",
        hook_event_name: "SessionStart",
        source: "clear",
      });
    });
  }

  test("sends the model and the session title after the source (D-PG6-09)", () => {
    // arrange
    const context = {
      sessionId: "session-start-named",
      transcriptPath: "/sessions/session-start-named.jsonl",
      cwd: "/workspaces/session-start-named",
      model: "sonnet-5",
      sessionTitle: "Release prep",
    } satisfies TranslationContext;
    const expectedPayload = {
      session_id: "session-start-named",
      transcript_path: "/sessions/session-start-named.jsonl",
      cwd: "/workspaces/session-start-named",
      hook_event_name: "SessionStart",
      source: "compact",
      model: "sonnet-5",
      session_title: "Release prep",
    };

    // act
    const payload = translateSessionStart({ source: "compact" }, context);

    // assert
    assert.deepStrictEqual(payload, expectedPayload);
    assert.deepStrictEqual(Object.keys(payload), Object.keys(expectedPayload));
  });

  test("leaves out the model and the session title when the context has neither (D-PG6-09)", () => {
    // arrange
    const context = {
      sessionId: "session-start-unnamed",
      transcriptPath: "/sessions/session-start-unnamed.jsonl",
      cwd: "/workspaces/session-start-unnamed",
    } satisfies TranslationContext;

    // act
    const payload = translateSessionStart({ source: "resume" }, context);

    // assert
    assert.deepStrictEqual(payload, {
      session_id: "session-start-unnamed",
      transcript_path: "/sessions/session-start-unnamed.jsonl",
      cwd: "/workspaces/session-start-unnamed",
      hook_event_name: "SessionStart",
      source: "resume",
    });
    assert.strictEqual(Object.hasOwn(payload, "model"), false);
    assert.strictEqual(Object.hasOwn(payload, "session_title"), false);
  });

  test("accepts empty session, transcript, and working-directory values", () => {
    // arrange
    const context = {
      sessionId: "",
      transcriptPath: "",
      cwd: "",
    } satisfies TranslationContext;

    // act
    const payload = translateSessionStart({ source: "startup" }, context);

    // assert
    assert.deepStrictEqual(payload, {
      session_id: "",
      transcript_path: "",
      cwd: "",
      hook_event_name: "SessionStart",
      source: "startup",
    });
  });
});

test("D-PG6-10: sends no effort from a context that holds one, as SessionStart carries none upstream", () => {
  // arrange
  const context = {
    sessionId: "session-effort",
    transcriptPath: "/sessions/session-effort.jsonl",
    cwd: "/workspace/effort",
    effort: { level: "max" },
  } satisfies TranslationContext;

  // act
  const payload = translateSessionStart({ source: "startup" }, context);

  // assert
  assert.strictEqual(Object.hasOwn(payload, "effort"), false);
});

describe("resume estimates", () => {
  for (const [source, age, expired] of [
    ["fork", 300, false],
    ["resume", 301, true],
  ] as const) {
    test(`estimates the cost and expiry of a ${source} after ${age} seconds`, (t) => {
      // arrange
      t.mock.method(Date, "now", () => age * 1000);
      const extension = {
        sessionManager: {
          getBranch: () => [
            {
              type: "message",
              message: { role: "assistant" },
              timestamp: new Date(0).toISOString(),
            },
            { type: "message", message: { role: "user" } },
          ],
        },
        getContextUsage: () => ({ tokens: 2000 }),
        model: { promptCache: { short: 300, long: 300 }, cost: { input: 3, cacheWrite: 3.75 } },
      } as unknown as NonNullable<TranslationContext["extension"]>;

      // act
      const payload = translateSessionStart(
        { source },
        { extension, sessionId: "s", cwd: "/p", transcriptPath: "" },
      );

      // assert
      assert.deepStrictEqual(payload, {
        session_id: "s",
        cwd: "/p",
        transcript_path: "",
        hook_event_name: "SessionStart",
        source,
        seconds_since_last_response: age,
        context_tokens: 2000,
        prompt_cache_likely_expired: expired,
        estimated_cache_write_usd: 0.0075,
      });
    });
  }

  for (const [title, branch, fields] of [
    ["no answer", [], {}],
    [
      "an invalid timestamp",
      [{ type: "message", message: { role: "assistant" }, timestamp: "bad" }],
      {},
    ],
    [
      "a compaction",
      [
        { type: "message", message: { role: "assistant" }, timestamp: "bad" },
        { type: "compaction" },
      ],
      { prompt_cache_likely_expired: true },
    ],
    [
      "an unknown lifetime",
      [{ type: "message", message: { role: "assistant" }, timestamp: new Date(0).toISOString() }],
      { seconds_since_last_response: 1 },
    ],
  ] as const) {
    test(`reports only known facts for ${title}`, (t) => {
      // arrange
      t.mock.method(Date, "now", () => 1000);
      const extension = {
        sessionManager: { getBranch: () => branch },
        getContextUsage: () => undefined,
      } as unknown as NonNullable<TranslationContext["extension"]>;

      // act
      const payload = translateSessionStart(
        { source: "resume" },
        { extension, sessionId: "s", cwd: "/p", transcriptPath: "" },
      );

      // assert
      assert.deepStrictEqual(payload, {
        session_id: "s",
        cwd: "/p",
        transcript_path: "",
        hook_event_name: "SessionStart",
        source: "resume",
        ...fields,
      });
    });
  }
});
