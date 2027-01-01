import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  isScopeBearingListRow,
  pluginScopeOrFallback,
  pluginVersion,
  type AsyncRewakeSummarySurface,
  type BackgroundUpdateSurface,
  type CloneNoteKind,
  type CloneTransportNote,
  type ContentReason,
  type CascadeNotificationMessage,
  type DiagnosticSurface,
  type ForkResultSurface,
  type HookNoticeSurface,
  type HookSurface,
  type LoadSurface,
  type MarketplaceNotificationMessage,
  type MarketplaceStatus,
  type McpOptionBlockedNotice,
  type McpOptionBlockedReason,
  type NotificationMessage,
  type PluginAvailableMessage,
  type PluginConfiguredMessage,
  type PluginDisabledMessage,
  type PluginFailedMessage,
  type PluginInfoRow,
  type PluginInstalledMessage,
  type PluginManualRecoveryMessage,
  type PluginNotificationMessage,
  type PluginPartiallyInstalledMessage,
  type PluginPartiallyUpgradableMessage,
  type PluginOptionsSurface,
  type PluginOptionState,
  type PluginPathSkippedSurface,
  type PluginReinstalledMessage,
  type PluginRemoteMessage,
  type PluginSkippedMessage,
  type PluginUninstallSkippedMessage,
  type PluginUpdatedMessage,
  type PluginUpdateSkippedMessage,
  type PluginStatus,
  type RawSurface,
  type Reason,
  type ReconcileAbortedSurface,
  type ReconcilePendingEmptyMessage,
  type ReloadStartedSurface,
  type RetainedWorkflowStaging,
  type ScopeRootsRefusedSurface,
  type ScopeRootsSharedSurface,
  type Severity,
  type StateGenerationRefusedSurface,
  type StateGenerationSkippedSurface,
  type StatusToken,
  type StopOverrideCapSurface,
  type UsageErrorSurface,
  type UsageInfoSurface,
  type VersionCommits,
  type WithPlugins,
  type WorkflowFolderSharedSurface,
} from "../../extensions/pi-claude-marketplace/shared/notification-types.ts";

import type { Scope } from "../../extensions/pi-claude-marketplace/shared/types.ts";

void ({ name: "staging" } satisfies RetainedWorkflowStaging);
void ({ name: "staging", envelopeCount: 0 } satisfies RetainedWorkflowStaging);
void ({
  marketplaces: [],
  retainedWorkflows: [{ name: "staging" }],
} satisfies CascadeNotificationMessage);
void ({
  kind: "reconcile-pending-empty",
  command: "pending",
  retainedWorkflows: [{ name: "staging", envelopeCount: 1 }],
} satisfies ReconcilePendingEmptyMessage);
// @ts-expect-error D-08 / D-14: a pending empty message names the command that found nothing.
void ({ kind: "reconcile-pending-empty" } satisfies ReconcilePendingEmptyMessage);
void ({
  marketplaces: [],
  unsetOptions: { count: 2, required: 1 },
} satisfies CascadeNotificationMessage);
// @ts-expect-error D-PO3-02: the count of unset options names the required ones too.
void ({ marketplaces: [], unsetOptions: { count: 2 } } satisfies CascadeNotificationMessage);
// @ts-expect-error retained workflow observations carry facts, not formatted lines.
void ({ marketplaces: [], retainedWorkflows: ["staging"] } satisfies CascadeNotificationMessage);
void ({
  kind: "reconcile-pending-empty",
  command: "pending",
  // @ts-expect-error pending empty observations carry facts, not formatted lines.
  retainedWorkflows: ["staging"],
} satisfies ReconcilePendingEmptyMessage);
// @ts-expect-error an unobserved count is absent, never null.
void ({ name: "staging", envelopeCount: null } satisfies RetainedWorkflowStaging);
// @ts-expect-error cascade observations cannot be null.
void ({ marketplaces: [], retainedWorkflows: null } satisfies CascadeNotificationMessage);
void ({
  kind: "reconcile-pending-empty",
  command: "pending",
  // @ts-expect-error pending empty observations cannot be null.
  retainedWorkflows: null,
} satisfies ReconcilePendingEmptyMessage);

/**
 * The four closed vocabularies are declared privately by their owner and reach
 * this file only as the literal unions `Reason`, `StatusToken`, `PluginStatus`
 * and `MarketplaceStatus`. The lists below are this file's OWN hand-written
 * copies -- independent literals, never derived from the owner -- and the
 * `IsExact` proofs under them run BOTH directions. A one-sided
 * `satisfies readonly Reason[]` would accept a list missing half the members,
 * so it cannot prove no expansion and is not used here.
 */
type IsExact<Actual, Expected> = [Actual] extends [Expected]
  ? [Expected] extends [Actual]
    ? true
    : false
  : false;

