import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { createGitHubCloneNotes } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import {
  INSTALL_CONTEXT,
  classifyEntityShapeError,
  classifyInstallFailure,
  composeInstallFailureMessage,
  composePromotedRow,
  configSaveLines,
  configSaveReason,
  formatOrchestratedCause,
  narrowNotInstallableReasons,
  PROMOTED_ROW_REASONS,
  unsetOptionsLine,
  withCloneNote,
  withConfigSaveReason,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts";
import { composeMissingBaseConfigCause } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/reconcile.messaging.ts";
import { WorkflowTargetOccupiedError } from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import {
  appendLeakToError,
  GitCommandError,
  GitHubTransportsFailedError,
  InstallMarketplaceAddError,
  PluginShapeError,
  StateLockHeldError,
  WorkflowFolderSharedError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { composePluginLines } from "../../../extensions/pi-claude-marketplace/shared/notification-grammar.ts";
import { resolveRows } from "../../../extensions/pi-claude-marketplace/shared/notification-resolve.ts";
import { PathContainmentError } from "../../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

import type {
  EntityErrorRow,
  InstallMsg,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts";
import type {
  OptionSaveAnswer,
  SavedScope,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts";
import type { PluginShapeErrorShape } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import type { ResolvedRow } from "../../../extensions/pi-claude-marketplace/shared/notification-resolve.ts";
import type { ContentReason } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

describe("INSTALL_CONTEXT", () => {
  test("exposes the install label and all six row policy statuses", () => {
    // arrange
    const expectedPolicyStatuses = [
      "disabled",
      "failed",
      "installed",
      "partially-available",
      "partially-installed",
      "unavailable",
    ];

    // act
    const contextShape = {
      label: INSTALL_CONTEXT.Messaging.label,
      policyStatuses: Object.keys(INSTALL_CONTEXT.rowPolicies).sort(),
    };

    // assert
    assert.deepStrictEqual(contextShape, {
      label: "Plugin install",
      policyStatuses: expectedPolicyStatuses,
    });
  });

  test("renders an installed row with its resolved reasons and markers", () => {
    // arrange
    const message = {
      status: "installed",
      name: "helper",
      version: "1.2.3",
      scope: "user",
      reasons: ["orphan rewake", "requires pi-subagents", "requires pi-mcp-adapter"],
      severity: "warning",
      needsReload: true,
    } satisfies ResolvedRow<InstallMsg>;

    // act
    const row = composePluginLines(message, "user")[0]!.slice(2);

    // assert
    assert.strictEqual(
      row,
      "● helper v1.2.3 (installed) {orphan rewake, requires pi-subagents, requires pi-mcp-adapter}",
    );
  });

  test("renders a partially-installed row with a cross-scope bracket and resolved markers", () => {
    // arrange
    const message = {
      status: "partially-installed",
      name: "helper",
      reasons: ["lsp", "requires pi-subagents"],
      version: "2.0.0",
      scope: "project",
      severity: "warning",
      needsReload: true,
    } satisfies ResolvedRow<InstallMsg>;

    // act
    const row = composePluginLines(message, "user")[0]!.slice(2);

    // assert
    assert.strictEqual(
      row,
      "◉ helper [project] v2.0.0 (partially-installed) {lsp, requires pi-subagents}",
    );
  });

  test("renders an unavailable row without a scope or partial hint trailer", () => {
    // arrange
    const message = {
      status: "unavailable",
      name: "helper",
      reasons: ["unsupported source"],
      severity: "error",
    } satisfies ResolvedRow<InstallMsg>;

    // act
    const row = composePluginLines(message, "project")[0]!.slice(2);

    // assert
    assert.strictEqual(row, "⊘ helper (unavailable) {unsupported source}");
  });

  test("renders a partially-available row without a scope", () => {
    // arrange
    const message = {
      status: "partially-available",
      name: "helper",
      reasons: ["unsupported hooks", "lsp"],
      version: "3.1.0",
      severity: "error",
      hint: "partial-install",
    } satisfies ResolvedRow<InstallMsg>;

    // act
    const row = composePluginLines(message, "project")[0]!.slice(2);

    // assert
    assert.strictEqual(row, "⊖ helper v3.1.0 (partially-available) {unsupported hooks, lsp}");
  });

  test("renders a failed row with a cross-scope bracket and exact reasons", () => {
    // arrange
    const message = {
      status: "failed",
      name: "helper",
      reasons: ["permission denied"],
      version: "1.0.0",
      scope: "project",
      severity: "error",
      needsReload: false,
    } satisfies ResolvedRow<InstallMsg>;

    // act
    const row = composePluginLines(message, "user")[0]!.slice(2);

    // assert
    assert.strictEqual(row, "⊘ helper [project] v1.0.0 (failed) {permission denied}");
  });

  test("renders a disabled row with its resolved reasons", () => {
    // arrange
    const message = {
      status: "disabled",
      name: "helper",
      version: "4.0.0",
      scope: "user",
      reasons: ["installs disabled", "malformed skill"],
      hint: "enable",
      severity: "warning",
      needsReload: false,
    } satisfies ResolvedRow<InstallMsg>;

    // act
    const row = composePluginLines(message, "user")[0]!.slice(2);

    // assert
    assert.strictEqual(row, "◍ helper v4.0.0 (disabled) {installs disabled, malformed skill}");
  });
});

describe("composeInstallFailureMessage", () => {
  test("gives path containment precedence over rollback and entity failures", () => {
    // arrange
    const containment = new PathContainmentError("/safe", "/escape", "plugin source");
    const rollbackCause = new Error("rollback failed");
    const entityErrorRow = {
      kind: "entity-error",
      name: "ignored",
      marketplace: "official",
      scope: "project",
      status: "unavailable",
      reasons: ["unsupported source"],
      partialable: true,
    } satisfies EntityErrorRow;

    // act
    const message = composeInstallFailureMessage({
      err: containment,
      plugin: "helper",
      scope: "project",
      version: "1.0.0",
      rolledBackPartial: true,
      rollbackPartials: [{ phase: "phase3a", msg: "ignored", cause: rollbackCause }],
      entityErrorRow,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: [],
      version: "1.0.0",
      scope: "project",
      cause: containment,
      severity: "error",
      needsReload: false,
    });
  });

  test("D-CPL5-08: gives an unavailable row the resolver's refusal as its cause, with no absolute path", () => {
    // arrange
    const failure = new PluginShapeError({
      kind: "not-installable",
      plugin: "helper",
      reasons: ["Path not found: /private/scope/extra.json (hooks)"],
      partialable: false,
      refusal: "Path not found: /private/scope/extra.json (hooks)",
    });

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "project",
      version: undefined,
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: classifyEntityShapeError(failure, {
        plugin: "helper",
        marketplace: "official",
        scope: "project",
      }),
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "unavailable",
      name: "helper",
      reasons: ["unsupported source"],
      severity: "error",
      cause: new Error("Path not found: extra.json (hooks)"),
    });
  });

  test("redacts rollback-partial child causes and preserves causal order", () => {
    // arrange
    const failure = new Error("install failed");
    const rollbackCause = new Error("remove failed at /private/scope/skill.md", {
      cause: new Error("unlink failed at /private/scope/state.json"),
    });
    const entityErrorRow = {
      kind: "entity-error",
      name: "ignored",
      status: "failed",
      reasons: ["already installed"],
    } satisfies EntityErrorRow;

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "user",
      version: "2.4.0",
      rolledBackPartial: true,
      rollbackPartials: [
        { phase: "phase3a", msg: "remove failed", cause: rollbackCause },
        { phase: "phase3b", msg: "orphan remains" },
      ],
      entityErrorRow,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: ["rollback partial"],
      version: "2.4.0",
      scope: "user",
      cause: failure,
      severity: "error",
      needsReload: false,
      rollbackPartial: [
        {
          phase: "phase3a",
          cause: new Error("remove failed at skill.md", {
            cause: new Error("unlink failed at state.json"),
          }),
        },
        { phase: "phase3b" },
      ],
    });
  });

  test("composes a failed entity row with the runtime cause", () => {
    // arrange
    const failure = new Error("plugin missing");
    const entityErrorRow = {
      kind: "entity-error",
      name: "helper",
      marketplace: "official",
      scope: "project",
      status: "failed",
      reasons: ["not in manifest"],
    } satisfies EntityErrorRow;

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "project",
      version: undefined,
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: ["not in manifest"],
      scope: "project",
      cause: failure,
      severity: "error",
      needsReload: false,
    });
  });

  test("includes a nonempty version on a failed entity row", () => {
    // arrange
    const entityErrorRow = {
      kind: "entity-error",
      name: "helper",
      status: "failed",
      reasons: ["already installed"],
    } satisfies EntityErrorRow;

    // act
    const message = composeInstallFailureMessage({
      err: "already installed",
      plugin: "helper",
      scope: "user",
      version: "7.0.0",
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: ["already installed"],
      version: "7.0.0",
      scope: "user",
      severity: "error",
      needsReload: false,
    });
  });

  test("composes structural unavailability without scope, cause, or hint", () => {
    // arrange
    const failure = new Error("source missing");
    const entityErrorRow = {
      kind: "entity-error",
      name: "helper",
      marketplace: "official",
      scope: "project",
      status: "unavailable",
      reasons: ["unsupported source"],
      partialable: false,
    } satisfies EntityErrorRow;

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "project",
      version: "2.0.0",
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "unavailable",
      name: "helper",
      reasons: ["unsupported source"],
      version: "2.0.0",
      severity: "error",
    });
  });

  test("composes partial availability with the exact hint and empty-version omission", () => {
    // arrange
    const failure = new Error("unsupported components");
    const entityErrorRow = {
      kind: "entity-error",
      name: "helper",
      marketplace: "official",
      scope: "project",
      status: "unavailable",
      reasons: ["unsupported hooks", "lsp"],
      partialable: true,
    } satisfies EntityErrorRow;

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "project",
      version: "",
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "partially-available",
      name: "helper",
      reasons: ["unsupported hooks", "lsp"],
      severity: "error",
      partialHint: true,
    });
  });

  test("includes a nonempty version on partial availability", () => {
    // arrange
    const entityErrorRow = {
      kind: "entity-error",
      name: "helper",
      status: "unavailable",
      reasons: ["unsupported component"],
      partialable: true,
    } satisfies EntityErrorRow;

    // act
    const message = composeInstallFailureMessage({
      err: new Error("unsupported component"),
      plugin: "helper",
      scope: "project",
      version: "8.0.0",
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "partially-available",
      name: "helper",
      reasons: ["unsupported component"],
      version: "8.0.0",
      severity: "error",
      partialHint: true,
    });
  });

  test("D-SG-31 classifies an HTTP authentication challenge and keeps its cause", () => {
    // arrange
    const failure = new GitCommandError(
      { kind: "https-auth", detail: "rejected" },
      { operation: "clone", exitCode: 128 },
    );

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "user",
      version: "1.2.3",
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: ["authentication required"],
      version: "1.2.3",
      scope: "user",
      cause: failure,
      severity: "error",
      needsReload: false,
    });
  });

  test("D-SG-18: keeps the cause of a clone that failed over both GitHub transports", () => {
    // arrange
    const failure = new GitHubTransportsFailedError("plugin", [
      {
        transport: "https",
        url: "https://github.com/acme/ghp.git",
        error: new GitCommandError(
          { kind: "repository-not-found" },
          { operation: "clone", exitCode: 128 },
        ),
      },
      {
        transport: "ssh",
        url: "git@github.com:acme/ghp.git",
        error: new GitCommandError(
          { kind: "ssh-auth", detail: "publickey" },
          { operation: "clone", exitCode: 128 },
        ),
      },
    ]);

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "ghp",
      scope: "project",
      version: undefined,
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "ghp",
      reasons: ["authentication required"],
      scope: "project",
      cause: failure,
      severity: "error",
      needsReload: false,
    });
  });

  test("D-SG-22: names both attempts of a clone that failed over both GitHub transports under the failed row", () => {
    // arrange
    const failure = new GitHubTransportsFailedError("plugin", [
      {
        transport: "https",
        url: "https://github.com/acme/ghp.git",
        error: new GitCommandError(
          { kind: "repository-not-found" },
          { operation: "clone", exitCode: 128 },
        ),
      },
      {
        transport: "ssh",
        url: "git@github.com:acme/ghp.git",
        error: new GitCommandError(
          { kind: "ssh-auth", detail: "publickey" },
          { operation: "clone", exitCode: 128 },
        ),
      },
    ]);
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "ghp",
      scope: "project",
      version: undefined,
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
      clone: {
        note: "ssh-not-configured",
        url: "https://github.com/acme/ghp.git",
        retries: ["git@github.com:acme/ghp.git"],
      },
    });

    // act
    const [resolved] = resolveRows(
      [{ name: "gits", scope: "project", plugins: [message] }],
      runWithNothingLoaded().softDeps,
      INSTALL_CONTEXT.rowPolicies,
    );
    const lines = composePluginLines(resolved!.plugins[0]!, "project").slice(0, 3);

    // assert
    assert.deepStrictEqual(lines, [
      "  ⊘ ghp (failed) {authentication required}",
      "    SSH not configured, cloning via HTTPS: https://github.com/acme/ghp.git",
      "    HTTPS clone failed, retrying with SSH: git@github.com:acme/ghp.git",
    ]);
  });

  test("D-SG-22: puts the clone note on the unavailable row of a cloned plugin", () => {
    // arrange
    const entityErrorRow: EntityErrorRow = {
      kind: "entity-error",
      name: "ghp",
      status: "unavailable",
      reasons: ["unsupported hooks"],
    };

    // act
    const message = composeInstallFailureMessage({
      err: new Error("not installable"),
      plugin: "ghp",
      scope: "project",
      version: "1.0.0",
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow,
      clone: { note: "via-ssh", url: "git@github.com:acme/ghp.git" },
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "unavailable",
      name: "ghp",
      reasons: ["unsupported hooks"],
      version: "1.0.0",
      severity: "error",
      clone: { note: "via-ssh", url: "git@github.com:acme/ghp.git" },
    });
  });

  test("INR-02: keeps the cause of an authentication failure whose cleanup leaked", () => {
    // arrange
    const failure = appendLeakToError(
      new GitCommandError(
        { kind: "https-auth", detail: "rejected" },
        { operation: "clone", exitCode: 128 },
      ),
      "plugin clone staging left behind",
    );

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "user",
      version: undefined,
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: ["authentication required"],
      scope: "user",
      cause: failure,
      severity: "error",
      needsReload: false,
    });
  });

  test("D-SG-31 classifies a cancelled credential lookup and keeps its cause", () => {
    // arrange
    const failure = new GitCommandError(
      { kind: "https-auth", detail: "no-credential" },
      { operation: "clone", exitCode: 128 },
      { cause: new Error("credential lookup cancelled") },
    );

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "project",
      version: undefined,
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: ["authentication required"],
      scope: "project",
      cause: failure,
      severity: "error",
      needsReload: false,
    });
  });

  test("INS-06: classifies a git host 404 as source missing and keeps its cause", () => {
    // arrange
    const failure = new GitCommandError(
      { kind: "repository-not-found", httpStatus: 404 },
      { operation: "clone", exitCode: 128 },
    );

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "project",
      version: undefined,
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: ["source missing"],
      scope: "project",
      cause: failure,
      severity: "error",
      needsReload: false,
    });
  });

  test("INS-06: classifies a git host server error as network error and keeps its cause", () => {
    // arrange
    const failure = new GitCommandError(
      { kind: "network", httpStatus: 503 },
      { operation: "clone", exitCode: 128 },
    );

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "project",
      version: undefined,
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: ["network error"],
      scope: "project",
      cause: failure,
      severity: "error",
      needsReload: false,
    });
  });

  test("INS-06: leaves a ref the clone on disk lacks unclassified and keeps its cause", () => {
    // arrange
    const failure = new GitCommandError(
      { kind: "local-ref-missing" },
      { operation: "checkout -f", exitCode: 128 },
    );

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "project",
      version: undefined,
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: [],
      scope: "project",
      cause: failure,
      severity: "error",
      needsReload: false,
    });
  });

  test("INS-06: classifies a dropped connection as network unreachable and keeps its cause", () => {
    // arrange
    const failure = new GitCommandError(
      { kind: "network", curlCode: 56 },
      { operation: "clone", exitCode: 128 },
    );

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "project",
      version: undefined,
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: ["network unreachable"],
      scope: "project",
      cause: failure,
      severity: "error",
      needsReload: false,
    });
  });

  test("SG-PRC-06: classifies a git-missing failure as git missing and keeps its cause", () => {
    // arrange
    const failure = new GitCommandError(
      { kind: "git-missing", detail: "not-found" },
      { operation: "clone" },
    );

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "project",
      version: undefined,
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: ["git missing"],
      scope: "project",
      cause: failure,
      severity: "error",
      needsReload: false,
    });
  });

  test("keeps a generic Error as the failed-row cause", () => {
    // arrange
    const failure = new Error("state write failed");

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "project",
      version: "5.0.0",
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: [],
      version: "5.0.0",
      scope: "project",
      cause: failure,
      severity: "error",
      needsReload: false,
    });
  });

  test("omits a cause for a non-Error runtime throw", () => {
    // arrange
    const failure = "disk exploded";

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "project",
      version: "6.0.0",
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: [],
      version: "6.0.0",
      scope: "project",
      severity: "error",
      needsReload: false,
    });
  });

  test("FLR-01: a held state lock fails the row as lock held and keeps its cause chain", () => {
    // arrange
    const failure = new StateLockHeldError("project", "/scope/.state-lock", {
      cause: new Error("Lock file is already being held"),
    });

    // act
    const message = composeInstallFailureMessage({
      err: failure,
      plugin: "helper",
      scope: "project",
      version: undefined,
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: ["lock held"],
      scope: "project",
      cause: failure,
      severity: "error",
      needsReload: false,
    });
  });

  test("WISO-01: a refused workflow placement fails the row with the reason the error holds", () => {
    // arrange
    const refusal = new WorkflowFolderSharedError("helper@fixtures", "shared");

    // act
    const message = composeInstallFailureMessage({
      err: refusal,
      plugin: "helper",
      scope: "project",
      version: undefined,
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: ["workflow folder shared"],
      scope: "project",
      cause: refusal,
      severity: "error",
      needsReload: false,
    });
  });

  test("WISO-02: a taken workflow name fails the row with its reason and a cause that names the holder and no path", () => {
    // arrange
    const refusal = new WorkflowTargetOccupiedError("helper:scan", "project");

    // act
    const message = composeInstallFailureMessage({
      err: refusal,
      plugin: "helper",
      scope: "user",
      version: "1.0.0",
      rolledBackPartial: false,
      rollbackPartials: [],
      entityErrorRow: undefined,
    });

    // assert
    assert.deepStrictEqual(message, {
      status: "failed",
      name: "helper",
      reasons: ["workflow name taken"],
      scope: "user",
      version: "1.0.0",
      cause: refusal,
      severity: "error",
      needsReload: false,
    });
    assert.strictEqual(
      refusal.message,
      'workflow "helper:scan" is already installed by the project scope',
    );
  });
});

