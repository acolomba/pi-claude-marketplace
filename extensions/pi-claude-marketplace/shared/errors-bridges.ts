// shared/errors-bridges.ts
//
// Typed error subclasses for bridge refusals. Each error type maps to one
// specific PRD failure mode; bridges throw these so callers can distinguish
// refusal categories via instanceof and so user-visible error messages are
// uniform.

import { workflowClaimantWords, WorkflowPlacementRefusedError } from "./errors.ts";
import { printable } from "./notification-mcp.ts";
import { redactAbsolutePaths } from "./redact-absolute-paths.ts";

import type { WorkflowClaimant } from "./errors.ts";
import type { PathContainmentError } from "./path-containment.ts";

/**
 * The (marketplace, plugin) tuple an agent name belongs to. Declared once so
 * the conflict's owner, the error's public `stagingFor` field and the
 * constructor parameter behind it all name the same two members rather than
 * three copies of them.
 */
export interface PluginCoordinate {
  readonly marketplace: string;
  readonly plugin: string;
}

/**
 * One ownership conflict surfaced by the agents-index when a generated
 * agent name in a stage operation is already owned by a different
 * (marketplace, plugin) tuple. AgentOwnershipConflictError carries an array
 * of these so callers can format multi-conflict messages.
 */
export interface AgentOwnershipConflict {
  readonly generatedName: string;
  readonly owner: PluginCoordinate;
}

/**
 * AG-9 / RN-4 refusal: one or more generated agent names in the new stage
 * operation are already owned by a different (marketplace, plugin) tuple.
 * Bridge collects ALL conflicts before throwing so the user sees a single
 * loud message naming every collision rather than a stutter of refusals.
 */
export class AgentOwnershipConflictError extends Error {
  readonly conflicts: readonly AgentOwnershipConflict[];
  readonly stagingFor: PluginCoordinate;
  constructor(stagingFor: PluginCoordinate, conflicts: readonly AgentOwnershipConflict[]) {
    const list = conflicts
      .map((c) => `"${c.generatedName}" already owned by ${c.owner.marketplace}/${c.owner.plugin}`)
      .join("; ");
    super(`Refusing to stage agents for ${stagingFor.marketplace}/${stagingFor.plugin}: ${list}.`);
    this.name = "AgentOwnershipConflictError";
    this.conflicts = Object.freeze([...conflicts]);
    this.stagingFor = Object.freeze({ ...stagingFor });
  }
}

/**
 * D-PL4-04 / D-PL4-08 refusal: a new agent's target holds a file the agents
 * commit would not replace. A dependency plan, an install preview, and an
 * update's WR-C check throw it before anything lands. The message names the
 * file through `redactAbsolutePaths`, so every preview refusal reads the same
 * and no absolute path reaches a row; `targetPath` keeps the full path.
 */
export class AgentTargetOccupiedError extends Error {
  readonly targetPath: string;
  constructor(targetPath: string) {
    super(
      `Cannot replace agent target with non-previous content at ${redactAbsolutePaths(targetPath)}`,
    );
    this.name = "AgentTargetOccupiedError";
    this.targetPath = targetPath;
  }
}

/**
 * AFILE-05 / MC-4 refusal: a server name being staged is already defined in
 * full by another of pi-mcp-adapter's config sources. `owningPath` is the
 * highest-precedence other source that defines it. `winningPath` is the source
 * the adapter loads under its later-wins precedence: the owner when it ranks
 * above the target file, else the target file itself.
 *
 * ANAME-03: `definedAs` is the owner's own key when it differs from
 * `serverName` only by `-` versus `_`, so the user can find the entry.
 */
export class McpServerCollisionError extends Error {
  readonly serverName: string;
  readonly owningPath: string;
  readonly winningPath: string;
  readonly definedAs?: string;
  constructor(serverName: string, owningPath: string, winningPath: string, otherKey?: string) {
    const folded = otherKey !== undefined && otherKey !== serverName;
    super(
      folded
        ? `Refusing to stage MCP server "${serverName}": ${owningPath} already defines "${otherKey}", which Pi treats as the same tool namespace because it does not tell "-" from "_".`
        : `Refusing to stage MCP server "${serverName}": ${owningPath} already defines it, and pi-mcp-adapter would load the definition in ${winningPath}.`,
    );
    this.name = "McpServerCollisionError";
    this.serverName = serverName;
    this.owningPath = owningPath;
    this.winningPath = winningPath;
    if (folded) {
      this.definedAs = otherKey;
    }
  }
}

