import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  AggregateResourcesDiscoverError,
  appendLeakToError,
  appendLeaks,
  causeChainTrailer,
  CauseListError,
  CleanupContextError,
  cleanupFailuresFromError,
  composeErrorWithCauseChain,
  ConcurrentInstallError,
  CrossPluginConflictError,
  DependencyCascadeError,
  DependencyDeclarationsUnreadableError,
  DirectoryPinUnsatisfiedError,
  errorMessage,
  errorWithCleanupFailures,
  errorWithManualRecovery,
  FetchedUrlCause,
  findManualRecoveryError,
  formatCauseChain,
  GitCommandError,
  gitFailureDetails,
  GitHubTransportsFailedError,
  hasFetchedUrlCause,
  hasGitFailure,
  HostedManifestFetchError,
  HostedManifestHttpError,
  InvalidGitHubBaseUrlError,
  InvalidGitHubRepositoryError,
  InstallMarketplaceAddError,
  InvalidMarketplaceManifestError,
  isErrnoException,
  LayerConfigUnreadableError,
  ManualRecoveryError,
  manualRecoveryLeaks,
  MarketplaceBaselineUnreadableError,
  MarketplaceCommitRefusedError,
  MarketplaceInBaseLayerOnlyError,
  MarketplaceInLocalLayerOnlyError,
  MarketplaceDuplicateNameError,
  MarketplaceNotFoundError,
  MarketplaceSourceUndeclarableError,
  MarketplaceUpdateError,
  PluginInBaseLayerOnlyError,
  PluginInLocalLayerOnlyError,
  PluginMirrorInUseError,
  PluginShapeError,
  PluginUpdateConcurrencyError,
  PluginUpdatePhase3Error,
  RepositoryRefusedError,
  ReservedMarketplaceNameError,
  rethrowInvalidGitHubBaseUrl,
  ScopeRootsChangedError,
  serializeCauseChain,
  StaleSourceCloneError,
  StateGenerationError,
  StateLockCompromisedError,
  StateLockHeldError,
  StoredCredentialRejectedError,
  SubmoduleCheckError,
  SubmoduleCommitMismatchError,
  UnreadableSourceCloneError,
  UnremovableLeftoverCloneError,
  UnsupportedSourceError,
  UnsupportedModeError,
  UnsafeGeneratedNameError,
  UserRecordUnreadableError,
  withoutCleanupLeaks,
  WorkflowClaimsUnreadableError,
  WorkflowFolderSharedError,
  WorkflowPlacementRefusedError,
} from "../../extensions/pi-claude-marketplace/shared/errors.ts";

describe("CauseListError", () => {
  test("holds each cause and joins them in its message (D-PO1-07)", () => {
    // act
    const error = new CauseListError(["First.", "Second."]);

    // assert
    assert.strictEqual(error.name, "CauseListError");
    assert.strictEqual(error.message, "First. Second.");
    assert.deepStrictEqual(error.causes, ["First.", "Second."]);
  });
});

describe("UnsupportedModeError", () => {
  test("preserves the unsupported runtime mode as structured data", () => {
    // arrange
    const mode = " json";

    // act
    const error = new UnsupportedModeError(mode);

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, mode: error.mode, message: error.message },
      {
        name: "UnsupportedModeError",
        mode,
        message: "Unsupported notification mode:  json",
      },
    );
  });
});

import type {
  CleanupFailure,
  Phase3Failure,
  PluginShapeErrorKind,
  PluginShapeErrorShape,
  ResourcesDiscoverFailure,
} from "../../extensions/pi-claude-marketplace/shared/errors.ts";

void ({ phase: "skills", msg: "skills failed" } satisfies Phase3Failure);
void ({ phase: "commands", msg: "commands failed" } satisfies Phase3Failure);
void ({ phase: "agents", msg: "agents failed" } satisfies Phase3Failure);
void ({ phase: "hooks", msg: "hooks failed" } satisfies Phase3Failure);
void ({ phase: "mcp", msg: "mcp failed" } satisfies Phase3Failure);
void ({ phase: "workflows", msg: "workflows failed" } satisfies Phase3Failure);
// @ts-expect-error phase 3 failures use the closed bridge phase union
void ({ phase: "files", msg: "files failed" } satisfies Phase3Failure);
// @ts-expect-error the shared entry shape declares no per-entry cause; the
// update family restates one as a required Error in UpdatePhase3Failure
void ({ phase: "skills", msg: "skills failed", cause: new Error("x") } satisfies Phase3Failure);

void ({
  kind: "not-in-manifest",
  plugin: "acme",
  marketplace: "official",
} satisfies PluginShapeErrorShape);
void ({
  kind: "already-installed",
  plugin: "acme",
  marketplace: "official",
} satisfies PluginShapeErrorShape);
void ({
  kind: "not-installable",
  plugin: "acme",
  reasons: ["unsupported hooks"],
  partialable: true,
  unsupportedKinds: ["hooks"],
} satisfies PluginShapeErrorShape);
void ({
  kind: "no-longer-installable",
  plugin: "acme",
  reasons: ["unsupported source"],
  partialable: false,
} satisfies PluginShapeErrorShape);
// @ts-expect-error installability shapes require the partialable discriminator
void ({ kind: "not-installable", plugin: "acme", reasons: [] } satisfies PluginShapeErrorShape);

void ("not-in-manifest" satisfies PluginShapeErrorKind);
void ("already-installed" satisfies PluginShapeErrorKind);
void ("not-installable" satisfies PluginShapeErrorKind);
void ("no-longer-installable" satisfies PluginShapeErrorKind);
// @ts-expect-error plugin shape kinds are a closed union
void ("invalid-manifest" satisfies PluginShapeErrorKind);

void ({
  scope: "user",
  kind: "skills",
  path: "/scope/skills",
  cause: new Error("skills"),
} satisfies ResourcesDiscoverFailure);
void ({
  scope: "project",
  kind: "prompts",
  path: "/scope/prompts",
  cause: new Error("prompts"),
} satisfies ResourcesDiscoverFailure);
void ({
  scope: "user",
  // @ts-expect-error resource discovery failures use the closed resource-kind union
  kind: "agents",
  path: "/scope/agents",
  cause: null,
} satisfies ResourcesDiscoverFailure);

describe("errorMessage", () => {
  test("returns an Error message", () => {
    // arrange
    const error = new Error("boom");

    // act
    const message = errorMessage(error);

    // assert
    assert.strictEqual(message, "boom");
  });

  test("stringifies a non-Error value", () => {
    // arrange
    const thrownValue = 42;

    // act
    const message = errorMessage(thrownValue);

    // assert
    assert.strictEqual(message, "42");
  });

  test("falls back to a placeholder for a null-prototype object", () => {
    // arrange
    const thrownValue = Object.create(null) as unknown;

    // act
    const message = errorMessage(thrownValue);

    // assert
    assert.strictEqual(message, "unknown error");
  });

  test("falls back to a placeholder when toString throws", () => {
    // arrange
    const thrownValue = {
      toString(): string {
        throw new Error("no string form");
      },
    };

    // act
    const message = errorMessage(thrownValue);

    // assert
    assert.strictEqual(message, "unknown error");
  });
});

describe("isErrnoException", () => {
  test("accepts an Error with a string code", () => {
    // arrange
    const error = Object.assign(new Error("missing"), { code: "ENOENT" });

    // act
    const isErrno = isErrnoException(error);

    // assert
    assert.strictEqual(isErrno, true);
  });

  test("rejects a non-Error with a string code", () => {
    // arrange
    const thrownValue = { code: "ENOENT" };

    // act
    const isErrno = isErrnoException(thrownValue);

    // assert
    assert.strictEqual(isErrno, false);
  });

  test("rejects an Error without a code", () => {
    // arrange
    const error = new Error("opaque");

    // act
    const isErrno = isErrnoException(error);

    // assert
    assert.strictEqual(isErrno, false);
  });

  test("rejects an Error with a non-string code", () => {
    // arrange
    const error = Object.assign(new Error("numeric"), { code: 2 });

    // act
    const isErrno = isErrnoException(error);

    // assert
    assert.strictEqual(isErrno, false);
  });
});

describe("causeChainTrailer", () => {
  test("returns no trailer for an absent error", () => {
    // arrange
    const thrownValue = undefined;

    // act
    const trailer = causeChainTrailer(thrownValue);

    // assert
    assert.strictEqual(trailer, "");
  });

  test("renders one Error link exactly", () => {
    // arrange
    const error = new Error("outer");

    // act
    const trailer = causeChainTrailer(error);

    // assert
    assert.strictEqual(trailer, "cause: outer");
  });

  test("renders string and object links with their promised coercions", () => {
    // arrange
    const stringCause = new Error("outer", { cause: "inner" });
    const objectCause = new Error("outer", { cause: { detail: "inner" } });

    // act
    const trailers = [causeChainTrailer(stringCause), causeChainTrailer(objectCause)];

    // assert
    assert.deepStrictEqual(trailers, ["cause: outer -> inner", "cause: outer -> [object Object]"]);
  });

  test("renders exactly five links without a truncation marker", () => {
    // arrange
    const error = new Error("link-1", {
      cause: new Error("link-2", {
        cause: new Error("link-3", {
          cause: new Error("link-4", { cause: new Error("link-5") }),
        }),
      }),
    });

    // act
    const trailer = causeChainTrailer(error);

    // assert
    assert.strictEqual(trailer, "cause: link-1 -> link-2 -> link-3 -> link-4 -> link-5");
  });

  test("marks the fifth link when a sixth link remains", () => {
    // arrange
    const error = new Error("link-1", {
      cause: new Error("link-2", {
        cause: new Error("link-3", {
          cause: new Error("link-4", {
            cause: new Error("link-5", { cause: new Error("link-6") }),
          }),
        }),
      }),
    });

    // act
    const trailer = causeChainTrailer(error);

    // assert
    assert.strictEqual(
      trailer,
      "cause: link-1 -> link-2 -> link-3 -> link-4 -> link-5 (truncated)",
    );
  });

  test("stops at one link for a self-referencing cause", () => {
    // arrange
    const error = new Error("loop");
    error.cause = error;

    // act
    const trailer = causeChainTrailer(error);

    // assert
    assert.strictEqual(trailer, "cause: loop");
  });

  test("bounds a two-link cycle and marks the continuing chain", () => {
    // arrange
    const first = new Error("first");
    const second = new Error("second", { cause: first });
    first.cause = second;

    // act
    const trailer = causeChainTrailer(first);

    // assert
    assert.strictEqual(trailer, "cause: first -> second -> first -> second -> first (truncated)");
  });

  test("PMOD-04 shows *** in place of a token carried by a nested link", () => {
    // arrange
    const error = new Error("update failed", {
      cause: new Error("auth with ghp_0123456789abcdefghijklmnopqrstuvwxyz rejected"),
    });

    // act
    const trailer = causeChainTrailer(error);

    // assert
    assert.strictEqual(trailer, "cause: update failed -> auth with *** rejected");
  });
});