const EXPECTED_REASONS = [
  "up-to-date",
  "not found",
  "already installed",
  "not installed",
  "not in manifest",
  "invalid manifest",
  "no longer installable",
  "unsupported source",
  "unsupported component",
  "unsupported hooks",
  "lsp",
  "requires pi-subagents",
  "requires pi-mcp-adapter",
  "rollback partial",
  "unreadable",
  "unparseable",
  "unreadable manifest",
  "source mismatch",
  "plugins remain",
  "concurrently uninstalled",
  "concurrently updated",
  "stale clone",
  "duplicate name",
  "lock held",
  "already autoupdate",
  "already no autoupdate",
  "already enabled",
  "already disabled",
  "permission denied",
  "source missing",
  "network unreachable",
  "marketplace not added",
  "marketplace not added to user scope",
  "marketplace not added to project scope",
  "orphan rewake",
  "authentication required",
  "dangling reference",
  "malformed mcp",
  "malformed skill",
  "malformed command",
  "installs disabled",
  "marketplace in user scope",
  "marketplace in project scope",
  "data kept",
  "no matching version",
  "version conflict",
  "constraint too complex",
  "invalid version constraint",
  "dependency marketplace not added",
  "dependency cycle",
  "dependency failed",
  "dependency promoted",
  "dependency pruned",
  "dependency unsatisfied",
  "dependency version unsatisfied",
  "dependents unsatisfied",
  "dependency current copy",
  "dependency enabled",
  "dependents remain",
  "dependency installed",
  "dependents constrain",
  "cross-marketplace",
  "stale workflow command",
  "requires pi-dynamic-workflows",
  "components now supported",
  "unsupported mcp",
  "marketplace in local layer only",
  "marketplace in base layer only",
  "plugin in local layer only",
  "plugin in base layer only",
  "already installed in base layer",
  "already installed in local layer",
  "still installed in base layer",
  "still installed in local layer",
  "disabled in local layer",
  "enabled in local layer",
  "network error",
  "already added",
  "requires mcp",
  "requires builtin mcp",
  "git missing",
  "hook type mismatch",
  "hook matcher mismatch",
  "workflow folder shared",
  "workflow name taken",
  "workflow kept",
  // D-CPL5-09
  "removed from marketplace",
  "renamed",
  "invalid options",
  "requires config",
] as const;

const EXPECTED_STATUS_TOKENS = [
  "installed",
  "updated",
  "reinstalled",
  "uninstalled",
  "added",
  "removed",
  "available",
  "unavailable",
  "upgradable",
  "skipped",
  "failed",
  "rollback failed",
  "manual recovery",
  "no marketplaces",
  "no plugins",
  "will install",
  "will uninstall",
  "will enable",
  "will disable",
  "will update",
  "will add",
  "will remove",
  "disabled",
  "partially-installed",
  "partially-upgradable",
  "partially-available",
  "remote",
  "configured",
] as const;

const EXPECTED_PLUGIN_STATUSES = [
  "installed",
  "updated",
  "reinstalled",
  "uninstalled",
  "available",
  "unavailable",
  "upgradable",
  "failed",
  "skipped",
  "manual recovery",
  "will install",
  "will uninstall",
  "will enable",
  "will disable",
  "will update",
  "disabled",
  "partially-installed",
  "partially-upgradable",
  "partially-available",
  "remote",
  "configured",
] as const;

const EXPECTED_MARKETPLACE_STATUSES = [
  "added",
  "removed",
  "updated",
  "failed",
  "autoupdate enabled",
  "autoupdate disabled",
  "skipped",
  "will add",
  "will remove",
] as const;

// The row union's statuses are exactly the plugin statuses. A switch naming all
// twenty would exceed the cyclomatic ceiling, so the proof is type-level.
void (true satisfies IsExact<
  PluginNotificationMessage["status"],
  (typeof EXPECTED_PLUGIN_STATUSES)[number]
>);

function marketplaceStatusIsExhaustive(message: MarketplaceNotificationMessage): string {
  switch (message.status) {
    case "added":
    case "removed":
    case "updated":
    case "failed":
    case "autoupdate enabled":
    case "autoupdate disabled":
    case "skipped":
    case "will add":
    case "will remove":
      return message.status;
    case undefined:
      return "list";
  }
}

function notificationKindIsExhaustive(message: NotificationMessage): string {
  switch (message.kind) {
    case "cascade":
    case undefined:
      return "cascade";
    case "marketplace-info":
    case "plugin-info":
    case "marketplace-info-cascade":
    case "plugin-info-cascade":
    case "marketplace-not-added":
    case "reconcile-pending-empty":
    case "prune-empty":
    case "prune-committed-warning":
    case "reconcile-applied-cascade":
    case "plugin-search":
      return message.kind;
  }

  const exhaustive: never = message;
  return exhaustive;
}

const installedMessage = {
  status: "installed",
  name: "alpha",
  dependencies: [],
  severity: "info",
  needsReload: true,
} satisfies PluginInstalledMessage;

const skippedMessage = {
  status: "skipped",
  name: "alpha",
  reasons: ["up-to-date"],
} satisfies PluginSkippedMessage;

