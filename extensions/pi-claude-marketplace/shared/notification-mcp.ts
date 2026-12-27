import {
  correctionFirst,
  correctSavedFiles,
  optionFileNames,
  optionRemedies,
  type OptionStoreFile,
} from "./option-remedies.ts";

import type {
  McpCaFileRemovedNotice,
  McpConfigFileNotice,
  McpConfigNoticeSection,
  McpCredentialsBlankedNotice,
  McpOptionBlockedNotice,
  McpOverrideKeptNotice,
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
 * A line names the scope, the file basename, the plugin, the server, and
 * override field names, environment variable names, or tool permission field
 * names only, so it carries no absolute path and no value (AVAR-05). Plugin,
 * server, and marketplace names come from plugin or
 * config files, so `printable` escapes their control and format characters
 * and their line and paragraph separators.
 */

const MCP_CONFIG_NOTICE_SUMMARIES = {
  "comments-dropped": "MCP config comments removed.",
  "left-unchanged": "MCP config left unchanged.",
  "override-kept": "MCP server override kept.",
  "variables-missing": "MCP server variables not set.",
  "credentials-blanked": "MCP server credentials withheld.",
  "tool-rules-unenforced": "MCP server tool rules not enforced.",
  "ca-file-removed": "MCP server caFile removed.",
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

function mcpConfigFileLine(notice: McpConfigFileNotice): string {
  return notice.kind === "comments-dropped"
    ? `The ${notice.scope}-scope ${notice.file} was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.`
    : `The ${notice.scope}-scope ${notice.file} is not a valid MCP config, so it was left unchanged. Fix it before you install or update a plugin that has MCP servers.`;
}

function mcpOverrideKeptLine(notice: McpOverrideKeptNotice): string {
  return `${printable(notice.plugin)} now provides "${printable(notice.server)}" in the ${notice.scope}-scope ${notice.file}. Your override for "${printable(notice.server)}" is kept, but these fields of it stop applying: ${notice.fields.map(printable).join(", ")}. It comes back when you uninstall or disable ${printable(notice.plugin)}.`;
}

function mcpVariablesMissingLine(notice: McpVariablesMissingNotice): string {
  return `Server "${printable(notice.server)}" from ${printable(notice.plugin)} in the ${notice.scope}-scope ${notice.file} uses environment variables that were not set at install: ${notice.names.join(", ")}.`;
}

function mcpCredentialsBlankedLine(notice: McpCredentialsBlankedNotice): string {
  return `Server "${printable(notice.server)}" from ${printable(notice.plugin)} in the ${notice.scope}-scope ${notice.file} references credential variables that Claude Code never sends to a remote server: ${notice.names.join(", ")}. They were written as empty values.`;
}

function mcpToolRulesUnenforcedLine(notice: McpToolRulesUnenforcedNotice): string {
  return `Server "${printable(notice.server)}" from ${printable(notice.plugin)} in the ${notice.scope}-scope ${notice.file} declares tool permission rules that pi-mcp-adapter does not enforce: ${notice.fields.join(", ")}. Its tools run without these rules.`;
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
  return `Server "${printable(notice.server)}" from ${printable(notice.plugin)} in the ${notice.scope}-scope ${notice.file} ${CA_FILE_REMOVED_CAUSES[notice.reason]}`;
}

// D-PO1-05 / D-PG10-11: why the line says that the server is held back, for
// each reason but `unreadable`, whose text names the files (D-PO4-02).
const OPTION_BLOCKED_CAUSES = {
  secret: "it names secret plugin options, and this server cannot get a secret yet",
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
 * What the user does about the keys that are a secret only because their value
 * stands in the secrets file: a new save moves the value (D-PO4-02). The text
 * does not promise that the server starts, because the server can name another
 * secret too.
 */
function resaveRemedies(notice: McpOptionBlockedNotice): readonly string[] {
  const keys = (notice.resavable ?? []).map(printable);
  if (keys.length === 0) {
    return [];
  }

  const [facts, values] =
    keys.length === 1
      ? ["is a secret only because its value stands", "the value"]
      : ["are secrets only because their values stand", "the values"];
  const id = printable(`${notice.plugin}@${notice.marketplace}`);
  return [
    `${keys.join(", ")} ${facts} in claude-plugins.secrets.json.`,
    ...correctionFirst(notice.unread ?? []),
    `To change this, save ${values} again with /claude:plugin configure ${id} KEY=VALUE, and then run /reload.`,
  ];
}

/**
 * What the user does about the keys of a notice. A server that names an option
 * that its plugin marks as sensitive in a field other than `env` has no next step,
 * because no server gets a secret there yet (D-PO4-04, D-PO5-01).
 */
function optionBlockedRemedies(
  notice: McpOptionBlockedNotice,
  keys: readonly string[],
): readonly string[] {
  switch (notice.reason) {
    case "secret":
      return resaveRemedies(notice);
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
  const fact = `Server "${printable(notice.server)}" from ${printable(notice.plugin)} is held back in the ${notice.scope}-scope ${notice.file}, because ${optionBlockedCause(notice)}: ${keys.join(", ")}.`;
  return [fact, ...optionBlockedRemedies(notice, keys)].join(" ");
}

/**
 * AFILE-04 / AFILE-06 / AVAR-04 / ANAME-07 / D-PG9-14 / D-PG10-21: the one line a notice
 * renders. Resolve also keys duplicate removal on it, so two notices that
 * read the same render once.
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
