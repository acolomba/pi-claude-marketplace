// domain/claude-model.ts
//
// D-RG7-02 / FMRUN-05: the Pi model that a skill's or command's `model` value
// names. A word of Claude Code's alias table or a full `claude-` id maps to a
// model id, and the Pi models whose canonical Claude name (D-RG3-01) is the
// mapped id's are the candidates. Only a candidate whose provider has a key
// can run, and the first of them by a fixed order wins. A value that names a
// Pi model exactly as `provider/id` is that model. The rule reads the snapshot
// that the caller takes of Pi's registry, which is in memory (NFR-5).
//
// D-CPL4-02: a value also gives the older versions of its family, newest
// first. All of them are tried on the session's provider before the first one
// is tried on another provider with a key, because Claude Code steps down
// inside its one provider. There a full id gives the newer versions too, nearest
// first, after the older ones. So a prompt goes to another provider only when
// the session's has no model of the family. The step never leaves the family.
// A provider that the user's settings prefer for subagents comes before the
// session's in the same way (D-CPL4-04).
//
// D-CPL4-03: Claude Code keeps an agent on the version of the session's model
// when the agent names that model's family. The rule does not hold for a skill
// or a hook, so it is not here.
//
// D-RG7-03: a value that names no Pi model, `default` included, gives
// `unknown`, and one that only models without a key match gives `no-key`.

import {
  CLAUDE_MODEL_NAME_LIST,
  canonicalModelName,
} from "./components/hooks/claude-model-names.ts";

/**
 * AG-7 / D-CF4-07 as amended by D-PG1-15: Claude Code's model aliases,
 * keyed lower-case, mapped to the first-party models they select. `best`
 * selects opus, as upstream's `best:"opus"` does. `claude-fable-5-2` needs
 * Pi 1.5.1 or later, which the peer floor guarantees. `opusplan` runs a
 * subagent on sonnet, because its plan-mode upgrade to opus applies only to
 * a session that inherits it.
 */
const MODEL_MAP: ReadonlyMap<string, string> = new Map([
  ["sonnet", "claude-sonnet-5-6"],
  ["opusplan", "claude-sonnet-5-6"],
  ["opus", "claude-opus-5-6"],
  ["haiku", "claude-haiku-5-5"],
  ["fable", "claude-fable-5-2"],
  ["best", "claude-opus-5-6"],
]);

/** The word `haiku` selects this model when the session runs on Bedrock (D-CPL4-02). */
const BEDROCK_HAIKU = "claude-haiku-4-5";
const BEDROCK_PROVIDER = "amazon-bedrock";

/** The versions whose ids Claude Code moves to the model that `opus` selects (D-CPL4-02). */
const RETIRED_NAMES: ReadonlySet<string> = new Set(["claude-opus-4-0", "claude-opus-4-1"]);

/** A name of the table with its family and its version, such as `opus` and 5.5. */
interface ModelVersion {
  readonly name: string;
  readonly family: string;
  readonly major: number;
  readonly minor: number;
}

/**
 * The version that a name of the table states, wherever its numbers stand, or
 * nothing for a name without a number, which is no step of its family.
 */
function versionOf(name: string): readonly ModelVersion[] {
  const parts = name.split("-").slice(1);
  const [major, minor = 0] = parts.filter((part) => /^\d+$/.test(part)).map(Number);
  const family = parts.filter((part) => !/^\d+$/.test(part)).join("-");
  return major === undefined ? [] : [{ name, family, major, minor }];
}

/** Each version of each family, newest first. The table's own order is not by number. */
const VERSIONS: readonly ModelVersion[] = CLAUDE_MODEL_NAME_LIST.flatMap((name) =>
  versionOf(name),
).sort((a, b) => b.major - a.major || b.minor - a.minor);

/** The suffix of Claude Code's one-million-token context aliases. */
const LONG_CONTEXT_SUFFIX = "[1m]";

/**
 * D-CF4-07 as amended: Claude Code matches its aliases case-insensitively,
 * and one trailing `[1m]` selects the same model with a longer context.
 */
function aliasModel(value: string): string | undefined {
  return MODEL_MAP.get(withoutLongContext(value).toLowerCase());
}

/**
 * D-CF4-07 as amended: Claude Code sends any other value as a model id. Only
 * a `claude-` id with no whitespace and no `:` counts as one here, because Pi
 * reads a `:` suffix as a thinking level (T-04-06).
 */
function fullModelId(value: string): string | undefined {
  return value.startsWith("claude-") && !/[\s:]/.test(value) ? value : undefined;
}

function withoutLongContext(value: string): string {
  return value.toLowerCase().endsWith(LONG_CONTEXT_SUFFIX)
    ? value.slice(0, -LONG_CONTEXT_SUFFIX.length)
    : value;
}