describe("composePromotedRow", () => {
  test("D-04-07: composes an installed row carrying the promotion brace at info severity with no reload", () => {
    // arrange
    const promotion = {
      plugin: "linter",
      version: "3.0.0",
      scope: "user",
      needsReload: false,
    } satisfies Parameters<typeof composePromotedRow>[0];

    // act
    const row = composePromotedRow(promotion);

    // assert
    assert.deepStrictEqual(row, {
      status: "installed",
      name: "linter",
      version: "3.0.0",
      scope: "user",
      dependencies: [],
      reasons: ["already installed", "dependency promoted"],
      severity: "info",
      needsReload: false,
    });
  });

  test("D-04-07: stamps the reload hint the caller reports for a re-materialized record", () => {
    // arrange
    const promotion = {
      plugin: "linter",
      version: "3.0.0",
      scope: "user",
      needsReload: true,
    } satisfies Parameters<typeof composePromotedRow>[0];

    // act
    const row = composePromotedRow(promotion);

    // assert
    assert.deepStrictEqual(row, {
      status: "installed",
      name: "linter",
      version: "3.0.0",
      scope: "user",
      dependencies: [],
      reasons: ["already installed", "dependency promoted"],
      severity: "info",
      needsReload: true,
    });
  });

  test("D-04-07: carries the promotion brace both surfaces spell once", () => {
    // arrange
    const promotion = {
      plugin: "linter",
      version: "3.0.0",
      scope: "user",
      needsReload: false,
    } satisfies Parameters<typeof composePromotedRow>[0];

    // act
    const row = composePromotedRow(promotion);

    // assert: the very tuple import's promoted row reads, so the two surfaces
    // cannot drift apart in token set or order.
    assert.strictEqual(row.reasons, PROMOTED_ROW_REASONS);
    assert.deepStrictEqual(PROMOTED_ROW_REASONS, ["already installed", "dependency promoted"]);
  });

  test("D-04-07: the promotion row renders through the installed arm with the brace in reason order", () => {
    // arrange
    const row = composePromotedRow({
      plugin: "linter",
      version: "3.0.0",
      scope: "user",
      needsReload: false,
    });

    // act
    const [resolved] = resolveRows(
      [{ name: "official", scope: "user", plugins: [row] }],
      runWithNothingLoaded().softDeps,
      INSTALL_CONTEXT.rowPolicies,
    );
    const rendered = composePluginLines(resolved!.plugins[0]!, "user")[0]!.slice(2);

    // assert: no soft-dep marker joins the brace whatever the host lacks --
    // the row declares no companion because nothing was materialized.
    assert.strictEqual(
      rendered,
      "● linter v3.0.0 (installed) {already installed, dependency promoted}",
    );
  });

  test("D-SG-22: carries the note of the clone a re-materialized promotion made", () => {
    // arrange
    const promotion = {
      plugin: "linter",
      version: "3.0.0",
      scope: "user",
      needsReload: true,
      componentNames: { from: "old", to: "linter" },
      clone: { note: "via-https", url: "https://github.com/acme/linter.git" },
    } satisfies Parameters<typeof composePromotedRow>[0];

    // act
    const row = composePromotedRow(promotion);

    // assert
    assert.deepStrictEqual(row.componentNames, { from: "old", to: "linter" });
    assert.deepStrictEqual(row.clone, {
      note: "via-https",
      url: "https://github.com/acme/linter.git",
    });
  });
});

