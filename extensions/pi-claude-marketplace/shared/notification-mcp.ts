import {
  correctSavedFiles,
  optionFileNames,
  optionRemedies,
  type OptionStoreFile,
} from "./option-remedies.ts";

import type {
  McpAgentGrantLeftOutNotice,
  McpAgentNotUpdatedNotice,
  McpCaFileRemovedNotice,
  McpConfigFileNotice,
  McpConfigNoticeSection,
  McpCredentialsBlankedNotice,
  McpEntryFieldsDroppedNotice,
  McpOptionBlockedNotice,
  McpOverrideKeptNotice,
  McpServerNameHolder,
  McpServerNameTakenNotice,
  McpToolRulesUnenforcedNotice,
  McpVariablesMissingNotice,
  RenderedMcpConfigNotice,
} from "./notification-types.ts";

/**
 * shared/notification-mcp.ts -- the text of the MCP config notices
 * (AFILE-04). Resolve hands it folded,
 * deduplicated, sorted, and redacted values; the text strategy in
 * notification-grammar.ts returns what it composes. It imports neither the
 * dispatcher nor resolve.
 *
 * A line names the scope, the file basename, the plugin, the server, the agent,
 * and names of entry fields, environment variables, tool permission fields,
 * options, or tools only, so it carries no absolute path and no value
 * (AVAR-05). Plugin, server, marketplace, agent, and tool names come from
 * plugin or config files, so `printable` escapes their control and format
 * characters and their line and paragraph separators.
 */

const MCP_CONFIG_NOTICE_SUMMARIES = {
  "comments-dropped": "MCP config comments removed.",
  "left-unchanged": "MCP config left unchanged.",
  "override-kept": "MCP server override kept.",
  "variables-missing": "MCP server variables not set.",
  "credentials-blanked": "MCP server credentials withheld.",
  "tool-rules-unenforced": "MCP server tool rules not enforced.",
  "ca-file-removed": "MCP server caFile removed.",
  "entry-fields-dropped": "MCP server fields dropped.",
  "server-name-taken": "MCP server name taken.",
  "agent-grant-left-out": "MCP tools of an agent left out.",
  "agent-not-updated": "Agent not updated.",
  "option-blocked": "MCP server left out.",
} as const satisfies Record<McpConfigNoticeSection, string>;

/** A control, a format character such as a bidi control, or a line or paragraph separator. */
const ESCAPED_CODE_POINT = /^[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]$/u;

/** `\u` and four lowercase hex digits for each UTF-16 code unit of `char`. */
function codeUnitEscapes(char: string): string {
  let escaped = "";
  for (let index = 0; index < char.length; index += 1) {
    // A one-unit slice keeps a surrogate half apart from its pair, so
    // `codePointAt` reads the code unit, not the astral code point.
    const unit = Number(char.slice(index, index + 1).codePointAt(0));
    escaped += String.raw`\u${unit.toString(16).padStart(4, "0")}`;
  }

  return escaped;
}

/**
 * AFILE-06, AVAR-04, AVAR-05, ANAME-07: escapes each control, format, line
 * separator and paragraph separator code point, so a file-derived name cannot
 * move the cursor, end a line, or reorder the text around it in the notice.
 * The install cascade's invalid-id cause uses it too (D-PL3-14).
 */
export function printable(text: string): string {
  return Array.from(text, (char) =>
    ESCAPED_CODE_POINT.test(char) ? codeUnitEscapes(char) : char,
  ).join("");
}

/**
 * D-PO5-03: where a server is. A server that runs from memory has no entry, so
 * its notice has no `file` and the line names the scope only.
 */
function serverPlace({
  scope,
  file,
}: Pick<RenderedMcpConfigNotice, "scope"> & { readonly file?: string }): string {
  return file === undefined ? `in the ${scope} scope` : `in the ${scope}-scope ${file}`;
}

function mcpConfigFileLine(notice: McpConfigFileNotice): string {
  return notice.kind === "comments-dropped"
    ? `The ${notice.scope}-scope ${notice.file} was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.`
    : `The ${notice.scope}-scope ${notice.file} is not a valid MCP config, so it was left unchanged. Fix it before you install or update a plugin that has MCP servers.`;
}

function mcpOverrideKeptLine(notice: McpOverrideKeptNotice): string {
  return `${printable(notice.plugin)} now provides "${printable(notice.server)}" ${serverPlace(notice)}. Your override for "${printable(notice.server)}" is kept, but these fields of it stop applying: ${notice.fields.map(printable).join(", ")}. It comes back when you uninstall or disable ${printable(notice.plugin)}.`;
}

function mcpVariablesMissingLine(notice: McpVariablesMissingNotice): string {
  return `Server "${printable(notice.server)}" from ${printable(notice.plugin)} ${serverPlace(notice)} uses environment variables that were not set at install: ${notice.names.join(", ")}.`;
}