const contentReason: ContentReason = "marketplace in user scope";
const crossMarketplaceReason: ContentReason = "cross-marketplace";
const severity: Severity = "warning";

void marketplaceStatusIsExhaustive;
void notificationKindIsExhaustive;
void ({
  componentNames: { from: "old", to: "new" },
  status: "updated",
  name: "ghp",
  from: "1.0.0",
  to: "1.0.0",
  commits: { from: "a".repeat(40), to: "b".repeat(40) },
  dependencies: [],
  severity: "info",
  needsReload: true,
} satisfies PluginUpdatedMessage);
// D-10-13: an updated and a reinstalled row may carry the constraint disclosure as their cause.
void ({
  status: "updated",
  name: "lib",
  from: "1.0.0",
  to: "1.1.0",
  dependencies: [],
  cause: new Error('constrained to the combined range (^1.0.0) -- required by "app@tools"'),
  severity: "info",
  needsReload: true,
} satisfies PluginUpdatedMessage);
void ({
  status: "reinstalled",
  name: "lib",
  version: "1.0.0",
  dependencies: [],
  cause: new Error('constrained to the combined range (^1.0.0) -- required by "app@tools"'),
  severity: "info",
  needsReload: true,
} satisfies PluginReinstalledMessage);
// @ts-expect-error UPR-02: the commits travel together, so one side alone is no VersionCommits
void ({ from: "a".repeat(40) } satisfies VersionCommits);
// D-PO1-07: a configured row states its severity and its reload need, and may carry one cause.
void ({
  status: "configured",
  name: "demo",
  version: "1.0.0",
  scope: "user",
  reasons: ["unreadable"],
  cause: new Error("mcp-adapter.json cannot be read"),
  severity: "warning",
  needsReload: true,
} satisfies PluginConfiguredMessage);
void ({
  status: "configured",
  name: "demo",
  severity: "info",
  // @ts-expect-error D-PO1-07: a configured row without its reload need is refused
} satisfies PluginConfiguredMessage);
// UPR-03: the three rows that can show a move carry `from` and `commits` beside `version`.
void ({
  status: "reinstalled",
  name: "ghp",
  version: "1.1.0",
  from: "1.0.0",
  dependencies: [],
  severity: "info",
  needsReload: true,
} satisfies PluginReinstalledMessage);
void ({
  status: "partially-installed",
  name: "ghp",
  version: "1.0.0",
  from: "1.0.0",
  commits: { from: "a".repeat(40), to: "b".repeat(40) },
  reasons: ["unsupported component"],
} satisfies PluginPartiallyInstalledMessage);
void ({
  status: "failed",
  name: "ghp",
  version: "1.1.0",
  from: "1.0.0",
  reasons: ["lock held"],
  severity: "error",
} satisfies PluginFailedMessage);
// D-SG-22, IN-A-02: the clone note kinds are upstream's three transport lines and the http line.
void (true satisfies IsExact<
  CloneNoteKind,
  "via-ssh" | "via-https" | "via-http" | "ssh-not-configured"
>);
// D-SG-22: a marketplace block and each row a GitHub clone produces carry a clone note.
void ({
  name: "tools",
  scope: "user",
  status: "added",
  plugins: [],
  clone: {
    note: "via-ssh",
    url: "git@github.com:acme/tools.git",
    retries: ["https://github.com/acme/tools.git"],
  },
} satisfies MarketplaceNotificationMessage);
void ({
  ...installedMessage,
  clone: { note: "ssh-not-configured", url: "https://github.com/acme/ghp.git" },
} satisfies PluginInstalledMessage);
void ({
  status: "failed",
  name: "ghp",
  reasons: ["authentication required"],
  severity: "error",
  clone: { note: "via-https", url: "https://github.com/acme/ghp.git" },
} satisfies PluginFailedMessage);
void ({
  status: "available",
  displayName: "Label",
  name: "ghp",
  clone: { note: "via-https", url: "https://github.com/acme/ghp.git" },
} satisfies PluginAvailableMessage);
// D-SG-22: an info row carries the note of the clone an info --fetch ran.
void ({
  status: "remote",
  name: "ghp",
  displayName: "Alpha",
  author: { name: "Ann" },
  homepage: "https://example.org/",
  repository: "https://example.org/src",
  license: "MIT",
  keywords: ["lint"],
  category: "tools",
  tags: ["beta"],
  componentsResolved: false,
  clone: { note: "via-https", url: "https://github.com/acme/ghp.git" },
} satisfies PluginInfoRow);
void ({
  status: "installed",
  name: "alpha",
  componentsResolved: true,
  componentPrefix: "kit",
  components: {},
} satisfies PluginInfoRow);
void ({
  ...skippedMessage,
  // @ts-expect-error D-SG-22: a skipped row ran no clone, so it carries no clone note
  clone: { note: "via-https", url: "https://github.com/acme/ghp.git" },
} satisfies PluginSkippedMessage);
// D-SG-22: the update and reinstall skipped row, the partially-upgradable row,
// the manual recovery row, and the disabled row can follow a clone.
void ({
  ...skippedMessage,
  clone: { note: "via-ssh", url: "git@github.com:acme/ghp.git" },
} satisfies PluginUpdateSkippedMessage);
void ({
  status: "partially-upgradable",
  name: "ghp",
  reasons: ["unsupported component"],
  clone: { note: "via-https", url: "https://github.com/acme/ghp.git" },
} satisfies PluginPartiallyUpgradableMessage);
void ({
  status: "manual recovery",
  name: "ghp",
  reasons: ["rollback partial"],
  clone: { note: "via-http", url: "http://github.com/acme/ghp.git" },
} satisfies PluginManualRecoveryMessage);
void ({
  status: "disabled",
  name: "ghp",
  severity: "warning",
  needsReload: false,
  clone: { note: "ssh-not-configured", url: "https://github.com/acme/ghp.git" },
} satisfies PluginDisabledMessage);
void ({
  status: "remote",
  name: "ghp",
  // @ts-expect-error D-SG-22: a remote row is read after no clone, so it carries no clone note
  clone: { note: "via-https", url: "https://github.com/acme/ghp.git" },
} satisfies PluginRemoteMessage);
void ({
  // @ts-expect-error D-SG-22: a clone note kind outside the closed set is no CloneTransportNote
  note: "via-git",
  url: "https://github.com/acme/ghp.git",
} satisfies CloneTransportNote);
void ({ kind: "prune-empty", scope: "user" } satisfies NotificationMessage);
// @ts-expect-error a prune empty result must name its selected scope
void ({ kind: "prune-empty" } satisfies NotificationMessage);
void ({
  kind: "prune-committed-warning",
  scope: "project",
  cause: new Error("release failed"),
} satisfies NotificationMessage);
// @ts-expect-error a committed prune warning must carry its failure cause
void ({ kind: "prune-committed-warning", scope: "project" } satisfies NotificationMessage);
void ({ kind: "reconcile-aborted", cause: new Error("boom") } satisfies ReconcileAbortedSurface);
void ({ kind: "reconcile-aborted", cause: "boom" } satisfies ReconcileAbortedSurface);
void ({ kind: "reconcile-aborted", cause: undefined } satisfies ReconcileAbortedSurface);
void ({
  kind: "plugin-path-skipped",
  scope: "project",
  reason: "schema unsupported",
} satisfies PluginPathSkippedSurface);
// @ts-expect-error D-01: a load surface is not a NotificationMessage
void ({ kind: "reconcile-aborted", cause: "boom" } satisfies NotificationMessage);
void ({
  kind: "background-update",
  plugins: [{ name: "alpha", marketplace: "tools", scope: "user", toVersion: "1.1.0" }],
} satisfies BackgroundUpdateSurface);
void ({
  kind: "background-update",
  plugins: [{ name: "alpha", marketplace: "tools", scope: "project", toVersion: "1.1.0" }],
} satisfies LoadSurface);
void ({
  kind: "background-update",
  // @ts-expect-error D-PL8-10: an updated install names the version it moved to
  plugins: [{ name: "alpha", marketplace: "tools", scope: "user", fromVersion: "1.0.0" }],
} satisfies BackgroundUpdateSurface);
void ({
  kind: "plugin-path-skipped",
  // @ts-expect-error a skipped scope is only user or project
  scope: "local",
  reason: "schema unsupported",
} satisfies PluginPathSkippedSurface);
void ({
  kind: "usage-error",
  message: "Unknown plugin",
  usage: "Usage: x",
} satisfies UsageErrorSurface);
void ({ kind: "usage-info", usage: "Usage: x" } satisfies UsageInfoSurface);
// @ts-expect-error a usage error carries its usage block
void ({ kind: "usage-error", message: "Unknown plugin" } satisfies UsageErrorSurface);
// @ts-expect-error D-01: a usage surface is not a NotificationMessage
void ({ kind: "usage-info", usage: "Usage: x" } satisfies NotificationMessage);
const blockedServer = {
  kind: "option-blocked",
  scope: "user",
  file: "mcp-adapter.json",
  plugin: "demo",
  marketplace: "tools",
  server: "srv",
  names: ["token"],
} as const;
void ({
  unreadable: true,
  refused: true,
  "too-long": true,
  unset: true,
  "home-path": true,
} satisfies Record<McpOptionBlockedReason, true>);
// @ts-expect-error D-PO5-01: a server gets a saved secret in each field, so none waits for it
void ({ ...blockedServer, reason: "secret" } satisfies McpOptionBlockedNotice);
void ({
  ...blockedServer,
  reason: "unset",
  // @ts-expect-error D-PO4-04: no member tells which keys are secrets
  sensitive: ["token"],
} satisfies McpOptionBlockedNotice);
void ({
  ...blockedServer,
  reason: "unset",
  // @ts-expect-error D-PO4-05: a notice has no member for a value
  values: ["marked"],
} satisfies McpOptionBlockedNotice);
const optionIdentity = { key: "url", title: "Server URL", required: true, sensitive: false };
void ({ ...optionIdentity, state: "not-set" } satisfies PluginOptionState);
void ({ ...optionIdentity, state: "not-usable", reason: "url" } satisfies PluginOptionState);
// @ts-expect-error D-PO3-05: a value that does not fit carries its reason
void ({ ...optionIdentity, state: "not-usable" } satisfies PluginOptionState);
void ({
  ...optionIdentity,
  state: "unreadable",
  reason: "claude-plugins.json cannot be read",
} satisfies PluginOptionState);
void ({
  kind: "plugin-options",
  plugin: "demo@tools",
  unread: ["claude-plugins.secrets.json"],
  lists: [{ scopes: ["user"], options: [{ ...optionIdentity, state: "set" }] }],
} satisfies PluginOptionsSurface);
// @ts-expect-error D-PO4-02: a list names the files that cannot be read, also none
void ({ kind: "plugin-options", plugin: "demo@tools", lists: [] } satisfies PluginOptionsSurface);
void ({
  kind: "plugin-options",
  plugins: [{ plugin: "demo@tools", lists: [{ scopes: ["project"], options: [] }] }],
  unread: [],
} satisfies PluginOptionsSurface);
void ({
  kind: "plugin-options",
  // @ts-expect-error A group always identifies the plugin whose lists follow.
  plugins: [{ lists: [] }],
  unread: [],
} satisfies PluginOptionsSurface);
// @ts-expect-error D-PO1-09: an option has no member for its value
void ({ ...optionIdentity, state: "set", value: "marked" } satisfies PluginOptionState);
void ({
  status: "installed",
  name: "demo",
  componentsResolved: true,
  components: {},
  options: [{ ...optionIdentity, state: "set" }],
} satisfies PluginInfoRow);
void ({
  status: "installed",
  name: "demo",
  componentsResolved: true,
  components: {},
  // @ts-expect-error D-PO1-09: an option of an info row has no member for its value
  options: [{ ...optionIdentity, state: "set", value: "marked" }],
} satisfies PluginInfoRow);
void ({ kind: "diagnostic", header: "Warnings", lines: ["first"] } satisfies DiagnosticSurface);
void ({ kind: "diagnostic", header: "Warnings", lines: [] } satisfies DiagnosticSurface);
void ({
  kind: "diagnostic",
  header: "Warnings",
  // @ts-expect-error RAWS-02 / D-05: diagnostic lines are data, not a pre-joined block
  lines: "first\nsecond",
} satisfies DiagnosticSurface);
void ({ kind: "async-rewake-summary", summary: "ready" } satisfies AsyncRewakeSummarySurface);
void ({
  kind: "stop-override-cap",
  pluginId: "official:guard",
  cap: 8,
} satisfies StopOverrideCapSurface);
void ({ kind: "stop-override-cap", pluginId: "official:guard", cap: 8 } satisfies HookSurface);
// @ts-expect-error D-14: a hook surface is not a load surface
void ({ kind: "async-rewake-summary", summary: "ready" } satisfies LoadSurface);
void ({
  kind: "hook-notice",
  severity: "info",
  text: "UserPromptSubmit says: hi",
} satisfies HookNoticeSurface);
void ({
  kind: "hook-notice",
  severity: "info",
  text: "UserPromptSubmit says: hi",
} satisfies HookSurface);
void ({
  kind: "hook-notice",
  severity: "info",
  text: "hi",
  // @ts-expect-error The bridge puts the label in the text.
  label: "UserPromptSubmit",
} satisfies HookNoticeSurface);
void ({
  // @ts-expect-error D-14: a hook notice is not a load surface
  kind: "hook-notice",
  severity: "info",
  text: "UserPromptSubmit says: hi",
} satisfies LoadSurface);
// FMRUN-04: a print-mode fork result carries the typed token and its text.
void ({ kind: "fork-result", name: "/skill:demo-fork", text: "Done." } satisfies ForkResultSurface);
void ({ kind: "fork-result", name: "/skill:demo-fork", text: "Done." } satisfies RawSurface);
// @ts-expect-error FMRUN-04: a fork result names the typed token it belongs to
void ({ kind: "fork-result", text: "Done." } satisfies ForkResultSurface);
// @ts-expect-error FMRUN-04: a fork result is no hook surface
void ({ kind: "fork-result", name: "/skill:demo-fork", text: "Done." } satisfies HookSurface);
// RELOADCMD-D1: the reload outcome carries no field beyond its kind.
void ({ kind: "reload-started" } satisfies ReloadStartedSurface);
// @ts-expect-error RELOADCMD-D1: the reload outcome reports no counts
void ({ kind: "reload-started", plugins: 1 } satisfies ReloadStartedSurface);
// GEN-02: the load warning names the skipped scope and the generation it found.
void ({
  kind: "state-generation-skipped",
  scope: "user",
  found: "3",
} satisfies StateGenerationSkippedSurface);
void ({ kind: "state-generation-skipped", scope: "project", found: "none" } satisfies LoadSurface);
void ({
  kind: "state-generation-skipped",
  scope: "user",
  found: "3",
  // @ts-expect-error GEN-02: the warning carries no text read from the file
  reason: "unreadable",
} satisfies StateGenerationSkippedSurface);
// GEN-03: the refusal is a command outcome, not a load surface.
void ({
  kind: "state-generation-refused",
  scope: "project",
  found: "unknown",
} satisfies StateGenerationRefusedSurface);
void ({ kind: "state-generation-refused", scope: "user", found: "3" } satisfies RawSurface);
// @ts-expect-error GEN-03: a refusal is not a load surface
void ({ kind: "state-generation-refused", scope: "user", found: "3" } satisfies LoadSurface);
void ({
  kind: "state-generation-refused",
  scope: "user",
  found: "3",
  // @ts-expect-error GEN-03: the refusal carries no text read from the file
  reason: "unreadable",
} satisfies StateGenerationRefusedSurface);
// ISO-03: the scope-roots refusal is a command outcome that names the relation only.
void ({ kind: "scope-roots-refused", relation: "shared" } satisfies ScopeRootsRefusedSurface);
void ({ kind: "scope-roots-refused", relation: "uncertain" } satisfies RawSurface);
// @ts-expect-error ISO-03: a refusal is not a load surface
void ({ kind: "scope-roots-refused", relation: "shared" } satisfies LoadSurface);
void ({
  kind: "scope-roots-refused",
  // @ts-expect-error ISO-03: the relation is closed to shared and uncertain
  relation: "distinct",
} satisfies ScopeRootsRefusedSurface);
void ({
  kind: "scope-roots-refused",
  relation: "shared",
  // @ts-expect-error ISO-03 / D-SI-01: the refusal carries no path
  path: "/home/user/project/.pi",
} satisfies ScopeRootsRefusedSurface);
// ISO-01: the shared-store warning has no fixed origin, so it is no load surface.
void ({ kind: "scope-roots-shared", relation: "uncertain" } satisfies ScopeRootsSharedSurface);
void ({ kind: "scope-roots-shared", relation: "shared" } satisfies RawSurface);
// @ts-expect-error ISO-01 / D-14: the warning belongs to no fixed-origin group
void ({ kind: "scope-roots-shared", relation: "shared" } satisfies LoadSurface);
void ({
  kind: "scope-roots-shared",
  relation: "shared",
  // @ts-expect-error ISO-01 / D-SI-01: the warning carries no path
  agentDir: "/home/user/project/.pi",
} satisfies ScopeRootsSharedSurface);
// WISO-05 / D-SI-02: the workflow folder warning names plugin ids and the relation only.
void ({
  kind: "workflow-folder-shared",
  relation: "shared",
  plugins: ["a@m", "b@m"],
} satisfies WorkflowFolderSharedSurface);
void ({ kind: "workflow-folder-shared", relation: "uncertain", plugins: [] } satisfies RawSurface);
// @ts-expect-error WISO-05 / D-14: the warning belongs to no fixed-origin group
void ({ kind: "workflow-folder-shared", relation: "shared", plugins: [] } satisfies LoadSurface);
void ({
  kind: "workflow-folder-shared",
  // @ts-expect-error WISO-05: the relation is closed to shared and uncertain
  relation: "distinct",
  plugins: [],
} satisfies WorkflowFolderSharedSurface);
void ({
  kind: "workflow-folder-shared",
  relation: "shared",
  plugins: [],
  // @ts-expect-error WISO-05 / D-SI-02: the warning carries no path
  path: "/home/user/project/.pi/workflows",
} satisfies WorkflowFolderSharedSurface);
void ({
  kind: "stop-override-cap",
  pluginId: "official:guard",
  // @ts-expect-error D-07: the cap is a number, not text
  cap: "8",
} satisfies StopOverrideCapSurface);
void installedMessage;
void skippedMessage;
void contentReason;
void crossMarketplaceReason;
void severity;

