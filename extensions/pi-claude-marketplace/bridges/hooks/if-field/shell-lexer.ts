// bridges/hooks/if-field/shell-lexer.ts
//
// Reads Bash text once, as the shell does, and gives the simple commands that
// it runs, each with its words and redirections as written (D-RG5-04). It
// knows quotes, `$'...'`, backslashes and line continuations, comments,
// heredocs, every kind of substitution and expansion, array assignments,
// redirections, compound commands, `case` arms, functions, and pipelines. It
// also names the constructs that Claude Code reads as hiding what runs.
// Text that the shell cannot run either, such as an unclosed quote, and text
// nested past a depth limit, throws. The cost is linear in the length of the
// text.

const MAX_SUBSTITUTION_DEPTH = 8;
const MAX_NESTING_DEPTH = 64;

const UNREADABLE = "a command cannot be read";

/** A construct of the text that changes how Claude Code reads it. */
export type ShellFeature =
  | "arithmetic-command"
  | "arithmetic-name"
  | "array-assignment"
  | "brace-expansion"
  | "brace-group"
  | "case-command"
  | "command-substitution"
  | "expanding-heredoc"
  | "extended-glob"
  | "function-definition"
  | "heredoc-in-substitution"
  | "line-continuation"
  | "multiple-heredocs"
  | "parameter-expansion"
  | "process-substitution"
  | "quoted-dollar"
  | "redirect-substitution"
  | "substitution-beside-heredoc"
  | "substitution-in-arithmetic";

/** A `$name`, `$1`, or `$?` of a word, and whether double quotes hold it. */
export interface VariableUse {
  readonly name: string;
  readonly quoted: boolean;
}

/**
 * A word or a redirection of a simple command, as written, with the
 * variables of a word. A `[[ ... ]]` test is a command of its words.
 */
export interface ShellToken {
  readonly text: string;
  readonly redirect: boolean;
  readonly variables: readonly VariableUse[];
}

/**
 * A simple command: its tokens in their order, whether an assignment that it
 * makes may not reach the commands after it (a subshell, a pipeline, a
 * background job, a branch, or a loop or function body), and the variables
 * that it sets to a value that the text does not hold (a `for` loop's name).
 */
export interface SimpleCommand {
  readonly tokens: readonly ShellToken[];
  readonly scoped: boolean;
  readonly assigns: readonly string[];
}

/** The simple commands of a text in the order in which they start, and its features. */
export interface ShellText {
  readonly commands: readonly SimpleCommand[];
  readonly features: ReadonlySet<ShellFeature>;
}

/** Where a part is read: in a plain word, inside double quotes, or in a heredoc's body. */
type Mode = "word" | "quoted" | "heredoc";

/** What ends a command list: the end of the text, a `)`, or a `case` arm's `;;`. */
type ListStop = "end" | "paren" | "arm";

/**
 * The state of the word being read: where it starts, where its `NAME=` ends
 * when it is an assignment (-1 when not), and its open braces.
 */
interface WordState {
  readonly start: number;
  readonly assignmentEnd: number;
  braces: number;
  list: boolean;
}

interface Draft {
  readonly tokens: ShellToken[];
  readonly assigns: string[];
  scoped: boolean;
  kept: boolean;
}

/** Where the current and-or list and pipeline element start among the drafts. */
interface Bookkeeping {
  andOrStart: number;
  elementStart: number;
  piped: boolean;
  conditional: boolean;
}

/**
 * What a command list holds so far. `closed` is true right after a compound
 * command, where a closing or continuation word needs no `;` before it.
 */
interface ListState {
  readonly stop: ListStop;
  readonly scoped: boolean;
  readonly compounds: Bookkeeping[];
  book: Bookkeeping;
  draft: Draft | undefined;
  atStart: boolean;
  closed: boolean;
  prefixOnly: boolean;
  joined: boolean;
}

interface PendingHeredoc {
  readonly delimiter: string;
  readonly strip: boolean;
  readonly quoted: boolean;
  readonly plain: boolean;
  readonly nth: number;
}

interface Shared {
  readonly drafts: Draft[];
  readonly features: Set<ShellFeature>;
  substitutions: number;
  substitutionCount: number;
  heredocSubstitutions: number;
  otherSubstitutions: number;
  nesting: number;
}

const BLANKS: ReadonlySet<string> = new Set([" ", "\t"]);
const WORD_ENDS: ReadonlySet<string> = new Set([" ", "\t", "\n", ";", "&", "|", ")"]);
const EXTGLOB_HEADS: ReadonlySet<string> = new Set(["!", "@", "*", "+", "?"]);
const CONDITION_ENDS: ReadonlySet<string> = new Set([
  " ",
  "\t",
  "\n",
  ";",
  "&",
  "|",
  ")",
  "<",
  ">",
]);
const REDIRECT_OPERATORS = [
  "&>>",
  "&>",
  "<<<",
  "<<-",
  "<<",
  "<>",
  "<&",
  "<",
  ">>",
  ">&",
  ">|",
  ">",
];