describe("withCloneNote", () => {
  test("D-SG-22: gives a row the note its own subject's clone left, not another subject's", () => {
    // arrange
    const notes = createGitHubCloneNotes();
    notes.record("ghd@gits", { note: "via-https", url: "https://github.com/acme/ghd.git" });
    notes.record("ghp@gits", { note: "via-ssh", url: "git@github.com:acme/ghp.git" });
    const row = composePromotedRow({
      plugin: "ghp",
      version: "1.0.0",
      scope: "project",
      needsReload: false,
    });

    // act
    const noted = withCloneNote(row, notes, "ghp@gits");

    // assert
    assert.deepStrictEqual(noted, {
      ...row,
      clone: { note: "via-ssh", url: "git@github.com:acme/ghp.git" },
    });
  });

  for (const [title, notes] of [
    ["no collector", undefined],
    ["a collector with no note for the subject", createGitHubCloneNotes()],
  ] as const) {
    test(`D-SG-22: leaves a row with ${title} without a clone field`, () => {
      // arrange
      const row = composePromotedRow({
        plugin: "ghp",
        version: "1.0.0",
        scope: "project",
        needsReload: false,
      });

      // act
      const noted = withCloneNote(row, notes, "ghp@gits");

      // assert
      assert.strictEqual(noted, row);
      assert.strictEqual("clone" in noted, false);
    });
  }
});