/**
 * ANAME-03 refusal: two servers of one plugin map to one server key, or to
 * keys that differ only by `-` versus `_`, which Pi gives one tool namespace.
 * Either way one server would shadow the other. `servers` holds both declared
 * names and `keys` their keys, in declared order.
 */
export class McpServerKeyCollisionError extends Error {
  readonly pluginName: string;
  readonly servers: readonly [string, string];
  readonly keys: readonly [string, string];
  constructor(
    pluginName: string,
    servers: readonly [string, string],
    keys: readonly [string, string],
  ) {
    const subject = `Refusing to stage MCP servers "${servers[0]}" and "${servers[1]}" of plugin "${pluginName}"`;
    super(
      keys[0] === keys[1]
        ? `${subject}: both map to the server key "${keys[0]}".`
        : `${subject}: their server keys "${keys[0]}" and "${keys[1]}" differ only by "-" and "_", which Pi treats as one tool namespace.`,
    );
    this.name = "McpServerKeyCollisionError";
    this.pluginName = pluginName;
    this.servers = Object.freeze([servers[0], servers[1]] as const);
    this.keys = Object.freeze([keys[0], keys[1]] as const);
  }
}

const MCP_CONFIG_DEFECT_TEXT: Readonly<Record<McpConfigFileError["defect"], string>> = {
  "invalid-jsonc": "is not valid JSONC",
  "top-level-not-object": "does not hold a JSON object",
  "mcpServers-not-object": 'has an "mcpServers" value that is not an object',
  "mcp-servers-not-object": 'has an "mcp-servers" value that is not an object',
  "marker-not-valid": 'has a plugin entry whose "_piClaudeMarketplace" marker is not valid',
};

/**
 * AFILE-02 refusal: an MCP config file the bridge cannot read safely. The
 * operation stops before any write, so the file keeps its exact bytes.
 *
 * The message names the file and the defect only, and the error carries no
 * `cause`: Node's `JSON.parse` message can quote file content, and MCP
 * configs hold tokens. A `marker-not-valid` refusal also names the entry's key
 * and the marker member to fix, escaped as a notice escapes a name.
 */
export class McpConfigFileError extends Error {
  readonly filePath: string;
  readonly defect:
    | "invalid-jsonc"
    | "top-level-not-object"
    | "mcpServers-not-object"
    | "mcp-servers-not-object"
    | "marker-not-valid";
  readonly marker?: McpMarkerDefect;

  constructor(filePath: string, defect: McpConfigFileError["defect"], marker?: McpMarkerDefect) {
    const text =
      marker === undefined
        ? MCP_CONFIG_DEFECT_TEXT[defect]
        : `has the entry "${printable(marker.server)}" whose "_piClaudeMarketplace.${marker.member}" is not valid`;
    super(`MCP config ${filePath} ${text}; it was left unchanged.`);
    this.name = "McpConfigFileError";
    this.filePath = filePath;
    this.defect = defect;
    if (marker !== undefined) {
      this.marker = marker;
    }
  }
}

/** The entry and the marker member a `marker-not-valid` refusal names. */
export interface McpMarkerDefect {
  readonly server: string;
  readonly member: string;
}

/**
 * NFR-3: one MCP config file an unstage rewrote and the exact bytes it
 * wrote there. A prune rollback restores the file only while it still holds
 * these bytes.
 */
export interface McpWrittenFile {
  readonly path: string;
  readonly bytes: Buffer;
}

/**
 * PI-14: a workflows unstage that met a containment refusal (a symlink or an
 * escaping path at a recorded name). The refusal rides `refusal` (and
 * `Error.cause`) and is
 * the failure the user sees; a caller that must keep the class (the phase
 * ledger narrows on `PathContainmentError`) rethrows `refusal` bare.
 * `removedNames` lists the names whose envelope the loop had already removed
 * and that no failure holds back, so a caller can record them as dropped
 * before it surfaces the refusal.
 */
export class WorkflowsUnstageRefusedError extends Error {
  readonly removedNames: readonly string[];
  readonly refusal: PathContainmentError;
  constructor(removedNames: readonly string[], refusal: PathContainmentError) {
    super("Workflows unstage stopped on a containment refusal.", { cause: refusal });
    this.name = "WorkflowsUnstageRefusedError";
    this.removedNames = Object.freeze([...removedNames]);
    this.refusal = refusal;
  }
}

/**
 * Generic wrapper for prepare-time staging tmp failures (mkdtemp, partial
 * writes). Carries the underlying cause via Error.cause; downstream
 * callers may use appendLeakToError to surface cleanup leaks.
 */
export class BridgeStagingError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "BridgeStagingError";
  }
}

