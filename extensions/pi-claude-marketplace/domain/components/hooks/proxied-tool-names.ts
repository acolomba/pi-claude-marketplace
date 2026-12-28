// domain/components/hooks/proxied-tool-names.ts
//
// How a call of a proxy tool of pi-mcp-adapter names the tool that it asks for
// (D-PO5-04): a call of a server's own proxy, or of the gateway `mcp`. A proxy
// takes the tool's name as a text of its input, and
// pi-mcp-adapter 7.0.1 accepts many spellings of one tool there
// (`getToolNameCandidates`): the tool's own name, that name with the server's
// key before it, the same with `mcp__` before the key, each of these with `-`
// read as `_`, the key in an older encoding, and the cut form of a name over
// the limit. The hooks must judge the call by the tool, so this module reads a
// spelling back.
//
// Every comparison folds each character outside `[A-Za-z0-9_]` to `_`, as Pi's
// names do. So two tools whose names fold alike count as one here, and a hook
// runs for both: a call that a guard misses is worse than a guard that runs once
// too often.

import { fittedAdapterToolName, joinedAdapterToolName } from "../../mcp-implementation.ts";

// Without the `u` flag, `\W` is exactly `[^A-Za-z0-9_]`.
const FOLDED_CHARACTER = /\W/g;

// The characters that Claude Code turns into `_` in a tool's name.
const UNKEPT_CHARACTER = /[^\w-]/g;

// The characters that the adapter's older encoding of a server key keeps.
const OLDER_KEY_CHARACTER = /[^A-Za-z0-9]/g;

// A cut name keeps 55 characters, then `_` and 8 hex digits of a hash.
const NAME_LIMIT = 64;
const NAME_HASH_SUFFIX = /_[0-9a-f]{8}$/;
const NAME_HASH_LENGTH = 8;

// The text that the adapter can put before the server's key.
const ADAPTER_PREFIX = "mcp__";

// A pattern that is one list of names at the start of the tool's name, such as
// `^(Bash|Write)$`.
const ANCHORED_NAMES = /^\^\(([\w|-]+)\)\$?$/;

// The most `_` for which every spelling with a `-` is tried: 2 to the power of
// this number names.
const MOST_SEPARATORS = 6;

/** The tool of a server in memory that a call of a proxy asks for (D-PO5-04). */
export interface ProxiedTool {
  /** The key of the server that the call reaches. */
  readonly serverKey: string;
  /** The tool's name as the call spells it. */
  readonly spelling: string;
  /**
   * Set when the call can reach another server in place of this one: it names
   * no server, and nothing shows which server has the tool.
   */
  readonly otherServers?: true;
}

// `name` with each character outside `[A-Za-z0-9_]` as `_`, as Pi's names have it.
function foldedToolText(name: string): string {
  return name.replaceAll(FOLDED_CHARACTER, "_");
}

function isCut(name: string): boolean {
  return name.length === NAME_LIMIT && NAME_HASH_SUFFIX.test(name);
}

function withoutHash(name: string): string {
  return name.replace(NAME_HASH_SUFFIX, "");
}

// The folded texts that the adapter accepts before a tool's name.
function serverPrefixes(serverKey: string): readonly string[] {
  const older = serverKey.replaceAll(
    OLDER_KEY_CHARACTER,
    (character) => `_${Number(character.codePointAt(0)).toString(16)}_`,
  );
  return [foldedToolText(serverKey), older].flatMap((key) => [`mcp__${key}_`, `${key}_`]);
}

/**
 * Whether `spelling` starts with a text that names the server with the key
 * `serverKey`, and goes on with a tool. A name that is cut inside that text shows
 * only the start of it, and counts.
 */
export function spellingNamesServer(serverKey: string, spelling: string): boolean {
  const name = foldedToolText(spelling);
  return serverPrefixes(serverKey).some(
    (prefix) =>
      (name.startsWith(prefix) && name.length > prefix.length) ||
      (isCut(name) && prefix.startsWith(withoutHash(name))),
  );
}

// The folded names of the tools that the spelling can mean, the likeliest
// first: the spelling without a prefix that names the server, then the whole
// spelling, because a tool's own name can start with that prefix. The end of a
// cut name stays a hash.
function proxiedToolNames({ serverKey, spelling }: ProxiedTool): readonly [...string[], string] {
  const name = foldedToolText(spelling);
  const stripped = serverPrefixes(serverKey)
    .filter((prefix) => name.startsWith(prefix) && name.length > prefix.length)
    .map((prefix) => name.slice(prefix.length));
  return [...stripped, name];
}

// The end of the spelling that `name`, a folded name of the tool, stands for, with
// each `-` kept, as Claude Code keeps it.
function asSpelled(spelling: string, name: string): string {
  return spelling.slice(spelling.length - name.length).replaceAll(UNKEPT_CHARACTER, "_");
}

// What a cut spelling shows of the tool: `shown` is the kept part of its name and
// the hash, and `kept` is that part alone. A spelling that is cut inside the server's
// name keeps nothing of the tool, so the hash is all that tells it from others.
function cutToolName(proxied: ProxiedTool): { readonly shown: string; readonly kept: string } {
  const { serverKey, spelling } = proxied;
  const [name, ...rest] = proxiedToolNames(proxied);
  const inServer = rest.length === 0 && spellingNamesServer(serverKey, spelling);
  const hash = spelling.slice(-NAME_HASH_LENGTH);
  const kept = inServer
    ? ""
    : asSpelled(spelling, name).slice(0, -NAME_HASH_LENGTH).replace(/_$/, "");
  return { shown: kept === "" ? hash : `${kept}_${hash}`, kept };
}