describe("formatOrchestratedCause", () => {
  test("returns a null throw without a cause trailer", () => {
    // arrange
    const failure = null;

    // act
    const cause = formatOrchestratedCause(failure);

    // assert
    assert.strictEqual(cause, "null");
  });

  test("formats the complete nested cause chain after the head", () => {
    // arrange
    const inner = new Error("inner failure");
    const middle = new Error("middle failure", { cause: inner });
    const outer = new Error("outer failure", { cause: middle });

    // act
    const cause = formatOrchestratedCause(outer);

    // assert
    assert.strictEqual(
      cause,
      "outer failure\n\ncause: outer failure -> middle failure -> inner failure",
    );
  });

  test("D-PL10-14: redacts absolute paths from the complete root cause chain", () => {
    // arrange
    const failure = new Error("root failed at /private/scope/plugin.json", {
      cause: new Error("nested failed at /private/scope/state.json"),
    });

    // act
    const cause = formatOrchestratedCause(failure);

    // assert
    assert.strictEqual(
      cause,
      "root failed at plugin.json\n\ncause: root failed at plugin.json -> nested failed at state.json",
    );
  });

  test("D-PL10-14: preserves lock recovery paths in the root cause", () => {
    // arrange
    const failure = new StateLockHeldError("project", "/private/scope/state.lock");

    // act
    const cause = formatOrchestratedCause(failure);

    // assert
    assert.match(cause, /\/private\/scope\/state\.lock/);
  });
});