describe("serializeCauseChain", () => {
  for (const { title, thrownValue } of [
    { title: "undefined", thrownValue: undefined },
    { title: "null", thrownValue: null },
  ]) {
    test(`returns no chain for ${title}`, () => {
      // arrange
      const expectedChain = undefined;

      // act
      const chain = serializeCauseChain(thrownValue);

      // assert
      assert.strictEqual(chain, expectedChain);
    });
  }

  test("serializes one Error as a single untruncated link", () => {
    // arrange
    const error = new Error("outer");

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, { causeChain: ["outer"], truncated: false });
  });

  test("gives one entry for each cause of a list, marks the list, and redacts each entry (D-PO1-07)", () => {
    // arrange
    const error = new CauseListError(["First.", "See https://user:dummy@host.example/."]);

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, {
      causeChain: ["First.", "See https://***@host.example/."],
      truncated: false,
      list: true,
    });
  });

  test("puts the causes of a list under another error into its chain without the mark", () => {
    // arrange
    const error = new Error("outer", { cause: new CauseListError(["First.", "Second."]) });

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, { causeChain: ["outer", "First.", "Second."], truncated: false });
  });

  test("keeps five links of a six-deep chain and marks it truncated", () => {
    // arrange
    const error = new Error("link-1", {
      cause: new Error("link-2", {
        cause: new Error("link-3", {
          cause: new Error("link-4", {
            cause: new Error("link-5", { cause: new Error("link-6") }),
          }),
        }),
      }),
    });

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, {
      causeChain: ["link-1", "link-2", "link-3", "link-4", "link-5"],
      truncated: true,
    });
  });

  test("stops at one link for a self-referencing cause", () => {
    // arrange
    const error = new Error("loop");
    error.cause = error;

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, { causeChain: ["loop"], truncated: false });
  });

  test("keeps a string cause verbatim", () => {
    // arrange
    const error = new Error("outer", { cause: "  inner text  " });

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, { causeChain: ["outer", "  inner text  "], truncated: false });
  });

  test("renders a plain-object cause through Object.prototype.toString", () => {
    // arrange
    const error = new Error("outer", { cause: { detail: "inner" } });

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, { causeChain: ["outer", "[object Object]"], truncated: false });
  });

  test("keeps the basename-only cleanup suffix of a CleanupContextError link", () => {
    // arrange
    const error = new CleanupContextError(new Error("state save failed"), [
      {
        phase: "abort",
        artifact: "commands",
        path: "/scope/commands-staging/uuid",
        cause: new Error("EACCES: /scope/commands-staging/uuid"),
      },
    ]);

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, {
      causeChain: [
        "state save failed (cleanup: abort commands uuid: EACCES: uuid)",
        "state save failed",
      ],
      truncated: false,
    });
  });

  test("PMOD-04 / D-07 redacts the credentials of every serialized link", () => {
    // arrange
    const error = new Error("clone https://user:tok@github.com/o/r failed", {
      cause: new Error("auth with ghp_0123456789abcdefghijklmnopqrstuvwxyz rejected"),
    });

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, {
      causeChain: ["clone https://***@github.com/o/r failed", "auth with *** rejected"],
      truncated: false,
    });
  });

  test("D-SG-31, D-SG-32 expands a git link into its typed line, its remedy, and git's output", () => {
    // arrange
    const error = new Error("Failed to update marketplace", {
      cause: new GitCommandError(
        { kind: "https-auth", detail: "no-credential" },
        {
          operation: "ls-remote",
          exitCode: 128,
          stderr:
            "remote: Forbidden\nfatal: unable to access 'x': The requested URL returned error: 403\n",
          remote: { url: "https://127.0.0.1:8443/acme/tools.git", gitHub: false },
        },
      ),
    });

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, {
      causeChain: [
        "Failed to update marketplace",
        "git ls-remote failed: https-auth, exit code 128",
        "HTTPS authentication with 127.0.0.1:8443 failed. Make sure that your git credential helper has a valid credential for 127.0.0.1:8443, for example a personal access token. This extension runs git with terminal prompts and askpass programs turned off, and it tells credential helpers not to prompt. So git can only use a credential that it gets without asking you, such as one that a credential helper already holds.",
        "git printed: remote: Forbidden; fatal: unable to access 'x': The requested URL returned error: 403",
      ],
      truncated: false,
    });
  });

  test("D-SG-32 adds no output entry when git printed only blank lines", () => {
    // arrange
    const error = new GitCommandError(
      { kind: "https-auth", detail: "rejected" },
      {
        operation: "clone",
        exitCode: 128,
        stderr: " \n\t\n",
        remote: { url: "https://127.0.0.1:8443/acme/tools.git", gitHub: false },
      },
    );

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, {
      causeChain: [
        "git clone failed: https-auth, exit code 128",
        "HTTPS authentication with 127.0.0.1:8443 failed. Make sure that your git credential helper has a valid credential for 127.0.0.1:8443, for example a personal access token. This extension runs git with terminal prompts and askpass programs turned off, and it tells credential helpers not to prompt. So git can only use a credential that it gets without asking you, such as one that a credential helper already holds.",
      ],
      truncated: false,
    });
  });

  test("D-SG-07 shows a git-missing link as its own text alone", () => {
    // arrange
    const error = new GitCommandError(
      { kind: "git-missing", detail: "macos-shim" },
      { operation: "lookup", exitCode: 1, stderr: "xcrun: error: invalid active developer path" },
    );

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, {
      causeChain: [
        "git is not installed on this Mac. To install it, run xcode-select --install, then try again.",
      ],
      truncated: false,
    });
  });

  test("D-SG-34 shows a kind with no remedy as its typed line and git's output", () => {
    // arrange
    const error = new GitCommandError(
      { kind: "dubious-ownership" },
      {
        operation: "rev-parse",
        exitCode: 128,
        stderr: "fatal: detected dubious ownership in repository at 'clone'",
      },
    );

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, {
      causeChain: [
        "git rev-parse failed: dubious-ownership, exit code 128",
        "git printed: fatal: detected dubious ownership in repository at 'clone'",
      ],
      truncated: false,
    });
  });

  test("D-SG-31 counts a git link once toward the depth bound and keeps the truncation mark", () => {
    // arrange
    const error = new Error("link-1", {
      cause: new Error("link-2", {
        cause: new Error("link-3", {
          cause: new Error("link-4", {
            cause: new GitCommandError(
              { kind: "failed" },
              { operation: "fetch", exitCode: 1, stderr: "fatal: odd" },
              { cause: new Error("link-6") },
            ),
          }),
        }),
      }),
    });

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, {
      causeChain: [
        "link-1",
        "link-2",
        "link-3",
        "link-4",
        "git fetch failed: failed, exit code 1",
        "git printed: fatal: odd",
      ],
      truncated: true,
    });
  });

  test("PMOD-04 redacts a token that git's output shows only once its escape codes are gone", () => {
    // arrange
    const error = new GitCommandError(
      { kind: "failed" },
      {
        operation: "clone",
        exitCode: 128,
        stderr: "fatal: token ghp_\u001b[0m0123456789abcdefghijklmnopqrstuvwxyz refused",
      },
    );

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, {
      causeChain: [
        "git clone failed: failed, exit code 128",
        "git printed: fatal: token *** refused",
      ],
      truncated: false,
    });
  });

  test("D-SG-22 expands only the last attempt of a both-transports failure", () => {
    // arrange
    const first = new GitCommandError(
      { kind: "ssh-auth", detail: "publickey" },
      { operation: "clone", exitCode: 128, stderr: "git@host: Permission denied (publickey)." },
    );
    const last = new GitCommandError(
      { kind: "repository-not-found", httpStatus: 404 },
      { operation: "clone", exitCode: 128, stderr: "fatal: repository 'x' not found" },
    );
    const error = new GitHubTransportsFailedError("marketplace", [
      { transport: "ssh", url: "git@github.com:acme/tools.git", error: first },
      { transport: "https", url: "https://github.com/acme/tools.git", error: last },
    ]);

    // act
    const chain = serializeCauseChain(error);

    // assert
    assert.deepStrictEqual(chain, {
      causeChain: [
        "Fetching the marketplace from GitHub failed on both attempts. SSH (git@github.com:acme/tools.git): git clone failed: ssh-auth, exit code 128\n\nHTTPS (https://github.com/acme/tools.git): git clone failed: repository-not-found, exit code 128",
        "git clone failed: repository-not-found, exit code 128",
        "git printed: fatal: repository 'x' not found",
      ],
      truncated: false,
    });
  });
});

describe("gitFailureDetails", () => {
  test("D-SG-33 gives a timeout the remedy that names its limit in seconds", () => {
    // arrange
    const error = new GitCommandError(
      { kind: "timeout", timeoutMs: 120_000 },
      { operation: "clone", stderr: "Cloning into 'x'..." },
    );

    // act
    const details = gitFailureDetails(error);

    // assert
    assert.deepStrictEqual(details, [
      "This extension stopped git after 120 seconds, the time limit for one git command. A large repository can need more time. To raise the limit, start Pi with CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS set to a number of milliseconds, for example 300000 for 5 minutes.",
      "git printed: Cloning into 'x'...",
    ]);
  });

  test("D-SG-33 gives a failure with no output the remedy that names its exit code", () => {
    // arrange
    const error = new GitCommandError({ kind: "no-stderr" }, { operation: "clone", exitCode: 1 });

    // act
    const details = gitFailureDetails(error);

    // assert
    assert.deepStrictEqual(details, [
      "git exited with code 1 and printed no error output. To see the git command that failed, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1. Then run the command again.",
    ]);
  });

  test("D-SG-34 gives a network failure with no remedy text its output only", () => {
    // arrange
    const error = new GitCommandError(
      { kind: "network", httpStatus: 502 },
      {
        operation: "clone",
        exitCode: 128,
        stderr: "fatal: unable to access 'x': The requested URL returned error: 502",
      },
    );

    // act
    const details = gitFailureDetails(error);

    // assert
    assert.deepStrictEqual(details, [
      "git printed: fatal: unable to access 'x': The requested URL returned error: 502",
    ]);
  });

  test("D-SG-32 keeps the last 500 characters of a long output", () => {
    // arrange
    const error = new GitCommandError(
      { kind: "failed" },
      { operation: "clone", exitCode: 1, stderr: `${"a".repeat(600)}\nfatal: end` },
    );

    // act
    const details = gitFailureDetails(error);

    // assert
    assert.deepStrictEqual(details, [`git printed: ${"a".repeat(488)}; fatal: end`]);
  });
});

describe("formatCauseChain", () => {
  test("keeps a message line break and escapes a tab", () => {
    // arrange
    const chain = { causeChain: ["a\nb\tc"], truncated: false };

    // act
    const result = formatCauseChain(chain);

    // assert
    assert.equal(result, "cause: a\nb\\u{9}c");
  });

  test("joins the links after the cause prefix", () => {
    // arrange
    const chain = { causeChain: ["outer", "inner"], truncated: false };

    // act
    const line = formatCauseChain(chain);

    // assert
    assert.strictEqual(line, "cause: outer -> inner");
  });

  test("appends the truncation marker after the last link", () => {
    // arrange
    const chain = { causeChain: ["link-1", "link-5"], truncated: true };

    // act
    const line = formatCauseChain(chain);

    // assert
    assert.strictEqual(line, "cause: link-1 -> link-5 (truncated)");
  });
});

describe("composeErrorWithCauseChain", () => {
  test("returns only the normalized message when no trailer exists", () => {
    // arrange
    const thrownValue = null;

    // act
    const composed = composeErrorWithCauseChain(thrownValue);

    // assert
    assert.strictEqual(composed, "null");
  });

  test("separates the message and complete cause trailer with one blank line", () => {
    // arrange
    const error = new Error("outer", { cause: new Error("inner") });

    // act
    const composed = composeErrorWithCauseChain(error);

    // assert
    assert.strictEqual(composed, "outer\n\ncause: outer -> inner");
  });
});

describe("appendLeakToError", () => {
  test("returns the same Error when no leak exists", () => {
    // arrange
    const error = new Error("base");

    // act
    const appended = appendLeakToError(error, undefined);

    // assert
    assert.strictEqual(appended, error);
  });

  test("wraps an Error with the exact leak text and original cause", () => {
    // arrange
    const error = new Error("base");

    // act
    const appended = appendLeakToError(error, "tmp leaked");

    // assert
    assert.deepStrictEqual(
      { name: appended.name, message: appended.message, cause: appended.cause },
      { name: "CleanupLeakError", message: "base (additionally: tmp leaked)", cause: error },
    );
  });

  test("wraps a non-Error and appends the exact leak text", () => {
    // arrange
    const thrownValue = "base";

    // act
    const appended = appendLeakToError(thrownValue, "tmp leaked");

    // assert
    assert.strictEqual(appended.name, "CleanupLeakError");
    assert.strictEqual(appended.message, "base (additionally: tmp leaked)");
    assert.deepStrictEqual(appended.cause, new Error("base"));
  });
});

describe("withoutCleanupLeaks", () => {
  test("returns the failure behind every leak wrapper", () => {
    // arrange
    const error = new Error("base");
    const wrapped = appendLeaks(error, ["first leaked", "second leaked"]);

    // act
    const original = withoutCleanupLeaks(wrapped);

    // assert
    assert.strictEqual(original, error);
  });

  test("returns a chain of leak wrappers deeper than the cause-chain cap as given", () => {
    // arrange
    const wrapped = appendLeaks(new Error("base"), ["1", "2", "3", "4", "5", "6"]);

    // act
    const original = withoutCleanupLeaks(wrapped);

    // assert
    assert.strictEqual(original, wrapped);
  });

  test("returns a failure no leak wrapped unchanged", () => {
    // arrange
    const error = new Error("base", { cause: new Error("inner") });

    // act
    const original = withoutCleanupLeaks(error);

    // assert
    assert.strictEqual(original, error);
  });
});