const ASSIGNMENT_NAME = /[A-Za-z_]\w*/y;
const ASSIGNMENT_OPERATOR = /\+?=/y;
const SUBSCRIPT_STOP = /[\]\s]/g;
const HEREDOC_SUBSTITUTION_HEAD = /\$\(cat[ \t]*<<[ \t]*(?:'(\w+)'|"(\w+)"|\\(\w+))\n/y;
const VARIABLE_NAME = /[A-Za-z_]\w*|[\d?$#@*!-]/y;
const DESCRIPTOR = /^(?:\d+|\{[A-Za-z_]\w*(?:\[[^\]]*\])?\})$/;
// The words that may follow a closed compound command, as in `{ (ls) }`.
const AFTER_COMPOUND: ReadonlySet<string> = new Set([
  "then",
  "do",
  "else",
  "elif",
  "fi",
  "done",
  "}",
  "esac",
]);
// The parts of a heredoc's delimiter that quote: `'...'`, `$'...'`, `"..."`,
// `$"..."`, and a backslash with its character. A line continuation is removed.
const DELIMITER_QUOTES = /\$?'([^']*)'|\$?"((?:[^"\\]|\\[^])*)"|\\(?:\n|([^]))/g;
// The parts that the shell reads as an expansion when it finds the delimiter,
// with its own rules for the quotes in them.
const DELIMITER_EXPANSION = /`|\$(?:[({[$]|\\\n)/;
const DOUBLE_QUOTED_ESCAPE = /\\(?:\n|([$`"\\]))/g;

function freshBook(at: number): Bookkeeping {
  return { andOrStart: at, elementStart: at, piped: false, conditional: false };
}

/**
 * The delimiter line of the heredoc whose word is `target`: its text without
 * quotes. Throws for a word that holds an expansion other than `$name`.
 */
function heredocDelimiter(target: string): string {
  if (DELIMITER_EXPANSION.test(target)) {
    throw new Error(UNREADABLE);
  }

  return target.replaceAll(
    DELIMITER_QUOTES,
    (quote: string, single?: string, double?: string, escaped?: string) => {
      if (single !== undefined) {
        // The shell decodes the escapes of `$'...'`, and this module does not.
        if (quote.startsWith("$") && single.includes("\\")) {
          throw new Error(UNREADABLE);
        }

        return single;
      }

      return double?.replaceAll(DOUBLE_QUOTED_ESCAPE, "$1") ?? escaped ?? "";
    },
  );
}

// Whether a backslash that no other backslash escapes ends `line`.
function continues(line: string): boolean {
  let at = line.length;
  while (line[at - 1] === "\\") {
    at--;
  }

  return (line.length - at) % 2 === 1;
}

class ShellLexer {
  private readonly src: string;
  private readonly shared: Shared;
  private i = 0;
  private pending: PendingHeredoc[] = [];
  private uses: VariableUse[] = [];
  private assignmentValue = false;
  // The last subscript scan: where it started and where it stopped.
  private scanFrom = 0;
  private scanStop = -1;
  // Whether the innermost `(` list is a substitution's, and whether it may be
  // one that only prints a quoted heredoc.
  private inSubstitution = false;
  private heredocCandidate = false;
  // Whether a double-quoted string is open, and whether a substitution that
  // only prints a quoted heredoc made the rest of it text.
  private inDouble = false;
  private swallowed = false;

  constructor(src: string, shared: Shared) {
    this.src = src;
    this.shared = shared;
  }

  lexList(stop: ListStop, scoped: boolean): void {
    this.enter();
    const list: ListState = {
      stop,
      scoped,
      compounds: [],
      book: freshBook(this.shared.drafts.length),
      draft: undefined,
      atStart: true,
      closed: false,
      prefixOnly: false,
      joined: false,
    };
    while (!this.listStep(list)) {
      // Each step reads one token or operator.
    }

    this.leave();
  }

  /** The expansions of an unquoted heredoc body: the rest of its text is data. */
  lexExpansions(): void {
    this.enter();
    while (this.i < this.src.length) {
      if (!this.quotingPart("heredoc")) {
        this.i++;
      }
    }

    this.leave();
  }

  // ── Command lists ─────────────────────────────────────────────────────

  private listStep(list: ListState): boolean {
    this.skipBlanks();
    const c = this.src[this.i];
    if (c === undefined) {
      if (list.stop !== "end") {
        throw new Error(UNREADABLE);
      }

      this.endList(list);
      return true;
    }

    if (c === "\n") {
      this.i++;
      if (!list.joined) {
        this.separator(list);
      }

      this.readHeredocBodies();
      return false;
    }

    if (c === "#") {
      this.skipComment();
      return false;
    }

    return this.operatorStep(list, c);
  }