test("D-PL10-14: redacts the standalone install root cause when constructing the row", () => {
  // arrange
  const failure = new Error("install failed at /private/scope/plugin.json", {
    cause: new Error("read failed at /private/scope/state.json"),
  });

  // act
  const message = composeInstallFailureMessage({
    err: failure,
    plugin: "helper",
    scope: "project",
    version: undefined,
    rolledBackPartial: false,
    rollbackPartials: [],
    entityErrorRow: undefined,
  });

  // assert
  assert.deepStrictEqual(message, {
    status: "failed",
    name: "helper",
    reasons: [],
    scope: "project",
    cause: new Error("install failed at plugin.json", {
      cause: new Error("read failed at state.json"),
    }),
    severity: "error",
    needsReload: false,
  });
});

describe("classifyEntityShapeError", () => {
  test("returns exact absence for a generic runtime error", () => {
    // arrange
    const failure = new Error("runtime failed");

    // act
    const entityErrorRow = classifyEntityShapeError(failure, {
      plugin: "helper",
      marketplace: "official",
      scope: "project",
    });

    // assert
    assert.strictEqual(entityErrorRow, undefined);
  });

  test("classifies a failed marketplace add on the requested subject with the add's reason", () => {
    // arrange
    const failure = new InstallMarketplaceAddError("stale clone", "stale source clone at mp");

    // act
    const entityErrorRow = classifyEntityShapeError(failure, {
      plugin: "helper",
      marketplace: "official",
      scope: "project",
    });

    // assert
    assert.deepStrictEqual(entityErrorRow, {
      kind: "entity-error",
      name: "helper",
      marketplace: "official",
      scope: "project",
      status: "failed",
      reasons: ["stale clone"],
    });
  });

  test("classifies an already-installed plugin on the requested subject", () => {
    // arrange
    const failure = new PluginShapeError({
      kind: "already-installed",
      plugin: "thrown-name",
      marketplace: "thrown-marketplace",
    });

    // act
    const entityErrorRow = classifyEntityShapeError(failure, {
      plugin: "helper",
      marketplace: "official",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(entityErrorRow, {
      kind: "entity-error",
      name: "helper",
      marketplace: "official",
      scope: "user",
      status: "failed",
      reasons: ["already installed"],
    });
  });

  test("classifies a plugin absent from the manifest on the requested subject", () => {
    // arrange
    const failure = new PluginShapeError({
      kind: "not-in-manifest",
      plugin: "thrown-name",
      marketplace: "thrown-marketplace",
    });

    // act
    const entityErrorRow = classifyEntityShapeError(failure, {
      plugin: "helper",
      marketplace: "official",
      scope: "project",
    });

    // assert
    assert.deepStrictEqual(entityErrorRow, {
      kind: "entity-error",
      name: "helper",
      marketplace: "official",
      scope: "project",
      status: "failed",
      reasons: ["not in manifest"],
    });
  });

  test("classifies a partially installable plugin with ordered deduplicated reasons", () => {
    // arrange
    const failure = new PluginShapeError({
      kind: "not-installable",
      plugin: "thrown-name",
      reasons: ["contains lspServers", "contains themes"],
      partialable: true,
      unsupportedKinds: ["hooks", "lspServers"],
    });

    // act
    const entityErrorRow = classifyEntityShapeError(failure, {
      plugin: "helper",
      marketplace: "official",
      scope: "project",
    });

    // assert
    assert.deepStrictEqual(entityErrorRow, {
      kind: "entity-error",
      name: "helper",
      marketplace: "official",
      scope: "project",
      status: "unavailable",
      reasons: ["unsupported hooks", "lsp", "unsupported component"],
      partialable: true,
    });
  });

  test("classifies a no-longer-installable plugin as structural unavailability", () => {
    // arrange
    const failure = new PluginShapeError({
      kind: "no-longer-installable",
      plugin: "thrown-name",
      reasons: ["source directory missing"],
      partialable: false,
      unsupportedKinds: [],
    });

    // act
    const entityErrorRow = classifyEntityShapeError(failure, {
      plugin: "helper",
      marketplace: "official",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(entityErrorRow, {
      kind: "entity-error",
      name: "helper",
      marketplace: "official",
      scope: "user",
      status: "unavailable",
      reasons: ["unsupported source"],
      partialable: false,
    });
  });
});

/**
 * Resolver-note narrowing is install-private. The public projection that
 * carries its result is the `unavailable` row `classifyEntityShapeError`
 * composes from a thrown `not-installable` shape, so every case below reads
 * the narrowed reasons off that row rather than calling the narrowing helper.
 */
function installFailureReasons(
  reasons: readonly string[],
  unsupportedKinds: readonly string[] = [],
  partialable = false,
): readonly ContentReason[] {
  const entityErrorRow = classifyEntityShapeError(
    new PluginShapeError({
      kind: "not-installable",
      plugin: "thrown-name",
      reasons,
      partialable,
      unsupportedKinds,
    }),
    { plugin: "helper", marketplace: "official", scope: "user" },
  );
  assert.ok(entityErrorRow, "a not-installable shape must classify to an entity error row");

  return entityErrorRow.reasons;
}

describe("resolver reason narrowing through the install failure row", () => {
  for (const { note, reason } of [
    {
      note: "hooks.json is not valid JSON: Unexpected token ]",
      reason: "unsupported hooks",
    },
    {
      note: "hooks.json failed schema validation: /hooks expected object",
      reason: "unsupported hooks",
    },
    { note: "unsupported hooks: regex matcher", reason: "unsupported hooks" },
    { note: "malformed hooks.json: missing hooks", reason: "unsupported hooks" },
    { note: "EACCES: permission denied", reason: "permission denied" },
    { note: "EPERM: operation not permitted", reason: "permission denied" },
    { note: "ENOENT: no such file", reason: "source missing" },
    { note: "ENOTDIR: path component is not a directory", reason: "source missing" },
    { note: "SyntaxError while reading manifest", reason: "unparseable" },
    { note: "Unexpected token } in JSON", reason: "unparseable" },
  ] as const) {
    test(`narrows ${note} to ${reason}`, () => {
      // arrange
      const reasons = [note];

      // act
      const narrowedReasons = installFailureReasons(reasons);

      // assert
      assert.deepStrictEqual(narrowedReasons, [reason]);
    });
  }

  test("maps the lspServers manifest-field carve-out to lsp", () => {
    // arrange
    const reasons = ["contains lspServers"];

    // act
    const narrowedReasons = installFailureReasons(reasons);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["lsp"]);
  });

  test("maps a partial non-carve-out component through the component axis", () => {
    // arrange
    const reasons = ["contains monitors"];
    const unsupportedKinds = ["monitors"];

    // act
    const narrowedReasons = installFailureReasons(reasons, unsupportedKinds, true);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["unsupported component"]);
  });

  test("SURF-01: maps a component note beside a structural note through the source axis", () => {
    // arrange
    const reasons = ['malformed mcp reference: file not found: "x.mcp.json"', "contains monitors"];

    // act
    const narrowedReasons = installFailureReasons(reasons, [], false);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["malformed mcp", "unsupported source"]);
  });

  for (const { notes, reasons } of [
    { notes: ["contains lspServers"], reasons: ["lsp"] },
    { notes: ["contains mod"], reasons: ["unsupported component"] },
    { notes: ["contains themes"], reasons: ["unsupported component"] },
    { notes: ["contains hooks"], reasons: ["unsupported hooks"] },
    { notes: ["contains mcpServers"], reasons: ["unsupported mcp"] },
    { notes: ["contains hooks", "contains lspServers"], reasons: ["unsupported hooks", "lsp"] },
    { notes: ["contains monitors", "contains themes"], reasons: ["unsupported component"] },
  ] satisfies readonly {
    readonly notes: readonly string[];
    readonly reasons: readonly ContentReason[];
  }[]) {
    test(`D-90-05: maps the unavailable kind notes ${notes.join(" and ")} to ${reasons.join(" and ")}`, () => {
      // arrange
      const expectedReasons = reasons;

      // act
      const narrowedReasons = installFailureReasons(notes, [], false);

      // assert
      assert.deepStrictEqual(narrowedReasons, expectedReasons);
    });
  }

  test("gives malformed MCP precedence over an embedded parse-error phrase", () => {
    // arrange
    const reasons = ['malformed mcp reference: invalid JSON in "x.mcp.json": Unexpected token n'];

    // act
    const narrowedReasons = installFailureReasons(reasons);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["malformed mcp"]);
  });

  test("ANAME-07: maps a malformed MCP server note to malformed mcp", () => {
    // arrange
    const reasons = ['malformed mcp server "db": /timeout: must be integer'];

    // act
    const narrowedReasons = installFailureReasons(reasons);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["malformed mcp"]);
  });

  test("ANAME-07: gives malformed MCP precedence over a server named source", () => {
    // arrange
    const reasons = ['malformed mcp server "source": /url: must be string'];

    // act
    const narrowedReasons = installFailureReasons(reasons);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["malformed mcp"]);
  });

  test("ANAME-07: maps a typed mcpServers kind to unsupported mcp", () => {
    // arrange
    const unsupportedKinds = ["mcpServers"];

    // act
    const narrowedReasons = installFailureReasons([], unsupportedKinds, true);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["unsupported mcp"]);
  });

  test("SRC-01: maps a missing source directory note to source missing", () => {
    // arrange
    const reasons = ["source dir does not exist: /mp/plugins/ghost"];

    // act
    const narrowedReasons = installFailureReasons(reasons);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["source missing"]);
  });

  test("D-PL2-24: maps a manifest link outside its boundary to unreadable manifest", () => {
    // arrange
    const reasons = [
      "plugin manifest resolves outside the plugin directory and its marketplace directory",
    ];

    // act
    const narrowedReasons = installFailureReasons(reasons);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["unreadable manifest"]);
  });

  for (const name of ["demo", "lspServers-kit", "source-kit"]) {
    test(`D-RG2-03: maps the conflicting manifests note of the plugin ${name} to invalid manifest`, () => {
      // arrange
      const reasons = [
        `Plugin ${name} has conflicting manifests: both plugin.json and marketplace entry ` +
          "specify components. Set strict: true in marketplace entry or remove component " +
          "specs from one location.",
      ];

      // act
      const narrowedReasons = installFailureReasons(reasons);

      // assert
      assert.deepStrictEqual(narrowedReasons, ["invalid manifest"]);
    });
  }

  test("D-RG2-03: does not map a note that starts with Plugin and lacks the conflict sentence to invalid manifest", () => {
    // arrange
    const reasons = ["Plugin source-kit has conflicting manifests"];

    // act
    const narrowedReasons = installFailureReasons(reasons);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["unsupported source"]);
  });

  for (const key of ["mode", "lspServers", "source"]) {
    test(`D-PG10-05: maps a malformed userConfig note naming ${key} to invalid manifest`, () => {
      // arrange
      const reasons = [`malformed userConfig: userConfig option "${key}" is not an object`];

      // act
      const narrowedReasons = installFailureReasons(reasons);

      // assert
      assert.deepStrictEqual(narrowedReasons, ["invalid manifest"]);
    });
  }

  test("maps a source note to unsupported source", () => {
    // arrange
    const reasons = ["unsupported source kind: npm"];

    // act
    const narrowedReasons = installFailureReasons(reasons);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["unsupported source"]);
  });

  test("uses unsupported source for an empty note", () => {
    // arrange
    const reasons = [""];

    // act
    const narrowedReasons = installFailureReasons(reasons);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["unsupported source"]);
  });

  test("uses unsupported source when every optional input is omitted", () => {
    // arrange
    const reasons: string[] = [];

    // act
    const narrowedReasons = installFailureReasons(reasons);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["unsupported source"]);
  });

  test("uses unsupported source for a wholly unclassifiable note", () => {
    // arrange
    const reasons = ["unclassified resolver detail"];

    // act
    const narrowedReasons = installFailureReasons(reasons);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["unsupported source"]);
  });

  test("preserves typed-kind precedence and first-seen deduplication", () => {
    // arrange
    const reasons = ["contains lspServers", "contains monitors", "contains lspServers"];
    const unsupportedKinds = ["themes", "lspServers", "themes"];

    // act
    const narrowedReasons = installFailureReasons(reasons, unsupportedKinds, true);

    // assert
    assert.deepStrictEqual(narrowedReasons, ["unsupported component", "lsp"]);
  });
});