describe("DirectoryPinUnsatisfiedError", () => {
  test("GV-01: names the listed version, the declared ranges and the plugins that asked", () => {
    // act
    const error = new DirectoryPinUnsatisfiedError({
      plugin: "dirp",
      manifestVersion: "1.0.0",
      ranges: "^2.0.0, ^2.1.0",
      requiredBy: ["app", "tool"],
    });

    // assert
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        plugin: error.plugin,
        manifestVersion: error.manifestVersion,
        ranges: error.ranges,
        requiredBy: error.requiredBy,
      },
      {
        name: "DirectoryPinUnsatisfiedError",
        message:
          '"dirp" from the Anthropic Directory is pinned to its listed commit (version 1.0.0), which does not satisfy ^2.0.0, ^2.1.0 required by "app", "tool".',
        plugin: "dirp",
        manifestVersion: "1.0.0",
        ranges: "^2.0.0, ^2.1.0",
        requiredBy: ["app", "tool"],
      },
    );
  });

  test("GV-01: a copy that declares no version, with no plugin that asked, says so", () => {
    // act
    const error = new DirectoryPinUnsatisfiedError({
      plugin: "dirp",
      manifestVersion: undefined,
      ranges: "^2.0.0",
      requiredBy: [],
    });

    // assert
    assert.deepStrictEqual(
      [error.message, error.manifestVersion, error.requiredBy],
      [
        '"dirp" from the Anthropic Directory is pinned to its listed commit (no version), which does not satisfy ^2.0.0.',
        undefined,
        [],
      ],
    );
  });
});

describe("InvalidGitHubRepositoryError", () => {
  test("IN-A-01, upstream zHi: names the repository in Claude Code's words", () => {
    // act
    const error = new InvalidGitHubRepositoryError("evil:x/ghp");

    // assert
    assert.deepStrictEqual(
      {
        isError: error instanceof Error,
        name: error.name,
        message: error.message,
        repository: error.repository,
      },
      {
        isError: true,
        name: "InvalidGitHubRepositoryError",
        message: "Invalid GitHub repository format: evil:x/ghp. Expected format: owner/repo",
        repository: "evil:x/ghp",
      },
    );
  });
});

describe("MarketplaceCommitRefusedError", () => {
  test("names a commit no branch or tag holds, with no chained cause", () => {
    // arrange
    const sha = "0123456789abcdef0123456789abcdef01234567";

    // act
    const error = new MarketplaceCommitRefusedError("not-contained", sha);

    // assert
    assert.ok(error instanceof RepositoryRefusedError);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        refusal: error.refusal,
        sha: error.sha,
        cause: error.cause,
      },
      {
        name: "MarketplaceCommitRefusedError",
        message:
          "This marketplace's ref names commit 0123456789abcdef0123456789abcdef01234567, but no branch or tag of the repository holds that commit. Check the commit id, and check that a branch or tag still holds the commit.",
        refusal: "not-contained",
        sha: "0123456789abcdef0123456789abcdef01234567",
        cause: undefined,
      },
    );
  });

  test("names an id git does not read as a commit, with git's error as its cause", () => {
    // arrange
    const sha = "0123456789abcdef0123456789abcdef01234567";
    const gitError = new GitCommandError(
      { kind: "failed" },
      { operation: "update-ref --no-deref", exitCode: 128 },
    );

    // act
    const error = new MarketplaceCommitRefusedError("not-a-commit", sha, { cause: gitError });

    // assert
    assert.ok(error instanceof RepositoryRefusedError);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        refusal: error.refusal,
        sha: error.sha,
        cause: error.cause,
      },
      {
        name: "MarketplaceCommitRefusedError",
        message:
          "This marketplace's ref names 0123456789abcdef0123456789abcdef01234567, but git does not read it as a commit id in this repository. Check that the id has the right length for this repository: 40 characters, or 64.",
        refusal: "not-a-commit",
        sha: "0123456789abcdef0123456789abcdef01234567",
        cause: gitError,
      },
    );
  });
});

describe("SubmoduleCommitMismatchError", () => {
  test("names the submodule, its commit, and the commit its parent records", () => {
    // arrange
    const actual = "1111111111111111111111111111111111111111";
    const recorded = "2222222222222222222222222222222222222222";

    // act
    const error = new SubmoduleCommitMismatchError("libs/sub", actual, recorded);

    // assert
    assert.ok(error instanceof RepositoryRefusedError);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        path: error.path,
        actual: error.actual,
        recorded: error.recorded,
        cause: error.cause,
      },
      {
        name: "SubmoduleCommitMismatchError",
        message:
          "The submodule libs/sub is at commit 1111111111111111111111111111111111111111, but its parent repository records commit 2222222222222222222222222222222222222222. The submodule's remote may no longer have the recorded commit, or it may have a branch with the same name as the commit. This extension does not use the repository. Ask the repository's maintainer to fix the submodule.",
        path: "libs/sub",
        actual,
        recorded,
        cause: undefined,
      },
    );
  });

  test("puts a path or commit with line breaks and control sequences on one plain line", () => {
    // arrange
    const path = "libs/\u001b[31msub\nfake line";
    const actual = "1111\r\n\u202eabc";
    const recorded = "2222\u0007";

    // act
    const error = new SubmoduleCommitMismatchError(path, actual, recorded);

    // assert
    assert.deepStrictEqual(
      { message: error.message, path: error.path, actual: error.actual, recorded: error.recorded },
      {
        message:
          "The submodule libs/sub; fake line is at commit 1111; abc, but its parent repository records commit 2222. The submodule's remote may no longer have the recorded commit, or it may have a branch with the same name as the commit. This extension does not use the repository. Ask the repository's maintainer to fix the submodule.",
        path,
        actual,
        recorded,
      },
    );
  });
});

describe("SubmoduleCheckError", () => {
  for (const detail of ["blocked", "untracked", "unreadable"] as const) {
    test(`reads the generic refusal that names the debug variable for a ${detail} submodule`, () => {
      // arrange
      const readFailure = new Error("read refused");

      // act
      const error = new SubmoduleCheckError(detail, "libs/sub", { cause: readFailure });

      // assert
      assert.ok(error instanceof RepositoryRefusedError);
      assert.deepStrictEqual(
        {
          name: error.name,
          message: error.message,
          detail: error.detail,
          path: error.path,
          cause: error.cause,
        },
        {
          name: "SubmoduleCheckError",
          message:
            "This extension could not confirm that the repository's submodules are at the commits the repository records, so it does not use the repository. To see why, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1. Then run the command again.",
          detail,
          path: "libs/sub",
          cause: readFailure,
        },
      );
    });
  }
});

describe("PluginMirrorInUseError", () => {
  for (const { renameCode, code } of [
    { renameCode: "EACCES", code: "EACCES" },
    { renameCode: "EPERM", code: "EPERM" },
    { renameCode: "EBUSY", code: "EPERM" },
  ] as const) {
    test(`D-SG-10: a mirror rename refused with ${renameCode} carries ${code} and the rename's error`, () => {
      // arrange
      const renameError = Object.assign(new Error(`${renameCode}: rename refused`), {
        code: renameCode,
      });

      // act
      const error = new PluginMirrorInUseError(renameError);

      // assert
      assert.deepStrictEqual(
        { name: error.name, message: error.message, code: error.code, cause: error.cause },
        {
          name: "PluginMirrorInUseError",
          message:
            "Could not replace the plugin mirror because it is in use; the existing copy was kept and the next command will try again.",
          code,
          cause: renameError,
        },
      );
    });
  }

  test("D-SG-10: a mirror rename refused with no errno code carries EPERM", () => {
    // act
    const error = new PluginMirrorInUseError(new Error("rename refused"));

    // assert
    assert.strictEqual(error.code, "EPERM");
  });
});

describe("GitCommandError", () => {
  test("SG-PRC-05: names the git requirement when no git is found", () => {
    // act
    const error = new GitCommandError(
      { kind: "git-missing", detail: "not-found" },
      { operation: "lookup" },
    );

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        kind: error.kind,
        failure: error.failure,
        operation: error.operation,
        exitCode: error.exitCode,
        stderr: error.stderr,
        message: error.message,
        cause: error.cause,
      },
      {
        name: "GitCommandError",
        kind: "git-missing",
        failure: { kind: "git-missing", detail: "not-found" },
        operation: "lookup",
        exitCode: null,
        stderr: "",
        message: "Git is required to install marketplaces.",
        cause: undefined,
      },
    );
  });

  test("D-SG-01: names the xcode-select remedy when the macOS shim stands in for git", () => {
    // act
    const error = new GitCommandError(
      { kind: "git-missing", detail: "macos-shim" },
      { operation: "lookup" },
    );

    // assert
    assert.strictEqual(
      error.message,
      "git is not installed on this Mac. To install it, run xcode-select --install, then try again.",
    );
  });

  test("D-SG-04: names the git requirement when only a batch launcher is found", () => {
    // act
    const error = new GitCommandError(
      { kind: "git-missing", detail: "batch-launcher" },
      { operation: "lookup" },
    );

    // assert
    assert.strictEqual(error.message, "Git is required to install marketplaces.");
  });

  test("SG-PRC-05: names the operation and the limit of a timeout", () => {
    // act
    const error = new GitCommandError(
      { kind: "timeout", timeoutMs: 5000 },
      { operation: "ls-remote" },
    );

    // assert
    assert.deepStrictEqual(
      { kind: error.kind, message: error.message },
      { kind: "timeout", message: "git ls-remote timed out after 5000 ms" },
    );
  });

  test("SG-PRC-05: names the operation, the kind, and the exit code but never stderr", () => {
    // act
    const error = new GitCommandError(
      { kind: "failed" },
      { operation: "clone", exitCode: 128, stderr: "fatal: secret-looking detail" },
    );

    // assert
    assert.deepStrictEqual(
      {
        kind: error.kind,
        exitCode: error.exitCode,
        stderr: error.stderr,
        message: error.message,
      },
      {
        kind: "failed",
        exitCode: 128,
        stderr: "fatal: secret-looking detail",
        message: "git clone failed: failed, exit code 128",
      },
    );
  });

  test("SG-PRC-05: names the operation and the kind when git gave no exit code", () => {
    // act
    const error = new GitCommandError({ kind: "aborted" }, { operation: "fetch" });

    // assert
    assert.deepStrictEqual(
      { exitCode: error.exitCode, message: error.message },
      { exitCode: null, message: "git fetch failed: aborted" },
    );
  });

  test("PMOD-04: stores git's stderr with the URL credentials redacted", () => {
    // act
    const error = new GitCommandError(
      { kind: "network" },
      {
        operation: "clone",
        exitCode: 128,
        stderr: "fatal: unable to access 'https://alice:s3cret@host/x.git/': Failed to connect",
      },
    );

    // assert
    assert.strictEqual(
      error.stderr,
      "fatal: unable to access 'https://***@host/x.git/': Failed to connect",
    );
  });

  test("D-SG-35: holds the remote with its URL credentials redacted and keeps it out of the message", () => {
    // act
    const error = new GitCommandError(
      { kind: "repository-not-found" },
      {
        operation: "ls-remote",
        exitCode: 128,
        remote: {
          url: "https://alice:pw-word@127.0.0.1:1/acme/tools.git?private_token=token-word",
          gitHub: false,
        },
      },
    );

    // assert
    assert.deepStrictEqual(
      { remote: error.remote, message: error.message },
      {
        remote: { url: "https://***@127.0.0.1:1/acme/tools.git?private_token=***", gitHub: false },
        message: "git ls-remote failed: repository-not-found, exit code 128",
      },
    );
  });

  test("D-SG-36: keeps the mark of a submodule's remote", () => {
    // act
    const error = new GitCommandError(
      { kind: "repository-not-found", httpStatus: 404 },
      {
        operation: "clone --depth",
        exitCode: 1,
        remote: { url: "https://modules.example/acme/sub.git/", gitHub: false, submodule: true },
      },
    );

    // assert
    assert.deepStrictEqual(error.remote, {
      url: "https://modules.example/acme/sub.git/",
      gitHub: false,
      submodule: true,
    });
  });

  test("D-SG-35: holds no remote when the command reached none", () => {
    // act
    const error = new GitCommandError({ kind: "failed" }, { operation: "rev-parse" });

    // assert
    assert.strictEqual(error.remote, undefined);
  });

  test("keeps the cause passed in its options", () => {
    // arrange
    const cause = new Error("spawn git ENOENT");

    // act
    const error = new GitCommandError(
      { kind: "git-missing", detail: "not-found" },
      { operation: "clone" },
      { cause },
    );

    // assert
    assert.strictEqual(error.cause, cause);
  });
});

