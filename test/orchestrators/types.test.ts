import type { LedgerDegradationSignals } from "../../extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts";
import type {
  InstallPluginOutcome,
  OptionalDependencyRow,
  PluginConvergeFn,
  PluginConvergeTarget,
  PluginUpdateBase,
  PluginUpdateFailedOutcome,
  PluginUpdateFn,
  PluginUpdateOutcome,
  PluginUpdateSkippedOutcome,
  PluginUpdateUnchangedOutcome,
  PluginUpdateUpdatedOutcome,
  ReinstallFailedOutcome,
  ReinstallOutcomeBase,
  ReinstallPluginOutcome,
  ReinstallReinstalledOutcome,
  ReinstallSkippedOutcome,
  RevisionMove,
  ScopeDependencyInstallFn,
  ScopeDependencyInstallResult,
  UpdatePhaseBridge,
  UpdatePhaseFailure,
} from "../../extensions/pi-claude-marketplace/orchestrators/types.ts";

const REINSTALL_BASE = {
  marketplace: "official",
  name: "alpha",
  scope: "project",
} satisfies ReinstallOutcomeBase;

const REINSTALL_REINSTALLED_CLEAN = {
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  fromVersion: "1.0.0",
  marketplace: "official",
  name: "alpha",
  partition: "reinstalled",
  resourcesChanged: false,
  scope: "project",
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  version: "1.0.0",
} satisfies ReinstallReinstalledOutcome;

const REINSTALL_REINSTALLED_FULL = {
  engineNote: "Local folder",
  declaresAgents: true,
  declaresMcp: { kind: "mcp", runEvery: "adapter" },
  declaresWorkflows: false,
  degradedKinds: ["skill", "command"],
  discoveryWarnings: [
    { kind: "discovery", message: "skill alpha could not be read" },
    { kind: "discovery", message: "command beta could not be read" },
  ],
  fromCommit: "1111111111111111111111111111111111111111",
  fromVersion: "1.0.0",
  marketplace: "official",
  name: "alpha",
  notes: ["warning: skill alpha could not be read", "warning: command beta could not be read"],
  partition: "reinstalled",
  componentNames: { from: "alpha", to: "tools" },
  resourcesChanged: true,
  scope: "user",
  stagedAgentNames: ["alpha-agent"],
  stagedMcpServerNames: ["alpha-mcp"],
  toCommit: "2222222222222222222222222222222222222222",
  version: "2.0.0",
} satisfies ReinstallReinstalledOutcome;

const REINSTALL_SKIPPED = {
  marketplace: "official",
  name: "alpha",
  notes: [],
  partition: "skipped",
  scope: "project",
} satisfies ReinstallSkippedOutcome;
void ({ ...REINSTALL_SKIPPED, catalogNote: "Removed" } satisfies ReinstallSkippedOutcome);

const REINSTALL_FAILED_CLEAN = {
  marketplace: "official",
  name: "alpha",
  notes: [],
  partition: "failed",
  scope: "project",
} satisfies ReinstallFailedOutcome;

const REINSTALL_FAILED_FULL = {
  failureClass: "manual-recovery",
  fromCommit: "1111111111111111111111111111111111111111",
  fromVersion: "1.0.0",
  marketplace: "official",
  name: "alpha",
  notes: ["rollback left alpha-agent on disk"],
  partition: "failed",
  reasons: ["rollback partial", "permission denied"],
  scope: "user",
  toCommit: "2222222222222222222222222222222222222222",
  toVersion: "1.1.0",
} satisfies ReinstallFailedOutcome;

void REINSTALL_BASE;
void REINSTALL_REINSTALLED_FULL;
void REINSTALL_FAILED_CLEAN;
void (REINSTALL_REINSTALLED_CLEAN satisfies ReinstallPluginOutcome);
void (REINSTALL_SKIPPED satisfies ReinstallPluginOutcome);
void (REINSTALL_FAILED_FULL satisfies ReinstallPluginOutcome);