/**
 * D-RG17-09: the filled frontmatter of a skill or command does not parse, or
 * it reads other keys, tool limits or another agent than the author wrote.
 * Install writes path values and names there, and no option value (D-PO2-06).
 * The message names the component and no path. `cause` is the parse error.
 */
export class StagedFrontmatterChangedError extends BridgeStagingError {
  constructor(label: string, options?: ErrorOptions) {
    super(
      `${label} cannot be staged, because writing paths and names into its frontmatter would change its keys, its tool limits or its agent`,
      options,
    );
    this.name = "StagedFrontmatterChangedError";
  }
}

/**
 * CM-4: one command file whose relative path does not produce a valid
 * generated name (RN-2). `domain/name.ts` knows the failing segment but not
 * the directory the file came from, so the throw site and the call site each
 * hold half of the answer; this error is where they meet.
 *
 * The message names the source and the directory ONLY. The reason rides
 * `Error.cause`, so `causeChainTrailer` renders it exactly once -- inlining
 * it here as well would print it twice.
 */
export class CommandNameError extends Error {
  readonly sourceName: string;
  readonly commandsDir: string;

  constructor(sourceName: string, commandsDir: string, options?: ErrorOptions) {
    super(`invalid command source "${sourceName}" in "${commandsDir}"`, options);
    this.name = "CommandNameError";
    this.sourceName = sourceName;
    this.commandsDir = commandsDir;
  }
}

/**
 * D-SI-02: who holds a saved workflow name: the scope or the project whose
 * enabled record claims it, or `unknown` when no record that can be read does.
 */
export type WorkflowHolder = WorkflowClaimant | "unknown";

/**
 * WR-06 / D-SI-02: a workflow commit found content under a generated name this
 * plugin does not own. The engine's saved directory holds the user's own
 * hand-saved workflows and those of every other plugin, and it can be one
 * folder for both scopes. The `<plugin>:` prefix namespaces a name without
 * granting ownership of it.
 *
 * The commit never replaces that content, and it takes back the names it
 * already placed. The message names the workflow and its holder, never the path
 * of the file.
 */
export class WorkflowTargetOccupiedError extends WorkflowPlacementRefusedError {
  readonly reason = "workflow name taken";
  readonly workflow: string;
  readonly holder: WorkflowHolder;
  constructor(workflow: string, holder: WorkflowHolder) {
    super(
      holder === "unknown"
        ? `workflow "${workflow}" already exists, and no installation record this command could read claims it`
        : `workflow "${workflow}" is already installed by ${workflowClaimantWords(holder)}`,
    );
    this.name = "WorkflowTargetOccupiedError";
    this.workflow = workflow;
    this.holder = holder;
  }
}

/**
 * WR-05: a skill's frontmatter holds the key a staging writer rewrites in one
 * top-level node beside other keys, such as the flow mapping
 * `{name: x, description: y}`. The writer cannot replace that key without
 * dropping the others, so the install stops and names the skill and the line.
 */
export class SkillFrontmatterNodeError extends Error {
  readonly key: string;
  /** The 1-based line of the node, counting the opening `---` as line 1. */
  readonly line: number;
  readonly keys: readonly string[];
  /** The source name of the skill, once the staging loop knows it. */
  readonly skill: string | undefined;

  constructor(key: string, line: number, keys: readonly string[], skill?: string) {
    const subject =
      skill === undefined ? "The skill frontmatter" : `The frontmatter of the skill "${skill}"`;
    super(
      `${subject} holds "${key}" on line ${line.toString()} in one node with other keys ` +
        `(${keys.join(", ")}); write each key on its own line.`,
    );
    this.name = "SkillFrontmatterNodeError";
    this.key = key;
    this.line = line;
    this.keys = Object.freeze([...keys]);
    this.skill = skill;
  }
}

/**
 * D-PO3-04: a hook, a skill, or a command needs an option that has no value,
 * so it does not start. `remedies` are the sentences that say what the user
 * does about it. Claude Code's text names a command that Pi does not have, so
 * this text is the extension's.
 */
export class UnsetPluginOptionError extends Error {
  readonly key: string;
  constructor(key: string, remedies: readonly string[]) {
    super([`Plugin option "${key}" isn't set.`, ...remedies].join(" "));
    this.name = "UnsetPluginOptionError";
    this.key = key;
  }
}

