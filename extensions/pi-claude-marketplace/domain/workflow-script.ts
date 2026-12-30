// domain/workflow-script.ts
//
// WNAM-01: a workflow script's command name comes from the `meta.name` the
// script itself declares, read off an acorn AST -- never from the file stem and
// never from a regex over the raw text. Real plugins name their files
// `<name>.workflow.js`, so stem naming misnames every command such a plugin
// ships, and it does so silently: a dot passes every name validator in the
// chain.
//
// The answer is a literal-tagged discriminated union in the shape of
// `domain/source.ts`. Consumers narrow on `outcome`, so a new arm surfaces as a
// static-exhaustiveness miss rather than as a silent fallthrough.
//
// WVAL-01 / WVAL-03: one `parse()` call yields the AST, the comment ranges and
// the literal token ranges together. A raw-text pre-validation match can
// therefore be attributed to code, to a comment, to a literal, or to the
// boundary between them, from evidence already in hand, instead of by a second
// scan that can drift from the first.
//
// SECURITY: this module statically analyzes untrusted third-party JavaScript.
// It parses; it never evaluates. There is no evaluator call, no function
// constructor, no vm module, and no dynamic module load anywhere in it. A
// `meta.name` that is not a string literal is never resolved to a value -- it is
// denied a name instead.

import { parse, tokTypes } from "acorn";

import { errorMessage } from "../shared/errors.ts";

import { assertSafeName, generatedWorkflowName, unelidedWorkflowName } from "./name.ts";

import type {
  Comment,
  Program,
  Property,
  SpreadElement,
  Token,
  VariableDeclaration,
  VariableDeclarator,
} from "acorn";

/**
 * WGATE-01: the host engine's structural admission checks, in the order
 * `parseWorkflowScript` reaches them -- checks 3, 4, 5, 6, 8 and 9 of
 * `@quintinshaw/pi-dynamic-workflows` 3.10.1, `src/workflow.ts:1504-1626`.
 *
 * Index order IS report order (D-115-04). The engine stops at its first
 * failure, so a script failing an early check never reaches a later one, and
 * naming a later gate would describe an object the engine never evaluates.
 *
 * The engine's first two checks are absent because this module REFUSES them:
 * the determinism screen and the parse are the two gates it replicates. Its
 * "the declarator has an initializer" check is absent because no parseable
 * script reaches it (D-115-02): `export const meta;` is a `SyntaxError` acorn
 * rejects, and every non-`const` form fails the `const` check first.
 *
 * None of this is an exported engine contract, so the set must be re-checked on
 * an engine upgrade -- the same standing caveat the vendored determinism
 * literal carries. An engine gate missing from this tuple costs an author a
 * warning; it can never cost anyone an install (WGATE-03).
 */
const GATE_ORDER = [
  "meta-not-first-export",
  "meta-not-const-export",
  "meta-not-sole-declarator",
  "meta-not-named-meta",
  "meta-not-pure-literal",
  "meta-fields-invalid",
] as const;

/**
 * WGATE-01: the closed set of engine gates a script can be warned about.
 *
 * Derived FROM `GATE_ORDER` rather than written beside it, so the order and the
 * union cannot disagree: a new gate is added to the tuple alone, and the total
 * `GATE_PREDICATES` map then refuses to compile until it has a predicate.
 */
export type WorkflowGate = (typeof GATE_ORDER)[number];

/** WNAM-01: the script declared a string-literal `meta.name`. */
export interface NamedWorkflow {
  readonly outcome: "named";
  readonly fileName: string;
  readonly metaName: string;
  readonly generatedName: string;
  readonly description?: string; // WBRG-01 envelope input; unused by the verdict
  /**
   * WGATE-01: the engine gate this script would be refused at, absent when the
   * engine would load it. Advisory only -- it rides the two ADMITTED arms
   * precisely because a gate reading may never turn into a refusal (WGATE-03).
   */
  readonly gate?: WorkflowGate;
  /**
   * PG-SEC-01 / D-PG4-11: each distinct string literal the script passes as an
   * `agentType`, in first-seen order, absent when there is none. Advisory like
   * `gate`: an orchestrator joins it with the plugin's agents to say that the
   * workflow engine drops a restricted agent's tool list, and it never changes
   * whether the script is admitted.
   */
  readonly agentTypes?: readonly string[];
}

/**
 * WNAM-03: nothing to install -- the script declares no usable metadata.
 *
 * `no-literal-name` is the `meta` whose key set IS readable and which declares
 * no string-literal `name`: absent, or an identifier, a call, a member
 * expression, a number, a substituted template. Claude Code skips such a script
 * with an "invalid meta" warning and registers no command for it, and the host
 * engine's `validateMeta` refuses it at first run, so a stem-named command
 * would be one neither runtime answers to.
 */
export type SkippedCause =
  "no-meta" | "meta-not-object-literal" | "meta-spread" | "meta-computed-key" | "no-literal-name";

/** WNAM-04 / WVAL-01: the script is installable-shaped but must not be admitted. */
export type RefusedCause =
  | "unparseable"
  | "determinism-code"
  | "determinism-comment"
  | "determinism-string"
  | "determinism-split"
  | "unsafe-name";

export interface SkippedWorkflow {
  readonly outcome: "skipped";
  readonly fileName: string;
  readonly reason: string; // human-readable
  readonly cause: SkippedCause;
}

export interface RefusedWorkflow {
  readonly outcome: "refused";
  readonly fileName: string;
  readonly reason: string; // human-readable
  readonly cause: RefusedCause;
}

export type WorkflowVerdict = NamedWorkflow | SkippedWorkflow | RefusedWorkflow;

/** The one arm that carries a `generatedName`, and so the only one a collision can involve. */
export type AdmittedWorkflow = NamedWorkflow;

interface ParsedScript {
  readonly ast: Program;
  readonly comments: readonly Comment[];
  /** String, template and regex token ranges -- the text a script quotes rather than runs. */
  readonly literalRanges: readonly Range[];
}