const UPDATE_PHASE_BRIDGES = {
  agents: true,
  commands: true,
  hooks: true,
  mcp: true,
  skills: true,
  workflows: true,
} satisfies Record<UpdatePhaseBridge, true>;

const UPDATE_PHASE_FAILURE = {
  msg: "could not roll back staged skill",
  phase: "skills",
} satisfies UpdatePhaseFailure;

/**
 * WR-03: the workflows member exercised as its five siblings are -- a concrete
 * failure carried on the `(failed)` partition, not just a key in the Record
 * above.
 *
 * The message is the refusal the update verb raises for a file this extension
 * did not install (D-SI-02): the saved directory is shared with the user's own
 * workflows and with every other plugin, so a target still occupied after
 * displacement is foreign and the commit declines it rather than renaming over
 * it. The behavior behind this
 * shape is driven end to end in `test/orchestrators/plugin/update-flow.test.ts`.
 */
const UPDATE_PHASE_FAILURE_WORKFLOWS = {
  msg: 'workflow "alpha:deploy" already exists, and no installation record this command could read claims it',
  phase: "workflows",
} satisfies UpdatePhaseFailure;

const PLUGIN_UPDATE_BASE = {
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  name: "alpha",
} satisfies PluginUpdateBase;

// D-SG-22: the autoupdate seam's outcome may carry the note of its own clone.
void ({
  ...PLUGIN_UPDATE_BASE,
  clone: {
    note: "ssh-not-configured",
    url: "https://github.com/acme/alpha.git",
    retries: ["git@github.com:acme/alpha.git"],
  },
  notes: [],
  partition: "failed",
} satisfies PluginUpdateOutcome);
void ({
  ...PLUGIN_UPDATE_BASE,
  // @ts-expect-error a clone note names its kind and its first url
  clone: { url: "https://github.com/acme/alpha.git" },
} satisfies PluginUpdateBase);

const PLUGIN_UPDATE_UPDATED_CLEAN = {
  constraint: undefined,
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  fromVersion: "1.0.0",
  name: "alpha",
  partition: "updated",
  resourcesChanged: false,
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  toVersion: "1.1.0",
} satisfies PluginUpdateUpdatedOutcome;

const PLUGIN_UPDATE_UPDATED_FULL = {
  leftOut: "left out: helper@mp",
  engineNote: "Local folder",
  constraint: {
    disclosure: "already the highest version ^1.0.0 admits",
    fellBackToCurrentCopy: true,
  },
  declaresAgents: true,
  declaresMcp: { kind: "mcp", runEvery: "adapter" },
  declaresWorkflows: false,
  degradedKinds: ["skill", "command"],
  fromVersion: "1.0.0",
  name: "alpha",
  orphanRewake: true,
  partialDegrade: {
    kinds: ["hooks", "lsp"],
    newlyDegraded: true,
  },
  partition: "updated",
  resourcesChanged: true,
  stagedAgentNames: ["alpha-agent"],
  stagedMcpServerNames: ["alpha-mcp"],
  stagingWarnings: [
    { kind: "discovery", message: "skill alpha could not be read" },
    { kind: "hygiene", message: "agents index entry was corrupt" },
  ],
  toVersion: "2.0.0",
} satisfies PluginUpdateUpdatedOutcome;

const PLUGIN_UPDATE_UNCHANGED = {
  constraint: undefined,
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  fromVersion: "1.0.0",
  name: "alpha",
  partition: "unchanged",
  toVersion: "1.0.0",
} satisfies PluginUpdateUnchangedOutcome;

const PLUGIN_UPDATE_SKIPPED_CLEAN = {
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  name: "alpha",
  notes: [],
  partition: "skipped",
  reasons: [],
} satisfies PluginUpdateSkippedOutcome;
void ({
  ...PLUGIN_UPDATE_SKIPPED_CLEAN,
  catalogNote: "Removed",
} satisfies PluginUpdateSkippedOutcome);