void ({
  status: "installed",
  name: "alpha",
  dependencies: [],
  severity: "info",
  // @ts-expect-error transition messages require needsReload
} satisfies PluginInstalledMessage);

void ({
  status: "skipped",
  name: "alpha",
  // @ts-expect-error skipped messages require reasons
} satisfies PluginSkippedMessage);

// UPDT-02 / D-10-11 / LAYER-05: only the update and uninstall skipped rows
// carry a cause trailer. The base skipped row has no slot for one, so no other
// producer can grow a trailer on a byte-frozen row.
const updateSkippedMessage = {
  status: "skipped",
  name: "alpha",
  reasons: ["dependents constrain"],
  cause: new Error('the declared ranges admit no version in common -- required by "beta@mp"'),
} satisfies PluginUpdateSkippedMessage;
void updateSkippedMessage;

const uninstallSkippedMessage = {
  status: "skipped",
  name: "alpha",
  reasons: ["still installed in base layer"],
  cause: new Error("Run the command again without --local to uninstall it."),
} satisfies PluginUninstallSkippedMessage;
void uninstallSkippedMessage;

void ({
  status: "skipped",
  name: "alpha",
  reasons: ["up-to-date"],
  // @ts-expect-error a base skipped row structurally excludes a failure cause
  cause: new Error("boom"),
} satisfies PluginSkippedMessage);

