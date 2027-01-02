import { lexShell } from "./shell-lexer.ts";

import type { ShellText, ShellToken } from "./shell-lexer.ts";

interface BashPaths {
  readonly Read: string[];
  readonly Edit: string[];
}

const FLAGS: ReadonlyMap<string, RegExp> = new Map([
  ["cat", /^-[AbEeTnstuv]+$/],
  ["head", /^-(?:[qvz]+|\d+)$/],
  ["tail", /^-(?:[Ffqvz]+|\d+)$/],
  ["tee", /^(?:-[ai]+|--append|--ignore-interrupts)$/],
]);

const COUNT = /^(?:-[nc]|--lines|--bytes)$/;
const ATTACHED_COUNT = /^(?:-[nc]|--lines=|--bytes=)[+-]?\d+$/;
const CHANGES_DIRECTORY = new Set(["cd", "pushd", "popd", "source", ".", "eval"]);

// A quoted glob is a file name. An unquoted glob depends on the directory.
// The shell also keeps a backslash before ordinary letters in double quotes.
function literalWord(word: string): string | undefined {
  if (word.startsWith("~")) {
    return undefined;
  }

  let quote = "";
  let text = "";
  for (let i = 0; i < word.length; i++) {
    const char = word.charAt(i);
    if (char === quote) {
      quote = "";
    } else if (quote === "'") {
      text += char;
    } else if (char === "\\") {
      const next = word.charAt(++i);
      text += escaped(next, quote === '"');
    } else if (!quote && /['"]/.test(char)) {
      quote = char;
    } else if (/[$`]/.test(char) || (!quote && /[*?[{(<>]/.test(char))) {
      return undefined;
    } else {
      text += char;
    }
  }

  return text;
}

function escaped(char: string, quoted: boolean): string {
  if (char === "\n") {
    return "";
  }

  return quoted && !/[$`"\\]/.test(char) ? "\\" + char : char;
}

function redirect(text: string, paths: BashPaths): void {
  const prefix = /^\d*(>>?|<)(?![<>&|]) ?/.exec(text);
  if (prefix === null) {
    return;
  }

  const target = literalWord(text.slice(prefix[0].length));
  if (target && target !== "/dev/null") {
    const access = prefix[1] === "<" ? "Read" : "Edit";
    paths[access].push(target);
  }
}

function recognizedFlag(word: string, flags: RegExp, counts: boolean): boolean {
  return flags.test(word) || (counts && ATTACHED_COUNT.test(word));
}

function isFile(word: string, name: string, options: boolean): boolean {
  return word === "-" ? name === "tee" : !options || !word.startsWith("-");
}

function operands(name: string, args: readonly string[], paths: BashPaths): void {
  const flags = FLAGS.get(name);
  if (flags === undefined) {
    return;
  }

  const counts = name === "head" || name === "tail";
  const files = name === "tee" ? paths.Edit : paths.Read;
  let options = true;
  const words = args.values();
  for (const arg of words) {
    const word = literalWord(arg);
    if (!word) {
      continue;
    }

    if (isFile(word, name, options)) {
      files.push(word);
    } else if (word === "-") {
      continue;
    } else if (word === "--") {
      options = false;
    } else if (counts && COUNT.test(word)) {
      words.next();
    } else if (!recognizedFlag(word, flags, counts)) {
      break;
    }
  }
}

function commandPaths(tokens: readonly ShellToken[], paths: BashPaths): string {
  const words: string[] = [];
  for (const token of tokens) {
    if (token.redirect) {
      redirect(token.text, paths);
    } else if (words.length > 0 || !/^[a-zA-Z_]\w*=/.test(token.text)) {
      words.push(token.text);
    }
  }

  const [head = "", ...args] = words;
  const name = literalWord(head) ?? "";
  operands(name, args, paths);
  return name;
}

function addFiles(paths: BashPaths, files: BashPaths, relative: boolean): void {
  for (const access of ["Read", "Edit"] as const) {
    for (const file of files[access]) {
      if (relative || file.startsWith("/")) {
        paths[access].push(file);
      }
    }
  }
}

/** Collects literal Bash file names for Read and Edit rules without running the command. */
export function literalBashPaths(command: string): { Read: string[]; Edit: string[] } {
  const paths: BashPaths = { Read: [], Edit: [] };
  let shell: ShellText;
  try {
    shell = lexShell(command);
  } catch {
    // A path rule needs a file name that the shell can read.
    return paths;
  }

  // The lexer reads later heredoc bodies as commands for hook predicates.
  if (shell.features.has("multiple-heredocs") || shell.features.has("function-definition")) {
    return paths;
  }

  let relative = true;
  for (const { tokens } of shell.commands) {
    const files: BashPaths = { Read: [], Edit: [] };
    const name = commandPaths(tokens, files);
    addFiles(paths, files, relative);

    if (CHANGES_DIRECTORY.has(name)) {
      relative = false;
    }
  }

  return paths;
}