/**
 * WNAM-01: decide one script's fate from `(pluginName, fileName, source)` alone.
 *
 * The file NAME is carried on every verdict so a warning can name the file; it
 * never contributes to the command name, which comes from `meta.name` alone.
 *
 * The PLUGIN name is checked before anything else, and it throws rather than
 * refusing. It is a defect of the SET: it
 * disqualifies every script in the plugin at once and no file is at fault, so
 * rendering it as a per-file refusal would blame each well-formed file in turn
 * for a fact about the plugin. WNAM-06's per-file refusal covers the name the
 * FILE declares, which is the name one file alone can get wrong.
 *
 * The decision order is fixed and load-bearing: unparseable is settled FIRST,
 * because acorn pushes into the comment and token arrays as it scans and only
 * then throws -- on a parse failure those arrays are partially filled, so any
 * classification built on them would be unsound. The `meta` walk over the AST
 * already in hand comes next, then raw-text pre-validation, then name safety,
 * which needs the name the walk produced.
 *
 * `meta` before determinism is deliberate. Detection is convention-based over
 * `<pluginRoot>/workflows/**`, so every `.js` file under that tree arrives here,
 * shared helper modules included. A helper that formats dates declares no
 * readable `meta`, so it was never going to become a command; refusing it for
 * the engine's blocklist would emit a user-facing refusal naming a file nobody
 * asked to install. WNAM-03's silent skip is the truthful verdict, and the
 * engine's opinion of a file it will never be handed is moot.
 *
 * Both of those orders deliberately differ from the engine's, which screens its
 * blocklist before parsing: for a script that is both unparseable and carries a
 * blocklist token, the engine reports a determinism error and we report
 * "unparseable". Ours is the truthful one.
 */
export function admitWorkflowScript(
  pluginName: string,
  fileName: string,
  source: string,
): WorkflowVerdict {
  assertSafeName(pluginName, "plugin name");

  const parsed = parseScript(source);

  if (parsed === undefined) {
    return {
      outcome: "refused",
      fileName,
      reason: unparseableReason(fileName),
      cause: "unparseable",
    };
  }

  const meta = findMetaObject(parsed.ast);

  if (meta.kind !== "object-literal") {
    return skippedVerdict(fileName, meta.kind);
  }

  const metaName = readMetaString(meta.elements, "name");

  if (metaName.kind === "opaque") {
    return skippedVerdict(fileName, metaName.cause);
  }

  // Settled BEFORE the determinism screen, like the other skips: Claude Code
  // drops a script with unreadable meta before it looks at the body, and a
  // refusal naming the blocklist would describe a file no command is installed
  // for either way.
  if (metaName.kind === "no-literal") {
    return skippedVerdict(fileName, "no-literal-name");
  }

  const violation = findDeterminismViolation(fileName, source, parsed);

  if (violation !== undefined) {
    return { outcome: "refused", fileName, reason: violation.reason, cause: violation.cause };
  }

  const read = readMetaString(meta.elements, "description");
  const description = read.kind === "literal" ? read.value : undefined;
  // WGATE-01: read the gate AFTER both refusal arms have been settled and
  // BEFORE the admitted verdict is built. Earlier would mean reading gates
  // off a script that is about to be refused, and a refusal carries no gate by
  // type (WGATE-03/WGATE-04).
  const gate = readEngineGate(parsed.ast, meta.elements);
  const agentTypes = readAgentTypes(parsed.ast);

  return namedVerdict(pluginName, fileName, metaName.value, description, gate, agentTypes);
}

/**
 * D-PG8-18 (amends WNAM-06): when the `<plugin>-` elision makes two different
 * `meta.name`s of one plugin produce one generated name, each of them keeps its
 * full name, `<plugin>:<meta.name>`, so both are installed, as in Claude Code,
 * which does not elide. In the plugin `demo`, `demo-scan` and `scan` install as
 * `demo:demo-scan` and `demo:scan`. A full name can clash with the elided name
 * of a third script (`demo-demo-scan`), so the rule repeats until no two
 * different `meta.name`s share a name. The outcome depends on the set of
 * `meta.name`s only, never on the order of the files.
 *
 * A full name that fails the engine's screens (it can pass 128 characters) is
 * not used, and that script keeps its elided name. Two scripts with one
 * `meta.name` keep one name; `keepLastWorkflowPerName` then keeps the last one.
 */
export function unelideClashingWorkflowNames<T extends { readonly verdict: WorkflowVerdict }>(
  pluginName: string,
  records: readonly T[],
): T[] {
  const admitted = records.map((record) => record.verdict).filter(isAdmitted);
  const fullNames = new Map<string, string>();
  const tried = new Set<string>();
  const nameOf = (verdict: AdmittedWorkflow): string =>
    fullNames.get(verdict.metaName) ?? verdict.generatedName;

  for (
    let clashing = clashingMetaNames(admitted, nameOf, tried);
    clashing.length > 0;
    clashing = clashingMetaNames(admitted, nameOf, tried)
  ) {
    for (const metaName of clashing) {
      tried.add(metaName);

      const fullName = screenedFullName(pluginName, metaName);

      if (fullName !== undefined) {
        fullNames.set(metaName, fullName);
      }
    }
  }

  return records.map((record) =>
    isAdmitted(record.verdict) && nameOf(record.verdict) !== record.verdict.generatedName
      ? { ...record, verdict: { ...record.verdict, generatedName: nameOf(record.verdict) } }
      : record,
  );
}

/** The `meta.name`s not yet tried that share their current name with another `meta.name`. */
function clashingMetaNames(
  admitted: readonly AdmittedWorkflow[],
  nameOf: (verdict: AdmittedWorkflow) => string,
  tried: ReadonlySet<string>,
): string[] {
  const claimants = new Map<string, Set<string>>();

  for (const verdict of admitted) {
    const metaNames = claimants.get(nameOf(verdict)) ?? new Set<string>();

    metaNames.add(verdict.metaName);
    claimants.set(nameOf(verdict), metaNames);
  }

  return [...claimants.values()]
    .filter((metaNames) => metaNames.size > 1)
    .flatMap((metaNames) => [...metaNames])
    .filter((metaName) => !tried.has(metaName));
}

