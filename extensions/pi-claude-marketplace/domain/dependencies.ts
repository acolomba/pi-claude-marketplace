// domain/dependencies.ts
//
// The element parser for a plugin's `dependencies` field (DEPS-01, DEPS-02).
// The schema keeps that field `Type.Unknown()` on both the marketplace entry
// and the standalone manifest, so any shape can arrive and the parser accepts
// `unknown` at its boundary rather than a schema-derived type.
//
// Upstream declares two element shapes: a bare string (`name`,
// `name@marketplace`, either optionally suffixed `@^<range>`) and an object
// carrying `{name, marketplace?}` plus a `version` or `sha` read off the raw
// manifest (D-01-26, D-01-27). Both land in one `DeclaredDependency`, so a
// consumer renders or resolves a dependency without caring which shape
// declared it.
//
// D-01-20 puts the parse in `domain/` because it is pure: no I/O, no clock,
// and no knowledge of the marketplace that declared the array. Filling a
// missing marketplace in is the CALLER's concern -- `orchestrators/plugin/
// info.ts` fills in the declaring marketplace for display, and
// dependency-resolution work applies its own semantics to the same parsed
// shape.
//
// Every rendered field is matched against a positive allowlist before it
// leaves here (D-01-25, D-01-33). All four render verbatim into a
// line-oriented notification row, so admitting a newline or an escape would
// let manifest text forge a row. An element failing any allowlist rejects the
// declaration whole -- never half-rendered with a constraint quietly removed.

/**
 * One usable element of a `dependencies` array.
 *
 * `marketplace` absent means the element declared no address; the caller
 * decides what that resolves to. `version` and `sha` are the two constraint
 * forms and may both be present.
 */
export interface DeclaredDependency {
  readonly name: string;
  readonly version?: string;
  readonly marketplace?: string;
  readonly sha?: string;
}

/**
 * Upstream's dependency-token alphabet, bounded to 256 characters. It admits no
 * control, bidi, ANSI, whitespace or quote character, and no `@`, which is
 * what makes the bare-string split below unambiguous.
 */
const TOKEN_PATTERN = /^[A-Za-z0-9][-A-Za-z0-9._]{0,255}$/;

/** Checks a declared or caller-supplied name against the dependency token rule. */
export function isRenderableDependencyToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN_PATTERN.test(value);
}

/**
 * True iff a `name@marketplace` key may be interpolated verbatim into a
 * rendered sentence: both halves pass the token rule above.
 *
 * T-06-02: a key assembled from a STATE record is bounded only by
 * `domain/name.ts::assertSafeName`, which admits `"`, `,`, spaces and every
 * non-ASCII bidi control -- so a plugin or marketplace name a marketplace
 * chose can otherwise close a quote and forge the rest of a remedy sentence.
 * A key whose halves are already parsed declaration tokens passes here by
 * construction, which is what keeps the guard free on the ordinary path.
 *
 * The split is on the FIRST `@` because the token alphabet admits none, so a
 * key carrying a second one fails the rule on whichever half keeps it.
 */
export function isRenderablePluginKey(key: string): boolean {
  const at = key.indexOf("@");
  return (
    at !== -1 &&
    isRenderableDependencyToken(key.slice(0, at)) &&
    isRenderableDependencyToken(key.slice(at + 1))
  );
}

/**
 * The dependents as a refusal sentence names them: the keys themselves when
 * every one of them is renderable, and their count when any is not. T-08-06:
 * the keys are holder keys `findDependents` derived from STATE records,
 * bounded only by `domain/name.ts::assertSafeName`, which admits `"`, `,`,
 * spaces and bidi controls. Interpolated unchecked, one hostile name could
 * forge the rest of the sentence.
 */
export function renderDependentKeys(dependents: readonly string[]): string {
  if (dependents.every(isRenderablePluginKey)) {
    return dependents.join(", ");
  }

  return dependents.length === 1 ? "1 other plugin" : `${dependents.length} other plugins`;
}

/**
 * Object-form version text, bounded to 64 characters, including `^1.0.0`, `~1.2`,
 * `>=1.0.0 <2.0.0`, `1.x`, `*`, `1.0.0-beta.1`, `1.0.0 || 2.0.0` (D-01-33).
 * The space and the pipe are admitted deliberately: rejecting them would
 * lose a compound range that upstream accepts. Bare strings reach this pattern
 * only through the caret-only `@^` marker; this is not a semver validator.
 */
const VERSION_PATTERN = /^[A-Za-z0-9.\-+*~^<>=| ]{1,64}$/;

/** A git object name, at the widths D-01-30's short-form rendering assumes. */
const SHA_PATTERN = /^[0-9a-fA-F]{7,40}$/;

/** The `@^` that introduces a bare string's trailing range (D-01-27). */
const RANGE_MARKER = "@^";

/** The optional fields, each with the allowlist its value must match. */
const OPTIONAL_FIELDS = [
  ["marketplace", TOKEN_PATTERN],
  ["version", VERSION_PATTERN],
  ["sha", SHA_PATTERN],
] as const satisfies readonly (readonly [keyof DeclaredDependency, RegExp])[];