describe("GitHubTransportsFailedError", () => {
  test("composes the marketplace message from both attempts and keeps the last error as its cause", () => {
    // arrange
    const sshError = new Error("ssh refused");
    const httpsError = new Error("https refused");

    // act
    const error = new GitHubTransportsFailedError("marketplace", [
      { transport: "ssh", url: "git@github.com:acme/tools.git", error: sshError },
      { transport: "https", url: "https://github.com/acme/tools.git", error: httpsError },
    ]);

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, surface: error.surface, message: error.message },
      {
        name: "GitHubTransportsFailedError",
        surface: "marketplace",
        message:
          "Fetching the marketplace from GitHub failed on both attempts. SSH (git@github.com:acme/tools.git): ssh refused\n\nHTTPS (https://github.com/acme/tools.git): https refused",
      },
    );
    assert.strictEqual(error.cause, httpsError);
  });

  test("composes the plugin message with the SSH retry and a remedy that names no verb", () => {
    // arrange
    const httpsError = new Error("https refused");
    const sshError = new Error("ssh refused");

    // act
    const error = new GitHubTransportsFailedError("plugin", [
      { transport: "https", url: "https://github.com/acme/ghp.git", error: httpsError },
      { transport: "ssh", url: "git@github.com:acme/ghp.git", error: sshError },
    ]);

    // assert
    assert.deepStrictEqual(
      { surface: error.surface, message: error.message },
      {
        surface: "plugin",
        message:
          "https refused\nThe retry over SSH failed too: ssh refused\nCheck the repository and ref in the marketplace entry and that github.com can be reached. If the repository is private, add an SSH key to your GitHub account or set up a git credential helper for https://github.com. Then run the command again.",
      },
    );
    assert.strictEqual(error.cause, sshError);
  });

  test("names the transport of the last attempt in a plugin retry over HTTPS", () => {
    // arrange
    const sshError = new Error("ssh refused");
    const httpsError = new Error("https refused");

    // act
    const error = new GitHubTransportsFailedError("plugin", [
      { transport: "ssh", url: "git@github.com:acme/ghp.git", error: sshError },
      { transport: "https", url: "https://github.com/acme/ghp.git", error: httpsError },
    ]);

    // assert
    assert.strictEqual(
      error.message,
      "ssh refused\nThe retry over HTTPS failed too: https refused\nCheck the repository and ref in the marketplace entry and that github.com can be reached. If the repository is private, add an SSH key to your GitHub account or set up a git credential helper for https://github.com. Then run the command again.",
    );
  });

  test("keeps both attempts in order in a frozen list", () => {
    // arrange
    const sshError = new Error("ssh refused");
    const httpsError = new Error("https refused");
    const attempts = [
      { transport: "ssh", url: "git@github.com:acme/tools.git", error: sshError },
      { transport: "https", url: "https://github.com/acme/tools.git", error: httpsError },
    ] as const;

    // act
    const error = new GitHubTransportsFailedError("marketplace", attempts);

    // assert
    assert.deepStrictEqual(error.attempts, [
      { transport: "ssh", url: "git@github.com:acme/tools.git", error: sshError },
      { transport: "https", url: "https://github.com/acme/tools.git", error: httpsError },
    ]);
    assert.deepStrictEqual(
      [
        Object.isFrozen(error.attempts),
        ...error.attempts.map((attempt) => Object.isFrozen(attempt)),
      ],
      [true, true, true],
    );
  });

  test("T-04-06: redacts the credentials that a URL or an attempt message carries", () => {
    // arrange
    const attempts = [
      {
        transport: "https",
        url: "https://user:secret123@github.com/acme/tools.git",
        error: new Error("denied for https://user:secret123@github.com/acme/tools.git"),
      },
      { transport: "ssh", url: "git@github.com:acme/tools.git", error: new Error("ssh refused") },
    ] as const;

    // act
    const error = new GitHubTransportsFailedError("marketplace", attempts);

    // assert
    assert.strictEqual(
      error.message,
      "Fetching the marketplace from GitHub failed on both attempts. HTTPS (https://***@github.com/acme/tools.git): denied for https://***@github.com/acme/tools.git\n\nSSH (git@github.com:acme/tools.git): ssh refused",
    );
  });
});

describe("appendLeaks", () => {
  test("returns the same Error for an empty leak collection", () => {
    // arrange
    const error = new Error("base");

    // act
    const appended = appendLeaks(error, []);

    // assert
    assert.strictEqual(appended, error);
  });

  test("normalizes a non-Error for an empty leak collection", () => {
    // arrange
    const thrownValue = "base";

    // act
    const appended = appendLeaks(thrownValue, []);

    // assert
    assert.deepStrictEqual(
      { name: appended.name, message: appended.message, cause: appended.cause },
      { name: "Error", message: "base", cause: undefined },
    );
  });

  test("chains defined leaks in caller order and ignores undefined entries", () => {
    // arrange
    const error = new Error("base");

    // act
    const appended = appendLeaks(error, ["first", undefined, "second"]);
    const intermediate = appended.cause as Error;

    // assert
    assert.deepStrictEqual(
      {
        message: appended.message,
        intermediateMessage: intermediate.message,
        original: intermediate.cause,
      },
      {
        message: "base (additionally: first) (additionally: second)",
        intermediateMessage: "base (additionally: first)",
        original: error,
      },
    );
  });
});

describe("StaleSourceCloneError", () => {
  test("exposes the complete stale-clone value with a marketplace", () => {
    // arrange
    const absPath = "/scope/sources/official";

    // act
    const error = new StaleSourceCloneError(absPath, "official");

    // assert
    assert.ok(error instanceof StaleSourceCloneError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        absPath: error.absPath,
        mpName: error.mpName,
        cause: error.cause,
      },
      {
        name: "StaleSourceCloneError",
        message: "stale source clone at /scope/sources/official",
        absPath: "/scope/sources/official",
        mpName: "official",
        cause: undefined,
      },
    );
  });

  test("keeps the marketplace property undefined when no name is supplied", () => {
    // arrange
    const absPath = "/scope/sources/pending";

    // act
    const error = new StaleSourceCloneError(absPath);

    // assert
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        absPath: error.absPath,
        mpName: error.mpName,
        hasMarketplaceProperty: Object.hasOwn(error, "mpName"),
      },
      {
        name: "StaleSourceCloneError",
        message: "stale source clone at /scope/sources/pending",
        absPath: "/scope/sources/pending",
        mpName: undefined,
        hasMarketplaceProperty: true,
      },
    );
  });
});

describe("UnremovableLeftoverCloneError", () => {
  test("keeps the stale-clone value and carries the removal leak", () => {
    // arrange
    const removalLeak =
      "failed to clean up marketplace leftover clone at /scope/sources/official: EACCES: permission denied, rm '/scope/sources/official'";

    // act
    const error = new UnremovableLeftoverCloneError(
      "/scope/sources/official",
      "official",
      removalLeak,
    );

    // assert
    assert.ok(error instanceof UnremovableLeftoverCloneError);
    assert.ok(error instanceof StaleSourceCloneError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        absPath: error.absPath,
        mpName: error.mpName,
        removalLeak: error.removalLeak,
      },
      {
        name: "UnremovableLeftoverCloneError",
        message: "stale source clone at /scope/sources/official",
        absPath: "/scope/sources/official",
        mpName: "official",
        removalLeak:
          "failed to clean up marketplace leftover clone at /scope/sources/official: EACCES: permission denied, rm '/scope/sources/official'",
      },
    );
  });
});

describe("UnreadableSourceCloneError", () => {
  for (const failure of ["permission-denied", "unreadable"] as const) {
    test(`exposes the complete ${failure} value with its marketplace`, () => {
      // arrange
      const absPath = "/scope/sources/official";

      // act
      const error = new UnreadableSourceCloneError(absPath, "official", failure);

      // assert
      assert.ok(error instanceof UnreadableSourceCloneError);
      assert.ok(error instanceof Error);
      assert.deepStrictEqual(
        {
          name: error.name,
          message: error.message,
          absPath: error.absPath,
          mpName: error.mpName,
          failure: error.failure,
          cause: error.cause,
        },
        {
          name: "UnreadableSourceCloneError",
          message: `cannot read the source clone at /scope/sources/official: ${failure}`,
          absPath: "/scope/sources/official",
          mpName: "official",
          failure,
          cause: undefined,
        },
      );
    });
  }
});

describe("MarketplaceDuplicateNameError", () => {
  test("exposes the complete duplicate-name value", () => {
    // arrange
    const marketplaceName = "official";

    // act
    const error = new MarketplaceDuplicateNameError(marketplaceName, "user");

    // assert
    assert.ok(error instanceof MarketplaceDuplicateNameError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        mpName: error.mpName,
        scope: error.scope,
        cause: error.cause,
      },
      {
        name: "MarketplaceDuplicateNameError",
        message: 'Marketplace "official" already exists in user scope.',
        mpName: "official",
        scope: "user",
        cause: undefined,
      },
    );
  });

  test("keeps the adjacent project scope distinct", () => {
    // arrange
    const marketplaceName = "official";

    // act
    const error = new MarketplaceDuplicateNameError(marketplaceName, "project");

    // assert
    assert.deepStrictEqual(
      { message: error.message, mpName: error.mpName, scope: error.scope },
      {
        message: 'Marketplace "official" already exists in project scope.',
        mpName: "official",
        scope: "project",
      },
    );
  });
});

describe("MarketplaceNotFoundError", () => {
  test("exposes the complete one-scope missing-marketplace value", () => {
    // arrange
    const scopes = ["project"] as const;

    // act
    const error = new MarketplaceNotFoundError("official", scopes);

    // assert
    assert.ok(error instanceof MarketplaceNotFoundError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        mpName: error.mpName,
        scopes: error.scopes,
        cause: error.cause,
      },
      {
        name: "MarketplaceNotFoundError",
        message: 'Marketplace "official" not found in project scope.',
        mpName: "official",
        scopes: ["project"],
        cause: undefined,
      },
    );
  });

  test("renders an empty scope collection as any scopes", () => {
    // arrange
    const scopes = [] as const;

    // act
    const error = new MarketplaceNotFoundError("official", scopes);

    // assert
    assert.deepStrictEqual(
      { message: error.message, scopes: error.scopes },
      { message: 'Marketplace "official" not found in any scopes.', scopes: [] },
    );
  });

  test("renders both scopes in caller order with the plural suffix", () => {
    // arrange
    const scopes = ["user", "project"] as const;

    // act
    const error = new MarketplaceNotFoundError("official", scopes);

    // assert
    assert.deepStrictEqual(
      { message: error.message, scopes: error.scopes },
      {
        message: 'Marketplace "official" not found in user, project scopes.',
        scopes: ["user", "project"],
      },
    );
  });
});

describe("MarketplaceInLocalLayerOnlyError", () => {
  test("names the marketplace and suggests --local in its message", () => {
    // arrange
    const marketplace = "mp";

    // act
    const error = new MarketplaceInLocalLayerOnlyError(marketplace);

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, marketplace: error.marketplace, message: error.message },
      {
        name: "MarketplaceInLocalLayerOnlyError",
        marketplace: "mp",
        message:
          "The marketplace mp is declared only in the local config (claude-plugins.local.json). Run the command again with --local.",
      },
    );
  });
});

describe("MarketplaceInBaseLayerOnlyError", () => {
  test("names the marketplace and suggests dropping --local in its message", () => {
    // arrange
    const marketplace = "mp";

    // act
    const error = new MarketplaceInBaseLayerOnlyError(marketplace);

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, marketplace: error.marketplace, message: error.message },
      {
        name: "MarketplaceInBaseLayerOnlyError",
        marketplace: "mp",
        message:
          "The marketplace mp is declared only in the base config (claude-plugins.json). Run the command again without --local.",
      },
    );
  });
});

describe("DependencyDeclarationsUnreadableError", () => {
  test("names the plugin whose dependencies it could not read and keeps the cause line as its message", () => {
    // arrange
    const message = "cannot read the dependencies of app@tools: not declared by its marketplace";

    // act
    const error = new DependencyDeclarationsUnreadableError("app@tools", message);

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, declarer: error.declarer, message: error.message, cause: error.cause },
      {
        name: "DependencyDeclarationsUnreadableError",
        declarer: "app@tools",
        message: "cannot read the dependencies of app@tools: not declared by its marketplace",
        cause: undefined,
      },
    );
  });
});

describe("LayerConfigUnreadableError", () => {
  test("names the layer config by its basename and is an invalid manifest", () => {
    // arrange
    const basename = "claude-plugins.local.json";

    // act
    const error = new LayerConfigUnreadableError(basename);

    // assert
    assert.ok(error instanceof InvalidMarketplaceManifestError);
    assert.deepStrictEqual(
      { name: error.name, basename: error.basename, message: error.message },
      {
        name: "LayerConfigUnreadableError",
        basename: "claude-plugins.local.json",
        message: 'Config file "claude-plugins.local.json" failed schema validation.',
      },
    );
  });
});