  private operatorStep(list: ListState, c: string): boolean {
    list.joined = false;
    if (c === ")") {
      if (list.stop !== "paren") {
        throw new Error(UNREADABLE);
      }

      this.endList(list);
      return true;
    }

    if (c === ";") {
      return this.semicolon(list);
    }

    if (c === "&" || c === "|") {
      this.ampersandOrBar(list, c);
      return false;
    }

    if (this.redirectAt(this.i)) {
      this.redirect(list, "");
      return false;
    }

    if (c === "(") {
      this.openParen(list);
      return false;
    }

    // `!(ls)` at the start of a command is a negated subshell. bash reads a
    // pattern there only under `extglob`, so a hook's `if` cannot read it.
    if (list.atStart && this.src.startsWith("!(", this.i)) {
      this.shared.features.add("extended-glob");
      this.i++;
      return false;
    }

    return this.word(list);
  }

  private semicolon(list: ListState): boolean {
    if (this.src.startsWith(";;", this.i) || this.src.startsWith(";&", this.i)) {
      if (list.stop !== "arm") {
        throw new Error(UNREADABLE);
      }

      this.i += this.src.startsWith(";;&", this.i) ? 3 : 2;
      this.endList(list);
      return true;
    }

    this.i++;
    this.separator(list);
    return false;
  }

  private ampersandOrBar(list: ListState, c: string): void {
    const next = this.src[this.i + 1];
    if (c === "&" && next === ">") {
      this.redirect(list, "");
      return;
    }

    this.endCommand(list);
    list.joined = c === "|" || next === c;
    if (next === c) {
      this.i += 2;
      list.book.piped = false;
      list.book.conditional = true;
      this.startElement(list);
      return;
    }

    if (c === "|") {
      this.i += next === "&" ? 2 : 1;
      this.markScoped(list, list.book.elementStart);
      list.book.piped = true;
      this.startElement(list);
      return;
    }

    this.i++;
    this.markScoped(list, list.book.andOrStart);
    this.separator(list);
  }

  private openParen(list: ListState): void {
    if (list.atStart) {
      this.dropPrefix(list);
      if (this.src[this.i + 1] === "(") {
        this.i += 2;
        this.readArithmetic();
        this.shared.features.add("arithmetic-command");
      } else {
        this.i++;
        const outer = this.inSubstitution;
        this.inSubstitution = false;
        this.lexList("paren", true);
        this.inSubstitution = outer;
        this.i++;
      }

      list.atStart = false;
      list.closed = true;
      return;
    }

    if (!this.functionParens(list)) {
      throw new Error(UNREADABLE);
    }
  }

  // `name()` after the first word of a command defines a function.
  private functionParens(list: ListState): boolean {
    const draft = list.draft;
    if (draft?.tokens.length !== 1 || draft.tokens[0]?.redirect === true) {
      return false;
    }

    let at = this.i + 1;
    while (BLANKS.has(this.src.charAt(at))) {
      at++;
    }

    if (this.src[at] !== ")") {
      return false;
    }

    this.i = at + 1;
    this.shared.features.add("function-definition");
    draft.kept = false;
    list.draft = undefined;
    list.atStart = true;
    return true;
  }

  private word(list: ListState): boolean {
    const start = this.i;
    this.claimSlot(list);
    const { text, variables } = this.readToken();
    if (list.closed && AFTER_COMPOUND.has(text)) {
      this.separator(list);
    }

    list.closed = false;
    if (list.atStart) {
      if (text === "esac" && list.stop === "arm") {
        this.i = start;
        this.endList(list);
        return true;
      }

      if (this.reservedWord(list, text)) {
        return false;
      }
    }

    if (DESCRIPTOR.test(text) && this.redirectAt(this.i)) {
      this.redirect(list, text);
      return false;
    }

    this.push(list, { text, redirect: false, variables });
    list.atStart = false;
    list.prefixOnly = false;
    return false;
  }

  private reservedWord(list: ListState, text: string): boolean {
    switch (text) {
      case "!":
        return true;
      case "time":
        this.prefix(list, text);
        return true;
      case "{":
        this.shared.features.add("brace-group");
        this.openCompound(list);
        return true;
      case "if":
      case "while":
      case "until":
        this.openCompound(list);
        return true;
      case "then":
      case "do":
      case "else":
      case "elif":
        this.dropPrefix(list);
        return true;
      case "fi":
      case "done":
      case "}":
        this.closeCompound(list);
        return true;
      case "for":
      case "select":
        this.loopHead(list);
        return true;
      case "case":
        this.caseCommand(list);
        return true;
      case "function":
        this.functionKeyword(list);
        return true;
      case "[[":
        this.dropPrefix(list);
        this.readConditional(list);
        list.atStart = false;
        list.closed = true;
        return true;
      default:
        return this.timeOption(list, text);
    }
  }

  // `time -p` and `time --` keep the command after them at its start.
  private timeOption(list: ListState, text: string): boolean {
    if (!list.prefixOnly || (text !== "-p" && text !== "--")) {
      return false;
    }

    this.prefix(list, text);
    return true;
  }

  private prefix(list: ListState, text: string): void {
    this.push(list, { text, redirect: false, variables: [] });
    list.prefixOnly = true;
  }

  private dropPrefix(list: ListState): void {
    if (list.draft !== undefined && list.prefixOnly) {
      list.draft.kept = false;
      list.draft = undefined;
    }

    list.prefixOnly = false;
  }

