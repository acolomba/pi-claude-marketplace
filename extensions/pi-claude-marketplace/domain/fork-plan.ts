// domain/fork-plan.ts
//
// FMRUN-04 / D-RG6-01: what a skill's or command's frontmatter says about a
// fork. Claude Code runs a `context: fork` body in a child agent and, when
// `background` is false, waits for the child's result. Only the
// frontmatter's own keys count, and each value is compared as written.
//
// D-RG6-02: print and json mode end with their one prompt, so there a fork
// always waits, as Claude Code's non-interactive run does. A second start of
// a skill whose fork still runs in the background waits for its child.

/** The fork that a frontmatter asks for. */
export interface ForkFrontmatter {
  /** The Claude agent the fork names, or undefined for Claude Code's general-purpose agent. */
  readonly agent: string | undefined;
  /** Whether the typed line waits for the child's result. */
  readonly waits: boolean;
  /** Set when the frontmatter has a `model`, also `inherit` or an empty one (D-CPL4-04). */
  readonly namesModel?: true;
}

/** The fork of one filled invocation: the frontmatter and the child's task. */
export interface ForkInvocation {
  readonly frontmatter: ForkFrontmatter;
  readonly task: string;
}

/** How a fork runs: waiting for its child, or beside the session. */
export type ForkLane = "wait" | "background";

// Claude Code reads `background` false from YAML false and from these words.
const WAITING_BACKGROUND_VALUES: ReadonlySet<unknown> = new Set([
  false,
  0,
  "false",
  "no",
  "off",
  "0",
]);

/** The fork that `frontmatter` asks for, or undefined when it asks for none. */
export function forkFrontmatterOf(
  frontmatter: Readonly<Record<string, unknown>>,
): ForkFrontmatter | undefined {
  if (!Object.hasOwn(frontmatter, "context") || frontmatter.context !== "fork") {
    return undefined;
  }

  const agent = Object.hasOwn(frontmatter, "agent") ? frontmatter.agent : undefined;
  const background = Object.hasOwn(frontmatter, "background") ? frontmatter.background : undefined;
  return {
    agent: typeof agent === "string" && agent !== "" ? agent : undefined,
    waits: WAITING_BACKGROUND_VALUES.has(
      typeof background === "string" ? background.toLowerCase() : background,
    ),
    ...(Object.hasOwn(frontmatter, "model") ? { namesModel: true } : {}),
  };
}

/**
 * D-RG6-02: the lane of `fork` in Pi's `mode`. A fork whose skill still
 * `running` in the background waits for its child, in every mode.
 */
export function forkLane(
  fork: ForkFrontmatter,
  mode: "tui" | "rpc" | "json" | "print",
  running: boolean,
): ForkLane {
  if (running || mode === "print" || mode === "json") {
    return "wait";
  }

  return fork.waits ? "wait" : "background";
}

/** The child's task: the skill's directory line, a blank line, and the filled body. */
export function skillForkTask(baseDir: string, body: string): string {
  return `Base directory for this skill: ${baseDir}\n\n${body}`;
}

/** Claude Code's text of a fork that the user stopped. */
export const FORK_INTERRUPTED = "[Request interrupted by user]";

/**
 * The ends of a fork that a tool result shows: the child's result, the
 * launch of a background child, or the refusal of a skill started again
 * inside its own fork.
 */
export type ForkToolEnd =
  | {
      readonly kind: "result";
      readonly status: "completed" | "failed" | "cancelled";
      readonly text: string;
    }
  | { readonly kind: "launched"; readonly asyncId: string }
  | { readonly kind: "refused" };

/**
 * D-RG6-02: Claude Code's line that names a background fork's run, with
 * pi-subagents' async id of the run in place of Claude Code's agent id.
 */
export function forkBackgroundLine(asyncId: string): string {
  return `Running in the background as ${asyncId}`;
}

// D-RG6-02: Claude Code's text of a skill, named by `claudeName`, whose fork
// runs in the background.
function forkLaunchText(claudeName: string, asyncId: string): string {
  return (
    `Skill "${claudeName}" launched (forked execution, running in the background).\n\n` +
    forkBackgroundLine(asyncId)
  );
}

// The em dash of Claude Code's refusal. It stays escaped because the
// fix-unicode-dashes hook rewrites a literal one.
const REFUSAL_DASH = "\u2014";

// D-RG6-06 / HTYP-08: Claude Code's text for a skill, named by `claudeName`,
// that is started again inside its own fork.
function sameForkRefusal(claudeName: string): string {
  return (
    `Skill ${claudeName} is already executing in this forked context ${REFUSAL_DASH} ` +
    "you are the subagent running it. Execute the instructions in the skill body " +
    "directly instead of re-invoking the Skill tool."
  );
}

/**
 * D-RG6-01: the tool result of a fork that the model started, named by
 * `claudeName`: Claude Code's foreground text with the child's result, its
 * background text with the run's id, or the text of a failed, stopped, or
 * refused fork as an error.
 */
export function forkToolText(
  claudeName: string,
  end: ForkToolEnd,
): { readonly text: string; readonly isError: boolean } {
  if (end.kind === "refused") {
    return { text: sameForkRefusal(claudeName), isError: true };
  }

  if (end.kind === "launched") {
    return { text: forkLaunchText(claudeName, end.asyncId), isError: false };
  }

  return end.status === "completed"
    ? {
        text: `Skill "${claudeName}" completed (forked execution).\n\nResult:\n${end.text}`,
        isError: false,
      }
    : { text: end.text, isError: true };
}