function screenedFullName(pluginName: string, metaName: string): string | undefined {
  try {
    return unelidedWorkflowName(pluginName, metaName);
  } catch {
    return undefined;
  }
}

/**
 * D-PG8-07: when two admitted scripts of one plugin share a generated name,
 * keep the LAST one, as Claude Code does. Its loader folds the
 * plugin's scripts into a map by name, and a later script replaces the earlier
 * one when its whole script parses; it says nothing about the one it drops.
 *
 * A script that does not parse never reaches the `named` arm here, so it
 * cannot replace an earlier copy, which is Claude Code's "keep the earlier copy"
 * branch. Records of every other arm pass through, because each already
 * carries its own warning. The order of the records that are kept is unchanged.
 */
export function keepLastWorkflowPerName<T extends { readonly verdict: WorkflowVerdict }>(
  records: readonly T[],
): T[] {
  const lastIndex = new Map<string, number>();

  records.forEach((record, index) => {
    if (isAdmitted(record.verdict)) {
      lastIndex.set(record.verdict.generatedName, index);
    }
  });

  return records.filter(
    (record, index) =>
      !isAdmitted(record.verdict) || lastIndex.get(record.verdict.generatedName) === index,
  );
}

/** Only the arm that carries a `generatedName` can take part in a collision. */
function isAdmitted(verdict: WorkflowVerdict): verdict is AdmittedWorkflow {
  return verdict.outcome === "named";
}

const SKIPPED_REASONS: Readonly<Record<SkippedCause, (fileName: string) => string>> = {
  "no-meta": noMetaReason,
  "meta-not-object-literal": metaNotObjectLiteralReason,
  "meta-spread": metaSpreadReason,
  "meta-computed-key": metaComputedKeyReason,
  "no-literal-name": noLiteralNameReason,
};

/**
 * WNAM-03: the five skip shapes carry distinct causes because they are distinct
 * facts about the script, but they share one argument for skipping rather than
 * naming the command after the file: the declared name cannot be read, and a
 * name the script does not declare is a command neither Claude Code nor the
 * host engine would register -- the precise failure WNAM-01 exists to prevent.
 */
function skippedVerdict(fileName: string, kind: SkippedCause): SkippedWorkflow {
  return {
    outcome: "skipped",
    fileName,
    reason: SKIPPED_REASONS[kind](fileName),
    cause: kind,
  };
}

function namedVerdict(
  pluginName: string,
  fileName: string,
  metaName: string,
  description: string | undefined,
  gate: WorkflowGate | undefined,
  agentTypes: readonly string[],
): NamedWorkflow | RefusedWorkflow {
  const generated = generateOrRefuse(pluginName, fileName, metaName);

  if (!("generatedName" in generated)) {
    return generated;
  }

  return {
    outcome: "named",
    fileName,
    metaName,
    generatedName: generated.generatedName,
    ...(description === undefined ? {} : { description }),
    ...(gate === undefined ? {} : { gate }),
    ...(agentTypes.length === 0 ? {} : { agentTypes }),
  };
}

/**
 * The one script suffix a workflow file may carry, matched exactly: Claude Code
 * admits a plugin workflow only when its name `endsWith(".js")`, so an `.mjs`,
 * a `.cjs` or a `Thing.JS` that installed here would be a command the plugin
 * does not have upstream. Exported because the discovery filter is the reader.
 */
export const WORKFLOW_SCRIPT_SUFFIX = ".js";

/**
 * The bytes above which Claude Code skips a plugin workflow script. Its
 * loader reads each candidate through a capped reader
 * and skips one that "exceeds 524288 bytes" with a warning. Replicated as a
 * skip, not because anything on the Pi side needs the bound, but because a
 * script above it is a command the plugin does not have upstream. Exported
 * because the discovery filter is the reader.
 */
export const WORKFLOW_SCRIPT_MAX_BYTES = 524_288;

/**
 * WNAM-06 / WVAL-02: `generatedWorkflowName` throws on a name RN-2 or the
 * engine-parity gate rejects. That throw must not escape `admitWorkflowScript`:
 * one broken file in a twenty-script plugin must not block the other nineteen,
 * so an unsafe name becomes this file's own `refused` verdict.
 *
 * A valid plugin name can still break the workflow engine's stricter rules.
 * Try a one-letter script name to tell whether any workflow can use the prefix.
 *
 * `declaredName` is the text the name is BUILT FROM -- the declared `meta.name`.
 * Everywhere else in this module
 * `source` is the untrusted script TEXT, and both are `string`, so a swap would
 * compile. In a module whose contract is that script text never becomes a name,
 * the two must not share one parameter name.
 */
function generateOrRefuse(
  pluginName: string,
  fileName: string,
  declaredName: string,
): { readonly generatedName: string } | RefusedWorkflow {
  try {
    return { generatedName: generatedWorkflowName(pluginName, declaredName) };
  } catch (err) {
    return {
      outcome: "refused",
      fileName,
      reason: unsafeNameReason(fileName, pluginName, errorMessage(err)),
      cause: "unsafe-name",
    };
  }
}

/**
 * WVAL-01: byte-identical copy of the private `DETERMINISM_BLOCKLIST` in
 * `@quintinshaw/pi-dynamic-workflows` 3.10.1 (`dist/workflow.js:37`). The engine
 * runs it as a raw-text `.test()` over the WHOLE script before acorn parses, so
 * it cannot tell a call from a mention -- which is why WVAL-03 classifies the
 * match here rather than repeating the engine's message. There is no exported
 * contract for this value, so it must be re-checked on an engine upgrade.
 *
 * Declared with NO flags on purpose: the literal stays diffable against
 * upstream, and a module-level `g` regex would retain `lastIndex` between calls
 * and silently skip an early match on the second invocation. The literal is
 * never matched against directly -- every scan goes through the per-call clone
 * `determinismScanner` builds, so no call can leave state behind for the next.
 *
 * This is ONE of the two engine gates replicated; the parse is the other, and
 * `docs/workflows-compatibility.md` carries the count. `parseWorkflowScript`
 * holds further structural rules, and they are unexported internals
 * with no exported contract of any kind -- which is why this module WARNS on the
 * ones it can name (`readEngineGate`) instead of refusing on them. A spurious
 * warning is something a reader can ignore; a spurious refusal is a blocked
 * install that only an extension release can clear (WGATE-03).
 */