  private openCompound(list: ListState): void {
    this.dropPrefix(list);
    this.endCommand(list);
    this.enter();
    list.compounds.push(list.book);
    list.book = freshBook(this.shared.drafts.length);
    list.atStart = true;
  }

  private closeCompound(list: ListState): void {
    this.endCommand(list);
    const outer = list.compounds.pop();
    if (outer === undefined) {
      throw new Error(UNREADABLE);
    }

    this.leave();
    list.book = outer;
    list.atStart = false;
    list.closed = true;
  }

  private loopHead(list: ListState): void {
    this.openCompound(list);
    this.skipBlanks();
    if (this.src.startsWith("((", this.i)) {
      this.i += 2;
      this.readArithmetic();
      return;
    }

    const name = this.readWord();
    if (name.length === 0) {
      throw new Error(UNREADABLE);
    }

    this.shared.drafts.push({ tokens: [], assigns: [name], scoped: true, kept: true });
    this.loopWords();
  }

  // The `in` words of a `for` or `select` loop, up to the end of its line.
  private loopWords(): void {
    this.skipBlanks();
    const start = this.i;
    if (this.readWord() !== "in") {
      this.i = start;
      return;
    }

    for (;;) {
      this.skipBlanks();
      const c = this.src[this.i];
      if (c === undefined || c === ";" || c === "\n") {
        return;
      }

      if (this.readWord().length === 0) {
        throw new Error(UNREADABLE);
      }
    }
  }

  private caseCommand(list: ListState): void {
    this.shared.features.add("case-command");
    this.openCompound(list);
    this.skipBlanks();
    if (this.readWord().length === 0) {
      throw new Error(UNREADABLE);
    }

    this.skipLayout();
    if (this.readWord() !== "in") {
      throw new Error(UNREADABLE);
    }

    this.caseArms();
    this.closeCompound(list);
  }

  private caseArms(): void {
    for (;;) {
      this.skipLayout();
      if (this.i >= this.src.length) {
        throw new Error(UNREADABLE);
      }

      if (this.src.startsWith("esac", this.i) && this.endsWord(this.i + 4)) {
        this.i += 4;
        return;
      }

      if (this.src[this.i] === "(") {
        this.i++;
      }

      this.casePattern();
      this.lexList("arm", true);
    }
  }

  private casePattern(): void {
    for (;;) {
      this.skipBlanks();
      const c = this.src[this.i];
      if (c === ")" || c === "|") {
        this.i++;
        if (c === ")") {
          return;
        }
      } else if (this.readWord().length === 0) {
        throw new Error(UNREADABLE);
      }
    }
  }

  private functionKeyword(list: ListState): void {
    this.shared.features.add("function-definition");
    this.dropPrefix(list);
    this.skipBlanks();
    if (this.readWord().length === 0) {
      throw new Error(UNREADABLE);
    }

    this.skipBlanks();
    if (this.src[this.i] === "(") {
      this.i++;
      this.skipBlanks();
      if (this.src[this.i] !== ")") {
        throw new Error(UNREADABLE);
      }

      this.i++;
    }

    list.atStart = true;
  }

  // ── Drafts and their bookkeeping ──────────────────────────────────────

  private newDraft(list: ListState): Draft {
    const draft: Draft = { tokens: [], assigns: [], scoped: false, kept: false };
    this.shared.drafts.push(draft);
    list.draft = draft;
    return draft;
  }

  // A command takes its place among the drafts where it starts, before the
  // commands of the substitutions in its words.
  private claimSlot(list: ListState): Draft {
    return list.draft ?? this.newDraft(list);
  }

  private push(list: ListState, token: ShellToken): void {
    const draft = this.claimSlot(list);
    draft.kept = true;
    draft.tokens.push(token);
  }

  private endCommand(list: ListState): void {
    const draft = list.draft;
    if (draft !== undefined) {
      const { book } = list;
      draft.scoped ||= list.scoped || list.compounds.length > 0 || book.conditional || book.piped;
      list.draft = undefined;
    }

    list.prefixOnly = false;
  }

  private endList(list: ListState): void {
    if (list.compounds.length > 0) {
      throw new Error(UNREADABLE);
    }

    this.endCommand(list);
  }

  private separator(list: ListState): void {
    this.endCommand(list);
    list.book = freshBook(this.shared.drafts.length);
    list.atStart = true;
  }

  private startElement(list: ListState): void {
    list.book.elementStart = this.shared.drafts.length;
    list.atStart = true;
  }

  // Each draft of a scoped list or a compound command is already scoped.
  private markScoped(list: ListState, from: number): void {
    if (list.scoped || list.compounds.length > 0) {
      return;
    }

    const { drafts } = this.shared;
    for (let at = from; at < drafts.length; at++) {
      const draft = drafts[at];
      if (draft !== undefined) {
        draft.scoped = true;
      }
    }
  }

  // ── Redirections and heredocs ─────────────────────────────────────────

  private redirectAt(at: number): boolean {
    const c = this.src[at];
    return (c === "<" || c === ">") && this.src[at + 1] !== "(";
  }