describe("MarketplaceSourceUndeclarableError", () => {
  for (const { layer, message } of [
    {
      layer: "base",
      message:
        "The scope records the marketplace mp with no source that the base config (claude-plugins.json) can declare. Declare the marketplace in the base config, then run the command again.",
    },
    {
      layer: "local",
      message:
        "The scope records the marketplace mp with no source that the local config (claude-plugins.local.json) can declare. Declare the marketplace in the local config, then run the command again.",
    },
  ] as const) {
    test(`names the marketplace and the ${layer} config and asks for a declaration in its message`, () => {
      // arrange
      const marketplace = "mp";

      // act
      const error = new MarketplaceSourceUndeclarableError(marketplace, layer);

      // assert
      assert.ok(error instanceof Error);
      assert.deepStrictEqual(
        {
          name: error.name,
          marketplace: error.marketplace,
          layer: error.layer,
          message: error.message,
        },
        {
          name: "MarketplaceSourceUndeclarableError",
          marketplace: "mp",
          layer,
          message,
        },
      );
    });
  }
});

describe("PluginInLocalLayerOnlyError", () => {
  test("names the plugin and the local config and suggests --local in its message", () => {
    // arrange
    const plugin = "demo";
    const marketplace = "mp";

    // act
    const error = new PluginInLocalLayerOnlyError(plugin, marketplace);

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        plugin: error.plugin,
        marketplace: error.marketplace,
        message: error.message,
      },
      {
        name: "PluginInLocalLayerOnlyError",
        plugin: "demo",
        marketplace: "mp",
        message:
          "The plugin demo@mp is declared only in the local config (claude-plugins.local.json). Run the command again with --local.",
      },
    );
  });
});

describe("PluginInBaseLayerOnlyError", () => {
  test("names the plugin and the base config and suggests dropping --local in its message", () => {
    // arrange
    const plugin = "demo";
    const marketplace = "mp";

    // act
    const error = new PluginInBaseLayerOnlyError(plugin, marketplace);

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        plugin: error.plugin,
        marketplace: error.marketplace,
        message: error.message,
      },
      {
        name: "PluginInBaseLayerOnlyError",
        plugin: "demo",
        marketplace: "mp",
        message:
          "The plugin demo@mp is declared only in the base config (claude-plugins.json). Run the command again without --local.",
      },
    );
  });
});

describe("InstallMarketplaceAddError", () => {
  test("carries the add's reason and the message it was given, with no cause", () => {
    // arrange
    const reason = "stale clone";

    // act
    const error = new InstallMarketplaceAddError(reason, "stale source clone at mp");

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, reason: error.reason, message: error.message, cause: error.cause },
      {
        name: "InstallMarketplaceAddError",
        reason: "stale clone",
        message: "stale source clone at mp",
        cause: undefined,
      },
    );
  });

  test("D-SG-31 carries the add failure's onward chain as its cause", () => {
    // arrange
    const onward = new Error("git printed: fatal: repository not found");

    // act
    const error = new InstallMarketplaceAddError(
      "source missing",
      "git clone --depth failed: repository-not-found, exit code 128",
      { cause: onward },
    );

    // assert
    assert.deepStrictEqual(
      { reason: error.reason, message: error.message, cause: error.cause },
      {
        reason: "source missing",
        message: "git clone --depth failed: repository-not-found, exit code 128",
        cause: onward,
      },
    );
  });
});

describe("MarketplaceUpdateError", () => {
  test("exposes the complete update failure with its cause and retry hint", () => {
    // arrange
    const cause = new Error("network");

    // act
    const error = new MarketplaceUpdateError("update failed", {
      cause,
      retryHint: "retry later",
    });

    // assert
    assert.ok(error instanceof MarketplaceUpdateError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        retryHint: error.retryHint,
        cause: error.cause,
      },
      {
        name: "MarketplaceUpdateError",
        message: "update failed",
        retryHint: "retry later",
        cause,
      },
    );
  });

  test("defaults to no retry hint and no cause", () => {
    // arrange
    const message = "update failed";

    // act
    const error = new MarketplaceUpdateError(message);

    // assert
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        retryHint: error.retryHint,
        cause: error.cause,
      },
      {
        name: "MarketplaceUpdateError",
        message: "update failed",
        retryHint: "",
        cause: undefined,
      },
    );
  });
});

describe("MarketplaceBaselineUnreadableError", () => {
  test("names the marketplace whose saved manifest is unreadable and keeps the parse cause", () => {
    // arrange
    const cause = new SyntaxError("Unexpected end of JSON input");

    // act
    const error = new MarketplaceBaselineUnreadableError("tools", { cause });

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, mpName: error.mpName, cause: error.cause },
      {
        name: "MarketplaceBaselineUnreadableError",
        message: 'The saved manifest of marketplace "tools" in state.json is unreadable.',
        mpName: "tools",
        cause,
      },
    );
  });
});

describe("StoredCredentialRejectedError", () => {
  test("GAUTH-04, D-SG-31: is the refused git failure with its typed line, its facts, the host, and no cause", () => {
    // arrange
    const remote = { url: "https://git.example.com:8443/acme/tools.git", gitHub: false };
    const refused = new GitCommandError(
      { kind: "https-auth", detail: "rejected" },
      { operation: "ls-remote", exitCode: 128, stderr: "fatal: Authentication failed", remote },
    );

    // act
    const error = new StoredCredentialRejectedError("git.example.com:8443", refused);

    // assert
    assert.ok(error instanceof StoredCredentialRejectedError);
    assert.ok(error instanceof GitCommandError);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        host: error.host,
        failure: error.failure,
        kind: error.kind,
        operation: error.operation,
        exitCode: error.exitCode,
        stderr: error.stderr,
        remote: error.remote,
        cause: error.cause,
      },
      {
        name: "StoredCredentialRejectedError",
        message: "git ls-remote failed: https-auth, exit code 128",
        host: "git.example.com:8443",
        failure: { kind: "https-auth", detail: "rejected" },
        kind: "https-auth",
        operation: "ls-remote",
        exitCode: 128,
        stderr: "fatal: Authentication failed",
        remote,
        cause: undefined,
      },
    );
  });

  test("GAUTH-04: keeps a refused failure that has no exit code and no remote without either", () => {
    // arrange
    const refused = new GitCommandError(
      { kind: "https-auth", detail: "rejected" },
      { operation: "fetch" },
    );

    // act
    const error = new StoredCredentialRejectedError("git.example.com", refused);

    // assert
    assert.deepStrictEqual(
      { message: error.message, exitCode: error.exitCode, remote: error.remote },
      { message: "git fetch failed: https-auth", exitCode: null, remote: undefined },
    );
  });
});

describe("HostedManifestHttpError", () => {
  test("D-PL5-10: carries the status the classifier reads and no other field", () => {
    // arrange
    const url = "https://catalog.example/acme/marketplace.json";

    // act
    const error = new HostedManifestHttpError(url, 404);

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        data: error.data,
        cause: error.cause,
        ownFields: Object.keys(error),
      },
      {
        name: "HostedManifestHttpError",
        message:
          "HTTP 404 error while downloading marketplace from https://catalog.example/acme/marketplace.json. The marketplace file may not exist at this URL.",
        data: { statusCode: 404 },
        cause: undefined,
        ownFields: ["data", "name"],
      },
    );
  });
});

describe("HostedManifestFetchError", () => {
  test("carries the failure kind and the underlying cause", () => {
    // arrange
    const cause = new TypeError("fetch failed");

    // act
    const error = new HostedManifestFetchError(
      "network",
      "Could not connect to https://catalog.example/acme/marketplace.json",
      { cause },
    );

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, failure: error.failure, cause: error.cause },
      {
        name: "HostedManifestFetchError",
        message: "Could not connect to https://catalog.example/acme/marketplace.json",
        failure: "network",
        cause,
      },
    );
  });

  test("leaves the cause unset for a refused answer", () => {
    // act
    const error = new HostedManifestFetchError("unreadable", "too large");

    // assert
    assert.deepStrictEqual(
      { name: error.name, message: error.message, failure: error.failure, cause: error.cause },
      {
        name: "HostedManifestFetchError",
        message: "too large",
        failure: "unreadable",
        cause: undefined,
      },
    );
  });
});

describe("FetchedUrlCause", () => {
  test("names the URL actually fetched", () => {
    // arrange
    const url = "https://mirror.example/git/owner/repo.git";

    // act
    const cause = new FetchedUrlCause(url);

    // assert
    assert.ok(cause instanceof Error);
    assert.deepStrictEqual(
      { name: cause.name, message: cause.message, url: cause.url, cause: cause.cause },
      {
        name: "FetchedUrlCause",
        message: "fetched https://mirror.example/git/owner/repo.git",
        url,
        cause: undefined,
      },
    );
  });
});

describe("hasFetchedUrlCause", () => {
  for (const { title, err, expected } of [
    {
      title: "a fetched-URL cause under a wrapper",
      err: new Error("outer", {
        cause: new Error("HTTP Error: 404", {
          cause: new FetchedUrlCause("https://mirror.example/o/r.git"),
        }),
      }),
      expected: true,
    },
    {
      title: "a chain whose cause only reads like a fetched URL",
      err: new Error("HTTP Error: 404", {
        cause: new Error("fetched https://mirror.example/o/r.git"),
      }),
      expected: false,
    },
    { title: "a thrown string", err: "fetched https://mirror.example/o/r.git", expected: false },
  ]) {
    test(`answers ${expected} for ${title}`, () => {
      // act
      const found = hasFetchedUrlCause(err);

      // assert
      assert.strictEqual(found, expected);
    });
  }
});

describe("hasGitFailure", () => {
  const gitError = (): GitCommandError =>
    new GitCommandError(
      { kind: "repository-not-found", httpStatus: 404 },
      { operation: "clone", exitCode: 128, stderr: "fatal: repository 'x' not found" },
    );
  for (const { title, error, expected } of [
    { title: "a git command failure", error: gitError(), expected: true },
    {
      title: "a stored credential the host refused",
      error: new StoredCredentialRejectedError("github.com", gitError()),
      expected: true,
    },
    {
      title: "a both-transports failure, through its last attempt",
      error: new GitHubTransportsFailedError("plugin", [
        { transport: "ssh", url: "git@github.com:acme/ghp.git", error: gitError() },
        { transport: "https", url: "https://github.com/acme/ghp.git", error: gitError() },
      ]),
      expected: true,
    },
    {
      title: "a cleanup leak over a git failure",
      error: appendLeakToError(gitError(), "tmp leaked"),
      expected: true,
    },
    {
      title: "a plain error with a git failure two links down",
      error: new Error("install failed", {
        cause: new Error("clone failed", { cause: gitError() }),
      }),
      expected: true,
    },
    { title: "a plain error", error: new Error("git clone failed"), expected: false },
    { title: "a thrown string", error: "git clone failed", expected: false },
    { title: "no error", error: undefined, expected: false },
  ]) {
    test(`D-SG-31 answers ${expected} for ${title}`, () => {
      // act
      const found = hasGitFailure(error);

      // assert
      assert.strictEqual(found, expected);
    });
  }
});

describe("InvalidGitHubBaseUrlError", () => {
  for (const { problem, message } of [
    {
      problem: "not-a-url",
      message: "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL is not a valid URL.",
    },
    {
      problem: "scheme",
      message: "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL must use the https scheme.",
    },
    {
      problem: "userinfo",
      message: "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL must not contain a user name or password.",
    },
    {
      problem: "query",
      message: "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL must not contain a query.",
    },
    {
      problem: "fragment",
      message: "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL must not contain a fragment.",
    },
    {
      problem: "equals-sign",
      message: "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL must not contain an equals sign.",
    },
  ] as const) {
    test(`names the variable and the ${problem} rule`, () => {
      // arrange
      const variable = "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL";

      // act
      const error = new InvalidGitHubBaseUrlError(variable, problem);

      // assert
      assert.ok(error instanceof Error);
      assert.deepStrictEqual(
        {
          name: error.name,
          variable: error.variable,
          problem: error.problem,
          message: error.message,
        },
        { name: "InvalidGitHubBaseUrlError", variable, problem, message },
      );
    });
  }
});