const DETERMINISM_BLOCKLIST = /\bDate\s*\.\s*now\b|\bMath\s*\.\s*random\b|\bnew\s+Date\s*\(\s*\)/;

/**
 * WVAL-01: the ONE matcher for the vendored pattern -- the same literal with `g`
 * added, carrying whatever other flags the literal carries rather than a flag
 * string of its own. Every flag arrives here, because the literal is re-checked
 * against upstream on every engine upgrade and a flag may arrive with it.
 *
 * Fresh per call, so `lastIndex` can never survive one scan into the next. That
 * matters in one direction only: a retained position makes a later scan miss an
 * earlier match and ADMIT a script the engine refuses, which is the failure this
 * module must not have.
 *
 * Whether a script matches at all is decided from this clone's matches too, not
 * by a second `.test()` against the bare literal. Two matchers can disagree; one
 * cannot.
 */
function determinismScanner(): RegExp {
  return new RegExp(DETERMINISM_BLOCKLIST, `${DETERMINISM_BLOCKLIST.flags.replaceAll("g", "")}g`);
}

interface DeterminismViolation {
  readonly cause: Exclude<RefusedCause, "unparseable" | "unsafe-name">;
  readonly reason: string;
}

type Range = readonly [number, number];

/** Where one blocklist match sits relative to the script's non-executable text. */
type MatchRegion = "comment" | "literal" | "split" | "code";

const REGION_CAUSES: Readonly<Record<Exclude<MatchRegion, "code">, DeterminismViolation["cause"]>> =
  {
    comment: "determinism-comment",
    literal: "determinism-string",
    split: "determinism-split",
  };

const REGION_REASONS: Readonly<
  Record<Exclude<MatchRegion, "code">, (fileName: string, matched: string) => string>
> = {
  comment: determinismCommentReason,
  literal: determinismStringReason,
  split: determinismSplitReason,
};

/**
 * WVAL-03: the engine answers "this script is nondeterministic"; we answer where
 * the match actually sits. Containment is tested against acorn's own comment
 * ranges and literal token ranges -- evidence from the one parse already
 * performed, not a second hand-written scanner that could disagree with it.
 *
 * A match in executable code decides the whole script, so the first such match
 * returns immediately. Otherwise the first non-executable match classifies it: a
 * mention confined to a comment or a literal is still refused, because the
 * engine rejects the script wholesale either way and installing it would
 * register a command that cannot run. The classification changes the message,
 * not the verdict.
 */
function findDeterminismViolation(
  fileName: string,
  source: string,
  parsed: ParsedScript,
): DeterminismViolation | undefined {
  const commentRanges: Range[] = parsed.comments.map((c) => [c.start, c.end]);
  let nonExecutable: DeterminismViolation | undefined;

  for (const match of source.matchAll(determinismScanner())) {
    const matched = match[0];
    const span: Range = [match.index, match.index + matched.length];
    const region = classifySpan(span, commentRanges, parsed.literalRanges);

    if (region === "code") {
      return { cause: "determinism-code", reason: determinismCodeReason(fileName, matched) };
    }

    nonExecutable ??= {
      cause: REGION_CAUSES[region],
      reason: REGION_REASONS[region](fileName, matched),
    };
  }

  return nonExecutable;
}

/**
 * WVAL-03: the WHOLE match span is tested, not just its start. The blocklist's
 * `\s` matches a newline, so `// beware new` followed by `Date();` matches
 * across the comment's end -- a start-only test calls that a comment mention,
 * which claims a containment the match does not have. Such a match is not a call
 * either, so it gets its own classification rather than being forced into an arm
 * whose message would be false.
 *
 * A `string` token's range INCLUDES its quote characters and a `template`
 * token's range EXCLUDES its backticks, so a match that opens a template sits
 * exactly at the range start -- which is why the lower bound is inclusive.
 */
function classifySpan(
  span: Range,
  comments: readonly Range[],
  literals: readonly Range[],
): MatchRegion {
  if (containsSpan(comments, span)) {
    return "comment";
  }

  if (containsSpan(literals, span)) {
    return "literal";
  }

  if (overlapsSpan(comments, span) || overlapsSpan(literals, span)) {
    return "split";
  }

  return "code";
}

function containsSpan(ranges: readonly Range[], [from, to]: Range): boolean {
  return ranges.some(([start, end]) => from >= start && to <= end);
}

function overlapsSpan(ranges: readonly Range[], [from, to]: Range): boolean {
  return ranges.some(([start, end]) => from < end && to > start);
}

/**
 * One `parse()` call fills all three products: the AST, the comment ranges, and
 * -- by filtering the token stream on the literal token types -- the ranges of
 * text that is quoted rather than executed. That is why no AST-walker package is
 * needed.
 *
 * A regex literal is its own token type and belongs in that filter: `/Date.now/`
 * is a pattern, and reporting it as a call would be as false as reporting a
 * quoted mention as one.
 *
 * Returns `undefined` rather than rethrowing: WNAM-04 makes an unparseable
 * script a per-file refusal, never a name scavenged from a broken tree.
 */
function parseScript(source: string): ParsedScript | undefined {
  const comments: Comment[] = [];
  const tokens: Token[] = [];

  let ast: Program;

  try {
    ast = parse(source, {
      ecmaVersion: "latest",
      sourceType: "module",
      allowReturnOutsideFunction: true,
      allowAwaitOutsideFunction: true,
      onComment: comments,
      onToken: tokens,
    });
  } catch {
    return undefined;
  }

  const literalRanges = tokens
    .filter(
      (t) =>
        t.type === tokTypes.string || t.type === tokTypes.template || t.type === tokTypes.regexp,
    )
    .map((t): Range => [t.start, t.end]);

  return { ast, comments, literalRanges };
}