function mcpCredentialsBlankedLine(notice: McpCredentialsBlankedNotice): string {
  const blanked =
    notice.file === undefined
      ? "The server gets empty values for them."
      : "They were written as empty values.";
  return `Server "${printable(notice.server)}" from ${printable(notice.plugin)} ${serverPlace(notice)} references credential variables that Claude Code never sends to a remote server: ${notice.names.join(", ")}. ${blanked}`;
}

function mcpToolRulesUnenforcedLine(notice: McpToolRulesUnenforcedNotice): string {
  return `Server "${printable(notice.server)}" from ${printable(notice.plugin)} ${serverPlace(notice)} declares tool permission rules that pi-mcp-adapter does not enforce: ${notice.fields.join(", ")}. Its tools run without these rules.`;
}

// D-PG9-14: what the line says about the server for each reason.
const CA_FILE_REMOVED_CAUSES = {
  "not-https":
    "is not an https server, so its entry no longer holds your caFile: pi-mcp-adapter accepts a caFile only on an https server.",
  "origin-changed":
    "is now an https server, but your caFile was set for another origin or for a server with no url, so its entry no longer holds it: pi-mcp-adapter uses a caFile only for the origin of the server's url. Set it on the entry again if the server at the new origin needs it.",
  "url-unresolved":
    "has a new url, and its old or new url names a variable that is not set or does not read as a url, so the two origins could not be compared and its entry no longer holds your caFile. Set it on the entry again if the server needs it.",
  "entry-removed":
    "was removed, and your caFile on it was not kept with your other fields: a caFile applies only to the url it was set for, and this extension keeps no url for a removed server. Set it on the entry again if the server comes back.",
} as const satisfies Record<McpCaFileRemovedNotice["reason"], string>;

function mcpCaFileRemovedLine(notice: McpCaFileRemovedNotice): string {
  return `Server "${printable(notice.server)}" from ${printable(notice.plugin)} ${serverPlace(notice)} ${CA_FILE_REMOVED_CAUSES[notice.reason]}`;
}

function mcpEntryFieldsDroppedLine(notice: McpEntryFieldsDroppedNotice): string {
  return `Server "${printable(notice.server)}" from ${printable(notice.plugin)} no longer has an entry ${serverPlace(notice)}, because its command, arguments, or address hold a secret. It runs without an entry, and these fields that you set on the entry do not apply to it: ${notice.fields.map(printable).join(", ")}.`;
}

// D-PO5-03: what has the name of the server, and what the user does about it.
// pi-mcp-adapter does not tell what holds the name for `other`. A reload comes
// first there, because pi-mcp-adapter can still hold an entry that this
// extension removed from a file after pi-mcp-adapter read it.
function serverNameTakenCause(notice: McpServerNameTakenNotice): string {
  const causes = {
    installation: `another installed plugin, or ${printable(notice.plugin)} in the other scope, has a server with this name. Disable or uninstall one of the two, and then run /reload.`,
    "user-file":
      "the user-scope mcp-adapter.json has an entry with this name. Remove the entry, and then run /reload.",
    "project-file":
      "the project-scope mcp-adapter.json has an entry with this name. Remove the entry, and then run /reload.",
    other:
      "pi-mcp-adapter already has a server with this name. Run /reload. If you see this message again, another MCP configuration file or another extension uses the name. Remove or rename the server there.",
  } satisfies Record<McpServerNameHolder, string>;
  return causes[notice.holder];
}

function mcpServerNameTakenLine(notice: McpServerNameTakenNotice): string {
  return `Server "${printable(notice.server)}" from ${printable(notice.plugin)} ${serverPlace({ scope: notice.scope })} was not started, because ${serverNameTakenCause(notice)}`;
}

/**
 * D-PO5-04: what an agent does not get of a server that runs from memory, why,
 * and how the user gives the agent all tools of the server. It is the part of
 * the line after its subject. The warning in the agent's file and the note of
 * `info` use it too, each after a subject of its own.
 */
export function agentGrantLeftOut(
  notice: Pick<McpAgentGrantLeftOutNotice, "server" | "serverTool" | "tools" | "starts">,
): string {
  const server = `the server "${printable(notice.server)}"`;
  const fact =
    notice.tools.length === 0
      ? `does not get ${server}, because the agent denies one or more of its tools.`
      : `does not get these tools of ${server}: ${notice.tools.map(printable).join(", ")}.`;
  return [
    fact,
    ...(notice.starts
      ? []
      : ["No tool of the agent's list is left, so pi-subagents does not start the agent."]),
    "The command, arguments, or address of the server hold a secret, so the server runs without an entry, and pi-subagents can give an agent only all tools of such a server.",
    `To give the agent all of them, name ${printable(notice.serverTool)} in the tools of a pi-subagents agent override.`,
  ].join(" ");
}

