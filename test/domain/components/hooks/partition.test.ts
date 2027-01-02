import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  matcherMismatchedHooks,
  partitionHooks,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/partition.ts";

describe("partitionHooks", () => {
  test("keeps prompt and agent declarations that block skill shell commands", () => {
    // arrange
    const hooks = [
      { type: "prompt", prompt: "Check" },
      { type: "agent", prompt: "Check" },
    ];
    const config = { PreSkillShellCommand: [{ matcher: "Bash", hooks }] };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, { supported: config, dropped: [], mismatched: [] });
  });

  test("an invalid matcher for a blocking model hook still requires --partial", () => {
    // arrange
    const hooks = [{ type: "agent", prompt: "Check" }];
    const config = { PreSkillShellCommand: [{ matcher: "[", hooks }] };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {},
      dropped: [{ kind: "group", event: "PreSkillShellCommand", matcher: "[", cond: "regex" }],
      mismatched: [],
    });
  });

  test("keeps instruction hooks for startup and compaction and drops an unknown reason", () => {
    // arrange
    const hooks = [{ type: "command", command: "record" }];
    const config = {
      InstructionsLoaded: [
        { matcher: "compact", hooks },
        { matcher: "session_start", hooks },
        { matcher: "manual", hooks },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        InstructionsLoaded: [
          { matcher: "compact", hooks },
          { matcher: "session_start", hooks },
        ],
      },
      dropped: [
        { kind: "group", event: "InstructionsLoaded", matcher: "manual", cond: "closed-set" },
      ],
      mismatched: [],
    });
  });

  test("drops an invalid FileChanged pattern and keeps both ways to match every file", () => {
    // arrange
    const hooks = [{ type: "command", command: "refresh" }];
    const config = { FileChanged: [{ hooks }, { matcher: "[", hooks }, { matcher: "*", hooks }] };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: { FileChanged: [{ hooks }, { matcher: "*", hooks }] },
      dropped: [{ kind: "group", event: "FileChanged", matcher: "[", cond: "regex" }],
      mismatched: [],
    });
  });

  test("keeps the file names and command of a FileChanged hook and rejects a prompt", () => {
    // arrange
    const matcher = ".envrc|.env";
    const command = { type: "command", command: "refresh" };
    const prompt = { type: "prompt", prompt: "Check the file." };
    const config = { FileChanged: [{ matcher, hooks: [command, prompt] }] };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: { FileChanged: [{ matcher, hooks: [command] }] },
      dropped: [],
      mismatched: [{ event: "FileChanged", matcher, handlerType: "prompt" }],
    });
  });

  test("retains duplicate agents and a matching prompt in declaration order", () => {
    // arrange
    const agent = { type: "agent", prompt: "Check the call." };
    const prompt = { ...agent, type: "prompt" };
    const unsupported = { type: "future_type" };
    const config = {
      PreToolUse: [{ matcher: "Bash", hooks: [agent, unsupported, prompt, agent] }],
      SessionEnd: [{ hooks: [agent] }],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: { PreToolUse: [{ matcher: "Bash", hooks: [agent, prompt, agent] }] },
      dropped: [
        { kind: "handler", event: "PreToolUse", matcher: "Bash", handlerType: "future_type" },
      ],
      mismatched: [{ event: "SessionEnd", matcher: "", handlerType: "agent" }],
    });
  });

  test("retains prompt order across other handler types and separates mismatches and drops", () => {
    // arrange
    const first = { type: "prompt", prompt: "First" };
    const last = { type: "prompt", prompt: "Last" };
    const http = { type: "http", url: "http://127.0.0.1/check" };
    const command = { type: "command", command: "true" };
    const unsupported = { type: "future_type" };
    const config = {
      PreToolUse: [
        { matcher: "Bash", hooks: [http, first, unsupported, command, last] },
        { matcher: "Edit", hooks: [last, first] },
      ],
      SessionStart: [{ hooks: [first] }],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        PreToolUse: [
          { matcher: "Bash", hooks: [http, first, command, last] },
          { matcher: "Edit", hooks: [last, first] },
        ],
      },
      dropped: [
        { kind: "handler", event: "PreToolUse", matcher: "Bash", handlerType: "future_type" },
      ],
      mismatched: [{ event: "SessionStart", matcher: "", handlerType: "prompt" }],
    });
  });

  test("keeps an HTTP-only idle notification and rejects the same handler at session start", () => {
    // arrange
    const handler = { type: "http", url: "http://127.0.0.1/check" };
    const config = {
      Notification: [{ matcher: "idle_prompt", hooks: [handler] }],
      SessionStart: [{ hooks: [handler] }],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: { Notification: [{ matcher: "idle_prompt", hooks: [handler] }] },
      dropped: [],
      mismatched: [{ event: "SessionStart", matcher: "", handlerType: "http" }],
    });
  });

  test("keeps HTTP and command handlers in order across an unsupported sibling", () => {
    // arrange
    const http = { type: "http", url: "http://127.0.0.1/check" };
    const unsupported = { type: "future_type" };
    const command = { type: "command", command: "check" };
    const config = { PreToolUse: [{ matcher: "Bash", hooks: [http, unsupported, command] }] };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: { PreToolUse: [{ matcher: "Bash", hooks: [http, command] }] },
      dropped: [
        { kind: "handler", event: "PreToolUse", matcher: "Bash", handlerType: "future_type" },
      ],
      mismatched: [],
    });
  });

  test("returns an empty partition for an empty configuration", () => {
    // arrange
    const config = {};

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {},
      dropped: [],
      mismatched: [],
    });
  });

  test("keeps supported tool matchers in declaration order", () => {
    // arrange
    const config = {
      PreToolUse: [
        { matcher: "Edit", hooks: [{ type: "command", command: "edit" }] },
        { matcher: "mcp__github__issue", hooks: [{ type: "command", command: "issue" }] },
        { hooks: [{ type: "command", command: "all" }] },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        PreToolUse: [
          { matcher: "Edit", hooks: [{ type: "command", command: "edit" }] },
          { matcher: "mcp__github__issue", hooks: [{ type: "command", command: "issue" }] },
          { hooks: [{ type: "command", command: "all" }] },
        ],
      },
      dropped: [],
      mismatched: [],
    });
  });

  test("keeps a mixed matcher group with no dropped entries", () => {
    // arrange
    const config = {
      PreToolUse: [{ matcher: "Edit|ListAgents", hooks: [{ type: "command", command: "edit" }] }],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        PreToolUse: [{ matcher: "Edit|ListAgents", hooks: [{ type: "command", command: "edit" }] }],
      },
      dropped: [],
      mismatched: [],
    });
  });

  test("keeps exact lists with spaces and separators without widening an empty list", () => {
    // arrange
    const groups = [
      { matcher: "Read Write, Bash | Bash", hooks: [{ type: "command", command: "bash" }] },
      { matcher: " , | , ", hooks: [{ type: "command", command: "never" }] },
    ];

    // act
    const partition = partitionHooks({ PreToolUse: groups });

    // assert
    assert.deepStrictEqual(partition, {
      supported: { PreToolUse: groups },
      dropped: [],
      mismatched: [],
    });
  });

  test("keeps valid regex and exact groups beside invalid and unmapped groups", () => {
    // arrange
    const config = {
      PostToolUse: [
        { matcher: "Edit.*", hooks: [{ type: "command", command: "regex" }] },
        { matcher: "[", hooks: [{ type: "command", command: "invalid" }] },
        { matcher: "ListAgents", hooks: [{ type: "command", command: "unmapped" }] },
        { matcher: "Write", hooks: [{ type: "command", command: "write" }] },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        PostToolUse: [
          { matcher: "Edit.*", hooks: [{ type: "command", command: "regex" }] },
          { matcher: "Write", hooks: [{ type: "command", command: "write" }] },
        ],
      },
      dropped: [
        { kind: "group", event: "PostToolUse", matcher: "[", cond: "regex" },
        {
          kind: "group",
          event: "PostToolUse",
          matcher: "ListAgents",
          cond: "unmapped-tool",
        },
      ],
      mismatched: [],
    });
  });

  test("HMAT-02: keeps a tool group that names Agent or Task and drops one that names agent", () => {
    // arrange
    const config = {
      PreToolUse: [
        { matcher: "Agent", hooks: [{ type: "command", command: "agent" }] },
        { matcher: "Task", hooks: [{ type: "command", command: "task" }] },
        { matcher: "Agent|Task", hooks: [{ type: "command", command: "both" }] },
        { matcher: "agent", hooks: [{ type: "command", command: "lower" }] },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        PreToolUse: [
          { matcher: "Agent", hooks: [{ type: "command", command: "agent" }] },
          { matcher: "Task", hooks: [{ type: "command", command: "task" }] },
          { matcher: "Agent|Task", hooks: [{ type: "command", command: "both" }] },
        ],
      },
      dropped: [{ kind: "group", event: "PreToolUse", matcher: "agent", cond: "unmapped-tool" }],
      mismatched: [],
    });
  });

  test("keeps MCP whole regex groups as supported", () => {
    // arrange
    const config = {
      PreToolUse: [
        { matcher: "mcp__plugin_acme_db__.*", hooks: [{ type: "command", command: "prefix" }] },
        { matcher: "mcp__*", hooks: [{ type: "command", command: "wildcard" }] },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        PreToolUse: [
          { matcher: "mcp__plugin_acme_db__.*", hooks: [{ type: "command", command: "prefix" }] },
          { matcher: "mcp__*", hooks: [{ type: "command", command: "wildcard" }] },
        ],
      },
      dropped: [],
      mismatched: [],
    });
  });

  test("drops an unknown event", () => {
    // arrange
    const config = {
      PermissionDenied: [{ hooks: [{ type: "command", command: "notify" }] }],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {},
      dropped: [{ kind: "event", event: "PermissionDenied" }],
      mismatched: [],
    });
  });

  test("ignores a matcher on an event without matcher support", () => {
    // arrange
    const config = {
      UserPromptSubmit: [{ matcher: "prompt", hooks: [{ type: "command", command: "prompt" }] }],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        UserPromptSubmit: [{ matcher: "prompt", hooks: [{ type: "command", command: "prompt" }] }],
      },
      dropped: [],
      mismatched: [],
    });
  });

  test("keeps invalid, empty, and absent matchers on prompt and Stop groups", () => {
    // arrange
    const config = {
      UserPromptSubmit: [
        { matcher: "[", hooks: [{ type: "command", command: "invalid" }] },
        { matcher: "", hooks: [{ type: "command", command: "empty" }] },
        { hooks: [{ type: "command", command: "absent" }] },
      ],
      Stop: [
        { matcher: "[", hooks: [{ type: "command", command: "invalid" }] },
        { matcher: "", hooks: [{ type: "command", command: "empty" }] },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: config,
      dropped: [],
      mismatched: [],
    });
  });

  test("keeps absent and star matchers on events without matcher support", () => {
    // arrange
    const config = {
      Stop: [
        { hooks: [{ type: "command", command: "absent" }] },
        { matcher: "*", hooks: [{ type: "command", command: "star" }] },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        Stop: [
          { hooks: [{ type: "command", command: "absent" }] },
          { matcher: "*", hooks: [{ type: "command", command: "star" }] },
        ],
      },
      dropped: [],
      mismatched: [],
    });
  });

  test("D-PG6-21: keeps UserPromptExpansion groups and drops only an invalid pattern", () => {
    // arrange
    const config = {
      UserPromptExpansion: [
        { matcher: "deploy, ship", hooks: [{ type: "command", command: "list" }] },
        {
          matcher: "^claude-security:claude-security$",
          hooks: [{ type: "command", command: "regex" }],
        },
        { matcher: "", hooks: [{ type: "command", command: "empty" }] },
        { matcher: "[", hooks: [{ type: "command", command: "invalid" }] },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        UserPromptExpansion: [
          { matcher: "deploy, ship", hooks: [{ type: "command", command: "list" }] },
          {
            matcher: "^claude-security:claude-security$",
            hooks: [{ type: "command", command: "regex" }],
          },
          { matcher: "", hooks: [{ type: "command", command: "empty" }] },
        ],
      },
      dropped: [{ kind: "group", event: "UserPromptExpansion", matcher: "[", cond: "regex" }],
      mismatched: [],
    });
  });

  for (const event of ["SubagentStart", "SubagentStop"] as const) {
    test(`HEVT-08: keeps ${event} groups and drops only an invalid pattern`, () => {
      // arrange
      const kept = [
        { matcher: "demo:reviewer", hooks: [{ type: "command", command: "regex" }] },
        { matcher: "reviewer, worker", hooks: [{ type: "command", command: "list" }] },
        { matcher: "*", hooks: [{ type: "command", command: "star" }] },
      ];
      const config = {
        [event]: [...kept, { matcher: "[", hooks: [{ type: "command", command: "invalid" }] }],
      };

      // act
      const partition = partitionHooks(config);

      // assert
      assert.deepStrictEqual(partition, {
        supported: { [event]: kept },
        dropped: [{ kind: "group", event, matcher: "[", cond: "regex" }],
        mismatched: [],
      });
    });
  }

  test("D-RG3-02: keeps every PostModelSwitch group, an invalid pattern included", () => {
    // arrange
    const groups = [
      { matcher: "claude-opus-4-6", hooks: [{ type: "command", command: "exact" }] },
      { matcher: "opus, sonnet", hooks: [{ type: "command", command: "list" }] },
      { matcher: "^claude-(opus|sonnet)", hooks: [{ type: "command", command: "regex" }] },
      { matcher: "[", hooks: [{ type: "command", command: "invalid" }] },
      { matcher: "*", hooks: [{ type: "command", command: "star" }] },
      { hooks: [{ type: "command", command: "absent" }] },
    ];

    // act
    const partition = partitionHooks({ PostModelSwitch: groups });

    // assert
    assert.deepStrictEqual(partition, {
      supported: { PostModelSwitch: groups },
      dropped: [],
      mismatched: [],
    });
  });

  for (const { name, group } of [
    {
      name: "the matcher idle_prompt",
      group: { matcher: "idle_prompt", hooks: [{ type: "command", command: "idle" }] },
    },
    {
      name: "the matcher permission_prompt",
      group: { matcher: "permission_prompt", hooks: [{ type: "command", command: "permission" }] },
    },
    {
      name: "the matcher idle_prompt|permission_prompt",
      group: {
        matcher: "idle_prompt|permission_prompt",
        hooks: [{ type: "command", command: "list" }],
      },
    },
    {
      name: "the matcher *",
      group: { matcher: "*", hooks: [{ type: "command", command: "star" }] },
    },
    {
      name: "an empty matcher",
      group: { matcher: "", hooks: [{ type: "command", command: "empty" }] },
    },
    { name: "no matcher", group: { hooks: [{ type: "command", command: "absent" }] } },
    {
      name: "the invalid pattern idle_(",
      group: { matcher: "idle_(", hooks: [{ type: "command", command: "invalid" }] },
    },
  ]) {
    test(`D-RG9-03: keeps a Notification group with ${name} and drops nothing`, () => {
      // arrange
      const config = { Notification: [group] };

      // act
      const partition = partitionHooks(config);

      // assert
      assert.deepStrictEqual(partition, {
        supported: { Notification: [group] },
        dropped: [],
        mismatched: [],
      });
    });
  }

  test("HEVT-02: a prompt handler under a never-matching PostModelSwitch matcher is a type mismatch", () => {
    // arrange
    const config = {
      PostModelSwitch: [
        { matcher: "opus", hooks: [{ type: "prompt", prompt: "Check the model." }] },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {},
      dropped: [],
      mismatched: [{ event: "PostModelSwitch", matcher: "opus", handlerType: "prompt" }],
    });
  });

  test("keeps a closed-set value and drops values outside the set", () => {
    // arrange
    const config = {
      SessionStart: [
        { matcher: "startup", hooks: [{ type: "command", command: "start" }] },
        { matcher: "bogus", hooks: [{ type: "command", command: "bogus" }] },
      ],
      StopFailure: [
        { matcher: "rate_limit", hooks: [{ type: "command", command: "rate" }] },
        { matcher: "network_error", hooks: [{ type: "command", command: "unknown" }] },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        SessionStart: [{ matcher: "startup", hooks: [{ type: "command", command: "start" }] }],
        StopFailure: [{ matcher: "rate_limit", hooks: [{ type: "command", command: "rate" }] }],
      },
      dropped: [
        { kind: "group", event: "SessionStart", matcher: "bogus", cond: "closed-set" },
        { kind: "group", event: "StopFailure", matcher: "network_error", cond: "closed-set" },
      ],
      mismatched: [],
    });
  });

  for (const { event, matcher, kept } of [
    { event: "StopFailure", matcher: "rate_limit|overloaded", kept: true },
    { event: "StopFailure", matcher: "network_error|rate_limit", kept: true },
    { event: "StopFailure", matcher: "|rate_limit|", kept: true },
    { event: "StopFailure", matcher: "network_error|timeout", kept: false },
    { event: "StopFailure", matcher: "rate_limit|server-error", kept: true },
    { event: "StopFailure", matcher: "rate_limit,overloaded", kept: false },
    { event: "StopFailure", matcher: "|", kept: false },
    { event: "StopFailure", matcher: "Rate_Limit", kept: false },
    { event: "SessionStart", matcher: "reload, clear", kept: true },
    { event: "SessionEnd", matcher: "quit|clear", kept: true },
    { event: "PreCompact", matcher: "auto, manual", kept: true },
    { event: "PostCompact", matcher: " manual ", kept: true },
    { event: "SessionStart", matcher: "reload|quit", kept: false },
    { event: "SessionEnd", matcher: "Clear, Resume", kept: false },
    { event: "PreCompact", matcher: "threshold, overflow", kept: false },
    { event: "PostCompact", matcher: "manual.*", kept: true },
    { event: "PostCompact", matcher: ", |", kept: false },
  ] as const) {
    const group = { matcher, hooks: [{ type: "command", command: "observe" }] };
    const expected = kept
      ? { supported: { [event]: [group] }, dropped: [], mismatched: [] }
      : {
          supported: {},
          dropped: [{ kind: "group", event, matcher, cond: "closed-set" }],
          mismatched: [],
        };

    test(`partitions the ${event} matcher ${JSON.stringify(matcher)} as ${kept ? "kept" : "dropped"} (D-BG-302, CLOSEDLIST-01)`, () => {
      // arrange
      const config = { [event]: [group] };

      // act
      const partition = partitionHooks(config);

      // assert
      assert.deepStrictEqual(partition, expected);
    });
  }

  test("drops a group when every handler is unsupported", () => {
    // arrange
    const config = {
      PreToolUse: [
        {
          matcher: "Edit",
          hooks: [{ type: "future", prompt: "one" }, { type: "future_type" }],
        },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {},
      dropped: [
        { kind: "handler", event: "PreToolUse", matcher: "Edit", handlerType: "future" },
        { kind: "handler", event: "PreToolUse", matcher: "Edit", handlerType: "future_type" },
      ],
      mismatched: [],
    });
  });

  test("keeps command handlers around unsupported siblings", () => {
    // arrange
    const config = {
      PreToolUse: [
        {
          matcher: "Edit",
          hooks: [
            { type: "command", command: "first" },
            { type: "future_type" },
            { type: "command", command: "last" },
          ],
        },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        PreToolUse: [
          {
            matcher: "Edit",
            hooks: [
              { type: "command", command: "first" },
              { type: "command", command: "last" },
            ],
          },
        ],
      },
      dropped: [
        { kind: "handler", event: "PreToolUse", matcher: "Edit", handlerType: "future_type" },
      ],
      mismatched: [],
    });
  });

  test("keeps repeated equal handlers in their input positions", () => {
    // arrange
    const config = {
      PreToolUse: [
        {
          matcher: "Edit",
          hooks: [
            { type: "command", command: "repeat" },
            { type: "command", command: "middle" },
            { type: "command", command: "repeat" },
          ],
        },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        PreToolUse: [
          {
            matcher: "Edit",
            hooks: [
              { type: "command", command: "repeat" },
              { type: "command", command: "middle" },
              { type: "command", command: "repeat" },
            ],
          },
        ],
      },
      dropped: [],
      mismatched: [],
    });
  });

  test("orders rejected events, handlers, and groups by their input positions", () => {
    // arrange
    const config = {
      PermissionDenied: [{ hooks: [{ type: "command", command: "notify" }] }],
      PreToolUse: [
        {
          matcher: "Edit",
          hooks: [
            { type: "future", prompt: "drop-first" },
            { type: "command", command: "keep" },
            { type: "future_type" },
          ],
        },
        { matcher: "[", hooks: [{ type: "command", command: "invalid" }] },
      ],
      SessionStart: [{ matcher: "bogus", hooks: [{ type: "command", command: "bogus" }] }],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        PreToolUse: [
          {
            matcher: "Edit",
            hooks: [{ type: "command", command: "keep" }],
          },
        ],
      },
      dropped: [
        { kind: "event", event: "PermissionDenied" },
        { kind: "handler", event: "PreToolUse", matcher: "Edit", handlerType: "future" },
        { kind: "handler", event: "PreToolUse", matcher: "Edit", handlerType: "future_type" },
        { kind: "group", event: "PreToolUse", matcher: "[", cond: "regex" },
        { kind: "group", event: "SessionStart", matcher: "bogus", cond: "closed-set" },
      ],
      mismatched: [],
    });
  });

  test("HTYP-01: lists a prompt handler on SessionStart as mismatched and keeps its command sibling", () => {
    // arrange
    const config = {
      SessionStart: [
        {
          hooks: [
            { type: "command", command: "start" },
            { type: "prompt", prompt: "Check the session." },
          ],
        },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: { SessionStart: [{ hooks: [{ type: "command", command: "start" }] }] },
      dropped: [],
      mismatched: [{ event: "SessionStart", matcher: "", handlerType: "prompt" }],
    });
  });

  test("PHRN-12: keeps an agent handler on SubagentStop", () => {
    // arrange
    const config = {
      SubagentStop: [{ matcher: "reviewer", hooks: [{ type: "agent", prompt: "Check the end." }] }],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: config,
      dropped: [],
      mismatched: [],
    });
  });

  test("HTYP-01: puts each handler of a group in exactly one of the three lists", () => {
    // arrange
    const config = {
      SessionStart: [
        {
          matcher: "startup",
          hooks: [
            { type: "command", command: "start" },
            { type: "http", url: "https://hooks.invalid/" },
            { type: "prompt", prompt: "p" },
            { type: "agent", prompt: "a" },
            { type: "future_type" },
          ],
        },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        SessionStart: [{ matcher: "startup", hooks: [{ type: "command", command: "start" }] }],
      },
      dropped: [
        { kind: "handler", event: "SessionStart", matcher: "startup", handlerType: "future_type" },
      ],
      mismatched: [
        { event: "SessionStart", matcher: "startup", handlerType: "http" },
        { event: "SessionStart", matcher: "startup", handlerType: "prompt" },
        { event: "SessionStart", matcher: "startup", handlerType: "agent" },
      ],
    });
  });

  test("D-RG1-02: lists a group of only mismatched handlers under an unusable matcher as mismatched and drops no group", () => {
    // arrange
    const config = {
      PreCompact: [
        {
          matcher: "nightly",
          hooks: [
            { type: "prompt", prompt: "Check the compaction." },
            { type: "agent", prompt: "Review the compaction." },
          ],
        },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {},
      dropped: [],
      mismatched: [
        { event: "PreCompact", matcher: "nightly", handlerType: "prompt" },
        { event: "PreCompact", matcher: "nightly", handlerType: "agent" },
      ],
    });
  });

  test("D-RG1-02: lists the mismatched handlers of a mixed group under an unusable matcher and drops the group for the rest", () => {
    // arrange
    const config = {
      PreCompact: [
        {
          matcher: "nightly",
          hooks: [
            { type: "prompt", prompt: "Check the compaction." },
            { type: "command", command: "compact" },
            { type: "agent", prompt: "Review the compaction." },
          ],
        },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {},
      dropped: [{ kind: "group", event: "PreCompact", matcher: "nightly", cond: "closed-set" }],
      mismatched: [
        { event: "PreCompact", matcher: "nightly", handlerType: "prompt" },
        { event: "PreCompact", matcher: "nightly", handlerType: "agent" },
      ],
    });
  });

  test("D-RG1-02: keeps the command handler of a mixed group under a usable matcher and lists its mismatched sibling", () => {
    // arrange
    const config = {
      PreCompact: [
        {
          matcher: "manual",
          hooks: [
            { type: "prompt", prompt: "Check the compaction." },
            { type: "command", command: "compact" },
          ],
        },
      ],
    };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {
        PreCompact: [{ matcher: "manual", hooks: [{ type: "command", command: "compact" }] }],
      },
      dropped: [],
      mismatched: [{ event: "PreCompact", matcher: "manual", handlerType: "prompt" }],
    });
  });

  test("D-RG1-02: drops an empty group under an unusable matcher, as any group with no mismatched handler drops", () => {
    // arrange
    const config = { PreCompact: [{ matcher: "nightly", hooks: [] }] };

    // act
    const partition = partitionHooks(config);

    // assert
    assert.deepStrictEqual(partition, {
      supported: {},
      dropped: [{ kind: "group", event: "PreCompact", matcher: "nightly", cond: "closed-set" }],
      mismatched: [],
    });
  });
});