  private redirect(list: ListState, fd: string): void {
    this.claimSlot(list);
    const length = Math.max(
      ...REDIRECT_OPERATORS.map((op) => (this.src.startsWith(op, this.i) ? op.length : 0)),
    );
    const operator = this.src.slice(this.i, this.i + length);
    this.i += length;
    const gap = this.skipBlanks();
    const before = this.shared.substitutionCount;
    const { text: target, variables } = this.readToken();
    if (target.length === 0) {
      throw new Error(UNREADABLE);
    }

    const heredoc = operator.startsWith("<<") && operator !== "<<<";
    this.push(list, {
      text: `${fd}${operator}${gap ? " " : ""}${target}`,
      redirect: true,
      variables: heredoc ? [] : variables,
    });
    list.atStart = false;
    list.closed = false;
    list.prefixOnly = false;
    if (heredoc) {
      this.heredoc(operator, target);
    } else if (this.shared.substitutionCount > before) {
      this.shared.features.add("redirect-substitution");
    }
  }

  private heredoc(operator: string, target: string): void {
    // A line continuation in the word is no quote.
    const quoted = /['"\\]/.test(target.replaceAll("\\\n", ""));
    this.pending.push({
      delimiter: heredocDelimiter(target),
      strip: operator === "<<-",
      quoted,
      plain: !/['"\\$]/.test(target),
      nth: this.pending.length + 1,
    });
    const { features } = this.shared;
    if (!quoted) {
      features.add("expanding-heredoc");
    }

    if (this.pending.length > 1) {
      features.add("multiple-heredocs");
    }

    if (this.shared.substitutions > 0 && !this.heredocCandidate) {
      features.add("heredoc-in-substitution");
    }
  }

  private readHeredocBodies(): void {
    const heredocs = this.pending;
    this.pending = [];
    for (const heredoc of heredocs) {
      const start = this.i;
      const end = this.heredocEnd(heredoc);
      const body = new ShellLexer(this.src.slice(start, end), this.shared);
      // Claude Code reads the body of a second heredoc on one line as commands.
      if (heredoc.nth > 1) {
        body.lexList("end", true);
      } else if (!heredoc.quoted) {
        body.lexExpansions();
      }
    }
  }

  // The end of a heredoc's body, with the cursor moved past its delimiter
  // line. The shell ends a body with no delimiter line at the end of the text.
  // After a word that quotes or expands, that body may hide commands instead.
  private heredocEnd(heredoc: PendingHeredoc): number {
    while (this.i < this.src.length) {
      const end = this.i;
      const line = this.heredocLine(heredoc);
      if (line === heredoc.delimiter) {
        return end;
      }

      // In a substitution, bash may end the body at a line that only starts
      // with the delimiter, and run the rest of the line. Only a `)` of the
      // substitution right after the delimiter is read here.
      if (this.shared.substitutions > 0 && line.startsWith(heredoc.delimiter)) {
        const rest = line.slice(heredoc.delimiter.length);
        if (this.inSubstitution && /^[ \t]*\)/.test(rest)) {
          this.i = this.src.indexOf(")", end + heredoc.delimiter.length);
          return end;
        }

        if (rest.includes(")")) {
          throw new Error(UNREADABLE);
        }
      }
    }

    if (!heredoc.plain) {
      throw new Error(UNREADABLE);
    }

    return this.src.length;
  }

  // The line of a heredoc's body at the cursor, which moves past it. In a body
  // that expands, a backslash at the end of a line joins the next line to it.
  private heredocLine(heredoc: PendingHeredoc): string {
    let text = "";
    for (;;) {
      const newline = this.src.indexOf("\n", this.i);
      const lineEnd = newline < 0 ? this.src.length : newline;
      const line = this.src.slice(this.i, lineEnd);
      this.i = Math.min(lineEnd + 1, this.src.length);
      if (heredoc.quoted || newline < 0 || !continues(line)) {
        text += line;
        return heredoc.strip ? text.replace(/^\t+/, "") : text;
      }

      text += line.slice(0, -1);
    }
  }

  // ── Words ─────────────────────────────────────────────────────────────

  private readWord(): string {
    return this.readToken().text;
  }

  /** The word at the cursor and its variables. */
  private readToken(): { readonly text: string; readonly variables: VariableUse[] } {
    const outer = this.uses;
    const outerValue = this.assignmentValue;
    this.uses = [];
    const word: WordState = {
      start: this.i,
      assignmentEnd: this.assignmentEndAt(this.i),
      braces: 0,
      list: false,
    };
    this.assignmentValue = word.assignmentEnd >= 0;
    while (this.wordPart(word)) {
      // Each part moves the cursor.
    }

    const variables = this.uses;
    this.uses = outer;
    this.assignmentValue = outerValue;
    return { text: this.src.slice(word.start, this.i), variables };
  }

  // Where the `NAME=`, `NAME+=`, or `NAME[...]=` at `at` ends; -1 when none is there.
  private assignmentEndAt(at: number): number {
    ASSIGNMENT_NAME.lastIndex = at;
    if (!ASSIGNMENT_NAME.test(this.src)) {
      return -1;
    }

    let end = ASSIGNMENT_NAME.lastIndex;
    if (this.src[end] === "[") {
      end = this.subscriptStop(end + 1);
      if (this.src[end] !== "]") {
        return -1;
      }

      end++;
    }

    ASSIGNMENT_OPERATOR.lastIndex = end;
    return ASSIGNMENT_OPERATOR.test(this.src) ? ASSIGNMENT_OPERATOR.lastIndex : -1;
  }

  // The first `]` or blank at or after `from`, or the end of the text. The last
  // answer serves each start that its scan passed, so many `[` cost one scan.
  private subscriptStop(from: number): number {
    if (from < this.scanFrom || from > this.scanStop) {
      SUBSCRIPT_STOP.lastIndex = from;
      this.scanFrom = from;
      this.scanStop = SUBSCRIPT_STOP.exec(this.src)?.index ?? this.src.length;
    }

    return this.scanStop;
  }

  private wordPart(word: WordState): boolean {
    const c = this.src[this.i];
    if (c === undefined || WORD_ENDS.has(c)) {
      return false;
    }

    if (c === "(") {
      return this.wordParen(word);
    }

    if (c === "<" || c === ">") {
      if (this.src[this.i + 1] !== "(") {
        return false;
      }

      this.readProcessSubstitution();
      return true;
    }

    // A substitution outside an assignment's value is split into words.
    if (c === "$") {
      this.readDollar("word", word.assignmentEnd < 0);
    } else if (c === "`") {
      this.readBacktick("word");
    } else if (!this.quotingPart("word")) {
      this.braceStep(c, word);
    }

    return true;
  }

  // An unquoted `{` with a `,` or `..` before its `}` is a brace expansion.
  private braceStep(c: string, word: WordState): void {
    if (c === "{") {
      word.braces++;
    } else if (word.braces > 0 && (c === "," || this.src.startsWith("..", this.i))) {
      word.list = true;
    } else if (c === "}" && word.braces > 0) {
      word.braces--;
      if (word.list) {
        this.shared.features.add("brace-expansion");
      }
    }

    this.i++;
  }

  private wordParen(word: WordState): boolean {
    if (this.i === word.assignmentEnd) {
      this.readArray();
      this.shared.features.add("array-assignment");
      return true;
    }

    if (this.i > word.start && EXTGLOB_HEADS.has(this.src.charAt(this.i - 1))) {
      this.readGroup();
      this.shared.features.add("extended-glob");
      return true;
    }

    return false;
  }

  /**
   * One backslash escape, quoted part, or substitution at the cursor, read
   * as `mode` reads it; false when the character at the cursor is none.
   */
  private quotingPart(mode: Mode): boolean {
    const c = this.src[this.i];
    if (c === "\\") {
      if (mode !== "heredoc" && this.src[this.i + 1] === "\n") {
        this.shared.features.add("line-continuation");
      }

      this.i = Math.min(this.i + 2, this.src.length);
      return true;
    }

    if (c === "'" && mode === "word") {
      this.readSingle();
      return true;
    }

    if (c === '"' && mode !== "heredoc") {
      this.readDouble();
      return true;
    }

    if (c === "$") {
      this.readDollar(mode, false);
      return true;
    }

    // Claude Code reads no backquoted command in a heredoc's body.
    if (c === "`" && mode !== "heredoc") {
      this.readBacktick(mode);
      return true;
    }

    return false;
  }

  private readSingle(): void {
    const close = this.src.indexOf("'", this.i + 1);
    if (close < 0) {
      throw new Error(UNREADABLE);
    }

    this.i = close + 1;
  }

  private readDouble(): void {
    this.enter();
    const { inDouble, swallowed } = this;
    this.inDouble = true;
    this.swallowed = false;
    this.i++;
    for (;;) {
      const c = this.src[this.i];
      if (c === undefined) {
        throw new Error(UNREADABLE);
      }

      if (c === '"') {
        this.i++;
        break;
      }

      if (!this.quotingPart("quoted")) {
        this.i++;
      }
    }

    this.inDouble = inDouble;
    this.swallowed = swallowed;
    this.leave();
  }

  private readDollar(mode: Mode, split: boolean): void {
    const next = this.src[this.i + 1];
    if (next === "(") {
      if (this.src[this.i + 2] === "(") {
        this.readArithmeticExpansion();
      } else {
        this.readCommandSubstitution(split);
      }
    } else if (next === "{") {
      // Bash 5.3 runs the commands of `${ cmd; }` and `${| cmd; }`.
      if (/[\s|]/.test(this.src.charAt(this.i + 2))) {
        throw new Error(UNREADABLE);
      }

      this.i += 2;
      this.readParameter(mode);
      this.shared.features.add("parameter-expansion");
    } else if (mode === "word" && (next === "'" || next === '"')) {
      this.i++;
      this.shared.features.add("quoted-dollar");
      if (next === "'") {
        this.readAnsiC();
      } else {
        this.readDouble();
      }
    } else {
      this.readVariable(mode);
    }
  }

  // A `$name`, `$1`, or `$?` at the cursor, or a `$` that is text.
  private readVariable(mode: Mode): void {
    this.i++;
    VARIABLE_NAME.lastIndex = this.i;
    const name = VARIABLE_NAME.exec(this.src);
    if (name !== null) {
      this.i = VARIABLE_NAME.lastIndex;
      this.uses.push({ name: name[0], quoted: mode === "quoted" });
    }
  }

  private readAnsiC(): void {
    this.i++;
    for (;;) {
      const c = this.src[this.i];
      if (c === undefined) {
        throw new Error(UNREADABLE);
      }

      this.i += c === "\\" ? 2 : 1;
      if (c === "'") {
        return;
      }
    }
  }

  private readParameter(mode: Mode): void {
    this.enter();
    for (;;) {
      const c = this.src[this.i];
      if (c === undefined) {
        throw new Error(UNREADABLE);
      }

      if (c === "}") {
        this.i++;
        break;
      }

      if (!this.quotingPart(mode)) {
        this.i++;
      }
    }

    this.leave();
  }

  private readArithmeticExpansion(): void {
    this.i += 3;
    const start = this.i;
    const before = this.shared.substitutionCount;
    this.readArithmetic();
    if (this.shared.substitutionCount > before) {
      this.shared.features.add("substitution-in-arithmetic");
    }

    // Claude Code reads only a number sum, such as `$((1+2))`.
    if (/[A-Za-z_$]/.test(this.src.slice(start, this.i))) {
      this.shared.features.add("arithmetic-name");
    }
  }

  // The text of `((...))` after its opener, up to and past its `))`.
  private readArithmetic(): void {
    this.enter();
    let depth = 0;
    for (;;) {
      const c = this.src[this.i];
      if (c === undefined) {
        throw new Error(UNREADABLE);
      }

      if (c === ")" && depth === 0) {
        if (this.src[this.i + 1] !== ")") {
          throw new Error(UNREADABLE);
        }

        this.i += 2;
        break;
      }

      depth += this.parenStep(c);
    }

    this.leave();
  }

  // One part of a parenthesized group, and the change of its depth.
  private parenStep(c: string): number {
    if (this.quotingPart("word")) {
      return 0;
    }

    this.i++;
    if (c === "(") {
      return 1;
    }

    return c === ")" ? -1 : 0;
  }

  private readGroup(): void {
    this.enter();
    let depth = 0;
    do {
      const c = this.src[this.i];
      if (c === undefined) {
        throw new Error(UNREADABLE);
      }

      depth += this.parenStep(c);
    } while (depth > 0);

    this.leave();
  }

  private readArray(): void {
    this.enter();
    this.i++;
    for (;;) {
      this.skipLayout();
      const c = this.src[this.i];
      if (c === undefined) {
        throw new Error(UNREADABLE);
      }

      if (c === ")") {
        this.i++;
        break;
      }

      if (this.readWord().length === 0) {
        throw new Error(UNREADABLE);
      }
    }

    this.leave();
  }

  private readConditional(list: ListState): void {
    this.enter();
    this.push(list, { text: "[[", redirect: false, variables: [] });
    for (;;) {
      this.skipLayout();
      if (this.i >= this.src.length) {
        throw new Error(UNREADABLE);
      }

      if (this.src.startsWith("]]", this.i) && this.endsCondition(this.i + 2)) {
        this.i += 2;
        this.push(list, { text: "]]", redirect: false, variables: [] });
        break;
      }

      this.readConditionWord(list);
    }

    this.leave();
  }

  // A word of `[[ ... ]]`, where `(`, `)`, `|`, `&`, `<`, and `>` are word characters.
  private readConditionWord(list: ListState): void {
    const outer = this.uses;
    this.uses = [];
    const start = this.i;
    for (;;) {
      const c = this.src[this.i];
      if (c === undefined || c === ";" || BLANKS.has(c) || c === "\n") {
        break;
      }

      if (!this.quotingPart("word")) {
        this.i++;
      }
    }

    if (this.i === start) {
      throw new Error(UNREADABLE);
    }

    this.push(list, { text: this.src.slice(start, this.i), redirect: false, variables: this.uses });
    this.uses = outer;
  }

  private endsCondition(at: number): boolean {
    const c = this.src[at];
    return c === undefined || CONDITION_ENDS.has(c);
  }

  private endsWord(at: number): boolean {
    const c = this.src[at];
    return c === undefined || WORD_ENDS.has(c);
  }

  // ── Substitutions ─────────────────────────────────────────────────────

  private readCommandSubstitution(split: boolean): void {
    const start = this.i;
    HEREDOC_SUBSTITUTION_HEAD.lastIndex = start;
    const head = split ? null : HEREDOC_SUBSTITUTION_HEAD.exec(this.src);
    // One of the three groups holds the delimiter.
    const delimiter = head?.slice(1).join("");
    this.lexSubstitution(delimiter !== undefined);
    // Claude Code reads `"$(cat <<'EOF' ... EOF\n)"` as text: a quoted
    // heredoc that `cat` prints, in a string or an assignment's value.
    if (delimiter !== undefined && this.src.slice(start, this.i).endsWith(`\n${delimiter}\n)`)) {
      this.shared.heredocSubstitutions++;
      this.swallowed = this.inDouble;
      return;
    }

    if (delimiter !== undefined) {
      this.shared.features.add("heredoc-in-substitution");
    }

    this.noteSubstitution();
  }

  private readProcessSubstitution(): void {
    this.lexSubstitution(false);
    this.noteSubstitution();
    this.shared.features.add("process-substitution");
  }

  private lexSubstitution(heredocCandidate: boolean): void {
    const { inSubstitution, heredocCandidate: outer, pending } = this;
    this.pending = [];
    this.inSubstitution = true;
    this.heredocCandidate = heredocCandidate;
    this.i += 2;
    this.enterSubstitution();
    this.lexList("paren", true);
    // bash ends a heredoc at the `)` of its substitution, so the lines after
    // it are commands.
    if (this.pending.length > 0) {
      throw new Error(UNREADABLE);
    }

    this.pending = pending;
    this.i++;
    this.shared.substitutions--;
    this.inSubstitution = inSubstitution;
    this.heredocCandidate = outer;
  }

  // A substitution after one that only prints a heredoc, in the same string,
  // is text to Claude Code; any other one is an expansion.
  private noteSubstitution(): void {
    if (this.swallowed) {
      return;
    }

    this.shared.otherSubstitutions++;
    // Claude Code reads a substitution in an assignment's value as no expansion.
    if (!this.assignmentValue) {
      this.shared.features.add("command-substitution");
    }
  }

  // A backquoted command ends at the first backquote that no backslash escapes.
  private readBacktick(mode: Mode): void {
    let end = this.i + 1;
    for (;;) {
      const c = this.src[end];
      if (c === undefined) {
        throw new Error(UNREADABLE);
      }

      if (c === "`") {
        break;
      }

      end += c === "\\" ? 2 : 1;
    }

    const escapes = mode === "quoted" ? /\\([\\`$"])/g : /\\([\\`$])/g;
    const body = this.src.slice(this.i + 1, end).replaceAll(escapes, "$1");
    this.i = end + 1;
    this.enterSubstitution();
    new ShellLexer(body, this.shared).lexList("end", true);
    this.shared.substitutions--;
    this.noteSubstitution();
  }

  private enterSubstitution(): void {
    const { shared } = this;
    shared.substitutions++;
    if (shared.substitutions >= MAX_SUBSTITUTION_DEPTH) {
      throw new Error("max recursion depth exceeded");
    }

    shared.substitutionCount++;
  }

  // ── Layout ────────────────────────────────────────────────────────────

  // Blanks and line continuations; whether any were skipped.
  private skipBlanks(): boolean {
    const start = this.i;
    for (;;) {
      const c = this.src[this.i];
      if (c !== undefined && BLANKS.has(c)) {
        this.i++;
      } else if (c === "\\" && this.src[this.i + 1] === "\n") {
        // Claude Code reads a line continuation only after a blank.
        if (!BLANKS.has(this.src.charAt(this.i - 1))) {
          this.shared.features.add("line-continuation");
        }

        this.i += 2;
      } else {
        return this.i > start;
      }
    }
  }

  private skipComment(): void {
    const newline = this.src.indexOf("\n", this.i);
    this.i = newline < 0 ? this.src.length : newline;
  }

  // Blanks, newlines, and comments between the parts of a compound command.
  private skipLayout(): void {
    for (;;) {
      this.skipBlanks();
      const c = this.src[this.i];
      if (c === "\n") {
        this.i++;
        this.readHeredocBodies();
      } else if (c === "#") {
        this.skipComment();
      } else {
        return;
      }
    }
  }

  private enter(): void {
    this.shared.nesting++;
    if (this.shared.nesting > MAX_NESTING_DEPTH) {
      throw new Error("max nesting depth exceeded");
    }
  }

  private leave(): void {
    this.shared.nesting--;
  }
}

/**
 * The simple commands of `text`, read as the shell reads it, and its
 * features. Throws when the shell could not read the text either, or when it
 * nests past a depth limit.
 */
export function lexShell(text: string): ShellText {
  const shared: Shared = {
    drafts: [],
    features: new Set(),
    substitutions: 0,
    substitutionCount: 0,
    heredocSubstitutions: 0,
    otherSubstitutions: 0,
    nesting: 0,
  };
  new ShellLexer(text, shared).lexList("end", false);
  if (shared.heredocSubstitutions > 0 && shared.otherSubstitutions > 0) {
    shared.features.add("substitution-beside-heredoc");
  }

  const commands = shared.drafts
    .filter((draft) => draft.kept && (draft.tokens.length > 0 || draft.assigns.length > 0))
    .map(({ tokens, scoped, assigns }) => ({ tokens, scoped, assigns }));
  return { commands, features: shared.features };
}