/**
 * D-PG10-25: a hook names an option, and the install record's stored
 * `userConfig` does not parse, so no option has a value and the run fails
 * before the spawn. `plugin` is `<plugin>@<marketplace>`. For a hook that
 * names the option's variable, `key` is the rest of the variable's name,
 * because the record does not tell which key gives it (D-PO1-04).
 * Claude Code has no install record, so the text is this extension's. It
 * stays short because the hook notice cuts it, and the load's `{unreadable}`
 * row gives the full commands.
 */
export class UnreadablePluginOptionsError extends Error {
  readonly plugin: string;
  readonly key: string;
  constructor(plugin: string, key: string) {
    super(
      `Plugin option "${key}" can't be read: the options in the install record of ${plugin} ` +
        `do not parse. Disable and enable the plugin to restore them.`,
    );
    this.name = "UnreadablePluginOptionsError";
    this.plugin = plugin;
    this.key = key;
  }
}

/**
 * D-PO1-04: a hook names an option that has no usable value, because the
 * saved value does not fit the option or the saved values cannot be read. The
 * run fails before the spawn. `reason` is the resolver's sentence word for
 * word, and it never holds the saved value (D-PO1-09). The text is this
 * extension's: Claude Code runs the hook with a value that does not fit.
 *
 * D-PO2-07: a skill or a command that names such an option does not start.
 * `remedies` are the sentences that say what the user does about it; a hook
 * gives none, because its notice cuts the text.
 */
export class RefusedPluginOptionError extends Error {
  readonly key: string;
  readonly reason: string;
  constructor(key: string, reason: string, remedies: readonly string[] = []) {
    const ended = remedies.length === 0 || reason.endsWith(".") ? reason : `${reason}.`;
    super([`Plugin option "${key}" has no usable value.`, ended, ...remedies].join(" "));
    this.name = "RefusedPluginOptionError";
    this.key = key;
    this.reason = reason;
  }
}

/**
 * D-PO2-03: a shell command that the author wrote in a skill or a command
 * names an option whose value would add a command substitution or a line to
 * it, so the start stops. Claude Code stops there too, and its text shows the
 * command with the value in it. This text names only the option (D-PO1-09).
 */
export class OptionInCommandError extends Error {
  readonly key: string;
  constructor(key: string) {
    super(
      `Plugin option "${key}" can't go into a shell command, because its value holds "$(", ` +
        "a backtick, or a line break.",
    );
    this.name = "OptionInCommandError";
    this.key = key;
  }
}

/**
 * D-PO2-07: a skill or a command names an option, and the record of its plugin
 * cannot be read or found. Nobody knows then which value the option has, or
 * whether it is sensitive, so the start stops. `item` is the generated name of
 * the skill or the command. Claude Code has no install record, so the text is
 * this extension's. `reason` is a whole sentence.
 */
export class ContentOptionsUnavailableError extends Error {
  readonly item: string;
  readonly reason: string;
  constructor(item: string, reason: string) {
    super(`Can't read the plugin options that "${item}" names: ${reason}`);
    this.name = "ContentOptionsUnavailableError";
    this.item = item;
    this.reason = reason;
  }
}

/**
 * D-PG10-10: a shell-form hook command names `${user_config.*}`, set or not,
 * so it is not run: a spliced value would be parsed again by the shell.
 * `plugin` is `<plugin>@<marketplace>`. The text is Claude Code's,
 * verbatim.
 */
export class ShellFormOptionReferenceError extends Error {
  readonly plugin: string;
  readonly command: string;
  constructor(plugin: string, command: string) {
    super(
      `Hook from plugin ${plugin} references \${user_config.*} in a shell-form command. ` +
        "The substituted value would be re-parsed by the shell. Use exec form instead \u2014 " +
        '{"command": "<executable>", "args": ["${user_config.KEY}", ...]} \u2014 or read ' +
        `$CLAUDE_PLUGIN_OPTION_<KEY> from the hook's environment. Command: ${command}`,
    );
    this.name = "ShellFormOptionReferenceError";
    this.plugin = plugin;
    this.command = command;
  }
}

/**
 * D-RG10-03: a skill hook's command or an argument of it names
 * `${CLAUDE_PLUGIN_DATA}`, which only a plugin's own hooks get, so it is not
 * run. `plugin` is `<plugin>@<marketplace>`. The text is Claude Code's,
 * verbatim.
 */
export class SkillHookDataReferenceError extends Error {
  readonly plugin: string;
  constructor(plugin: string) {
    super(
      "Hook command references ${CLAUDE_PLUGIN_DATA} but only ${CLAUDE_PLUGIN_ROOT} is " +
        "available for skill hooks (${CLAUDE_PLUGIN_DATA} is plugin-only).",
    );
    this.name = "SkillHookDataReferenceError";
    this.plugin = plugin;
  }
}