/**
 * The `meta` lookup keeps "no `meta` declarator at all" and "`meta` declared as
 * something other than an object literal" apart, because WNAM-03 reports them as
 * distinct causes even though both end in `skipped` -- see `skippedVerdict`.
 */
type MetaLookup =
  | { readonly kind: "object-literal"; readonly elements: readonly MetaElement[] }
  | { readonly kind: "no-meta" }
  | { readonly kind: "meta-not-object-literal" };

/**
 * A `meta` object literal's contents as written: named properties AND spreads.
 * The spreads are carried rather than filtered out because their POSITION is
 * what decides whether a property they follow survives evaluation.
 */
type MetaElement = Property | SpreadElement;

/**
 * The `meta` declarator the evaluated module would end up with -- in order, LAST
 * WINS, the same rule `readMetaString` applies one level down to the properties
 * inside it.
 *
 * `var meta = ...` twice at the top level is legal in a module and the second
 * binding is the one that survives, so stopping at the first would report a name
 * the evaluated script never carries. That is the argument `readMetaString`
 * already makes for properties, and it does not stop being true one level up.
 *
 * LAST WINS is a rule about REBINDING, not about textual position: only a
 * declarator carrying an initializer supersedes an earlier one, because
 * `var meta = {...}; var meta;` leaves `meta` holding the object.
 */
function findMetaObject(ast: Program): MetaLookup {
  let found: MetaLookup = { kind: "no-meta" };

  for (const node of ast.body) {
    const decl = node.type === "ExportNamedDeclaration" ? node.declaration : node;

    if (decl?.type !== "VariableDeclaration") {
      continue;
    }

    for (const declarator of decl.declarations) {
      if (declarator.id.type === "Identifier" && declarator.id.name === "meta") {
        found = bindMeta(found, declarator);
      }
    }
  }

  return found;
}

/**
 * What one `meta` declarator leaves the binding holding, given what the
 * declarators before it left.
 *
 * A declarator with no initializer re-declares without REBINDING, so it cannot
 * supersede an earlier one: `var meta = {...}; var meta;` leaves `meta` holding
 * the object, exactly as `var x = 1; var x;` leaves `x === 1`. It does still
 * ESTABLISH the binding when nothing else has, and an established-but-unset
 * binding holds `undefined`, which is not an object literal.
 */
function bindMeta(found: MetaLookup, declarator: VariableDeclarator): MetaLookup {
  if (declarator.init === undefined || declarator.init === null) {
    return found.kind === "no-meta" ? { kind: "meta-not-object-literal" } : found;
  }

  return declarator.init.type === "ObjectExpression"
    ? { kind: "object-literal", elements: declarator.init.properties }
    : { kind: "meta-not-object-literal" };
}

/**
 * The property key as written, for a property whose key IS written -- the bare
 * identifier form, the quoted-string form and the numeric form, which are the
 * three the engine's own `propertyKey` reads, and it reads them to the same
 * text. A computed key never reaches here: `readMetaString` settles it before
 * asking, because a key that is not statically knowable is not a missing key but
 * an unknowable one.
 *
 * `undefined` answers for a key node the engine refuses outright rather than
 * reads. A BigInt literal is the reachable one, and it is why the answer is not
 * simply "the key text": a numeric key resolves to text the engine accepts,
 * while a BigInt key of the same node type does not.
 */
function metaPropertyKey(p: Property): string | undefined {
  if (p.key.type === "Identifier") {
    return p.key.name;
  }

  if (
    p.key.type === "Literal" &&
    (typeof p.key.value === "string" || typeof p.key.value === "number")
  ) {
    return String(p.key.value);
  }

  return undefined;
}

/**
 * WNAM-01: what one `meta` key resolves to, decided by the same rules the
 * evaluated object obeys.
 *
 * `no-literal` and `opaque` both end in a skip; they are kept apart because they
 * are different facts about the script, and the skip names which one.
 */
type MetaRead =
  | { readonly kind: "literal"; readonly value: string }
  | { readonly kind: "no-literal" }
  | { readonly kind: "opaque"; readonly cause: "meta-spread" | "meta-computed-key" };

/**
 * WNAM-01: read one `meta` key the way JavaScript reads it -- in order, LAST
 * WINS. Duplicate property names are legal in a module object literal (the ES5
 * strict-mode restriction was dropped in ES6; only a duplicate `__proto__` is an
 * error), so stopping at the first match reports a name the evaluated object
 * never carries. A non-literal occurrence poisons only itself: a readable
 * literal that FOLLOWS it is the value the object ends up with.
 *
 * A spread makes every key that follows it unknowable -- it can introduce a key
 * that was never written and overwrite one that was. That is why the scan
 * carries spreads instead of filtering them out, and why the answer is `opaque`
 * rather than a guess: a spread hides the key set itself -- the same
 * unknown-shape situation as `meta = someFactory()`, which WNAM-03 skips. A
 * spread BEFORE the last literal occurrence is harmless, because last-wins means
 * the literal overwrites whatever the spread contributed.
 *
 * A computed key does the same thing on the same terms -- `{ name: "x",
 * ["na" + "me"]: "y" }` leaves `meta.name` as "y" -- so it gets the same
 * `opaque` disposition, under its own cause because it is a different fact
 * about the script. Reading past it as though the property were not there
 * would let the element with the STRONGEST claim on the key be the one form
 * the scan ignores, and mint a name the evaluated object never carries.
 */
function readMetaString(elements: readonly MetaElement[], key: string): MetaRead {
  let read: MetaRead = { kind: "no-literal" };

  for (const element of elements) {
    if (element.type === "SpreadElement") {
      read = { kind: "opaque", cause: "meta-spread" };
      continue;
    }

    if (element.computed) {
      read = { kind: "opaque", cause: "meta-computed-key" };
      continue;
    }

    if (metaPropertyKey(element) !== key) {
      continue;
    }

    const value = literalString(element.value);

    read = value === undefined ? { kind: "no-literal" } : { kind: "literal", value };
  }

  return read;
}