/** Whether `value` is a word of the table or a full `claude-` id. */
export function namesClaudeModel(value: string): boolean {
  return aliasModel(value) !== undefined || fullModelId(withoutLongContext(value)) !== undefined;
}

/** The models that a resolve reads: the session's, all of Pi's, and those with a key. */
export interface ModelSnapshot<M> {
  readonly session: M | undefined;
  /** The provider to try before the session's. */
  readonly provider?: string | undefined;
  readonly all: readonly M[];
  readonly available: readonly M[];
}

/**
 * What a `model` value gives a run: no model, a model, or why no model can run.
 * `wanted` is the name that the value asked for, and it is there only when the
 * model has another version. Callers write it to the debug log (D-CPL4-02).
 */
export type ModelChoice<M> =
  | { readonly kind: "none" }
  | { readonly kind: "model"; readonly model: M; readonly wanted?: string }
  | { readonly kind: "unavailable"; readonly reason: "unknown" | "no-key" };

/** A Pi model as its provider and id name it. */
export interface ModelRef {
  readonly provider: string;
  readonly id: string;
}

/** The folded mapped id of a value and the canonical Claude name of that id, if it has one. */
interface MappedName {
  readonly mapped: string;
  readonly name: string | undefined;
  /** The name that the value asked for, when this one is another version of its family. */
  readonly wanted?: string;
}

const NO_MODEL = { kind: "none" } as const;
const UNKNOWN = { kind: "unavailable", reason: "unknown" } as const;
const NO_KEY = { kind: "unavailable", reason: "no-key" } as const;

function isModel(model: ModelRef, provider: string, id: string): boolean {
  return model.provider === provider && model.id === id;
}

/** An id in lower case with each `.` between two digits read as `-`, as D-RG3-01 folds it. */
function foldedId(id: string): string {
  return id.toLowerCase().replaceAll(/(\d)\.(?=\d)/g, "$1-");
}

/**
 * The choice for a value that names a Pi model exactly as `provider/id`, or
 * `undefined` when the value names none, so the value is read as a name.
 */
function exactChoice<M extends ModelRef>(
  value: string,
  snapshot: ModelSnapshot<M>,
): ModelChoice<M> | undefined {
  const slash = value.indexOf("/");
  if (slash === -1) {
    return undefined;
  }

  const provider = value.slice(0, slash);
  const id = value.slice(slash + 1);
  const model = snapshot.available.find((candidate) => isModel(candidate, provider, id));
  if (model !== undefined) {
    return { kind: "model", model };
  }

  return snapshot.all.some((candidate) => isModel(candidate, provider, id)) ? NO_KEY : undefined;
}

/** The versions of one family that can stand in for a name, newest first. */
interface OtherVersions {
  readonly newer: readonly MappedName[];
  readonly older: readonly MappedName[];
}

/**
 * The other versions of the family of `name`. A name without a version has no
 * family, so nothing can stand in for it.
 */
function otherVersions(name: string): OtherVersions {
  const start = VERSIONS.findIndex((version) => version.name === name);
  const family = VERSIONS[start]?.family;
  const inFamily = (versions: readonly ModelVersion[]): MappedName[] =>
    versions
      .filter((version) => version.family === family)
      .map((version) => ({ mapped: version.name, name: version.name, wanted: name }));
  return {
    newer: inFamily(VERSIONS.slice(0, start)),
    older: inFamily(VERSIONS.slice(start + 1)),
  };
}

/** The names to try on a preferred provider or the session's, and on the others. */
interface NamesToTry {
  readonly own: readonly MappedName[];
  readonly others: readonly MappedName[];
}

/**
 * D-CPL4-02: the names to try for a word of the table or for a `claude-` id,
 * first choice first, with one `[1m]` left out. A value that is neither gives
 * none, and an id with no name of the table gives only itself. `provider` is the
 * preferred one or the session's, and the names for it also hold the newer
 * versions of a full id.
 */
function namesToTry(value: string, provider: string | undefined): NamesToTry {
  const alias = aliasModel(value);
  const bedrockHaiku = alias === MODEL_MAP.get("haiku") && provider === BEDROCK_PROVIDER;
  const mapped = bedrockHaiku ? BEDROCK_HAIKU : (alias ?? fullModelId(withoutLongContext(value)));
  if (mapped === undefined) {
    return { own: [], others: [] };
  }

  const name = canonicalModelName(mapped);
  const first = { mapped: foldedId(mapped), name };
  if (name === undefined) {
    return { own: [first], others: [first] };
  }

  const { newer, older } = otherVersions(name);
  if (bedrockHaiku || RETIRED_NAMES.has(name)) {
    const newestFirst = [first, ...newer, ...older];
    return { own: newestFirst, others: newestFirst };
  }

  const steppingDown = [first, ...older];
  return {
    own: alias === undefined ? [...steppingDown, ...[...newer].reverse()] : steppingDown,
    others: steppingDown,
  };
}