const PLUGIN_UPDATE_SKIPPED_FULL = {
  declaresAgents: true,
  declaresMcp: { kind: "mcp", runEvery: "adapter" },
  declaresWorkflows: false,
  fromVersion: "1.0.0",
  name: "alpha",
  notes: ["hooks and lsp require --partial"],
  partialUpgradable: true,
  partition: "skipped",
  reasons: ["unsupported hooks", "lsp"],
} satisfies PluginUpdateSkippedOutcome;

const PLUGIN_UPDATE_FAILED_CLEAN = {
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  name: "alpha",
  notes: [],
  partition: "failed",
} satisfies PluginUpdateFailedOutcome;

const PLUGIN_UPDATE_FAILED_FULL = {
  cause: new Error("permission denied"),
  declaresAgents: true,
  declaresMcp: { kind: "mcp", runEvery: "adapter" },
  declaresWorkflows: false,
  fromVersion: "1.0.0",
  name: "alpha",
  notes: ["permission denied while updating alpha"],
  partition: "failed",
  phaseFailures: [UPDATE_PHASE_FAILURE, UPDATE_PHASE_FAILURE_WORKFLOWS],
  reasons: ["permission denied", "rollback partial"],
  toVersion: "2.0.0",
} satisfies PluginUpdateFailedOutcome;

void UPDATE_PHASE_BRIDGES;
void PLUGIN_UPDATE_BASE;
void PLUGIN_UPDATE_UPDATED_FULL;
void PLUGIN_UPDATE_SKIPPED_FULL;
void PLUGIN_UPDATE_FAILED_CLEAN;
void (PLUGIN_UPDATE_UPDATED_CLEAN satisfies PluginUpdateOutcome);
void (PLUGIN_UPDATE_UNCHANGED satisfies PluginUpdateOutcome);
void (PLUGIN_UPDATE_SKIPPED_CLEAN satisfies PluginUpdateOutcome);
void (PLUGIN_UPDATE_FAILED_FULL satisfies PluginUpdateOutcome);

const PLUGIN_UPDATE_FN = ((plugin, marketplace, scope) => {
  void plugin;
  void marketplace;
  void scope;
  return Promise.resolve(PLUGIN_UPDATE_UNCHANGED);
}) satisfies PluginUpdateFn;

void PLUGIN_UPDATE_FN;

// D-PL2-09: the missing-dependency step a marketplace add receives answers one
// installed row per member, or the refusal's failed row, and the MCP notices.
const SCOPE_DEPENDENCY_INSTALL_RESULT = {
  rows: [
    {
      status: "installed",
      name: "lib@other",
      version: "1.0.0",
      dependencies: [],
      reasons: ["dependency installed"],
      severity: "info",
      needsReload: true,
    },
    {
      status: "failed",
      name: "zip@other",
      reasons: ["version conflict"],
      severity: "error",
      needsReload: false,
    },
  ],
  mcpConfigNotices: [],
} satisfies ScopeDependencyInstallResult;

const SCOPE_DEPENDENCY_INSTALL_FN = ((request) => {
  void request.select({ plugin: "lib", marketplace: "other", declarers: ["app@tools"] });
  return Promise.resolve(SCOPE_DEPENDENCY_INSTALL_RESULT);
}) satisfies ScopeDependencyInstallFn;

void SCOPE_DEPENDENCY_INSTALL_FN;

// D-26: a catalog move names its scope's cwd, whether a partial candidate is admitted,
// the MCP implementation its plan judged it under (D-P3-13), and whether it
// re-materializes the recorded revision (D-10 / D-25).
const PLUGIN_CONVERGE_TARGET = {
  plugin: "alpha",
  marketplace: "official",
  scope: "project",
  cwd: "/project",
  partial: false,
  mcpImplementation: "builtin",
  rematerialize: false,
} satisfies PluginConvergeTarget;

const PLUGIN_CONVERGE_FN = ((target) => {
  void target;
  return Promise.resolve(PLUGIN_UPDATE_UNCHANGED);
}) satisfies PluginConvergeFn;

