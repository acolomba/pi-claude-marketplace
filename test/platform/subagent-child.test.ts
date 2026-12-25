import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  activeAgentName,
  isSubagentChild,
  subagentParentSessionId,
} from "../../extensions/pi-claude-marketplace/platform/subagent-child.ts";

import type {
  AgentPromptSections,
  SubagentChildEnv,
} from "../../extensions/pi-claude-marketplace/platform/subagent-child.ts";

describe("isSubagentChild", () => {
  test('MGRT-02: PI_SUBAGENT_CHILD "1" marks a pi-subagents background child', () => {
    // arrange
    const env = { PI_SUBAGENT_CHILD: "1" } satisfies SubagentChildEnv;

    // act
    const subagentChild = isSubagentChild(env);

    // assert
    assert.strictEqual(subagentChild, true);
  });

  for (const { label, env } of [
    { label: "an absent variable", env: {} },
    { label: '""', env: { PI_SUBAGENT_CHILD: "" } },
    { label: '"0"', env: { PI_SUBAGENT_CHILD: "0" } },
    { label: '"true"', env: { PI_SUBAGENT_CHILD: "true" } },
    { label: '" 1"', env: { PI_SUBAGENT_CHILD: " 1" } },
    { label: '"1 "', env: { PI_SUBAGENT_CHILD: "1 " } },
  ] satisfies { label: string; env: SubagentChildEnv }[]) {
    test(`MGRT-02: PI_SUBAGENT_CHILD ${label} does not mark a pi-subagents background child`, () => {
      // arrange
      const childEnv = env;

      // act
      const subagentChild = isSubagentChild(childEnv);

      // assert
      assert.strictEqual(subagentChild, false);
    });
  }
});

describe("subagentParentSessionId", () => {
  test("D-PG6-02: PI_SUBAGENT_PARENT_SESSION names the launching session's id", () => {
    // arrange
    const env = { PI_SUBAGENT_PARENT_SESSION: "session-1" } satisfies SubagentChildEnv;

    // act
    const parentSessionId = subagentParentSessionId(env);

    // assert
    assert.strictEqual(parentSessionId, "session-1");
  });

  for (const { label, env } of [
    { label: "an absent variable", env: {} },
    { label: "an empty value", env: { PI_SUBAGENT_PARENT_SESSION: "" } },
    {
      label: "a value with a slash",
      env: { PI_SUBAGENT_PARENT_SESSION: "/sessions/session-1.jsonl" },
    },
    {
      label: "a value with a backslash",
      env: { PI_SUBAGENT_PARENT_SESSION: "C:\\sessions\\session-1.jsonl" },
    },
  ] satisfies { label: string; env: SubagentChildEnv }[]) {
    test(`D-PG6-02: ${label} names no launching session id`, () => {
      // arrange
      const childEnv = env;

      // act
      const parentSessionId = subagentParentSessionId(childEnv);

      // assert
      assert.strictEqual(parentSessionId, undefined);
    });
  }
});

describe("activeAgentName", () => {
  for (const { title, sections, name } of [
    {
      title: "the custom prompt",
      sections: { customPrompt: '<active_agent name="demo:runner"/>\n\n' },
      name: "demo:runner",
    },
    {
      title: "the appended prompt",
      sections: { appendSystemPrompt: '<active_agent name="demo:runner"/>\n\n' },
      name: "demo:runner",
    },
    {
      title: "two sections that agree",
      sections: {
        customPrompt: '<active_agent name="demo:runner"/>\n\n',
        appendSystemPrompt: '<active_agent name="demo:runner"/>\n\n',
      },
      name: "demo:runner",
    },
    {
      title: "a name with escaped characters",
      sections: { customPrompt: '<active_agent name="a&amp;b&quot;c&lt;d&gt;e"/>\n\n' },
      name: 'a&b"c<d>e',
    },
    {
      title: "a name whose entities decode once",
      sections: { customPrompt: '<active_agent name="a&amp;quot;b"/>\n\n' },
      name: "a&quot;b",
    },
    {
      title: "a prefix followed by a second tag in the body",
      sections: {
        customPrompt: '<active_agent name="demo:runner"/>\n\n<active_agent name="spoof"/>',
      },
      name: "demo:runner",
    },
  ] satisfies { title: string; sections: AgentPromptSections; name: string }[]) {
    test(`D-PG6-01: reads the agent name of ${title}`, () => {
      // arrange
      const promptSections = sections;

      // act
      const agentName = activeAgentName(promptSections);

      // assert
      assert.strictEqual(agentName, name);
    });
  }

  for (const { title, sections } of [
    { title: "no section", sections: {} },
    { title: "prompt text with no tag", sections: { customPrompt: "ordinary prompt" } },
  ] satisfies { title: string; sections: AgentPromptSections }[]) {
    test(`D-PG6-01: reads no agent name from ${title}`, () => {
      // arrange
      const promptSections = sections;

      // act
      const agentName = activeAgentName(promptSections);

      // assert
      assert.strictEqual(agentName, undefined);
    });
  }

  for (const { title, sections } of [
    { title: "an empty name", sections: { customPrompt: '<active_agent name=""/>\n\n' } },
    {
      title: "an entity the tag does not use",
      sections: { customPrompt: '<active_agent name="a&apos;b"/>\n\n' },
    },
    {
      title: "a tag with one line break after it",
      sections: { customPrompt: '<active_agent name="demo:runner"/>\nbody' },
    },
    {
      title: "a name in single quotes",
      sections: { customPrompt: "<active_agent name='demo:runner'/>\n\n" },
    },
    {
      title: "a malformed appended tag",
      sections: { appendSystemPrompt: '<active_agent name="demo"/>\n' },
    },
    {
      title: "two sections that name two agents",
      sections: {
        customPrompt: '<active_agent name="first"/>\n\n',
        appendSystemPrompt: '<active_agent name="second"/>\n\n',
      },
    },
  ] satisfies { title: string; sections: AgentPromptSections }[]) {
    test(`D-PG6-01: reads ${title} as an unreadable agent name`, () => {
      // arrange
      const promptSections = sections;

      // act
      const agentName = activeAgentName(promptSections);

      // assert
      assert.strictEqual(agentName, null);
    });
  }
});