describe("matcherMismatchedHooks", () => {
  test("D-RG3-02: lists each handler under a PostModelSwitch matcher that matches no model name", () => {
    // arrange
    const config = {
      PostModelSwitch: [
        { matcher: "claude-opus-4-6", hooks: [{ type: "command", command: "exact" }] },
        { matcher: "opus, sonnet", hooks: [{ type: "command", command: "list" }] },
        { matcher: "^claude-(opus|sonnet)", hooks: [{ type: "command", command: "regex" }] },
        { matcher: "[", hooks: [{ type: "command", command: "invalid" }] },
        { matcher: "*", hooks: [{ type: "command", command: "star" }] },
        { hooks: [{ type: "command", command: "absent" }] },
      ],
    };

    // act
    const matcherMismatched = matcherMismatchedHooks(config);

    // assert
    assert.deepStrictEqual(matcherMismatched, [
      { event: "PostModelSwitch", matcher: "opus, sonnet" },
      { event: "PostModelSwitch", matcher: "[" },
    ]);
  });

  test("HEVT-02: lists each handler under a never-matching PostModelSwitch matcher in declaration order", () => {
    // arrange
    const config = {
      PostModelSwitch: [
        {
          matcher: "opus",
          hooks: [
            { type: "command", command: "first" },
            { type: "command", command: "second" },
          ],
        },
        { matcher: "claude-opus-4-6", hooks: [{ type: "command", command: "named" }] },
        { matcher: "gpt-5.*", hooks: [{ type: "command", command: "other" }] },
      ],
    };

    // act
    const matcherMismatched = matcherMismatchedHooks(config);

    // assert
    assert.deepStrictEqual(matcherMismatched, [
      { event: "PostModelSwitch", matcher: "opus" },
      { event: "PostModelSwitch", matcher: "opus" },
      { event: "PostModelSwitch", matcher: "gpt-5.*" },
    ]);
  });

  test("D-RG3-02: lists a handler whose regular expression is decided before one that never ends", () => {
    // arrange
    const config = {
      PostModelSwitch: [
        { matcher: "gpt-5.*", hooks: [{ type: "command", command: "decided" }] },
        { matcher: "(.*.*)*X", hooks: [{ type: "command", command: "slow" }] },
        { matcher: "gemini-.*", hooks: [{ type: "command", command: "undecided" }] },
        { matcher: "gpt-5.*", hooks: [{ type: "command", command: "again" }] },
      ],
    };

    // act
    const matcherMismatched = matcherMismatchedHooks(config);

    // assert
    assert.deepStrictEqual(matcherMismatched, [
      { event: "PostModelSwitch", matcher: "gpt-5.*" },
      { event: "PostModelSwitch", matcher: "gpt-5.*" },
    ]);
  });

  test("D-RG9-03: lists the PostModelSwitch handlers first, then each handler under a Notification matcher that matches neither supported type", () => {
    // arrange
    const config = {
      Notification: [
        {
          matcher: "auth_success",
          hooks: [
            { type: "command", command: "first" },
            { type: "command", command: "second" },
          ],
        },
      ],
      PostModelSwitch: [{ matcher: "opus", hooks: [{ type: "command", command: "model" }] }],
    };

    // act
    const matcherMismatched = matcherMismatchedHooks(config);

    // assert
    assert.deepStrictEqual(matcherMismatched, [
      { event: "PostModelSwitch", matcher: "opus" },
      { event: "Notification", matcher: "auth_success" },
      { event: "Notification", matcher: "auth_success" },
    ]);
  });

  test("D-RG9-03: accepts both idle and permission notification matchers", () => {
    // arrange
    const config = {
      Notification: [
        { matcher: "idle_prompt", hooks: [{ type: "command", command: "idle" }] },
        { matcher: "permission_prompt", hooks: [{ type: "command", command: "permission" }] },
      ],
    };

    // act
    const matcherMismatched = matcherMismatchedHooks(config);

    // assert
    assert.deepStrictEqual(matcherMismatched, []);
  });

  test("D-RG9-03: a config with no Notification group lists only its PostModelSwitch handlers", () => {
    // arrange
    const config = {
      PostModelSwitch: [
        { matcher: "idle_prompt", hooks: [{ type: "command", command: "model" }] },
        { matcher: "claude-opus-4-6", hooks: [{ type: "command", command: "named" }] },
      ],
    };

    // act
    const matcherMismatched = matcherMismatchedHooks(config);

    // assert
    assert.deepStrictEqual(matcherMismatched, [
      { event: "PostModelSwitch", matcher: "idle_prompt" },
    ]);
  });

  test("HEVT-02: a name matcher on another event is never a matcher mismatch", () => {
    // arrange
    const config = {
      UserPromptExpansion: [{ matcher: "opus", hooks: [{ type: "command", command: "expand" }] }],
    };

    // act
    const matcherMismatched = matcherMismatchedHooks(config);

    // assert
    assert.deepStrictEqual(matcherMismatched, []);
  });
});