/**
 * The statically-known text of one `meta` value, or `undefined` when the value
 * is not statically known.
 *
 * These are exactly the two forms the engine's own `evaluateLiteral`
 * (`@quintinshaw/pi-dynamic-workflows` 3.10.1, `dist/workflow.js`) resolves to a
 * string without running anything: a string `Literal`, and a `TemplateLiteral`
 * carrying no substitutions, whose text it joins off the quasis. Both are reads
 * of text acorn has already parsed, so neither costs this module its security
 * property -- no value of a non-literal node is resolved, and a template with
 * even one substitution is refused a name rather than evaluated.
 *
 * Leaving the template form out is not the safe direction. The engine reads
 * `` name: `deploy` `` as "deploy", so treating it as unreadable would skip a
 * script both runtimes load.
 *
 * `cooked` and not `raw`: they differ the moment the text carries an escape
 * (`a\nb` cooks to a newline), and `cooked` is the one the engine reads. Acorn
 * refuses a bad escape sequence in an UNTAGGED template outright, so such a
 * script is settled as `unparseable` long before this runs and `cooked` is
 * always present here; `String` folds the type's unreachable nullish arm without
 * adding a branch that no input can take.
 */
function literalString(node: Property["value"]): string | undefined {
  if (node.type === "Literal") {
    return typeof node.value === "string" ? node.value : undefined;
  }

  if (node.type === "TemplateLiteral" && node.expressions.length === 0) {
    return node.quasis.map((quasi) => String(quasi.value.cooked)).join("");
  }

  return undefined;
}

/**
 * WGATE-01: one predicate per gate, each answering "would the engine refuse
 * HERE?".
 *
 * The explicit `Record<WorkflowGate, ...>` annotation is the totality lock: a
 * seventh member of `GATE_ORDER` cannot compile without an entry here. It is
 * annotated rather than inferred, and keyed by the union rather than by `string`,
 * because either of those weakenings would make the map accept an incomplete
 * set.
 */
const GATE_PREDICATES: Record<WorkflowGate, (ctx: GateContext) => boolean> = {
  "meta-not-first-export": (ctx) => ctx.first?.type !== "ExportNamedDeclaration",
  "meta-not-const-export": (ctx) => ctx.declaration?.kind !== "const",
  "meta-not-sole-declarator": (ctx) => ctx.declaration?.declarations.length !== 1,
  "meta-not-named-meta": (ctx) => ctx.declaratorName !== "meta",
  "meta-not-pure-literal": (ctx) => !isLiteralObject(ctx.elements, 0),
  "meta-fields-invalid": (ctx) => metaFieldsFailValidation(ctx.elements),
};

/**
 * WGATE-01: the FIRST engine gate this script would be refused at, or
 * `undefined` when the engine would load it.
 *
 * WGATE-03: the walk is contained HERE, in its own body. It reads untrusted
 * third-party AST through three mutually-recursive predicates, and
 * `admitWorkflowScript`'s only external caller does not guard it -- so a throw
 * escaping this function would fail a whole plugin install rather than cost one
 * script its warning. One broken file in a twenty-script plugin must not block
 * the other nineteen, and a gate reading may never block anything at all, so an
 * unforeseen node shape costs the author a missing warning and nothing more.
 *
 * Acorn's own `RangeError` on a pathologically deep literal is already contained
 * by `parseScript`, so what reaches this catch is the walk's own depth budget or
 * a node shape the predicates were not written for.
 */
function readEngineGate(ast: Program, elements: readonly MetaElement[]): WorkflowGate | undefined {
  try {
    const ctx = gateContext(ast, elements);

    return GATE_ORDER.find((gate) => GATE_PREDICATES[gate](ctx));
  } catch {
    return undefined;
  }
}

/**
 * WGATE-01: what every gate predicate reads, derived once per script.
 *
 * The structural fields are narrowed HERE rather than inside each predicate, so
 * a predicate stays one comparison and the narrowing runs over every admitted
 * script -- the malformed ones included, which is what exercises each of its
 * arms.
 *
 * `elements` are the `meta` object literal's own, as `findMetaObject` returned
 * them. Nothing deeper is needed: a top-level `const meta` is the only `meta`
 * binding a parseable module can carry, because a second one is a redeclaration
 * `SyntaxError`. So once the four structural checks pass, those elements ARE the
 * first statement's declarator init, and the literal and field checks may read
 * them without a second lookup (D-115-04).
 */
interface GateContext {
  readonly first: Program["body"][number] | undefined;
  readonly declaration: VariableDeclaration | undefined;
  readonly declaratorName: string | undefined;
  readonly elements: readonly MetaElement[];
}

function gateContext(ast: Program, elements: readonly MetaElement[]): GateContext {
  const first = ast.body[0];
  const exported = first?.type === "ExportNamedDeclaration" ? first.declaration : undefined;
  const declaration = exported?.type === "VariableDeclaration" ? exported : undefined;
  const id = declaration?.declarations[0]?.id;

  return {
    first,
    declaration,
    declaratorName: id?.type === "Identifier" ? id.name : undefined,
    elements,
  };
}

/**
 * WGATE-01: how deep into a `meta` literal the gate walk goes before it stops
 * deciding. A real `meta` nests three levels (`meta.phases[0].title`), so a
 * literal deeper than this budget is pathological, and declining to judge it
 * costs the author a warning rather than an install (WGATE-03).
 *
 * The budget is enforced by a throw so that the containment catch in
 * `readEngineGate` is exercised by a real script rather than only inspected.
 */
const GATE_WALK_MAX_DEPTH = 32;

/**
 * PG-SEC-01: how many nodes deep the `agentType` walk goes before it gives up
 * on a script. Real scripts nest far less; a member chain such as
 * `x.a.a.a...` is the cheap way to build a deeper tree, because acorn parses
 * it in a loop. The budget keeps the walk's own recursion inside the stack.
 */
const AGENT_TYPE_WALK_MAX_DEPTH = 1_000;