describe("narrowNotInstallableReasons", () => {
  const rows: readonly {
    readonly title: string;
    readonly shape: Extract<
      PluginShapeErrorShape,
      { kind: "not-installable" | "no-longer-installable" }
    >;
    readonly expected: readonly ContentReason[];
  }[] = [
    {
      title: "narrows the unsupported kinds of a shape with no reasons",
      shape: {
        kind: "not-installable",
        plugin: "lib",
        reasons: [],
        partialable: true,
        unsupportedKinds: ["mcpServers"],
      },
      expected: ["unsupported mcp"],
    },
    {
      title: "narrows a partialable component note on the component axis",
      shape: {
        kind: "not-installable",
        plugin: "lib",
        reasons: ["contains monitors"],
        partialable: true,
      },
      expected: ["unsupported component"],
    },
    {
      title: "adds nothing for a kind token the resolver gate wrote as a reason",
      shape: {
        kind: "not-installable",
        plugin: "lib",
        reasons: ["unsupported hooks"],
        partialable: true,
        unsupportedKinds: ["hooks"],
      },
      expected: ["unsupported hooks"],
    },
    {
      title: "narrows a structural note of a plugin that is no longer installable",
      shape: {
        kind: "no-longer-installable",
        plugin: "lib",
        reasons: ["source dir does not exist: /abs/lib"],
        partialable: false,
      },
      expected: ["source missing"],
    },
  ];

  for (const { title, shape, expected } of rows) {
    test(title, () => {
      // act
      const reasons = narrowNotInstallableReasons(shape);

      // assert
      assert.deepStrictEqual(reasons, expected);
    });
  }
});