/**
 * The tool's part of the name that the hooks see: the likeliest name of the tool,
 * with a `-` where the call spells one. A `_` can stand for a `-` of the tool.
 */
export function proxiedToolName(proxied: ProxiedTool): string {
  return isCutSpelling(proxied)
    ? cutToolName(proxied).shown
    : asSpelled(proxied.spelling, proxiedToolNames(proxied)[0]);
}

/**
 * Whether the call can ask for the tool `toolName`. The hash of a cut spelling
 * covers the server's key and the tool's whole name, so the adapter's cut form of
 * `toolName` is compared with it.
 */
export function proxiedToolIs(proxied: ProxiedTool, toolName: string): boolean {
  const { serverKey, spelling } = proxied;
  if (proxiedToolNames(proxied).includes(foldedToolText(toolName))) {
    return true;
  }

  return [toolName, toolName.replaceAll("-", "_")].some((tool) => {
    const joined = joinedAdapterToolName(serverKey, tool);
    return [tool, joined, joined.slice(ADAPTER_PREFIX.length)].some(
      (name) => foldedToolText(fittedAdapterToolName(name)) === foldedToolText(spelling),
    );
  });
}

/**
 * Whether the spelling is a cut name, which does not show the tool's whole name.
 * `readProxiedTools` puts the tool's name in its place when a hook names the tool.
 */
export function isCutSpelling({ spelling }: ProxiedTool): boolean {
  return isCut(foldedToolText(spelling));
}

// The text of one alternative of a pattern that shows which tool it names, or an
// empty text.
function namedText(alternative: string): string {
  const [text = ""] =
    /mcp__[\w-]*(?![?*{])/.exec(alternative) ?? /(?<=^\^)[\w-]*(?![?*{])/.exec(alternative) ?? [];
  return text;
}

/**
 * Whether the hook pattern `source` can name the tool of a cut spelling. A pattern
 * with an alternative that names no other tool can: nothing shows the end of the
 * tool's name, and a guard must run for a tool that it can name. An alternative
 * names another tool when its text after `mcp__`, or after a `^` at its start, does
 * not agree with the server and with the part of the tool that the spelling keeps.
 * Each name of a list at the start of a pattern is compared in the same way.
 */
export function cutPatternMayName(proxied: ProxiedTool, source: string): boolean {
  const { kept } = cutToolName(proxied);
  const known = foldedToolText(`${ADAPTER_PREFIX}${proxied.serverKey}_${kept}`);
  const names = ANCHORED_NAMES.exec(source)?.[1]?.split("|") ?? source.split("|").map(namedText);
  return names.map(foldedToolText).some((name) => known.startsWith(name) || name.startsWith(known));
}

/**
 * The names that `name`, a folded name of a tool, can stand for: Pi and the adapter
 * read `-` as `_`, and Claude Code keeps it. A name with more than `MOST_SEPARATORS`
 * of them is given as it is and with every one as `-`.
 */
export function separatorSpellings(name: string): readonly [string, ...string[]] {
  const parts = name.split("_");
  if (parts.length - 1 > MOST_SEPARATORS) {
    return [name, parts.join("-")];
  }

  const [first = "", ...rest] = parts;
  return rest.reduce<[string, ...string[]]>(
    ([start, ...starts], part) => [
      `${start}_${part}`,
      `${start}-${part}`,
      ...starts.flatMap((next) => [`${next}_${part}`, `${next}-${part}`]),
    ],
    [first],
  );
}

/**
 * The names that a hook's pattern is tested against: each name that the spelling
 * can stand for, and the name as it is spelled. A cut spelling has only the name
 * that the hooks see.
 */
export function proxiedPatternNames(proxied: ProxiedTool): readonly string[] {
  if (isCutSpelling(proxied)) {
    return [proxiedToolName(proxied)];
  }

  const names = proxiedToolNames(proxied).flatMap((name) => [
    ...separatorSpellings(name),
    asSpelled(proxied.spelling, name),
  ]);
  return [...new Set(names)];
}

/** Whether `spelling`, with or without its server, is the tool that Pi has as `piName`. */
export function spellsPiName(spelling: string, piName: string): boolean {
  return `_${piName}`.endsWith(`_${foldedToolText(spelling)}`);
}

/**
 * Whether the nested call, which the adapter makes in Pi for a call of the
 * proxy, is of the tool that the proxy was asked for. `nestedTool` is the tool's
 * part of the nested name, folded, with a hash at its end when Pi cut the name or
 * another tool has the same one.
 */
export function nestedToolIsProxied(proxied: ProxiedTool, nestedTool: string): boolean {
  const names = proxiedToolNames(proxied);
  if (names.includes(nestedTool)) {
    return true;
  }

  const kept = withoutHash(nestedTool);
  return (
    (kept !== nestedTool && names.some((name) => name.startsWith(kept))) ||
    (isCutSpelling(proxied) && nestedTool.startsWith(foldedToolText(cutToolName(proxied).kept)))
  );
}