/**
 * PG-SEC-01 / D-PG4-11: the distinct string literals the script passes as an
 * `agentType`, in first-seen order.
 *
 * Contained like `readEngineGate`: the walk reads untrusted AST, so a breach of
 * its depth budget, or a node shape it was not written for, costs the script
 * its note and never fails the install. The walk follows no binding and
 * evaluates nothing, so `agentType: SCAN_AGENT` gives no value: a missing
 * note, never a false one.
 */
function readAgentTypes(ast: Program): readonly string[] {
  const found = new Set<string>();

  try {
    collectAgentTypes(ast, 0, found);
  } catch {
    return [];
  }

  return [...found];
}

/**
 * Visits every node under `value`, in source order, and adds the literal of
 * each `agentType` property it finds. Arrays are walked at their parent's
 * depth, so the budget counts nodes.
 */
function collectAgentTypes(value: unknown, depth: number, found: Set<string>): void {
  if (Array.isArray(value)) {
    for (const element of value) {
      collectAgentTypes(element, depth, found);
    }

    return;
  }

  if (!isAstNode(value)) {
    return;
  }

  if (depth > AGENT_TYPE_WALK_MAX_DEPTH) {
    throw new Error("script nesting exceeds the agentType walk budget");
  }

  const agentType = isProperty(value) ? agentTypeLiteral(value) : undefined;

  if (agentType !== undefined) {
    found.add(agentType);
  }

  for (const child of Object.values(value)) {
    collectAgentTypes(child, depth + 1, found);
  }
}

/**
 * The value of one `agentType` property, as the engine reads it: a string
 * literal or a template with no substitution, decoded. A computed key is not
 * statically known, so `{ ["agentType"]: "x" }` gives nothing; a shorthand or
 * a method has a non-literal value and gives nothing either.
 */
function agentTypeLiteral(property: Property): string | undefined {
  if (property.computed || metaPropertyKey(property) !== "agentType") {
    return undefined;
  }

  return literalString(property.value);
}

/** An acorn node: an object carrying a string `type`. */
function isAstNode(value: unknown): value is { readonly type: string } {
  return (
    typeof value === "object" && value !== null && "type" in value && typeof value.type === "string"
  );
}

function isProperty(node: { readonly type: string }): node is Property {
  return node.type === "Property";
}

/**
 * The `meta` key names the engine refuses outright, read from its own
 * `evaluateLiteral`. An unlisted reserved name would cost a missing
 * warning, never a false one, which is the direction WGATE-03 chose -- and like
 * every other engine figure here, the set must be re-checked on an upgrade.
 */
const RESERVED_META_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * WGATE-01: does the engine's `evaluateLiteral` resolve every value in this
 * object literal?
 *
 * An ALLOW-list, stated in the engine's own terms. The refusal side is a long
 * list of separate throws, and a deny-list of that shape is the enumeration a
 * reader like this gets wrong; naming the forms that ARE resolvable makes an
 * unforeseen node type fire the gate rather than slip past it.
 *
 * No total is stated, for the reason `docs/workflows-compatibility.md` gives
 * for stating none: a count of an unexported engine internal that nothing here
 * enumerates is a number with no counting rule behind it.
 */
function isLiteralObject(elements: readonly MetaElement[], depth: number): boolean {
  return elements.every((element) => isLiteralProperty(element, depth));
}

/**
 * One `meta` property the engine resolves: a plain, non-computed, non-method,
 * `init`-kind property whose key name is not reserved and whose value is itself
 * resolvable.
 *
 * The KEY NODE is a rule of its own. The engine's `propertyKey` reads an
 * identifier and a string- or number-valued literal and refuses every other key
 * node, so `{ 1n: "x" }` is refused on its key alone while `{ 1: "x" }` is
 * admitted. A reader testing only the node type, `computed`, `kind` and `method`
 * would decide most of the engine's refusals and read the key-node one
 * backwards.
 */
function isLiteralProperty(element: MetaElement, depth: number): boolean {
  if (
    element.type === "SpreadElement" ||
    element.computed ||
    element.kind !== "init" ||
    element.method
  ) {
    return false;
  }

  const key = metaPropertyKey(element);

  if (key === undefined || RESERVED_META_KEYS.has(key)) {
    return false;
  }

  return isLiteralValue(element.value, depth);
}

/**
 * The value forms the engine resolves: ANY `Literal` -- its `Literal` arm
 * returns the value with no type test at all, so a regular expression and a
 * BigInt are both resolvable -- a substitution-free `TemplateLiteral`, an object
 * or array of resolvable values, and a negative-number unary.
 */
function isLiteralValue(node: Property["value"], depth: number): boolean {
  if (depth > GATE_WALK_MAX_DEPTH) {
    throw new Error("meta literal nesting exceeds the gate walk budget");
  }

  if (node.type === "Literal") {
    return true;
  }

  if (node.type === "TemplateLiteral") {
    return node.expressions.length === 0;
  }

  if (node.type === "ObjectExpression") {
    return isLiteralObject(node.properties, depth + 1);
  }

  if (node.type === "ArrayExpression") {
    return isLiteralArray(node.elements, depth + 1);
  }

  return isNegativeNumber(node);
}

/** The one non-literal expression the engine resolves: minus a number literal. */
function isNegativeNumber(node: Property["value"]): boolean {
  return (
    node.type === "UnaryExpression" &&
    node.operator === "-" &&
    node.argument.type === "Literal" &&
    typeof node.argument.value === "number"
  );
}

/** An array the engine resolves: no hole, no spread, every element resolvable. */
function isLiteralArray(
  elements: readonly (Property["value"] | SpreadElement | null)[],
  depth: number,
): boolean {
  return elements.every(
    (element) =>
      element !== null && element.type !== "SpreadElement" && isLiteralValue(element, depth),
  );
}

/**
 * WGATE-01: do the `meta` fields the engine's `validateMeta` inspects fail it?
 *
 * The `description`, `model` and `phases` arms only. "meta must be an object" is
 * already a `meta-not-object-literal` skip and an empty `meta.name` an
 * `unsafe-name` refusal, and a `meta` with no readable name a `no-literal-name`
 * skip, none of which reaches a gate reading.
 *
 * `model` and `phases` are judged only when DECLARED, because the engine admits
 * a `meta` that declares neither.
 */