// @ts-expect-error structural marketplace absence is not a content reason
const structuralReason: ContentReason = "marketplace not added";
void structuralReason;

interface SimpleMarketplace {
  readonly name: string;
  readonly scope: Scope;
  readonly plugins: readonly PluginNotificationMessage[];
}

void ({
  name: "official",
  scope: "user",
  plugins: [{ status: "available", name: "alpha" }],
} satisfies WithPlugins<SimpleMarketplace, PluginAvailableMessage>);

// Each public union holds EXACTLY the members its list above names. Adding a
// member to the owner's vocabulary without adding it here, or removing one,
// collapses the corresponding proof to `false` and fails the build.
void (true satisfies IsExact<Reason, (typeof EXPECTED_REASONS)[number]>);
void (true satisfies IsExact<StatusToken, (typeof EXPECTED_STATUS_TOKENS)[number]>);
void (true satisfies IsExact<PluginStatus, (typeof EXPECTED_PLUGIN_STATUSES)[number]>);
void (true satisfies IsExact<MarketplaceStatus, (typeof EXPECTED_MARKETPLACE_STATUSES)[number]>);

const VOCABULARIES: readonly {
  readonly name: string;
  readonly members: readonly string[];
}[] = [
  { name: "reason", members: EXPECTED_REASONS },
  { name: "status token", members: EXPECTED_STATUS_TOKENS },
  { name: "plugin status", members: EXPECTED_PLUGIN_STATUSES },
  { name: "marketplace status", members: EXPECTED_MARKETPLACE_STATUSES },
];

