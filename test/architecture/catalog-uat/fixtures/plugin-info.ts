import { piWithAllLoaded, piWithBothLoaded, piWithSubagentsLoaded } from "../mock-pi.ts";

import type { FixtureMap } from "../fixture-types.ts";

const COMMIT_COMMANDS_INSTALLED = {
  status: "installed",
  name: "commit-commands",
  version: "1.2.0",
  description: "Helpful git commit commands for everyday use.",
  componentsResolved: true,
  components: { agents: ["review-bot"], commands: ["c1", "c2"], skills: ["commit-summary"] },
  requires: [{ companion: "pi-subagents", missing: false }],
} as const;

/** Catalog fixtures for the plugin info command surface. */
export const PLUGIN_INFO_FIXTURES: FixtureMap = {
  "/claude:plugin info <plugin>@<marketplace>": {
    "installed-single-scope": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "claude-plugins-official",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: true },
        plugin: {
          ...COMMIT_COMMANDS_INSTALLED,
        },
      },
    },

    "installed-with-component-prefix": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "tools",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "installed",
          name: "alpha",
          version: "1.0.0",
          componentPrefix: "kit",
          componentsResolved: true,
          components: { skills: ["kit-alpha-skill"] },
        },
      },
    },

    "installed-single-scope-with-dependencies": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "claude-plugins-official",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: true },
        plugin: {
          ...COMMIT_COMMANDS_INSTALLED,
          dependencies: ["helper@utils-mp"],
        },
      },
    },

    "installed-single-scope-with-dependency-constraints": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "claude-plugins-official",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: true },
        plugin: {
          ...COMMIT_COMMANDS_INSTALLED,
          // Pre-rendered and pre-sorted on the dependency NAME (D-01-04):
          // `both`, `helper`, `pinned`. The renderer does not sort.
          dependencies: [
            "both@utils-mp (^2.0.0, sha def5678)",
            "helper@utils-mp (^1.0.0)",
            "pinned@utils-mp (sha abc1234)",
          ],
        },
      },
    },

    // ADET-01: the `requires:` line names every companion the components need,
    // sorted by name, and tags the one the probe reports not loaded. The info
    // command stamps the entries; the renderer only formats them.
    "installed-with-missing-companion": {
      pi: piWithSubagentsLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "claude-plugins-official",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: true },
        plugin: {
          status: "installed",
          name: "commit-commands",
          version: "1.2.0",
          description: "Helpful git commit commands for everyday use.",
          componentsResolved: true,
          components: {
            agents: ["review-bot"],
            mcp: [{ name: "plugin:commit-commands:github", status: "status unknown" }],
          },
          requires: [
            { companion: "mcp", missing: true },
            { companion: "pi-subagents", missing: false },
          ],
        },
      },
    },

    // ADET-01: all three companions in name order. The probe finds
    // pi-subagents and an MCP implementation but not the host workflow engine.
    "installed-with-every-companion": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "claude-plugins-official",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: true },
        plugin: {
          status: "installed",
          name: "commit-commands",
          version: "1.2.0",
          description: "Helpful git commit commands for everyday use.",
          componentsResolved: true,
          components: {
            agents: ["review-bot"],
            mcp: [
              {
                name: "plugin:commit-commands:github",
                registeredName: "plugin_commit-commands_github_",
                status: "connected",
              },
            ],
            workflows: ["commit-commands:changelog"],
          },
          requires: [
            { companion: "mcp", missing: false },
            { companion: "pi-dynamic-workflows", missing: true },
            { companion: "pi-subagents", missing: false },
          ],
        },
      },
    },

    // WFLW-04: the `workflows:` line renders LAST among the per-kind lines.
    // Both entries are admitted arms -- `commit-commands:changelog` names
    // itself, `commit-commands:release` falls back to its file stem -- and the
    // renderer emits them in the order the composer supplied.
    "installed-with-workflows": {
      pi: piWithAllLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "claude-plugins-official",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: true },
        plugin: {
          status: "installed",
          name: "commit-commands",
          version: "1.2.0",
          description: "Helpful git commit commands for everyday use.",
          componentsResolved: true,
          components: {
            agents: ["review-bot"],
            commands: ["c1", "c2"],
            skills: ["commit-summary"],
            workflows: ["commit-commands:changelog", "commit-commands:release"],
          },
          requires: [
            { companion: "pi-dynamic-workflows", missing: false },
            { companion: "pi-subagents", missing: false },
          ],
        },
      },
    },

    // WR-09: the preview-tense advisory channel. `notes` is free text and
    // carries no closed-set reason, so the row's brace stays empty and its
    // severity stays `info` -- the sentence is about one file, not about the
    // read. The composer reduces the walked directory to its name before the
    // string reaches the row, which is what makes these bytes pinnable.
    "installed-with-workflow-preview-note": {
      pi: piWithAllLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "claude-plugins-official",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: true },
        plugin: {
          status: "installed",
          name: "commit-commands",
          version: "1.2.0",
          description: "Helpful git commit commands for everyday use.",
          notes: [
            'workflow script "roll.js" in "workflows" will be refused: roll.js calls ' +
              "`Math.random`, which the workflow engine refuses as nondeterministic",
          ],
          componentsResolved: true,
          components: {
            skills: ["commit-summary"],
            workflows: ["commit-commands:changelog"],
          },
          requires: [{ companion: "pi-dynamic-workflows", missing: false }],
        },
      },
    },

    // WGATE-01: the engine-gate advisory. A gated script is ADMITTED -- its
    // envelope is written and its command registers -- so its generated name
    // sits on the `workflows:` line and the note is the only place the coming
    // refusal is stated. Free text again: no closed-set reason, an empty brace,
    // and `info` severity, because the sentence is about one file.
    "installed-with-workflow-gate-note": {
      pi: piWithAllLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "claude-plugins-official",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: true },
        plugin: {
          status: "installed",
          name: "commit-commands",
          version: "1.2.0",
          description: "Helpful git commit commands for everyday use.",
          notes: [
            'workflow script "greet.js" in "workflows" would be installed but the engine will ' +
              "refuse to run it: the engine refuses at its check 9 -- `meta.description` must " +
              "be a non-empty string, and `meta.model` (a string) and `meta.phases` (an array " +
              "of objects each carrying a string `title`) must match those shapes wherever " +
              "they are declared",
          ],
          componentsResolved: true,
          components: {
            skills: ["commit-summary"],
            workflows: ["commit-commands:changelog", "commit-commands:greet"],
          },
          requires: [{ companion: "pi-dynamic-workflows", missing: false }],
        },
      },
    },

    // PG-WF-02: a workflow script names an agent type the plugin does not
    // install. The note has no tense, because install and `info` print the
    // same text (D-PG8-05). Free text: an empty brace and `info` severity.
    "installed-with-workflow-missing-agent-note": {
      pi: piWithAllLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "claude-plugins-official",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: true },
        plugin: {
          status: "installed",
          name: "commit-commands",
          version: "1.2.0",
          description: "Helpful git commit commands for everyday use.",
          notes: [
            'workflow script "changelog.js" in "workflows" runs agent type ' +
              '"commit-commands:reviewer", which this plugin does not install; the workflow ' +
              "engine runs a default agent in its place, where Claude Code fails the step",
          ],
          componentsResolved: true,
          components: {
            skills: ["commit-summary"],
            workflows: ["commit-commands:changelog"],
          },
          requires: [{ companion: "pi-dynamic-workflows", missing: false }],
        },
      },
    },

    // D-RG1-02: one note for each hook whose type Claude Code does not run on
    // its event, in declaration order, with and without a matcher. Free text:
    // an empty brace and `info` severity.
    "available-with-hook-type-mismatch-note": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "available",
          name: "session-helper",
          version: "0.5.0",
          description: "Greets each new session.",
          notes: [
            'hook on SessionStart of type "prompt" will not run: ' +
              "Claude Code does not run prompt hooks on SessionStart",
            'hook on SessionStart (matcher "startup") of type "prompt" will not run: ' +
              "Claude Code does not run prompt hooks on SessionStart",
          ],
          componentsResolved: true,
          components: {
            hooks: [{ kind: "lenient", event: "SessionStart", supported: true }],
            skills: ["greet"],
          },
        },
      },
    },

    // D-RG3-02: one note for each distinct PostModelSwitch matcher that matches
    // no Claude Code model name. The hook is staged, so the hooks line lists its
    // event. Free text: an empty brace and `info` severity.
    "available-with-hook-matcher-mismatch-note": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "available",
          name: "model-watch",
          version: "0.5.0",
          description: "Logs each model switch.",
          notes: [
            'hook on PostModelSwitch (matcher "opus") matches no Claude Code model name: ' +
              "it runs only for a model that Claude Code has no name for",
          ],
          componentsResolved: true,
          components: {
            hooks: [{ event: "PostModelSwitch" }],
          },
        },
      },
    },

    // D-RG2-02: the reason for a refused hooks source is
    // the first note. Free text: the reason stays `unsupported hooks`.
    "unavailable-with-hooks-source-note": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "unavailable",
          name: "hook-kit",
          version: "1.0.0",
          description: "Adds a guard to each prompt.",
          reasons: ["unsupported hooks"],
          notes: ["Path not found: ./extra/hooks.json (hooks)"],
          componentsResolved: true,
          components: {
            skills: ["guard"],
          },
        },
      },
    },

    // D-CF5-20: an entry `hooks` path is never read. Free text: the reason
    // stays `unsupported hooks`.
    "partially-available-with-entry-hooks-form-note": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "partially-available",
          name: "hook-kit",
          version: "1.0.0",
          description: "Adds a guard to each prompt.",
          reasons: ["unsupported hooks"],
          notes: [
            "hooks: the file-path and array forms are not yet supported in a marketplace entry. " +
              "Define hooks in the plugin's own hooks/hooks.json (or its plugin.json), " +
              "or inline them here as an object mapping hook event names to matcher arrays.",
          ],
          componentsResolved: true,
          components: {
            skills: ["guard"],
          },
        },
      },
    },

    // D-CF5-20 / D-NSC-01: an entry `hooks` path on a plugin with nothing
    // else to install. Free text: the reason stays `unsupported hooks`.
    "unavailable-with-entry-hooks-form-note": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "unavailable",
          name: "hook-kit",
          version: "1.0.0",
          description: "Adds a guard to each prompt.",
          reasons: ["unsupported hooks"],
          notes: [
            "hooks: the file-path and array forms are not yet supported in a marketplace entry. " +
              "Define hooks in the plugin's own hooks/hooks.json (or its plugin.json), " +
              "or inline them here as an object mapping hook event names to matcher arrays.",
          ],
          componentsResolved: true,
          components: {},
        },
      },
    },

    // D-RG2-03: an entry with `strict: false` that declares components beside
    // a plugin.json. Free text: the reason stays `invalid manifest`.
    "unavailable-with-conflicting-manifests-note": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "unavailable",
          name: "hook-kit",
          version: "1.0.0",
          description: "Adds a guard to each prompt.",
          reasons: ["invalid manifest"],
          notes: [
            "Plugin hook-kit has conflicting manifests: both plugin.json and marketplace entry " +
              "specify components. Set strict: true in marketplace entry or remove component " +
              "specs from one location.",
          ],
          componentsResolved: true,
          components: {
            skills: ["guard"],
          },
        },
      },
    },

    "available-with-no-effect-fields-note": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "available",
          name: "lint-kit",
          version: "0.5.0",
          description: "Checks the style of each file.",
          notes: ["plugin.json has fields that have no effect here: category, logo, scripts"],
          componentsResolved: true,
          components: { skills: ["lint"] },
        },
      },
    },

    // D-CPL5-08: a refused entry gives no version and no component.
    "unavailable-with-refused-marketplace-entry-note": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "unavailable",
          name: "hook-kit",
          reasons: ["invalid manifest"],
          notes: ["malformed marketplace entry: strict: must be boolean"],
          componentsResolved: false,
        },
      },
    },

    // D-CPL5-02: the note names the code point, and never the name.
    "unavailable-with-refused-plugin-json-name-note": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "unavailable",
          name: "hook-kit",
          version: "1.0.0",
          description: "Adds a guard to each prompt.",
          reasons: ["invalid manifest"],
          notes: [
            "refused plugin.json name: must not contain a space, a control character, or a direction character (U+202E)",
          ],
          componentsResolved: true,
          components: {
            skills: ["guard"],
          },
        },
      },
    },

    // D-CPL5-08: the note holds no text of the file.
    "unavailable-with-unparseable-plugin-json-note": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "unavailable",
          name: "hook-kit",
          version: "1.0.0",
          description: "Adds a guard to each prompt.",
          reasons: ["unparseable"],
          notes: ["plugin.json is not valid JSON"],
          componentsResolved: true,
          components: {
            skills: ["guard"],
          },
        },
      },
    },

    "state-only-installed-single-scope": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "installed",
          name: "alpha",
          version: "1.0.0",
          reasons: ["not in manifest"],
          componentsResolved: true,
          components: {
            skills: ["alpha-skill"],
          },
        },
      },
    },

    "state-only-installed-renamed": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          name: "alpha",
          status: "installed",
          version: "1.0.0",
          components: { skills: ["alpha-skill"] },
          componentsResolved: true,
          reasons: ["not in manifest"],
          notes: ['Renamed to "beta" in the "mp" marketplace'],
        },
      },
    },

    // WFLW-04: the state-only arm's `workflows:` line. The names are the
    // generated installed names the record holds, which is why they carry the
    // `<plugin>:` prefix the manifest-backed arm's source names do not.
    "state-only-installed-with-workflows": {
      pi: piWithAllLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "installed",
          name: "alpha",
          version: "1.0.0",
          reasons: ["not in manifest"],
          componentsResolved: true,
          components: {
            skills: ["alpha-skill"],
            workflows: ["alpha:changelog", "alpha:release"],
          },
          requires: [{ companion: "pi-dynamic-workflows", missing: false }],
        },
      },
    },

    "state-only-partially-installed-single-scope": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "partially-installed",
          name: "alpha",
          version: "1.0.0",
          reasons: ["not in manifest", "lsp"],
          componentsResolved: true,
          components: {
            skills: ["alpha-skill"],
          },
        },
      },
    },

    "state-only-installed-with-hooks": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "installed",
          name: "alpha",
          version: "1.0.0",
          reasons: ["not in manifest"],
          componentsResolved: true,
          components: {
            hooks: [{ event: "Stop" }, { event: "PreToolUse", matcher: "Bash" }],
            skills: ["alpha-skill"],
          },
        },
      },
    },

    "installed-hooks-held-by-another-plugin": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "acme",
        marketplaceScope: "project",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "installed",
          name: "acme-tools",
          version: "1.0.0",
          componentsResolved: true,
          components: { hooks: [{ event: "PreToolUse", matcher: "Bash" }] },
          notes: [
            'the hooks do not run: "tools" is also the name of core@other [user], and one plugin per name runs its hooks. Disable or uninstall the copy that you do not need.',
          ],
        },
      },
    },

    // ENBL-16 / ENBL-17: a recorded-but-disabled record the manifest no longer
    // declares. `status: "disabled"` on a `PluginInfoRow` is what the reroute
    // added: the row travels the shared block builder, so it carries the
    // component inventory the disable preserved (ENBL-18) and the hook entries
    // the record holds -- the materialized configuration is gone. `reasons`
    // carries the absence token ALONE: a persisted unsupported kind would be
    // suppressed on this row (ENBL-16 / D-100-07), so no fixture can show one.
    "state-only-disabled-with-components": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "disabled",
          name: "alpha",
          version: "1.0.0",
          reasons: ["not in manifest"],
          componentsResolved: true,
          components: {
            hooks: [{ event: "SessionStart" }, { event: "PostToolUse", matcher: "Read" }],
            skills: ["alpha-skill"],
          },
        },
      },
    },

    // D-96-04: `--fetch` against a manifest-absent installation record. This is
    // a CASCADE row, not a `PluginInfoRow`: the standalone info status set
    // admits no `skipped`. The `severity: "warning"` on the row is what selects
    // the `needs attention` summary and the second `notify` argument.
    "state-only-fetch-skipped": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "skipped",
                name: "alpha",
                version: "1.0.0",
                reasons: ["not in manifest"],
                severity: "warning",
              },
            ],
          },
        ],
      },
    },

    // D-96-04: `--fetch` against an all-disabled marketplace. Same cascade row
    // shape as the state-only note above, with the reason token that names the
    // OTHER cause of a skipped fetch -- a disabled record has no materialized
    // artifacts to refresh (ENBL-02).
    "disabled-fetch-skipped": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "skipped",
                name: "alpha",
                version: "1.0.0",
                reasons: ["already disabled"],
                severity: "warning",
              },
            ],
          },
        ],
      },
    },

    // D-96-04 / MSG-GR-3: the two skip causes in ONE run. This is the byte
    // shape `info-manifest-absent.test.ts`'s mixed-run test pins by index --
    // plural summary, two marketplace headers, one reason token each, ordered
    // project-first by SCOPE rather than grouped by the arm that produced the
    // row. It composes the two states above; it is not a third cause.
    "mixed-fetch-skipped": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "skipped",
                name: "alpha",
                version: "1.0.0",
                reasons: ["already disabled"],
                severity: "warning",
              },
            ],
          },
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "skipped",
                name: "alpha",
                version: "2.0.0",
                reasons: ["not in manifest"],
                severity: "warning",
              },
            ],
          },
        ],
      },
    },

    "available-single-scope": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "available",
          name: "chat-helper",
          version: "0.5.0",
          description: "Quick chat helper plugin; experimental.",
          componentsResolved: true,
          components: {
            commands: ["chat"],
            skills: ["chat-init"],
          },
        },
      },
    },

    "available-with-display-values": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "tools",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "available",
          name: "alpha",
          version: "1.0.0",
          description: "Formats code on every save.",
          displayName: "Alpha Tools",
          author: { name: "Ann Author", email: "ann@example.com", url: "https://ann.example/" },
          homepage: "https://example.com/alpha",
          repository: "https://github.com/acme/alpha",
          license: "MIT",
          keywords: ["format", "style"],
          category: "development",
          tags: ["beta", "tools"],
          componentsResolved: true,
          components: { skills: ["alpha-skill"] },
        },
      },
    },

    // OUT-03 / DFEN-04: the `available-single-scope` row above whose
    // marketplace ENTRY declares `defaultEnabled: false`. The info surface
    // states the fact through the reason brace the row already had, so the two
    // renders differ by that brace alone -- no extra body line, description and
    // component lines untouched. The claim is entry-derived, so nothing on disk
    // is read to answer it. Severity `info`; no reload-hint (read-only surface).
    "available-installs-disabled": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "available",
          name: "chat-helper",
          version: "0.5.0",
          description: "Quick chat helper plugin; experimental.",
          componentsResolved: true,
          components: {
            commands: ["chat"],
            skills: ["chat-init"],
          },
          reasons: ["installs disabled"],
        },
      },
    },

    "unavailable-single-scope": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "unavailable",
          name: "legacy-plugin",
          version: "0.1.0",
          description: "Old plugin that declares hooks; not installable in Pi.",
          reasons: ["unsupported hooks"],
          componentsResolved: false,
        },
      },
    },

    // ANAME-07: a left-out server is named with the feature that blocks it,
    // beside the supported server, all sorted by name.
    "partially-available-with-unsupported-mcp": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "partially-available",
          name: "db-tools",
          version: "1.0.0",
          description: "Database tools for everyday queries.",
          reasons: ["unsupported mcp"],
          componentsResolved: true,
          components: {
            mcp: [
              { name: "plugin:db-tools:db", registeredName: "plugin_db-tools_db_" },
              {
                name: "plugin:db-tools:live",
                registeredName: "plugin_db-tools_live_",
                unsupportedFeature: "ws",
              },
            ],
          },
          requires: [{ companion: "mcp", missing: false }],
        },
      },
    },

    // D-PO3-01: an unset required option never changes the verdict, so the
    // not-installed row stays available. D-PO3-06: the options line shows the
    // options that the plugin's files declare.
    "available-with-unset-options": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "available",
          name: "deploy-tools",
          version: "1.0.0",
          description: "Deployment tools for everyday releases.",
          options: [
            { key: "token", title: "Token", required: true, sensitive: false, state: "not-set" },
            { key: "region", title: "Region", required: true, sensitive: false, state: "not-set" },
          ],
          componentsResolved: true,
          components: { skills: ["deploy"] },
        },
      },
    },

    // D-PO3-06: the record's options with their states. A default alone sets no
    // option.
    "installed-with-options": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "installed",
          reasons: ["requires config"],
          name: "deploy-kit",
          version: "1.0.0",
          description: "Deployment tools for everyday releases.",
          options: [
            { key: "url", title: "Server URL", required: true, sensitive: false, state: "set" },
            { key: "mode", title: "Mode", required: false, sensitive: false, state: "not-set" },
            {
              key: "token",
              title: "API token",
              required: true,
              sensitive: true,
              state: "not-set",
            },
          ],
          componentsResolved: true,
          components: { skills: ["deploy"] },
          dependencies: ["helper@community-mp"],
        },
      },
    },

    // D-PO1-08: a saved value does not fit its option, so the row reads
    // `{invalid options}`, the option is not usable, and the note names the key
    // and the rule.
    "installed-with-refused-option": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "installed",
          name: "deploy-kit",
          version: "1.0.0",
          description: "Deployment tools for everyday releases.",
          reasons: ["invalid options"],
          options: [
            {
              key: "count",
              title: "Count",
              required: false,
              sensitive: false,
              state: "not-usable",
              reason: "count: It takes a number between 1 and 5.",
            },
          ],
          notes: ["count: It takes a number between 1 and 5."],
          componentsResolved: true,
          components: { skills: ["deploy"] },
        },
      },
    },

    // AVAR-04 / AVAR-05: a written server names its unset and withheld
    // variables in one pair of parentheses.
    "installed-with-mcp-variables": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "installed",
          name: "analytics",
          version: "1.0.0",
          description: "Product analytics tools.",
          componentsResolved: true,
          components: {
            mcp: [
              {
                name: "plugin:analytics:api",
                registeredName: "plugin_analytics_api_",
                unsetVariables: ["ANALYTICS_TOKEN"],
                withheldVariables: ["ANTHROPIC_API_KEY"],
                status: "needs authentication",
              },
            ],
          },
          requires: [{ companion: "mcp", missing: false }],
        },
      },
    },

    // ASTAT-01: each written server shows the adapter's state; the left-out
    // server keeps only its unsupported feature.
    "partially-installed-with-mcp-status": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "partially-installed",
          name: "ops-tools",
          version: "1.0.0",
          description: "Operations tools for everyday use.",
          reasons: ["unsupported mcp"],
          componentsResolved: true,
          components: {
            mcp: [
              {
                name: "plugin:ops-tools:alerts",
                registeredName: "plugin_ops-tools_alerts_",
                status: "cached, connects on first use",
              },
              {
                name: "plugin:ops-tools:builds",
                registeredName: "plugin_ops-tools_builds_",
                status: "failed",
              },
              {
                name: "plugin:ops-tools:live",
                registeredName: "plugin_ops-tools_live_",
                unsupportedFeature: "ws",
              },
              {
                name: "plugin:ops-tools:logs",
                registeredName: "plugin_ops-tools_logs_",
                status: "not connected",
              },
              {
                name: "plugin:ops-tools:metrics",
                registeredName: "plugin_ops-tools_metrics_",
                status: "disabled",
              },
            ],
          },
          requires: [{ companion: "mcp", missing: false }],
        },
      },
    },

    // ASTAT-01: a blocked project server reads `pending approval`.
    "installed-with-mcp-pending-approval": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "project",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "installed",
          name: "deploy-tools",
          version: "1.0.0",
          description: "Deployment tools for this project.",
          componentsResolved: true,
          components: {
            mcp: [
              {
                name: "plugin:deploy-tools:deploys",
                registeredName: "plugin_deploy-tools_deploys_",
                status: "pending approval",
              },
            ],
          },
          requires: [{ companion: "mcp", missing: false }],
        },
      },
    },

    // ASTAT-02: a usable snapshot that does not list the server reads `not loaded`.
    "installed-with-mcp-not-loaded": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "installed",
          name: "ticket-tools",
          version: "1.0.0",
          description: "Ticket tools for everyday use.",
          componentsResolved: true,
          components: {
            mcp: [
              {
                name: "plugin:ticket-tools:tickets",
                registeredName: "plugin_ticket-tools_tickets_",
                status: "not loaded",
              },
            ],
          },
          requires: [{ companion: "mcp", missing: false }],
        },
      },
    },

    "installed-both-scopes-fan-out": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info-cascade",
        blocks: [
          {
            kind: "plugin-info",
            marketplaceName: "mp",
            marketplaceScope: "project",
            marketplaceDetails: { autoupdate: true },
            plugin: {
              status: "installed",
              name: "foo",
              version: "1.0.0",
              componentsResolved: true,
              components: { skills: ["s1"] },
            },
          },
          {
            kind: "plugin-info",
            marketplaceName: "mp",
            marketplaceScope: "user",
            marketplaceDetails: { autoupdate: false },
            plugin: {
              status: "installed",
              name: "foo",
              version: "2.0.0",
              componentsResolved: true,
              components: { agents: ["a1"] },
              requires: [{ companion: "pi-subagents", missing: false }],
            },
          },
        ],
      },
    },

    // ASTAT-01: the adapter runs the project entry, so the user row's server is overridden.
    "installed-both-scopes-mcp-overridden": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info-cascade",
        blocks: [
          {
            kind: "plugin-info",
            marketplaceName: "mp",
            marketplaceScope: "project",
            marketplaceDetails: { autoupdate: false },
            plugin: {
              status: "installed",
              name: "ops-tools",
              version: "1.0.0",
              componentsResolved: true,
              components: {
                mcp: [
                  {
                    name: "plugin:ops-tools:alerts",
                    registeredName: "plugin_ops-tools_alerts_",
                    status: "connected",
                  },
                ],
              },
              requires: [{ companion: "mcp", missing: false }],
            },
          },
          {
            kind: "plugin-info",
            marketplaceName: "mp",
            marketplaceScope: "user",
            marketplaceDetails: { autoupdate: false },
            plugin: {
              status: "installed",
              name: "ops-tools",
              version: "1.0.0",
              componentsResolved: true,
              components: {
                mcp: [
                  {
                    name: "plugin:ops-tools:alerts",
                    registeredName: "plugin_ops-tools_alerts_",
                    status: "overridden by project scope",
                  },
                ],
              },
              requires: [{ companion: "mcp", missing: false }],
            },
          },
        ],
      },
    },

    // INFO-09: the same fan-out when NEITHER scope's manifest declares the
    // plugin. Both blocks are `(installed) {not in manifest}` rather than
    // `(failed)`, so they join one `info` cascade instead of being separated
    // into two `error` notifications by the GRAM-04 failure split.
    "state-only-installed-both-scopes-fan-out": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info-cascade",
        blocks: [
          {
            kind: "plugin-info",
            marketplaceName: "mp",
            marketplaceScope: "project",
            marketplaceDetails: { autoupdate: false },
            plugin: {
              status: "installed",
              name: "alpha",
              version: "1.0.0",
              reasons: ["not in manifest"],
              componentsResolved: true,
              components: { skills: ["alpha-skill"] },
            },
          },
          {
            kind: "plugin-info",
            marketplaceName: "mp",
            marketplaceScope: "user",
            marketplaceDetails: { autoupdate: false },
            plugin: {
              status: "installed",
              name: "alpha",
              version: "1.0.0",
              reasons: ["not in manifest"],
              componentsResolved: true,
              components: { skills: ["alpha-skill"] },
            },
          },
        ],
      },
    },

    // RSTA-01 / D-80-04: info-surface row for a not-installed git-source plugin
    // whose clone/mirror is not materialized. The status glyph is `◌`
    // (`pluginInfoStatusGlyph` remote arm) and the row reads `(remote)`. The
    // `componentsResolved: false` arm keeps the `components: not resolved`
    // marker (existing wording preserved) -- an unfetched source has no warm
    // tree to resolve. Severity `info`.
    "remote-single-scope": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "remote",
          name: "git-helper",
          version: "0.5.0",
          description: "Git-source helper plugin; not yet fetched.",
          componentsResolved: false,
        },
      },
    },

    "remote-single-scope-with-dependencies": {
      pi: piWithBothLoaded(),
      message: {
        kind: "plugin-info",
        marketplaceName: "community-mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "remote",
          name: "git-helper",
          version: "0.5.0",
          description: "Git-source helper plugin; not yet fetched.",
          componentsResolved: false,
          // Pre-rendered from the marketplace entry, the only offline source for a cold clone (D-01-32).
          dependencies: ["helper@community-mp"],
        },
      },
    },

    "missing-plugin-not-in-manifest": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        kind: "plugin-info",
        marketplaceName: "mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          status: "failed",
          name: "ghost-plugin",
          reasons: ["not in manifest"],
          // The renderer's standard-body path runs the components switch
          // unconditionally; use `componentsResolved: true` with empty
          // components so no `components: not resolved` marker appears
          // (the failed row is its own structural signal; INFO-05's
          // marker is reserved for installed/available external sources).
          componentsResolved: true,
          components: {},
        },
      },
    },

    "missing-plugin-renamed": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        kind: "plugin-info",
        marketplaceName: "mp",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: {
          name: "alpha",
          status: "failed",
          components: {},
          componentsResolved: true,
          reasons: ["not in manifest"],
          notes: ['Renamed to "beta" in the "mp" marketplace'],
        },
      },
    },

    "missing-marketplace-not-added-absent-from-both": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      // TYPE-01 variant. `name` carries the MARKETPLACE name (the user-facing
      // failure is "the marketplace is not added"). `scope` OMITTED -> no
      // bracket. Byte form unchanged (`⊘ ghost-mp (failed) {marketplace not added}`).
      message: {
        kind: "marketplace-not-added",
        name: "ghost-mp",
      },
    },

    "missing-marketplace-not-added-scope-mismatch": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      // TYPE-01 variant. `--scope user` requested explicitly -> renderer emits
      // the `[user]` bracket. Byte form unchanged
      // (`⊘ ghost-mp [user] (failed) {marketplace not added}`).
      message: {
        kind: "marketplace-not-added",
        name: "ghost-mp",
        scope: "user",
      },
    },
  },
};