function namesModel(id: string, { mapped, name }: MappedName): boolean {
  return name === undefined ? foldedId(id) === mapped : canonicalModelName(id) === name;
}

/**
 * The part of the session model's id before its canonical name, such as a
 * Bedrock region, or `undefined` when the session model has no such name.
 */
function sessionPrefix(session: ModelRef | undefined): string | undefined {
  if (session === undefined || canonicalModelName(session.id) === undefined) {
    return undefined;
  }

  const id = foldedId(session.id);
  return id.slice(0, id.indexOf("claude-"));
}

/**
 * D-RG7-02: the keys that rank the candidates of one version, first key first:
 * the mapped id itself, an id that ends in the name (so a batch, fast,
 * versioned, or dated id ranks lower), and the session model's id prefix.
 */
function rankKeys(
  model: ModelRef,
  name: MappedName,
  prefix: string | undefined,
): readonly boolean[] {
  const id = foldedId(model.id);
  return [
    model.id === name.mapped,
    id.endsWith(name.name ?? name.mapped),
    prefix !== undefined && id.startsWith(prefix),
  ];
}

interface RankedModel<M> {
  readonly model: M;
  readonly keys: readonly boolean[];
  readonly order: number;
}

// The first key that differs decides, and with none Pi's registry order does.
function compareRanked<M>(a: RankedModel<M>, b: RankedModel<M>): number {
  const key = a.keys.findIndex((value, index) => value !== b.keys[index]);
  return key === -1 ? a.order - b.order : Number(b.keys[key]) - Number(a.keys[key]);
}

function bestCandidate<M extends ModelRef>(
  candidates: readonly M[],
  name: MappedName,
  snapshot: ModelSnapshot<M>,
): M | undefined {
  const prefix = sessionPrefix(snapshot.session);
  const ranked = candidates.map((model) => ({
    model,
    keys: rankKeys(model, name, prefix),
    order: snapshot.all.findIndex((entry) => isModel(entry, model.provider, model.id)),
  }));
  ranked.sort(compareRanked);
  return ranked[0]?.model;
}

/** The model of `candidates` for the first of `names` that one of them has. */
function firstVersion<M extends ModelRef>(
  names: readonly MappedName[],
  candidates: readonly M[],
  snapshot: ModelSnapshot<M>,
): ModelChoice<M> | undefined {
  for (const name of names) {
    const model = bestCandidate(
      candidates.filter((candidate) => namesModel(candidate.id, name)),
      name,
      snapshot,
    );
    if (model !== undefined) {
      return name.wanted === undefined
        ? { kind: "model", model }
        : { kind: "model", model, wanted: name.wanted };
    }
  }

  return undefined;
}

/**
 * D-RG7-02: the Pi model of the snapshot that a frontmatter `model` value
 * names. A value that is not a string, is empty, or is `inherit` gives no
 * model. The model returned is the object of `snapshot.available`.
 * D-CPL4-02: every version of the family is tried on the preferred provider,
 * then on the session's, before the first one on the others, so another version
 * there wins over the named one elsewhere.
 */
export function resolveClaudeModel<M extends ModelRef>(
  raw: unknown,
  snapshot: ModelSnapshot<M>,
): ModelChoice<M> {
  if (typeof raw !== "string") {
    return NO_MODEL;
  }

  const value = raw.trim();
  if (value === "" || value.toLowerCase() === "inherit") {
    return NO_MODEL;
  }

  const exact = exactChoice(value, snapshot);
  if (exact !== undefined) {
    return exact;
  }

  const { session, provider = session?.provider, all, available } = snapshot;
  const first = [...new Set([provider, session?.provider])];
  for (const own of first) {
    const choice = firstVersion(
      namesToTry(value, own).own,
      available.filter((model) => model.provider === own),
      snapshot,
    );
    if (choice !== undefined) {
      return choice;
    }
  }

  const { others } = namesToTry(value, provider);
  const isOwn = (model: M): boolean => first.includes(model.provider);
  const namedBy = (model: M): readonly MappedName[] =>
    isOwn(model) ? namesToTry(value, model.provider).own : others;
  return (
    firstVersion(
      others,
      available.filter((model) => !isOwn(model)),
      snapshot,
    ) ??
    (all.some((model) => namedBy(model).some((name) => namesModel(model.id, name)))
      ? NO_KEY
      : UNKNOWN)
  );
}