describe("InvalidMarketplaceManifestError", () => {
  test("exposes the complete typed manifest failure", () => {
    // arrange
    const cause = new SyntaxError("bad json");

    // act
    const error = new InvalidMarketplaceManifestError("invalid manifest", { cause });

    // assert
    assert.ok(error instanceof InvalidMarketplaceManifestError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, cause: error.cause },
      { name: "InvalidMarketplaceManifestError", message: "invalid manifest", cause },
    );
  });
});

describe("ReservedMarketplaceNameError", () => {
  test("carries Claude Code's refusal sentence as an invalid manifest", () => {
    // arrange
    const refusal =
      "The name 'claude-plugins-official' is reserved for official Anthropic marketplaces.";

    // act
    const error = new ReservedMarketplaceNameError(refusal);

    // assert
    assert.ok(error instanceof InvalidMarketplaceManifestError);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, cause: error.cause },
      { name: "ReservedMarketplaceNameError", message: refusal, cause: undefined },
    );
  });
});

describe("UnsupportedSourceError", () => {
  test("exposes the complete unsupported-source failure", () => {
    // arrange
    const message = "Unsupported marketplace source kind: npm";

    // act
    const error = new UnsupportedSourceError(message);

    // assert
    assert.ok(error instanceof UnsupportedSourceError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, cause: error.cause },
      {
        name: "UnsupportedSourceError",
        message: "Unsupported marketplace source kind: npm",
        cause: undefined,
      },
    );
  });
});

describe("CrossPluginConflictError", () => {
  test("exposes every conflict in caller order", () => {
    // arrange
    const conflicts = [
      'skill "alpha" already owned by plugin "first"',
      'agent "beta" already owned by plugin "second"',
    ];

    // act
    const error = new CrossPluginConflictError(conflicts);

    // assert
    assert.ok(error instanceof CrossPluginConflictError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        conflicts: error.conflicts,
        cause: error.cause,
      },
      {
        name: "CrossPluginConflictError",
        message:
          'Cross-plugin name conflict:\n  - skill "alpha" already owned by plugin "first"\n  - agent "beta" already owned by plugin "second"',
        conflicts: [
          'skill "alpha" already owned by plugin "first"',
          'agent "beta" already owned by plugin "second"',
        ],
        cause: undefined,
      },
    );
    assert.strictEqual(error.conflicts, conflicts);
  });

  test("preserves an empty conflict collection exactly", () => {
    // arrange
    const conflicts: string[] = [];

    // act
    const error = new CrossPluginConflictError(conflicts);

    // assert
    assert.deepStrictEqual(
      { message: error.message, conflicts: error.conflicts },
      { message: "Cross-plugin name conflict:\n", conflicts: [] },
    );
    assert.strictEqual(error.conflicts, conflicts);
  });

  test("preserves repeated conflict text and first-seen order", () => {
    // arrange
    const conflicts = ["same conflict", "same conflict", "later conflict"];

    // act
    const error = new CrossPluginConflictError(conflicts);

    // assert
    assert.deepStrictEqual(
      { message: error.message, conflicts: error.conflicts },
      {
        message:
          "Cross-plugin name conflict:\n  - same conflict\n  - same conflict\n  - later conflict",
        conflicts: ["same conflict", "same conflict", "later conflict"],
      },
    );
  });
});

describe("ConcurrentInstallError", () => {
  test("exposes the complete concurrent-install failure", () => {
    // arrange
    const plugin = "acme";

    // act
    const error = new ConcurrentInstallError(plugin, "official");

    // assert
    assert.ok(error instanceof ConcurrentInstallError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        plugin: error.plugin,
        marketplace: error.marketplace,
        cause: error.cause,
      },
      {
        name: "ConcurrentInstallError",
        message: 'Plugin "acme" was installed concurrently in marketplace "official".',
        plugin: "acme",
        marketplace: "official",
        cause: undefined,
      },
    );
  });
});

describe("StateGenerationError", () => {
  for (const { name, found, remedy } of [
    {
      name: "an earlier release's generation names the reset",
      found: "3",
      remedy: "Run /claude:plugin reset --keep-data to rebuild it.",
    },
    {
      name: "a newer generation moves state.json aside before the reset",
      found: "5",
      remedy:
        "A newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --keep-data to rebuild it.",
    },
  ]) {
    test(`exposes the state file and the generation it found: ${name}`, () => {
      // act
      const error = new StateGenerationError("/scope/pi-claude-marketplace/state.json", found);

      // assert
      assert.ok(error instanceof StateGenerationError);
      assert.ok(error instanceof Error);
      assert.deepStrictEqual(
        {
          name: error.name,
          message: error.message,
          stateJsonPath: error.stateJsonPath,
          found: error.found,
        },
        {
          name: "StateGenerationError",
          message: `state.json at /scope/pi-claude-marketplace/state.json has an unsupported schema version. ${remedy}`,
          stateJsonPath: "/scope/pi-claude-marketplace/state.json",
          found,
        },
      );
    });
  }
});

describe("StateLockHeldError", () => {
  test("exposes the complete state-lock failure and cause", () => {
    // arrange
    const cause = new Error("open failed");

    // act
    const error = new StateLockHeldError("project", "/scope/.state-lock", { cause });

    // assert
    assert.ok(error instanceof StateLockHeldError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        scope: error.scope,
        lockPath: error.lockPath,
        cause: error.cause,
      },
      {
        name: "StateLockHeldError",
        message:
          "Another pi-claude-marketplace operation is in progress for project scope (/scope/.state-lock). Retry after it completes.",
        scope: "project",
        lockPath: "/scope/.state-lock",
        cause,
      },
    );
  });
});

describe("StateLockCompromisedError", () => {
  test("exposes the complete lost-lock failure and cause", () => {
    // arrange
    const cause = Object.assign(new Error("Unable to update lock within the stale threshold"), {
      code: "ECOMPROMISED",
    });

    // act
    const error = new StateLockCompromisedError("user", "/scope/.state-lock", { cause });

    // assert
    assert.ok(error instanceof StateLockCompromisedError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        scope: error.scope,
        lockPath: error.lockPath,
        cause: error.cause,
      },
      {
        name: "StateLockCompromisedError",
        message:
          "The user scope state lock (/scope/.state-lock) was lost before the operation finished. Run the command again.",
        scope: "user",
        lockPath: "/scope/.state-lock",
        cause,
      },
    );
  });
});

describe("DependencyCascadeError", () => {
  test("exposes the complete dependency-cascade failure and cause", () => {
    // arrange
    const cause = new Error("EACCES");

    // act
    const error = new DependencyCascadeError("staging failed", "formatter@tools", { cause });

    // assert
    assert.ok(error instanceof DependencyCascadeError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        key: error.key,
        cause: error.cause,
      },
      {
        name: "DependencyCascadeError",
        message: "staging failed",
        key: "formatter@tools",
        cause,
      },
    );
  });

  test("carries no cause when none is given", () => {
    // arrange
    const key = "formatter@tools";

    // act
    const error = new DependencyCascadeError("dependency cycle", key);

    // assert
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        key: error.key,
        cause: error.cause,
      },
      {
        name: "DependencyCascadeError",
        message: "dependency cycle",
        key: "formatter@tools",
        cause: undefined,
      },
    );
  });
});

describe("PluginUpdateConcurrencyError", () => {
  for (const { error, expectedMessage } of [
    {
      error: new PluginUpdateConcurrencyError("marketplace-removed", "acme", "official"),
      expectedMessage: 'Marketplace "official" disappeared from state during update of "acme".',
    },
    {
      error: new PluginUpdateConcurrencyError("marketplace-removed", "acme", "official", {
        lifecycle: "finalize",
      }),
      expectedMessage: 'Marketplace "official" disappeared from state during finalize of "acme".',
    },
    {
      error: new PluginUpdateConcurrencyError("plugin-uninstalled", "acme", "official"),
      expectedMessage: 'Plugin "acme" was concurrently uninstalled.',
    },
    {
      error: new PluginUpdateConcurrencyError("plugin-uninstalled", "acme", "official", {
        lifecycle: "finalize",
      }),
      expectedMessage: 'Plugin "acme" was concurrently uninstalled during finalize.',
    },
    {
      error: new PluginUpdateConcurrencyError("plugin-updated", "acme", "official", {
        expectedVersion: "1.0.0",
        actualVersion: "1.0.1",
      }),
      expectedMessage:
        'Plugin "acme" was concurrently updated; expected version "1.0.0", found "1.0.1".',
    },
    {
      error: new PluginUpdateConcurrencyError("plugin-updated", "acme", "official"),
      expectedMessage:
        'Plugin "acme" was concurrently updated; expected version "unknown", found "unknown".',
    },
  ] as const) {
    test(`exposes stable ${error.kind} facts`, () => {
      assert.deepStrictEqual(
        {
          name: error.name,
          message: error.message,
          kind: error.kind,
          plugin: error.plugin,
          marketplace: error.marketplace,
          lifecycle: error.lifecycle,
        },
        {
          name: "PluginUpdateConcurrencyError",
          message: expectedMessage,
          kind: error.kind,
          plugin: "acme",
          marketplace: "official",
          lifecycle: error.lifecycle,
        },
      );
    });
  }
});

describe("CleanupContextError", () => {
  test("keeps the primary error as cause and freezes exact cleanup records", () => {
    // arrange
    const primary = new Error("state save failed");
    const cleanupCause = new Error("permission denied");
    const failures = [
      {
        phase: "abort",
        artifact: "commands",
        path: "/scope/commands-staging/uuid",
        cause: cleanupCause,
      },
    ] satisfies CleanupFailure[];

    // act
    const error = new CleanupContextError(primary, failures);

    // assert
    assert.strictEqual(error.cause, primary);
    assert.strictEqual(error.primary, primary);
    assert.deepStrictEqual(error.cleanupFailures, failures);
    assert.strictEqual(Object.isFrozen(error.cleanupFailures), true);
    assert.strictEqual(Object.isFrozen(error.cleanupFailures[0]), true);
    assert.match(causeChainTrailer(error), /abort commands uuid/);
    assert.ok(!causeChainTrailer(error).includes("/scope/commands-staging"));
  });

  test("returns the primary error unchanged when cleanup succeeds", () => {
    // arrange
    const primary = new Error("state save failed");

    // act & assert
    assert.strictEqual(errorWithCleanupFailures(primary, []), primary);
    assert.deepStrictEqual(cleanupFailuresFromError(primary), []);
  });

  test("merges cleanup records while preserving the original primary cause", () => {
    // arrange
    const primary = new Error("state save failed");
    const first = errorWithCleanupFailures(primary, [
      {
        phase: "prepare",
        artifact: "skills",
        path: "/scope/skills-staging/one",
        cause: new Error("first cleanup failed"),
      },
    ]);

    // act
    const second = errorWithCleanupFailures(first, [
      {
        phase: "rollback",
        artifact: "agents",
        path: "/scope/agents-staging/two",
        cause: new Error("second cleanup failed"),
      },
    ]);

    // assert
    assert.ok(second instanceof CleanupContextError);
    assert.strictEqual(second.primary, primary);
    assert.strictEqual(second.cause, primary);
    assert.deepStrictEqual(
      second.cleanupFailures.map(({ phase, artifact, path }) => ({ phase, artifact, path })),
      [
        { phase: "prepare", artifact: "skills", path: "/scope/skills-staging/one" },
        { phase: "rollback", artifact: "agents", path: "/scope/agents-staging/two" },
      ],
    );
    assert.deepStrictEqual(cleanupFailuresFromError(new Error("outer", { cause: second })), [
      ...second.cleanupFailures,
    ]);
  });

  test("normalizes a non-Error primary without adding successful cleanup diagnostics", () => {
    // arrange
    const cleanupCause = new Error("cleanup failed");

    // act
    const error = errorWithCleanupFailures("operation failed", [
      {
        phase: "commit",
        artifact: "mcp",
        path: "/scope/mcp.json",
        cause: cleanupCause,
      },
    ]);

    // assert
    assert.ok(error instanceof CleanupContextError);
    assert.strictEqual(error.primary.message, "operation failed");
    assert.strictEqual(error.cleanupFailures[0]?.cause, cleanupCause);
  });
});