function mcpAgentGrantLeftOutLine(notice: McpAgentGrantLeftOutNotice): string {
  return `Agent "${printable(notice.agent)}" from ${printable(notice.plugin)} ${serverPlace(notice)} ${agentGrantLeftOut(notice)}`;
}

function mcpAgentNotUpdatedLine(notice: McpAgentNotUpdatedNotice): string {
  return `Agent "${printable(notice.agent)}" from ${printable(notice.plugin)} ${serverPlace(notice)} was not brought up to date, because another Pi process or command was changing the same scope. Until then, pi-subagents can refuse to start it, or it can use an earlier option value. Run /reload.`;
}

// D-PO1-05 / D-PG10-11: why the line says that the server is held back, for
// each reason but `unreadable`, whose text names the files (D-PO4-02).
const OPTION_BLOCKED_CAUSES = {
  refused: "the saved values of these plugin options cannot be used",
  "too-long":
    "the values of these plugin options are too long for an environment variable (over 128 KB)",
  unset: "it names plugin options that have no value",
  "home-path": "plugin options at the start of its command or arguments hold a home path",
} as const satisfies Record<Exclude<McpOptionBlockedNotice["reason"], "unreadable">, string>;

/**
 * The files of the user that a server with the reason `unreadable` waits for. A
 * notice names none when the stored options of the install record do not parse.
 */
function awaitedFiles({ unread = [] }: McpOptionBlockedNotice): readonly OptionStoreFile[] {
  return unread.length === 0 ? ["claude-plugins.json"] : unread;
}

function optionBlockedCause(notice: McpOptionBlockedNotice): string {
  return notice.reason === "unreadable"
    ? `the saved option values in ${optionFileNames(awaitedFiles(notice))} cannot be read`
    : OPTION_BLOCKED_CAUSES[notice.reason];
}

/**
 * What the user does about the keys of a notice.
 */
function optionBlockedRemedies(
  notice: McpOptionBlockedNotice,
  keys: readonly string[],
): readonly string[] {
  switch (notice.reason) {
    case "unreadable":
      return [correctSavedFiles(awaitedFiles(notice))];
    case "refused":
    case "too-long":
    case "unset":
    case "home-path": {
      const undeclared = (notice.undeclared ?? []).map(printable);
      return optionRemedies({
        id: printable(`${notice.plugin}@${notice.marketplace}`),
        keys,
        // A key that the plugin does not declare has no default, so its value is a saved one.
        savedRefused: notice.reason === "unset" ? [] : undeclared,
        undeclared,
        unread: notice.unread,
      });
    }
  }
}

function mcpOptionBlockedLine(notice: McpOptionBlockedNotice): string {
  const keys = notice.names.map(printable);
  const fact = `Server "${printable(notice.server)}" from ${printable(notice.plugin)} is held back ${serverPlace(notice)}, because ${optionBlockedCause(notice)}: ${keys.join(", ")}.`;
  return [fact, ...optionBlockedRemedies(notice, keys)].join(" ");
}

/**
 * AFILE-04 / AFILE-06 / AVAR-04 / ANAME-07 / D-PG9-14 / D-PG10-21 / D-PO5-03 /
 * D-PO5-04: the one line a notice renders. Resolve also keys duplicate removal
 * on it, so two notices that read the same render once.
 */
export function mcpConfigNoticeLine(notice: RenderedMcpConfigNotice): string {
  switch (notice.kind) {
    case "comments-dropped":
    case "left-unchanged":
      return mcpConfigFileLine(notice);
    case "override-kept":
      return mcpOverrideKeptLine(notice);
    case "variables-missing":
      return mcpVariablesMissingLine(notice);
    case "credentials-blanked":
      return mcpCredentialsBlankedLine(notice);
    case "tool-rules-unenforced":
      return mcpToolRulesUnenforcedLine(notice);
    case "ca-file-removed":
      return mcpCaFileRemovedLine(notice);
    case "entry-fields-dropped":
      return mcpEntryFieldsDroppedLine(notice);
    case "server-name-taken":
      return mcpServerNameTakenLine(notice);
    case "agent-grant-left-out":
      return mcpAgentGrantLeftOutLine(notice);
    case "agent-not-updated":
      return mcpAgentNotUpdatedLine(notice);
    case "option-blocked":
      return mcpOptionBlockedLine(notice);
  }
}

/**
 * AFILE-04: one notice section as text: its summary line, a blank line, then
 * one line per notice. The host UI prepends the `Warning:` label to the
 * summary line. `test/architecture/mcp-config-notices.test.ts` locks the
 * bytes against the catalog blocks in `docs/output-catalog.md`.
 */
export function composeMcpConfigNoticesText(
  section: McpConfigNoticeSection,
  notices: readonly RenderedMcpConfigNotice[],
): string {
  return `${MCP_CONFIG_NOTICE_SUMMARIES[section]}\n\n${notices.map((notice) => mcpConfigNoticeLine(notice)).join("\n")}`;
}