function metaFieldsFailValidation(elements: readonly MetaElement[]): boolean {
  const description = readMetaString(elements, "description");

  if (description.kind !== "literal" || description.value.trim() === "") {
    return true;
  }

  return (
    !isEngineModel(metaValue(elements, "model")) || !isEnginePhases(metaValue(elements, "phases"))
  );
}

/** `meta.model` must resolve to a string when declared. */
function isEngineModel(node: Property["value"] | undefined): boolean {
  return node === undefined || literalString(node) !== undefined;
}

/** `meta.phases` must be an array of objects, each carrying a string `title`. */
function isEnginePhases(node: Property["value"] | undefined): boolean {
  if (node === undefined) {
    return true;
  }

  if (node.type !== "ArrayExpression") {
    return false;
  }

  return node.elements.every(isEnginePhase);
}

function isEnginePhase(element: Property["value"] | SpreadElement | null): boolean {
  return (
    element?.type === "ObjectExpression" &&
    readMetaString(element.properties, "title").kind === "literal"
  );
}

/**
 * The raw node one `meta` key ends up holding -- in order, LAST WINS, the rule
 * `readMetaString` applies to the same elements.
 *
 * Raw rather than resolved to text, because `validateMeta` asks about a value's
 * TYPE: a reader that resolved first could not tell an absent key from one
 * holding a number.
 */
function metaValue(elements: readonly MetaElement[], key: string): Property["value"] | undefined {
  let found: Property["value"] | undefined;

  for (const element of elements) {
    if (element.type !== "SpreadElement" && metaPropertyKey(element) === key) {
      found = element.value;
    }
  }

  return found;
}

/**
 * Render untrusted plugin text safely inside a one-line notification.
 *
 * Exported because the workflows bridge composes the SAME rendered line around
 * the reasons this module returns, from the same untrusted tree, so it must
 * escape by the same rule. A second escaping scheme one layer up would defend
 * the same text twice under two definitions of "safe", and the one they
 * disagreed about is the one that would get through.
 *
 * Three things reach a `reason` from third-party content: the file NAME, the
 * blocklist text that MATCHED, and the detail of a name refusal, which quotes
 * the declared `meta.name` back. Each carries a distinct hazard. A POSIX file
 * name may contain a newline, so a plugin can forge what looks like an extra
 * output line inside a refusal block. `\s` in the vendored blocklist matches a
 * newline too, so `matched` can be long multi-line text. And a `meta.name` may
 * carry U+202E RIGHT-TO-LEFT OVERRIDE, which visually reverses the remainder of
 * the line and which `assertSafeName` does not screen -- it stops at 0x7F -- yet
 * which reaches the message precisely BECAUSE the name was rejected.
 *
 * `shared/notify.ts` renders what it is handed without inspecting it, so the
 * escaping belongs where the untrusted text enters the string.
 *
 * `\p{Cc}` and `\p{Cf}` are the two classes that carry all of this: every ASCII
 * control including newline, and every Unicode format character including the
 * bidi overrides and the zero-width spaces. They are the same two classes the
 * engine's own `isSafeSavedWorkflowName` screens a saved name for. The output
 * spelling is `\u{...}`, so a reader sees what the text actually holds.
 *
 * `Number` folds `codePointAt`'s out-of-range `undefined` -- impossible for a
 * matched character -- without adding a branch no input can take.
 */
export function forMessage(text: string): string {
  return text.replaceAll(
    /[\p{Cc}\p{Cf}]/gu,
    (character) => String.raw`\u{${Number(character.codePointAt(0)).toString(16)}}`,
  );
}

function unparseableReason(fileName: string): string {
  return `${forMessage(fileName)} is not parseable JavaScript, so no name can be read from it`;
}

function noMetaReason(fileName: string): string {
  return `${forMessage(fileName)} declares no \`meta\`, so there is nothing to install`;
}

function metaNotObjectLiteralReason(fileName: string): string {
  return `${forMessage(fileName)} declares \`meta\` as something other than an object literal, so its name cannot be read without running the script`;
}

function metaSpreadReason(fileName: string): string {
  return `${forMessage(fileName)} declares \`meta\` with a spread that can supply or overwrite its \`name\`, so the name cannot be read without running the script`;
}

function metaComputedKeyReason(fileName: string): string {
  return `${forMessage(fileName)} declares \`meta\` with a computed key that can supply or overwrite its \`name\`, so the name cannot be read without running the script`;
}

function noLiteralNameReason(fileName: string): string {
  return `${forMessage(fileName)} declares no string-literal \`meta.name\`, so there is no command to install`;
}

function unsafeNameReason(fileName: string, pluginName: string, message: string): string {
  try {
    generatedWorkflowName(pluginName, "x");
  } catch {
    return `${forMessage(fileName)} resolves to an unusable command name: the name of the plugin holds a character that a workflow command cannot hold, or is too long for one`;
  }

  return `${forMessage(fileName)} resolves to an unusable command name: ${forMessage(message)}`;
}

function determinismCodeReason(fileName: string, matched: string): string {
  return `${forMessage(fileName)} calls \`${forMessage(matched)}\`, which the workflow engine refuses as nondeterministic`;
}

function determinismCommentReason(fileName: string, matched: string): string {
  return `${forMessage(fileName)} mentions \`${forMessage(matched)}\` in a comment; the engine screens raw text and refuses the script anyway, so reword the comment to make it load`;
}

function determinismStringReason(fileName: string, matched: string): string {
  return `${forMessage(fileName)} mentions \`${forMessage(matched)}\` inside a string, template or regular-expression literal; the engine screens raw text and refuses the script anyway`;
}

function determinismSplitReason(fileName: string, matched: string): string {
  return `${forMessage(fileName)} matches \`${forMessage(matched)}\` across the boundary between quoted-or-commented text and code, so nothing is invoked; the engine screens raw text and refuses the script anyway, so the matching text must change to make it load`;
}
