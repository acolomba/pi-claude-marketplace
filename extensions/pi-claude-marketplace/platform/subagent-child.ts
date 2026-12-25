// platform/subagent-child.ts
//
// MGRT-02 / D-MB-12: tells whether this process hosts pi-subagents background
// children. pi-subagents runs each background child as a session inside its
// detached runner process, and every ambient extension, this one included,
// loads into that session. A child must change no installation state, so its
// callers read this before a load-time write. It also reads the id of the
// session that launched a child (D-PG6-02), and the agent name that
// pi-subagents puts in a child's system prompt (D-PG6-01, D-RG6-04).
//
// pi-subagents is a soft dependency and is never imported: each variable name
// is a string literal here, read from an environment the caller passes in
// (production callers pass `process.env` itself, read when the event runs).

/**
 * The marker pi-subagents sets to `"1"` before any child session
 * starts: `src/runs/shared/child-runtime-config.js:6` names it
 * (`SUBAGENT_CHILD_ENV`), and `src/runs/background/subagent-runner.js:89`
 * sets it ("This process hosts child sessions").
 */
const SUBAGENT_CHILD_VARIABLE = "PI_SUBAGENT_CHILD";

/** The environment a caller reads the marker from. */
export type SubagentChildEnv = Readonly<Record<string, string | undefined>>;

/**
 * True exactly when `env` carries pi-subagents' child marker as the string
 * `"1"`, the value pi-subagents itself compares against.
 */
export function isSubagentChild(env: SubagentChildEnv): boolean {
  return env[SUBAGENT_CHILD_VARIABLE] === "1";
}

/**
 * The id of the session that launched a background child, which
 * pi-subagents names in
 * `src/runs/shared/child-runtime-config.js:13-14`
 * (`SUBAGENT_PARENT_SESSION_ENV`) and set in the runner's environment in
 * `src/runs/background/async-execution.js:543-555`. Its value is the
 * launching session's id, or that session's file when the session has no id.
 */
const SUBAGENT_PARENT_SESSION_VARIABLE = "PI_SUBAGENT_PARENT_SESSION";

/**
 * D-PG6-02: the launching session's id that pi-subagents put in `env`, or
 * `undefined` when the variable is unset or empty or holds a path
 * separator, because a value with one is pi-subagents' fallback to a session
 * file and not an id.
 */
export function subagentParentSessionId(env: SubagentChildEnv): string | undefined {
  const value = env[SUBAGENT_PARENT_SESSION_VARIABLE];
  return value === undefined || value === "" || /[/\\]/u.test(value) ? undefined : value;
}

// pi-subagents puts this tag, with the child's agent name in XML attribute
// form, before a child's system prompt section.
const ACTIVE_AGENT_PREFIX = /^<active_agent name="((?:[^"&<>]|&(?:amp|quot|lt|gt);)+)"\/>\n\n/;

const XML_ENTITY_VALUES = {
  "&amp;": "&",
  "&quot;": '"',
  "&lt;": "<",
  "&gt;": ">",
} as const;

function sectionAgentName(section: string | undefined): string | null | undefined {
  if (!section?.startsWith("<active_agent")) {
    return undefined;
  }

  const encoded = ACTIVE_AGENT_PREFIX.exec(section)?.[1];
  if (encoded === undefined) {
    return null;
  }

  return encoded.replace(
    /&(?:amp|quot|lt|gt);/g,
    (entity) => XML_ENTITY_VALUES[entity as keyof typeof XML_ENTITY_VALUES],
  );
}

/** The two system prompt sections of a session start, where pi-subagents tags a child's agent. */
export interface AgentPromptSections {
  readonly customPrompt?: string | undefined;
  readonly appendSystemPrompt?: string | undefined;
}

/**
 * D-PG6-01 / D-RG6-04: the agent name that pi-subagents tagged a child's
 * system prompt with: the name of a valid `<active_agent name="..."/>`
 * prefix in either section, `undefined` when no section starts with the tag,
 * and `null` for a malformed tag or two sections that name two agents.
 */
export function activeAgentName(sections: AgentPromptSections): string | null | undefined {
  const custom = sectionAgentName(sections.customPrompt);
  const appended = sectionAgentName(sections.appendSystemPrompt);
  if (
    custom === null ||
    appended === null ||
    (custom !== undefined && appended !== undefined && custom !== appended)
  ) {
    return null;
  }

  return custom ?? appended;
}
