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

// Without the `u` flag, `\W` is exactly `[^A-Za-z0-9_]`.
const FOLDED_CHARACTER = /\W/g;

// The characters that Claude Code turns into `_` in a tool's name.
const UNKEPT_CHARACTER = /[^\w-]/g;

// The characters that the adapter's older encoding of a server key keeps.
const OLDER_KEY_CHARACTER = /[^A-Za-z0-9]/g;

// A cut name keeps 55 characters, then `_` and 8 hex digits of a hash.
const NAME_LIMIT = 64;
const KEPT_NAME_LENGTH = 55;
const NAME_HASH_SUFFIX = /_[0-9a-f]{8}$/;

// The most `_` for which every spelling with a `-` is tried: 2 to the power of
// this number names.
const MOST_SEPARATORS = 6;

/** The tool of a server in memory that a call of a proxy asks for (D-PO5-04). */
export interface ProxiedTool {
  /** The key of the server that the call reaches. */
  readonly serverKey: string;
  /** The tool's name as the call spells it. */
  readonly spelling: string;
}

/** `name` with each character outside `[A-Za-z0-9_]` as `_`, as Pi's names have it. */
export function foldedToolText(name: string): string {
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
    (character) => `_${character.charCodeAt(0).toString(16)}_`,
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

/**
 * The tool's part of the name that the hooks see: the likeliest name of the tool,
 * with a `-` where the call spells one. A `_` can stand for a `-` of the tool.
 */
export function proxiedToolName(proxied: ProxiedTool): string {
  return asSpelled(proxied.spelling, proxiedToolNames(proxied)[0]);
}

/**
 * Whether the call can ask for the tool that a hook names `toolName`. The hash of
 * a cut spelling covers the server's own name of the tool, which the hook need
 * not spell, so a cut spelling counts when the part before its hash is that
 * of the tool.
 */
export function proxiedToolIs(proxied: ProxiedTool, toolName: string): boolean {
  const wanted = foldedToolText(toolName);
  if (proxiedToolNames(proxied).includes(wanted)) {
    return true;
  }

  const name = foldedToolText(proxied.spelling);
  return (
    isCut(name) &&
    ["", ...serverPrefixes(proxied.serverKey)].some((prefix) => {
      const full = `${prefix}${wanted}`;
      return full.length > NAME_LIMIT && full.slice(0, KEPT_NAME_LENGTH) === withoutHash(name);
    })
  );
}

/**
 * The names that a hook's pattern is tested against. The adapter and Pi read `-`
 * as `_`, and Claude Code keeps it, so a `_` of the spelling can stand for a `-`
 * of the tool. A name with more than `MOST_SEPARATORS` of them is tried as it is
 * spelled, with every one as `_`, and with every one as `-`.
 */
export function proxiedPatternNames(proxied: ProxiedTool): readonly string[] {
  const names = proxiedToolNames(proxied).flatMap((name) => {
    const parts = name.split("_");
    if (parts.length - 1 > MOST_SEPARATORS) {
      return [name, asSpelled(proxied.spelling, name), parts.join("-")];
    }

    const [first = "", ...rest] = parts;
    return rest.reduce<string[]>(
      (starts, part) => starts.flatMap((start) => [`${start}_${part}`, `${start}-${part}`]),
      [first],
    );
  });
  return [...new Set(names)];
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
    (isCut(foldedToolText(proxied.spelling)) &&
      names.some((name) => nestedTool.startsWith(withoutHash(name))))
  );
}