describe("PluginUpdatePhase3Error", () => {
  test("exposes the complete aggregate failure and cause", () => {
    // arrange
    const outerCause = new Error("commit failed");
    const failures = [{ phase: "skills", msg: "skills rollback failed" }] satisfies Phase3Failure[];

    // act
    const error = new PluginUpdatePhase3Error("phase 3 failed", failures, {
      cause: outerCause,
    });

    // assert
    assert.ok(error instanceof PluginUpdatePhase3Error);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        failures: error.failures,
        cause: error.cause,
      },
      {
        name: "PluginUpdatePhase3Error",
        message: "phase 3 failed",
        failures: [{ phase: "skills", msg: "skills rollback failed" }],
        cause: outerCause,
      },
    );
    assert.strictEqual(error.failures, failures);
  });

  test("preserves an empty failure collection exactly", () => {
    // arrange
    const failures: Phase3Failure[] = [];

    // act
    const error = new PluginUpdatePhase3Error("phase 3 failed", failures);

    // assert
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        failures: error.failures,
        cause: error.cause,
      },
      {
        name: "PluginUpdatePhase3Error",
        message: "phase 3 failed",
        failures: [],
        cause: undefined,
      },
    );
    assert.strictEqual(error.failures, failures);
  });

  test("preserves every bridge phase and repeated failure text in caller order", () => {
    // arrange
    const failures = [
      { phase: "skills", msg: "same" },
      { phase: "commands", msg: "same" },
      { phase: "agents", msg: "agents" },
      { phase: "hooks", msg: "hooks" },
      { phase: "mcp", msg: "mcp" },
    ] satisfies Phase3Failure[];

    // act
    const error = new PluginUpdatePhase3Error("all bridges failed", failures);

    // assert
    assert.deepStrictEqual(error.failures, [
      { phase: "skills", msg: "same" },
      { phase: "commands", msg: "same" },
      { phase: "agents", msg: "agents" },
      { phase: "hooks", msg: "hooks" },
      { phase: "mcp", msg: "mcp" },
    ]);
    assert.strictEqual(error.failures, failures);
  });
});

describe("ManualRecoveryError", () => {
  test("exposes the complete manual-recovery value and cause", () => {
    // arrange
    const cause = new Error("replace failed");
    const leaks = ["agents: /scope/agent.md", "skills: /scope/skill"];

    // act
    const error = new ManualRecoveryError("staging failed", leaks, { cause });

    // assert
    assert.ok(error instanceof ManualRecoveryError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        leaks: error.leaks,
        cause: error.cause,
      },
      {
        name: "ManualRecoveryError",
        message: "staging failed",
        leaks: ["agents: /scope/agent.md", "skills: /scope/skill"],
        cause,
      },
    );
    assert.strictEqual(error.leaks, leaks);
  });

  test("preserves an empty leak collection exactly", () => {
    // arrange
    const leaks: string[] = [];

    // act
    const error = new ManualRecoveryError("recover", leaks);

    // assert
    assert.deepStrictEqual(
      { name: error.name, message: error.message, leaks: error.leaks, cause: error.cause },
      { name: "ManualRecoveryError", message: "recover", leaks: [], cause: undefined },
    );
    assert.strictEqual(error.leaks, leaks);
  });
});

describe("errorWithManualRecovery", () => {
  test("returns the same Error when no leaks exist", () => {
    // arrange
    const error = new Error("base");

    // act
    const wrapped = errorWithManualRecovery(error, []);

    // assert
    assert.strictEqual(wrapped, error);
  });

  test("normalizes a non-Error when no leaks exist", () => {
    // arrange
    const thrownValue = "base";

    // act
    const wrapped = errorWithManualRecovery(thrownValue, []);

    // assert
    assert.deepStrictEqual(
      { name: wrapped.name, message: wrapped.message, cause: wrapped.cause },
      { name: "Error", message: "base", cause: undefined },
    );
  });

  test("wraps a plain Error with the complete manual-recovery value", () => {
    // arrange
    const error = new Error("base");
    const leaks = ["agents: leaked"];

    // act
    const wrapped = errorWithManualRecovery(error, leaks);

    // assert
    assert.ok(wrapped instanceof ManualRecoveryError);
    assert.deepStrictEqual(
      {
        name: wrapped.name,
        message: wrapped.message,
        leaks: wrapped.leaks,
        cause: wrapped.cause,
      },
      {
        name: "ManualRecoveryError",
        message: "base",
        leaks: ["agents: leaked"],
        cause: error,
      },
    );
  });

  test("normalizes a non-Error before attaching leaks", () => {
    // arrange
    const thrownValue = 42;

    // act
    const wrapped = errorWithManualRecovery(thrownValue, ["agents: leaked"]);

    // assert
    assert.ok(wrapped instanceof ManualRecoveryError);
    assert.deepStrictEqual(
      {
        name: wrapped.name,
        message: wrapped.message,
        leaks: wrapped.leaks,
        causeName: (wrapped.cause as Error).name,
        causeMessage: (wrapped.cause as Error).message,
      },
      {
        name: "ManualRecoveryError",
        message: "42",
        leaks: ["agents: leaked"],
        causeName: "Error",
        causeMessage: "42",
      },
    );
  });

  test("merges a manual-recovery error with first-seen de-duplication", () => {
    // arrange
    const inner = new ManualRecoveryError("base", ["agents: old", "skills: shared"]);

    // act
    const wrapped = errorWithManualRecovery(inner, ["skills: shared", "mcp: new"]);

    // assert
    assert.ok(wrapped instanceof ManualRecoveryError);
    assert.deepStrictEqual(
      {
        name: wrapped.name,
        message: wrapped.message,
        leaks: wrapped.leaks,
        cause: wrapped.cause,
      },
      {
        name: "ManualRecoveryError",
        message: "base",
        leaks: ["agents: old", "skills: shared", "mcp: new"],
        cause: inner,
      },
    );
    assert.strictEqual(Object.isFrozen(wrapped.leaks), true);
  });

  test("freezes a defensive merged copy before caller arrays change", () => {
    // arrange
    const existingLeaks = ["agents: first", "skills: shared", "agents: first"];
    const addedLeaks = ["skills: shared", "mcp: last", "mcp: last"];
    const inner = new ManualRecoveryError("base", existingLeaks);

    // act
    const wrapped = errorWithManualRecovery(inner, addedLeaks);
    existingLeaks.push("hooks: late-existing");
    addedLeaks.push("hooks: late-added");

    // assert
    assert.ok(wrapped instanceof ManualRecoveryError);
    assert.deepStrictEqual(wrapped.leaks, ["agents: first", "skills: shared", "mcp: last"]);
    assert.strictEqual(Object.isFrozen(wrapped.leaks), true);
    assert.notStrictEqual(wrapped.leaks, existingLeaks);
    assert.notStrictEqual(wrapped.leaks, addedLeaks);
  });
});

describe("findManualRecoveryError", () => {
  test("returns the first manual-recovery error in a cause chain", () => {
    // arrange
    const manualRecovery = new ManualRecoveryError("recover", ["agents: leaked"]);
    const error = new Error("outer", { cause: manualRecovery });

    // act
    const found = findManualRecoveryError(error);

    // assert
    assert.strictEqual(found, manualRecovery);
  });

  test("returns undefined when the chain has no manual-recovery error", () => {
    // arrange
    const error = new Error("outer", { cause: new Error("inner") });

    // act
    const found = findManualRecoveryError(error);

    // assert
    assert.strictEqual(found, undefined);
  });

  test("finds a manual-recovery error at the exact fifth link", () => {
    // arrange
    const manualRecovery = new ManualRecoveryError("recover", ["agents: leaked"]);
    const error = new Error("link-1", {
      cause: new Error("link-2", {
        cause: new Error("link-3", { cause: new Error("link-4", { cause: manualRecovery }) }),
      }),
    });

    // act
    const found = findManualRecoveryError(error);

    // assert
    assert.strictEqual(found, manualRecovery);
  });

  test("does not inspect a manual-recovery error beyond the fifth link", () => {
    // arrange
    const manualRecovery = new ManualRecoveryError("recover", ["agents: leaked"]);
    const error = new Error("link-1", {
      cause: new Error("link-2", {
        cause: new Error("link-3", {
          cause: new Error("link-4", { cause: new Error("link-5", { cause: manualRecovery }) }),
        }),
      }),
    });

    // act
    const found = findManualRecoveryError(error);

    // assert
    assert.strictEqual(found, undefined);
  });

  test("terminates a self-referencing chain without a match", () => {
    // arrange
    const error = new Error("loop");
    error.cause = error;

    // act
    const found = findManualRecoveryError(error);

    // assert
    assert.strictEqual(found, undefined);
  });
});

describe("rethrowInvalidGitHubBaseUrl", () => {
  test("returns for an unrelated error", () => {
    // arrange
    const error = new Error("outer", { cause: new Error("inner") });

    // act & assert
    assert.doesNotThrow(() => {
      rethrowInvalidGitHubBaseUrl(error);
    });
  });

  test("returns for a thrown string", () => {
    // arrange
    const thrown = "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL must use the https scheme.";

    // act & assert
    assert.doesNotThrow(() => {
      rethrowInvalidGitHubBaseUrl(thrown);
    });
  });

  test("rethrows the invalid base error itself", () => {
    // arrange
    const invalid = new InvalidGitHubBaseUrlError(
      "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL",
      "scheme",
    );

    // act & assert
    assert.throws(
      () => {
        rethrowInvalidGitHubBaseUrl(invalid);
      },
      (error: unknown) => {
        assert.strictEqual(error, invalid);
        return true;
      },
    );
  });

  test("rethrows the invalid base error from under a marketplace update wrapper", () => {
    // arrange
    const invalid = new InvalidGitHubBaseUrlError(
      "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL",
      "scheme",
    );
    const wrapped = new MarketplaceUpdateError('Failed to update marketplace "mp".', {
      cause: invalid,
    });

    // act & assert
    assert.throws(
      () => {
        rethrowInvalidGitHubBaseUrl(wrapped);
      },
      (error: unknown) => {
        assert.strictEqual(error, invalid);
        return true;
      },
    );
  });
});

describe("manualRecoveryLeaks", () => {
  test("returns the first non-empty manual-recovery payload", () => {
    // arrange
    const innerLeaks = ["agents: leaked"];
    const inner = new ManualRecoveryError("inner", innerLeaks);
    const outer = new ManualRecoveryError("outer", [], { cause: inner });

    // act
    const leaks = manualRecoveryLeaks(outer);

    // assert
    assert.strictEqual(leaks, innerLeaks);
    assert.deepStrictEqual(leaks, ["agents: leaked"]);
  });

  test("returns an empty collection when no payload exists", () => {
    // arrange
    const error = new Error("opaque");

    // act
    const leaks = manualRecoveryLeaks(error);

    // assert
    assert.deepStrictEqual(leaks, []);
  });

  test("returns a payload at the exact fifth link", () => {
    // arrange
    const expectedLeaks = ["agents: leaked"];
    const manualRecovery = new ManualRecoveryError("recover", expectedLeaks);
    const error = new Error("link-1", {
      cause: new Error("link-2", {
        cause: new Error("link-3", { cause: new Error("link-4", { cause: manualRecovery }) }),
      }),
    });

    // act
    const leaks = manualRecoveryLeaks(error);

    // assert
    assert.strictEqual(leaks, expectedLeaks);
    assert.deepStrictEqual(leaks, ["agents: leaked"]);
  });

  test("does not inspect a payload beyond the fifth link", () => {
    // arrange
    const manualRecovery = new ManualRecoveryError("recover", ["agents: leaked"]);
    const error = new Error("link-1", {
      cause: new Error("link-2", {
        cause: new Error("link-3", {
          cause: new Error("link-4", { cause: new Error("link-5", { cause: manualRecovery }) }),
        }),
      }),
    });

    // act
    const leaks = manualRecoveryLeaks(error);

    // assert
    assert.deepStrictEqual(leaks, []);
  });
});