for (const { name, members } of VOCABULARIES) {
  test(`the ${name} vocabulary names every member once`, () => {
    // arrange
    const expectedDuplicates: readonly string[] = [];

    // act
    // A union deduplicates, so the proofs above cannot see a literal written
    // twice. This clause is what makes "the union holds exactly these N members"
    // a statement about N: the list is its own witness.
    const duplicates: readonly string[] = members.filter(
      (member, index) => members.indexOf(member) !== index,
    );

    // assert
    assert.deepStrictEqual(duplicates, expectedDuplicates);
  });
}

describe("isScopeBearingListRow", () => {
  for (const { name, row, expected } of [
    {
      name: "recognizes an installed list row as scope-bearing",
      row: installedMessage,
      expected: true,
    },
    {
      name: "recognizes a disabled list row as scope-bearing",
      row: {
        status: "disabled",
        name: "alpha",
        severity: "info",
        needsReload: false,
      } satisfies PluginNotificationMessage,
      expected: true,
    },
    {
      name: "D-PO1-07: recognizes a configured row as not list-scope-bearing",
      row: {
        status: "configured",
        name: "alpha",
        scope: "project",
        severity: "info",
        needsReload: true,
      } satisfies PluginNotificationMessage,
      expected: false,
    },
    {
      name: "recognizes a will-update row as not list-scope-bearing",
      row: {
        status: "will update",
        componentNames: { from: "alpha", to: "tools" },
        name: "alpha",
        from: "1.0.0",
        to: "1.1.0",
      } satisfies PluginNotificationMessage,
      expected: false,
    },
    {
      name: "recognizes an available row as not scope-bearing",
      row: { status: "available", name: "alpha" } satisfies PluginNotificationMessage,
      expected: false,
    },
    {
      name: "recognizes a failed row as not list-scope-bearing",
      row: {
        status: "failed",
        name: "alpha",
        reasons: ["not found"],
        severity: "error",
        needsReload: false,
      } satisfies PluginNotificationMessage,
      expected: false,
    },
  ] as const) {
    test(name, () => {
      // act
      const scopeBearing = isScopeBearingListRow(row);

      // assert
      assert.equal(scopeBearing, expected);
    });
  }
});