void PLUGIN_CONVERGE_TARGET;
void PLUGIN_CONVERGE_FN;

void ({
  plugin: "alpha",
  marketplace: "official",
  scope: "project",
  partial: false,
  rematerialize: false,
  // @ts-expect-error a catalog move names its cwd explicitly
} satisfies PluginConvergeTarget);

void ({
  plugin: "alpha",
  marketplace: "official",
  scope: "project",
  cwd: "/project",
  rematerialize: false,
  // @ts-expect-error a catalog move states whether a partial candidate is admitted
} satisfies PluginConvergeTarget);

void ({
  plugin: "alpha",
  marketplace: "official",
  scope: "project",
  cwd: "/project",
  partial: false,
  // @ts-expect-error D-10 / D-25: a catalog move states whether it re-materializes the recorded revision
} satisfies PluginConvergeTarget);

const LEDGER_DEGRADATION_SIGNALS = {
  degradedKinds: ["skill", "command"],
  orphanRewake: true,
  stagedAgents: true,
  stagedMcpServers: { kind: "mcp", runEvery: "adapter" },
  unsupported: ["hooks", "lsp"],
} satisfies LedgerDegradationSignals;

const INSTALL_INSTALLED_CLEAN = {
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  resourcesChanged: false,
  status: "installed",
  version: "1.0.0",
} satisfies InstallPluginOutcome;

const INSTALL_INSTALLED_FULL = {
  leftOut: "left out: kit@mp",
  leftOutKeys: ["kit@mp"],
  declaresAgents: true,
  declaresMcp: { kind: "mcp", runEvery: "adapter" },
  declaresWorkflows: false,
  degradedKinds: ["skill", "command"],
  landedDisabled: true,
  orphanRewake: true,
  postCommitWarnings: ["alpha was installed with a degraded skill"],
  promoted: true,
  componentNames: { from: "alpha", to: "tools" },
  resourcesChanged: true,
  status: "installed",
  unsupported: ["hooks", "lsp"],
  version: "2.0.0",
} satisfies InstallPluginOutcome;

const INSTALL_FAILED = {
  cause: "alpha is already installed",
  error: new Error("already installed"),
  status: "failed",
} satisfies InstallPluginOutcome;

void LEDGER_DEGRADATION_SIGNALS;
void INSTALL_INSTALLED_CLEAN;
void INSTALL_INSTALLED_FULL;
void INSTALL_FAILED;

void ({
  marketplace: "official",
  name: "alpha",
  notes: [],
  scope: "project",
  // @ts-expect-error a reinstall outcome always carries its partition discriminant
} satisfies ReinstallPluginOutcome);

void ({
  marketplace: "official",
  name: "alpha",
  notes: [],
  partition: "skipped",
  scope: "project",
  // @ts-expect-error the skipped partition cannot carry a reinstalled version
  version: "1.0.0",
} satisfies ReinstallPluginOutcome);

void ({
  declaresAgents: false,
  marketplace: "official",
  name: "alpha",
  partition: "reinstalled",
  resourcesChanged: true,
  scope: "project",
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  version: "1.0.0",
  // @ts-expect-error the reinstalled partition requires explicit companion predicates
} satisfies ReinstallReinstalledOutcome);

// D-PL1-18: a reinstalled outcome carries the runner's resourcesChanged.
void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  fromVersion: "1.0.0",
  marketplace: "official",
  name: "alpha",
  partition: "reinstalled",
  scope: "project",
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  version: "1.0.0",
  // @ts-expect-error the reinstalled partition requires resourcesChanged
} satisfies ReinstallReinstalledOutcome);

void ({
  marketplace: "official",
  name: "alpha",
  notes: [],
  partition: "failed",
  scope: "project",
  // @ts-expect-error failed reinstalls structurally exclude companion predicates
  declaresAgents: false,
} satisfies ReinstallPluginOutcome);

void ({
  marketplace: "official",
  name: "alpha",
  notes: [],
  partition: "failed",
  // @ts-expect-error failureClass is the closed manual-recovery tag
  failureClass: "ordinary-failure",
  scope: "project",
} satisfies ReinstallFailedOutcome);