describe("unsetOptionsLine", () => {
  for (const { count, required, line } of [
    {
      count: 1,
      required: 0,
      line: "1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE.",
    },
    {
      count: 1,
      required: 1,
      line: "1 userConfig option not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE.",
    },
    {
      count: 2,
      required: 0,
      line: "2 userConfig options not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE.",
    },
    {
      count: 2,
      required: 1,
      line: "2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE.",
    },
    {
      count: 2,
      required: 2,
      line: "2 userConfig options not yet set (2 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE.",
    },
  ]) {
    test(`D-PO3-02: names ${count} unset with ${required} required`, () => {
      // arrange
      const unset = { count, required };

      // act
      const actual = unsetOptionsLine("demo@fixtures", unset, []);

      // assert
      assert.strictEqual(actual, line);
    });
  }
});

for (const { label, unread, files } of [
  {
    label: "the secrets file",
    unread: ["claude-plugins.secrets.json"],
    files: "claude-plugins.secrets.json",
  },
  {
    label: "both files",
    unread: ["claude-plugins.json", "claude-plugins.secrets.json"],
    files: "claude-plugins.json and claude-plugins.secrets.json",
  },
] as const) {
  const step =
    `correct the user's ${files} first, and then ` +
    "run /claude:plugin configure demo@fixtures KEY=VALUE.";

  test(`D-PO4-02: the line about unset options says to correct ${label} before configure`, () => {
    // act
    const line = unsetOptionsLine("demo@fixtures", { count: 1, required: 0 }, unread);

    // assert
    assert.strictEqual(line, `1 userConfig option not yet set -- ${step}`);
  });

  test(`D-PO4-02: a save that was refused or applied in part says to correct ${label} before configure`, () => {
    // arrange
    const refusal = { scope: "user", reason: "unreadable", sentences: [] } as const;

    // act
    const lines = (["refused", "partial"] as const).map((kind) =>
      configSaveLines("demo@fixtures", { kind, ...refusal }, true, unread),
    );

    // assert
    assert.deepStrictEqual(lines, [
      [`--config was not applied, so no option value was saved. To save the values, ${step}`],
      [`--config was applied in part. To save the rest, ${step}`],
    ]);
  });
}

describe("configSaveLines", () => {
  const NOT_APPLIED =
    "--config was not applied, so no option value was saved. " +
    "To save the values, run /claude:plugin configure demo@fixtures KEY=VALUE.";
  const PENDING_HINT = "Run /claude:plugin pending to see why.";
  const savedScope = (scope: Scope, enabled: boolean): SavedScope => ({
    scope,
    version: "1.0.0",
    enabled,
    synced: enabled,
  });

  for (const { label, scopes, needsReload, line } of [
    {
      label: "without a reload when the result asks for one",
      scopes: [savedScope("user", true)],
      needsReload: true,
      line: "Configuration saved.",
    },
    {
      label: "with the reload that an enabled plugin of one scope waits for",
      scopes: [savedScope("user", false), savedScope("project", true)],
      needsReload: false,
      line: "Configuration saved. Run /reload to use the new values.",
    },
    {
      label: "without a reload for a plugin that is disabled",
      scopes: [savedScope("user", false)],
      needsReload: false,
      line: "Configuration saved.",
    },
  ]) {
    test(`D-PO3-03: names a save ${label}`, () => {
      // act
      const lines = configSaveLines(
        "demo@fixtures",
        { kind: "saved", scopes, notices: [] },
        needsReload,
        [],
      );

      // assert
      assert.deepStrictEqual(lines, [line]);
    });
  }

  test("D-PO3-03: says after a save which servers could not follow, and why", () => {
    // arrange
    const failure = { reason: "lock held", error: new Error("The lock is held.") } as const;
    const scopes = [
      { ...savedScope("user", true), synced: false, failure },
      savedScope("project", true),
    ];

    // act
    const lines = configSaveLines(
      "demo@fixtures",
      { kind: "saved", scopes, notices: [] },
      true,
      [],
    );

    // assert
    assert.deepStrictEqual(lines, [
      "Configuration saved.",
      "The option values are saved, but the user-scope mcp-adapter.json could not be " +
        "brought up to date. Run /reload to try again.",
      "The lock is held.",
    ]);
  });

  test("D-PO4-03: says that --config was applied in part, and gives every sentence", () => {
    // act
    const lines = configSaveLines(
      "demo@fixtures",
      {
        kind: "partial",
        scope: "user",
        reason: "unreadable",
        sentences: ["First sentence.", "Second sentence."],
      },
      true,
      [],
    );

    // assert
    assert.deepStrictEqual(lines, [
      "--config was applied in part. " +
        "To save the rest, run /claude:plugin configure demo@fixtures KEY=VALUE.",
      "First sentence.",
      "Second sentence.",
    ]);
  });

  for (const { label, answer, reasons } of [
    {
      label: "every sentence of a refusal",
      answer: {
        kind: "refused",
        scope: "user",
        reason: "invalid options",
        sentences: ["First sentence.", "Second sentence."],
      },
      reasons: ["First sentence.", "Second sentence."],
    },
    {
      label: "each config file that cannot be read, and no other",
      answer: {
        kind: "not-written",
        refusal: {
          kind: "invalid",
          files: [
            {
              scope: "user",
              layer: "base",
              filePath: "/agent/claude-plugins.json",
              result: { status: "invalid", filePath: "/agent/claude-plugins.json", error: "x" },
            },
            {
              scope: "user",
              layer: "local",
              filePath: "/agent/claude-plugins.local.json",
              result: { status: "absent" },
            },
          ],
        },
      },
      reasons: [
        `The config file claude-plugins.json of the user scope cannot be read. ${PENDING_HINT}`,
      ],
    },
    {
      label: "a record that cannot be read",
      answer: {
        kind: "not-written",
        refusal: { kind: "state-unreadable", error: new Error("broken") },
      },
      reasons: [`The config file state.json of the user scope cannot be read. ${PENDING_HINT}`],
    },
    {
      label: "a missing base config",
      answer: { kind: "not-written", refusal: { kind: "base-config-missing" } },
      reasons: [composeMissingBaseConfigCause("user")],
    },
  ] satisfies readonly {
    label: string;
    answer: OptionSaveAnswer;
    reasons: readonly string[];
  }[]) {
    test(`D-PO3-03: says that nothing was saved, and then ${label}`, () => {
      // act
      const lines = configSaveLines("demo@fixtures", answer, true, []);

      // assert
      assert.deepStrictEqual(lines, [NOT_APPLIED, ...reasons]);
    });
  }
});

