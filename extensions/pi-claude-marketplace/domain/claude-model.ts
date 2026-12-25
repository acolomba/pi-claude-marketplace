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
// D-RG7-03: a value that names no Pi model, `default` included, gives
// `unknown`, and one that only models without a key match gives `no-key`.

import { canonicalModelName } from "./components/hooks/claude-model-names.ts";

/**
 * AG-7 / D-CF4-07 as amended by D-PG1-15: Claude Code's model aliases,
 * keyed lower-case, mapped to the first-party models they select. `best`
 * selects opus, as upstream's `best:"opus"` does. `claude-fable-5-2` needs
 * Pi 1.5.1 or later, which the peer floor guarantees. `opusplan` runs a
 * subagent on sonnet, because its plan-mode upgrade to opus applies only to
 * a session that inherits it.
 * D-PG1-04: pi-subagents 0.87.0+ keeps a provider-qualified ID on that
 * provider, while a bare ID resolves in the session registry with its provider
 * preferred.
 */
const MODEL_MAP: ReadonlyMap<string, string> = new Map([
  ["sonnet", "claude-sonnet-5-5"],
  ["opusplan", "claude-sonnet-5-5"],
  ["opus", "claude-opus-5-5"],
  ["haiku", "claude-haiku-5-5"],
  ["fable", "claude-fable-5-2"],
  ["best", "claude-opus-5-5"],
]);

/** The suffix of Claude Code's one-million-token context aliases. */
const LONG_CONTEXT_SUFFIX = "[1m]";

/**
 * D-CF4-07 as amended: Claude Code matches its aliases case-insensitively,
 * and one trailing `[1m]` selects the same model with a longer context.
 */
export function aliasModel(value: string): string | undefined {
  const lower = value.toLowerCase();
  const alias = lower.endsWith(LONG_CONTEXT_SUFFIX)
    ? lower.slice(0, -LONG_CONTEXT_SUFFIX.length)
    : lower;
  return MODEL_MAP.get(alias);
}

/**
 * D-CF4-07 as amended: Claude Code sends any other value as a model ID. Only
 * a `claude-` ID with no whitespace and no `:` passes through, because
 * pi-subagents reads a `:` suffix as a thinking level (T-04-06). D-PG1-04:
 * pi-subagents 0.87.0+ resolves bare IDs in the session's model registry,
 * preferring the session's provider.
 */
export function fullModelId(value: string): string | undefined {
  return value.startsWith("claude-") && !/[\s:]/.test(value) ? value : undefined;
}

/** The models that a resolve reads: the session's, all of Pi's, and those with a key. */
export interface ModelSnapshot<M> {
  readonly session: M | undefined;
  readonly all: readonly M[];
  readonly available: readonly M[];
}

/** What a `model` value gives a run: no model, a model, or why no model can run. */
export type ModelChoice<M> =
  | { readonly kind: "none" }
  | { readonly kind: "model"; readonly model: M }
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

/** The mapped id of a word of the table or of a `claude-` id, with one `[1m]` left out. */
function mappedName(value: string): MappedName | undefined {
  const plain = value.toLowerCase().endsWith(LONG_CONTEXT_SUFFIX)
    ? value.slice(0, -LONG_CONTEXT_SUFFIX.length)
    : value;
  const mapped = aliasModel(value) ?? fullModelId(plain);
  return mapped === undefined
    ? undefined
    : { mapped: foldedId(mapped), name: canonicalModelName(mapped) };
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
 * D-RG7-02: the keys that rank the candidates with a key, first key first:
 * the session's provider, the mapped id itself, an id that ends in the name
 * (so a batch, fast, versioned, or dated id ranks lower), and the session
 * model's id prefix.
 */
function rankKeys(
  model: ModelRef,
  name: MappedName,
  session: ModelRef | undefined,
  prefix: string | undefined,
): readonly boolean[] {
  const id = foldedId(model.id);
  return [
    model.provider === session?.provider,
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
    keys: rankKeys(model, name, snapshot.session, prefix),
    order: snapshot.all.findIndex((entry) => isModel(entry, model.provider, model.id)),
  }));
  ranked.sort(compareRanked);
  return ranked[0]?.model;
}

/**
 * D-RG7-02: the Pi model of the snapshot that a frontmatter `model` value
 * names. A value that is not a string, is empty, or is `inherit` gives no
 * model. The model returned is the object of `snapshot.available`.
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

  const name = mappedName(value);
  if (name === undefined || !snapshot.all.some((model) => namesModel(model.id, name))) {
    return UNKNOWN;
  }

  const model = bestCandidate(
    snapshot.available.filter((candidate) => namesModel(candidate.id, name)),
    name,
    snapshot,
  );
  return model === undefined ? NO_KEY : { kind: "model", model };
}