describe("pluginScopeOrFallback", () => {
  test("returns row scope when present on scope-bearing row", () => {
    // arrange
    const row = {
      status: "installed",
      name: "alpha",
      version: "1.0.0",
      dependencies: [],
      severity: "info",
      needsReload: false,
      scope: "project",
    } satisfies PluginNotificationMessage;

    // act
    const scope = pluginScopeOrFallback(row, "user");

    // assert
    assert.equal(scope, "project");
  });

  test("falls back to marketplace scope when scope absent on scope-bearing row", () => {
    // arrange
    const row = {
      status: "installed",
      name: "alpha",
      version: "1.0.0",
      dependencies: [],
      severity: "info",
      needsReload: false,
    } satisfies PluginNotificationMessage;

    // act
    const scope = pluginScopeOrFallback(row, "user");

    // assert
    assert.equal(scope, "user");
  });

  test("falls back to marketplace scope for non-scope-bearing row", () => {
    // arrange
    const row = {
      status: "available",
      name: "alpha",
    } satisfies PluginNotificationMessage;

    // act
    const scope = pluginScopeOrFallback(row, "project");

    // assert
    assert.equal(scope, "project");
  });
});

describe("pluginVersion", () => {
  const pluginVersionCases: readonly {
    readonly title: string;
    readonly row: PluginNotificationMessage;
    readonly expectedVersion: string | undefined;
  }[] = [
    {
      title: "returns the version field for an installed row",
      row: {
        status: "installed",
        name: "a",
        version: "1.0",
        dependencies: [],
        severity: "info",
        needsReload: false,
      },
      expectedVersion: "1.0",
    },
    {
      title: "returns the version field for a reinstalled row",
      row: {
        status: "reinstalled",
        name: "a",
        version: "1.0",
        dependencies: [],
        severity: "info",
        needsReload: false,
      },
      expectedVersion: "1.0",
    },
    {
      title: "returns the version field for an uninstalled row",
      row: {
        status: "uninstalled",
        name: "a",
        version: "1.0",
        severity: "info",
        needsReload: false,
      },
      expectedVersion: "1.0",
    },
    {
      title: "returns the version field for a disabled row",
      row: { status: "disabled", name: "a", version: "1.0", severity: "info", needsReload: false },
      expectedVersion: "1.0",
    },
    {
      title: "returns the version field for a configured row",
      row: {
        status: "configured",
        name: "a",
        version: "1.0",
        severity: "info",
        needsReload: false,
      },
      expectedVersion: "1.0",
    },
    {
      title: "returns the version field for an available row",
      row: { status: "available", name: "a", version: "1.0" },
      expectedVersion: "1.0",
    },
    {
      title: "returns the version field for a remote row",
      row: { status: "remote", name: "a", version: "1.0" },
      expectedVersion: "1.0",
    },
    {
      title: "returns the version field for an unavailable row",
      row: { status: "unavailable", name: "a", version: "1.0", reasons: [] },
      expectedVersion: "1.0",
    },
    {
      title: "returns the version field for a partially-available row",
      row: { status: "partially-available", name: "a", version: "1.0", reasons: [] },
      expectedVersion: "1.0",
    },
    {
      title: "returns the version field for an upgradable row",
      row: { status: "upgradable", name: "a", version: "1.0", reasons: [] },
      expectedVersion: "1.0",
    },
    {
      title: "returns the version field for a partially-installed row",
      row: {
        status: "partially-installed",
        name: "a",
        version: "1.0",
        reasons: [],
        severity: "info",
        needsReload: false,
      },
      expectedVersion: "1.0",
    },
    {
      title: "returns the version field for a partially-upgradable row",
      row: { status: "partially-upgradable", name: "a", version: "1.0", reasons: [] },
      expectedVersion: "1.0",
    },
    {
      title: "returns the version field for a failed row",
      row: { status: "failed", name: "a", version: "1.0", reasons: [], severity: "error" },
      expectedVersion: "1.0",
    },
    {
      title: "returns the version field for a skipped row",
      row: { status: "skipped", name: "a", version: "1.0", reasons: [] },
      expectedVersion: "1.0",
    },
    {
      title: "returns the target version for an updated row",
      row: {
        status: "updated",
        name: "a",
        from: "1.0",
        to: "2.0",
        dependencies: [],
        severity: "info",
        needsReload: false,
      },
      expectedVersion: "2.0",
    },
    {
      title: "returns undefined for a manual recovery row",
      row: { status: "manual recovery", name: "a", severity: "warning", reasons: [] },
      expectedVersion: undefined,
    },
    {
      title: "returns undefined for a will-install row",
      row: { status: "will install", name: "a" },
      expectedVersion: undefined,
    },
    {
      title: "returns the recorded version of a will-uninstall row",
      row: {
        status: "will uninstall",
        name: "a",
        version: "1.2.0",
        cause: new Error("catalog policy"),
      },
      expectedVersion: "1.2.0",
    },
    {
      title: "returns undefined for a will-enable row",
      row: { status: "will enable", name: "a" },
      expectedVersion: undefined,
    },
    {
      title: "returns undefined for a will-disable row",
      row: { status: "will disable", name: "a" },
      expectedVersion: undefined,
    },
    {
      title: "returns the catalog version of a will-update row",
      row: { status: "will update", name: "a", from: "1.0.0", to: "1.1.0" },
      expectedVersion: "1.1.0",
    },
  ];

  for (const { title, row, expectedVersion } of pluginVersionCases) {
    test(title, () => {
      // act
      const version = pluginVersion(row);

      // assert
      assert.equal(version, expectedVersion);
    });
  }

  test("returns undefined when version omitted on supported row", () => {
    // arrange
    const row = {
      status: "available",
      name: "alpha",
    } satisfies PluginNotificationMessage;

    // act
    const version = pluginVersion(row);

    // assert
    assert.equal(version, undefined);
  });
});
