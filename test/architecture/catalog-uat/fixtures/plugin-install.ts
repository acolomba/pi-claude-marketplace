import { partialSaveSentence } from "../../../../extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts";
import { configSaveLines } from "../../../../extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts";
import {
  SubmoduleCheckError,
  SubmoduleCommitMismatchError,
} from "../../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { SymlinkRefusedError } from "../../../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { redactAbsolutePaths } from "../../../../extensions/pi-claude-marketplace/shared/redact-absolute-paths.ts";
import { fixtureGitFailure } from "../git-failure.ts";
import {
  piWithAllLoaded,
  piWithBothLoaded,
  piWithMcpLoaded,
  piWithNothingLoaded,
  piWithoutWorkflowEngine,
} from "../mock-pi.ts";

import type { NotificationMessage } from "../../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { FixtureMap } from "../fixture-types.ts";

/** Catalog fixtures for the plugin install command surface. */
export const PLUGIN_INSTALL_FIXTURES: FixtureMap = {
  "/claude:plugin install <plugin>@<marketplace>": {
    success: {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "helper",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
      },
    },

    // D-PO3-02: the line stands after the rows and before the reload hint. The
    // count moves no severity, so the row stays at `info`.
    "success-with-unset-options": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "helper",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
        advisories: [
          "2 userConfig options not yet set (1 required) -- run /claude:plugin configure helper@official KEY=VALUE.",
        ],
        unsetOptions: { count: 2, required: 1 },
      },
    },

    // D-PO3-03: the save is told first, and the count comes after the save.
    "success-with-config-saved": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "helper",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
        advisories: [
          "Configuration saved.",
          "1 userConfig option not yet set -- run /claude:plugin configure helper@official KEY=VALUE.",
        ],
        unsetOptions: { count: 1, required: 0 },
      },
    },

    // D-PO3-03: a refused pair saves nothing. The plugin is installed all the
    // same, so the result is a warning.
    "success-with-config-refused": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "helper",
                version: "1.0.0",
                dependencies: [],
                reasons: ["invalid options"],
                severity: "warning",
                needsReload: true,
              },
            ],
          },
        ],
        advisories: [
          "--config was not applied, so no option value was saved. To save the values, run /claude:plugin configure helper@official KEY=VALUE.",
          "This plugin has no option with a name that you typed. Known options: token, mode.",
          "2 userConfig options not yet set (1 required) -- run /claude:plugin configure helper@official KEY=VALUE.",
        ],
        unsetOptions: { count: 2, required: 1 },
      },
    },

    // D-PO4-03: the secret is saved, and `claude-plugins.json` is a link.
    "success-with-config-in-part": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "helper",
                version: "1.0.0",
                dependencies: [],
                reasons: ["unreadable"],
                severity: "warning",
                needsReload: true,
              },
            ],
          },
        ],
        advisories: [
          ...configSaveLines(
            "helper@official",
            {
              kind: "partial",
              scope: "user",
              reason: "unreadable",
              sentences: [
                partialSaveSentence({
                  saved: ["token"],
                  unsaved: ["mode"],
                  gone: [],
                  remaining: [],
                }),
                redactAbsolutePaths(
                  new SymlinkRefusedError(
                    "/home/pi/agent",
                    "/home/pi/agent/claude-plugins.json",
                    "saveConfig",
                    "/home/pi/agent/claude-plugins.json",
                    "synced.json",
                  ).message,
                ),
              ],
            },
            true,
            [],
          ),
          "1 userConfig option not yet set -- run /claude:plugin configure helper@official KEY=VALUE.",
        ],
        unsetOptions: { count: 1, required: 0 },
      },
    },

    // SEV-01: both declared companions are unloaded, so the otherwise-clean
    // install row stamps `warning` (silent degradation) and the cascade carries
    // the `needs attention` summary line. The per-row bytes are unchanged from
    // the info form -- only the severity / summary line moves.
    "success-with-soft-dep": {
      pi: piWithNothingLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                severity: "warning",
                needsReload: true,
                name: "helper",
                version: "1.0.0",
                dependencies: ["agents", { kind: "mcp", runEvery: "adapter" }],
              },
            ],
          },
        ],
      },
    },

    // WDEP-02: the plugin declares only `workflows` and the session carries no
    // host workflow engine, so the brace holds exactly one marker. The tri-state
    // severity rule puts it at `warning`, not `info`: the envelopes ARE written
    // and correct, but the desired state is not reached because nothing runs
    // them yet.
    "success-with-workflow-engine-absent": {
      pi: piWithoutWorkflowEngine(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                severity: "warning",
                needsReload: true,
                name: "helper",
                version: "1.0.0",
                dependencies: ["workflows"],
              },
            ],
          },
        ],
      },
    },

    // WDEP-04 / D-16-15: two markers, ONE brace, comma-space separated, with the
    // host-engine marker SECOND. Marker order inside the brace is `agents`,
    // `mcp`, `workflows` -- appended, never interleaved. Probe with only `mcp`
    // loaded so the `agents` and `workflows` markers both fire and `mcp` does
    // not.
    "success-with-agents-and-workflows-soft-dep": {
      pi: piWithMcpLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                severity: "warning",
                needsReload: true,
                name: "helper",
                version: "1.0.0",
                dependencies: ["agents", "workflows"],
              },
            ],
          },
        ],
      },
    },

    // SURF-05 / D-63-08: install succeeds but the parsed hooks.json carries
    // an orphan-rewake handler (`rewakeMessage` / `rewakeSummary` without
    // `asyncRewake: true`). The closed-set REASONS token rides the existing
    // installed-row reasons brace. No soft-dep markers (both companion
    // extensions are loaded), so the brace contains exactly one reason.
    "success-with-orphan-rewake": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                severity: "info",
                needsReload: true,
                name: "helper",
                version: "1.0.0",
                dependencies: [],
                reasons: ["orphan rewake"],
              },
            ],
          },
        ],
      },
    },

    // SURF-05 / D-63-08 + D-16-15: the orphan-rewake token and the soft-dep
    // marker share ONE brace block. `composeReasons` appends the soft-dep
    // markers AFTER the typed `reasons[]`, so the brace renders as
    // `{orphan rewake, requires pi-subagents}`. Probe with only `mcp`
    // loaded so the `agents` soft-dep marker fires.
    // SEV-01: the declared `agents` companion is unloaded, so the success row
    // stamps `warning` even though the install succeeded -- the cascade carries
    // the `needs attention` summary line (per-row bytes unchanged).
    "success-with-orphan-rewake-and-soft-dep": {
      pi: piWithMcpLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                severity: "warning",
                needsReload: true,
                name: "helper",
                version: "1.0.0",
                dependencies: ["agents"],
                reasons: ["orphan rewake"],
              },
            ],
          },
        ],
      },
    },

    // D-RG1-02: a hook names a handler type that Claude Code does not run on
    // its event. One reason per plugin, and the row stays severity info.
    "success-with-hook-type-mismatch": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                severity: "info",
                needsReload: true,
                name: "helper",
                version: "1.0.0",
                dependencies: [],
                reasons: ["hook type mismatch"],
              },
            ],
          },
        ],
      },
    },

    // D-RG3-02: a PostModelSwitch matcher matches no Claude Code model name.
    // The hook still runs; one reason per plugin, and the row stays severity
    // info.
    "success-with-hook-matcher-mismatch": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                severity: "info",
                needsReload: true,
                name: "helper",
                version: "1.0.0",
                dependencies: [],
                reasons: ["hook matcher mismatch"],
              },
            ],
          },
        ],
      },
    },

    "success-hooks-held-by-another-plugin": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "acme",
            scope: "project",
            plugins: [
              {
                name: "acme-tools",
                severity: "warning",
                needsReload: true,
                dependencies: [],
                status: "installed",
                version: "1.0.0",
                cause: new Error(
                  'the hooks do not run: "tools" is also the name of core@other [user], and one plugin per name runs its hooks',
                ),
              },
            ],
          },
        ],
      },
    },

    // WR-03: a `--partial` install succeeds with one or more components dropped
    // (the resolver's `partially-available` arm) -- the success row is
    // `(partially-installed)`. The partially-available arm still stages the SUPPORTED
    // components, so the row carries `dependencies`; with the `agents` companion
    // extension unloaded the soft-dep marker fires in the SAME brace AFTER the
    // dropped-component reason (MSG-GR-4), rendering `{lsp, requires
    // pi-subagents}`. Probe with only `mcp` loaded so the `agents` marker fires.
    // SEV-01: the unloaded `agents` companion is a silent degradation
    // independent of the dropped components, so the partially-installed success row
    // stamps `warning` and the cascade carries the `needs attention` summary
    // line. The direct `--partial` opt-in itself stays benign info -- the warning
    // is the missing companion, not the partial install.
    "success-partially-installed-with-soft-dep": {
      pi: piWithMcpLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "partially-installed",
                severity: "warning",
                needsReload: true,
                name: "helper",
                version: "1.0.0",
                dependencies: ["agents"],
                reasons: ["lsp"],
              },
            ],
          },
        ],
      },
    },

    // WDET-04: explicit partial consent installs the supported components and
    // reports the dropped workflow kind through the existing success grammar.
    // WINV-04: a plain install of a workflow-bearing plugin -- no flag opt-in --
    // materializes the supported components and reports them through the clean
    // `(installed)` success grammar.
    "workflow-install-success": {
      pi: piWithAllLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "helper",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
      },
    },

    // DFEN-04 / OUT-01 / OUT-04: the install ran whole and then unstaged
    // because the plugin's own `defaultEnabled` said so. The `◍` row names the
    // author-declared cause and carries the frozen enable-hint trailer; no
    // reload hint, because nothing net entered or left Pi's resource view.
    "install-disabled": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "disabled",
                name: "helper",
                version: "1.0.0",
                reasons: ["installs disabled"],
                enableHint: true,
                severity: "info",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // WARN-01 / FSTAT-07: the same row over a degraded ledger run. The durable
    // facts ride the same brace after the cause, and the frontmatter degrade
    // raises the row to warning (so the cascade carries its summary line).
    "install-disabled-degraded": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "disabled",
                name: "helper",
                version: "1.0.0",
                reasons: ["installs disabled", "malformed skill", "unsupported component"],
                enableHint: true,
                severity: "warning",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // SEV-02 / D-69-03 / XSURF-01: partially-available install failure -- the row
    // renders the resolver-state-driven `(partially-available)` token (consistent with
    // list / info), carries the `--partial` hint trailer, and renders at error
    // severity.
    "failure-unsupported-features": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "partially-available",
                name: "helper",
                reasons: ["unsupported hooks", "lsp"],
                partialHint: true,
                severity: "error",
              },
            ],
          },
        ],
      },
    },

    // ANAME-07: a server needs a Claude Code MCP feature pi-mcp-adapter cannot
    // honor, so the plugin is partially available and a normal install refuses
    // with the aggregate `{unsupported mcp}` token and the `--partial` hint.
    "failure-unsupported-mcp": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "partially-available",
                name: "helper",
                reasons: ["unsupported mcp"],
                partialHint: true,
                severity: "error",
              },
            ],
          },
        ],
      },
    },

    // WINV-04: a plugin carrying workflows AND a second component kind Pi does
    // not support is rejected on that second kind, through the existing
    // partially-available error row and partial-install hint. The brace names
    // the second kind alone.
    "workflow-plus-unsupported-rejection": {
      pi: piWithAllLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "partially-available",
                name: "helper",
                reasons: ["unsupported component"],
                partialHint: true,
                severity: "error",
              },
            ],
          },
        ],
      },
    },

    // SEV-02 / D-69-03 / D-70-02: structurally `unavailable` install failure --
    // force cannot degrade-install a structural defect, so the row carries NO
    // `--partial` hint, but it still stamps error severity (the leading summary
    // line fires) because an install failure must read as an error.
    "failure-structural-unavailable": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "unavailable",
                name: "helper",
                reasons: ["unsupported source"],
                severity: "error",
              },
            ],
          },
        ],
      },
    },

    // D-CPL5-08: the cause names the field and the rule, and never a value of the author.
    "failure-refused-marketplace-entry": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "unavailable",
                name: "helper",
                reasons: ["invalid manifest"],
                cause: new Error("malformed marketplace entry: strict: must be boolean"),
                severity: "error",
              },
            ],
          },
        ],
      },
    },

    // D-CPL5-02: the cause names the code point, and never the name.
    "failure-refused-plugin-json-name": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "unavailable",
                name: "helper",
                reasons: ["invalid manifest"],
                cause: new Error(
                  "refused plugin.json name: must not contain a space, a control character, or a direction character (U+202E)",
                ),
                severity: "error",
              },
            ],
          },
        ],
      },
    },

    // D-PO3-02: the failed row of an installed plugin counts its options too.
    "failure-already-installed-with-unset-options": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "helper",
                reasons: ["already installed"],
                severity: "error",
                needsReload: false,
                cause: new Error('Plugin "helper" is already installed in marketplace "official".'),
              },
            ],
          },
        ],
        advisories: [
          "2 userConfig options not yet set (1 required) -- run /claude:plugin configure helper@official KEY=VALUE.",
        ],
        unsetOptions: { count: 2, required: 1 },
      },
    },

    // D-PO3-03: the values are saved, and the row stays the failure it was.
    "failure-already-installed-with-config": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "helper",
                reasons: ["already installed"],
                severity: "error",
                needsReload: false,
                cause: new Error('Plugin "helper" is already installed in marketplace "official".'),
              },
            ],
          },
        ],
        advisories: [
          "Configuration saved. Run /reload to use the new values.",
          "1 userConfig option not yet set -- run /claude:plugin configure helper@official KEY=VALUE.",
        ],
        unsetOptions: { count: 1, required: 0 },
      },
    },

    "failure-runtime-with-cause": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "helper",
                version: "1.0.0",
                reasons: ["permission denied"],
                cause: new Error(
                  "state.json at /path/to/state.json is not valid JSON: Unexpected token n in JSON at position 0",
                ),
              },
            ],
          },
        ],
      },
    },

    "failure-rollback-partial": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "helper",
                version: "1.0.0",
                reasons: ["rollback partial"],
                cause: new Error("orchestrator failed mid-staging"),
                rollbackPartial: [
                  {
                    phase: "phase3a",
                    cause: new Error("failed to remove staged agent: EACCES"),
                  },
                  { phase: "phase3b", cause: new Error("orphan path: /.../helper.bak") },
                ],
              },
            ],
          },
        ],
      },
    },

    // D-SG-36, D-SG-38: git refused the transport of a submodule URL that the
    // plugin repository's `.gitmodules` names, while it filled the plugin's
    // copy. A refused transport has no remedy (D-SG-34).
    "failure-submodule-url-refused": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "helper",
                reasons: ["unsupported source"],
                cause: fixtureGitFailure(
                  { kind: "protocol-refused" },
                  {
                    operation: "submodule update",
                    exitCode: 1,
                    stderr:
                      "Cloning into 'skills'...\nfatal: transport 'file' not allowed\nFailed to clone 'skills'. Retry scheduled\nCloning into 'skills'...\nfatal: transport 'file' not allowed\nFailed to clone 'skills' a second time, aborting",
                    url: "https://git.example.com/acme/helper",
                  },
                ),
              },
            ],
          },
        ],
      },
    },

    // D-SG-36, upstream's submodule commit check: a submodule of the plugin's
    // clone is checked out at another commit than the one its parent
    // repository records.
    "failure-submodule-commit-mismatch": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "helper",
                reasons: ["source missing"],
                cause: new SubmoduleCommitMismatchError(
                  "vendor/toolkit",
                  "fedcba9876543210fedcba9876543210fedcba98",
                  "0123456789abcdef0123456789abcdef01234567",
                ),
              },
            ],
          },
        ],
      },
    },

    // D-SG-36, D-SG-33: the submodules of the plugin's clone could not be
    // confirmed at their recorded commits. The text names the debug variable,
    // and the debug log holds the detail.
    "failure-submodule-unconfirmed": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "helper",
                reasons: ["unreadable"],
                cause: new SubmoduleCheckError("blocked", "vendor/toolkit"),
              },
            ],
          },
        ],
      },
    },

    // ATTR-01 / ATTR-08 / M1: marketplace absent -> standalone
    // `marketplace-not-added` variant on the marketplace subject (NOT
    // `{not in manifest}` on a plugin row). install always carries a
    // resolved scope, so the `[scope]` bracket is always present.
    "missing-marketplace-not-added": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        kind: "marketplace-not-added",
        name: "ghost-mp",
        scope: "project",
      } satisfies NotificationMessage,
    },

    // CMP-4 / SCOPE-01: the container exists in the scope the install did not
    // target, so the brace carries the cross-scope structural token INSTEAD of
    // `marketplace not added`. The message field is a BOOLEAN --
    // notification-grammar.ts owns the bytes.
    // The bare-row state above is the SAME variant with the flag omitted, which
    // is what a miss in both scopes emits.
    "missing-marketplace-not-added-cross-scope": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        kind: "marketplace-not-added",
        name: "mp",
        scope: "user",
        presentInOtherScope: true,
      } satisfies NotificationMessage,
    },

    // The project-target direction of the same claim. Unreachable from
    // `install` (the CMP-3 fallback adopts a user-scope marketplace into
    // project scope) but reachable from every other verb that renders this row.
    "missing-marketplace-not-added-cross-scope-project": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        kind: "marketplace-not-added",
        name: "mp",
        scope: "project",
        presentInOtherScope: true,
      } satisfies NotificationMessage,
    },

    "failure-plugin-renamed": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "formatter",
                severity: "error",
                needsReload: false,
                reasons: ["not in manifest"],
                cause: new Error(
                  'Plugin "formatter" not found in marketplace "official". It is now "code-formatter@official".',
                ),
              },
            ],
          },
        ],
      },
    },

    // FIX-03: a declaration in the base layer under a marketplace only the local config
    // declares.
    "failure-marketplace-in-local-layer-only": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "helper",
                reasons: ["marketplace in local layer only"],
                cause: new Error(
                  "The marketplace official is declared only in the local config (claude-plugins.local.json). Run the command again with --local.",
                ),
              },
            ],
          },
        ],
      },
    },

    // LAYER-06: the target layer lacks the marketplace, and neither the
    // scope's record nor the other layer gives a source to declare it with.
    "failure-marketplace-source-undeclarable": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "helper",
                reasons: ["unsupported source"],
                cause: new Error(
                  "The scope records the marketplace official with no source that the base config (claude-plugins.json) can declare. Declare the marketplace in the base config, then run the command again.",
                ),
              },
            ],
          },
        ],
      },
    },

    // LAYER-05: the base layer declares and installed the plugin, so an
    // install with --local only adds the local declaration. Nothing is
    // installed, so the row is info with no reload-hint.
    "install-already-installed-in-other-layer": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "skipped",
                severity: "info",
                needsReload: false,
                name: "helper",
                version: "1.0.0",
                reasons: ["already installed in base layer"],
              },
            ],
          },
        ],
      },
    },

    "optional-dependency-installed": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "app",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
              {
                status: "installed",
                name: "helper@official",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
      },
    },

    "optional-dependency-left-out": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "app",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
              {
                status: "skipped",
                name: "base@official",
                reasons: ["not in manifest"],
                severity: "warning",
                needsReload: false,
                cause: new Error("app@official lists it as optional", {
                  cause: new Error('Plugin "base" not found in marketplace "official".'),
                }),
              },
            ],
          },
        ],
      },
    },

    "optional-dependency-turned-off": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "app",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
                cause: new Error(
                  "left out: helper@official, uninstalled or turned off earlier; install it by name to get it back",
                ),
              },
            ],
          },
        ],
      },
    },

    // RESV-01 / RESV-06: the dependency cascade's success block. One row per
    // closure member beside the requesting plugin's own row, in the canonical
    // name-then-scope order. A dependency renders by its full `<plugin>@<mp>`
    // key because it may come from a marketplace other than the header's; the
    // requesting plugin renders bare, since the header already names its
    // marketplace. RESV-05: a dependency already present in the target scope is
    // reported as a benign `(skipped) {already installed}` -- never reinstalled
    // -- which is what distinguishes it from one this command materialized.
    "dependency-cascade-success": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "formatter@tools",
                version: "2.1.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
              {
                status: "installed",
                name: "helper",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
              {
                status: "skipped",
                name: "linter@tools",
                version: "3.0.0",
                reasons: ["already installed"],
              },
            ],
          },
        ],
      },
    },

    // TAGS-02 / D-07-03: a PATH-source dependency whose marketplace clone
    // carries no release tag satisfying the declared constraint. Rather than
    // failing the whole install (the git-backed arm below), the cascade
    // installs the marketplace's CURRENT copy instead and names it on the
    // dependency's own row with a quiet `info`-level note -- the install
    // succeeded, so the row is not a failure row and the token is not a
    // failure-class reason. Severity stays whatever the companion probe
    // computes; the fallback never raises or lowers it on its own.
    "dependency-cascade-fallback-current-copy": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "formatter@tools",
                version: "2.1.0",
                dependencies: [],
                reasons: ["dependency current copy"],
                severity: "info",
                needsReload: true,
              },
              {
                status: "installed",
                name: "helper",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
      },
    },

    // EDEP-03: `linter` was already installed but its record was DISABLED.
    // Instead of leaving it exactly as it was, this command re-materializes it
    // through that record -- the config file gains no key for it (D-04-02),
    // and its `provenance` stays `"dependency"`. The row is `installed`,
    // not `skipped`, and carries both facts this command is responsible for.
    "install-cascade-dependency-enabled": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "helper",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
              {
                status: "installed",
                name: "linter@tools",
                version: "3.0.0",
                dependencies: [],
                reasons: ["already installed", "dependency enabled"],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
      },
    },

    // RESV-03: the constraint is satisfiable but the dependency's source
    // advertises no release tag inside it. The failing DEPENDENCY is the row's
    // subject and carries the constraint in its cause; the requesting plugin
    // gets its own row saying its install did not complete.
    "dependency-no-matching-version": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "formatter@tools",
                reasons: ["no matching version"],
                cause: new Error(
                  'Dependency "formatter@tools" has no release tag satisfying ^2.0.0.',
                ),
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "helper",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // RESV-03: two declarations of one dependency ask for version sets that do
    // not overlap. The cause names the joined declared ranges and the
    // intersection's own measurement, never a declaration's prose.
    "dependency-version-conflict": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "formatter@tools",
                reasons: ["version conflict"],
                cause: new Error(
                  'Dependency "formatter@tools" has contradictory version constraints ^1.0.0, ^2.0.0 (inputs 1 and 2 do not overlap).',
                ),
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "helper",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "linter@tools",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // RESV-05: the dependency is already installed at a version the effective
    // constraint rejects. The SAME `version conflict` token as the declaration
    // contradiction above, distinguished by the `already installed` token beside
    // it and by the recorded version on the row.
    "dependency-installed-version-conflict": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "formatter@tools",
                version: "1.0.0",
                reasons: ["already installed", "version conflict"],
                cause: new Error(
                  'Dependency "formatter@tools" is installed at version 1.0.0, which does not satisfy ^2.0.0, and cannot move: version 1.5.0 falls outside what the combined range admits (^2.0.0) -- required by "helper@official". To look for a version in range, run /claude:plugin update formatter@tools.',
                ),
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "helper",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // UPD-DEP-D1 / RESV-05: an already-installed dependency outside the
    // constraint moved into it through `update`'s own path before the install,
    // and reports its move in place of the `{already installed}` skip.
    "dependency-cascade-moved-into-range": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "updated",
                name: "formatter@tools",
                from: "1.0.0",
                to: "2.1.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
              {
                status: "installed",
                name: "helper",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
      },
    },

    // RESV-03: the declarations pass one of the two combination size caps. The
    // cause carries the measurement that tripped, so the operator can see which
    // cap and by how much.
    "dependency-constraint-too-complex": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "formatter@tools",
                reasons: ["constraint too complex"],
                cause: new Error(
                  'Dependency "formatter@tools" declares version constraints too complex to combine (total input 5400 characters exceeds the 4096 character cap).',
                ),
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "helper",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // RESV-03: a declared constraint is not a version range the evaluator can
    // read. The rendered range is bounded by the same helper every other
    // constraint row uses, so a very long declaration cannot flood the block.
    "dependency-invalid-version-constraint": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "formatter@tools",
                reasons: ["invalid version constraint"],
                cause: new Error(
                  'Dependency "formatter@tools" declares an unparseable version constraint nope (input 1 of 1 is not a valid version range).',
                ),
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "helper",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // RESV-03: the tag listing itself could not be read. The transport
    // classification is already a member of the inherited vocabulary, so the row
    // carries `{authentication required}` (or `{network unreachable}`) rather
    // than a cascade-private token -- truthful attribution keeps "could not be
    // read" apart from "held nothing usable".
    "dependency-tag-listing-failed": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "formatter@tools",
                reasons: ["authentication required"],
                cause: new Error(
                  'Dependency "formatter@tools" could not be checked against ^2.0.0 (authentication required).',
                ),
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "helper",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // RESV-02 / D-03-08: the dependency names a marketplace the target scope has
    // not added. Nothing adds or clones a marketplace to satisfy a dependency,
    // so a plugin cannot introduce a new source of code by declaring one. The
    // row names the marketplace through the dependency key that is its subject
    // and points at the command that would add it.
    "dependency-marketplace-not-added": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "formatter@tools",
                reasons: ["dependency marketplace not added"],
                cause: new Error(
                  'Dependency "formatter@tools" requires marketplace "tools", which is not added. Run marketplace add <source> to add it.',
                ),
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "helper",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // D-11-06: an added marketplace still needs the root marketplace's
    // permission before a new dependency may install from it. The cause names
    // the declaration and both remedies while the cascade stays fail-clean.
    "dependency-cross-marketplace": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "formatter@tools",
                reasons: ["cross-marketplace"],
                cause: new Error(
                  'Dependency "formatter@tools", declared by "helper@official", is from marketplace "tools", which root marketplace "official" does not allow. Install "formatter@tools" manually first, or add "tools" to allowCrossMarketplaceDependenciesOn in the marketplace.json for root marketplace "official".',
                ),
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "helper",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // RESV-01: the dependency's marketplace IS added but declares no entry under
    // that name. The inherited `not in manifest` token already states exactly
    // this, so the cascade mints nothing for it.
    "dependency-not-in-manifest": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "formatter@tools",
                reasons: ["not in manifest"],
                cause: new Error(
                  'Dependency "formatter@tools" is not declared by its marketplace.',
                ),
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "helper",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // RESV-04: the graph closes on itself. The subject is the key the walk met
    // twice, and the cause renders the whole chain in walk order with that key
    // shown where it recurs -- a cycle is a property of the path, so a row alone
    // cannot state it.
    "dependency-cycle": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "formatter@tools",
                reasons: ["dependency cycle"],
                cause: new Error(
                  "Dependency cycle: helper@official -> formatter@tools -> linter@tools -> formatter@tools.",
                ),
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "helper",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "linter@tools",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // RESV-01: the requesting plugin's OWN `dependencies` array is unusable, so
    // the subject is the requesting plugin and there is no second row to add.
    // The inherited `invalid manifest` token carries it: the declaration lives
    // in a manifest, and no dependency of it was ever reached.
    "dependency-unusable-declaration": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "helper",
                reasons: ["invalid manifest"],
                cause: new Error(
                  'Plugin "helper@official" declares an unusable dependency (dependencies.0: Invalid input).',
                ),
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // CAS-02: a listed plugin whose own id breaks the plugin id rule.
    "dependency-invalid-root-id": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "_helper",
                reasons: ["invalid manifest"],
                cause: new Error(
                  'Plugin "_helper@official" cannot be installed, because its id is invalid: Each part of a plugin id (plugin@marketplace) may use only the letters a-z and A-Z, digits, ".", "_" and "-", and must start with a letter or digit. Here the plugin\'s name does not; the marketplace\'s maintainer can rename it.',
                ),
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // RESV-06 / D-03-07: the dependency resolved cleanly and its own
    // materialization then threw. The row carries no cascade reason at all --
    // the ledger's own error is the fact -- and the requesting plugin's row
    // still says why it is there.
    "dependency-install-failed": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "formatter@tools",
                reasons: [],
                cause: new Error("failed to stage skill a-fmt: EACCES"),
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "helper",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // GV-01: a plugin directory dependency installs the copy its catalog
    // lists, with no release tag, and that copy is outside the constraint.
    "dependency-directory-pin-unsatisfied": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "formatter@anthropic-plugin-directory",
                reasons: ["version conflict"],
                cause: new Error(
                  '"formatter" from the Anthropic Directory is pinned to its listed commit (version 1.0.0), which does not satisfy ^2.0.0 required by "helper".',
                ),
                severity: "error",
                needsReload: false,
              },
              {
                status: "failed",
                name: "helper",
                reasons: ["dependency failed"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // D-04-07: the plugin was recorded as another plugin's dependency and the
    // user then installed it by name. One field of one record changes and
    // nothing is materialized, so the row is `installed` at info with no
    // reload, and the brace carries both facts: the record was here before,
    // and this command promoted it. `{already installed}` alone is the
    // refusal's brace.
    "dependency-promoted": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "linter",
                version: "3.0.0",
                scope: "user",
                dependencies: [],
                reasons: ["already installed", "dependency promoted"],
                severity: "info",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },
  },
};