describe("configSaveReason", () => {
  const scope = { scope: "user", version: "1.0.0", enabled: true, synced: true } as const;
  for (const { label, answer, reason } of [
    {
      label: "no reason for a save that every scope followed",
      answer: { kind: "saved", scopes: [scope], notices: [] },
      reason: undefined,
    },
    {
      label: "the reason of the scope whose servers could not follow",
      answer: {
        kind: "saved",
        scopes: [
          scope,
          {
            ...scope,
            scope: "project",
            synced: false,
            failure: { reason: "lock held", error: new Error("held") },
          },
        ],
        notices: [],
      },
      reason: "lock held",
    },
    {
      label: "the reason of a refusal",
      answer: { kind: "refused", scope: "user", reason: "invalid options", sentences: [] },
      reason: "invalid options",
    },
    {
      label: "the reason of a save that stopped halfway",
      answer: { kind: "partial", scope: "user", reason: "lock held", sentences: [] },
      reason: "lock held",
    },
    {
      label: "unreadable for a write that did not run",
      answer: { kind: "not-written", refusal: { kind: "base-config-missing" } },
      reason: "unreadable",
    },
  ] satisfies readonly {
    label: string;
    answer: OptionSaveAnswer;
    reason: ContentReason | undefined;
  }[]) {
    test(`D-PO3-03: gives ${label}`, () => {
      // act
      const actual = configSaveReason(answer);

      // assert
      assert.strictEqual(actual, reason);
    });
  }
});

describe("withConfigSaveReason", () => {
  const installed = {
    status: "installed",
    name: "demo",
    dependencies: [],
    severity: "info",
    needsReload: true,
  } as const satisfies InstallMsg;
  const failed = {
    status: "failed",
    name: "demo",
    reasons: ["already installed"],
    severity: "error",
    needsReload: false,
  } as const satisfies InstallMsg;

  for (const { label, row, reason, expected } of [
    { label: "leaves a row without a reason as it is", row: installed, expected: installed },
    {
      label: "makes a row without reasons a warning",
      row: installed,
      reason: "lock held",
      expected: { ...installed, reasons: ["lock held"], severity: "warning" },
    },
    {
      label: "puts the reason last and keeps an error",
      row: failed,
      reason: "invalid options",
      expected: { ...failed, reasons: ["already installed", "invalid options"] },
    },
  ] satisfies readonly {
    label: string;
    row: InstallMsg;
    reason?: ContentReason;
    expected: InstallMsg;
  }[]) {
    test(`D-PO3-03: ${label}`, () => {
      // act
      const actual = withConfigSaveReason(row, reason);

      // assert
      assert.deepStrictEqual(actual, expected);
    });
  }
});

describe("classifyInstallFailure", () => {
  test("preserves an Error instance in the collapsed failure outcome", () => {
    // arrange
    const failure = new PluginShapeError({
      kind: "not-in-manifest",
      plugin: "helper",
      marketplace: "official",
    });

    // act
    const outcome = classifyInstallFailure(failure, "formatted cause");

    // assert
    assert.deepStrictEqual(outcome, {
      status: "failed",
      error: failure,
      cause: "formatted cause",
    });
  });

  test("REC-06: carries the rollback partials of the failed install", () => {
    // arrange
    const failure = new Error("failed to stage skill a-fmt: EACCES");
    const partials = [{ phase: "skills" as const, msg: "EACCES removing a-fmt" }];

    // act
    const outcome = classifyInstallFailure(failure, "formatted cause", partials);

    // assert
    assert.deepStrictEqual(outcome, {
      status: "failed",
      error: failure,
      cause: "formatted cause",
      rollbackPartials: partials,
    });
  });

  test("wraps a non-Error input with the formatted cause", () => {
    // arrange
    const failure = { code: "opaque" };

    // act
    const outcome = classifyInstallFailure(failure, "formatted opaque failure");

    // assert
    assert.deepStrictEqual(outcome, {
      status: "failed",
      error: new Error("formatted opaque failure"),
      cause: "formatted opaque failure",
    });
  });
});

test("INSTALL_CONTEXT declares complete row policies", () => {
  // arrange
  const expectedPolicies = {
    installed: { markers: true, contentReasons: true },
    "partially-installed": { markers: true, contentReasons: true },
    failed: { markers: false, contentReasons: true },
    unavailable: { markers: false, contentReasons: true },
    "partially-available": { markers: false, contentReasons: true },
    disabled: { markers: false, contentReasons: true },
  };

  // act
  const policies = INSTALL_CONTEXT.rowPolicies;

  // assert
  assert.deepStrictEqual(policies, expectedPolicies);
});