describe("PluginShapeError", () => {
  for (const kind of ["not-installable", "no-longer-installable"] as const) {
    test("shows hidden characters in the message and preserves the reasons for " + kind, () => {
      // arrange
      const reasons = ["a\nb\x1b"];

      // act
      const error = new PluginShapeError({
        kind,
        plugin: "demo",
        reasons,
        partialable: false,
        unsupportedKinds: [],
      });

      // assert
      assert.ok(error.message.endsWith("a\\u{A}b\\u{1B}"));
      assert.ok(error.shape.kind === kind);
      assert.deepStrictEqual(error.shape.reasons, ["a\nb\x1b"]);
    });
  }

  test("names the listed replacement of a missing plugin", () => {
    // arrange
    const shape: PluginShapeErrorShape = {
      kind: "not-in-manifest",
      marketplace: "official",
      plugin: "old",
      renamedTo: "new",
    };

    // act
    const error = new PluginShapeError(shape);

    // assert
    assert.equal(
      error.message,
      'Plugin "old" not found in marketplace "official". It is now "new@official".',
    );
  });

  test("exposes the complete not-in-manifest arm", () => {
    // arrange
    const shape = {
      kind: "not-in-manifest",
      plugin: "acme",
      marketplace: "official",
    } satisfies PluginShapeErrorShape;

    // act
    const error = new PluginShapeError(shape);

    // assert
    assert.ok(error instanceof PluginShapeError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        shape: error.shape,
        kind: error.kind,
        plugin: error.plugin,
        cause: error.cause,
      },
      {
        name: "PluginShapeError",
        message: 'Plugin "acme" not found in marketplace "official".',
        shape: { kind: "not-in-manifest", plugin: "acme", marketplace: "official" },
        kind: "not-in-manifest",
        plugin: "acme",
        cause: undefined,
      },
    );
    assert.strictEqual(error.shape, shape);
  });

  test("exposes the complete already-installed arm", () => {
    // arrange
    const shape = {
      kind: "already-installed",
      plugin: "acme",
      marketplace: "official",
    } satisfies PluginShapeErrorShape;
    const cause = new Error("state changed");

    // act
    const error = new PluginShapeError(shape, { cause });

    // assert
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        shape: error.shape,
        kind: error.kind,
        plugin: error.plugin,
        cause: error.cause,
      },
      {
        name: "PluginShapeError",
        message: 'Plugin "acme" is already installed in marketplace "official".',
        shape: { kind: "already-installed", plugin: "acme", marketplace: "official" },
        kind: "already-installed",
        plugin: "acme",
        cause,
      },
    );
  });

  test("exposes the complete not-installable arm", () => {
    // arrange
    const shape = {
      kind: "not-installable",
      plugin: "acme",
      reasons: ["contains hooks", "unsupported source"],
      partialable: true,
      unsupportedKinds: ["hooks"],
    } satisfies PluginShapeErrorShape;

    // act
    const error = new PluginShapeError(shape);

    // assert
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        shape: error.shape,
        kind: error.kind,
        plugin: error.plugin,
        cause: error.cause,
      },
      {
        name: "PluginShapeError",
        message: 'Plugin "acme" is not installable: contains hooks; unsupported source',
        shape: {
          kind: "not-installable",
          plugin: "acme",
          reasons: ["contains hooks", "unsupported source"],
          partialable: true,
          unsupportedKinds: ["hooks"],
        },
        kind: "not-installable",
        plugin: "acme",
        cause: undefined,
      },
    );
  });

  test("exposes the complete no-longer-installable arm", () => {
    // arrange
    const shape = {
      kind: "no-longer-installable",
      plugin: "acme",
      reasons: ["unsupported source"],
      partialable: false,
    } satisfies PluginShapeErrorShape;

    // act
    const error = new PluginShapeError(shape);

    // assert
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        shape: error.shape,
        kind: error.kind,
        plugin: error.plugin,
        cause: error.cause,
      },
      {
        name: "PluginShapeError",
        message: 'Plugin "acme" is no longer installable: unsupported source',
        shape: {
          kind: "no-longer-installable",
          plugin: "acme",
          reasons: ["unsupported source"],
          partialable: false,
        },
        kind: "no-longer-installable",
        plugin: "acme",
        cause: undefined,
      },
    );
  });

  test("preserves an empty reason collection in the exact install message", () => {
    // arrange
    const shape = {
      kind: "not-installable",
      plugin: "acme",
      reasons: [],
      partialable: false,
    } satisfies PluginShapeErrorShape;

    // act
    const error = new PluginShapeError(shape);

    // assert
    assert.deepStrictEqual(
      { message: error.message, shape: error.shape, kind: error.kind, plugin: error.plugin },
      {
        message: 'Plugin "acme" is not installable: ',
        shape: {
          kind: "not-installable",
          plugin: "acme",
          reasons: [],
          partialable: false,
        },
        kind: "not-installable",
        plugin: "acme",
      },
    );
  });

  test("preserves repeated reasons and first-seen order in the update message", () => {
    // arrange
    const shape = {
      kind: "no-longer-installable",
      plugin: "acme",
      reasons: ["same", "same", "later"],
      partialable: true,
      unsupportedKinds: [],
    } satisfies PluginShapeErrorShape;

    // act
    const error = new PluginShapeError(shape);

    // assert
    assert.deepStrictEqual(
      { message: error.message, shape: error.shape },
      {
        message: 'Plugin "acme" is no longer installable: same; same; later',
        shape: {
          kind: "no-longer-installable",
          plugin: "acme",
          reasons: ["same", "same", "later"],
          partialable: true,
          unsupportedKinds: [],
        },
      },
    );
  });
});

describe("AggregateResourcesDiscoverError", () => {
  test("exposes the complete ordered failure set with the first cause", () => {
    // arrange
    const firstCause = new Error("skills denied");
    const failures = [
      { scope: "user", kind: "skills", path: "/user/skills", cause: firstCause },
      { scope: "project", kind: "prompts", path: "/project/prompts", cause: "missing" },
    ] satisfies ResourcesDiscoverFailure[];

    // act
    const error = new AggregateResourcesDiscoverError(failures);

    // assert
    assert.ok(error instanceof AggregateResourcesDiscoverError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        failures: error.failures,
        cause: error.cause,
      },
      {
        name: "AggregateResourcesDiscoverError",
        message:
          "Failed to discover Pi resources: user/skills at /user/skills: skills denied; project/prompts at /project/prompts: missing",
        failures: [
          { scope: "user", kind: "skills", path: "/user/skills", cause: firstCause },
          { scope: "project", kind: "prompts", path: "/project/prompts", cause: "missing" },
        ],
        cause: firstCause,
      },
    );
    assert.strictEqual(Object.isFrozen(error.failures), true);
    assert.notStrictEqual(error.failures, failures);
  });

  test("exposes an empty frozen failure collection exactly", () => {
    // arrange
    const failures: ResourcesDiscoverFailure[] = [];

    // act
    const error = new AggregateResourcesDiscoverError(failures);

    // assert
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        failures: error.failures,
        cause: error.cause,
      },
      {
        name: "AggregateResourcesDiscoverError",
        message: "Failed to discover Pi resources: ",
        failures: [],
        cause: undefined,
      },
    );
    assert.strictEqual(Object.isFrozen(error.failures), true);
    assert.notStrictEqual(error.failures, failures);
  });

  test("freezes a defensive copy while preserving all discriminator arms and duplicates", () => {
    // arrange
    const repeatedCause = new Error("same");
    const failures: ResourcesDiscoverFailure[] = [
      { scope: "user", kind: "skills", path: "/user/skills", cause: repeatedCause },
      { scope: "user", kind: "prompts", path: "/user/prompts", cause: repeatedCause },
      { scope: "project", kind: "skills", path: "/project/skills", cause: "later" },
      { scope: "project", kind: "prompts", path: "/project/prompts", cause: "later" },
    ];

    // act
    const error = new AggregateResourcesDiscoverError(failures);
    failures.push({ scope: "user", kind: "skills", path: "/late", cause: "late" });

    // assert
    assert.strictEqual(
      error.message,
      "Failed to discover Pi resources: user/skills at /user/skills: same; user/prompts at /user/prompts: same; project/skills at /project/skills: later; project/prompts at /project/prompts: later",
    );
    assert.deepStrictEqual(error.failures, [
      { scope: "user", kind: "skills", path: "/user/skills", cause: repeatedCause },
      { scope: "user", kind: "prompts", path: "/user/prompts", cause: repeatedCause },
      { scope: "project", kind: "skills", path: "/project/skills", cause: "later" },
      { scope: "project", kind: "prompts", path: "/project/prompts", cause: "later" },
    ]);
    assert.strictEqual(Object.isFrozen(error.failures), true);
    assert.notStrictEqual(error.failures, failures);
  });
});

describe("UnsafeGeneratedNameError", () => {
  test("carries the attempted join as data and the detail as its message", () => {
    // arrange
    const attemptedName = "acme:my name";
    const detail =
      'Generated workflow name "acme:my name" must not contain whitespace, path separators, or NUL.';

    // act
    const error = new UnsafeGeneratedNameError(attemptedName, detail);

    // assert
    assert.ok(error instanceof UnsafeGeneratedNameError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, attemptedName: error.attemptedName },
      { name: "UnsafeGeneratedNameError", message: detail, attemptedName },
    );
  });
});

describe("ScopeRootsChangedError", () => {
  for (const relation of ["shared", "uncertain"] as const) {
    test(`ISO-05: carries the ${relation} relation as data and names no path`, () => {
      // act
      const error = new ScopeRootsChangedError(relation);

      // assert
      assert.ok(error instanceof ScopeRootsChangedError);
      assert.ok(error instanceof Error);
      assert.deepStrictEqual(
        { name: error.name, message: error.message, relation: error.relation },
        {
          name: "ScopeRootsChangedError",
          message:
            "the project and user scopes became one store while the reset ran, so nothing was changed",
          relation,
        },
      );
    });
  }
});

describe("WorkflowFolderSharedError", () => {
  for (const { relation, state, expectedMessage } of [
    {
      relation: "shared",
      state: "new",
      expectedMessage:
        "demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Install it with --scope user, or start Pi from the project's own folder.",
    },
    {
      relation: "uncertain",
      state: "new",
      expectedMessage:
        "demo@fixtures has workflows, and it is not clear whether this project's .pi/workflows folder is your user workflow folder, so they could show in every project. Install it with --scope user, or start Pi from the project's own folder.",
    },
    {
      relation: "shared",
      state: "installed",
      expectedMessage:
        "demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Uninstall it at project scope, then install it at user scope.",
    },
  ] as const) {
    test(`WISO-01: names the way out of ${state === "new" ? "a new" : "an installed"} plugin for the ${relation} relation, with no path from the root and no PI_CODING_AGENT_DIR`, () => {
      // arrange
      const plugin = "demo@fixtures";

      // act
      const error = new WorkflowFolderSharedError(plugin, relation, state);

      // assert
      assert.ok(error instanceof WorkflowPlacementRefusedError);
      assert.deepStrictEqual(
        {
          name: error.name,
          message: error.message,
          reason: error.reason,
          plugin: error.plugin,
          relation: error.relation,
        },
        {
          name: "WorkflowFolderSharedError",
          message: expectedMessage,
          reason: "workflow folder shared",
          plugin: "demo@fixtures",
          relation,
        },
      );
      assert.doesNotMatch(error.message, /(?:^|\s)\/|PI_CODING_AGENT_DIR/u);
    });
  }
});

describe("UserRecordUnreadableError", () => {
  test("D-NBC-01: names the reset that repairs the user scope, with no path", () => {
    // act
    const error = new UserRecordUnreadableError();

    // assert
    assert.deepStrictEqual(
      { name: error.name, message: error.message },
      {
        name: "UserRecordUnreadableError",
        message:
          "the state.json of the user scope cannot be read, and a project reset needs the marketplaces it records, so this scope was not changed. Run /claude:plugin reset --scope user --keep-data, which repairs it or says what stops it. Then reset this scope again.",
      },
    );
  });
});

describe("WorkflowClaimsUnreadableError", () => {
  test("D-SI-02: for a whole scope, says that the scope was not changed and to reset it again", () => {
    // arrange
    const expectedMessage =
      "the state.json of the project scope cannot be read, so it is not clear which workflows it installed, and this scope was not changed. Run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. Then reset this scope again.";

    // act
    const error = new WorkflowClaimsUnreadableError("project", "scope");

    // assert
    assert.strictEqual(error.message, expectedMessage);
  });

  for (const { claimant, expectedMessage } of [
    {
      claimant: "project",
      expectedMessage:
        "the state.json of the project scope cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. Run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it.",
    },
    {
      claimant: "user",
      expectedMessage:
        "the state.json of the user scope cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. Run /claude:plugin reset --scope user --keep-data, which repairs it or says what stops it.",
    },
    {
      claimant: "home project",
      expectedMessage:
        "the state.json of the project in your home folder cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. In your home folder, run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it.",
    },
  ] as const) {
    test(`WISO-02: names the claimant ${claimant} whose records cannot be read, with no path`, () => {
      // act
      const error = new WorkflowClaimsUnreadableError(claimant);

      // assert
      assert.ok(error instanceof WorkflowPlacementRefusedError);
      assert.deepStrictEqual(
        {
          name: error.name,
          message: error.message,
          reason: error.reason,
          claimant: error.claimant,
        },
        {
          name: "WorkflowClaimsUnreadableError",
          message: expectedMessage,
          reason: "unreadable",
          claimant,
        },
      );
      assert.doesNotMatch(error.message.replace("/claude:plugin", ""), /[/\\]/u);
    });
  }
});
