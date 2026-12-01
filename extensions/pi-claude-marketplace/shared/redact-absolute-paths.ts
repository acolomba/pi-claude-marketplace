import {
  CAUSE_CHAIN_MAX_DEPTH,
  GitCommandError,
  gitFailureDetails,
  hasGitFailure,
  hasOnwardCause,
  linkMessage,
  ManualRecoveryError,
} from "./errors.ts";
import { redactCredentials, redactUrlSpellings } from "./redact-credentials.ts";

const REDACTED_PATH = "[redacted path]";

/**
 * D-SG-35: the one redaction pass for a text that git or another child
 * printed, in Claude Code's `rRe` order: each credential-bearing spelling of
 * `urls` becomes its safe form, then `redactCredentials`, then
 * `redactAbsolutePaths`. Once `redactCredentials` has run, a raw spelling no
 * longer matches, which is why the spellings go first.
 *
 * The pass runs on each line alone and joins the lines with `\n` again.
 * `redactAbsolutePaths` cuts the whole rest of a text after a quoted absolute
 * path when a later line holds a slash, so git's `Cloning into '<path>'...`
 * line would otherwise erase the `fatal:` line that says why the clone
 * failed.
 */
export function redactShownText(text: string, urls: readonly string[] = []): string {
  return text
    .split("\n")
    .map((line) => redactAbsolutePaths(redactCredentials(redactUrlSpellings(line, urls))))
    .join("\n");
}

/**
 * Collapses absolute paths in diagnostic text to their basenames.
 *
 * Single-segment JSON pointers remain unchanged because a match requires an
 * internal separator after the absolute-path prefix.
 *
 * WR-04: a match may not START immediately after a word character, a colon or
 * a separator, because a URL scheme satisfies both the drive-letter form
 * (`s:/` of `https://`) and the POSIX form (the slashes after it) -- so an
 * unanchored match turned `https://github.com/org/repo.git` into
 * `httprepo.git`, mangling a token that is not a local path at all. The same
 * anchor means a path embedded in a `file://` URL is left alone; nothing in
 * this extension composes one, and a mangled URL is worse for diagnosis than
 * an unredacted one.
 *
 * The four rules that name a path between a fixed prefix and a fixed end read
 * at most 4096 characters of path, the POSIX `PATH_MAX`. An unbounded lazy
 * path made each rule quadratic in the text's length when the end never
 * came, and every debug line runs this pass (D-SG-35). A longer path is left
 * to the general rule at the end.
 */
export function redactAbsolutePaths(text: string): string {
  const stateLock = text
    .replace(
      /(Another pi-claude-marketplace operation is in progress for (?:user|project) scope \()((?:[A-Za-z]:[\\/]|\\\\(?:\?\\)?|\/).{0,4096}?[\\/]\.state-lock)(\)\. Retry after it completes\.)/gs,
      (_match: string, prefix: string, lockPath: string, suffix: string) =>
        prefix + pathBasename(lockPath) + suffix,
    )
    .replace(
      /(The (?:user|project) scope state lock \()((?:[A-Za-z]:[\\/]|\\\\(?:\?\\)?|\/).{0,4096}?[\\/]\.state-lock)(\) was lost before the operation finished\. Run the command again\.)/gs,
      (_match: string, prefix: string, lockPath: string, suffix: string) =>
        prefix + pathBasename(lockPath) + suffix,
    );
  const unquoted = stateLock
    .replace(
      /(\bstate\.json at )((?:[A-Za-z]:[\\/]|\\\\(?:\?\\)?|\/).{0,4096}?[\\/]state\.json)(?= (?:is not valid JSON|has an unsupported schema version|failed schema validation))/gs,
      (_match: string, prefix: string, filePath: string) => prefix + pathBasename(filePath),
    )
    .replace(
      /(\bFailed to (?:read|write) )((?:[A-Za-z]:[\\/]|\\\\(?:\?\\)?|\/).{0,4096}?)(?=: )/gs,
      (_match: string, prefix: string, filePath: string) => prefix + pathBasename(filePath),
    );
  // Node errno messages end with one quoted path or two separated by "' -> '".
  // Their paths can contain unescaped quotes followed by spaces or punctuation.
  const diagnostic = unquoted.replace(
    /(\bE[A-Z0-9]+: [^,\r\n]+, [a-z][a-z0-9_]* )'.+'$/s,
    (match: string, prefix: string) => {
      const field = match.slice(prefix.length + 1, -1);
      const arrowOperation = /, (?:rename|copyfile|link|symlink) $/.test(prefix);
      const paths = arrowOperation ? field.split("' -> '") : [field];
      if (arrowOperation && paths.length !== 2) {
        return `${prefix}'${REDACTED_PATH}'`;
      }

      return (
        prefix +
        "'" +
        paths
          .map((filePath) =>
            /^(?:[A-Za-z]:[\\/]|\\\\|\/)/.test(filePath) ? pathBasename(filePath) : filePath,
          )
          .join("' -> '") +
        "'"
      );
    },
  );
  const quoted = redactQuotedAbsolutePaths(diagnostic);
  const absolutePath =
    /(?<![\w:/\\])(?<!(?:^|[\s.:/\\'"(])\.)(?:[A-Za-z]:[\\/]|\\\\(?:\?\\)?|\/)[\w./\\~-]+[\\/][\w./\\~-]+/g;
  return quoted.replace(absolutePath, (match) => pathBasename(match));
}

function isQuotedPathBoundary(character: string | undefined): boolean {
  return character === undefined || /[\s,;:.)\]}]/u.test(character);
}