void ({
  marketplace: "official",
  name: "alpha",
  notes: [],
  partition: "failed",
  // @ts-expect-error marketplace not added is structural and never a content reason
  reasons: ["marketplace not added"],
  scope: "project",
} satisfies ReinstallFailedOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  marketplace: "official",
  name: "alpha",
  notes: undefined,
  partition: "reinstalled",
  resourcesChanged: true,
  scope: "project",
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  version: "1.0.0",
  // @ts-expect-error exact optional properties reject a present undefined warning list
} satisfies ReinstallReinstalledOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  // @ts-expect-error degradedKinds accepts only supported degraded component kinds
  degradedKinds: ["agent"],
  marketplace: "official",
  name: "alpha",
  partition: "reinstalled",
  resourcesChanged: true,
  scope: "project",
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  version: "1.0.0",
} satisfies ReinstallReinstalledOutcome);

void ({
  constraint: undefined,
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  fromCommit: "a".repeat(40),
  fromVersion: "1.0.0",
  name: "alpha",
  partition: "updated",
  resourcesChanged: true,
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  toCommit: "b".repeat(40),
  toVersion: "1.0.0",
} satisfies PluginUpdateUpdatedOutcome);
// UPR-02: each side's commit is optional on its own; a path source has none.
void ({
  fromVersion: "1.0.0",
  toVersion: "1.0.0",
  toCommit: "b".repeat(40),
  componentNames: { from: "old", to: "new" },
} satisfies RevisionMove);
// UPR-03: a failure after the candidate names the move it attempted.
void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  fromCommit: "a".repeat(40),
  fromVersion: "1.0.0",
  name: "alpha",
  notes: [],
  partition: "failed",
  toCommit: "b".repeat(40),
  toVersion: "1.0.0",
} satisfies PluginUpdateFailedOutcome);
// @ts-expect-error a revision move always names both versions
void ({ fromVersion: "1.0.0", fromCommit: "a".repeat(40) } satisfies RevisionMove);

// @ts-expect-error an update outcome always carries its partition discriminant
void ({ declaresAgents: false, declaresMcp: false, name: "alpha" } satisfies PluginUpdateOutcome);

void ({
  constraint: undefined,
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  fromVersion: "1.0.0",
  name: "alpha",
  partition: "updated",
  resourcesChanged: true,
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  // @ts-expect-error the updated partition requires both transition versions
} satisfies PluginUpdateUpdatedOutcome);

void ({
  constraint: undefined,
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  fromVersion: "1.0.0",
  name: "alpha",
  partition: "unchanged",
  toVersion: "1.0.0",
  // @ts-expect-error unchanged updates structurally exclude failure notes
  notes: [],
} satisfies PluginUpdateOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  name: "alpha",
  notes: [],
  partition: "skipped",
  // @ts-expect-error skipped updates require their closed content reasons
} satisfies PluginUpdateSkippedOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  name: "alpha",
  notes: [],
  partition: "skipped",
  reasons: ["not in manifest"],
  // @ts-expect-error phase failures belong only to the failed partition
  phaseFailures: [],
} satisfies PluginUpdateOutcome);

void ({
  constraint: undefined,
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  fromVersion: "1.0.0",
  name: "alpha",
  // @ts-expect-error partialDegrade is atomic and requires newlyDegraded
  partialDegrade: {
    kinds: ["hooks"],
  },
  partition: "updated",
  resourcesChanged: true,
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  toVersion: "2.0.0",
} satisfies PluginUpdateUpdatedOutcome);

void ({
  constraint: undefined,
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  fromVersion: "1.0.0",
  name: "alpha",
  partition: "updated",
  resourcesChanged: true,
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  toVersion: "2.0.0",
  // @ts-expect-error updated outcomes cannot duplicate partialDegrade through unsupported
  unsupported: ["hooks"],
} satisfies PluginUpdateUpdatedOutcome);