/** The four fields as they arrive, before any of them is known to be a string. */
interface RawFields {
  readonly name: unknown;
  readonly marketplace: unknown;
  readonly version: unknown;
  readonly sha: unknown;
}

/** The mutable shape assembled before it is returned as a `DeclaredDependency`. */
interface MutableDependency {
  name: string;
  marketplace?: string;
  version?: string;
  sha?: string;
}

/**
 * Copies the optional fields that were declared, and reports whether the element
 * survives. Absent means not declared and is simply skipped; present but
 * unrenderable makes the whole element unusable (D-01-33).
 */
function applyOptionalFields(target: MutableDependency, fields: RawFields): boolean {
  for (const [key, pattern] of OPTIONAL_FIELDS) {
    const value = fields[key];
    if (value === undefined) {
      continue;
    }

    if (typeof value !== "string" || !pattern.test(value)) {
      return false;
    }

    target[key] = value;
  }

  return true;
}

/** Validates one element's four fields, or reports that it is invalid. */
function buildDependency(fields: RawFields): DeclaredDependency | undefined {
  if (!isRenderableDependencyToken(fields.name)) {
    return undefined;
  }

  const dependency: MutableDependency = { name: fields.name };

  return applyOptionalFields(dependency, fields) ? dependency : undefined;
}

/**
 * Parses the bare-string form in upstream's precedence order (D-01-27,
 * D-01-28): the optional trailing `@^<range>` first, then the optional
 * `@<marketplace>`, then whatever remains is the name. The caret stays part of
 * the range value.
 */
function parseStringElement(raw: string): DeclaredDependency | undefined {
  const rangeIndex = raw.indexOf(RANGE_MARKER);
  const address = rangeIndex === -1 ? raw : raw.slice(0, rangeIndex);
  const version = rangeIndex === -1 ? undefined : raw.slice(rangeIndex + 1);

  const atIndex = address.indexOf("@");
  if (atIndex === -1) {
    return buildDependency({ name: address, marketplace: undefined, version, sha: undefined });
  }

  return buildDependency({
    name: address.slice(0, atIndex),
    marketplace: address.slice(atIndex + 1),
    version,
    sha: undefined,
  });
}

/**
 * Parses the object form. Four named keys are read off the widened record with
 * `=== undefined` absence tests; the record is never spread into the result,
 * so no key beyond the four named ones reaches a `DeclaredDependency`.
 */
function parseObjectElement(raw: Record<string, unknown>): DeclaredDependency | undefined {
  return buildDependency({
    name: raw.name,
    marketplace: raw.marketplace,
    version: raw.version,
    sha: raw.sha,
  });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseElement(raw: unknown): DeclaredDependency | undefined {
  if (typeof raw === "string") {
    return parseStringElement(raw);
  }

  if (isPlainObject(raw)) {
    return parseObjectElement(raw);
  }

  return undefined;
}

/**
 * Parses a complete `dependencies` declaration in declaration order.
 *
 * Absence and an empty array declare nothing. Any invalid element rejects the
 * entire declaration; callers apply the manifest or marketplace failure policy.
 * Errors contain only field paths, never untrusted input. Sorting and duplicate
 * handling remain the caller's rules.
 */
export function parseDeclaredDependencies(
  raw: unknown,
):
  | { readonly ok: true; readonly dependencies: readonly DeclaredDependency[] }
  | { readonly ok: false; readonly reason: string } {
  if (raw === undefined) {
    return { ok: true, dependencies: [] };
  }

  if (!Array.isArray(raw)) {
    return { ok: false, reason: "dependencies: expected an array" };
  }

  const parsed: DeclaredDependency[] = [];
  for (const [index, element] of raw.entries()) {
    const dependency = parseElement(element);
    if (dependency === undefined) {
      return { ok: false, reason: `dependencies.${index}: Invalid input` };
    }

    parsed.push(dependency);
  }

  return { ok: true, dependencies: parsed };
}

/** The key an element names, with the declaring marketplace where it names none. */
function addressedKey(dependency: DeclaredDependency, marketplace: string): string {
  return `${dependency.name}@${dependency.marketplace ?? marketplace}`;
}

/** Every usable element of `raw`, in order; a value that is no list has none. */
function usableElements(raw: unknown): readonly DeclaredDependency[] {
  return Array.isArray(raw)
    ? raw.map((element) => parseElement(element)).filter((element) => element !== undefined)
    : [];
}

/**
 * D-CPL5-07: the plugins that one `plugin.json` lists under
 * `optionalDependencies`, in declaration order, as Claude Code reads the
 * field. A value that is no list lists nothing, and a bad element is left out
 * alone, so a wrong list never refuses the plugin. A plugin that the same
 * manifest also names in `dependencies` is a required one and is left out
 * here, as is the second element for one plugin.
 */
export function parseOptionalDependencies(
  manifest: { readonly dependencies?: unknown; readonly optionalDependencies?: unknown },
  marketplace: string,
): readonly DeclaredDependency[] {
  const seen = new Set(
    usableElements(manifest.dependencies).map((element) => addressedKey(element, marketplace)),
  );
  return usableElements(manifest.optionalDependencies).filter((element) => {
    const key = addressedKey(element, marketplace);
    const first = !seen.has(key);
    seen.add(key);
    return first;
  });
}