function isQuotedAbsolutePathCandidate(candidate: string): boolean {
  return /^(?:[A-Za-z]:[\\/]|\\\\|\/).*[/\\][^/\\]+$/s.test(candidate);
}

function redactQuotedAbsolutePaths(text: string): string {
  const opening = /(['"])(?!\/[^/\\\r\n'"]+\1)(?:[A-Za-z]:[\\/]|\\\\|\/)/g;
  let redacted = "";
  let copiedThrough = 0;
  let match = opening.exec(text);
  while (match !== null) {
    const quote = text.charAt(match.index);
    const delimiter = text.indexOf(quote, opening.lastIndex);
    if (delimiter < 0 || text.includes(quote, delimiter + 1)) {
      redacted += text.slice(copiedThrough, match.index) + quote + REDACTED_PATH;
      copiedThrough = text.length;
      opening.lastIndex = copiedThrough;
      match = opening.exec(text);
      continue;
    }

    const candidate = text.slice(match.index + 1, delimiter);
    if (isQuotedAbsolutePathCandidate(candidate)) {
      if (isQuotedPathBoundary(text[delimiter + 1]) && !/[/\\]/u.test(text.slice(delimiter + 1))) {
        redacted +=
          text.slice(copiedThrough, match.index) + quote + pathBasename(candidate) + quote;
        copiedThrough = delimiter + quote.length;
      } else {
        redacted += text.slice(copiedThrough, match.index) + quote + REDACTED_PATH;
        copiedThrough = text.length;
      }

      opening.lastIndex = copiedThrough;
    } else {
      opening.lastIndex = match.index + 1;
    }

    match = opening.exec(text);
  }

  return redacted + text.slice(copiedThrough);
}

/** Takes the last path segment for either filesystem convention. */
function pathBasename(filePath: string): string {
  const lastSeparator = Math.max(filePath.lastIndexOf("/"), filePath.lastIndexOf("\\"));
  return filePath.slice(lastSeparator + 1);
}

/** Redacts a structured leak without guessing where spaces end its path. */
function redactedLeak(leak: string): string {
  return /^(?:[A-Za-z]:[\\/]|\\\\|\/)/.test(leak) ? pathBasename(leak) : redactAbsolutePaths(leak);
}

/**
 * Yields each chain link from `error`, stopping at `CAUSE_CHAIN_MAX_DEPTH` or
 * the chain's own end. Reuses `shared/errors.ts`'s `hasOnwardCause` so this
 * walker's cycle guard and onward-cause test can never drift from
 * `causeChainTrailer`'s.
 */
function* causeChainLinks(error: unknown): Generator {
  let current: unknown = error;
  for (let depth = 0; depth < CAUSE_CHAIN_MAX_DEPTH; depth++) {
    yield current;
    // `hasOnwardCause` already proved this instanceof check true; repeating
    // it narrows `current` for `.cause` without an `as Error` cast.
    if (!hasOnwardCause(current) || !(current instanceof Error)) {
      return;
    }

    current = current.cause;
  }
}

/**
 * Rebuilds an `Error.cause` chain as plain `Error`s whose messages are
 * `redactAbsolutePaths`-redacted. A `ManualRecoveryError` link stays one, with
 * each leaked path redacted the same way, so a redacted row still names what
 * the user must clean up (AS-7, D-PL6-20). A `GitCommandError` link stays one
 * too, with its failure, operation, exit code, and remote, and its stderr run
 * through `redactShownText` again, so the cause serializer can still expand a
 * git link of an apply, import, update, fetch, or cascade row (D-SG-31). The
 * walk goes exactly as deep as
 * `causeChainTrailer` (`shared/errors.ts`) does. The two bounds are the same
 * constant on purpose: when the source chain continues past it, the last
 * rebuilt link keeps a real onward cause that the trailer never renders, so a
 * later `causeChainTrailer` pass over the rebuilt chain appends its truncation
 * marker instead of printing that sentinel as a link.
 *
 * T-55-02-02 / T-53-02-02: `causeChainTrailer` walks `.cause` without
 * redacting, so a nested cause carrying an absolute path (e.g. a
 * dependency's own ledger failure, RESV-06) must be rebuilt through this
 * helper before it rides a user-visible row -- see
 * `orchestrators/reconcile/apply.ts`.
 *
 * Returns `undefined` for a `null`/`undefined` `error` so callers can spread
 * `{ cause: redactCauseChain(x) }` only when `x` is present
 * (`exactOptionalPropertyTypes`).
 */
export function redactCauseChain(error: Error): Error;
export function redactCauseChain(error: unknown): Error | undefined;
export function redactCauseChain(error: unknown): Error | undefined {
  if (error === undefined || error === null) {
    return undefined;
  }

  const links = [...causeChainLinks(error)];
  const truncated = hasOnwardCause(links.at(-1));

  let chain: Error | undefined = truncated
    ? new Error("(cause chain continues beyond the depth bound)")
    : undefined;
  links.reverse();
  for (const link of links) {
    const message = redactAbsolutePaths(linkMessage(link));
    const options = chain === undefined ? undefined : { cause: chain };
    chain = rebuiltLink(link, message, options);
  }

  return chain;
}

/**
 * D-SG-31 / T-55-02-02: the cause a cascade row shows for a git failure:
 * `redactCauseChain(error)` when a link of `error`'s chain is a
 * `GitCommandError` (`hasGitFailure`), and `undefined` otherwise. Every
 * absolute path is cut, and every git link keeps its class, so the row shows
 * the remedy and git's output that the direct command shows.
 */
export function redactedGitFailure(error: unknown): Error | undefined {
  return hasGitFailure(error) ? redactCauseChain(error) : undefined;
}

/**
 * D-SG-31 / RESV-06: the chain a row shows below `error`'s own message, for a
 * row whose head is a wrapper that carries that message. The wrapper is a
 * plain `Error` or a `DependencyCascadeError`, which the cause serializer
 * renders as one entry, so a `GitCommandError` there would lose its remedy and
 * git's output. For a `GitCommandError` the chain is one plain `Error` link per
 * `gitFailureDetails(error)` entry, in order, then `redactCauseChain` of its
 * cause. For any other error it is `redactCauseChain` of its cause. So the
 * wrapper and this chain render as `error`'s own expanded chain does, with
 * every absolute path cut to its last segment (T-03-48): the details are read
 * from the git link with its stderr redacted line by line.
 *
 * Returns `undefined` when nothing follows `error`'s own message.
 */
export function redactOnwardChain(error: Error): Error | undefined {
  const onward = redactCauseChain(error.cause);
  if (!(error instanceof GitCommandError)) {
    return onward;
  }

  return gitFailureDetails(shownGitLink(error)).reduceRight<Error | undefined>(
    (chain, entry) => new Error(entry, chain === undefined ? undefined : { cause: chain }),
    onward,
  );
}

/**
 * One link of `redactCauseChain`'s rebuilt chain: a `GitCommandError` or a
 * `ManualRecoveryError` keeps its class, and any other link becomes a plain
 * `Error` with the redacted `message`.
 */
function rebuiltLink(link: unknown, message: string, options: ErrorOptions | undefined): Error {
  if (link instanceof GitCommandError) {
    return shownGitLink(link, options);
  }

  if (link instanceof ManualRecoveryError) {
    return new ManualRecoveryError(
      message,
      link.leaks.map((leak) => redactedLeak(leak)),
      options,
    );
  }

  return new Error(message, options);
}

/**
 * `link` with its failure, operation, exit code, and remote, and its stderr run
 * through `redactShownText` again, line by line, so its details name no
 * absolute path (D-SG-35).
 */
function shownGitLink(link: GitCommandError, options?: ErrorOptions): GitCommandError {
  return new GitCommandError(
    link.failure,
    {
      operation: link.operation,
      ...(link.exitCode !== null && { exitCode: link.exitCode }),
      stderr: redactShownText(link.stderr),
      ...(link.remote !== undefined && { remote: link.remote }),
    },
    options,
  );
}

/**
 * MIM-03 / D-PL6-12: the undo steps a failed install could not finish, each
 * cause rebuilt through `redactCauseChain` and the raw ledger message dropped,
 * so no row shows an absolute path.
 */
export function redactedRollbackPartials(
  partials: readonly { readonly phase: string; readonly cause?: Error }[],
): { readonly phase: string; readonly cause?: Error }[] {
  return partials.map((partial) => {
    const cause = redactCauseChain(partial.cause);
    return { phase: partial.phase, ...(cause === undefined ? {} : { cause }) };
  });
}

/**
 * MIM-03 / D-PL6-05: splits the undo steps of a failed dependency cascade by
 * the plugin they belong to. The cascade ledger names each of its phases by a
 * member key (`name@marketplace`) and the member's own install ledger names
 * its phases by a bare component, so a phase that holds an `@` and is not the
 * failed dependency's key is the undo of another member that had already been
 * materialized.
 */
export function splitDependencyPartials<P extends { readonly phase: string }>(
  dependencyKey: string,
  partials: readonly P[],
): { readonly dependency: readonly P[]; readonly others: readonly P[] } {
  const isOther = (partial: P): boolean =>
    partial.phase.includes("@") && partial.phase !== dependencyKey;
  return {
    dependency: partials.filter((partial) => !isOther(partial)),
    others: partials.filter(isOther),
  };
}