void ({
  constraint: undefined,
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  fromVersion: "1.0.0",
  name: "alpha",
  partition: "updated",
  resourcesChanged: true,
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  toVersion: "2.0.0",
  stagedAgents: undefined,
  // @ts-expect-error exact optional properties reject a present undefined pinned signal
} satisfies PluginUpdateUpdatedOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  name: "alpha",
  notes: [],
  partition: "skipped",
  // @ts-expect-error marketplace not added is structural and never an update content reason
  reasons: ["marketplace not added"],
} satisfies PluginUpdateSkippedOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  name: "alpha",
  notes: [],
  partition: "failed",
  // @ts-expect-error update phase failures use the closed bridge vocabulary
  phaseFailures: [{ msg: "rollback failed", phase: "phase3a" }],
} satisfies PluginUpdateFailedOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  name: "alpha",
  notes: [],
  partition: "failed",
  cause: undefined,
  // @ts-expect-error exact optional properties reject a present undefined cause
} satisfies PluginUpdateFailedOutcome);

void ({
  constraint: undefined,
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  fromVersion: "1.0.0",
  name: "alpha",
  partition: "updated",
  resourcesChanged: true,
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  toVersion: "2.0.0",
  // @ts-expect-error outcome types do not carry rendered-row dependencies
  dependencies: ["agents"],
} satisfies PluginUpdateOutcome);

// D-PL1-18: every updated outcome states whether it touched a loadable resource.
void ({
  constraint: undefined,
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  fromVersion: "1.0.0",
  name: "alpha",
  partition: "updated",
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  toVersion: "2.0.0",
  // @ts-expect-error the updated partition requires resourcesChanged
} satisfies PluginUpdateUpdatedOutcome);

// D-10-17a: the disclosure member is REQUIRED-BUT-NULLABLE, never `constraint?:`
// -- omitting the key entirely is a compile error, unlike an ordinary optional
// member.
void ({
  declaresAgents: false,
  declaresMcp: false,
  fromVersion: "1.0.0",
  name: "alpha",
  partition: "updated",
  resourcesChanged: true,
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  toVersion: "2.0.0",
  // @ts-expect-error the constraint disclosure is required-but-nullable and cannot be omitted
} satisfies PluginUpdateUpdatedOutcome);

// D-10-17a: the sub-object is atomically shaped -- both fields required inside
// it -- so a site cannot produce a HALF-FILLED disclosure.
void ({
  // @ts-expect-error the disclosure sub-object is atomic and requires fellBackToCurrentCopy
  constraint: {
    disclosure: "already the highest version ^1.0.0 admits",
  },
  declaresAgents: false,
  declaresMcp: false,
  fromVersion: "1.0.0",
  name: "alpha",
  partition: "updated",
  resourcesChanged: true,
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  toVersion: "2.0.0",
} satisfies PluginUpdateUpdatedOutcome);

const PLUGIN_UPDATE_FN_WITH_WRONG_PARAMETER = (
  _plugin: number,
  _marketplace: string,
  _scope: "user" | "project",
): Promise<PluginUpdateOutcome> => Promise.resolve(PLUGIN_UPDATE_UNCHANGED);

// @ts-expect-error the update function's first parameter is a plugin name string
void (PLUGIN_UPDATE_FN_WITH_WRONG_PARAMETER satisfies PluginUpdateFn);

const PLUGIN_UPDATE_FN_WITH_WRONG_RETURN = (
  _plugin: string,
  _marketplace: string,
  _scope: "user" | "project",
): Promise<string> => Promise.resolve("updated");

// @ts-expect-error the update function resolves a PluginUpdateOutcome
void (PLUGIN_UPDATE_FN_WITH_WRONG_RETURN satisfies PluginUpdateFn);

const SCOPE_DEPENDENCY_INSTALL_FN_WITH_WRONG_PARAMETER = (
  _scope: "user" | "project",
): Promise<ScopeDependencyInstallResult> => Promise.resolve(SCOPE_DEPENDENCY_INSTALL_RESULT);

// @ts-expect-error the missing-dependency step takes its request bundle
void (SCOPE_DEPENDENCY_INSTALL_FN_WITH_WRONG_PARAMETER satisfies ScopeDependencyInstallFn);

const SCOPE_DEPENDENCY_INSTALL_FN_WITH_WRONG_RETURN = (): Promise<string> =>
  Promise.resolve("installed");

// @ts-expect-error the missing-dependency step resolves its rows and notices
void (SCOPE_DEPENDENCY_INSTALL_FN_WITH_WRONG_RETURN satisfies ScopeDependencyInstallFn);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  resourcesChanged: false,
  // @ts-expect-error an install outcome always carries its status discriminant
} satisfies InstallPluginOutcome);

void ({
  declaresAgents: false,
  resourcesChanged: false,
  status: "installed",
  // @ts-expect-error installed outcomes require both explicit companion predicates
} satisfies InstallPluginOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  resourcesChanged: false,
  status: "installed",
  // @ts-expect-error installed outcomes require the resolved version
} satisfies InstallPluginOutcome);

void ({
  cause: "install failed",
  error: new Error("install failed"),
  status: "failed",
  // @ts-expect-error failed installs structurally exclude success fields
  version: "1.0.0",
} satisfies InstallPluginOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  resourcesChanged: false,
  status: "installed",
  // @ts-expect-error installed outcomes structurally exclude failure fields
  error: new Error("unexpected"),
} satisfies InstallPluginOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  // @ts-expect-error landedDisabled is a true-only presence marker
  landedDisabled: false,
  resourcesChanged: false,
  status: "installed",
} satisfies InstallPluginOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  // @ts-expect-error promoted is a true-only presence marker
  promoted: false,
  resourcesChanged: false,
  status: "installed",
} satisfies InstallPluginOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  // @ts-expect-error installed outcomes require a string version
  version: undefined,
  resourcesChanged: false,
  status: "installed",
} satisfies InstallPluginOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  resourcesChanged: false,
  status: "installed",
  // @ts-expect-error install outcomes exclude the ledger's staged-count duplicates
  stagedAgents: true,
} satisfies InstallPluginOutcome);

void ({
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
  resourcesChanged: false,
  status: "installed",
  // @ts-expect-error install outcomes do not carry rendered-row dependencies
  dependencies: ["agents", { kind: "mcp", runEvery: "adapter" }],
} satisfies InstallPluginOutcome);

void ({
  cause: "install failed",
  // @ts-expect-error failed install errors are Error instances
  error: "install failed",
  status: "failed",
} satisfies InstallPluginOutcome);

// @ts-expect-error failed installs require a formatted cause
void ({ error: new Error("install failed"), status: "failed" } satisfies InstallPluginOutcome);

function proveReadonlyContracts(
  reinstall: ReinstallReinstalledOutcome,
  phaseFailure: UpdatePhaseFailure,
  update: PluginUpdateUpdatedOutcome,
  install: Extract<InstallPluginOutcome, { status: "installed" }>,
): void {
  // @ts-expect-error reinstall outcome scalar fields are readonly
  reinstall.version = "3.0.0";
  // @ts-expect-error reinstall staged-name inventories are not mutable arrays
  const mutableAgentNames: string[] = reinstall.stagedAgentNames;
  void mutableAgentNames;
  // @ts-expect-error phase-failure fields are readonly
  phaseFailure.phase = "commands";
  // @ts-expect-error update staged-name inventories are readonly properties
  update.stagedMcpServerNames = ["other-mcp"];
  // @ts-expect-error install outcome scalar fields are readonly
  install.resourcesChanged = true;
}

void proveReadonlyContracts;

void ([
  "installed",
  "partially-installed",
  "skipped",
  "failed",
] satisfies OptionalDependencyRow["status"][]);
// @ts-expect-error optional installs cannot move a recorded plugin
void ("updated" satisfies OptionalDependencyRow["status"]);
