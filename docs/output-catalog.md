# Command Output Catalog

Per-command rendered output for each user-visible state. Every output follows the structured `NotificationMessage` contract, which is owned by `extensions/pi-claude-marketplace/shared/notification-types.ts`, rendered by `notification-grammar.ts`, folded by `notification-summary.ts`, and emitted by `notification-dispatch.ts`. Redaction is in `redact-absolute-paths.ts`, and stable name/scope ordering is in `compare-name-scope.ts`. Every fenced output block in this catalog is byte-equal to what `notify()` emits given a corresponding structured fixture, and the blocks of the two state-generation sections are byte-equal to what `notifyStateGenerationSkipped` and `notifyStateGenerationRefused` emit, and the blocks of the two scope-roots sections are byte-equal to what `notifyScopeRootsShared` and `notifyScopeRootsRefused` emit, and the blocks of the workflow-folder-shared section are byte-equal to what `notifyWorkflowFolderShared` emits, and the blocks of the search section are byte-equal to what `notifySearchWithContext`, `notifyUsageError`, and `notifyUsageInfo` emit; `test/architecture/catalog-uat/catalog-contract.test.ts` drives that byte-equality as the user-contract gate.

## Conventions

### Glyphs

- `●` -- filled circle. On plugin rows: plugin is installed or pending a positive transition (covers `(installed)`, `(updated)`, `(reinstalled)`, `(upgradable)`, the currently-clean `(partially-upgradable)` -- both the list-inventory row and the manual update-decline row (XSURF-03) -- and the pending-tense `(will install)` / `(will enable)` / `(will update)`). On marketplace headers: success / OK / state-changing outcome (`(added)`, `(removed)`, `(updated)`, and the list-surface label form, including the bare pending-preview header a marketplace add/remove renders).
- `○` -- empty circle. On plugin rows: plugin is not installed and there is no error -- `(available)` (declared but never installed), `(uninstalled)` (explicitly removed), or the pending-tense `(will uninstall)`. Never used on marketplace headers.
- `⊘` -- prohibited symbol. On plugin rows: error / blocked state -- `(unavailable)`, `(skipped)`, `(failed)`, `(manual recovery)`. On marketplace headers: `(failed)` only.
- `⊖` -- circled minus. On plugin rows: a partially-available plugin whose components would be dropped under `--partial` -- `(partially-available)` only, on the list / info inventory surfaces AND the install-failure surface (XSURF-01). Stays in the circled-operator family with `⊘` but reads "diminished / components dropped" rather than "blocked". Not used on marketplace headers.
- `◉` -- fisheye (a filled circle inside a ring). On plugin rows: a recorded-installed plugin that currently re-resolves `partially-available` -- `(partially-installed)` only, on the list / info inventory surfaces AND the install / update / enable success surfaces (FSTAT-02). Distinct from the clean `(installed)` row's `●` so a degraded install is visually separable. Not used on marketplace headers.
- `◌` -- dotted circle. On plugin rows: a not-installed git-source plugin whose clone/mirror is not yet materialized locally -- `(remote)` only (RSTA-01 / D-80-01). Not used on marketplace headers.
- `◍` -- circle with vertical fill. On plugin rows: deliberate, user-requested disabled state -- `(disabled)` realized inventory row and `(will disable)` pending-tense row (D-80-01: reassigned from `◌`). Not used on marketplace headers.

### Always-marketplace-header form

Every `notify()` output begins with a marketplace header at column 0; plugin rows are indented two spaces beneath. A single-plugin install renders as a marketplace header + one indented plugin row; a header-only command (`marketplace add`, `marketplace autoupdate`, `bootstrap`, an _empty_ `marketplace remove`, `marketplace update` with no plugin children) renders the header alone with `plugins: []`. A non-empty `marketplace remove` renders the header plus one indented `(uninstalled)` row per unstaged plugin (D-22-02). The grammar is uniform across every command surface. The result of `search` is the one exception: its rows stand at column 0, with no marketplace header (see [Search row shape](#search-row-shape)).

### Marketplace header shape

| Marketplace status                         | Header byte form (where `M` = name, `S` = scope) |
| ------------------------------------------ | ------------------------------------------------ |
| `added`                                    | `● M [S] (added)`                                |
| `removed`                                  | `● M [S] (removed)`                              |
| `updated`                                  | `● M [S] (updated)`                              |
| `failed`                                   | `⊘ M [S] (failed)`                               |
| `undefined`, no `details`                  | `● M [S]` (bare label header)                    |
| `undefined`, `details.autoupdate === true` | `● M [S] <autoupdate>`                           |

On THIS list surface (mp.status === undefined) the marker token `<autoupdate>` appears via the `MarketplaceDetails` field. The state-change arms (`added` / `removed` / `updated` / `failed`) carry the status token in `(...)` and never carry the marker token. On the list surface `<no autoupdate>` is not emitted -- the absence of the `<autoupdate>` marker conveys autoupdate-off. (The explicit `<no autoupdate>` off-marker IS emitted on the separate `marketplace autoupdate` / `noautoupdate` flip surface per UXG-04; see [`## /claude:plugin marketplace autoupdate|noautoupdate <name>`](#claudeplugin-marketplace-autoupdatenoautoupdate-name).) The `details.lastUpdatedAt` field is retained in state/type but is NOT rendered on the list surface (UXG-01 -- the raw ISO timestamp is noise and meaningless for path-source marketplaces).

### Plugin row shape

```text
<icon> <name> [<scope>]? <version-token>? (<status>) {<reasons>}?
```

- `<icon>` -- one of `●` / `○` / `⊘` / `⊖` / `◉` / `◌` / `◍` per the effective-state rule above. The seven characters are the seven `ICON_*` constants `shared/notification-grammar.ts` exports; the COMPAT-01 gate pins each code point and the export count.
- `<name>` -- the plugin name from `p.name`. The `@<marketplace>` suffix is NEVER emitted on a plugin row; the marketplace is already in the header above. A `search` row is the exception: it has no header, so it names its marketplace as `<name>@<marketplace>` (see [Search row shape](#search-row-shape)).
- `[<scope>]` -- emitted ONLY in the orphan-fold case (plugin's `scope` field is explicitly set AND differs from the marketplace's scope). Same-scope rows omit the bracket because the header carries it. The `available`, `partially-available`, and `unavailable` variants have no `scope` field at all (SNM-11 carve-out) and never emit the bracket. A `search` row is the exception: every search row emits the bracket, `available` rows included (see [Search row shape](#search-row-shape)).
- `<version-token>` -- `v<version>` on most variants when `version` is set; `v<from> → v<to>` on the `updated` variant (required from-/to-fields per D-15-04), and on the pending-tense `will update` row (D-14); on a `reinstalled`, `partially-installed`, or `failed` row whose producer knows a move (UPR-03); on a same-version move to a new commit each side is followed by its short commit in parentheses, `v1.0.0 (a1b2c3d) → v1.0.0 (2222333)` (UPR-02). A reinstall, a change of component names or support for a previously unsupported component kind can cause such a move. An `updated` or `will update` row with only a change of component names shows a single version. A persisted PI-7 hash-version (`hash-<12hex>`) renders as a git-style short SHA `v#<7hex>` -- the `hash-` prefix is stripped and only the first 7 of the 12 hex chars are shown (matching git `--short=7`); e.g. `hash-2ea95f85703d` renders `v#2ea95f8`. Persistence is unchanged (`state.json` keeps the full `hash-<12hex>`, PI-7 intact, no migration); the short form exists only at render time (SNM-35, D-23-04 / D-23-05).
- `(<status>)` -- the discriminator literal. `(manual recovery)` includes the space verbatim.
- `{<reasons>}` -- single brace block, comma-space separated, emitted only on the 18 reason-bearing variants and only when the composed reasons list is non-empty. A variant is reason-bearing when its message interface in `shared/notification-types.ts` declares a `reasons` field; that set is `installed | updated | reinstalled | uninstalled | available | unavailable | upgradable | failed | skipped | manual recovery | will uninstall | will update | disabled | partially-installed | partially-upgradable | partially-available | remote | configured`, listed in `PluginStatus` order. The remaining 3 of the 21 plugin statuses (`will install`, `will enable`, `will disable`) have no `reasons` field and therefore cannot carry a brace. On `installed`, `updated`, `reinstalled`, `uninstalled`, `available`, `will uninstall`, `will update`, `disabled`, `remote` and `configured` the `reasons` field is OPTIONAL, and a producer with nothing to state omits it: for example, the list inventory row stamps `installed` for the durable absence fact (INV-01) and the install cascade stamps it for `orphan rewake` (SURF-05). When the composed list is empty -- no typed reasons and no soft-dependency marker -- `composeReasons` returns the empty string and NO brace is emitted, so the row renders with the status token as its last token.

### Text of an author

A description, a version, an owner, a note, and the name of a component come from the author of a plugin or a marketplace. Each shows as one plain line (D-CPL5-05). Escape sequences disappear. Line breaks, controls and direction controls become spaces. Runs of whitespace collapse to one space. Each info field ends after at most 4,096 code points. A cause shows hidden characters as code points and preserves line breaks supplied by the extension. Owner links use the canonical HTTP or HTTPS address with an ASCII host. Links with credentials or over 4,096 characters are omitted.

### Conditional plugin-row scope bracket

The plugin-row `[<scope>]` bracket is emitted ONLY when the plugin's `scope` field is set and differs from the parent marketplace's scope (the orphan-fold case per D-16-17). Same-scope rows inherit the marketplace's scope from the header and omit the bracket. The `available` and `unavailable` variants have no `scope` field by construction (SNM-11) and never carry the bracket regardless of context. The result of `search` is the exception: every search row carries the bracket, because no header carries the scope (see [Search row shape](#search-row-shape)).

### Indentation discipline

- Marketplace header at column 0.
- Plugin rows at 2-space indent.
- Per-plugin cause-chain trailer (`failed | manual recovery` variants carrying `cause?: Error`) at 4-space indent below the plugin row.
- `rollbackPartial` child rows on `failed` variants at 4-space indent (each phase: `[<phase>] (rollback failed)`); each phase's optional `cause?: Error` renders a 6-space-indent cause-chain trailer below it.
- One blank line between marketplace blocks.
- Exception: the rows of `search` stand at column 0, with the description line at 4-space indent (see [Search row shape](#search-row-shape)).

This 0 / 2 / 4 / 6 ladder is the byte-exact contract `notify()` emits at the `ctx.ui.notify` boundary, captured **before** any markdown/tui display layer. The interactive pi-tui markdown renderer can add a single leading space when it displays the message, so a header may **appear** at one space and plugin rows at three (a "1/3" visual). That appearance is a display-layer artifact, not a renderer deviation: the binding contract is the pre-tui byte ladder above, which `test/architecture/catalog-uat/catalog-contract.test.ts` (byte-equality against this document) and the renderer indent cases in `test/shared/notification-dispatch.test.ts` (explicit leading whitespace inside the expected strings) both lock at 0 / 2 / 4 / 6 (SNM-38 / G-MIL-03, D-25-09 -- refuted: not a renderer bug).

### Search row shape

`/claude:plugin search` prints one ranked list of rows, not a block per marketplace:

```text
<icon> <plugin>@<marketplace> [<scope>] <version-token>? (<status>) {<reasons>}?
    <display name> -- <description>
```

- The rows stand at column 0, with no marketplace header, because the list is ranked across marketplaces.
- The marketplace of the row follows the plugin name, after `@`.
- The `[<scope>]` bracket is on every row, also with `--scope`.
- The icon, the version token, the status, and the reasons are the ones of the `list` row for the same plugin and scope (SROW-02).
- The display name and description share one line at a four-space indent. Either can stand alone. As in `list`, each comes from the entry or the local manifest, and the line stops at 66 characters (SROW-03).
- A catalog that cannot be read shows its failed marketplace header, such as `⊘ broken [user] (failed)`, after the rows and one blank line (SRCH-08). When a catalog failed, the output starts with the error summary line and a blank line. The summary line is `A marketplace operation has failed.` for one failed catalog and `Some marketplace operations have failed.` for more than one.
- The tally line reads `Plugin search:`, then the failure count when a catalog failed, then `<m> matched`, then `<n> not shown` only when the limit cut the list (SRCH-09). `<m>` counts every match, also the matches that are not shown.
- With no row and no failed catalog, the whole output is `Plugin search: nothing matched.` (SRCH-06).

### Clone transport lines

A marketplace block or a plugin row whose command cloned a GitHub repository names the transport of that clone, as Claude Code's progress lines do (D-SG-22). These blocks and rows can carry the lines:

- The marketplace blocks of `marketplace add`, `marketplace update`, and the PUP-2 marketplace sync of `plugin update`.
- The separate block of a dependency's marketplace that an install adds to its scope (D-MF-04). This block holds no plugin rows, and it shows only when that add cloned.
- The blocks and rows of a bulk update that changed nothing. That update keeps the block of a marketplace sync that cloned, and the up-to-date row of each plugin that it cloned.
- The plugin rows of every install, update, reinstall, fetch, `info --fetch`, enable, apply, and import outcome that follows a clone, the `skipped`, `partially-upgradable`, `manual recovery`, and `disabled` rows included.
- The failed row of an enable whose cascade failed. That row carries the lines of the cascade member that failed, labelled with the name of that member.

The first line is one of four:

```text
Cloning via SSH: <url>
Cloning via HTTPS: <url>
Cloning via HTTP: <url>
SSH not configured, cloning via HTTPS: <url>
```

`Cloning via SSH` means the clone ran over SSH. `SSH not configured, cloning via HTTPS` means the ssh probe found that the user's ssh does not sign in to github.com. `Cloning via HTTPS` means the clone ran over HTTPS with no such choice: the source was a GitHub https URL, or a transport was forced. `Cloning via HTTP` names a GitHub address written with `http://` and cloned as written (IN-A-02). Claude Code has no such line. Each retry adds one more line:

```text
<T1> clone failed, retrying with <T2>: <url>
```

`<T1>` is the transport of the attempt before it, and `<T2>` and `<url>` are those of the retry. A failed block or row keeps the lines of every attempt it made, and a clone that failed over both transports shows both attempts in its cause. The lines sit 2 spaces under a marketplace header, and 4 spaces under a plugin row, after its description and before its hint and cause lines. JSON carries the same note as `clone.note`, `clone.url`, and `clone.retries` (`docs/json-output.md`). A line that names another plugin's clone starts with that plugin's `<plugin>@<marketplace>` and a colon, such as `dep@gits: Cloning via SSH: <url>`, and JSON carries that name as `clone.plugin`. Only the failed row of an enable shows such a line. A command that cloned nothing (a warm or current clone, a path source, a hosted catalog, a host that is not GitHub) shows no such line.

### Component names line

When a command changes the prefix of an installed plugin's components, the row shows both prefixes after any clone lines and before the hint or cause.

```text
    component names: acme-tools: → tools:
```

An `updated`, `reinstalled`, `installed` or `partially-installed` row can show this line. A `will update` row shows the prefixes that `apply` plans to change. A failed operation and a fresh install never show it. `reset` installs the plugin from scratch, so it has no previous prefix to report. The [JSON row](json-output.md#component-names) carries the prefixes as `componentNames.from` and `componentNames.to` without the trailing colons.

### Reasons rendering

`{renamed}` or `{removed from marketplace}` appears on `(will uninstall)` in the preview and before `data kept` on `(uninstalled)` after apply. If only the config key changes, both show `(skipped)` with the same reason.

Reasons render inside a single `{}` block, comma-space separated. Each reason is 1-3 words lowercase, hyphenated where natural (`{up-to-date}`, `{rollback partial}`, `{not in manifest}`). Typed-kind carve-outs render `{lsp}` for `lspServers`. HOOK-04 / D-58-02: `{unsupported hooks}` is a normal 2-word reason: the `hooks` component kind is supported, and the reason is sourced through `shared/probe-classifiers.ts::narrowResolverNotes` against `parseHooksConfig` prefix tokens. The `Reason` union in `extensions/pi-claude-marketplace/shared/notification-types.ts` defines the closed set. `test/architecture/notify-closed-set-locks.test.ts` pins its size, and `test/architecture/compat-01-no-expansion.test.ts` pins its membership. `{unsupported mcp}` (ANAME-07) is the one aggregate reason for a plugin whose MCP server uses a Claude Code feature that the active MCP implementation cannot run. Like `{unsupported hooks}`, it comes from a typed kind (`mcpServers`), not from a resolver note. `{git missing}` (D-SG-07) is the reason for a git-source operation that found no usable git on PATH, and the requirement text rides the row's cause line. `{workflow folder shared}` (D-SI-02 / WISO-01) is the reason for a project command that would place a workflow while this project's saved workflow folder is, or may be, the user's; it rides a `(failed)` plugin row of install, import, enable, update, marketplace update, reinstall, apply, and reset. `{workflow name taken}` (D-SI-02 / WISO-02) is the reason for a placement whose target name holds another installation's file or a file that no installation record claims; it rides a `(failed)` plugin row of the same commands. `{workflow kept}` (D-SI-02 / WISO-04) marks a removal that kept a workflow file in a shared workflow folder because the other scope, or the project in the home folder, also claims it; it rides an `(uninstalled)` or `(disabled)` row of uninstall, prune, disable, marketplace remove, apply, and reset. While the other side's records cannot be read, a removal refuses the plugin instead, with a `(failed)` `{unreadable}` row, whose `cause:` line names the installation record to repair. `{invalid options}` (D-PO1-08) is the reason for a saved option value that does not fit its option. It rides the plugin's row of the load, `list`, and `info`, and a `(failed)` row of `/claude:plugin configure`, where it also stands for a key that the plugin does not declare and for a typed value that does not fit. The option keys ride the row's cause line or the `info` surface, and no text repeats a value (D-PO1-09). `{unreadable}` means that the saved values, or the options in an installation record, cannot be read. `workflows` carries no unsupported-kind carve-out: the kind is a fully supported bridge, not a probed carve-out like `lspServers`.

An `unavailable` row takes its reasons from the resolver notes through `narrowResolverNotes`. When every note names an unsupported kind, the plugin is unavailable only because it has no supported component, and the row shows each kind's own token through `narrowKindNotes` (D-NSC-01). On such a row, `{unsupported hooks}` and `{unsupported mcp}` come from the notes. A kind note beside a structural note reads `{unsupported source}` (D-90-05). Partial rows derive typed unsupported kinds through `narrowUnsupportedKinds`.

Multi-reason emit order is contractual. `composeReasons` joins in ARRAY order, so the order the orchestrator writes into `reasons[]` is the order the brace shows, and the resolve step appends soft-dependency markers AFTER every typed reason (MSG-GR-4). The orchestrators write the record's relationship to its marketplace first and the facts about the install itself after it, which is why an absent-and-degraded row reads `{not in manifest, lsp}` and never the reverse (INV-02). The declared order of the `Reason` union is also fixed: a new token appends at the tail, and `test/architecture/compat-01-no-expansion.test.ts` pins the order.

The soft-dep markers `requires pi-subagents`, the three MCP markers `requires mcp`, `requires pi-mcp-adapter`, and `requires builtin mcp`, and `requires pi-dynamic-workflows` live INSIDE the same brace block as the variant's typed reasons (D-16-15 injection). The resolve step adds them from the plugin's `dependencies` field and the command's Pi-host snapshot; callers do not place them in `reasons` directly. A plugin has the `agents` dependency when it stages an agent or a hook that only pi-subagents can run: a hook on `SubagentStart` or `SubagentStop`, a tool hook of the plugin or of one of its skills whose exact-list matcher names only `Agent` and `Task`, or an `agent` hook of either (HMAT-01, HMAT-02, D-RG13-04). A matcher that names another tool too, or a regular expression, does not count. `composeReasons` formats the already-resolved list. Marker order inside the brace is `agents`, `mcp`, `workflows` -- appended, never interleaved, so adding a companion leaves every existing brace byte-unchanged. The MCP marker follows the active implementation and the row's `runEvery`, the implementations that run every server that at least one of them can run (D-MB-07). An `mcp_tool` hook of the plugin or of one of its skills counts there as a part that only pi-mcp-adapter runs, also in a plugin with no server (D-RG14-04). If the active implementation runs every server, the row shows no MCP marker. If another implementation is active, the row shows the marker of the implementation that is not active. If no implementation is active, the row shows `requires pi-mcp-adapter` or `requires builtin mcp` when only that one runs every server, and `requires mcp` otherwise. A `partially-installed` list row that an implementation outside `runEvery` blocks carries the marker beside `{unsupported mcp}`. A plugin whose every server both implementations block, and that has no `mcp_tool` hook, gets no MCP marker. The 4 dep-bearing variants (`installed | updated | reinstalled | partially-installed`) declare the `dependencies` field per D-15-02 and WR-03; the other plugin statuses cannot emit soft-dep markers structurally. `partially-installed` is the one variant whose `dependencies` field is OPTIONAL: the install / update / enable success rows thread the staged counts, while the list / info inventory rows omit it so they carry no marker.

### Reload-hint trailer

`notify()` appends `<reload> to pick up changes` (with one blank line above the trailer) iff a row carries `needsReload: true`, which its producer stamps (RLD-02 / SNM-33 / D-22-01):

- The row of a realized install, update, reinstall, or uninstall stamps `true`.
- The realized `disabled` row of the `/claude:plugin disable` command stamps `true` (UAT-03). A `list` or `info` inventory row stamps `false`.
- The `configured` row of `/claude:plugin configure` stamps `true` for an enabled plugin and `false` for a disabled one, which reads its options when it is enabled (D-PO1-07). A `configured` row at `warning` severity stamps `true` too, because the values are saved and the next reload tries the failed file again.

`<reload>` is the reload command that the host offers (RELOADCMD-D1): `/reload` in Pi's terminal, which has Pi's own `/reload`, and `/claude:plugin reload` in another host that takes later commands. A one-shot run (print or json mode) gets no trailer, because its next run loads the change. The background update notice follows the same rule and leaves the reload out in a one-shot run. The JSON strategy carries `needsReload` in every mode. The blocks in this catalog show the terminal form.

The principle: marketplace records are bookkeeping, not Pi-visible resources; only plugin rows (skill / agent / command / MCP entry) are. A marketplace status alone (`added`, `removed`, `updated`, `autoupdate enabled`, `autoupdate disabled`) never warrants a `/reload` -- the trailer fires only when a plugin row stamps `needsReload: true`. A `failed` marketplace does NOT trigger the trailer (rolled-back state has nothing to reload). A failed-only cascade (no successful or state-changing rows) also suppresses the trailer.

The `installed` token straddles two surfaces: a list-only steady-state inventory row (emitted by `/claude:plugin list` for already-installed plugins) and a cascade-context install transition. The row's own `needsReload` stamp resolves the straddle: the list / info inventory row stamps `false`, and the row of the install cascade stamps `true`. `shouldEmitReloadHint` reads only that stamp, not the status token or the kind of the cascade. The `disabled` token resolves its inventory-vs-transition straddle the same way (UAT-03): the list / info inventory row stamps `false`, and the fresh row of the disable command stamps `true`.

### Severity routing

`notify()` takes the highest severity that the producers stamp on the rows (SEV-02). See "Severity routing" below.

For `error` and `warning` severity, `notify()` PREPENDS a one-line summary that counts the rows stamped `error` (error) or the rows stamped `warning` (warning) before the cascade body (UXG-07 / D-29-02). The composed body is `{summary}\n\n{cascade body}` -- the summary gives the host `Error:` / `Warning:` prefix a meaningful sentence to introduce. Info-severity cascades carry no summary line. See "Summary line" under "Severity routing" below.

### Autoupdate marker

The `<autoupdate>` marker appears on two surfaces: (1) the list-surface marketplace-header form (`mp.status === undefined`, `mp.details.autoupdate === true`) -- see "Marketplace header shape" above; and (2) the `marketplace autoupdate` / `noautoupdate` flip surface, where UXG-04 renders the marker as the flip outcome. The non-autoupdate state-change marketplace-header arms (`added` / `removed` / `updated` / `failed`) do not carry the marker. The two autoupdate surfaces differ in how they convey autoupdate-off: on the **list** surface `<no autoupdate>` is not emitted -- the absence of the `<autoupdate>` marker conveys autoupdate-off; on the **flip** surface the explicit `<no autoupdate>` off-marker IS emitted (UXG-04).

### Surfaces that `notify()` does not emit

`NotificationMessage` has no slot for free text, so `notify()` emits none of these:

- A preamble line above the marketplace blocks of `import` (D-17-09). The marketplace-header structure is the body.
- A recovery sentence above the reload-hint of a partly failed `marketplace remove` (D-17-09). The per-plugin cause-chain trailer and the cascade severity carry the recovery context.
- A diagnostic line under a failed marketplace header of `import` (D-17-09). A source mismatch renders as a `(failed)` plugin row with the typed reason `{source mismatch}`.
- A `(no plugins)` body line under a marketplace block. The empty `plugins: []` array is the structural representation (D-15-08), and the renderer emits the bare marketplace header alone.
- A top-level `(manual recovery)` line apart from the failed install row (D-17-10). `PluginManualRecoveryMessage` is a per-plugin variant inside a marketplace block.

The `(no marketplaces)` body sentinel (D-15-09 / D-16-17) is the structural representation of an empty top-level `marketplaces: []`, emitted by the renderer for the empty list-surface case.

______________________________________________________________________

## Severity routing

Each producer stamps a severity on its rows, and `notify()` takes the highest stamp (SEV-01, SEV-02). The table shows the usual stamp for each kind of row, highest first. The "Severity Routing" section of [`docs/messaging-style-guide.md`](messaging-style-guide.md) gives the full rule and the idempotent reasons. The severity arg is dispatched via the Pi-API's magic-string second-argument convention on `ctx.ui.notify`.

| Row                                                                                                                        | Usual stamp    | Trigger                                                                                                                                                            |
| -------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A plugin or marketplace row with `status === "failed"`                                                                     | `"error"`      | Failure-class payload (single or cascade). A `failed` row whose plugin stays installed and loading stamps `"warning"` (REC-05).                                    |
| A plugin row with `status === "manual recovery"`                                                                           | `"warning"`    | Manual-recovery anchor (always actionable).                                                                                                                        |
| A `skipped` row (plugin or mp) whose reasons are **not** all idempotent                                                    | `"warning"`    | An actionable skip (e.g. `{not in manifest}`, D-28-03), OR a skip with missing/empty reasons (D-28-08 safe default).                                               |
| A successful install, update, reinstall, or enable row whose declared companion is not loaded, or that shows an MCP marker | `"warning"`    | `companionSeverity` in `shared/notify-reasons.ts`.                                                                                                                 |
| A plugin whose hooks do not run or whose hooks replace another plugin's hooks                                              | `"warning"`    | `orchestrators/plugin/hook-names.ts`.                                                                                                                              |
| A `skipped` row with `{renamed}` or `{removed from marketplace}`                                                           | `"info"`       | Only the config key changes (D-CPL5-09).                                                                                                                           |
| A `configured` row that carries a `cause:` line                                                                            | `"warning"`    | The option values are saved, but an entry of `mcp-adapter.json` could not be brought up to date (D-PO1-07).                                                        |
| Every other row (incl. an **all-idempotent** skip)                                                                         | (omit 2nd arg) | Success / info path. A cascade whose only non-success rows are idempotent no-op skips (such as `up-to-date` and `already installed`) is info per UXG-02 / D-28-06. |

`notifyUsageError(ctx, run, UsageErrorMessage)` is structurally `"error"` severity (always). The on-the-wire string is `${message}\n\n${usage}`.

### Summary line (error / warning)

For `error` and `warning` severity, `notify()` prepends a human-readable summary line before the cascade body (UXG-07 / D-29-02/03/04). The composed on-the-wire body is `{summary}\n\n{cascade body}` (the reload-hint, if any, stays last). Info severity emits no summary line.

The summary counts the operations that drive the severity, by stamped severity, across both plugin and marketplace subjects:

| Severity  | Counts (D-02 / SEV-02)                                                      | Verb phrase                          |
| --------- | --------------------------------------------------------------------------- | ------------------------------------ |
| `error`   | plugin rows + marketplace rows with caller-stamped `severity === "error"`   | `has failed` / `have failed`         |
| `warning` | plugin rows + marketplace rows with caller-stamped `severity === "warning"` | `needs attention` / `need attention` |

Wording (OUT-02 / D-02): `[A|Some] <subject> operation[s] has/have failed | needs/need attention.` -- `subject` is `plugin` or `marketplace`; `A` for a single row, `Some` for more than one; `operation` / `operations` pluralized by count; `has failed` / `have failed` for error and `needs attention` / `need attention` for warning; terminal period kept. D-03: when a cascade's rows span BOTH plugin and marketplace subjects (load-time `reconcile`, `import`) the subject noun is dropped and all rows are counted uniformly (`[A|Some] operation[s] has/have failed | needs/need attention.`), detected at render time from the live row counts. Examples: `"A plugin operation has failed."`, `"Some plugin operations have failed."`, `"A marketplace operation has failed."`, `"Some operations have failed."` (mixed-subject), `"A plugin operation needs attention."`. The summary is computed structurally from the `NotificationMessage` traversal `computeSeverity` performs -- it is not caller-supplied free text, so it does not violate the "no top-level free text" principle (D-17-09).

______________________________________________________________________

## Status token reference

The table below holds ONE row per member of the `PluginStatus` union. Two members that render the same glyph get two rows and the Icon column repeats the character: `(installed)`, `(updated)`, `(reinstalled)`, `(upgradable)`, `(partially-upgradable)` and `(will install)` / `(will enable)` / `(will update)` all render `●`, and each keeps its own row, because the token is what the reader looks up and the glyph alone does not identify it.

A `search` row can carry every token that a `list` plugin row can carry except `(failed)`: `(installed)`, `(partially-installed)`, `(available)`, `(partially-available)`, `(unavailable)`, `(upgradable)`, `(partially-upgradable)`, `(disabled)`, and `(remote)`. It always carries the scope bracket (see [Search row shape](#search-row-shape)). So where a row below says that a token has no scope bracket or shows only on the plugin list, a `search` row is the exception.

| Token                    | Icon | Where it appears                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------ | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `(installed)`            | ●    | Plugin row -- `list` (steady-state inventory), install, import cascade, reinstall (rare), update (rare). On the list surface the same token is the steady-state inventory row; it does not trigger the reload-hint per SNM-15 / G-21-01, while the install/cascade transition does.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `(partially-installed)`  | ◉    | Plugin row -- list / info inventory surfaces AND the install / update / enable success cascades for a recorded-installed plugin that currently re-resolves `partially-available` (FSTAT-02 / D-66-03). DERIVED, never persisted. Carries the dropped-component kinds in the brace; the success rows also thread `dependencies`, so the soft-dep markers can follow the kinds in the same brace.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `(updated)`              | ●    | Plugin row -- update cascade, and `apply`'s catalog move (D-08); carries `v<from> → v<to>` version arrow.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `(reinstalled)`          | ●    | Plugin row -- reinstall cascade.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `(uninstalled)`          | ○    | Plugin row -- uninstall single-plugin, marketplace-remove partial success rows, `apply`'s rows of the plugins the config no longer declares, and reset's rows of the plugins the rebuild did not bring back (RST-07). The tokens it can carry, in this order: `{dependents unsatisfied}` (LOAD-03 / D-06-06), on the named plugin's row when other installed plugins still declared it, or `{dependency pruned}` (D-05-11 / PRUNE-04), on a dependency record `uninstall --prune` swept out after the named plugin; then the data-disposition marker `{data kept}`, stamped by `uninstall --keep-data` (DATA-01 / WR-06) on any `(uninstalled)` row, and by `reset --keep-data` (D-NBC-02) on every plugin row it reports, `(uninstalled)` included; then `{stale workflow command}` (WLIF-06), when the removal took a workflow file off disk whose command stays registered until a reload; and last `{workflow kept}` (D-SI-02 / WISO-04), when the removal kept a workflow file because the other scope, or the project in the home folder, also claims it. So a pruned dependency with its data kept reads `{dependency pruned, data kept}`. A bare row means the plugin's data directory went with it and, for the named plugin's own row, that no pruning happened. `marketplace remove` has no data opt-out, so its rows never carry `{data kept}`. A catalog removal shows `{removed from marketplace, data kept}` and a rename shows `{renamed, data kept}`. |
| `(available)`            | ○    | Plugin row -- `marketplace list` / plugin-list surface (no scope bracket per MSG-PL-6 / SNM-11). It admits exactly one entry-derived token, the author-declared `{installs disabled}` install-time-state marker, answered from the marketplace entry in the cached manifest and never from the plugin's own `plugin.json`, which this path declines to fetch (OUT-02 / OUT-05).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `(remote)`               | ◌    | Plugin row -- list / info / install-completion surfaces for a not-installed git-source plugin whose clone/mirror is not yet materialized locally (RSTA-01 / D-80-03). No scope bracket (SNM-11), and no probe-derived or soft-dependency-derived reason brace -- no materialized tree exists to derive one from. It admits exactly one entry-derived token, the author-declared `{installs disabled}` install-time-state marker, which needs no tree because the marketplace entry is readable from the cached manifest (OUT-05 / RSTA-01).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `(partially-available)`  | ⊖    | Plugin row -- list / info surfaces AND the install-failure surface (XSURF-01) for a partially-available plugin (resolver `partially-available`: LSP / hooks / unsupported component / an MCP server feature the active MCP implementation cannot run / an `mcp_tool` hook while Pi's built-in MCP is active (D-RG14-04)); carries `{unsupported hooks}` / `{lsp}` / `{unsupported component}` / `{unsupported mcp}`. A normal install rejects this arm. With `--partial`, the install materializes its supported subset (USTAT-01 / D-64-01); the install-failure row carries the `--partial` hint trailer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `(unavailable)`          | ⊘    | Plugin row -- install / reinstall / import / list / info surfaces for a plugin that cannot be installed, for one of two causes. A structural defect (a malformed hooks.json, a component path with the wrong prefix or suffix, a marketplace entry with an unknown hook event or a field of a wrong type or a `plugin.json` with a refused `name` or a field of a wrong type -> `{invalid manifest}`, a `plugin.json` with a syntax error -> `{unparseable}` (D-CPL5-02 / D-CPL5-08), unreadable source, an `mcpServers` path that starts with `./` and leaves the plugin root, also through a symbolic link, or a server config written inline in `plugin.json` or the marketplace entry that Claude Code's schema rejects -> `{malformed mcp}`. A missing, unreadable, or unparseable MCP file, and a rejected server inside a file, are skipped silently (D-CF6-02)) carries the structural reasons. Unsupported components with no supported component (D-NSC-01) carry each kind's own reason: `{lsp}`, `{unsupported hooks}`, `{unsupported mcp}`, or `{unsupported component}`. `--partial` installs neither.                                                                                                                                                                                                                                                                                                                                                   |
| `(upgradable)`           | ●    | Plugin row -- plugin-list surface only (advisory).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `(partially-upgradable)` | ●    | Plugin row -- list inventory surface AND the manual update-decline surface (XSURF-03) for a currently-clean installed plugin whose newer no-network cache candidate would NEWLY degrade it (FSTAT-04 / D-66-02). REUSES `●` rather than `◉` because the row is clean today -- only its candidate would degrade. The decline row carries the update-worded `--partial` hint trailer; the inventory row renders byte-frozen. `pending`, the load's block and `apply` show the same decline for a catalog move that needs consent (D-12), with the catalog hint naming `update --partial` (D-24).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `(failed)`               | ⊘    | Plugin row -- any failure variant; carries `reasons`, optional `cause:` trailer, optional `rollbackPartial` children. Install, import, enable, update, marketplace update, reinstall, apply, and reset rows admit `{workflow folder shared}` and `{workflow name taken}`, and `{unreadable}` when the records of the other scope, or of the project in the home folder, cannot be read (D-SI-02). Uninstall, prune, disable, marketplace remove, and apply rows admit that `{unreadable}` too, for an enabled plugin that has workflows; nothing of that plugin changes. An update or reinstall row with `{workflow name taken}` also means that nothing of the plugin changed, unless its `cause:` line starts with `Plugin "<name>" failed during physical replace.`: another process then took the name during the update, and the line names the `reinstall` that repairs the plugin.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `(skipped)`              | ⊘    | Plugin row -- per-plugin skip inside cascades; carries `reasons` (e.g. `{up-to-date}`, `{already installed}`). `pending`, the load's block and `apply` show update's range-hold row, `{dependents constrain}` with its cause line, for a catalog move a dependent's range does not admit (D-12). A config key alone shows `{removed from marketplace}` or `{renamed}`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `(manual recovery)`      | ⊘    | Plugin row -- per-plugin manual-recovery anchor inside a marketplace block; status discriminator includes the space literally.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `(will install)`         | ●    | Plugin row -- `/claude:plugin pending` pending-tense install (DIFF-02).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `(will uninstall)`       | ○    | Plugin row -- `/claude:plugin pending` pending-tense uninstall; the pre-transition analog of the realized `(uninstalled)` row. A catalog removal shows `{removed from marketplace}` and a rename shows `{renamed}`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `(will enable)`          | ●    | Plugin row -- `/claude:plugin pending` pending-tense enable; `apply` makes it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `(will disable)`         | ◍    | Plugin row -- `/claude:plugin pending` pending-tense disable.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `(will update)`          | ●    | Plugin row -- `/claude:plugin pending` and the load's block: a change of revision, newly supported components or a change of component names in the copy on disk.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `(disabled)`             | ◍    | Plugin row -- list / info inventory surfaces, the `/claude:plugin disable` fresh-cascade row, and the install surfaces (`/claude:plugin install` and the `apply` reconcile cascade) when the plugin's own `defaultEnabled: false` declaration made the install land disabled; the install surfaces carry `{installs disabled}` and the enable-hint trailer, the others render bare. A replacement that the user disabled keeps its `(disabled)` row without an install reason. Two removal tokens are the exception. The `disable` row carries `{stale workflow command}` (WLIF-06) when the disable took a workflow file off disk whose command stays registered until a reload. The `disable` row and `apply`'s rows of a disable carry `{workflow kept}` last (D-SI-02 / WISO-04) when the disable kept a workflow file because the other scope, or the project in the home folder, also claims it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `(configured)`           | ●    | Plugin row -- `/claude:plugin configure`, one row for each scope that has the plugin installed, after the option values are saved (D-PO1-07). It has the same icon when the plugin is disabled. It carries the version, the scope bracket under the usual rule, and an optional reason with a `cause:` trailer at `warning` severity, for the one fault that can follow the save: an entry of `mcp-adapter.json` could not be brought up to date. The reload-hint follows for an enabled plugin.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

Marketplace status tokens (drawn from the `MarketplaceStatus` union; the `autoupdate enabled` / `autoupdate disabled` statuses render the marker-as-outcome forms `<autoupdate>` / `<no autoupdate>` per UXG-04 rather than parenthesised tokens):

| Token           | Icon | Where it appears                                                                                                                                          |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `(added)`       | ●    | Marketplace header -- `marketplace add`, `bootstrap`, import cascade.                                                                                     |
| `(removed)`     | ●    | Marketplace header -- `marketplace remove` clean.                                                                                                         |
| `(updated)`     | ●    | Marketplace header -- `marketplace update`.                                                                                                               |
| `(failed)`      | ⊘    | Marketplace header -- `marketplace add` failure, `marketplace remove` partial, `marketplace update` failure, `marketplace autoupdate` failure.            |
| `(skipped)`     | ●    | Marketplace header -- mp-level skip (e.g. `{up-to-date}`); the autoupdate-idempotent reasons render the marker-as-outcome form instead.                   |
| `(will add)`    | ●    | Marketplace header -- `/claude:plugin pending` and the load's pending block: a declared marketplace `apply` will add (D-20).                              |
| `(will remove)` | ●    | Marketplace header -- `/claude:plugin pending` and the load's pending block: a recorded marketplace no config declares, which `apply` will remove (D-20). |

______________________________________________________________________

## `/claude:plugin list`

Plugin-list surface. Marketplaces render as list-surface headers (`mp.status === undefined`); `mp.details.autoupdate` drives the `<autoupdate>` marker; plugin rows indent two spaces beneath.

The command is structurally plural, independent of the number of rows it finds. For an empty result, the sentinel is the complete body. Nonempty examples retain a `Plugin list:` tally. Plugin leaf rows are the counted operations. An empty marketplace header is grouping context. A failed marketplace with no plugin children counts as one failure.

The optional filter flags (`--installed`, `--available`, `--unavailable`, `--partial`) select buckets by union; with no flag every bucket renders. They partition cleanly (LIST-01 / D-67-01): `--installed` spans the full installed inventory -- `installed`, `upgradable`, `disabled`, and the derived `partially-installed` / `partially-upgradable` rows; `--available` selects not-installed installable plugins; `--partial` selects not-installed plugins that resolve `partially-available` (the partially-available candidates); `--unavailable` selects the plugins that resolve `unavailable`, for either cause: a structural defect, or no supported component (D-NSC-01). The list surface de-collapses the render token by resolver state (USTAT-01 / D-64-01): a not-installed plugin resolving `partially-available` renders `(partially-available)` / `⊖`, while a plugin that resolves `unavailable` renders `(unavailable)` / `⊘`. The `--partial` / `--unavailable` filters key on the internal resolver-state bucket, which is independent of the render token (so the partition is unaffected by the token split). There is no `--upgradable` filter.

### Empty -- no marketplaces configured

<!-- catalog-state: empty -->

```text
(no marketplaces)
```

The renderer emits the literal `(no marketplaces)` for an empty top-level `marketplaces: []` (per D-16-17). The sentinel is the complete body. Nonempty plural results retain their tally. No reload hint or severity argument appears.

### Single marketplace, mixed plugin statuses (user scope)

<!-- catalog-state: single-mp-mixed -->

```text
● official [user] <autoupdate>
  ● alpha v1.0.0 (installed)
  ● beta v1.0.0 (upgradable) {stale clone}
  ⊘ delta (unavailable) {unsupported hooks}
  ⊖ epsilon (partially-available) {unsupported hooks, lsp}
  ○ gamma v2.0.0 (available)

Plugin list: 5 successes
```

Notes:

- Marketplace header is SUB-BRANCH B (list-surface with `details.autoupdate: true`); `<autoupdate>` follows the scope bracket.
- Plugin rows carry no scope bracket -- the variants either have no `scope` field (`available` / `partially-available` / `unavailable`) or `p.scope === mp.scope`.
- `epsilon` resolves `partially-available` (carries `lsp` beside its supported components), so it renders the de-collapsed `(partially-available)` / `⊖` token; `delta` models a structurally-malformed plugin and keeps `(unavailable)` / `⊘` (USTAT-01 / D-64-01).
- Caller-supplied order is preserved (D-16-06); the catalog uses an alphabetic ordering for readability but `notify()` does not sort internally.

### Same plugin installed in BOTH scopes -- per-scope marketplace headers, per-scope plugin rows

<!-- catalog-state: same-plugin-both-scopes -->

```text
● official [project] <autoupdate>
  ● alpha v0.9.0 (installed)

● official [user] <autoupdate>
  ● alpha v1.0.0 (installed)

Plugin list: 2 successes
```

Two marketplace blocks; one per scope. Joined by one blank line (D-16-07). Plugin rows omit the scope bracket because `p.scope === mp.scope`.

With `--scope user` or `--scope project`, the command keeps only that scope. Each installation appears under that scope's own marketplace block. It is not folded under a block from the other scope (LST-05).

### Named marketplace that no consulted scope records

`list nosuch` consults both scopes. Its complete body is `A marketplace operation has failed.\n\n⊘ nosuch (failed) {marketplace not added}`. `list official --scope user` includes `[user]`. If only the project scope holds `official`, its reason is `{marketplace not added to user scope}`. These are the same `marketplace-not-added` bytes used by the other named plugin and marketplace commands.

### Project-scope plugins folded under user-scope marketplace (orphan-fold)

<!-- catalog-state: project-orphan-folded -->

```text
● official [user] <autoupdate>
  ● alpha [project] v0.9.0 (installed)
  ● alpha v1.0.0 (installed)

Plugin list: 2 successes
```

`official [project]` does not exist; the project-scoped `alpha` is folded under the user-scope marketplace header. Its row carries the explicit `[project]` bracket because `plugin.scope !== marketplace.scope` (D-16-17). The user-scoped `alpha` row omits the bracket because `plugin.scope === marketplace.scope` -- the orphan-fold rule applies symmetrically.

The fold applies only when the project record and the user record share the marketplace root, which happens for a path marketplace. A project install from a user-scope git marketplace gives the project its own record and its own clone, so its plugins list under the project's own `official [project]` header.

### Soft-dep markers on installed rows when companion extensions are unloaded

<!-- catalog-state: soft-dep-on-installed -->

```text
● official [user] <autoupdate>
  ● dual v0.5.0 (installed) {requires pi-subagents, requires pi-mcp-adapter}
  ● helper v1.0.0 (installed) {requires pi-subagents}
  ● mcp-tool v2.0.0 (installed) {requires pi-mcp-adapter}

Plugin list: 3 successes
```

The resolve step reads each `(installed)` row's `dependencies` against the soft-dep snapshot captured once per command. Markers appear inside the same brace block as any typed reasons (D-16-15).

### Marketplace whose manifest is UNPARSEABLE

<!-- catalog-state: unparseable-mp -->

```text
A marketplace operation has failed.

● other-mp [user] <autoupdate>
  ● helper v1.0.0 (installed)

⊘ unparseable-mp [user] (failed)

Plugin list: 1 failure, 1 success
```

When a marketplace's manifest fails to parse, the marketplace renders as a bare `(failed)` header at column 0; the other parseable marketplaces in the list render normally. `notify()` does not emit a marketplace-level `cause:` trailer for failed marketplaces with empty `plugins: []` -- the v2 type model places `cause?: Error` on plugin variants only. Orchestrators wanting to surface the parse error must construct the payload as a per-plugin failed/manual-recovery row carrying the diagnostic as `cause?: Error`, or include a per-plugin error row inside the failed marketplace block. Severity: `error` (any failed → error). No reload-hint trailer fires on the list surface, because no row carries `needsReload: true` (RLD-02): the failed marketplace header does not, and the other marketplace's `installed` plugin row is a steady-state inventory row on the list surface.

### Marketplace whose manifest declares ZERO plugins

<!-- catalog-state: zero-plugin-mp-block -->

```text
● empty-mp [project]

● official [user] <autoupdate>
  ● alpha v1.0.0 (installed)

Plugin list: 1 success
```

An empty `plugins: []` renders as the bare marketplace header alone (D-15-08); the renderer does NOT emit a `(no plugins)` body line under it. The two marketplace blocks are joined by one blank line (D-16-07).

### Multiple marketplaces

<!-- catalog-state: multiple-mps -->

```text
● official [project] <autoupdate>
  ● alpha v0.9.0 (installed)

● official [user] <autoupdate>
  ● alpha v1.0.0 (installed)
  ○ beta v2.0.0 (available)

● zeta-mp [user]
  ● tool v1.0.0 (installed) {requires pi-subagents}

Plugin list: 4 successes
```

Three marketplace blocks; each joined by one blank line (D-16-07). `zeta-mp` is path-source (no `<autoupdate>` marker). `beta` omits the scope bracket per MSG-PL-6 (the `available` variant has no `scope` field). `tool` declares an agents dependency; the probe reports `pi-subagents` unloaded so the row fires `{requires pi-subagents}`.

### Hash-version inventory row (PI-7 short-SHA display)

<!-- catalog-state: hash-version-list -->

```text
● official [user]
  ● hashed-plugin v#2ea95f8 (installed)

Plugin list: 1 success
```

The plugin's persisted version is the PI-7 content hash `hash-2ea95f85703d`; the list row renders it as the git-style short SHA `v#2ea95f8` (first 7 of the 12 hex chars). Persistence is unchanged -- `state.json` retains the full `hash-2ea95f85703d` (PI-7 intact, no migration); the short form is renderer-only (SNM-35, D-23-04). The `installed` inventory row carries no `/reload` trailer on the list surface.

### Sha-version inventory row (git-source short-SHA display)

<!-- catalog-state: sha-version-list -->

```text
● official [user]
  ● git-plugin v#a1b2c3d (installed)

Plugin list: 1 success
```

A git-source plugin (url / git-subdir / github) that declares no version records the first 12 hex chars of the resolved commit, as Claude Code does (GV-01, PURL-09): `a1b2c3d4e5f6`, or `a1b2c3d4e5f6-3989e95a` for a `git-subdir` source, whose suffix is the first 8 hex chars of the SHA-256 of its subdirectory path. The list row renders both as the git-style short SHA `v#a1b2c3d` (only the first 7 of the commit's 12 hex chars are shown, matching git `--short=7`). Persistence is unchanged -- `state.json` keeps the full recorded version plus the full 40-hex `resolvedSha` (D-77-02); the short form is renderer-only, and it never truncates the `resolvedSha` used for later comparison. The `installed` inventory row carries no `/reload` trailer on the list surface.

### Description lines (PL-4)

<!-- catalog-state: description-lines -->

```text
● official [user] <autoupdate>
  ● alpha v1.0.0 (installed)
    A short description of the alpha plugin.
  ● beta v1.0.0 (upgradable) {stale clone}
    A longer description that is exactly sixty-three characters lon...
  ○ gamma v2.0.0 (available)
    Installable plugin with a description.
  ⊘ delta (unavailable) {unsupported hooks}
    Unavailable plugin that still surfaces its description.

Plugin list: 4 successes
```

### Display names and descriptions

<!-- catalog-state: display-name-lines -->

```text
● tools [user]
  ○ alpha (available)
    Alpha Tools -- Formats code on every save.
  ○ beta (available)
    Beta Kit
  ○ gamma (available)
    Renames files.
  ○ delta (available)
    Delta Tools -- Checks each pull request for style, test coverag...

Plugin list: 4 successes
```

### Disabled inventory row (D-54-01 / ENBL-04)

<!-- catalog-state: disabled-inventory -->

```text
● official [user] <autoupdate>
  ◍ foo-plugin v1.2.3 (disabled)

Plugin list: 1 success
```

Triggered when the state record carries the explicit `enabled: false` marker (ENBL-05: the load-bearing predicate is `persistence/state-io.ts::isRecordedButDisabled`, which reads that boolean alone). Availability (`compatibility.installable`) is an ORTHOGONAL axis and is not part of the marker, so a partially-installed record the user disabled renders this same row -- ENBL-06, and the reason why no `(partially-installed)`-style brace appears on it. The `(disabled)` token is the new closed-set `PluginStatus` token (D-54-01); the row uses the `◍` glyph (D-80-01: reassigned from `◌`, which now marks `(remote)`; shared with `will disable` to match the realized/pending-tense precedent: `●` for `(installed)` / `(will install)`, `○` for `(available)` / `(will uninstall)`). Structurally distinct from `(unavailable)`: the byte form differs (`(disabled)` vs `(unavailable)`). The row carries at most three reasons: `{not in manifest}`, only in the state below (ENBL-16 / D-100-07, which supersedes INV-04's "never carries a reason brace" clause), followed by the plugin's option reasons. These are `{unreadable}` when the record's options do not parse (D-PG10-25) or the saved values cannot be read, `{invalid options}` when a saved value does not fit its option (D-PO1-08), or `{requires config}` when a required option has no saved value or default. Every other reason stays off a disabled row. The recorded version pin (ENBL-02) is preserved and rendered in the `v<version>` slot. Severity `info`; no reload-hint (inventory row, not a state-changer). The `/claude:plugin disable` command's fresh cascade reuses this exact row byte form WITH the reload-hint trailer, because that row stamps `needsReload: true` (UAT-03; see [`## /claude:plugin disable`](#claudeplugin-disable-pluginmarketplace)); the fresh-disable site stamps no reason, so that row stays bare.

PL-4: The nine inventory statuses support one detail line indented four spaces beneath the plugin name. For each of `displayName` and `description`, the catalog entry wins. A missing or blank field falls back to the local `plugin.json`. A display name identical to the plugin name stays in JSON but does not print twice. The line joins the two texts with a space on each side of `--`, shows a single text alone and disappears when both are absent. If the line exceeds 66 Unicode code points, it shows the first 63 followed by `...`. The indent does not count.

### Disabled inventory row with a description (PL-4)

<!-- catalog-state: disabled-inventory-with-description -->

```text
● official [user] <autoupdate>
  ◍ foo-plugin v1.2.3 (disabled)
    Disabled plugin that still surfaces its description.

Plugin list: 1 success
```

### Disabled inventory row -- not in manifest (ENBL-16 / D-100-07)

<!-- catalog-state: disabled-inventory-not-in-manifest -->

```text
● official [user] <autoupdate>
  ◍ foo-plugin v1.2.3 (disabled) {not in manifest}

Plugin list: 1 success
```

Two conditions cause this row. The state record carries the explicit `enabled: false` marker, and the marketplace manifest loaded successfully but does not declare the plugin.

`{not in manifest}` is the only reason a disabled row on THIS surface can carry, apart from the reasons for its options: `{unreadable}` for a record whose options do not parse (D-PG10-25) or saved values that cannot be read, `{invalid options}` for a saved value that does not fit its option (D-PO1-08), or `{requires config}` for a missing required option with no default. The governing rule: render durable facts that constrain what the user can do next; suppress facts about runtime behavior that is currently suspended. Manifest absence is such a durable fact. `/claude:plugin enable` re-runs the install ledger, and that ledger resolves the plugin from the marketplace manifest. Thus the user cannot re-enable a disabled plugin the manifest no longer declares. The bare row gave no warning before the attempt.

Every other reason stays off this row. A disabled record whose install-time resolution dropped a component kind keeps its unsupported-kind tokens hidden. The soft-dependency markers `{requires pi-subagents}`, `{requires pi-mcp-adapter}` and `{requires pi-dynamic-workflows}` cannot appear either: the resolve step suppresses soft-dependency markers for disabled rows (ENBL-15 / D-100-06). Disable preserves the record's component inventory (ENBL-18), but that inventory cannot change these bytes.

This surface builds the row from the installation record and the saved option values and reads no source, thus manifest absence and the reason of the options are the only reasons it ever HAS. The `info` surface applies the same rule to a larger set of facts, because it also reads disk: a disabled row there can additionally carry the failure class (`source missing`, `unreadable`, `permission denied`, `network unreachable`, `authentication required`). Those name a source the next `enable` cannot read, thus they limit the next action in the same way manifest absence does. See the `state-only-disabled-with-components` state under `## /claude:plugin info <plugin>@<marketplace>`.

A manifest that failed to load backs no absence claim (BOUND-01 / D-95-05). Such a marketplace renders a bare `(failed)` header with no plugin rows. Severity `info`; no reload-hint (inventory row, not a state-changer).

### Available inventory row that would install disabled (OUT-02 / DFEN-04)

<!-- catalog-state: available-installs-disabled -->

```text
● official [user] <autoupdate>
  ○ helper v1.0.0 (available) {installs disabled}

Plugin list: 1 success
```

A not-installed plugin whose marketplace ENTRY declares `defaultEnabled: false` carries the closed-set `{installs disabled}` token on its `(available)` row, so the reader sees the author's install-time declaration BEFORE running the install rather than after it. Two declarations decide the token, in the order `install` itself applies them. Your own `enabled` value for the plugin in `claude-plugins.json` wins: where you have set one, in either direction, the marketplace default does not apply and the row stays bare. Where you have set none, the marketplace entry answers -- and it is readable from the cached `marketplace.json` for every declared plugin whatever its clone state, so this row reads no source tree and fires no network call to make the claim. The post-install row for the same plugin is the `install-disabled` state under `## /claude:plugin install <plugin>@<marketplace>`; the two blocks side by side are the whole story of the token for `helper`. Severity `info`; no reload-hint (inventory row) -- and for a different reason than the install row's: there the desired state WAS reached, while here nothing has happened at all, so the row states a fact about a future action rather than a shortfall of a completed one.

### Remote inventory row (RSTA-01 / D-80-03)

<!-- catalog-state: remote-inventory -->

```text
● official [user] <autoupdate>
  ◌ git-plugin v1.2.3 (remote)

Plugin list: 1 success
```

A not-installed git-source plugin (source `url` / `git-subdir` / `github`) whose clone/mirror is not yet materialized locally renders `(remote)` instead of the manifest-only `(available)` over-claim (RSTA-01). The row uses the dedicated `◌` glyph (`ICON_REMOTE`, U+25CC), reassigned from the disabled rows which now wear `◍` (D-80-01). Bare row: no scope bracket (SNM-11 carve-out family, joining `available` / `partially-available` / `unavailable`), and no reasons brace. What the row excludes is every reason derived from a tree it does not have -- probe-derived reasons and the soft-dependency markers alike. The closed `Reason` set still does not grow either way (parity with `available`, D-80-03), but that is no longer what keeps this row bare. The one token the row family now admits is derived from the marketplace ENTRY rather than from a tree, and this block's own fixture entry declares nothing, which is why its bytes are unchanged; for the declaring case see the `remote-installs-disabled` state below (OUT-05 / RSTA-01). Severity `info`; no reload-hint (inventory row).

### Remote inventory row with a description (PL-4)

<!-- catalog-state: remote-inventory-with-description -->

```text
● official [user] <autoupdate>
  ◌ git-plugin v1.2.3 (remote)
    Remote git-source plugin not yet fetched locally.

Plugin list: 1 success
```

Same `remote-inventory` row as above, now carrying a `description`. The PL-4 second line renders identically to the other list-surface variants: 4-space indent, truncated at column 66. Severity `info`; no reload-hint.

Same `disabled-inventory` row as above, now carrying a `description`. The PL-4 second line renders identically to the other list-surface variants (`installed` / `upgradable` / `available` / `unavailable`): 4-space indent, truncated at column 66. The disabled inventory row is steady state, so severity stays `info` and no reload-hint fires.

### Remote inventory row that would install disabled (OUT-02 / OUT-05 / RSTA-01)

<!-- catalog-state: remote-installs-disabled -->

```text
● official [user] <autoupdate>
  ◌ git-plugin v1.2.3 (remote) {installs disabled}

Plugin list: 1 success
```

The same not-yet-materialized git-source plugin as the `remote-inventory` row above, whose marketplace ENTRY declares `defaultEnabled: false`. This NARROWS that block's bare-row rule rather than reversing it (OUT-05 / RSTA-01). The row still refuses every probe-derived reason and both soft-dependency markers, because no materialized tree exists to derive either from; it admits exactly one declaration-derived token, on the terms the `available-installs-disabled` state above sets out. That token needs no tree at all, which is what lets the reader furthest from having fetched anything still see the author's install-time declaration. Severity `info`; no reload-hint (inventory row): nothing has happened at all, so the row states a fact about a future action rather than a shortfall of a completed one.

### Partially-installed inventory row (FSTAT-02 / D-66-03)

<!-- catalog-state: partially-installed-inventory -->

```text
● official [user] <autoupdate>
  ◉ degraded-plugin v1.0.0 (partially-installed) {lsp}

Plugin list: 1 success
```

A recorded-installed plugin that currently re-resolves `partially-available` (installed with one or more components dropped) is DERIVED as `partially-installed` -- no persisted flag, no migration (FSTAT-01 / D-66-01). The row uses the dedicated `◉` glyph (`ICON_PARTIALLY_INSTALLED`), DISTINCT from the clean `(installed)` row's `●` so the degraded install is visually separable (FSTAT-02). The reasons brace carries the degradation detail, composed exactly like the `upgradable` row. Severity `info`; no reload-hint (inventory row). Once a fully-supported upgrade rewrites the recorded resolution the same deriver yields `(installed)` with no lingering state (FSTAT-03).

### Workflow available inventory row (WINV-04)

<!-- catalog-state: workflow-available-inventory -->

```text
● official [user]
  ○ helper v1.0.0 (available)

Plugin list: 1 success
```

A workflow-bearing plugin renders as an ordinary not-installed inventory row: the `○` glyph, the `(available)` status, and no reason brace. The row has info severity and no hint or reload trailer.

This state adds no workflow-specific glyph, heading, or wrapping rule.

These bytes are identical to the generic `(available)` row by construction (D-109-04), so the paired fixture cannot enforce the workflow-specific half of the claim on its own: `catalog-uat` renders the fixture, and the fixture carries no workflow signal. Two live `list` runs in `test/orchestrators/plugin/list-flow.test.ts` supply that half. One drives `list` over a plugin whose source tree holds a workflow script and pins this row; the other drives `list` over an installed record that holds a non-empty workflow inventory and pins the `(installed)` row as unchanged. Thus a workflow token that came back on either row would fail a test and not only differ from a fixture.

### Partially-installed inventory row -- partial-hook plugin (FSTAT-02 / PHOOK-04 / PHOOK-05 / D-71-04)

<!-- catalog-state: partially-installed-inventory-hooks -->

```text
● official [user] <autoupdate>
  ◉ hook-plugin v1.0.0 (partially-installed) {unsupported hooks}

Plugin list: 1 success
```

A partial-hook plugin -- one whose `hooks.json` parses and validates cleanly but declares an unsupportable event (a non-bucket-A event such as `PermissionRequest`) or matcher group -- partially installs its supported components PLUS the supportable hook handlers, staging a `hooks.json` that is a strict subset of the source with only the unsupportable handlers dropped (PHOOK-04). Once recorded-installed it re-resolves `partially-available` and is DERIVED as `partially-installed`, identical to any other dropped-component degrade. The `hooks` kind rides the SINGLE aggregate `{unsupported hooks}` brace regardless of how many events / matcher groups dropped (D-71-04); the per-handler `event(matcher) (unsupported)` breakdown lives on the `info` surface (D-71-05). The aggregate marker is sourced through `shared/probe-classifiers.ts::narrowUnsupportedKinds` (the typed `unsupported` kind list), distinct from the structural `narrowResolverNotes` path that an `unavailable` malformed-`hooks.json` row uses. Severity `info`; no reload-hint (inventory row).

### Partially-installed inventory row -- MCP server left out (ANAME-07)

<!-- catalog-state: partially-installed-inventory-mcp -->

```text
● official [user] <autoupdate>
  ◉ mcp-plugin v1.0.0 (partially-installed) {unsupported mcp}

Plugin list: 1 success
```

A plugin installed with `--partial` while one of its servers needs a Claude Code MCP feature that the active MCP implementation cannot run. The record lists only the servers that were written, and it re-resolves `partially-available`, so the row is DERIVED as `partially-installed`. The typed `mcpServers` kind rides the single aggregate `{unsupported mcp}` brace through `narrowUnsupportedKinds`, however many servers were left out. The per-server breakdown lives on the `info` surface. Severity `info`; no reload-hint (inventory row).

### Installed inventory row -- a saved option value that does not fit (D-PO1-08)

<!-- catalog-state: installed-inventory-invalid-options -->

```text
● official [user] <autoupdate>
  ● deploy-kit v1.0.0 (installed) {invalid options}

Plugin list: 1 success
```

An installed plugin with a value under `pluginConfigs` in the user's `claude-plugins.json`, or under `pluginSecrets` in the user's `claude-plugins.secrets.json`, that does not fit its option. The option has no value, so each hook, skill, and command that names it does not start, each MCP server that names it is held back, and an agent that names it keeps the reference in its text (D-PO2-07). Option reasons follow any other reasons on the row. When both apply, `{invalid options}` comes before `{requires config}`. When the saved values cannot be read, each plugin with an option that waits for them shows `{unreadable}` instead, once. The keys and the reasons live on the `info` surface. Severity `info`; no reload-hint (inventory row).

The installed rows in `list`, `search` and `info` show `{requires config}` when a required option has no saved value or default. This also applies to disabled plugins. If a saved value is invalid and another required option is missing, the row shows `{invalid options, requires config}`. An unreadable record or store takes precedence over both. An unset optional field needs no action.

### Partially-upgradable inventory row (FSTAT-04 / D-66-02 / D-66-03)

<!-- catalog-state: partially-upgradable-inventory -->

```text
● official [user] <autoupdate>
  ● clean-plugin v1.0.0 (partially-upgradable) {unsupported component}

Plugin list: 1 success
```

A currently-clean installed plugin whose newer no-network cache candidate would NEWLY degrade it is DERIVED as `partially-upgradable` (FSTAT-04 / D-66-02). The candidate is resolved without network (FSTAT-05). The row REUSES the `●` glyph (`ICON_INSTALLED`) because it is clean today -- only its candidate would degrade -- mirroring the `upgradable` precedent. A plugin already `partially-installed` is never `partially-upgradable` (already degraded). This is a list-inventory-only row; severity `info`, no reload-hint.

### Manifest-absent inventory row (INV-01)

<!-- catalog-state: manifest-absent-inventory -->

```text
● official [user] <autoupdate>
  ● orphan-plugin v1.0.0 (installed) {not in manifest}

Plugin list: 1 success
```

An installed record whose marketplace manifest LOADED successfully but does not declare it carries the `not in manifest` reason (INV-01). The inventory is manifest-independent because it is RECORD-backed: `list` enumerates the installation records in `state.json` and the manifest supplies only decoration -- the PL-5 version compare and the PL-4 description. The list surface never checks whether the record's artifacts are materialized on disk, and it does not need to: the record is the statement that the install happened, and reconcile is what keeps the disk agreeing with it. So the row keeps the clean `(installed)` token and the `●` glyph, and the brace states the one fact the manifest settles. The claim is made ONLY about a manifest that was actually READ, and it is judged against the manifest the plugin's OWN marketplace record names (INV-01) -- on the cross-scope orphan fold that is the project-side record's manifest, even though the row renders under the user-scope header. A manifest-read failure claims nothing: a same-scope failure renders the bare `(failed)` marketplace header instead (BOUND-01), and a folded row whose own manifest failed to read keeps its bare `(installed)` form with no brace (BOUND-03 / D-95-05). A folded row describes the manifest that its own record names. This rule applies to the absence claim, the upgradable derivation and the description (D-96-02). If a marketplace cannot read its own manifest, the block shows the bare `(failed)` header with no child rows, and it also hides the folded rows that come from the other scope (BOUND-01). Severity `info`; no reload-hint (inventory row).

### Manifest-absent partially-installed inventory row (INV-02)

<!-- catalog-state: manifest-absent-partially-installed-inventory -->

```text
● official [user] <autoupdate>
  ◉ degraded-plugin v1.0.0 (partially-installed) {not in manifest, lsp}

Plugin list: 1 success
```

A degraded record that is ALSO absent from a manifest that loaded prepends `not in manifest` to the dropped-component kinds (INV-02). The absence reason comes first because it describes the record's relationship to the marketplace, and the kinds describe the install itself; `narrowUnsupportedKinds` stays the sole producer of the kind tokens. The row keeps the `◉` glyph and the `partially-installed` token -- manifest absence is a separate axis from degradation and never changes the status. Severity `info`; no reload-hint (inventory row).

### Manifest-absent rows that say what the catalog says (D-CPL5-09)

For an installed, partially installed or disabled plugin, the cause gives the new name or says the marketplace removed it. Search shows the same cause.

<!-- catalog-state: manifest-absent-renamed-inventory -->

```text
● official [user] <autoupdate>
  ● formatter v1.0.0 (installed) {not in manifest}
    cause: Renamed to "code-formatter" in the "official" marketplace
  ◍ old-linter v2.0.0 (disabled) {not in manifest}
    cause: Removed from the "official" marketplace

Plugin list: 2 successes
```

______________________________________________________________________

## `/claude:plugin search <term>...`

Plugin-search surface. The command prints one flat list of the plugins whose name, display name, description, or marketplace name holds every term, with the best match first. It searches every marketplace of both scopes, or of one scope with `--scope`. Each row names its marketplace after `@` and its scope in brackets. The icon, version, status, and reasons of a row are the same as in the `list` row of the same plugin and scope (SROW-01, SROW-02). The catalogs that cannot be read follow the rows. Every search result ends with the tally line, except the result for no match. The search uses no network (NFR-5, D-PS-03). After a catalog change, the first search checks local files for each candidate missing either text. Later searches reuse current facts. Marketplaces added from local folders always use direct reads. [Search row shape](#search-row-shape) gives the form of a row and of the tally line.

### `search review` -- ranked rows from two marketplaces

<!-- catalog-state: search-ranked -->

```text
○ code-review@extras [project] v2.0.0 (available)
● code-review@tools [user] v1.0.0 (installed)
● old-review@tools [user] v0.9.0 (installed) {not in manifest}
○ review-bot@extras [project] v1.0.0 (available)

Plugin search: 4 matched
```

All four plugins have `review` as a whole word in their names. So they sort by plugin name, then by marketplace, then by scope (RANK-04). `old-review` is installed but is no longer in its catalog, so it shows the `{not in manifest}` reason of its `list` row. Severity `info`.

### `search "pull request"` -- rows with their description

<!-- catalog-state: search-description -->

```text
○ code-review@tools [user] v1.0.0 (available)
    Reviews each pull request for style, test coverage, and missing...
● review-helper@tools [user] v1.2.0 (installed)
    Suggests review comments for a pull request.

Plugin search: 2 matched
```

As in `list`, the display name and description share a line of up to 66 characters. These two rows have only a description (SROW-03). A quoted phrase is one term, so both plugins have `pull request` in their descriptions. Severity `info`.

### `search review` matches a display name

<!-- catalog-state: search-display-name -->

```text
○ deploy@tools [user] v1.0.0 (available)
    Review Deployer

Plugin search: 1 matched
```

The display name matches the term. The row keeps the name used for installation.

### No match

<!-- catalog-state: search-nothing-matched -->

```text
Plugin search: nothing matched.
```

With no match, the search prints this one line and no row (SRCH-06). It prints no tally line. Severity `info`.

### A catalog that cannot be read

<!-- catalog-state: search-failed-catalog -->

```text
A marketplace operation has failed.

○ code-review@tools [user] v1.0.0 (available)
○ reviewer@tools [user] v1.0.0 (available)

⊘ broken [user] (failed)

Plugin search: 1 failure, 2 matched
```

The `broken` marketplace cannot read its catalog. Its header row comes after the rows, after one blank line, and none of its plugins shows. The other marketplaces still show their matches. The failure makes the result an error, and the tally counts it (SRCH-08). Severity `error`.

### A cut list

<!-- catalog-state: search-cut -->

```text
○ lint-01@tools [user] v1.0.0 (available)
○ lint-02@tools [user] v1.0.0 (available)
○ lint-03@tools [user] v1.0.0 (available)
○ lint-04@tools [user] v1.0.0 (available)
○ lint-05@tools [user] v1.0.0 (available)
○ lint-06@tools [user] v1.0.0 (available)
○ lint-07@tools [user] v1.0.0 (available)
○ lint-08@tools [user] v1.0.0 (available)
○ lint-09@tools [user] v1.0.0 (available)
○ lint-10@tools [user] v1.0.0 (available)
○ lint-11@tools [user] v1.0.0 (available)
○ lint-12@tools [user] v1.0.0 (available)
○ lint-13@tools [user] v1.0.0 (available)
○ lint-14@tools [user] v1.0.0 (available)
○ lint-15@tools [user] v1.0.0 (available)
○ lint-16@tools [user] v1.0.0 (available)
○ lint-17@tools [user] v1.0.0 (available)
○ lint-18@tools [user] v1.0.0 (available)
○ lint-19@tools [user] v1.0.0 (available)
○ lint-20@tools [user] v1.0.0 (available)

Plugin search: 57 matched, 37 not shown
```

Here 57 plugins match, and the default limit of 20 shows the best 20. The tally adds `37 not shown` (SRCH-09). This part shows only when the limit cut the list, so it never reads `0 not shown`. Severity `info`.

### A cut list and a catalog that cannot be read

<!-- catalog-state: search-cut-failed-catalog -->

```text
A marketplace operation has failed.

○ lint-01@tools [user] v1.0.0 (available)
○ lint-02@tools [user] v1.0.0 (available)
○ lint-03@tools [user] v1.0.0 (available)
○ lint-04@tools [user] v1.0.0 (available)
○ lint-05@tools [user] v1.0.0 (available)
○ lint-06@tools [user] v1.0.0 (available)
○ lint-07@tools [user] v1.0.0 (available)
○ lint-08@tools [user] v1.0.0 (available)
○ lint-09@tools [user] v1.0.0 (available)
○ lint-10@tools [user] v1.0.0 (available)
○ lint-11@tools [user] v1.0.0 (available)
○ lint-12@tools [user] v1.0.0 (available)
○ lint-13@tools [user] v1.0.0 (available)
○ lint-14@tools [user] v1.0.0 (available)
○ lint-15@tools [user] v1.0.0 (available)
○ lint-16@tools [user] v1.0.0 (available)
○ lint-17@tools [user] v1.0.0 (available)
○ lint-18@tools [user] v1.0.0 (available)
○ lint-19@tools [user] v1.0.0 (available)
○ lint-20@tools [user] v1.0.0 (available)

⊘ broken [user] (failed)

Plugin search: 1 failure, 57 matched, 37 not shown
```

The limit cuts only the rows. A catalog that cannot be read always shows, after the rows, and the tally keeps both parts (SRCH-08, SRCH-09). Severity `error`.

### `search review --installed` -- a status filter

<!-- catalog-state: search-status-filter -->

```text
● code-review@tools [user] v1.0.0 (installed)
● old-review@tools [user] v0.9.0 (installed) {not in manifest}

Plugin search: 2 matched
```

A status flag keeps only the matches with that status, as `list` does (SRCH-10). Of the four matches of `search review`, `--installed` keeps the two installed rows. Severity `info`.

### Usage error -- no term

<!-- catalog-state: search-no-term -->

```text
search requires at least one <term>.

Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]
```

The handler checks the line before it reads a file. First the shared parser `parseArgs` checks `--scope`, as the two `--scope` states below show. Then the handler reports the first problem it finds, in this order: an unknown flag, a bad `--limit` value, no term, a blank term, and a term that is too long. Each usage error prints the usage line of `search` under its message. Severity `error`.

### Usage error -- a blank term

<!-- catalog-state: search-blank-term -->

```text
Search term must not be empty.

Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]
```

A term that is empty or holds only spaces is blank, such as the second term of `search review ''`. Severity `error`.

### Usage error -- a term that is too long

<!-- catalog-state: search-term-too-long -->

```text
Search term too long: at most 256 characters.

Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]
```

A term of more than 256 characters is too long. The handler counts Unicode code points, so a character such as an emoji counts once. A phrase in quotes is one term. The handler checks the length after it checks for a blank term (D-PS-12). The message does not show the term. Severity `error`.

### Usage error -- an unknown flag

<!-- catalog-state: search-unknown-flag -->

```text
Unknown flag: "--bogus".

Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]
```

`search review --bogus` names a flag that `search` does not take. Severity `error`.

### Usage error -- `--limit` with no value

<!-- catalog-state: search-limit-no-value -->

```text
--limit requires a value: a whole number, 1 or more.

Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]
```

In `search review --limit`, the line ends after `--limit`. Severity `error`.

### Usage error -- `--limit` with an invalid value

<!-- catalog-state: search-limit-invalid -->

```text
Invalid --limit value: "ten". Must be a whole number, 1 or more.

Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]
```

In `search review --limit ten`, the value is not a whole number of 1 or more. Severity `error`.

### Usage error -- `--scope` with no value

<!-- catalog-state: search-scope-no-value -->

```text
--scope requires a value: "user" or "project".

Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]
```

In `search review --scope`, the line ends after `--scope`. The shared parser `parseArgs` throws this error before the search handler checks the rest of the line. Severity `error`.

### Usage error -- `--scope` with an invalid value

<!-- catalog-state: search-scope-invalid -->

```text
Invalid --scope value: "team". Must be "user" or "project".

Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]
```

In `search review --scope team`, the value is neither `user` nor `project`. `parseArgs` throws this error too. Severity `error`.

### `/claude:plugin help search`

<!-- catalog-state: search-help -->

```text
Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]
  A plugin matches when each term is in its name, display name, description, or marketplace name. Case does not matter.
  Quotes make a phrase one term: search "code review".
  A status flag keeps only the matches with that status, as list shows them.
  With two or more status flags, a match with any of those statuses stays.
  --limit <n> shows at most <n> matches, the best first. The default is 20.
```

`help` has two topics: `marketplace`, for the marketplace commands, and `search`, the one topic for a single command (SCMD-01). The help prints the usage line of `search` and five lines on how a search works. The last line names the default limit. Severity `info`, sent as an explicit second argument.

______________________________________________________________________

## `/claude:plugin install <plugin>@<marketplace>`

Single-plugin command. The grammar uses the always-marketplace-header form: a bare marketplace header (`mp.status === undefined`, no details) carries the marketplace identity and the plugin row indents two spaces beneath.

### Success

<!-- catalog-state: success -->

```text
● official [user]
  ● helper v1.0.0 (installed)

/reload to pick up changes
```

Marketplace header is SUB-BRANCH A (bare label header, no details). Plugin row omits the scope bracket because `plugin.scope === marketplace.scope`. The `installed` row stamps `needsReload: true`, so the reload-hint fires (RLD-02).

### Success with options that are not set (D-PO3-02)

<!-- catalog-state: success-with-unset-options -->

```text
● official [user]
  ● helper v1.0.0 (installed)

2 userConfig options not yet set (1 required) -- run /claude:plugin configure helper@official KEY=VALUE.

/reload to pick up changes
```

The line counts the options of the plugin that the user named, and not those of its dependencies. An option is set when the user's `claude-plugins.json` or `claude-plugins.secrets.json` holds a value for it that fits and is not empty. A default alone sets no option. The part `(1 required)` is there only when a required option is not set, and one option reads `1 userConfig option not yet set`. The line also stands under a partially installed row, under a row that landed disabled, under the row of a dependency that the user now installs by name, and under the row of a plugin that is already installed. It changes no severity. The JSON form carries the two numbers in `unsetOptions`. While one of the user's two files cannot be read, the line says `-- correct the user's claude-plugins.secrets.json first, and then run /claude:plugin configure helper@official KEY=VALUE.`, with the name of each such file (D-PO4-02).

### Success with saved option values (D-PO3-03)

<!-- catalog-state: success-with-config-saved -->

```text
● official [user]
  ● helper v1.0.0 (installed)

Configuration saved.
1 userConfig option not yet set -- run /claude:plugin configure helper@official KEY=VALUE.

/reload to pick up changes
```

`install helper@official --config KEY=VALUE` saves the value after the plugin is installed. A sensitive option goes under `pluginSecrets` in the user's `claude-plugins.secrets.json`, and every other option goes under `pluginConfigs` in the user's `claude-plugins.json` (D-PO4-03). The plugin decides whether an option is sensitive, also in a project that Pi does not trust (D-PO-07). The line on options that are not set comes last and counts after the save. When the row asks for no reload and an enabled plugin waits for the values, the first line reads `Configuration saved. Run /reload to use the new values.`. When the servers of a scope could not follow the values, the row becomes a warning with the reason. Two more lines then follow: the sentence that `configure` shows for this case, and the failure. No line shows a value.

### Success with option values that were refused (D-PO3-03)

<!-- catalog-state: success-with-config-refused -->

```text
A plugin operation needs attention.

● official [user]
  ● helper v1.0.0 (installed) {invalid options}

--config was not applied, so no option value was saved. To save the values, run /claude:plugin configure helper@official KEY=VALUE.
This plugin has no option with a name that you typed. Known options: token, mode.
2 userConfig options not yet set (1 required) -- run /claude:plugin configure helper@official KEY=VALUE.

/reload to pick up changes
```

The plugin is installed, and none of the pairs is saved, also not the ones that fit. One line for each cause follows the first line: an argument that is not a `KEY=VALUE` pair, then the keys that the plugin does not declare, then each refused value. The row gets the reason after its own reasons, and the severity is `warning`. The reason is `{lock held}` while another process holds the lock of the user scope, and `{unreadable}` while the user's config, its `state.json`, or the saved values cannot be read. When the user's `claude-plugins.json` or `claude-plugins.secrets.json` is the cause, the first line says to correct that file first, and then to run `configure` (D-PO4-02). No line shows a value.

### Success with option values that were saved in part (D-PO4-03)

<!-- catalog-state: success-with-config-in-part -->

```text
A plugin operation needs attention.

● official [user]
  ● helper v1.0.0 (installed) {unreadable}

--config was applied in part. To save the rest, run /claude:plugin configure helper@official KEY=VALUE.
The value of token is saved in claude-plugins.secrets.json, but claude-plugins.json could not be written. The value of mode is not saved. Make sure that the user's claude-plugins.json is writable, and then run the command again.
saveConfig contains symlink claude-plugins.json -> synced.json (parent: agent, target: claude-plugins.json).
1 userConfig option not yet set -- run /claude:plugin configure helper@official KEY=VALUE.

/reload to pick up changes
```

The line held a secret and another value. The secrets file is written first, and then `claude-plugins.json` could not be written. The plugin is installed and the secret is saved. The second line names the options and the file, and the third line gives the failure. The row gets the reason of the failure, and the severity is `warning`. After you repair the file, `configure` saves the rest. No line shows a value.

### Success with soft-dep markers

<!-- catalog-state: success-with-soft-dep -->

```text
A plugin operation needs attention.

● official [user]
  ● helper v1.0.0 (installed) {requires pi-subagents, requires pi-mcp-adapter}

/reload to pick up changes
```

`helper` declares both `agents` and `mcp` dependencies; the probe reports both companion extensions unloaded so both markers fire inside one brace block (D-16-15). SEV-01: a declared companion that is unloaded silently degrades an otherwise-clean install, so the success row stamps `warning` and the cascade carries the `needs attention` summary line. The per-row bytes are unchanged from the info form -- only the severity (and therefore the summary line) moves.

### Success with the host workflow engine absent

<!-- catalog-state: success-with-workflow-engine-absent -->

```text
A plugin operation needs attention.

● official [user]
  ● helper v1.0.0 (installed) {requires pi-dynamic-workflows}

/reload to pick up changes
```

`helper` declares only `workflows` and the session carries no host workflow engine, so the brace holds exactly one marker (WDEP-02). The severity is `warning` rather than `info` by the tri-state rule: the operation WAS carried out -- the envelopes are written and correct -- but the desired state is not reached, because nothing runs them yet. It is not `error` either, because the install itself succeeded; a missing companion degrades an install and never blocks it. The `warning` is what puts the `needs attention` summary line above the cascade.

### Success with the agents and workflows markers in one brace

<!-- catalog-state: success-with-agents-and-workflows-soft-dep -->

```text
A plugin operation needs attention.

● official [user]
  ● helper v1.0.0 (installed) {requires pi-subagents, requires pi-dynamic-workflows}

/reload to pick up changes
```

`helper` declares `agents` and `workflows`; the probe reports `pi-mcp-adapter` loaded and the other two companions absent, so two markers render inside ONE brace, comma-space separated, with the host-engine marker SECOND (WDEP-04, D-16-15 injection). Marker order inside the brace is `agents`, `mcp`, `workflows` -- appended, never interleaved, which is what leaves every existing two-marker byte form unchanged. These rendered bytes are the order authority: no runtime tuple enumerates the `Dependency` members, so nothing but this block pins where a marker sits.

### Success with orphan-rewake warning (SURF-05 / D-63-08)

<!-- catalog-state: success-with-orphan-rewake -->

```text
● official [user]
  ● helper v1.0.0 (installed) {orphan rewake}

/reload to pick up changes
```

`helper`'s `hooks/hooks.json` declares `rewakeMessage` or `rewakeSummary` on at least one handler WITHOUT `asyncRewake: true`. The companion field is admitted at the schema layer (HOOK-06 / EXEC-05) but produces no runtime effect; the install warns via the closed-set `{orphan rewake}` reason on the otherwise-successful install row. One row per plugin regardless of N orphan handlers. Severity `info` -- the install still succeeds.

### Success with orphan-rewake AND a soft-dep marker in the same brace

<!-- catalog-state: success-with-orphan-rewake-and-soft-dep -->

```text
A plugin operation needs attention.

● official [user]
  ● helper v1.0.0 (installed) {orphan rewake, requires pi-subagents}

/reload to pick up changes
```

The closed-set `Reason` token and the soft-dep marker share ONE brace block per MSG-GR-4. The resolve step appends the soft-dep markers AFTER the typed `reasons[]` so the orphan-rewake token leads; `composeReasons` formats the resolved list. SEV-01: the declared `pi-subagents` companion is unloaded, so the success row stamps `warning` and the cascade carries the `needs attention` summary line (the per-row bytes are unchanged from the info form).

### Success with a hook type mismatch (D-RG1-02)

<!-- catalog-state: success-with-hook-type-mismatch -->

```text
● official [user]
  ● helper v1.0.0 (installed) {hook type mismatch}

/reload to pick up changes
```

A hook in `helper`'s hooks file names a handler type that Claude Code does not run on that hook's event, such as a `prompt` hook on `SessionStart`. That hook never runs. The plugin still installs without `--partial`. The row carries one `{hook type mismatch}` reason, however many hooks are affected, and `info` names each hook. Severity `info`: like `{orphan rewake}`, the reason moves no severity channel.

### Success with a hook matcher mismatch (D-RG3-02)

<!-- catalog-state: success-with-hook-matcher-mismatch -->

```text
● official [user]
  ● helper v1.0.0 (installed) {hook matcher mismatch}

/reload to pick up changes
```

A `PostModelSwitch` hook in `helper`'s hooks file sits under a matcher that matches no Claude Code model name, such as `opus`. The hook is staged, and the plugin installs without `--partial`. The hook runs only for a model that Claude Code has no name for. A `PostModelSwitch` hook in the frontmatter of a skill gives the same reason. The row carries one `{hook matcher mismatch}` reason, however many hooks are affected, and `info` names each matcher. Severity `info`: like `{hook type mismatch}`, the reason moves no severity channel. A `Notification` hook under a matcher that cannot match `idle_prompt`, such as `permission_prompt`, gives the same reason (D-RG9-03). That hook is staged too, and it never runs, because `idle_prompt` is the one notification type that Pi raises.

### Another plugin runs its hooks

<!-- catalog-state: success-hooks-held-by-another-plugin -->

```text
A plugin operation needs attention.

● acme [project]
  ● acme-tools v1.0.0 (installed)
    cause: the hooks do not run: "tools" is also the name of core@other [user], and one plugin per name runs its hooks

/reload to pick up changes
```

### Partial-install success with a soft-dep marker (WR-03)

<!-- catalog-state: success-partially-installed-with-soft-dep -->

```text
A plugin operation needs attention.

● official [user]
  ◉ helper v1.0.0 (partially-installed) {lsp, requires pi-subagents}

/reload to pick up changes
```

A `--partial` install that succeeds with one or more components dropped (the resolver's `partially-available` arm) renders the `(partially-installed)` row with the dedicated `◉` glyph. The partially-available arm still stages the SUPPORTED components, so a `(partially-installed)` success row carries `dependencies` exactly like a clean `(installed)` row (WR-03). With the `agents` companion extension unloaded the soft-dep marker fires inside the SAME brace as the dropped-component reason -- the resolve step appends the `{requires pi-...}` markers AFTER the typed `reasons[]` (MSG-GR-4), so the dropped-component token leads: `{lsp, requires pi-subagents}`. partially-installed is a realized transition, so the reload-hint fires (the caller stamps `needsReload: true`). SEV-01: the unloaded `agents` companion is a silent degradation independent of the dropped components, so the success row stamps `warning` and the cascade carries the `needs attention` summary line (the per-row bytes are unchanged from the info partially-installed form). The direct `--partial` opt-in itself stays benign info -- the warning here is the missing companion, not the partial install.

### Workflow install success (WINV-04)

<!-- catalog-state: workflow-install-success -->

```text
● official [user]
  ● helper v1.0.0 (installed)

/reload to pick up changes
```

A plain install -- no flag opt-in -- materializes the supported components of a workflow-bearing plugin and renders the clean `(installed)` row with no reason brace. The existing reload trailer appears because the command changed the installed resources.

The workflow-specific half of that claim is enforced by the scenario "Installing a plugin into the project saves its workflow in the project and nothing in the user's workflow directory" in `features/workflow/storage.feature`, whose result row is `installed` with no reason, not by this block's byte pairing. These bytes are identical to the generic `(installed)` success row by construction (D-109-04), and the paired fixture carries no workflow signal, so `catalog-uat` would stay green if a workflow reason token came back.

### Install that lands disabled (DFEN-04 / OUT-01 / OUT-04)

<!-- catalog-state: install-disabled -->

```text
● official [user]
  ◍ helper v1.0.0 (disabled) {installs disabled}
    Run enable on this plugin to use its components.
```

The plugin's own manifest entry declares `defaultEnabled: false` and the user's config states no opinion, so the ledger ran whole and the disable half then unstaged everything it staged. The `◍` row names the author-declared cause through the closed-set `{installs disabled}` token and carries the frozen enable-hint trailer, which interpolates nothing (T-69-01). Severity `info` -- the desired state WAS reached, because an install-disabled plugin is the author's declared intent, not a shortfall. No reload hint: nothing net entered or left Pi's resource view inside the command.

### Install that lands disabled over a degraded ledger run (WARN-01 / FSTAT-07)

<!-- catalog-state: install-disabled-degraded -->

```text
A plugin operation needs attention.

● official [user]
  ◍ helper v1.0.0 (disabled) {installs disabled, malformed skill, unsupported component}
    Run enable on this plugin to use its components.
```

The same row over a `--partial` install whose skill frontmatter could not be parsed. The cause leads and the durable degradation facts follow it in the same brace: both constrain what the `enable` this row advertises would produce, so suppressing them would leave the user with no surface for them at all (standalone mode drops `postCommitWarnings` per D-19-01). The frontmatter degrade is a shortfall this ledger run just produced, so the row stamps `warning` and the cascade carries the summary line. The soft-dep markers stay suppressed whatever the record retained (ENBL-15 / D-100-06) -- that concern is suspended while the plugin is disabled.

### Failure -- unsupported features in manifest (partially-available)

<!-- catalog-state: failure-unsupported-features -->

```text
A plugin operation has failed.

● official [user]
  ⊖ helper (partially-available) {unsupported hooks, lsp}
    Re-run with --partial to install the supported components.
```

The manifest declares Claude features Pi doesn't support, but the plugin is otherwise structurally sound and has a supported component, so the resolver verdict is the partially-available arm (SEV-02 / D-69-03 / XSURF-01). The install-failure surface renders the resolver-state-driven `(partially-available)` token with the dedicated `⊖` glyph -- consistent with how `list` / `info` describe the same plugin -- not the `⊘ (unavailable)` token, which is for a plugin that cannot be installed at all, for either cause (D-NSC-01). The `partially-available` variant has no `scope` field (SNM-11) so the plugin row carries no bracket; reasons name the offending fields verbatim. Because `--partial` can degrade-install the supported components, the row carries a 4-space-indented `--partial` hint trailer pointing the user at the flag, and the install renders at `error` severity (so the leading summary line fires). No `cause:` trailer -- the reason carries the explanation. No reload-hint (nothing landed). The hint references the user's own flag only, with no plugin/marketplace interpolation (T-69-01); the byte-exact wording is FROZEN as the DOC contract (D-70-01) and locked in `docs/messaging-style-guide.md`.

### Failure -- unsupported MCP server feature (partially-available, ANAME-07)

<!-- catalog-state: failure-unsupported-mcp -->

```text
A plugin operation has failed.

● official [user]
  ⊖ helper (partially-available) {unsupported mcp}
    Re-run with --partial to install the supported components.
```

A server of the plugin uses a Claude Code MCP feature that the active MCP implementation cannot run. Neither implementation runs a `ws` transport, the host-only types `sse-ide`, `ws-ide`, `sdk` and `claudeai-proxy`, `headersHelper`, a truthy `oauth.xaa`, or a leading `~`, `~/` or `~\` in a stdio server's `command` or in an `args` element. A leading `${NAME:-…}` reference whose default starts that way counts too. Claude Code passes such a value through literally, but both implementations replace a leading `~` with the home directory, and pi-mcp-adapter does so after it interpolates the value, so no written form keeps the value literal. `info` names such a server as `(unsupported command ~)` or `(unsupported args ~)`. Pi's built-in MCP cannot run an `sse` transport, and pi-mcp-adapter cannot run `bareElicitationCapability: true`. With no MCP implementation active, only a feature that neither implementation runs blocks a server. The resolver gives the partially-available arm, so a normal install refuses before any write. The row carries the one aggregate `{unsupported mcp}` token, however many servers are affected, and the `--partial` hint. With `--partial`, the install writes every other component and every other server. It leaves each affected server out whole, and the record then derives `(partially-installed)`. `info` names each server that was left out, with the feature that blocks it. A per-tool `permission_policy` or a non-empty `toolPermissions` does not block; the server installs and the command warns that the rules are not enforced. A server config that Claude Code's own schema rejects is a different case. Written inline in `plugin.json` or the marketplace entry, it is a structural defect, and the plugin is `(unavailable) {malformed mcp}`. Inside `.mcp.json` or a file that `mcpServers` names, it is skipped silently, and the other servers install (D-CF6-02).

### Workflow plus unsupported-kind rejection (WINV-04)

<!-- catalog-state: workflow-plus-unsupported-rejection -->

```text
A plugin operation has failed.

● official [user]
  ⊖ helper (partially-available) {unsupported component}
    Re-run with --partial to install the supported components.
```

The plugin carries a `workflows/` directory AND a second component kind Pi does not support (`themes`). The rejection is driven by that second kind, and the brace names it alone -- which is what shows the workflow kind contributes no token of its own. With `--partial`, the install admits the partial arm and materializes only its supported components. A rejected install uses the existing error summary and partial-install hint, with no reload trailer.

That causal claim is enforced by `test/domain/plugin-resolver.test.ts` ("WINV-01 strict: workflows/ plus themes -> partially-available, unsupported names themes alone"), not by this block's byte pairing. `catalog-uat` pairs annotation prose to rendered bytes only, and the fixture paired with the block above is a renderer-level `notify()` message carrying no plugin, no `workflows/` directory and no `themes` declaration.

### Failure -- structurally unavailable (`--partial` cannot help)

<!-- catalog-state: failure-structural-unavailable -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (unavailable) {unsupported source}
```

The plugin has a structural defect (e.g. a missing source directory), so the resolver verdict is the `unavailable` arm -- `--partial` cannot degrade-install a structural defect (SEV-02 / D-69-03 / D-70-02). The row carries NO `--partial` hint trailer, but it still renders at `error` severity (so the leading summary line fires) because an install failure must read as an error, not a benign info row. The `unavailable` variant has no `scope` field (SNM-11) so the plugin row carries no bracket; the reason names the structural defect. No reload-hint (nothing landed). This install-failure error stamp is caller-stamped on the row by `composeNotInstallableMessage`; the SAME `unavailable` variant continues to render at info on the list surface, where rows omit `severity`. A plugin with unsupported components and no supported component resolves to the same arm (D-NSC-01). Its row has the same shape, with no hint and `error` severity, and its brace holds each kind's own reason, for example `{lsp}`.

### Failure -- already installed, with options that are not set (D-PO3-02)

<!-- catalog-state: failure-already-installed-with-unset-options -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (failed) {already installed}
    cause: Plugin "helper" is already installed in marketplace "official".

2 userConfig options not yet set (1 required) -- run /claude:plugin configure helper@official KEY=VALUE.
```

An install of a plugin that is already installed fails, and its result still counts the options that are not set. The record of the scope says which options the plugin declares. When the record or its options cannot be read, the line is absent.

### Failure -- already installed, with option values (D-PO3-03)

<!-- catalog-state: failure-already-installed-with-config -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (failed) {already installed}
    cause: Plugin "helper" is already installed in marketplace "official".

Configuration saved. Run /reload to use the new values.
1 userConfig option not yet set -- run /claude:plugin configure helper@official KEY=VALUE.
```

The values are saved although the plugin was not installed again, as in Claude Code. The row keeps its one reason and its severity `error` in every case. When the values are refused, the lines of the refusal stand in the place of the first line. An install that only adds a declaration (LAYER-05) gets the same lines under its `(skipped)` row. That row keeps its one reason too, and its severity becomes `warning` when the values are not saved.

### Failure -- the marketplace entry is refused (D-CPL5-08)

<!-- catalog-state: failure-refused-marketplace-entry -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (unavailable) {invalid manifest}
    cause: malformed marketplace entry: strict: must be boolean
```

A field of the plugin's entry in `marketplace.json` has a wrong type, here `strict`. Claude Code refuses such a plugin and keeps the other plugins of the catalog, and so does this extension (D-CPL5-08). The `cause:` line names the field and the rule, and never the value. The row has no version, because of a refused entry only the name and the `dependencies` are read. The row of a plugin that is refused for a `hooks` source or for conflicting manifests has a `cause:` line too, with the sentence that `info` shows as its note. The severity is `error`. There is no reload hint, and `--partial` cannot help.

### Failure -- the name in plugin.json is refused (D-CPL5-02)

<!-- catalog-state: failure-refused-plugin-json-name -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (unavailable) {invalid manifest}
    cause: refused plugin.json name: must not contain a space, a control character, or a direction character (U+202E)
```

The plugin name contains a character that changes the direction of the text. Installation stops. To keep the line readable, `cause:` gives the rule and the code point without printing the name. A field of a wrong type gives the same row with a cause such as `malformed plugin.json: version: must be string` (D-CPL5-08). A `plugin.json` with a syntax error gives the reason `{unparseable}` and the cause `plugin.json is not valid JSON`. The severity is `error`. There is no reload hint, and `--partial` cannot help.

### Failure -- runtime error with cause chain

<!-- catalog-state: failure-runtime-with-cause -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper v1.0.0 (failed) {permission denied}
    cause: state.json at /path/to/state.json is not valid JSON: Unexpected token n in JSON at position 0
```

`failed` plugin variant carrying `cause?: Error`. The cause-chain trailer renders at 4-space indent below the plugin row (D-16-08). Multi-link causes use `->` between links (depth-bounded to 5 per MSG-CC-1). Severity: `error`. No reload-hint (no row carries `needsReload: true`; a failed row alone does not).

A command whose scope state lock is lost while it runs (another process removed or took the lock, or its refresh failed) fails the same way instead of crashing Pi. Its cause reads `The <scope> scope state lock (<lock path>) was lost before the operation finished. Run the command again.`, and the command does not save `state.json` after the loss (D-06).

A skill or command is refused when the staged file would not hold the author's frontmatter keys, tool limits and `agent` (D-RG17-09). Install writes paths and names into the file and no option value (D-PO2-06), and a path or a name can change a key, or change what a YAML alias in the block reads. Its cause reads `skill "<name>" cannot be staged, because writing paths and names into its frontmatter would change its keys, its tool limits or its agent`, or `command "<name>"` in place of the skill. When the filled frontmatter does not parse, the YAML error follows this text as the next link of the chain. `install` fails the same way as above, and nothing of the plugin is installed. `enable` fails the same way, and the plugin stays disabled. `update` and `reinstall` show `(failed) {unreadable}` with the same cause, and both keep the earlier install (D-RG17-15). `fillSkillSource` in `extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts` builds the text, and `test/domain/skill-source-frontmatter.test.ts` locks it.

### Failure with rollback-partial children

<!-- catalog-state: failure-rollback-partial -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper v1.0.0 (failed) {rollback partial}
    cause: orchestrator failed mid-staging
    [phase3a] (rollback failed)
      cause: failed to remove staged agent: EACCES
    [phase3b] (rollback failed)
      cause: orphan path: /.../helper.bak
```

`failed` variant carrying both `cause?` and `rollbackPartial`. The per-plugin `cause:` trailer renders at 4-space indent first; the rollback-partial child rows render at 4-space indent next (one `[<phase>] (rollback failed)` row per phase), each carrying an optional 6-space-indent cause-chain trailer when `phase.cause` is set (D-16-08). Severity: `error`. No reload-hint.

### Failure -- submodule URL that git refuses (D-SG-36, D-SG-38)

Triggered when `install` of a git-source plugin fills the submodules of the plugin's copy, and git refuses the transport of a submodule URL in the plugin repository's `.gitmodules`: a `file://` URL, a path on disk, or an `ext::` command. Git's own protocol rules decide, whatever the user's `GIT_ALLOW_PROTOCOL` says (D-SG-38). The reason is `{unsupported source}`. The cause line holds system git's typed line for the `submodule update` command and `git printed:` with git's own output. A refused transport has no remedy, so no remedy entry shows (D-SG-34). A recursive mirror clone that git refuses for the same reason renders the same row, with `clone --depth` as the command. The install records nothing and leaves no plugin copy. Severity `error`; no reload-hint.

<!-- catalog-state: failure-submodule-url-refused -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (failed) {unsupported source}
    cause: git submodule update failed: protocol-refused, exit code 1 -> git printed: Cloning into 'skills'...; fatal: transport 'file' not allowed; Failed to clone 'skills'. Retry scheduled; Cloning into 'skills'...; fatal: transport 'file' not allowed; Failed to clone 'skills' a second time, aborting
```

### Failure -- submodule at another commit than the one recorded (D-SG-36)

Triggered when the submodule commit check, which always runs after a plugin's submodules arrive, finds a submodule checked out at another commit than the one its parent repository records (`SubmoduleCommitMismatchError`, upstream `o9e`). The submodule's remote may no longer have the recorded commit, or it may have a branch with the commit's name. The reason is `{source missing}`, as for a pinned commit the repository does not have. The cause line names the submodule path and both commits, each on one plain line. The check runs before anything is promoted, so the install records nothing and leaves no plugin copy. Severity `error`; no reload-hint.

<!-- catalog-state: failure-submodule-commit-mismatch -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (failed) {source missing}
    cause: The submodule vendor/toolkit is at commit fedcba9876543210fedcba9876543210fedcba98, but its parent repository records commit 0123456789abcdef0123456789abcdef01234567. The submodule's remote may no longer have the recorded commit, or it may have a branch with the same name as the commit. This extension does not use the repository. Ask the repository's maintainer to fix the submodule.
```

### Failure -- submodules the check cannot confirm (D-SG-36, D-SG-33)

Triggered when the submodule commit check cannot confirm the submodules of a plugin's clone (`SubmoduleCheckError`): a submodule path is, or sits under, a symlink or a file, or does not resolve inside the clone (NFR-10); a submodule directory holds files but no `.git` entry; or a listing, a commit, or a directory could not be read. The reason is `{unreadable}`. The cause line names no path. It tells the user to start Pi with `PI_CLAUDE_MARKETPLACE_DEBUG=1`, and the debug log then holds the detail (D-SG-33). The check runs before anything is promoted, so the install records nothing and leaves no plugin copy. Severity `error`; no reload-hint.

<!-- catalog-state: failure-submodule-unconfirmed -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (failed) {unreadable}
    cause: This extension could not confirm that the repository's submodules are at the commits the repository records, so it does not use the repository. To see why, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1. Then run the command again.
```

### Failure -- marketplace not added (ATTR-01 / ATTR-08)

Triggered when `install <plugin>@<marketplace>` names a marketplace that is NOT added in the target scope and the CMP-3 project-to-user fallback ALSO misses. The failure subject is the MARKETPLACE, not the plugin: the orchestrator emits the standalone `MarketplaceNotAddedMessage` variant (`kind: "marketplace-not-added"`, `name` set to the marketplace name) -- NOT `{not in manifest}` on a plugin row. This is the ATTR-08 split: "marketplace absent" reads `{marketplace not added}` on the marketplace subject, while "plugin absent from a PRESENT manifest" stays `{not in manifest}` on the plugin row (the `failure-runtime-with-cause` / PI-3 path). install always has a resolved scope (the edge defaults it), so the row always carries the `[scope]` bracket communicating "not added in the scope you asked for" (SCOPE-01). Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the bare column-0 detail row as its own block (GRAM-01 / GRAM-02). No cause-chain trailer. Severity `error`; no reload-hint.

<!-- catalog-state: missing-marketplace-not-added -->

```text
A marketplace operation has failed.

⊘ ghost-mp [project] (failed) {marketplace not added}
```

### Failure -- marketplace not added, cross-scope (CMP-4 / SCOPE-01)

The same failure as above, with a DIFFERENT structural reason token, emitted when the marketplace CONTAINER is registered in the scope the command did NOT target. The bare row above says only that the container is absent; these two say it exists one scope over. The command still FAILS in both directions -- there is no retarget -- and the `error` severity and the summary line are unchanged. A miss in BOTH scopes renders the bare row above byte-for-byte.

The qualified token REPLACES `marketplace not added` rather than joining it. The two are competing structural claims about one subject -- the plain token says the container does not exist, the qualified one says it exists but not where the command looked -- so a brace carrying both would state both.

A qualified token requires a `[scope]` bracket. An ABSENT bracket means the caller consulted BOTH scopes and both missed (D-03), so there is no other scope left to be present in and the plain token is the only truthful one.

The token names the scope that MISSED, matching the bracket beside it. It is a reason, and reasons in this catalog describe state; the remedy (`--scope <other>`, or `marketplace add` at the target scope) is left to the operator, which is what keeps one token usable by every verb that renders this row rather than only by `install`.

Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the detail row, separated by one blank line, both at column 0. Severity `error`; no reload-hint.

**User target, container at project.** The repo-bundled-marketplace case: `install <plugin>@<marketplace>` with no `--scope` targets `user` and the marketplace is registered only at `project`. D-29 is Locked, so a user-target install may source only from user scope (CMP-4) -- no fallback, no retarget.

<!-- catalog-state: missing-marketplace-not-added-cross-scope -->

```text
A marketplace operation has failed.

⊘ mp [user] (failed) {marketplace not added to user scope}
```

**Project target, container at user.** Reachable from every verb EXCEPT `install`: the CMP-3 fallback adds the user-scope marketplace to the project scope, as `marketplace add --scope project` does, so `install` never renders this row. `info`, `update`, `reinstall`, `uninstall`, `enable`, `disable`, `marketplace info`, `marketplace update` and `marketplace remove` carry no such fallback and miss.

<!-- catalog-state: missing-marketplace-not-added-cross-scope-project -->

```text
A marketplace operation has failed.

⊘ mp [project] (failed) {marketplace not added to project scope}
```

### Failure -- the marketplace renamed the plugin (D-CPL5-09)

If you install a plugin by its old name, the error names the replacement. If the marketplace removed the plugin, the message ends after `"official".`

<!-- catalog-state: failure-plugin-renamed -->

```text
A plugin operation has failed.

● official [user]
  ⊘ formatter (failed) {not in manifest}
    cause: Plugin "formatter" not found in marketplace "official". It is now "code-formatter@official".
```

### Failure -- the marketplace is declared only in the local layer (FIX-03 / D-MF-02)

A standalone install without `--local` writes the plugin's declaration into `claude-plugins.json`. If only `claude-plugins.local.json` declares the plugin's marketplace, a teammate who reads the base config cannot resolve that declaration. Thus the command is refused before anything is written. The `cause:` line carries the remedy.

`enable` and `disable` render the same row. `update` and `reinstall` write no declaration, so they never meet this rule. A reload and an import are never refused. An `enable` or `disable` that writes nothing keeps its `(skipped) {already enabled}` or `(skipped) {already disabled}` row. Severity `error`; no reload-hint (nothing landed).

<!-- catalog-state: failure-marketplace-in-local-layer-only -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (failed) {marketplace in local layer only}
    cause: The marketplace official is declared only in the local config (claude-plugins.local.json). Run the command again with --local.
```

### Failure -- no source can declare the marketplace in the target layer (LAYER-06)

A layer that declares a plugin also declares the plugin's marketplace, so an install writes the marketplace into the target layer when that layer lacks it. The source comes from the scope's record of the marketplace. When the record holds no source this version can write, such as a source kind from a newer version, the other layer's declaration supplies it. When neither is available, the install is refused before anything is written, because the target layer would declare the plugin without its marketplace. The `cause:` line names the layer config to declare the marketplace in.

`enable` and `disable` render the same row when they would write. A reload and an import are never refused. Severity `error`; no reload-hint (nothing landed).

<!-- catalog-state: failure-marketplace-source-undeclarable -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (failed) {unsupported source}
    cause: The scope records the marketplace official with no source that the base config (claude-plugins.json) can declare. Declare the marketplace in the base config, then run the command again.
```

### Declared only -- the other layer already installed the plugin (LAYER-05)

Both layers of a scope may declare the same plugin, and the scope installs it once. An install into one layer of a plugin that the other layer declares and the scope has installed adds the declaration to the target layer and installs nothing. When the target layer does not declare the plugin's marketplace, the install declares it there too (LAYER-06). An install with `--local` renders `{already installed in base layer}`; a flagless install renders the mirror token `{already installed in local layer}`. A plugin that the other layer declares but the scope has not installed is installed as usual. An install with a version pin keeps the `{already installed}` failure. Severity `info`, because the plugin is now declared where the user asked; no reload-hint (nothing was installed).

<!-- catalog-state: install-already-installed-in-other-layer -->

```text
● official [user]
  ⊘ helper v1.0.0 (skipped) {already installed in base layer}
```

### Failure -- a name a DISABLED plugin still owns (ENBL-18)

The pre-flight cross-plugin guard refuses an install when a generated skill, command, or agent name belongs to a different plugin in the same scope. A DISABLED plugin is such an owner. Disable keeps the installation record and its component inventory (ENBL-18), thus the names stay reserved even though the disable deleted every artifact from disk.

The reservation is deliberate. It is what lets `/claude:plugin enable` re-take the plugin's own names later, and what stops an `uninstall` of the disabled plugin from removing an artifact that a second plugin installed under the same name in the meantime.

The refusal is otherwise unexplainable from disk, because the name occupies no file. Thus the conflict line names the owner as disabled: `skill "a-foo" already owned by disabled plugin "alpha"`. An enabled owner keeps the shorter form: `skill "g-foo" already owned by plugin "gamma"`. The remedy is `/claude:plugin uninstall <owner>@<marketplace>`, which removes the record and releases the names. The row form is unchanged -- this text rides the `cause:` trailer of the `failure-runtime-with-cause` state above. Severity `error`; no reload-hint (nothing landed).

### Dependency cascade -- row-per-member conventions (RESV-01 / RESV-06)

A plugin that declares `dependencies` installs as a CASCADE: the requesting plugin plus every member of its dependency closure, all-or-nothing (D-03-07). The block keeps the always-marketplace-header form -- one header for the marketplace the user named, every row indented two spaces beneath it -- and adds three conventions of its own.

**Subjects.** A dependency renders by its full `<plugin>@<marketplace>` key, because it may resolve from a marketplace other than the header's. The requesting plugin renders by its bare name, because the header already names its marketplace. A row therefore always states which marketplace its subject came from, without repeating the header for the common case.

**Order.** Rows sort by the project's canonical name-then-scope comparator, so the requesting plugin takes its alphabetical place among the members rather than leading or trailing them. Every member of one cascade lands in the requesting plugin's own scope (D-03-05), so the scope half of the comparator never separates them and no row carries a `[scope]` bracket.

**Cardinality.** The cascade emits `single`, not `plural`: the user named ONE plugin, and the members are that install's transitive consequence rather than a bulk operation. So no trailing tally line appears, and a plugin that declares nothing renders exactly as it always did.

**Optional dependencies.** After an install, an update or a fresh `enable`, Pi tries each missing optional plugin separately. Each row uses the full key in the same block. During `apply`, a move to another version also brings optional plugins. Their rows use the bare plugin name. An optional plugin that fails to install leaves its parent in place.

**Failure attribution.** One failing required dependency fails the whole install, and the row that carries the reason is the DEPENDENCY's, never only the requesting plugin's. The requesting plugin still gets its own row, stamped `{dependency failed}`, so the command the user typed is visibly accounted for. Every other dependency the install would have installed, and did not, because it was rolled back or never reached, also gets a `{dependency failed}` row with no cause line, as Claude Code names every member on success (CAS-01, D-PL3-01). A dependency that was already installed and is left alone gets no row, and a dependency that a moved row already reports gets no second row. Every row stamps `error`, so the summary line counts each one. The requesting plugin's own ledger failure, a dependency plan-step failure, and a catalog failure during the walk carry the ordered members resolved before the failure (CAS-08). No cascade row interpolates a filesystem path: every rendered value is a token-allowlisted key, a bounded rendered constraint, a recorded version, or a closed-set reason.

### Dependency cascade -- success (RESV-01 / RESV-05)

<!-- catalog-state: dependency-cascade-success -->

```text
● official [user]
  ● formatter@tools v2.1.0 (installed)
  ● helper v1.0.0 (installed)
  ⊘ linter@tools v3.0.0 (skipped) {already installed}

/reload to pick up changes
```

`helper` declares `formatter@tools` and `linter@tools`. `formatter` was materialized by this command and renders the ordinary `(installed)` row; `linter` was already present in the target scope, so RESV-05 CHECKED it against the effective constraint and left it exactly as it was -- reported as the benign `(skipped) {already installed}` and never reinstalled. That token pair is what makes "installed by this command" and "already here" readable apart. Severity `info`: the benign skip is in the idempotent closed set, so the cascade does not compute warning. The reload-hint fires on the `installed` rows.

### An optional plugin installs with its parent

Both rows have severity `info`. Reload to use both plugins.

<!-- catalog-state: optional-dependency-installed -->

```text
● official [user]
  ● app v1.0.0 (installed)
  ● helper@official v1.0.0 (installed)

/reload to pick up changes
```

### An optional plugin is missing

The skip raises the severity to `warning`. Reload to use the parent.

<!-- catalog-state: optional-dependency-left-out -->

```text
A plugin operation needs attention.

● official [user]
  ● app v1.0.0 (installed)
  ⊘ base@official (skipped) {not in manifest}
    cause: app@official lists it as optional -> Plugin "base" not found in marketplace "official".

/reload to pick up changes
```

### The config turns off an optional plugin

The user's choice keeps severity at `info`. Reload to use the parent.

<!-- catalog-state: optional-dependency-turned-off -->

```text
● official [user]
  ● app v1.0.0 (installed)
    cause: left out: helper@official, uninstalled or turned off earlier; install it by name to get it back

/reload to pick up changes
```

### Dependency cascade -- the already-installed dependency is disabled, and this command turns it on (EDEP-03)

<!-- catalog-state: install-cascade-dependency-enabled -->

```text
● official [user]
  ● helper v1.0.0 (installed)
  ● linter@tools v3.0.0 (installed) {already installed, dependency enabled}

/reload to pick up changes
```

`linter` was already present in the target scope but its record was DISABLED. Instead of leaving it exactly as it was, this command re-materializes it through that same record -- the same `runInstallLedger` re-enable machinery `enable`'s own cascade member row already uses (`pinVersionOverride` + `allowExistingRecord: true`) -- so its artifacts return to disk. The desired-state configuration is not touched: no config gains a key for `linter` (D-04-02), the write reaches the state record alone, and `linter`'s `provenance` stays `"dependency"` -- only a by-name install promotes a record (A2). The row is `installed`, not `skipped`, because state changed and something was materialized; the brace carries both facts this command is responsible for, `{already installed, dependency enabled}`, on the same split the promotion row's own `{already installed, dependency promoted}` pair already sets out. Severity `info`, and the reload-hint fires because artifacts were re-materialized. A cascade failure anywhere puts `linter` back to disabled rather than deleting its record (D-03-07): the record is what still owns those artifacts.

### Dependency cascade -- a path-source dependency falls back to the marketplace's current copy (TAGS-02 / D-07-03)

<!-- catalog-state: dependency-cascade-fallback-current-copy -->

```text
● official [user]
  ● formatter@tools v2.1.0 (installed) {dependency current copy}
  ● helper v1.0.0 (installed)

/reload to pick up changes
```

`formatter` is a PATH-source dependency (declared with a relative `source`, the common case for a marketplace's own plugins) whose marketplace clone carries no release tag satisfying `helper`'s declared constraint. Rather than failing the whole install the way the git-backed arm below does, the cascade installs the marketplace's CURRENT copy instead and names it on the dependency's own row with a quiet `info`-level note (D-07-03) -- a deliberate divergence from upstream, which surfaces this exact fallback as a warning. The constraint itself is left unenforced here: the load-time check is what disables `helper` later if the fallback copy turns out to be genuinely out of range. The token rides an `installed` row and never a failure row, because the install DID succeed; it never raises the row's severity on its own, and a member whose companion is unloaded still reports that genuine SEV-01 degradation on top of it.

### Dependency cascade -- no release tag satisfies the constraint (RESV-03)

<!-- catalog-state: dependency-no-matching-version -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ formatter@tools (failed) {no matching version}
    cause: Dependency "formatter@tools" has no release tag satisfying ^2.0.0.
  ⊘ helper (failed) {dependency failed}
```

The effective constraint is valid and the tag listing was read; nothing in it falls inside the constraint. `{no matching version}` is deliberately distinct from the transport tokens below: it says the listing held nothing usable, not that it could not be read. This arm is reachable ONLY from a git-backed dependency source: TAGS-02 gives the path-source arm (the state above) a non-failure fallback instead. A git-backed source that does not follow Anthropic's `<plugin-name>--v<semver>` release-tag convention reports this, which today is the expected answer for most third-party git sources (see `docs/dependency-resolution.md`). The constraint rides the `cause:` trailer bounded by the same renderer every constraint row uses. No reload-hint -- nothing landed, and the cascade rolled back whatever it had already materialized.

### Dependency cascade -- contradictory declarations (RESV-03)

<!-- catalog-state: dependency-version-conflict -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ formatter@tools (failed) {version conflict}
    cause: Dependency "formatter@tools" has contradictory version constraints ^1.0.0, ^2.0.0 (inputs 1 and 2 do not overlap).
  ⊘ helper (failed) {dependency failed}
  ⊘ linter@tools (failed) {dependency failed}
```

`helper` asks for `formatter@tools` at ^1.0.0 and depends on `linter@tools`, which asks for it at ^2.0.0. The two version sets do not overlap, so the intersection is empty and no version can satisfy both. `linter` was resolved but not installed, so it gets its own `{dependency failed}` row. The cause names the JOINED DECLARED ranges rather than a combined one, because an intersection that failed produced no combined range to report. The parenthesised detail is the evaluator's own measurement (which inputs, by position), never a declaration's prose.

### Dependency cascade -- an installed copy the constraint rejects (RESV-05)

<!-- catalog-state: dependency-installed-version-conflict -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ formatter@tools v1.0.0 (failed) {already installed, version conflict}
    cause: Dependency "formatter@tools" is installed at version 1.0.0, which does not satisfy ^2.0.0, and cannot move: version 1.5.0 falls outside what the combined range admits (^2.0.0) -- required by "helper@official". To look for a version in range, run /claude:plugin update formatter@tools.
  ⊘ helper (failed) {dependency failed}
```

The SAME `version conflict` token as the row above, over a different subject: the copy already on disk. The pair `{already installed, version conflict}` and the recorded version on the row are what separate the two, which is why the cascade mints one token rather than two -- the fact is identical and only the subject moves. UPD-DEP-D1 amends RESV-05: the cascade first tries to move the copy into the constraint (the state below), and this row is what it reports when no version can move there. After `cannot move:` the cause gives `update`'s own reason: the version the move would reach falls outside the range, or the dependency's other dependents hold it (`the declared ranges admit no version in common (...) -- required by ...`). A range or a plugin that repeats is named once. The whole dependency graph is planned before anything changes, so a refusal changes nothing. When the plugin you named declares the dependency itself, the cause ends with Claude Code's next step, `To look for a version in range, run /claude:plugin update <dependency>.`, for every source kind (D-PL3-11). A refusal that judged no move, which ends at `which does not satisfy <range>.`, has no hint.

### Dependency cascade -- an installed copy moved into the constraint first (UPD-DEP-D1)

<!-- catalog-state: dependency-cascade-moved-into-range -->

```text
● official [user]
  ● formatter@tools v1.0.0 → v2.1.0 (updated)
  ● helper v1.0.0 (installed)

/reload to pick up changes
```

`helper` declares `formatter@tools` at a range its installed copy falls outside. The install moves `formatter` first, through `update`'s own path: the highest release tag the range allows, else the marketplace's version, with `helper`'s range folded in beside every other installed plugin's that declares `formatter`, so the move never breaks another dependent. The moved dependency reports its `(updated)` row in place of the `(skipped) {already installed}` row. A move to a release tag shows the version Claude Code records there, the declared version with the tag commit's first 12 hex chars appended (`v2.1.0-a1b2c3d4e5f6`, GV-01); the range reads the tag's own `2.1.0`, kept apart on the record. `update` and the autoupdate cascade do the same for the dependencies of the version they move a plugin to, and they also install a missing dependency and enable a disabled one, as an install does.

A disabled dependency moves while it stays disabled, and the install then turns it back on at the new version, so its one row is the `{already installed, dependency enabled}` row at that version. When a later step fails before that, the failure block lists the move as `● ddd@tools v1.0.0 → v2.0.0 (updated) {already disabled}`, because the record already changed; the row needs no reload. An installed dependency that a moved dependency's new version needs, and that its range already admits, gets the `(skipped) {already installed}` row, as a dependency of the plugin the user named does.

### Dependency cascade -- constraints too complex to combine (RESV-03)

<!-- catalog-state: dependency-constraint-too-complex -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ formatter@tools (failed) {constraint too complex}
    cause: Dependency "formatter@tools" declares version constraints too complex to combine (total input 5400 characters exceeds the 4096 character cap).
  ⊘ helper (failed) {dependency failed}
```

The declarations pass one of the two combination size caps (4096 declared characters, 1024 alternative ranges). The input is well formed -- it is the COMBINATION that is refused -- so the truthful token is this one and not `{invalid version constraint}`. The cost is measured BEFORE the work, so a very large input fails fast rather than running for a long time. The cause carries which cap tripped and by how much.

### Dependency cascade -- an unreadable version range (RESV-03)

<!-- catalog-state: dependency-invalid-version-constraint -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ formatter@tools (failed) {invalid version constraint}
    cause: Dependency "formatter@tools" declares an unparseable version constraint nope (input 1 of 1 is not a valid version range).
  ⊘ helper (failed) {dependency failed}
```

A declared constraint is not a range the evaluator can read. Distinct from the inherited `{unparseable}`, whose subject is a whole document: here exactly one field of one declaration is at fault, and the row says so. The rendered range is bounded by the shared constraint renderer, so a very long declaration cannot flood the block. As Claude Code does, the real row shows a text that is not a valid range in curly quotes, cut to 64 characters (D-PL3-10); the sample leaves them out because the repository's text fixers turn curly quotes into straight ones.

### Dependency cascade -- the tag listing could not be read (RESV-03)

<!-- catalog-state: dependency-tag-listing-failed -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ formatter@tools (failed) {authentication required}
    cause: Dependency "formatter@tools" could not be checked against ^2.0.0 (authentication required).
  ⊘ helper (failed) {dependency failed}
```

The constraint was never evaluated, because listing the source's tags failed. The probe classifies the failure with the host ladder that a plugin clone uses (GLK-01 / D-PL7-02). Every reason it gives is already a member of the inherited vocabulary, so the cascade mints nothing. A 404 or 410 from the git host reads `{source missing}`, another HTTP status reads `{network error}`, a connection that could not be made or was dropped reads `{network unreachable}`, and a credential challenge reads `{authentication required}`. The cause line names the same reason in its parentheses. Truthful attribution: a 401/403 is an auth failure and must not read as unreachable, exactly as on the marketplace-clone surface. Any other failure falls back to `{unreadable}`, and its cause line says `tag listing failed`.

### Dependency cascade -- the dependency's marketplace is not added (RESV-02 / D-03-08)

<!-- catalog-state: dependency-marketplace-not-added -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ formatter@tools (failed) {dependency marketplace not added}
    cause: Dependency "formatter@tools" requires marketplace "tools", which is not added. Run marketplace add <source> to add it.
  ⊘ helper (failed) {dependency failed}
```

The dependency's marketplace is absent from the target scope. The cascade does not add or clone a marketplace to satisfy a declaration (D-03-08). The row names the marketplace through the dependency key, and its cause points at `marketplace add <source>`, which takes a source rather than a marketplace name. An added marketplace is available, but its presence alone does not grant permission for a new cross-marketplace dependency edge (D-11-01).

`{dependency marketplace not added}` is a CONTENT reason and therefore a different token from the three structural `marketplace not added*` markers. Those three carry a standalone marketplace row as their subject and are excluded from `ContentReason` for that reason; this one rides the DEPENDENCY's row, on the `{marketplace in user scope}` precedent -- it explains why THIS dependency could not be resolved and makes no claim about a marketplace the user named.

One deliberate divergence from upstream (D-03-08): upstream warns and installs the requesting plugin degraded. Under this project's all-or-nothing rollback an unknown-marketplace dependency is one more failure among the others and triggers the same whole-cascade unwind.

### Dependency cascade -- root marketplace disallows the target marketplace (D-11-06)

<!-- catalog-state: dependency-cross-marketplace -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ formatter@tools (failed) {cross-marketplace}
    cause: Dependency "formatter@tools", declared by "helper@official", is from marketplace "tools", which root marketplace "official" does not allow. Install "formatter@tools" manually first, or add "tools" to allowCrossMarketplaceDependenciesOn in the marketplace.json for root marketplace "official".
  ⊘ helper (failed) {dependency failed}
```

The target marketplace is added, but the root marketplace has not granted permission to install a new dependency from it. A dependency the target scope records but has disabled gets the same row, as in Claude Code: only an enabled dependency is exempt. The failed dependency row identifies its declarer, target marketplace, and policy root. Its cause offers both remedies: install the named dependency manually first, or edit the root marketplace's `allowCrossMarketplaceDependenciesOn` list. The requesting plugin has its own failed row. Severity is `error`; neither row requests reload because the refusal happens before materialization.

### Dependency cascade -- the dependency is not in its marketplace (RESV-01)

<!-- catalog-state: dependency-not-in-manifest -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ formatter@tools (failed) {not in manifest}
    cause: Dependency "formatter@tools" is not declared by its marketplace.
  ⊘ helper (failed) {dependency failed}
```

The marketplace IS added and its manifest declares no entry under that name. The inherited `{not in manifest}` states exactly this, so the cascade reuses it -- the ATTR-08 split holds here as everywhere else: an absent CONTAINER is a marketplace-subject fact, an absent ENTRY in a present manifest is a plugin-row fact.

### Dependency cascade -- a cycle in the graph (RESV-04)

<!-- catalog-state: dependency-cycle -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ formatter@tools (failed) {dependency cycle}
    cause: Dependency cycle: helper@official -> formatter@tools -> linter@tools -> formatter@tools.
  ⊘ helper (failed) {dependency failed}
  ⊘ linter@tools (failed) {dependency failed}
```

The subject is the key the walk met a second time on its own ancestor chain, and the cause renders the whole chain in walk order with that key shown where it recurs -- a cycle is a property of the PATH, so a row alone cannot state it. The walk reached `linter` before it found the cycle, so `linter` gets its own `{dependency failed}` row. A legal diamond (two siblings depending on the same third plugin) is deduped by the walk's visited memo and never reaches this row (D-03-11).

### Dependency cascade -- an unusable `dependencies` declaration (RESV-01)

<!-- catalog-state: dependency-unusable-declaration -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (failed) {invalid manifest}
    cause: Plugin "helper@official" declares an unusable dependency (dependencies.0: Invalid input).
```

One element breaking a character rule refuses the WHOLE `dependencies` array -- a constraint that disappears quietly is worse than a declaration that is refused, because the install would then pin a version nobody asked for. The subject is the plugin whose declaration is at fault, which here is the requesting plugin itself, so there is no second row to add and the summary counts one operation. The cause carries the validator's field path, never the manifest's text.

### Dependency cascade -- the plugin's own id breaks the plugin id rule (CAS-02 / D-PL3-04)

<!-- catalog-state: dependency-invalid-root-id -->

```text
A plugin operation has failed.

● official [user]
  ⊘ _helper (failed) {invalid manifest}
    cause: Plugin "_helper@official" cannot be installed, because its id is invalid: Each part of a plugin id (plugin@marketplace) may use only the letters a-z and A-Z, digits, ".", "_" and "-", and must start with a letter or digit. Here the plugin's name does not; the marketplace's maintainer can rename it.
```

The install looks the plugin up first, as Claude Code does. A plugin the marketplace does not list keeps the `{not in manifest}` row. A listed plugin whose name or marketplace name breaks the id rule gets this refusal, in Claude Code's wording and its three variants: the plugin's name does not, the marketplace's name does not, or they do not, in which case the maintainer can rename both. The subject is the requesting plugin, so there is one row. The id is printed with its control and format characters escaped (D-PL3-14). `apply`, a load, and `import` report the same cause under `{dependency failed}` (D-PL3-17, a known limit).

### Dependency cascade -- a dependency whose own install threw (RESV-06 / D-03-07)

<!-- catalog-state: dependency-install-failed -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ formatter@tools (failed)
    cause: failed to stage skill a-fmt: EACCES
  ⊘ helper (failed) {dependency failed}
```

The dependency resolved cleanly and its own six-phase ledger then failed. There is no cascade reason to add -- the ledger's error IS the fact -- so the row carries an empty reasons array and the renderer suppresses the brace. The requesting plugin's row still says why it is there. Any other dependency the command would have installed gets a `{dependency failed}` row. Everything this command had already materialized is unwound; a dependency installed BEFORE the command ran is not touched (D-03-07). Re-running the same command after fixing the cause starts from the same state as the first attempt.

### Dependency cascade -- a plugin directory copy outside the constraint (GV-01)

<!-- catalog-state: dependency-directory-pin-unsatisfied -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ formatter@anthropic-plugin-directory (failed) {version conflict}
    cause: "formatter" from the Anthropic Directory is pinned to its listed commit (version 1.0.0), which does not satisfy ^2.0.0 required by "helper".
  ⊘ helper (failed) {dependency failed}
```

A plugin of the `anthropic-plugin-directory` marketplace never installs at a release tag, as in Claude Code: the dependency installs the copy its catalog entry lists, and that copy's `plugin.json` version must satisfy the constraint. It does not here, so the cascade fails and unwinds what it had materialized. The `version conflict` token is the one the other version rows use. The cause is Claude Code's own message, naming the listed version (`no version` when the copy declares none), the declared ranges, and each plugin that asked for the dependency with a range, comma-separated. It names every plugin of the install that declared a range on the dependency, nearest the requested plugin first, as Claude Code does. An installed plugin outside the install is not named, although Claude Code names it too, because its range is not checked (D-PL3-13). The plugin name, the listed version, the joined ranges, and each requirer are each cut to 120 characters with `…`, as Claude Code cuts them (D-PL3-09). No reload-hint.

### Dependency promoted to a direct install (D-04-07)

<!-- catalog-state: dependency-promoted -->

```text
● official [user]
  ● linter v3.0.0 (installed) {already installed, dependency promoted}
```

`linter` was recorded as another plugin's dependency, and the user then installed it by name. Nothing is materialized: the record already holds the plugin's artifacts, so the command changes exactly one thing -- the record now says the user asked for it -- and writes the plugin's key into the desired-state config, the same declaration a fresh install by name makes (D-04-02). The row is `installed` because the desired state IS reached, and its brace names both facts: `{already installed}` says the record was here before, `{dependency promoted}` says what this command did to it. Neither token alone would do. `{already installed}` on its own is the refusal row above, `(failed) {already installed}`, and a row that changed state cannot borrow a failure's bytes -- `error` means the operation was not carried out. Severity `info`; no reload-hint, because nothing on disk moved. A plugin asked for by name is enabled, so when the dependency had been disabled the same command also re-materializes it the way `enable` does: the record keeps its version and is enabled again, its declaration carries `enabled: true` exactly as an enable writes it, and the row is this same row followed by the `/reload to pick up changes` trailer, because artifacts reached disk. A plugin already recorded as a direct install is not promoted and still gets the refusal. A promotion resolves no version: `install` takes none at the command line, and the orchestrator option that pins one (`pinVersionOverride`) is refused on this arm, because `update` and `reinstall` are the verbs that act on versions. A dependency whose record is partially installed is promoted only with `--partial`, the consent every partial install needs; without the flag it gets the refusal too. On a fully-supported record `--partial` changes nothing.

______________________________________________________________________

## `/claude:plugin uninstall <plugin>@<marketplace>`

A single-plugin command renders the always-marketplace-header form; the marketplace appears as a bare header and the plugin row indents underneath.

The command takes `[--scope user|project] [--keep-data] [--local] [--prune]`. `--keep-data` preserves the plugin's persistent data directory (DATA-01 / D-02-03); the plugin's artifacts and its installation record are removed either way. The flag adds the `data kept` reason to the row and changes nothing else -- there is no retained-data report and no retained-path trailer (D-02-01). Omitting `--keep-data` deletes that data directory with no confirmation prompt (DATA-02 / D-02-04), and the load-time reconcile that uninstalls a plugin dropped from `claude-plugins.json` takes the same deletion default, because it has no command line to carry the flag (DATA-03). `--delete-data`, `-y` and `--yes` are rejected as unknown flags before any state changes (D-02-05): there is no prompt to answer, and the default needs no second spelling. A named uninstall acts on one layer: the base layer, or the local layer with `--local`. It removes the declaration from that layer only, and it refuses a plugin that only the other layer declares (LAYER-04). A plugin that a layer declares is uninstalled even while another installed plugin in the same scope still declares it as a dependency, and the row names the dependents (LOAD-03). A plugin that no layer declares is refused while a plugin of the target layer needs it, and skipped while only plugins of the other layer need it (LAYER-08). `--prune` also removes, after the named plugin, every dependency-installed plugin in the scope that no remaining installed plugin declares (PRUNE-01 / D-05-01): never a plugin installed by name, never one something still needs, and never anything unless the named plugin was actually removed.

### Success

<!-- catalog-state: success -->

```text
● official [user]
  ○ helper v1.0.0 (uninstalled)

/reload to pick up changes
```

`(uninstalled)` uses the `○` glyph per the effective-state rule (plugin no longer installed, no error). The `uninstalled` row stamps `needsReload: true`, so the reload-hint fires (RLD-02).

The bare row above is the DELETING disposition: the plugin's persistent data directory was removed with it. That is what the `data kept` reason below distinguishes it from (WR-06) -- the destructive branch is the default, so the reversible one carries the token and the absence of a brace states the destruction.

### Success with `--keep-data`

<!-- catalog-state: success-keep-data -->

```text
● official [user]
  ○ helper v1.0.0 (uninstalled) {data kept}

/reload to pick up changes
```

Same row as the plain success case with the `data kept` reason added (DATA-01 / D-02-03). The artifacts and the installation record are gone exactly as above; only the data directory survives, and it survives under the same path a later install of the same plugin would use. No path trailer: the reason states the disposition, not the location (D-02-01).

### Success when the plugin declared soft-dep resources

<!-- catalog-state: success-soft-dep-omitted -->

```text
● official [user]
  ○ helper v1.0.0 (uninstalled)

/reload to pick up changes
```

The `uninstalled` variant has no `dependencies` field by construction (D-15-02 / MSG-SD-3); soft-dep markers cannot appear on uninstall rows. The byte form is identical to the plain success case above -- there is no way to expose a soft-dep here structurally.

### Success when the removal retired a workflow command (WLIF-06)

<!-- catalog-state: uninstall-stale-workflow-command -->

```text
A plugin operation needs attention.

● official [user]
  ○ helper v1.0.0 (uninstalled) {stale workflow command}

/reload to pick up changes
```

The removal took at least one workflow envelope off disk. The host exposes no way to unregister a command, so the command that envelope registered is still live and still runnable for the rest of the session, and the row says so instead of reporting a clean removal. The gate is what the cascade REPORTED dropping, never the length of the record's workflow inventory: a disable deliberately keeps that array populated, and it can name envelopes a cascade failed to remove, so its length answers a different question.

The `{stale workflow command}` token and the `/reload to pick up changes` trailer are two different facts on one screen, and both are here on purpose. The trailer is about NEW things a reload will pick up. The token is about a REMOVED thing a reload will drop. Reusing the trailer for the second would report it as if it were the first.

Severity `warning` with the summary line, the middle band of the three-way model: the uninstall WAS carried out, but the desired state is not reached until the reload. A removal that took no workflow renders the brace-less `success` row above, byte for byte.

### Failure -- permission denied

<!-- catalog-state: failure-permission-denied -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper v1.0.0 (failed) {permission denied}
    cause: EACCES: permission denied, unlink '/path/to/file'
```

Marketplace header is bare (SUB-BRANCH A); plugin row is `failed` with the typed `permission denied` reason and a 4-space-indent `cause:` trailer (D-16-08). Severity: `error`. No reload-hint -- no row carries `needsReload: true` (a failed uninstall did not remove anything, so there is nothing to reload).

### Failure after the cascade had already retired a workflow command (WLIF-06)

<!-- catalog-state: failure-stale-workflow-command -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper v1.0.0 (failed) {permission denied, stale workflow command}
    cause: EACCES: permission denied, unlink '/path/to/file'
```

A partial cascade that removed a workflow envelope and then failed on a later axis. The command that envelope registered is live over nothing AND the uninstall did not finish, so the row names both: a row reporting only the failure would say nothing changed, which is the opposite of what happened. The gate is the same one the clean `uninstall-stale-workflow-command` row above uses -- what the cascade REPORTED dropping -- read from the same sentinel, so the two arms of the verb cannot disagree about what counts as retired.

The token sits LAST inside the brace, the position it takes on every stamping verb. Severity stays `error` rather than the `warning` the token carries alone: the uninstall was NOT carried out, and that outranks it. No reload-hint, exactly as on the plain failure row above -- the trailer is about NEW things a reload picks up, and this is a REMOVED thing a reload drops. This mirrors the `disable` verb, whose failed arm stamps on the same terms; withholding it here would report one fact inconsistently inside a single verb.

### Failure -- marketplace not added (ATTR-04 / SCOPE-01)

Triggered when `uninstall <plugin>@<marketplace>` names a marketplace that was NEVER added in EITHER scope. A marketplace present only in the OTHER scope does NOT reach this state (SCOPE-01): nothing is installed at the requested scope, so the row's subject is the PLUGIN and it renders the `already-gone-cross-scope` state below. Naming the marketplace there would misdirect -- adding it at the requested scope would not make the uninstall succeed -- while a marketplace absent from BOTH scopes keeps this row so a typo'd marketplace name is not disguised as a plugin that merely is not installed. ATTR-04 makes this LOUD: the orchestrator emits the standalone `MarketplaceNotAddedMessage` variant (`{marketplace not added}` on the marketplace subject) instead of the former silent no-output. This is DISTINCT from the PU-5 already-gone path for a plugin record whose marketplace IS present (covered by the `already-gone-not-installed` state below). The `[scope]` bracket carries the REQUESTED scope: for an explicit `--scope` (or an other-scope-only target) the bracket communicates "not added in the scope you asked for" (SCOPE-01); the operator infers the other scope. A bare lifecycle form that misses in BOTH scopes carries no bracket. Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the bare column-0 detail row as its own block (GRAM-01 / GRAM-02). Severity `error`; no reload-hint.

<!-- catalog-state: missing-marketplace-not-added -->

```text
A marketplace operation has failed.

⊘ ghost-mp [user] (failed) {marketplace not added}
```

### Failure -- already gone, plugin not installed (D-01 / PU-5)

Triggered when `uninstall <plugin>@<marketplace>` names a marketplace that IS added in the requested scope, but the plugin row is already absent from `state.json` (never installed, or concurrently uninstalled by another process). D-01: the STANDALONE user command names an absent target it cannot operate on, so it now reports an `error` row (`(failed) {not installed}`) instead of the former literal silence -- a `failed` row because uninstall's render map renders `uninstalled` / `failed` only. The ORCHESTRATED reconcile-apply converge stays SILENT (WR-06 / NFR-2: a reconcile racing another process never reports an uninstall it did not perform). No `cause`, so no cause-chain trailer; severity `error`, no reload-hint (nothing changed).

<!-- catalog-state: already-gone-not-installed -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (failed) {not installed}
```

### Failure -- not installed, marketplace one scope over (SCOPE-01)

Triggered when `uninstall <plugin>@<marketplace> --scope <scope>` names a scope whose state.json holds no such marketplace container, while the OTHER scope does. Nothing of that marketplace is installed at the named scope, so the PLUGIN is the row's subject (a marketplace absent from BOTH scopes keeps `missing-marketplace-not-added` instead). The brace carries the container's real scope beside `not installed`, because the remedy differs from the `already-gone-not-installed` state above: there the container is here and the fix is that the record is simply gone; here the fix is to target the other scope or add the marketplace at the one named. `marketplace in project scope` is a CONTENT reason and JOINS `not installed` rather than replacing it, unlike the structural `marketplace not added*` markers. The scope word names where the container IS, always the OPPOSITE of the row's `[scope]` bracket. The row keeps uninstall's `failed` token (its render map has no `skipped` arm). Severity `error`; no reload-hint.

<!-- catalog-state: already-gone-cross-scope -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (failed) {not installed, marketplace in project scope}
```

### Success -- removed while other plugins still declared it (LOAD-03 / D-06-06)

Triggered when `uninstall <plugin>@<marketplace>` names a plugin that another installed plugin in the SAME scope still declares as a dependency. The removal PROCEEDS: this is upstream's behaviour, and it is what breaks the deadlock two plugins declaring each other would otherwise create. The row is the ordinary `uninstalled` row -- `info` severity, reload-hint, the same glyph -- carrying the `dependents unsatisfied` reason, and the 4-space-indent `cause:` trailer names every dependent as a `name@marketplace` key, sorted, on the `dependency cycle` precedent: the names ride the cause line and never the token. The keys are checked against the dependency token rule first, and if any of them fails it the line reports the count instead (`required by 2 other plugins`) -- a recorded name is bounded only by `assertSafeName`, which admits quotes, commas and bidi controls. Nothing is lost: the next load gives each dependent its own row. The severity stays `info` because the uninstall was carried out in full; the consequence for the dependents is not this row's subject and is reported at the next load, at `warning`, by the load-time dependency check, which gives each dependent its own row and the full remedy (`reconcile-dependency-unsatisfied`). Only an enabled dependent holds the target (UNI-01, as in Claude Code): a dependent the user or a config disabled is not named, while one the load-time check held down still is. Only the target scope's own `state.json` is consulted (D-05-05), and every declaration is read offline from the dependent's own manifest, with its marketplace entry as the fallback (D-05-06). It is catalogued here beside the fail-closed refusal below because the two are the two outcomes of the same declarer read. Under `--prune`, a declarer the same command sweeps is not named: the declarer set and the sweep share one snapshot. The reconcile-driven uninstall does NOT carry this brace -- reporting it there would state one fact twice in a single emission, since the check already reports it better.

<!-- catalog-state: success-dependents-unsatisfied -->

```text
● official [user]
  ○ helper v1.0.0 (uninstalled) {dependents unsatisfied}
    cause: required by deploy-kit@official

/reload to pick up changes
```

### Failure -- refused, a declarer could not be read (D-05-07)

Triggered when some OTHER installed record in the scope has declarations the guard cannot establish: its marketplace manifest fails to load, that manifest does not list it, its declaration parses as unusable, or its own manifest is present but cannot be read. The rule is fail-closed -- an unreadable record is never read as "declares nothing", because deleting on incomplete information is the one outcome the guard must never produce -- so the uninstall is refused rather than risked. The brace carries `unreadable` -- the "could not read on-disk state" default -- and NOT the declarer's own read-failure token: the row's subject is the plugin the user named, whose manifest is fine, and the brace states a fact about the row's subject. The `cause:` trailer names the record that could not be read. It says why in words that this extension writes: not declared by its marketplace, a marketplace manifest that is missing, cannot be read, or is invalid, an unusable declaration, or an own manifest that is present but cannot be read. It leaves out the error text of a manifest that fails to load, because that text can come from the marketplace's own files. The first remedy is `uninstall <unreadable-plugin>@<marketplace>` on the record the cause names: the target of an uninstall is never indexed, so that command passes the guard, and the guard then passes for everything else. When the record should stay, repair its own manifest or its marketplace (`marketplace update`); when the marketplace is stale, remove it (`marketplace remove`). Severity: `error`. No reload-hint.

<!-- catalog-state: refused-declarer-unreadable -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper v1.0.0 (failed) {unreadable}
    cause: cannot read the dependencies of other@official: not declared by its marketplace, and its installed copy cannot be read
```

### Failure -- the plugin is declared in the local layer only (LAYER-04 / D-MF-03)

A named uninstall acts on the base layer, or on the local layer with `--local`. It reads both layers. When only the local layer declares the plugin, an uninstall without `--local` is refused before anything changes. The `cause:` line names the local config (`claude-plugins.local.json`) and the remedy: run the command again with `--local`.

`enable`, `disable`, `update <plugin>@<marketplace>`, and `reinstall <plugin>@<marketplace>` render the same row under their own labels, without the version. A refused named `update` does not look for a new version first, because that check can need the network, so an up-to-date plugin is refused too. A reload, an import, and the `update` and `reinstall` forms that name no plugin are never refused. When either layer config cannot be read, each of these named verbs is refused with the `{invalid manifest}` row instead, and its `cause:` line names that file by its basename: `Config file "claude-plugins.local.json" failed schema validation.` Severity `error`; no reload-hint (nothing changed).

<!-- catalog-state: uninstall-plugin-in-local-layer-only -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper v1.0.0 (failed) {plugin in local layer only}
    cause: The plugin helper@official is declared only in the local config (claude-plugins.local.json). Run the command again with --local.
```

### Failure -- the plugin is declared in the base layer only (LAYER-04 / D-MF-03)

The mirror refusal. An uninstall with `--local` acts on the local layer, so a plugin that only the base layer declares is refused before anything changes, and the `cause:` line says to run the command again without `--local`. The other named verbs render the same row under their own labels, as above. Severity `error`; no reload-hint.

<!-- catalog-state: uninstall-plugin-in-base-layer-only -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper v1.0.0 (failed) {plugin in base layer only}
    cause: The plugin helper@official is declared only in the base config (claude-plugins.json). Run the command again without --local.
```

### Kept installed -- the other layer still declares the plugin (LAYER-05)

Both layers of a scope may declare the same plugin, and the scope installs it once. An uninstall from one layer then removes only that layer's declaration and keeps the installation, because the other layer still declares the plugin. The row is `(skipped)` with `{still installed in local layer}`, and the `cause:` line says to repeat the command with `--local` to uninstall the plugin. An uninstall with `--local` renders the mirror row: `{still installed in base layer}`, with the cause `Run the command again without --local to uninstall it.` `--keep-data` and `--prune` change nothing here. Severity `warning`, because the plugin that the user asked to uninstall is still installed; no reload-hint (nothing left the disk).

<!-- catalog-state: uninstall-still-installed-in-other-layer -->

```text
A plugin operation needs attention.

● official [user]
  ⊘ helper v1.0.0 (skipped) {still installed in local layer}
    cause: Run the command again with --local to uninstall it.
```

### Refused -- a plugin of the target layer needs this dependency (LAYER-08 / D-MF-03)

An installed plugin that no layer declares is a dependency: the scope installed it because another plugin needs it. A named uninstall of a dependency is refused while an enabled plugin that the target layer declares still needs it, directly or through another enabled dependency; a plugin the user disabled does not count (UNI-01). The `cause:` line names those plugins and the order that unblocks the uninstall. When a name could forge the sentence, the line gives a count instead (`Uninstall 2 other plugins first, then shared-lib@official.`). Claude Code uninstalls such a plugin and reports its dependents; this extension refuses instead (D-MF-03). A dependency that nothing needs is uninstalled as usual, and a plugin that a layer declares is uninstalled even when other plugins need it, as the LOAD-03 state above shows. Severity `error`; no reload-hint.

<!-- catalog-state: uninstall-dependency-needed-in-layer -->

```text
A plugin operation has failed.

● official [user]
  ⊘ shared-lib v1.0.0 (failed) {dependents remain}
    cause: Uninstall helper@official first, then shared-lib@official.
```

### Kept installed -- only a plugin of the other layer needs this dependency (LAYER-08)

When only enabled plugins that the other layer declares need the dependency, the uninstall removes nothing. The row is `(skipped)` with the same `{dependents remain}` token, and the `cause:` line names the other layer's file and the plugins that need the dependency. Severity `warning`; no reload-hint.

<!-- catalog-state: uninstall-dependency-needed-in-other-layer -->

```text
A plugin operation needs attention.

● official [user]
  ⊘ shared-lib v1.0.0 (skipped) {dependents remain}
    cause: The local config (claude-plugins.local.json) declares helper@official, which needs shared-lib@official.
```

### Success with `--prune` (PRUNE-01..04 / D-05-01 / D-05-02 / D-05-11)

Triggered when `uninstall <plugin>@<marketplace> --prune` removes the named plugin and the scope holds dependency-installed records that nothing remaining declares. The sweep is WHOLE-SCOPE and runs to a fixpoint (D-05-01 / D-05-02): after the named plugin goes, every record whose provenance is `dependency` and which no remaining installed record -- a disabled one included (PRUNE-03 / D-05-04) -- declares is removed, then the test repeats, so a dependency orphaned by removing another dependency goes too, and so does an orphan an earlier plain uninstall or a reload left behind. A plugin the user installed by name is never pruned, whatever declares it (PRUNE-02): the candidate set is filtered on the record's provenance before any declaration is read. Every removal happens inside the ONE locked state transaction that removed the named plugin, with one save. Each pruned plugin renders an ordinary `uninstalled` row under its own marketplace header carrying the `dependency pruned` reason (D-05-11): same glyph, `info` severity and reload hint as the named plugin's row, and the brace says why a plugin the user did not name went. The named plugin's block comes first with its row first; each other marketplace that lost a member gets its own block in the order the sweep reached it, and rows within a block are in removal order (dependents before their dependencies). Cardinality stays `single` -- the user named ONE plugin and the pruned rows are that uninstall's consequence -- so no tally line appears. When `--prune` was passed and nothing qualified, the report is byte-identical to the plain `success` state above (D-05-12): no second token, no marker.

<!-- catalog-state: success-prune -->

```text
● official [user]
  ○ helper v1.0.0 (uninstalled)
  ○ shared-lib v2.0.0 (uninstalled) {dependency pruned}

● community [user]
  ○ tooling v3.0.0 (uninstalled) {dependency pruned}

/reload to pick up changes
```

### Success with `--prune --keep-data` (D-05-09)

`--keep-data` is a disposition for the whole command: every plugin the command removes keeps its persistent data directory, the named plugin and each pruned member alike. The named plugin's row carries `{data kept}` exactly as in `success-keep-data`; each pruned row carries `{dependency pruned, data kept}` in that order -- why the plugin went, then what was kept. Everything else is the `success-prune` state above.

<!-- catalog-state: success-prune-keep-data -->

```text
● official [user]
  ○ helper v1.0.0 (uninstalled) {data kept}
  ○ shared-lib v2.0.0 (uninstalled) {dependency pruned, data kept}

/reload to pick up changes
```

### Partial failure -- a pruned member could not be removed (D-05-13)

Triggered when one of the records the sweep selected fails to unstage. Each removal is its own committed step: the named plugin's removal and every other member's removal STAND, nothing is rolled back, and the state is saved exactly once with the failed member's record still present (NFR-3) -- shrunk to the artifacts still on disk when the cascade dropped some before failing, or intact when foreign content refused the unstage. That member is still an installed plugin that still declares its own dependencies, so the sweep keeps every dependency only it holds; those records render no row, exactly as the guard would refuse them if named directly (PRUNE-03). The failed member renders its own `failed` row with the cascade's reason and a `cause:` trailer, at `warning` severity: the command WAS carried out and this one plugin fell short, so the block computes `warning` and the summary line reads `A plugin operation needs attention.` (host label `Warning:`). The successful rows keep their `info` severity and the reload hint still trails the report, because artifacts did leave disk. The remedy for the failed member is to retry `uninstall <member>` once the cause is cleared.

<!-- catalog-state: prune-partial-failure -->

```text
A plugin operation needs attention.

● official [user]
  ○ helper v1.0.0 (uninstalled)
  ○ shared-lib v2.0.0 (uninstalled) {dependency pruned}

● community [user]
  ⊘ tooling v3.0.0 (failed) {source mismatch}
    cause: Agents unstage refused: foreign content

/reload to pick up changes
```

______________________________________________________________________

## `/claude:plugin prune`

The standalone command sweeps orphaned dependency installs in one scope. Actual removals use `(uninstalled) {dependency pruned}` with a version and the usual `/reload` hint. `--dry-run` uses `(will uninstall) {dependency pruned}` with the recorded version and no reload hint. Both choose candidates in dependent-before-dependency order; marketplace blocks follow that order even when the same marketplace appears again later. A preview does not reserve its candidates. Concurrent changes can alter the later actual result, and a failed member remains installed while independent removals can succeed.

### One orphan removed

<!-- catalog-state: actual-one-orphan -->

```text
● official [user]
  ○ shared-lib v2.0.0 (uninstalled) {dependency pruned}

/reload to pick up changes
```

### Removal committed but lock release failed

The state save and removal have committed. Prune completes post-commit cleanup and reports the lock-release failure in a separate scope-wide warning. Both notifications request `/reload`.

<!-- catalog-state: committed-warning -->

```text
Prune committed; finalization needs attention.

Prune committed in user scope.
  cause: lock release failed after save

/reload to pick up changes
```

### The second orphan's cleanup fails

The state save removed both records. Cleanup removed `a`'s data, but left `b`'s data. The warning belongs to `b`; `a` remains a clean committed removal. Retrying prune cannot select `b` because its install record is gone.

<!-- catalog-state: second-member-cleanup-warning -->

```text
A plugin operation needs attention.

● official [user]
  ○ a v1.0.0 (uninstalled) {dependency pruned}

● official [user]
  ○ b v1.0.0 (uninstalled) {dependency pruned}
    cause: second cleanup failed

/reload to pick up changes
```

### Interleaved marketplace fixpoint chain removed

<!-- catalog-state: actual-interleaved-chain -->

```text
● official [user]
  ○ helper v1.0.0 (uninstalled) {dependency pruned}

● community [user]
  ○ tooling v3.0.0 (uninstalled) {dependency pruned}

● official [user]
  ○ shared-lib v2.0.0 (uninstalled) {dependency pruned}

/reload to pick up changes
```

### One orphan previewed

<!-- catalog-state: pending-one-orphan -->

```text
● official [user]
  ○ shared-lib v2.0.0 (will uninstall) {dependency pruned}
```

### Interleaved marketplace fixpoint chain previewed

<!-- catalog-state: pending-interleaved-chain -->

```text
● official [user]
  ○ helper v1.0.0 (will uninstall) {dependency pruned}

● community [user]
  ○ tooling v3.0.0 (will uninstall) {dependency pruned}

● official [user]
  ○ shared-lib v2.0.0 (will uninstall) {dependency pruned}
```

### No orphaned dependency installs

Both `prune` and `prune --dry-run` use this normal informational result when the selected scope has no orphaned dependency installs. Nothing failed or changed, so there is no reload hint.

<!-- catalog-state: empty-user-scope -->

```text
Nothing to prune in user scope: no orphaned dependency installs were found.
```

### One member fails while an independent orphan is removed

<!-- catalog-state: member-failure-independent-success -->

```text
A plugin operation needs attention.

● official [user]
  ⊘ helper v1.0.0 (failed) {source mismatch}
    cause: Agents unstage refused: foreign content

● community [user]
  ○ tooling v3.0.0 (uninstalled) {dependency pruned}

/reload to pick up changes
```

The failed member stays installed. The successful removal stands, and its reload hint remains necessary.

### Unreadable declarer refuses the sweep

<!-- catalog-state: unreadable-declarer -->

```text
A plugin operation has failed.

● official [user]
  ⊘ other (failed) {unreadable}
    cause: cannot read the dependencies of other@official: not declared by its marketplace, and its installed copy cannot be read
```

The failure names the declarer and, for a reason this extension writes, why. The command removes nothing and emits no reload hint.

### Malformed state refuses the sweep or preview

Both `prune` and `prune --dry-run` report this command-scoped failure. The state path is redacted, and there is no reload hint.

<!-- catalog-state: malformed-state -->

```text
A plugin operation has failed.

● (prune) [user]
  ⊘ (prune) (failed) {unreadable}
    cause: state.json at state.json is not valid JSON: Expected property name or '}' in JSON at position 1 (line 1 column 2) -> Expected property name or '}' in JSON at position 1 (line 1 column 2)
```

### State lock held

The command reports the lock failure and leaves the scope unchanged. The cause names the lock path, as every other command does, and there is no reload hint.

<!-- catalog-state: lock-held -->

```text
A plugin operation has failed.

● (prune) [user]
  ⊘ (prune) (failed) {lock held}
    cause: Another pi-claude-marketplace operation is in progress for user scope (~/.pi/agent/pi-claude-marketplace/.state-lock). Retry after it completes. -> Lock file is already being held
```

### Prune rollback needs manual recovery

If rollback finds a changed path, prune keeps the current file and the original in a recovery backup. A missing directory artifact also stays absent and requires manual restoration from that backup. The backup's `manifest.json` maps each numbered entry to a permitted root and a relative target. Inspect that manifest before retrying. This also applies to shared metadata: the scope state lock does not cover independent writers of `mcp-adapter.json` or the agents index, so prune does not replace a changed whole document during rollback. A backup can require a manual merge even when the change came from prune. The command reports each restore failure with a redacted cause and gives the backup directory name. It does not suggest `/reload` because the removal did not commit.

<!-- catalog-state: rollback-partial -->

```text
A plugin operation has failed.

● (prune) [project]
  ⊘ (prune) (failed) {rollback partial}
    cause: Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying. -> state save failed
    [skills] (rollback failed)
      cause: Prune rollback found an occupied artifact at mp-orphan-skill.
```

### Shared metadata changed during rollback

The current `mcp-adapter.json` remains available, and the original bytes remain in the numbered recovery backup. An independent writer can edit this file between any two prune operations, including while rollback checks it. pi-mcp-adapter itself writes this file, for example on `/mcp-adapter disable`.

<!-- catalog-state: rollback-mcp-changed -->

```text
A plugin operation has failed.

● (prune) [project]
  ⊘ (prune) (failed) {rollback partial}
    cause: Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying. -> state save failed
    [mcp adapter] (rollback failed)
      cause: Prune rollback found an occupied metadata path at mcp-adapter.json.
```

### Rollback and lock release both fail

The rollback child remains visible when lock release adds an outer error. The cause line also reports the lock-release failure.

<!-- catalog-state: rollback-partial-release-failed -->

```text
A plugin operation has failed.

● (prune) [project]
  ⊘ (prune) (failed) {rollback partial}
    cause: Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying. (lock release also failed: lock release failed) -> Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying. -> state save failed
    [mcp adapter] (rollback failed)
      cause: Prune rollback found an occupied metadata path at mcp-adapter.json.
```

______________________________________________________________________

## `/claude:plugin reinstall`

Multi-plugin cascade. One marketplace header per affected marketplace; plugin rows indent two spaces underneath.

A reinstall row shows the version and commit it moved, with the same arrow the `update` rows use (UPR-02 / UPR-03). A repair at the recorded revision shows the single version.

A reinstall changes the installation and its record, and after a success it deletes the plugin's data directory. `--keep-data` keeps that directory and adds the `data kept` reason to each reinstalled row (D-RG17-17). It writes no declaration to either layer, so a reinstalled dependency stays undeclared (LAYER-04 / D-MF-03). A named `reinstall <plugin>@<marketplace>` acts on the base layer, or on the local layer with `--local`. It refuses a plugin that only the other layer declares, and a layer config it cannot read, with the rows of the `uninstall-plugin-in-local-layer-only` state under `/claude:plugin uninstall`. The forms that name no plugin cover the plugins of both layers. With `--local`, they cover the plugins the local layer declares and the dependencies those plugins need, but not a dependency that only base-layer plugins need. When they cannot read the dependencies of one of those plugins, they change nothing and fail with one `{unreadable}` row whose cause names that plugin.

### Single marketplace, all reinstalled

<!-- catalog-state: single-mp-all-reinstalled -->

```text
● official [user]
  ● alpha v1.0.0 (reinstalled)
  ● beta v0.5.0 (reinstalled)

Plugin reinstall: 2 successes

/reload to pick up changes
```

Bare marketplace header (no status, no details). The `reinstalled` rows stamp `needsReload: true`, so the reload-hint fires (RLD-02). OUT-03/D-04: the bulk reinstall is a plural operation, so the trailing tally (`Plugin reinstall: 2 successes`) sits between the body and the reload-hint; the two `reinstalled` plugin rows are the two successes (the bare marketplace header is bookkeeping, not counted).

### Success with `--keep-data` (D-RG17-17)

<!-- catalog-state: reinstall-keep-data -->

```text
● official [user]
  ● alpha v1.0.0 (reinstalled) {data kept}

/reload to pick up changes
```

The plain success row with the `data kept` reason, as on `uninstall`. A row without the reason means that the reinstall deleted the plugin's data directory. The reason stands after the component reasons and before `stale workflow command`, and it does not change the severity. A skipped or failed row never carries it.

### Success with soft-dep markers

<!-- catalog-state: success-with-soft-dep -->

```text
A plugin operation needs attention.

● official [user]
  ● alpha v1.0.0 (reinstalled) {requires pi-subagents, requires pi-mcp-adapter}

Plugin reinstall: 1 warning

/reload to pick up changes
```

The `reinstalled` variant carries `dependencies` (D-15-02); both markers fire because both companions are unloaded. SEV-01 / COMPSEV-01: a declared companion that is unloaded leaves an otherwise-clean reinstall short of working, so the success row stamps `warning` and the cascade carries the `needs attention` summary line, as on install, update and enable. Both reinstall row composers (the standalone verb and the bulk cascade mapper) read the command's one soft-dep snapshot (D-05), the same one the markers read, so the severity and the markers agree. The per-row bytes are unchanged from the info form -- only the severity moves, and with it the summary line and the tally. OUT-03/D-04: the tally counts by stamped severity, so the raised row lands in `1 warning` rather than `1 success`. With every declared companion loaded, the row carries no marker and stays `info`.

### Reinstall with a degraded component (WARN-01 / D-86-03 / WR-09)

<!-- catalog-state: reinstall-degraded-component -->

```text
A plugin operation needs attention.

● official [user]
  ● alpha v1.0.0 (reinstalled) {malformed skill}

Plugin reinstall: 1 warning

/reload to pick up changes
```

A reinstall drives the same bridges as an install, so a skill or command whose source frontmatter cannot be parsed degrades identically (skill -> synthesized `disable-model-invocation` block; command -> neutralized frontmatter). The row keeps `(reinstalled)` -- a degraded component is reinstalled-but-short, not dropped -- and carries one `{malformed skill}` / `{malformed command}` token per kind, composed through the same `malformedReasonsForKinds` seam the install, enable and backfill rows use. Severity `warning` with the summary line, the same raise those surfaces take for the same class of degrade: this one the reinstall's own ledger just produced. OUT-03/D-04: the tally counts by STAMPED severity, so the raised row lands in `1 warning` rather than `1 success` -- the operation completed, short of ideal, and the tally says so without a second vocabulary. Both reinstall row composers (the standalone verb and the bulk cascade mapper) read the one signal, so the two surfaces cannot disagree. A clean reinstall renders the brace-less rows above unchanged.

### Reinstall that retired a workflow command (WLIF-06)

<!-- catalog-state: reinstall-stale-workflow-command -->

```text
A plugin operation needs attention.

● official [user]
  ● alpha v1.0.0 (reinstalled) {stale workflow command}

Plugin reinstall: 1 warning

/reload to pick up changes
```

The reinstall's source no longer declares a workflow the record named, or declares it under a different generated name. Either way the old envelope is gone and the command it registered is still live, because the host cannot unregister one. The gate is the record's pre-reinstall inventory minus the names the shared swap staged, so a RENAME retires a command exactly as a deletion does, and a name present in both sets retires nothing -- that is the ordinary re-place.

One token per plugin however many names were retired, at the tail of the brace. Severity `warning`: the reinstall was carried out, but the desired state is not reached until the reload the trailer names. A reinstall that re-placed everything renders the brace-less row above.

### Reinstall that leaves a component out (D-18-06)

<!-- catalog-state: reinstall-partial-component -->

```text
A plugin operation needs attention.

● official [user]
  ● alpha v1.1.0 (reinstalled) {unsupported hooks}

Plugin reinstall: 1 warning

/reload to pick up changes
```

The source the marketplace offers now resolves `partially-available`, so the reinstall installs the supported components and leaves the rest out. The row keeps `(reinstalled)` and names each left-out kind with the same token the `(partially-installed)` rows use, after any `{malformed ...}` token. Severity `warning` when the record left nothing out before the reinstall: working components were just removed, and the user did not ask for that. A record that was already partially installed renders the same token at `info`. When a dependent's range held the plugin to the marketplace's current copy, `{dependency current copy}` comes first in the brace, as on the `(updated)` row, and changes no severity. A reinstall that a dependent's range admitted carries the same cause line as the `(updated)` row of the `update-current-copy` state, read through the same carrier.

### Reinstall that installed a newer version (REI-04 / UPR-03)

<!-- catalog-state: reinstall-newer-version -->

```text
● official [user]
  ● alpha v1.0.0 → v1.1.0 (reinstalled)

/reload to pick up changes
```

REI-04: a reinstall installs the version the marketplace offers now, which can differ from the recorded one. The row names the version it replaced on the left of the arrow, as the `(updated)` row does. A single-target reinstall, so no tally. Severity: info. Reload-hint fires because `alpha` was reinstalled.

### Reinstall onto a new commit at the same version (UPR-02)

<!-- catalog-state: reinstall-same-version-new-commit -->

```text
● official [user]
  ● git-plugin v1.0.0 (a1b2c3d) → v1.0.0 (2222333) (reinstalled)

/reload to pick up changes
```

UPR-02: `fetch` moved an unpinned git source to a new commit while its declared version stayed `1.0.0`, and the reinstall installed that commit. As on the `update-same-version-new-commit` row, the row names the record's commit and the candidate's, each shortened to its first 7 hex characters. The JSON row carries the full commits as `fromCommit` and `toCommit`. Severity: info.

### Reinstall with new component names

<!-- catalog-state: reinstall-component-names -->

```text
● official [user]
  ● acme-tools v1.0.0 (reinstalled)
    component names: acme-tools: → tools:

/reload to pick up changes
```

The reinstall replaced the files at the same version under the new prefix.

### Reinstall over an already-disabled record inside a cascade (ENBL-05 / ENBL-18 / DFEN-07)

<!-- catalog-state: reinstall-disabled-record-cascade -->

```text
● official [user]
  ● alpha v1.0.0 (reinstalled)
  ⊘ beta (skipped) {already disabled}

Plugin reinstall: 2 successes

/reload to pick up changes
```

A cascade reaching a plugin whose record carries the explicit `enabled: false` marker (ENBL-05) short-circuits before the resolve instead of re-staging, so a verb invoked to repair a plugin cannot silently turn it back on. Nothing is re-materialized and nothing is written: the record is left exactly as the disable wrote it, its `resources.*` component inventory included (ENBL-18), and that retained inventory is bookkeeping rather than evidence that anything sits on disk. Severity is `info` -- the outcome is benign and idempotent, and with every row informational the cascade emits no summary line at all. The reload-hint still fires, because the sibling `(reinstalled)` row IS state-changing. OUT-03/D-04: the plural tally counts the informational skip as a success alongside the reinstalled row, so a cascade that re-materialized one plugin reports `2 successes`; that is the tally's severity rule (idempotent -> info per D-01), not a miscount. The standalone verb renders the same skipped row over the same short-circuit (DFEN-07), but at single cardinality the tally composer returns nothing and the row stands alone -- byte-identical to the update surface's disabled-record refresh block, which is why it carries no separate state of its own.

### Single marketplace, mixed outcomes (reinstalled + skipped + failed)

<!-- catalog-state: single-mp-mixed-outcomes -->

```text
A plugin operation has failed.

● official [user]
  ● alpha v1.0.0 (reinstalled)
  ⊘ beta (skipped) {up-to-date}
  ⊘ delta v1.0.0 (failed) {source missing}

Plugin reinstall: 1 failure, 2 successes

/reload to pick up changes
```

Mixed-outcome cascade. The `failed` row's source directory is missing, so it fails before any candidate and shows the installed version (UPR-03, SRC-01). OUT-03/D-04: the plural tally counts the `failed` row as the one failure and the `reinstalled` + `(skipped) {up-to-date}` (idempotent -> info per D-01) rows as the two successes; zero-count categories (warnings) are omitted. Reload-hint fires because the `reinstalled` row stamps `needsReload: true`. Severity: `error` (the highest stamp wins, and the `failed` row stamps `error`, SEV-02). `(skipped)` uses the `⊘` glyph per the renderer's `PLUGIN_ROW_LAYOUT` table (the renderer emits `⊘` for skipped/failed/unavailable/manual-recovery uniformly).

### Single marketplace, all failed (no reload-hint)

<!-- catalog-state: single-mp-all-failed -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ alpha v1.0.0 (failed) {source missing}
  ⊘ beta (failed) {invalid manifest}

Plugin reinstall: 2 failures
```

Failed-only cascade. `alpha`'s source directory is missing, so it shows the installed version it left in place (UPR-03, SRC-01); `beta`'s `{invalid manifest}` row shows no version. OUT-03/D-04: both `failed` rows are the two failures in the plural tally; the success/warning categories are zero and omitted. No reload-hint (no row carries `needsReload: true`, RLD-02). Severity: `error`.

### Plugin became unavailable after install (manifest now declares unsupported features)

<!-- catalog-state: plugin-became-unavailable -->

```text
● official [user]
  ● alpha v1.0.0 (reinstalled)
  ⊘ delta (unavailable) {unsupported hooks}

Plugin reinstall: 2 successes

/reload to pick up changes
```

Mixed-outcome cascade. `delta`'s `unavailable` variant has no scope field; row carries no bracket. OUT-03/D-04: both rows carry info severity (the `unavailable` row stamps no severity, defaulting to info per SEV-01), so the plural tally counts two successes. Reload-hint fires because `alpha` was reinstalled. Severity: info -- no row stamps more than `info`.

### Across multiple marketplaces (bare `reinstall` form)

<!-- catalog-state: bare-multi-mp -->

```text
A plugin operation has failed.

● local-mp [project]
  ● helper v0.5.0 (reinstalled)
  ● tool v1.0.0 (reinstalled)

● official [user]
  ● alpha v1.0.0 (reinstalled)
  ⊘ beta (skipped) {up-to-date}
  ⊘ delta v1.0.0 (failed) {source missing}

Plugin reinstall: 1 failure, 4 successes

/reload to pick up changes
```

Two marketplace blocks joined by one blank line (D-16-07). Severity: `error` (the failed `delta` row in the second block stamps `error`, the highest severity in the cascade). OUT-03/D-04: the plural tally counts uniformly across both marketplace blocks -- one `failed` row and four info rows (three `reinstalled` + one idempotent `(skipped) {up-to-date}`) yield `1 failure, 4 successes`.

### Same marketplace name in both scopes (orphan-fold absent; per-scope blocks)

<!-- catalog-state: same-mp-both-scopes -->

```text
● official [project]
  ● alpha v1.0.0 (reinstalled)

● official [user]
  ● beta v1.0.0 (reinstalled)

Plugin reinstall: 2 successes

/reload to pick up changes
```

The marketplaces never collapse -- each per-scope header is a distinct marketplace block. OUT-03/D-04: the plural tally counts the two `reinstalled` rows across the per-scope blocks as two successes.

### Reinstall held by a dependent's version range (D-18-07)

<!-- catalog-state: reinstall-held-by-dependents -->

```text
A plugin operation needs attention.

● mp [user]
  ⊘ shared-lib (skipped) {dependents constrain}
    cause: version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "alpha@mp"
```

A reinstall installs the version the marketplace offers now, so it runs the same dependency constraint gate as `update`. When an installed dependent's range does not admit the offered version and no tag the range admits can be installed instead, the reinstall is skipped and changes nothing. The cause line names the dependents that reject the offered version and the ranges they declared, separated by commas as Claude Code prints them (INR-05), composed by the same `describeConstraint` composer the `update-held-out-of-range` state uses. Severity `warning`: the reinstall was not carried out, and the user can act by updating or removing the dependent. No reload-hint (nothing changed on disk). When the range admits a tag, the reinstall installs that tag and renders an ordinary `(reinstalled)` row at the version Claude Code records there: the declared version with the tag commit's first 12 hex chars appended (GV-01).

### Reinstall of a plugin the marketplace no longer offers in an installable form

<!-- catalog-state: reinstall-runner-skips -->

```text
Some plugin operations need attention.

● official [user]
  ⊘ alpha (skipped) {no longer installable}
  ⊘ beta (skipped) {not in manifest}

Plugin reinstall: 2 warnings
```

The reinstall resolves the entry the marketplace offers now, through the same candidate resolution `update` uses. `{no longer installable}` means only that the resolver refuses the entry: a field of a wrong type (D-CPL5-08), an unsupported source, a git path the clone does not hold, a partial candidate without `--partial`, an entry with no supported component (D-NSC-01), or a refused `plugin.json` (D-CPL5-02 / D-CPL5-08). A `plugin.json` with a syntax error gives `{unparseable}`. A missing source directory, or a fetch the git host refuses on a cache miss, fails the reinstall instead, with the rows of the `update-source-missing` and `update-host-failure` states under `/claude:plugin update`. `{not in manifest}` means the cached marketplace manifest no longer declares the plugin. For a rename or removal, see `update-renamed-plugin` for the cause. Either way nothing is staged and the record is unchanged. Severity `warning` per row; no reload-hint.

### Reinstall whose dependency walk cannot read a record (D-18-17)

<!-- catalog-state: reinstall-dependency-walk-unreadable -->

```text
A plugin operation has failed.

● mp [project]
  ⊘ good v1.0.0 (failed) {unreadable}
    cause: cannot read the dependencies of bad@mp: not declared by its marketplace, and its installed copy cannot be read
```

The constraint gate reads the dependency declarations of every plugin the scope records. When it cannot read one, it fails closed: the reinstall changes nothing and fails with `{unreadable}`, never `{dependents constrain}`, because nothing was shown to hold the version. The cause line names the record the walk could not read. The walk fails before any candidate, so the row shows the installed version it left in place (UPR-03). This is the named-target form of the bulk `{unreadable}` row the section introduction describes, and `update` renders the same row for the same walk.

### Reinstall that failed partway through its commit (D-18-10)

<!-- catalog-state: reinstall-rollback-partial -->

```text
A plugin operation has failed.

● mp [project]
  ⊘ hello v1.0.0 (failed) {rollback partial}
    cause: Plugin "hello" failed during physical replace. Run /claude:plugin reinstall hello@mp --keep-data to repair it. -> EACCES: permission denied, rename
    [agents] (rollback failed)
      cause: EACCES: permission denied, rename
```

A reinstall replaces the plugin through the same three-phase swap `update` runs. A failure while it commits the bridges, or while it writes the final record, leaves the plugin partly replaced: the swap reports one child per bridge that failed, and the record keeps the in-progress marker its intent mark wrote. The cause line is the swap's own message, which `update` shares, and its recovery hint is to run `reinstall` again with `--keep-data`, which repairs it and keeps the plugin's data. A failure after the candidate names the version it attempted: here the single `v1.0.0`, because the reinstall was repairing the recorded revision, and the arrow when the revision moved (UPR-03). Severity `error`; no reload-hint. A failure before the intent mark, such as an agent target that holds a file no index row names or a new workflow whose name is taken (D-SI-02), changes nothing and renders an ordinary `(failed)` row instead.

### Failure -- plugin not installed, standalone form (CR-02 / UPR-04)

Triggered when `reinstall <plugin>@<marketplace>` names a marketplace that IS added in the requested scope but whose plugin record is absent from state (never installed, or concurrently uninstalled). The reinstall was not carried out, so the row is `(failed) {not installed}` at `error`, the same row `uninstall` and `update` render for a plugin that is not installed (UPR-04). Single cardinality, so no trailing tally. Two-block form: the `A plugin operation has failed.` summary on the host `Error:` label line, then the marketplace header + failed row block (GRAM-01 / GRAM-02). No reload-hint (nothing changed on disk).

<!-- catalog-state: standalone-not-installed-error -->

```text
A plugin operation has failed.

● mp [project]
  ⊘ hello (failed) {not installed}
```

### Failure -- not installed, marketplace one scope over (SCOPE-01)

Triggered when `reinstall <plugin>@<marketplace> --scope <scope>` names a scope whose state.json holds no such marketplace container, while the OTHER scope does. The plugin is the row's subject, and the brace names where the container really is beside `not installed`, so the row is distinguishable from the `standalone-not-installed-error` state above: there the container is here and the fix is to install the plugin, here the fix is to target the other scope or add the marketplace at the one named. `marketplace in user scope` is a CONTENT reason and JOINS `not installed` rather than replacing it. The scope word names where the container IS, always the OPPOSITE of the row's `[scope]` bracket. The row is `(failed)`, as `uninstall`'s cross-scope row is: the reinstall was not carried out (UPR-04). Severity `error`; no reload-hint.

<!-- catalog-state: reinstall-not-installed-cross-scope -->

```text
A plugin operation has failed.

● mp [project]
  ⊘ hello (failed) {not installed, marketplace in user scope}
```

### Failure -- marketplace not added, explicit scope (ATTR-03 / SCOPE-01)

Triggered when `reinstall @<marketplace>` names a marketplace that is NOT added in the requested `--scope`, or when `reinstall <plugin>@<marketplace>` names one absent from BOTH scopes. SCOPE-01: the PLUGIN form with the marketplace present only in the OTHER scope renders the `reinstall-not-installed-cross-scope` row instead -- nothing is installed at the requested scope, so the plugin is the subject. ATTR-03 makes the attribution form-INDEPENDENT: the explicit-scope-plugin, explicit-scope-marketplace, and bare forms ALL emit the standalone `MarketplaceNotAddedMessage` variant (`{marketplace not added}` on the marketplace subject) BEFORE any cascade row exists -- replacing the former per-form divergence (a not-installed plugin row for the explicit-scope plugin form via a synthesized phantom target; `(failed) {not found}` for the explicit-scope-marketplace and bare forms via a raw throw -> synthetic `(reinstall)` row). The `[scope]` bracket carries the REQUESTED scope: the operator infers the other scope (SCOPE-01; resolved Open Question #1 -- the requested-scope bracket, no other-scope phrase). The legitimate "marketplace present, plugin not installed" case keeps its `(failed) {not installed}` row (`standalone-not-installed-error`) -- only the marketplace-absent precondition is re-attributed. Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the bare column-0 detail row as its own block (GRAM-01 / GRAM-02). No cause-chain trailer. Severity `error`; no reload-hint.

<!-- catalog-state: missing-marketplace-not-added -->

```text
A marketplace operation has failed.

⊘ ghost-mp [project] (failed) {marketplace not added}
```

### Failure -- marketplace not added, bare form absent from both scopes (ATTR-03)

Triggered when the bare `reinstall @<marketplace>` form (no `--scope`) names a marketplace that is absent in BOTH scopes. The same standalone `{marketplace not added}` variant fires, but with NO `[scope]` bracket (the absent-from-both form: there is no requested scope to report). Byte-identical to `info`'s `missing-marketplace-not-added-absent-from-both` state. Severity `error`; no reload-hint.

<!-- catalog-state: missing-marketplace-not-added-absent-from-both -->

```text
A marketplace operation has failed.

⊘ ghost-mp (failed) {marketplace not added}
```

______________________________________________________________________

## `/claude:plugin update`

Multi-plugin cascade. Same shape as `reinstall` with version-arrow rows (`v<from> → v<to>`) per D-15-04 and `composeVersionArrow`. When the version did not move but the commit did, the arrow carries each side's short commit (UPR-02). A `partially-installed` row, and a `failed` row that failed after its candidate was derived, show the arrow from the installed version too (UPR-03).

An update leaves the updated plugin's declaration alone, so an undeclared dependency stays undeclared (LAYER-04 / D-MF-03). If the update installs or re-enables a required dependency, it replaces that dependency's existing `false` entries with `true` (D-CPL5-07). A named `update <plugin>@<marketplace>` acts on the base layer, or on the local layer with `--local`. It refuses a plugin that only the other layer declares, and a layer config it cannot read, with the rows of the `uninstall-plugin-in-local-layer-only` state under `/claude:plugin uninstall`, before it looks for a new version. The forms that name no plugin cover the plugins of both layers. With `--local`, they cover the plugins the local layer declares and the dependencies those plugins need, but not a dependency that only base-layer plugins need. When they cannot read the dependencies of one of those plugins, they change nothing and fail with one `{unreadable}` row whose cause names that plugin.

### Single marketplace, mixed

<!-- catalog-state: single-mp-mixed -->

```text
A plugin operation has failed.

● official [user]
  ● alpha v0.5.0 → v1.0.0 (updated)
  ⊘ delta v1.0.0 (failed) {network unreachable}
    cause: git ls-remote failed: network, exit code 128 -> git printed: fatal: unable to access 'https://git.example.com/acme/delta.git/': Failed to connect to git.example.com port 443 after 0 ms: Couldn't connect to server

Plugin update: 1 failure, 1 updated

/reload to pick up changes
```

UGRM-01: a bulk `update` suppresses the per-plugin `(skipped) {up-to-date}` row for every unchanged plugin, so the `beta` up-to-date row is absent here. UGRM-02/D-04: the headline counts realized transitions only -- the one `failed` row composes ahead of the one `updated` row as `1 failure, 1 updated` (the failure category is the unchanged `countRowsBySeverity` math; the updates-only `tally` override owns the success category, rendered with the verb `updated`, which has no plural-s). The `updated` variant emits `v<from> → v<to>` (both sides carry the `v` prefix per `composeVersionArrow`). When a side is a PI-7 hash-version it is shortened to git-style `v#<7hex>`, e.g. `v#2ea95f8 → v#1c3d9a0` (SNM-35, D-23-05). A `failed` row shows the arrow from the installed to the attempted version when it failed after its candidate was derived, the installed version alone when it failed before, and no version when there is no install record (UPR-03). `delta` here failed to reach its source, before any candidate, so its row shows the installed version. Its cause line holds system git's typed line and `git printed:` with git's own output, as on install's row for the same failure (SRC-01, D-SG-31). A refused connection has no remedy, so no remedy entry shows (D-SG-34). Severity: `error`. Reload-hint fires because `alpha` was updated.

### Failed with rollback-partial cause chain

<!-- catalog-state: failed-with-rollback-partial -->

```text
A plugin operation has failed.

● official [user]
  ⊘ delta v0.9.0 → v1.0.0 (failed) {rollback partial}
    cause: orchestrator failed mid-staging
    [phase3a] (rollback failed)
      cause: failed to remove staged agent: EACCES
    [phase3b] (rollback failed)
      cause: orphan path: /.../delta.bak

Plugin update: 1 failure
```

OUT-03/D-04: the single `failed` row is the one failure in the plural tally (success/warning zero, omitted). It failed after its candidate was derived, so it shows the arrow from the installed `0.9.0` to the attempted `1.0.0` (UPR-03); the tally sits after the cause-chain block (there is no reload-hint on a failed-only cascade). `failed` variant carrying both `cause?` and `rollbackPartial`. Per-plugin cause-chain at 4-space indent first; rollback-partial child rows + 6-space-indent per-phase cause chains next (D-16-08). Severity: `error`. No reload-hint. UGRM-01/UGRM-02: this state is deliberately unaffected -- there are no `unchanged` rows to suppress and zero `updated` rows, so the updates-only `tally` override contributes nothing (its 0-count success category is dropped) and the failure math is unchanged at `1 failure`.

### All up-to-date (no-op cascade)

<!-- catalog-state: all-up-to-date-noop -->

```text
Plugin update: nothing to update
```

UGRM-01/UGRM-02: a bulk `update` whose targets are ALL up-to-date suppresses every per-plugin `(skipped) {up-to-date}` row (and drops the now-empty marketplace header), so the cascade body is empty. Rather than emit zero output (a perceived hang) or the `(no marketplaces)` sentinel, the orchestrator emits a single never-silent headline `Plugin update: nothing to update`. This is a hard-coded constant (mirroring the `reconcile-pending-empty` no-op byte-lock precedent), at `info` severity, with no reload-hint (nothing changed on disk).

### Across multiple marketplaces (bare `update` form)

<!-- catalog-state: bare-multi-mp -->

```text
A plugin operation has failed.

● local-mp [project]
  ● helper v0.5.0 → v1.0.0 (updated)

● official [user]
  ● alpha v0.5.0 → v1.0.0 (updated)
  ⊘ delta v1.0.0 (failed) {network unreachable}
    cause: git ls-remote failed: network, exit code 128 -> git printed: fatal: unable to access 'https://git.example.com/acme/delta.git/': Failed to connect to git.example.com port 443 after 0 ms: Couldn't connect to server

Plugin update: 1 failure, 2 updated

/reload to pick up changes
```

Two marketplace blocks. Severity: `error`. UGRM-01: the `beta` `(skipped) {up-to-date}` row is suppressed. UGRM-02/D-04: the headline counts realized transitions only -- the one `failed` row composes ahead of the two `updated` rows (`helper` + `alpha`) as `1 failure, 2 updated`. Reload-hint fires (two `updated` plugin rows). The `failed` `delta` row shows the installed version and its cause line: it failed to reach its source, before any candidate existed (UPR-03, SRC-01).

### Same marketplace name in both scopes

<!-- catalog-state: same-mp-both-scopes -->

```text
● official [project]
  ● alpha v0.9.0 → v1.0.0 (updated)

● official [user]
  ● beta v0.5.0 → v1.0.0 (updated)

Plugin update: 2 updated

/reload to pick up changes
```

Per-scope blocks; identical lock to `reinstall` -- marketplaces never collapse across scopes. UGRM-02/D-04: the two `updated` rows across the per-scope blocks are the two realized transitions, so the updates-only headline reads `2 updated` (no suppression needed -- there are no up-to-date rows here).

### Hash-version update arrow (PI-7 short-SHA display, both sides)

<!-- catalog-state: hash-version-arrow -->

```text
● official [user]
  ● hashed-plugin v#2ea95f8 → v#1c3d9a0 (updated)

Plugin update: 1 updated

/reload to pick up changes
```

UGRM-02/D-04: the single `updated` row is the one realized transition, so the updates-only headline reads `1 updated`. Both `from` and `to` are PI-7 hash-versions (`hash-2ea95f85703d` -> `hash-1c3d9a0bbef1`); each is shortened to its git-style 7-hex form with a `v#` prefix (`v#2ea95f8`, `v#1c3d9a0`) per `composeVersionArrow` (SNM-35, D-23-05). Persistence keeps the full `hash-<12hex>` on both sides. Severity: info. Reload-hint fires because `hashed-plugin` was updated.

### Sha-version update arrow (git-source short-SHA display, both sides)

<!-- catalog-state: sha-version-arrow -->

```text
● official [user]
  ● git-plugin v#a1b2c3d → v#2222333 (updated)

Plugin update: 1 updated

/reload to pick up changes
```

D-78-06 / PURL-06: a git-source update swaps the recorded commit, so both `from` and `to` are git-source commit versions (GV-01; the fixture uses `a1b2c3d4e5f6` -> `222233334445`). Each renders through the SAME `composeVersionArrow` -> `renderVersion` -> `formatShaVersionForDisplay` path the hash-version arrow uses, so it shortens to its git-style 7-hex form with a `v#` prefix (`v#a1b2c3d`, `v#2222333`) -- no new render grammar. Persistence keeps the full recorded version on both sides. Severity: info. Reload-hint fires because `git-plugin` was updated.

### Update that installs an optional dependency

<!-- catalog-state: update-optional-dependency-installed -->

```text
● official [user]
  ● app v1.0.0 → v2.0.0 (updated)
  ● helper@official v1.0.0 (installed)

Plugin update: 2 successes

/reload to pick up changes
```

Pi installed the optional plugin after the update. Both rows have severity `info`. Reload to use both plugins.

### Update that respects an earlier removal

<!-- catalog-state: update-optional-dependency-left-out -->

```text
● official [user]
  ● app v1.0.0 → v2.0.0 (updated)
    cause: left out: helper@official, uninstalled or turned off earlier; install it by name to get it back

/reload to pick up changes
```

Pi left out the plugin you removed or turned off. The update has severity `info`. Reload to use the new version.

### Same-version update to a new commit (UPR-02)

<!-- catalog-state: update-same-version-new-commit -->

```text
A plugin operation needs attention.

● official [user]
  ● git-plugin v1.0.0 (a1b2c3d) → v1.0.0 (2222333) (updated)
    component names: git-plugin: → tools:
    cause: Update references to the old names. Check agent memory folders and disabled MCP servers before reloading.

Plugin update: 1 warning, 1 updated

/reload to pick up changes
```

A declared version holds a git plugin at its installed commit (D-CPL5-12). Here `update` takes a different commit at version `1.0.0` because the component names changed too. Only that change lets `update` show two commits at one version (UPR-02). The row names the record's commit on the left and the candidate's on the right, each shortened to its first 7 hex characters. It names them only when the versions are equal and both sides carry a different commit. A path source, a commit on one side only, or a moved version renders the plain arrow. The JSON row carries the full commits as `fromCommit` and `toCommit`. Severity: info. Reload-hint fires because `git-plugin` was updated.

### Update with new component names

<!-- catalog-state: update-component-names -->

```text
Some plugin operations need attention.

● official [user]
  ● acme-tools v1.0.0 (updated)
    component names: acme-tools: → tools:
    cause: Update references to the old names. Check agent memory folders and disabled MCP servers before reloading.
  ● demo v1.0.0 → v2.0.0 (updated)
    component names: demo: → kit:
    cause: Update references to the old names. Check agent memory folders and disabled MCP servers before reloading.

Plugin update: 2 warnings, 2 updated

/reload to pick up changes
```

Only the prefix changed for `acme-tools`. The version changed too for `demo`.

### Update with a degraded component (WARN-01 / D-86-03 / WR-12)

<!-- catalog-state: update-degraded-component -->

```text
A plugin operation needs attention.

● official [user]
  ● alpha v1.0.0 → v1.0.1 (updated) {malformed skill}

/reload to pick up changes
```

An update drives the same bridges as an install, so a skill or command whose source frontmatter cannot be parsed degrades identically (skill -> synthesized `disable-model-invocation` block; command -> neutralized frontmatter). The row keeps `(updated)` -- the transition happened, and the component is updated-but-short -- and carries one `{malformed skill}` / `{malformed command}` token per kind, composed through the same `malformedReasonsForKinds` seam the install, enable, reinstall and backfill rows use. A plugin that degrades both kinds renders one brace in that seam's canonical order: `{malformed skill, malformed command}`.

This is the MALFORMED-component axis, not the dropped-kind axis. A kind the resolver cannot support at all is DROPPED, and a `--partial` update reports that with the `(partially-installed)` row and its dropped-component brace. A malformed component is written, not dropped, so it stays on the `(updated)` row. The two axes are independent: an update can drop one kind and degrade another, and each names itself on the row its own axis owns -- see the combined state below.

Severity `warning` with the summary line, the same raise the install, enable and reinstall surfaces take for the same class of degrade: this one the update's own ledger just produced. The raise applies on BOTH surfaces that render this row -- the manual update cascade and the marketplace autoupdate cascade -- because a degraded component is short of ideal whichever surface reports it. It is orthogonal to each surface's own success-severity policy, so the autoupdate cascade's deliberate silence about an absent companion (WR-01) is unaffected. The trailing tally is unchanged: the count is taken by PARTITION, so a degraded update is still one update. A clean update renders the brace-less rows above unchanged.

### Update that materializes an orphan-rewake handler (SURF-05 / D-63-08 / WR-01)

<!-- catalog-state: update-orphan-rewake -->

```text
● official [user]
  ● alpha v1.0.0 → v1.0.1 (updated) {orphan rewake}

/reload to pick up changes
```

The re-materialized `hooks/hooks.json` declares `rewakeMessage` or `rewakeSummary` on a handler WITHOUT `asyncRewake: true`. `update` re-materializes that file exactly as install, enable and backfill do, so it can introduce the same config bug and now names it the same way: one token per plugin regardless of N orphan handlers, read off the re-resolved candidate. Severity `info` -- the config bug names itself in the brace; the update itself was carried out in full, so this axis moves no severity channel (unlike the malformed-component axis below it). When more than one signal is present they share ONE brace in the install row's emit order: `{orphan rewake, malformed skill}`. A dropped kind cannot join that brace on THIS row form: a non-empty dropped-kind set selects `(partially-installed)` instead, so the three-signal case renders there -- see `update-degraded-and-dropped` below.

### Update that retired a workflow command (WLIF-06)

<!-- catalog-state: update-stale-workflow-command -->

```text
A plugin operation needs attention.

● official [user]
  ● alpha v1.0.0 → v1.0.1 (updated) {stale workflow command}

/reload to pick up changes
```

The new version withdrew a workflow the old one declared, or renamed it. The envelope is off disk and the command it registered stays live until a reload. This is a FOURTH independent axis on the `(updated)` partition, alongside the dropped-kind, malformed-component and orphan-rewake axes, and it sits LAST in the brace on both row forms -- so an update that drops a kind AND retires a command renders `{unsupported component, stale workflow command}` on the `(partially-installed)` row.

Severity `warning`, the second axis that moves the severity channel and for a different reason than the malformed one: this is a shortfall in what the update ACHIEVED, not a component it wrote in degraded form. The raise applies on both surfaces that render this row -- the manual update cascade and the marketplace autoupdate cascade -- because a command left registered over a missing envelope is short of the desired state whichever surface reports it.

### Update that both drops a kind and degrades a component (CR-01 / WARN-01 / FSTAT-07)

<!-- catalog-state: update-degraded-and-dropped -->

```text
A plugin operation needs attention.

● official [user]
  ◉ alpha v1.0.0 → v1.0.1 (partially-installed) {malformed skill, unsupported component}

/reload to pick up changes
```

The two axes above firing on one ledger run. The DROPPED kind picks the row form -- `(partially-installed)` with the `◉` glyph and the arrow from the installed to the post-update version (UPR-03), exactly as the dropped-kind state does on its own -- and the MALFORMED component adds its own token to the same brace. Both tokens ride ONE brace in the install row's established emit order (malformed kinds first, then the dropped kinds; see `enable-orphan-rewake`), because a reader scanning a column of rows should meet the same token in the same position on every surface.

Both cascade surfaces compose this row through the one `updatedRowFromOutcome` seam, so neither can name one axis and swallow the other. The malformed raise applies here as it does on the `(updated)` row: severity `warning` with the summary line, whatever the surface's own base policy for the dropped kind was (the manual `--partial` opt-in stays `info` for the drop alone; the autoupdate cascade raises a NEWLY-degrading drop on its own). The reload-hint fires -- `partially-installed` is a realized transition. Dropping a kind with no malformed component renders `autoupdate-partially-installed-already-degraded` unchanged.

### Partially-upgradable decline, targeted update (SEV-04 / D-69-02)

<!-- catalog-state: decline-partially-upgradable-targeted -->

```text
A plugin operation needs attention.

● mp [project]
  ● hello v1.0.0 (partially-upgradable) {lsp}
    Re-run with --partial to update with the supported components.
```

WR-04 / D-98-04: this decline is for an ENABLED record. A DISABLED record takes the carve-out below instead -- `preflightUpdate` derives the candidate gate from the record as well as the flag, so a disabled record never reaches this row.

A TARGETED `update <plugin>@<marketplace>` (no `--partial`) whose candidate re-resolves `partially-available` declines the upgrade and renders the resolver-state-driven `(partially-upgradable)` token with the `●` glyph (XSURF-03) -- consistent with how `list` describes the same plugin, NOT the misleading `⊘ (skipped) {no longer installable}` (the plugin IS installable with `--partial`). The degrade reason is sourced through the SAME `narrowUnsupportedKinds` seam the `list (partially-upgradable)` inventory row uses, so the `{lsp}` brace is byte-identical across the two surfaces. Because `--partial` can degrade-update the supported components, the row carries a 4-space-indented update-worded `--partial` hint trailer pointing the user at the flag. The user explicitly named this plugin, so the decline is actionable -> severity `warning` (SEV-04 / D-69-02): the cascade prepends the `A plugin operation needs attention.` summary line. Single cardinality, so no trailing tally. The per-row bytes are identical to the bulk form below -- only the threaded invocation cardinality changes the stamped severity. No reload-hint (nothing changed on disk).

### Partially-upgradable skip, bulk update (SEV-04 / D-69-02)

<!-- catalog-state: skip-partially-upgradable-bulk -->

```text
● mp [project]
  ● hello v1.0.0 (partially-upgradable) {lsp}
    Re-run with --partial to update with the supported components.

Plugin update: nothing to update
```

The SAME partially-upgradable candidate skipped by a BULK `update @<marketplace>` (or bare `update`) the user did NOT individually target is benign -> severity `info` (SEV-04 / D-69-02). The per-row `(partially-upgradable) {lsp}` bytes + the `--partial` trailer are the Phase-73 lock, identical to the targeted form above; this is a zero-realized-transition bulk cascade -- one info `partially-upgradable` decline (partition `skipped`, NOT `updated`), 0 updated, 0 failures/warnings. UGRM-01/UGRM-02: the cascade BODY still renders the declined row + trailer, but the headline is the never-silent no-op constant `Plugin update: nothing to update` (the `partially-upgradable` decline contributes 0 to the updated count, so the override's 0-count success category collapses to `""`; the orchestrator owns the headline rather than letting it vanish). No reload-hint.

### Disabled-record refresh, no flag needed (WR-04 / D-98-04)

<!-- catalog-state: disabled-record-refresh -->

```text
● mp [project]
  ⊘ hello (skipped) {already disabled}
```

A targeted `update <plugin>@<marketplace>` against a DISABLED record that is ALREADY degraded and whose candidate re-resolves `partially-available`. `preflightUpdate` derives the candidate gate's partial argument from the record as well as the caller flag (the same record-derived stance the enable branch takes, ENBL-07 / D-69-01), so the candidate is admitted with no flag typed and the D-UPD short-circuit refreshes the record: `version`, `resolvedSource`, `resolvedSha` and the `compatibility` block are rewritten inside a state guard so a later `enable` reads the current pin. Nothing is materialized -- every `resources.*` array stays empty and the record stays disabled -- which is why the strict gate's do-not-materialize-an-unconsented-degrade rule does not apply here. WR-01: a disabled record that is still CLEAN is NOT admitted this way; it renders the `(partially-upgradable)` decline row instead, because flipping a clean record to degraded is a consent the user has not given. WR-02: the row does NOT claim `up-to-date`. This arm is reachable only when the version MOVED (an equal version short-circuits to the `unchanged` row before the disabled branch), so the reason names why nothing was materialized instead of denying the re-pin. The version slot is empty for the same reason: the record no longer holds the pre-update version. `--partial` stays admissible and reaches the same short-circuit. Severity `info` -- `already disabled` is in the benign closed set, so no summary line. Single cardinality, so no trailing tally. No reload-hint (no Pi-visible resource changed).

### Held by a dependent's declared range (UPDT-02 / D-10-09 / D-10-11)

<!-- catalog-state: update-held-by-dependents -->

```text
A plugin operation needs attention.

● mp [user]
  ⊘ shared-lib v1.0.0 (skipped) {dependents constrain}
    cause: the declared ranges admit no version in common (^1.0.0, ^2.0.0) -- required by "alpha@mp", "beta@mp" (currently disabled)
```

The constraint gate `preparePluginUpdate` now composes (D-10-02/D-10-03) inverts every OTHER installed record's declarations against the target's key (D-10-04) and intersects the ranges it finds through `intersectDependencyRanges` (D-03-02.1). Here two declarers -- `alpha@mp` and a currently-disabled `beta@mp` -- declare disjoint ranges for `shared-lib`, so no version satisfies both and the update is skipped rather than moved out of range. The parenthesis names the ranges the declarers wrote, separated by commas as Claude Code prints them (INR-05), so the user can find them in the declarers' manifests; the intersection still decides the hold but is never printed. The 62-member closed set gains exactly one token for this: `{dependents constrain}` names the CONDITION, and the cause line names the holders in `localeCompare` key order, marking the disabled one (D-10-11) -- the same split `dependency cycle` and `dependents unsatisfied` established, because the token is a one-to-three-word literal that cannot interpolate an identifier. Every installed record constrains, enabled or disabled (D-10-06); provenance never changes the verdict (D-10-08). Severity is `warning` on every surface, including the autoupdate cascade -- a deliberate departure from the absent-companion `info` split, because a constraint hold persists across every future run until the user changes a declaration (D-10-12). `cause?: Error` is new on `PluginSkippedMessage`, the first `skipped` variant to interpolate; every other `skipped` producer omits it and stays byte-frozen. Single cardinality, so no trailing tally. No reload-hint (nothing changed on disk).

### Held by the post-fetch guard (UPDT-01 / UPDT-02 / D-10-01 stage two)

<!-- catalog-state: update-held-out-of-range -->

```text
A plugin operation needs attention.

● mp [user]
  ⊘ shared-lib v1.0.0 (skipped) {dependents constrain}
    cause: version 2.0.0 falls outside what the combined range admits (<=1.5.0) -- required by "alpha@mp"
```

Stage one's tag probe found no satisfying tag, so the candidate resolves exactly as it does today and `preparePluginUpdate` re-checks the derived version against the SAME intersected range `admitResolvedVersion` (`constraint-fold.ts`) already computed. Here the fetched `2.0.0` falls outside `<=1.5.0`, so the update is held -- naming ONLY `alpha@mp`, the holder whose OWN declared range rejects `2.0.0`, and printing only that holder's declared range; a second, satisfied holder is absent from the line, which is the whole point of the state (naming a holder the fetched version DOES satisfy would send the user to the wrong plugin). The same `{dependents constrain}` token carries this arm too (D-10-10: one token, four arms now, distinguished on the cause line). A verdict carrying a `pin` never reaches this check -- the tag was already selected FROM the range. Single cardinality, so no trailing tally. No reload-hint (nothing changed on disk).

### The marketplace renamed or removed the plugin (D-CPL5-09)

If the marketplace renamed an installed plugin, the update skips it and names the replacement. For a removal, the cause reads `Removed from the "official" marketplace`. Reinstall shows the same row without the version. Neither command changes the installation.

<!-- catalog-state: update-renamed-plugin -->

```text
A plugin operation needs attention.

● official [user]
  ⊘ formatter v1.0.0 (skipped) {not in manifest}
    cause: Renamed to "code-formatter" in the "official" marketplace
```

### The marketplace entry of an installed plugin is refused (D-CPL5-08)

<!-- catalog-state: update-refused-marketplace-entry -->

```text
A plugin operation needs attention.

● mp [user]
  ⊘ shared-lib v1.0.0 (skipped) {no longer installable}
    cause: malformed marketplace entry: strict: must be boolean
```

The plugin was installed before its entry broke. It keeps running with the files that it has, `list` shows it as `(installed)`, and `pending` and `apply` find nothing to do. An update cannot use the entry, so the row is `(skipped) {no longer installable}`, and its `cause:` line names the field and the rule. An update of more than one plugin gives this row the severity `info`. The same line stands there when the resolver refuses a `hooks` source or finds conflicting manifests.

### The plugin.json of an installed plugin has a syntax error (D-CPL5-08)

<!-- catalog-state: update-unparseable-plugin-json -->

```text
A plugin operation needs attention.

● mp [user]
  ⊘ shared-lib v1.0.0 (skipped) {unparseable}
    cause: plugin.json is not valid JSON
```

The new version of the plugin has a `plugin.json` that is not valid JSON. The installed version keeps running. The row is `(skipped) {unparseable}`, and its `cause:` line holds no text of the file. A refused name or a field of a wrong type gives `(skipped) {no longer installable}` with a cause of its own. An update of more than one plugin gives this row the severity `info`.

### A path-source update falls back to the marketplace's current copy (D-10-14 / D-10-15)

<!-- catalog-state: update-current-copy -->

```text
● mp [user]
  ● formatter v1.0.0 → v1.5.0 (updated) {dependency current copy}
    cause: constrained to the combined range (^1.0.0) -- required by "alpha@mp"

/reload to pick up changes
```

`formatter` is a constrained PATH-source dependency whose marketplace clone carries no release tag satisfying its dependents' combined range (UPDT-01). Rather than holding the update, `preparePluginUpdate` falls back to the marketplace's CURRENT copy and lets stage two decide (D-10-14) -- the arm that makes stage two earn its place: the install-side arm that always accepts is deliberately NOT ported here, because knowingly moving an in-range plugin to an out-of-range version is exactly what UPDT-01 forbids. Here the fallback landed IN range, so the update proceeds and the success row reuses the existing `{dependency current copy}` token (D-10-15) -- no catalog amendment, same fact, same phrase. The token is FIRST in the brace, ahead of orphan-rewake and malformed-kind tokens, and it moves no severity channel: the update was carried out in full. The range that admitted the copy and the dependents that declared it ride the cause line, composed by the same `describeConstraint` composer as on the ceiling and held rows (D-10-13); Claude Code's update message discloses the range too. An unconstrained `(updated)` row has no cause line. Single cardinality, so no trailing tally. Reload-hint fires because a resource transition landed.

### A new component name stops another plugin's hooks

<!-- catalog-state: update-takes-hook-name -->

```text
A plugin operation needs attention.

● acme [user]
  ● acme-tools v1.0.0 → v1.1.0 (updated)
    component names: acme-tools: → tools:
    cause: Update references to the old names. Check agent memory folders and disabled MCP servers before reloading. -> the hooks of core@other [project] no longer run: "tools" is also the name of this plugin, and one plugin per name runs its hooks

/reload to pick up changes
```

### A partial update a dependent's range admitted (D-10-13)

<!-- catalog-state: update-partial-current-copy -->

```text
● mp [user]
  ◉ formatter v1.0.0 → v1.5.0 (partially-installed) {dependency current copy, lsp}
    cause: constrained to the combined range (^1.0.0) -- required by "alpha@mp"

/reload to pick up changes
```

The same constrained update as `update-current-copy`, run with `--partial` on a candidate that resolves `partially-available`, so the row takes the `(partially-installed)` form and names the dropped kind after the current-copy token. The row still discloses the range that admitted the copy and the dependents that declared it on its cause line, through the same carrier as the `(updated)` row, so a partial update words the range as a partial reinstall does. The cause line moves no severity: the manual `--partial` opt-in stays `info`. Single cardinality, so no trailing tally. Reload-hint fires because a resource transition landed.

### The ceiling version, still constrained (D-10-13)

<!-- catalog-state: update-up-to-date-constrained -->

```text
● mp [user]
  ⊘ shared-lib (skipped) {up-to-date}
    cause: already the highest version the combined range admits (<=1.5.0) -- required by "alpha@mp"
```

`shared-lib` is already at the highest version its installed dependents jointly admit. The row keeps its existing `{up-to-date}` brace unchanged -- no second reason token and no catalog churn -- and discloses its holders and the ranges they declared, separated by commas (INR-05), on the cause line, composed by the SAME `describeConstraint` composer stage two's held arm uses. The `already-resolved` clause shown here is earned by a pin: the tag search ran and selected the highest satisfying release. An admitting arm that established no ceiling -- no tag matched, the listing could not be read, or the entry source has no tag listing either probe reads -- discloses the declared ranges alone instead (`constrained to the combined range (<=1.5.0) -- required by "alpha@mp"`), because claiming a ceiling no search found would be untrue. This is what lets the user tell "nothing newer exists" from "nothing newer is allowed": an unconstrained up-to-date plugin renders the brace-less bytes above with no cause line, byte-identical to before. Severity stays `info` -- an up-to-date result is benign whether or not something constrains it. No reload-hint (nothing changed on disk).

### Failure -- the source directory is missing (SRC-01)

<!-- catalog-state: update-source-missing -->

```text
A plugin operation has failed.

● official [user]
  ⊘ hello v1.0.0 (failed) {source missing}
```

The marketplace entry of an installed path plugin names a directory that does not exist, so the update fails before any candidate exists and keeps the record. The row reads `{source missing}`, the token `install`, `list`, and `info` show for the same fault, and `reinstall` renders the same row through the same candidate resolution. It shows the installed version, the one left in place (UPR-03). It carries no cause line: the resolver's note names the absolute plugin path, and the reason already says what is wrong. Severity `error`; no reload-hint.

### Failure -- the git host refused the clone (SRC-01)

<!-- catalog-state: update-host-failure -->

```text
Some plugin operations have failed.

● official [user]
  ⊘ alpha v1.0.0 (failed) {network unreachable}
    cause: git ls-remote failed: network, exit code 128 -> git printed: fatal: unable to access 'https://git.example.com/acme/alpha.git/': Failed to connect to git.example.com port 443 after 0 ms: Couldn't connect to server
  ⊘ beta v1.0.0 (failed) {authentication required}
    cause: git ls-remote failed: https-auth, exit code 128 -> HTTPS authentication with git.example.com failed. Make sure that your git credential helper has a valid credential for git.example.com, for example a personal access token. This extension runs git with terminal prompts and askpass programs turned off, and it tells credential helpers not to prompt. So git can only use a credential that it gets without asking you, such as one that a credential helper already holds. -> git printed: fatal: could not read Username for 'https://git.example.com': terminal prompts disabled

Plugin update: 2 failures
```

A git-source update whose clone or fetch the host refuses fails with the reason `install` reports for the same answer, from install's host ladder: `{network unreachable}` for a connection that could not be made or was dropped, `{source missing}` for a 404 or 410 or a pinned commit the clone does not hold, `{network error}` for another HTTP status, and `{authentication required}` for a credential challenge. Each row shows the installed version and keeps the thrown error as its cause line, the authentication row included, as install's does. For a git failure, the cause line holds system git's typed line, then the remedy of its class where it has one, then `git printed:` with git's own output (D-SG-31, D-SG-32, D-SG-34). The authentication row gets the HTTPS remedy, and a refused connection gets no remedy. When the host answered with an HTTP status, 404 included, the first frame of the cause line is `{status} on {url}`: the status and the URL the clone fetched, with URL credentials redacted. The git entries follow, as on `marketplace update` (`update-host-http-error`). A plugin update first refreshes the plugin's marketplace. That refresh is the same operation as `marketplace update`, so a host HTTP answer to it, 404 included, reads `{network error}` with the same frame (UPD-11 / D-PL7-02). Claude Code also fails an update whose source it cannot fetch. `reinstall` renders the same rows when its cache misses, and the autoupdate cascade renders them under its marketplace header.

The autoupdate cascade and `apply`'s catalog moves read a failure the way the direct update does, through one ladder (GLK-02 / D-PL7-04). The typed errors come first. Then a host failure reads its reason from the ladder above, and a filesystem failure reads its errno reason. A failure that nothing classifies reads `{unreadable manifest}`. The autoupdate row carries the thrown error as its cause line, as the direct row does (D-PL7-12). `apply`'s catalog-move row shows the same reason. For a git failure it also shows the cause line, with the typed line, the remedy, and git's output (D-SG-31). For any other failure it shows no cause line. `{not in manifest}` stays for a plugin that the catalog does not list. Severity `error`; no reload-hint.

### Failure -- a failure no ladder classifies (SRC-01)

<!-- catalog-state: update-unclassified-failure -->

```text
A plugin operation has failed.

● official [user]
  ⊘ hello v1.0.0 (failed)
    cause: EACCES: permission denied, scandir 'plugins/hello'
```

A failure that neither the host ladder nor the resolver classifies keeps its cause and names no reason, as install's runtime row does, so the row carries no brace. It never reads `{no longer installable}`: the source has not stopped being installable, the update could not read it. `reinstall` renders the same row; it does not substitute `{unreadable}` when the failure carries a cause. Severity `error`; no reload-hint.

### Failure -- marketplace not added, explicit scope (ATTR-02 / SCOPE-01)

Triggered when `update @<marketplace>` names a marketplace that is NOT added in the requested `--scope`, or when `update <plugin>@<marketplace>` names one absent from BOTH scopes. SCOPE-01: the PLUGIN form with the marketplace present only in the OTHER scope renders the `update-not-installed-cross-scope` row instead -- nothing is installed at the requested scope, so the plugin is the subject. ATTR-02 makes the attribution form-INDEPENDENT: BOTH the `<plugin>@<mp>` and `@<mp>` forms flow through `enumerateMarketplaceTarget` and emit the standalone `MarketplaceNotAddedMessage` variant (`{marketplace not added}` on the marketplace subject) BEFORE any cascade row exists -- replacing the former raw `Error` (M10) / `MarketplaceNotFoundError` (M11) that escaped to a synthetic `(failed) {not found}` row. No raw throw escapes the orchestrator for the marketplace-existence case. The `[scope]` bracket carries the REQUESTED scope: the operator infers the other scope (SCOPE-01; resolved Open Question #1 -- the requested-scope bracket, no other-scope phrase). The cascade path (`updateSinglePlugin` / `preflightUpdate`) keeps its non-throwing concurrent-removal outcome and is unaffected (Pitfall 3 / A3). Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the bare column-0 detail row as its own block (GRAM-01 / GRAM-02). No cause-chain trailer. Severity `error`; no reload-hint.

<!-- catalog-state: missing-marketplace-not-added -->

```text
A marketplace operation has failed.

⊘ ghost-mp [user] (failed) {marketplace not added}
```

### Failure -- not installed, marketplace one scope over (SCOPE-01)

Triggered when `update <plugin>@<marketplace> --scope <scope>` names a scope whose state.json holds no such marketplace container, while the OTHER scope does. The plugin is the row's subject, and the brace names where the container really is beside `not installed`, so the row is distinguishable from the plain `(failed) {not installed}` row an in-scope container yields: there the container is here and the fix is to install the plugin, here the fix is to target the other scope or add the marketplace at the one named. `marketplace in project scope` is a CONTENT reason and JOINS `not installed` rather than replacing it, unlike the structural `marketplace not added*` markers. The scope word names where the container IS, always the OPPOSITE of the row's `[scope]` bracket. The row is `(failed)`, as `uninstall`'s cross-scope row is: the update was not carried out (UPR-04). Severity `error`; no reload-hint.

<!-- catalog-state: update-not-installed-cross-scope -->

```text
A plugin operation has failed.

● mp [user]
  ⊘ hello (failed) {not installed, marketplace in project scope}
```

### Failure -- marketplace not added, bare form absent from both scopes (ATTR-02)

Triggered when the bare `update @<marketplace>` form (no `--scope`) names a marketplace that is absent in BOTH scopes. The same standalone `{marketplace not added}` variant fires, but with NO `[scope]` bracket (the absent-from-both form: there is no requested scope to report). Byte-identical to `info`'s `missing-marketplace-not-added-absent-from-both` state. Severity `error`; no reload-hint.

<!-- catalog-state: missing-marketplace-not-added-absent-from-both -->

```text
A marketplace operation has failed.

⊘ ghost-mp (failed) {marketplace not added}
```

______________________________________________________________________

## `/claude:plugin fetch`

Pi-only extension: upstream Claude Code `/plugin` has no `fetch` verb. `fetch` warms the local clone/mirror cache for a git-source plugin WITHOUT installing it, so a later `install` resolves offline. It renders the always-marketplace-header cascade form: a bare marketplace header at column 0 and per-plugin rows at 2-space indent. A fetch changes no Pi-visible resource (nothing is installed), so no state row is a reload-trigger and no `/reload to pick up changes` trailer ever fires. A post-fetch success renders the plugin's DERIVED status row -- exactly what `list` / `info` show (`(available)` / `(partially-available)` / `(unavailable)`) -- because the fetch is followed by one read of the now-warm tree through `resolveListCandidate`, the read `list`'s not-installed row uses, never an install cascade (FTCH-02). So the row's version is the version `list` shows for the same tree: the version its `plugin.json` declares, then the entry's version, then the commit (GLK-07 / D-PL7-09). A tree that is still cold reads `(remote)` with the entry's version, as `list`'s row does, and the `(skipped)` rows take their version from the same read (D-PL7-17). The `available` / `partially-available` / `unavailable` rows are bare: no `[scope]` bracket (MSG-PL-6 / SNM-11 carve-out). No catalog row introduces a new status token, glyph, or reason -- every member already exists.

For an unpinned git source, the fetch and the row read run under the scope's state lock in one step, so a clone cleanup in another process cannot remove the tree between them (GLK-05 / D-PL7-07). While another process holds the lock, the row fails as `{lock held}`. A pinned source and a path source take no lock. When the git host refuses the fetch, the row fails with the host ladder's reason (GLK-01 / D-PL7-02). A 404 or 410 reads `{source missing}`, and another HTTP status other than the 401/403 credential challenge reads `{network error}`. For both, the first frame of the cause line is `{status} on {url}`, and the transport's own message follows (D-PL7-14). A connection that could not be made or was dropped reads `{network unreachable}`, and a credential challenge reads `{authentication required}`.

### Single plugin -- fetched, now available (FTCH-02)

Triggered by `fetch <plugin>@<marketplace>` against a cold git-source plugin whose warmed tree resolves installable. The post-fetch probe classifies `available`, so the row reads `○ <name> v<version> (available)` (bare, no scope bracket). Single cardinality -> no trailing tally. Severity `info`; no reload-hint.

<!-- catalog-state: single-available -->

```text
● official [user]
  ○ gp v1.0.0 (available)
```

### Single plugin -- fetched, partially available (FTCH-02)

The warmed tree resolves `partially-available` (some declared components are unsupported). The row reads `⊖ <name> v<version> (partially-available) {reason}` with the dedicated `⊖` glyph -- consistent with how `list` describes the same plugin. The degrade reason is sourced through the SAME `narrowUnsupportedKinds` seam as the `list` inventory row, so the `{lsp}` brace is byte-identical. Severity `info`; no reload-hint.

<!-- catalog-state: single-partially-available -->

```text
● official [user]
  ⊖ gp v1.0.0 (partially-available) {lsp}
```

### Single plugin -- no-op, nothing to fetch (FTCH-03 / D-81-02)

Triggered when the target is a path/non-git source (nothing to fetch) OR a pinned source whose clone is already materialized (a pinned-warm no-op). The no-op gate runs the fs-only presence probe FIRST and renders `⊘ <name> (skipped) {up-to-date}` at info severity WITHOUT touching the git seam (network-free). The existing `up-to-date` reason is carried in the row's `reasons`; the closed set does not grow. Single cardinality -> no trailing tally. Severity `info`; no reload-hint.

<!-- catalog-state: single-noop-skipped -->

```text
● official [user]
  ⊘ gp (skipped) {up-to-date}
```

### Bulk fetch -- mixed outcomes (FTCH-02 / D-81-01)

Triggered by the plural `fetch @<marketplace>` (or bare `fetch`) form: the failure-tolerant sweep enumerates the marketplace's fetchable manifest entries, and a per-plugin throw is captured as a `⊘ <name> (failed) {reason}` row (the sweep never aborts) while the succeeding plugin renders its fresh derived status row. The plural form carries a trailing tally under the `Plugin fetch` label. The default tally counts info rows uniformly as `successes` and the failure category folds in from the rows -> `Plugin fetch: 1 failure, 1 success`. A failed row's reason comes from the same host ladder as a single fetch's: `{source missing}` for a 404 or 410, `{network error}` for another HTTP status, `{network unreachable}` for a connection failure, and `{authentication required}` for a credential challenge. Severity: `error` (the `failed` row stamps `error`). No reload-hint (a fetch installs nothing).

<!-- catalog-state: bulk-mixed -->

```text
A plugin operation has failed.

● official [user]
  ○ ok v1.0.0 (available)
  ⊘ bad (failed) {network unreachable}

Plugin fetch: 1 failure, 1 success
```

______________________________________________________________________

## `/claude:plugin import`

Multi-marketplace + multi-plugin cascade. Each marketplace header carries its own status: `added` for a marketplace this import recorded, `(skipped) {already added}` for one the scope already records with the settings' source (IMP-06; Claude Code's own `marketplace add` says "already added; nothing changed" here), and `failed` for one that could not be used. Plugin rows indent two spaces underneath.

Import is reconcile with the Claude Code settings as the desired state (IMP-05): it plans with reconcile's planner and runs the same add, install, and enable operations, so a plugin already installed is never reinstalled. Unlike the silent load-time reconcile, it reports each skip: a recorded plugin reads `(skipped) {already installed}`. A plugin the scope records disabled is enabled, and its row is the row reconcile renders for a re-enable: `(installed)`, or `(partially-installed)` with the dropped kinds for a partially installed record. A plugin that cannot be installed reads `(unavailable)` with the reasons `install` gives it, and a failure no reason classifies reads a bare `(failed)` with its cause line, as `install`'s does. The skip rows are idempotent, so a repeat import is `info` with no reload-hint.

A plugin the imported settings name that is already recorded as another plugin's dependency is promoted rather than skipped (D-04-07), and its row is the standalone promotion row without the version slot: `● dep (installed) {already installed, dependency promoted}`. The brace is the same on both surfaces, so a promotion reads as one thing whichever command performed it. The row raises the reload-hint trailer only when the promotion re-materialized a disabled record, as the standalone row does; a record whose artifacts were already on disk contributes no trailer.

### Fresh import (mixed outcomes across both scopes)

<!-- catalog-state: fresh-mixed-both-scopes -->

```text
A plugin operation needs attention.

● claude-plugins-official [project] (added)
  ● official-plugin v1.0.0 (installed)

● claude-plugins-official [user] (added)
  ● official-plugin v1.0.0 (installed)

● directory-marketplace [project] (added)
  ● local-plugin v1.0.0 (installed)

● directory-marketplace [user] (added)
  ● local-plugin v1.0.0 (installed)
  ⊘ unavailable-plugin (unavailable) {unsupported hooks}

● github-marketplace [project] (added)
  ● github-plugin v1.0.0 (installed)

● github-marketplace [user] (added)
  ● github-plugin v1.0.0 (installed)

Import: 1 warning, 12 successes

/reload to pick up changes
```

Six marketplace blocks joined by blank lines (D-16-07). WR-02: the import producer stamps `unavailable` rows `severity: warning` -- they are actionable (the user cannot complete the install without addressing them), so the envelope severity bumps to `warning` and the `A plugin operation needs attention.` summary line is prepended (GRAM-01 / GRAM-02). OUT-03/OUT-06/D-03/D-04: import is a plural mixed-subject operation, so the trailing tally counts all rows uniformly under the `Import` label -- the single `unavailable` row counts as `1 warning` and the six `added` marketplace rows plus six `installed` plugin rows count as `12 successes`. The `directory-marketplace [user]` block surfaces an `unavailable` plugin (`unavailable_plugin`) which has no `scope` field per SNM-11. Reload-hint fires (multiple `added` marketplace statuses + multiple `installed` plugin rows). Severity: warning -- no `failed` in the payload, but the actionable `unavailable` row routes the cascade to `warning`.

### `import --scope project` (narrows writes to project scope only)

<!-- catalog-state: scope-project-narrow -->

```text
● claude-plugins-official [project] (added)
  ● official-plugin v1.0.0 (installed)

● directory-marketplace [project] (added)
  ● local-plugin v1.0.0 (installed)

● github-marketplace [project] (added)
  ● github-plugin v1.0.0 (installed)

Import: 6 successes

/reload to pick up changes
```

Three project-scope marketplace blocks. OUT-03/D-04: three `added` marketplace rows plus three `installed` plugin rows yield `6 successes`. Reload-hint fires. Severity: info.

### Per-row soft-dep markers on import cascade rows

<!-- catalog-state: soft-dep-markers -->

```text
● claude-plugins-official [project] (added)
  ● agent-only-plugin v1.0.0 (installed) {requires pi-subagents}
  ● dual-plugin v1.0.0 (installed) {requires pi-subagents, requires pi-mcp-adapter}

Import: 3 successes

/reload to pick up changes
```

OUT-03/D-04: one `added` marketplace row plus two `installed` plugin rows yield `3 successes`. Each `installed` row's `dependencies` field drives the marker. The combined-row brace block joins markers with a comma-space separator (the renderer's `composeReasons` helper). Reload-hint fires. Severity: info.

### Same marketplace name in both scopes

<!-- catalog-state: same-mp-both-scopes -->

```text
● official [project] (added)
  ● alpha v1.0.0 (installed)

● official [user] (added)
  ● beta v1.0.0 (installed)

Import: 4 successes

/reload to pick up changes
```

Per-scope marketplace blocks. OUT-03/D-04: two `added` marketplace rows plus two `installed` plugin rows yield `4 successes`. Reload-hint fires. Severity: info.

### A dependency cascade fails during import (RESV-06)

<!-- catalog-state: dependency-cascade-failed -->

```text
A plugin operation has failed.

● mp [user] (added)
  ● before v1.0.0 (installed)
  ⊘ hello (failed) {dependency failed}
    cause: Dependency "missing@mp" is not declared by its marketplace.

Import: 1 failure, 2 successes

/reload to pick up changes
```

`hello@mp` declares a dependency the marketplace does not declare, so its install cascade fails before `hello`'s own ledger runs. `installOnePlannedPlugin` drives exactly one orchestrated outcome per planned plugin (it does not install the dependency separately), so the two-row standalone cascade form -- a dependency row plus a `{dependency failed}` root row -- collapses onto the ONE row import can render: `hello`'s own row carries `{dependency failed}` and the failing dependency's cause line, exactly as the "Apply install failed by a dependency" state under [`## reconcile-applied-cascade`](#reconcile-applied-cascade) renders it. `dispatchFailedOutcome` narrows on `instanceof DependencyCascadeError` before its generic fallthrough, so a cascade failure names its dependency instead of the bare `(failed)` row the fallthrough renders for an unclassified throw (IMP-09). Every other plugin in the batch is unaffected and keeps installing (D-115-08 continuation); the trailing tally counts the marketplace add and `before`'s install as successes and `hello`'s row as the one failure. Severity: `error`; reload-hint fires (`before` materialized).

### An import whose install moves a dependency first (UPD-DEP-D1)

<!-- catalog-state: import-dependency-moved -->

```text
● mp [user] (skipped) {already added}
  ● app v1.0.0 (installed)
  ● lib@mp v1.0.0 → v2.0.0 (updated)

Import: 3 successes

/reload to pick up changes
```

`app@mp` needs `lib` at a range its installed copy falls outside, so the install moves `lib` first, as a standalone `install` does. Each dependency an install changed gets its own row after the plugin's rows, named by its full key: installed, enabled, moved, or the one that failed. Once an install moved a dependency, that covers every dependency it installed or enabled, including those that landed together with the plugin and not for a move. A failed install lists the changes that landed before it failed, beside its own `{dependency failed}` row.

### A repeat import skips what the scope already holds (IMP-06)

<!-- catalog-state: repeat-import-skips -->

```text
● fixtures [user] (skipped) {already added}
  ⊘ demo (skipped) {already installed}

Import: 2 successes
```

The settings name a marketplace the scope records with the same source and a plugin it has installed, so nothing runs. Both rows are idempotent skips: the header carries no severity stamp and the plugin row stamps `info`, so the cascade is `info`, the tally counts two successes, and no reload-hint fires.

### Another process holds the state lock (IMP-07)

<!-- catalog-state: lock-held -->

```text
Some operations have failed.

⊘ fixtures [user] (failed)
  ⊘ fixtures (failed) {lock held}
    cause: Another pi-claude-marketplace operation is in progress for user scope (~/.pi/agent/pi-claude-marketplace/.state-lock). Retry after it completes. -> Lock file is already being held

Import: 2 failures
```

Import's read pass takes the scope lock before it plans, so a held lock fails the scope before any operation runs, and nothing changes. Each marketplace the settings name gets the row `marketplace add` shows for a held lock; the plugins under it get no rows, as under any marketplace failure. Severity: `error`; no reload-hint.

______________________________________________________________________

## `/claude:plugin bootstrap`

Single-shot setup of `anthropics/claude-plugins-official` in user scope. The marketplace header alone is the body -- no plugin children.

### Fresh bootstrap

<!-- catalog-state: fresh -->

```text
● claude-plugins-official [user] (added)
```

The bootstrap path is a marketplace add; the marketplace status `added` carries the `(added)` header arm. No reload-hint: a marketplace record is not a Pi-visible resource (SNM-33 / D-22-01). The official name `claude-plugins-official` has autoupdate on by default (D-PL8-07), so bootstrap writes no autoupdate value, and a value that `claude-plugins.json` already holds stays as it is. The v2 state-change header arm (`added`) does not carry the `<autoupdate>` marker -- the marker only appears on the list-surface header form (`mp.status === undefined`, `mp.details.autoupdate === true`). Subsequent `marketplace list` renders the marketplace with the marker.

### Re-run when already bootstrapped

<!-- catalog-state: already-bootstrapped -->

```text
● claude-plugins-official [user] (skipped) {already added}
```

When the marketplace already exists with the same source, the add step is the `marketplace add` no-op (MPA-01): it changes nothing and renders `(skipped) {already added}`. It leaves the autoupdate value as it is. No reload-hint. Severity: info.

______________________________________________________________________

## `/claude:plugin marketplace list`

Marketplace-list surface. Each marketplace renders as a list-surface header carrying its `MarketplaceDetails` (`<autoupdate>` token); no plugin children are emitted in this surface.

### Empty

<!-- catalog-state: empty -->

```text
(no marketplaces)
```

Empty top-level `marketplaces: []` renders the sentinel literal per D-16-17. The command remains structurally plural. The sentinel is the complete body. Nonempty examples retain their tally. No reload hint or severity argument appears.

### Single marketplace

<!-- catalog-state: single -->

```text
● alpha [project]

Marketplace list: 1 success
```

A one-row result is still a plural list invocation. Cardinality follows the command shape, not the result count.

### Mixed scopes -- per-scope rendering

<!-- catalog-state: mixed-scopes -->

```text
● alpha [project] <autoupdate>

● alpha [user]

● beta [user]

● zeta [project] <autoupdate>

Marketplace list: 4 successes
```

Four marketplace blocks joined by one blank line each (D-16-07), followed by the plural tally. Each list-surface header is SUB-BRANCH B (mp.status undefined; details set). `<autoupdate>` appears only when `details.autoupdate === true`. The `details.lastUpdatedAt` field is retained in state but is not rendered (UXG-01). Caller-supplied order is preserved (D-16-06); the catalog uses an alphabetic ordering for readability. No reload-hint, no severity arg.

______________________________________________________________________

## `/claude:plugin marketplace add <source>`

Single-marketplace command. The marketplace header alone is the body -- no plugin children, except under the GitHub base override (see _Failure -- fetched URL under the GitHub base override_).

D-48-A / ATTR-07: the `failed` marketplace header MAY now carry a closed-set reason brace (`(failed) {<reason>}`) when a precondition fails and there is no plugin child row to carry the cause. The `marketplace add` preconditions -- duplicate name, stale clone, unsupported source, missing path source, a manifest that is malformed (`unparseable`), schema-invalid (`invalid manifest`), or unreadable (`permission denied`) -- each render their matching closed-set `Reason` member on the marketplace subject instead of throwing raw past the orchestrator. The `failure-unreachable` state below carries NO reason brace (`reasons` omitted -> `composeReasons` returns `""` -> the brace collapses to a bare `(failed)`), so its byte form is unchanged. Post-manifest failures (duplicate name, stale clone) render the derived marketplace name as the subject; pre-clone/pre-manifest failures (unsupported source, source missing, invalid manifest) render the user-typed source string as the subject (A2).

### Success -- path source

<!-- catalog-state: path-source -->

```text
● local-mp [user] (added)
```

A path-source marketplace with no `autoupdate` value takes the default for its name: on for an official Claude Code marketplace name other than `knowledge-work-plugins` and `first-party-plugins`, off for any other name (D-PL8-07). The `added` arm does not carry the marker. No reload-hint: `marketplace add` changes a marketplace record, not a Pi-visible resource (SNM-33 / D-22-01).

### Success -- GitHub source

<!-- catalog-state: github-source -->

```text
● claude-plugins-official [user] (added)
  SSH not configured, cloning via HTTPS: https://github.com/anthropics/claude-plugins-official.git
```

The line under the header names the transport the clone used, as Claude Code does (D-SG-22): `Cloning via SSH: <url>` when the user's ssh authenticates to github.com, `SSH not configured, cloning via HTTPS: <url>` otherwise, or `Cloning via HTTPS: <url>` when a GitHub URL or a forced https clone made no choice. A clone that retried adds one `<T1> clone failed, retrying with <T2>: <url>` line, and a failed add keeps the lines of the attempts it made. An add that cloned nothing (already added, a path source, a hosted catalog, a host that is not GitHub) has no such line.

`marketplace add` writes no `autoupdate` value for any source kind (github or path). Without a value, a marketplace takes the default for its name: on for an official Claude Code marketplace name other than `knowledge-work-plugins` and `first-party-plugins`, off for any other name (D-PL8-07). Otherwise autoupdate is opt-in -- enabled later via an explicit `marketplace autoupdate`. The `added` state-change arm carries `(added)`; subsequent `marketplace list` surfaces show the `<autoupdate>` marker on the SUB-BRANCH B list-surface header only once autoupdate is on, by a set value or by the default. No reload-hint: a marketplace record is not a Pi-visible resource (SNM-33 / D-22-01).

### Skipped -- already added

<!-- catalog-state: already-added -->

```text
● local-mp [user] (skipped) {already added}
```

MPA-01: adding again a marketplace the scope holds with the same source changes nothing, as in Claude Code ("already added; nothing changed"). The header carries no severity stamp, so the result is info. No reload-hint. A different source under a recorded name still fails `(failed) {duplicate name}`.

### Failure -- unreachable source

<!-- catalog-state: failure-unreachable -->

```text
A marketplace operation has failed.

⊘ unreachable-mp [user] (failed)
```

Bare `failed` marketplace header at column 0; no plugin children. Severity: `error`. No reload-hint (a failed marketplace row carries no `needsReload: true`, RLD-02).

> Note: `composeMarketplaceBlock` in the `notify()` renderer does not emit a marketplace-level cause-chain trailer below the failed header. The type model places `cause?: Error` on plugin variants only; orchestrators wanting to surface the diagnostic must construct the payload as a per-plugin failed/manual-recovery row with `cause?: Error`. This catalog state is the bare failed-marketplace header byte form. D-48-A / ATTR-07: a failed header with no reasons renders this bare `(failed)` form.

### Failure -- fetched URL under the GitHub base override (GHB-01)

Triggered when `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` rewrote the clone URL and the clone fails. The marketplace header is a bare `(failed)`, and one failed child row carries the reason and a cause line that names the fetched URL (D-03), the same shape `marketplace update` uses (SNM-10). The cause line holds system git's typed line and `git printed:` with git's own output, then the fetched URL. A 404 has no remedy, so no remedy entry shows (D-SG-34). With the variable unset, a failed git clone takes the same child row, and its cause line has no `fetched` entry (D-SG-31, GHB-04). Severity `error`; no reload-hint.

<!-- catalog-state: add-fetched-url -->

```text
Some operations have failed.

⊘ anthropics/claude-plugins-official [project] (failed)
  ⊘ anthropics/claude-plugins-official (failed) {source missing}
    cause: git clone --depth failed: repository-not-found, exit code 128 -> git printed: fatal: repository 'https://mirror.example/git/anthropics/claude-plugins-official.git/' not found -> fetched https://mirror.example/git/anthropics/claude-plugins-official.git
```

### Failure -- duplicate name (ATTR-07)

Triggered when `marketplace add <source>` resolves a manifest whose derived `name` already exists in the target scope (`MarketplaceDuplicateNameError`). Post-manifest failure: the subject is the derived marketplace name. Severity `error`; no reload-hint.

<!-- catalog-state: add-duplicate-name -->

```text
A marketplace operation has failed.

⊘ claude-plugins-official [user] (failed) {duplicate name}
```

### Failure -- stale clone (ATTR-07)

Triggered when a github or url `marketplace add` finds a `sources/<derivedName>/` it cannot recognize as its own leftover (`StaleSourceCloneError`): the directory is not a git clone, its `origin` names another repository, or it carries no ownership marker `.git/pi-claude-marketplace.json` (MA-13, Q-01). A recognized leftover is removed and the add succeeds (MA-12). Post-manifest failure: the subject is the derived marketplace name. The guard's `cleanupStaging` runs before this row is emitted (no staging-dir leak). Severity `error`; no reload-hint.

<!-- catalog-state: add-stale-clone -->

```text
A marketplace operation has failed.

⊘ claude-plugins-official [user] (failed) {stale clone}
```

### Failure -- stale clone, leftover not fully removed (MA-14)

Triggered when a github or url `marketplace add` recognizes its own leftover clone at `sources/<derivedName>/` but cannot fully remove it (`UnremovableLeftoverCloneError`). The add never renames over the partly removed tree and records nothing. The row is the stale-clone row, followed by one advisory line that names the cleanup failure with every absolute path reduced to its last segment (NFR-9). Severity `error`; no reload-hint.

<!-- catalog-state: add-stale-clone-cleanup-leak -->

```text
A marketplace operation has failed.

⊘ claude-plugins-official [user] (failed) {stale clone}

    failed to clean up marketplace leftover clone at claude-plugins-official: EACCES: permission denied, rm 'claude-plugins-official'
```

### Failure -- unsupported source (ATTR-07)

Triggered when `marketplace add` cannot read the typed source, or does not take its form -- `UnsupportedSourceError`. Examples are an `ssh://` or a `git://` address, an `http://` address of a `.json` catalog, and a commit id with capital letters after `#`. An SSH address of the form `git@host:path` and the `https` address of a git repository are accepted. Pre-clone, pre-name failure: the subject is the user-typed source string. Severity `error`; no reload-hint.

<!-- catalog-state: add-unsupported-source -->

```text
A marketplace operation has failed.

⊘ ssh://github.com/foo/bar.git [user] (failed) {unsupported source}
```

### Failure -- source missing (ATTR-07)

Triggered when a path `marketplace add` points at a path that does not exist (ENOENT) or exists but is neither a file nor a directory (e.g. a socket; tagged ENOTDIR). The same row renders when a git `marketplace add` finds no repository (the host answers 404 or 410) or no `#ref` the repository has. Pre-name failure (no readable manifest): the subject is the user-typed source string. NFR-5: a path source never touches the network. Severity `error`; no reload-hint.

<!-- catalog-state: add-source-missing -->

```text
A marketplace operation has failed.

⊘ ./missing-mp [user] (failed) {source missing}
```

### Failure -- invalid manifest (ATTR-07)

Triggered when `marketplace add` reads a `marketplace.json` that is schema-invalid (`InvalidMarketplaceManifestError`, D-48-B). A malformed-JSON manifest renders the same row with `{unparseable}`, the token `list` and `info` use (MPA-02 / D-11). Pre-name failure (the manifest is unreadable, so no derived name): the subject is the user-typed source string. For a github source, the clone has already happened and `cleanupStaging` runs before this row is emitted. Severity `error`; no reload-hint.

<!-- catalog-state: add-invalid-manifest -->

```text
A marketplace operation has failed.

⊘ anthropics/claude-plugins-official [user] (failed) {invalid manifest}
```

### Failure -- authentication required (D-76-08)

Triggered when a `url`-source `marketplace add` clones a private repository and system git finds no credential that the host accepts: git reports the `https-auth` failure (a 401 or 403 answer, no credential, or a refused one). Truthful attribution: the reason is `{authentication required}`, NOT `{network unreachable}` -- an auth failure is distinct from a network-reachability failure. The cause line holds system git's typed line, then the HTTPS remedy, which names the host, then `git printed:` with git's own output (D-SG-31, D-SG-32, D-SG-33). The reason and the cause line ride a synthetic-child failed row at 4-space indent (marketplace headers carry no `cause`; SNM-10), mirroring the `update-path-invalid-manifest` recipe. Pre-name failure: the subject is the user-typed URL. The synthetic child makes the cascade a mixed-subject failure, so the summary prefix is the generic `Some operations have failed.` (the child counts as one plugin operation). Severity `error`; no reload-hint. `PROV-04`'s provider-auth fail-clean case reuses this same token.

<!-- catalog-state: add-authentication-required -->

```text
Some operations have failed.

⊘ https://gitlab.com/acme/private-mp [user] (failed)
  ⊘ https://gitlab.com/acme/private-mp (failed) {authentication required}
    cause: git clone --depth failed: https-auth, exit code 128 -> HTTPS authentication with gitlab.com failed. Make sure that your git credential helper has a valid credential for gitlab.com, for example a personal access token. This extension runs git with terminal prompts and askpass programs turned off, and it tells credential helpers not to prompt. So git can only use a credential that it gets without asking you, such as one that a credential helper already holds. -> git printed: fatal: could not read Username for 'https://gitlab.com': terminal prompts disabled
```

### Failure -- git host HTTP error (ADD-10)

Triggered when a github or url `marketplace add` clones and the git host answers with an HTTP status other than the 401/403 auth challenge and the 404/410 repository-absence answers (ADD-09 keeps those as `{source missing}`): a 5xx, a 408, a 429, or any other status. The reason is `{network error}`, because the host was reached and refused. `{network unreachable}` stays for connection failures, where git got no HTTP answer. The first frame of the cause line names the status and the URL the clone fetched, as `{status} on {url}`, with URL credentials redacted. System git's typed line and `git printed:` with git's own output follow. An HTTP status has no remedy, so no remedy entry shows (D-SG-34). This is the same frame `marketplace update` renders (`update-host-http-error`). The reason and the cause ride a synthetic-child failed row, as in `add-authentication-required`. Pre-name failure: the subject is the user-typed source. Severity `error`; no reload-hint.

<!-- catalog-state: add-host-http-error -->

```text
Some operations have failed.

⊘ https://git.example.com/acme/flaky-mp [user] (failed)
  ⊘ https://git.example.com/acme/flaky-mp (failed) {network error}
    cause: 503 on https://git.example.com/acme/flaky-mp -> git clone --depth failed: network, exit code 128 -> git printed: fatal: unable to access 'https://git.example.com/acme/flaky-mp/': The requested URL returned error: 503
```

### Failure -- commit that no branch or tag holds (D-SG-40)

Triggered when a github or url `marketplace add` has a `ref` that is a full lower-case commit id (40 or 64 characters), and no branch or tag of the repository holds that commit (`MarketplaceCommitRefusedError`, refusal `not-contained`). The add clones the whole history for such a ref, as Claude Code does, and checks the commit out only when a branch or tag holds it. The reason is `{source missing}`, as for a ref the repository does not have. The refusal is the whole cause line, on a synthetic-child failed row, as in `add-authentication-required` (SNM-10). The add records nothing, writes no `claude-plugins.json` entry, and leaves no checkout. Pre-name failure: the subject is the user-typed source. Severity `error`; no reload-hint.

<!-- catalog-state: add-commit-not-contained -->

```text
Some operations have failed.

⊘ https://git.example.com/acme/tools#0123456789abcdef0123456789abcdef01234567 [user] (failed)
  ⊘ https://git.example.com/acme/tools#0123456789abcdef0123456789abcdef01234567 (failed) {source missing}
    cause: This marketplace's ref names commit 0123456789abcdef0123456789abcdef01234567, but no branch or tag of the repository holds that commit. Check the commit id, and check that a branch or tag still holds the commit.
```

### Failure -- commit id that git refuses (D-SG-40)

Triggered when the commit id that a marketplace's `ref` names is in the repository, but git does not point HEAD at it, such as the id of an annotated tag object, or HEAD then reads another value (`MarketplaceCommitRefusedError`, refusal `not-a-commit`). The reason is `{unsupported source}`. The cause line shows the refusal, then, when git refused the step, system git's typed line and `git printed:` with git's own output. A `failed` git command has no remedy, so no remedy entry shows (D-SG-34). The add records nothing, writes no `claude-plugins.json` entry, and leaves no checkout. Pre-name failure: the subject is the user-typed source. Severity `error`; no reload-hint.

<!-- catalog-state: add-commit-refused -->

```text
Some operations have failed.

⊘ https://git.example.com/acme/tools#89abcdef0123456789abcdef0123456789abcdef [user] (failed)
  ⊘ https://git.example.com/acme/tools#89abcdef0123456789abcdef0123456789abcdef (failed) {unsupported source}
    cause: This marketplace's ref names 89abcdef0123456789abcdef0123456789abcdef, but git does not read it as a commit id in this repository. Check that the id has the right length for this repository: 40 characters, or 64. -> git update-ref --no-deref failed: failed, exit code 128 -> git printed: fatal: update_ref failed for ref 'HEAD': cannot update ref 'HEAD': trying to write non-commit object 89abcdef0123456789abcdef0123456789abcdef to branch 'HEAD'
```

### Failure -- reserved name at a commit id (D-SG-40, MKT-01)

Triggered when the manifest of a marketplace whose `ref` is a commit id declares a name that Claude Code reserves for official Anthropic marketplaces (`ReservedMarketplaceNameError`). The official marketplaces follow a branch or tag, so the name is refused even from the `anthropics` organization. The cause line is Claude Code's own sentence, word for word. The reason is `{invalid manifest}`, as for every reserved-name refusal. The header keeps the clone note of the clone the add made (D-SG-22). The add records nothing, writes no `claude-plugins.json` entry, and leaves no checkout. Pre-name failure: the subject is the user-typed source. Severity `error`; no reload-hint.

<!-- catalog-state: add-reserved-name-at-commit -->

```text
Some operations have failed.

⊘ anthropics/claude-plugins-official#0123456789abcdef0123456789abcdef01234567 [user] (failed)
  SSH not configured, cloning via HTTPS: https://github.com/anthropics/claude-plugins-official.git
  ⊘ anthropics/claude-plugins-official#0123456789abcdef0123456789abcdef01234567 (failed) {invalid manifest}
    cause: The name 'claude-plugins-official' is reserved for official Anthropic marketplaces, which follow a branch or tag. Remove `ref`, or use a branch or tag.
```

### Failure -- submodule URL that git refuses (D-SG-38, D-SG-39)

Triggered when a github or url `marketplace add` fetches the submodules that hold its plugins, and git refuses the transport of a submodule URL in the marketplace's `.gitmodules`: a `file://` URL, a path on disk, or an `ext::` command. Git's own protocol rules decide, whatever the user's `GIT_ALLOW_PROTOCOL` says (D-SG-38). The reason is `{unsupported source}`. The cause line holds system git's typed line for the `submodule update` command and `git printed:` with git's own output. The status of a submodule's remote is not a status of the marketplace URL, so the line has no `{status} on {url}` frame, and a refused transport has no remedy entry (D-SG-34). The add records nothing, writes no `claude-plugins.json` entry, and leaves no checkout. Pre-name failure: the subject is the user-typed source. Severity `error`; no reload-hint.

<!-- catalog-state: add-submodule-url-refused -->

```text
Some operations have failed.

⊘ https://git.example.com/acme/tools [user] (failed)
  ⊘ https://git.example.com/acme/tools (failed) {unsupported source}
    cause: git submodule update failed: protocol-refused, exit code 1 -> git printed: Cloning into 'demo'...; fatal: transport 'file' not allowed; Failed to clone 'plugins/demo'. Retry scheduled; Cloning into 'demo'...; fatal: transport 'file' not allowed; Failed to clone 'plugins/demo' a second time, aborting
```

______________________________________________________________________

## `/claude:plugin marketplace info <name>`

The marketplace header and source come first. Git-backed sources can include `last_updated:`. The optional lines that follow are `description:`, `version:`, `owner:`, `allowed_marketplaces:`, `left_out_entries:`, in that order. Description and version each fall back to the corresponding metadata field when the top-level text is absent or displays as blank. Only a positive count of omitted entries appears.

Severity routing: every success state is `info` (no second arg to `ctx.ui.notify`); the two `{marketplace not added}` failure states and the `{invalid manifest}` manifest-failure state route to `error`. No reload-hint fires on any state (info surfaces are read-only per SNM-33).

### Success -- github source with ref, lastUpdatedAt, and description

Triggered by `marketplace info <name> [--scope ...]` against a github-sourced marketplace present in the requested scope, with `autoupdate` enabled, a persisted `lastUpdatedAt` ISO timestamp, and a `marketplace.json` that carries a `description` field. The last line shows the owner. Severity `info`.

<!-- catalog-state: github-single-scope-full -->

```text
● claude-plugins-official [user] <autoupdate>
github: anthropics/claude-plugins-official#main
last_updated: 2026-06-03T00:00:00Z
description: Official Claude plugin marketplace.
owner: Anthropic
```

### Success -- nonempty allowed marketplaces

A nonempty `allowCrossMarketplaceDependenciesOn` array appears as compact JSON in source order. Each entry is one plain line. Duplicate and empty entries remain visible. Severity `info`.

<!-- catalog-state: marketplace-info-allowed-marketplaces -->

```text
● policy-mp [user] <no autoupdate>
path: /home/user/marketplaces/policy-mp
description: Policy marketplace.
owner: Policy team
allowed_marketplaces: ["tools","team"]
```

### Success -- version and owner of the catalog

The `version:` line and the `owner:` line follow the `description:` line. Severity `info`.

<!-- catalog-state: marketplace-info-catalog-fields -->

```text
● tools-mp [user] <no autoupdate>
path: /home/user/marketplaces/tools-mp
description: Tools for formatting.
version: 1.2.0
owner: Acme Inc <tools@acme.example> (https://acme.example/)
```

### Success -- entries left out

The `left_out_entries:` line comes last. Severity `info`.

<!-- catalog-state: marketplace-info-left-out-entries -->

```text
● tools-mp [user] <no autoupdate>
path: /home/user/marketplaces/tools-mp
owner: Acme Inc
left_out_entries: 2 (an entry needs a name with no spaces or control characters)
```

### Success -- github source, minimal (no ref, no lastUpdatedAt, no description)

With no ref, update time or description, the three lines show the header, GitHub source and owner. Severity `info`.

<!-- catalog-state: github-single-scope-minimal -->

```text
● community-mp [user] <no autoupdate>
github: someuser/community-mp
owner: Some User
```

### Success -- url source with ref, lastUpdatedAt, and description

For a git URL with a ref, the five lines show the header, URL with ref, last update, description and owner. Severity `info`.

<!-- catalog-state: url-single-scope-full -->

```text
● acme-mp [user] <autoupdate>
url: https://gitlab.com/acme/mp#main
last_updated: 2026-06-03T00:00:00Z
description: An ACME marketplace hosted on GitLab.
owner: Acme Inc
```

### Success -- url source, minimal (no ref, no lastUpdatedAt, no description)

Triggered against the same url-sourced host whose record carries `autoupdate: false`, no `#<ref>` fragment, no `lastUpdatedAt`, and a `marketplace.json` without a `description`. The last line shows the owner. Severity `info`.

<!-- catalog-state: url-single-scope-minimal -->

```text
● acme-mp [user] <no autoupdate>
url: https://gitlab.com/acme/mp
owner: Acme Inc
```

### Success -- path source, minimal

The three lines show the header, local path and owner. Path sources omit `last_updated:` (D-76-10). Severity `info`.

<!-- catalog-state: path-single-scope -->

```text
● local-mp [project] <no autoupdate>
path: /home/user/marketplaces/local-mp
owner: Local team
```

### Success -- path source with description

The four lines show the header, local path, description and owner. Severity `info`.

<!-- catalog-state: path-single-scope-with-description -->

```text
● dev-mp [user] <autoupdate>
path: /home/user/src/dev-mp
description: Local development marketplace; experimental plugins.
owner: Dev team
```

### Multi-scope fan-out -- both scopes hold the marketplace name

Triggered by `marketplace info <name>` with NO `--scope` filter when the requested marketplace name is present in BOTH the project scope AND the user scope (INFO-03). The orchestrator emits a `MarketplaceInfoCascadeMessage` whose `blocks` array carries the per-scope `MarketplaceInfoMessage` payloads in project-first order (matches the existing list-surface row-order policy via MSG-GR-3 and the `compareByNameThenScope` project-before-user tie-break). The renderer joins per-block bodies with `\n\n` (one blank line). Each block is byte-identical to what the same payload would produce as a standalone `marketplace-info` render -- the wrapper does not add any per-block decoration. If one scope's manifest is invalid, the command instead emits the existing standalone `plugin-info` failed row for that scope and the healthy `marketplace-info` result for the other scope, still in project-first order. Severity `info` when both blocks succeed; mixed results retain each standalone result's severity.

<!-- catalog-state: both-scopes-fan-out -->

```text
● my-mp [project] <autoupdate>
path: /repo/path/my-mp
owner: My team

● my-mp [user] <no autoupdate>
github: someuser/my-mp
owner: My team
```

### Failure -- schema-invalid `marketplace.json` (`{invalid manifest}`)

Triggered when `marketplace info <name> [--scope ...]` reads a present-but-schema-invalid `marketplace.json` (a typed `InvalidMarketplaceManifestError` with NO `SyntaxError` cause -- the JSON parsed but failed validation). The read surface now classifies this as `{invalid manifest}` for parity with the `marketplace add` write path's `classifyAddError` (D-48-B / IN-02 close), instead of the former generic `{unreadable}` fallback -- the same on-disk condition surfaces the same truthful reason across read and write. The orchestrator emits the `buildManifestFailureMessage` `PluginInfoMessage` with `plugin.status: "failed"` + `reasons: ["invalid manifest"]` + `componentsResolved: false` on the marketplace subject; the renderer composes the marketplace header at column 0 (carrying the `<no autoupdate>` marker for a record with `autoupdate: false`), the failed row at 2-space indent, and the `components: not resolved` marker at 4-space indent (the manifest never parsed, so no component set could be resolved). The failed row carries NO `[scope]` bracket because `plugin.scope` equals the marketplace scope (the renderer's orphan-fold rule suppresses the bracket). A malformed-JSON manifest still reads `{unparseable}` -- that arm is preserved. Two-block form: the `A plugin operation has failed.` summary (the failed row is a PLUGIN subject, GRAM-02) on the host `Error:` label line, then the multi-line detail block (header + failed row + `components: not resolved`) as its own block (GRAM-01). Severity `error`; no reload-hint (info surfaces are read-only per SNM-33).

<!-- catalog-state: manifest-invalid -->

```text
A plugin operation has failed.

● bad-mp [user] <no autoupdate>
  ⊘ bad-mp (failed) {invalid manifest}
    components: not resolved
```

### Failure -- absent from both scopes

Triggered when `marketplace info <name>` (no `--scope` filter) is invoked against a marketplace name that is NOT present in EITHER scope. The orchestrator emits the standalone `MarketplaceNotAddedMessage` variant (`kind: "marketplace-not-added"`) with `scope` OMITTED (because the marketplace is in neither scope -- emitting a `[user]` or `[project]` bracket would be misleading). The renderer's bracket short-circuit suppresses the `[scope]` token, leaving the bare `⊘ <name> (failed) {marketplace not added}` row at column 0. Distinct from `scope-mismatch-not-added` below: this state has NO scope bracket because the marketplace is in neither scope; the scope-mismatch state DOES have a bracket because the user asked for a specific scope. Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the bare detail row as its own block (GRAM-01 / GRAM-02). Severity `error`; no reload-hint.

<!-- catalog-state: absent-from-both -->

```text
A marketplace operation has failed.

⊘ ghost-mp (failed) {marketplace not added}
```

### Failure -- `--scope` mismatch (`{marketplace not added to <scope> scope}`)

Surfaced when `marketplace info <name> --scope <wrong-scope>` is invoked against a marketplace present only in the OTHER scope (e.g., requesting `--scope user` when `my-mp` lives only in `project`). The standalone `MarketplaceNotAddedMessage` variant (`kind: "marketplace-not-added"`) distinguishes this from a truly-absent marketplace name and uniquely identifies the scope-mismatch surface. The renderer emits a bare row at column 0 (no marketplace header above it -- the marketplace IS the thing that is not added in the requested scope). The `[user]` bracket and `{marketplace not added to user scope}` reason name the requested scope that missed; requesting the missing project scope correspondingly renders `[project]` and `{marketplace not added to project scope}`. The `absent-from-both` state above omits the bracket and keeps the unqualified reason because the marketplace is in NEITHER scope. Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the bare detail row as its own block (GRAM-01 / GRAM-02). Severity `error`; no reload-hint (info surfaces are read-only per SNM-33).

<!-- catalog-state: scope-mismatch-not-added -->

```text
A marketplace operation has failed.

⊘ my-mp [user] (failed) {marketplace not added to user scope}
```

______________________________________________________________________

## `/claude:plugin info <plugin>@<marketplace>`

Read-only detail surface. Renders the install-cascade always-marketplace-header form (mirrors `install`'s shape per INFO-02) with a per-plugin row at 2-space indent, optional description block hard-wrapped at col 4 / 66-col text width, display lines, an optional clone note, then either per-kind component lists (sorted: `agents`, `commands`, `mcp`, `skills`, `workflows`) followed by an optional `requires:` line (ADET-01) and an optional `dependencies:` line and an optional `options:` line (D-PO3-06), OR the `components: not resolved` marker (INFO-05), itself followed by the same optional `dependencies:` line on the cold git-source row (D-01-32). INFO-02 + INFO-05 + INFO-07 lock the full state set below.

Severity routing: every success state (installed / available / unavailable / installed-both-scopes / state-only-installed-both-scopes / state-only-installed / state-only-partially-installed / state-only-disabled-with-components / installed-with-missing-companion / installed-with-every-companion / partially-installed-with-mcp-status / installed-with-mcp-pending-approval / installed-with-mcp-not-loaded / installed-both-scopes-mcp-overridden / installed-with-options) is `info` severity (no second arg to `ctx.ui.notify`); the `state-only-fetch-skipped` and `disabled-fetch-skipped` notes are the two `warning` states on this surface (the user asked for a fetch and the command did not do it); the three `(failed)` states (`{marketplace not added}` missing-marketplace, `{marketplace not added}` --scope mismatch, `{not in manifest}` missing-plugin with NO installation record) route to `error`. No reload-hint fires on any state (info surfaces are read-only per SNM-33).

Component lines (RMV-04, INFO-11, closed-catalog amendment): an installed row of any source kind takes its component lines from the installation record, not from the plugin's current files. So the lines show what the install put in place, also after the plugin's files change. They use the Pi-generated installed names: `<plugin>-<skill>` for skills, `<plugin>:<command>` for commands, and `pi-claude-marketplace-<plugin>-<agent>` for agents (D-96-01). The `hooks:` block, the `mcp:` line with its unset variables, the `requires:` line, and the `options:` line come from the record too. The status and the reasons come from the record as well, as `list` shows them, so a change to the plugin's files changes neither; a failure to read the plugin's files adds its reason after the record's. Notes about the plugin's current files follow the component lines. A plugin that is not installed shows the source names from its files. The example blocks below show the layout of each state; their component names are only examples.

Display lines (D-CPL5-05, closed-catalog amendment): after the description come `display name:`, `author:`, `homepage:`, `repository:`, `license:`, `keywords:`, `category:` and `tags:`, in that order. Only the description wraps. Missing values have no line. The terminal omits a display name equal to the plugin name. JSON keeps it. Each field takes the catalog entry first, then the offered copy's local `plugin.json`. Blank text, empty lists and fields of the wrong type in the file count as absent. Only the entry supplies category and tags. If the offered copy is off disk, the entry is invalid or the catalog dropped the plugin, the installed copy supplies the file. An unreadable file in the offered copy stops the search. This lookup stays offline. An explicit `--fetch` can supply a new copy for display while dependencies keep their earlier answer.

Pi strips escape sequences, flattens controls and line breaks, and limits each text to 4,096 code points. Lists keep whole items within that limit. Links must use HTTP or HTTPS without a username or password. Pi omits longer links and authors whose names become empty. When component names use a different prefix, `component prefix:` comes first in the resolved component block.

Options line (D-PO3-06, closed-catalog amendment): the block of a plugin that declares options has one `options:` line at 4-space indent, after the `dependencies:` line and before the first `note:` line. It names each option in the order of the declaration, with its state in brackets. For an installed plugin, the options come from the installation record. For a plugin that is not installed, they come from its files, and a value that you saved before counts. The words are those of the list that `configure` shows (see [Plugin options](#plugin-options-d-po3-05)): `required` or `optional`, then `sensitive` for a sensitive option, then `set`, `not set`, or `not usable`. When the saved values cannot be read, the reason stands in place of the state. The line shows no saved value and no default, and `set` stands for a sensitive option too. A plugin without options has no such line, and neither has a plugin whose files are not read (`components: not resolved`) or a record whose options do not parse (D-PG10-25). The line does not wrap, and it does not change the severity.

Fields with no effect (D-CPL5-10, closed-catalog amendment): the last note of `info` names unused top-level fields of the same `plugin.json` that supplies the display fields. The offered copy takes precedence, including after `--fetch`. When no offered copy is present, the installed copy counts. A failed row or a row without a readable manifest has no such note. The note skips fields the plugin uses, fields another line explains, and fields Claude Code accepts silently, including directory metadata. It names `settings` when the object has no usable `agent` or `subagentStatusLine`, and `binaries` outside Anthropic's marketplaces. It shows up to ten names in file order, each on one line with at most 40 characters. Empty names do not count. Extra names appear as `, and 2 more` for two more fields. For one field the note reads `plugin.json has a field that has no effect here: logo`. Reasons and severity stay the same.

Shared workflow folder note (WISO-05, D-SI-02, closed-catalog amendment): the block of an enabled project plugin that has workflows ends its record notes with one `note:` line while this project's `.pi/workflows` folder is your user workflow folder. The line reads `workflows show in every project: this project's .pi/workflows folder is your user workflow folder. To fix it, uninstall the plugin at project scope and install it at user scope.` When the extension cannot tell whether the two are one folder, the line starts with `workflows may show in every project: it is not clear whether this project's .pi/workflows folder is your user workflow folder.` and gives the same fix. The line comes from the installation record, so it also shows for a plugin that the marketplace no longer lists. A user-scope, disabled, or not installed plugin never shows it. It does not change the severity.

Agent grant note (D-PO5-04, closed-catalog amendment): the block of an enabled plugin has one `note:` line for each server whose tools one of its agents does not get as it asks, because the server runs without an entry. The line names the agent, as in `agent "demo:runner"`, and goes on with the words of the notice after the scope: `does not get these tools of the server "<server>": <tools>.` or `does not get the server "<server>", because the agent denies one or more of its tools.`, the reason, and the agent override to write. See [MCP tools of an agent left out](#mcp-tools-of-an-agent-left-out-d-po5-04). The lines come from the agents index of the block's scope, so they say what the agent files hold now, and they stand before the shared workflow folder note. When the index cannot be read, the block has no such line. It does not change the severity.

Companion line (ADET-01, closed-catalog amendment): a resolved row whose components need a companion shows a `requires: <list>` line at 4-space indent. Agents need `pi-subagents`, MCP servers need the implementation that runs every server (`mcp` for either, `pi-mcp-adapter`, or `builtin mcp`), and workflows need `pi-dynamic-workflows`. These names are the same names that the `{requires <name>}` markers on `install` and `list` use. The line sits after the per-kind component lines and before the `dependencies:` line, and the `options:` and `note:` lines follow `dependencies:`. The companions are sorted by name (so `builtin mcp` and `mcp` come before the `pi-` names), and each one shows at most once. A companion that the soft-dependency probe does not find loaded carries a `(missing)` tag after its name. The MCP entry carries the tag exactly when the row's D-MB-07 marker would show. A plugin whose every server both implementations block gets no MCP entry. The line does not show when no component needs a companion, and it never shows on a `components: not resolved` row. It still shows on a `(disabled)` row, because a disabled record keeps its component inventory (ENBL-18): the line states what the plugin needs, and not whether its runtime is running. The plugin row carries no `{requires ...}` brace, and the `(missing)` tag does not change the severity of any state. The info command takes the probe and stamps the entries on the row; the renderer only formats them.

MCP server name (ANAME-01, D-MSN-01, closed-catalog amendment): the `mcp:` line shows each server under the name that the active MCP implementation registers it under. Under pi-mcp-adapter, that name is the server's key in `mcp-adapter.json`, `plugin_<plugin>_<server>_`. Under Pi's built-in MCP, it is the registered name, `plugin_<plugin>_<server>`, with no `_` at the end. In both names, each character of the plugin name and of the server name that is not a letter, a digit, `_`, or `-` becomes `_`. With no MCP implementation active, the line shows the name Claude Code gives the server, `plugin:<plugin>:<server>`. Every server on the line uses the same form: a written server, a server that a partial install leaves out, and a server of a plugin that is not installed. The servers stay in the order of their Claude Code names under every implementation. In the JSON output, `name` always holds the Claude Code name, and `registeredName` holds the implementation's name (`docs/json-output.md`).

MCP server status (ASTAT-01, ASTAT-02, closed-catalog amendment): on an `(installed)` or `(partially-installed)` row, each MCP server that the installation record lists as written shows the state that the active MCP implementation reports for it. The state is the first item inside the server's parentheses. The `unset` and `withheld` lists follow it after a semicolon (D-06-03). With no MCP implementation active, every such server shows `status unknown`. Under pi-mcp-adapter, info reads the last snapshot that pi-mcp-adapter published on its `pi-mcp-adapter/status/v1` event channel. It never imports the adapter, never asks it for a snapshot and never connects a server. The state uses Claude Code's words (D-06-01):

| pi-mcp-adapter status                                       | Shown text                      |
| ----------------------------------------------------------- | ------------------------------- |
| `connected`                                                 | `connected`                     |
| `cached`                                                    | `cached, connects on first use` |
| `needs-auth`                                                | `needs authentication`          |
| `blocked`                                                   | `pending approval`              |
| `disabled`                                                  | `disabled`                      |
| `not-connected`                                             | `not connected`                 |
| `failed`                                                    | `failed`                        |
| no usable snapshot, or a status this release does not know  | `status unknown`                |
| a usable snapshot that does not list the server             | `not loaded`                    |
| a user row's server that the project scope's entry replaces | `overridden by project scope`   |

`cached, connects on first use` and `not connected` are the resting states of a lazy or lazy-keep-alive server that has not connected yet. They are not failures. `failed` shows only while the adapter holds the server in its failure backoff. Claude Code's status text says `not connected` for a failed server. Here `failed` takes the word from Claude Code's `/mcp` panel, because the adapter keeps a failure apart from a server it never discovered (D-06-01). The cached state uses a comma, because a second pair of parentheses inside the server's parentheses would read badly (D-06-02). `pending approval` covers all three project-trust block reasons: the project is not trusted, approval is required, or approval was denied. The adapter's own panel shows which one (D-06-04). `status unknown` means that no MCP implementation is active, or that pi-mcp-adapter has not published in this session, last sent its empty session-start or shutdown snapshot, or sent a malformed snapshot or one of a newer version. pi-mcp-adapter 5.2.0 sends an empty snapshot at every session start. In a session where every server is lazy or lazy-keep-alive, no server comes from a project file and every tool list is cached, it sends nothing more until the first MCP use (a tool call, `/mcp` or `/mcp-adapter`). So `status unknown` is the normal reading in such a session until the first MCP use (D-06-06, D-06-06a). `not loaded` shows for a plugin installed in this session that the adapter has not read yet (a `/reload` loads it). `(disabled)` rows (ENBL-08), not-installed rows, left-out servers, servers that the installation record does not list, and `components: not resolved` rows show no state (D-06-08). The state never changes the severity, and info adds no remedy, tool count, failure age or block reason (D-06-04, D-06-05, D-06-10). The info command stamps the state on each server; the renderer only formats it.

Under Pi's built-in MCP, info reads the state from the servers and tools that Pi lists when info runs (P2-DC-10). The server's name in Pi is its registered name, `plugin_<plugin>_<server>`. Info connects no server. The checks run in the order of the table, and the first one that matches gives the state:

| Pi's built-in MCP state                                                                          | Shown text                    |
| ------------------------------------------------------------------------------------------------ | ----------------------------- |
| a project row while Pi does not trust the project                                                | `project not trusted`         |
| a server in an `mcp.json` file has the server's name after each `-` becomes `_`                  | `overridden by mcp.json`      |
| a user row's server that this extension registers from the trusted project's record in its place | `overridden by project scope` |
| Pi's MCP registry or tool list cannot be read when info runs                                     | `status unknown`              |
| a registered server with a tool in its namespace that is not hidden                              | `connected`                   |
| a registered server whose every tool is hidden                                                   | `disabled`                    |
| a registered server with no tool yet                                                             | `not connected`               |
| a server that Pi does not list as registered                                                     | `not loaded`                  |

`project not trusted` shows because this extension registers no project server while Pi does not trust the project (D-MB-09). The `mcp.json` files are the user's file and, while Pi trusts the project, the project's `.pi/mcp.json`. Pi runs the `mcp.json` server in place of the plugin server. `disabled` means that the user turned the server off for this session in Pi's `/mcp` manager. `not connected` covers a server that is still connecting, failed, waits for a sign-in, or offers no tool. Info does not tell these apart. Not built yet (`mcp.behavior.failed-server-is-named`). `status unknown` shows when Pi's MCP registry or tool list cannot be read when info runs, for example because a tool that another extension registered cannot be read. Info still shows the plugin, and the reason goes to the debug log (BLT-05). `not loaded` shows when Pi refused the registration, when the plugin was installed, enabled, or updated after the session started (a `/reload` loads it), or when another installation record of this extension holds the same registered name. It also shows when this extension does not register the server because a variable in its `command` or `args` resolves to a value that starts with `~` (BLT-02). No example block below shows a built-in state, because the render is the same: only the state text differs, and the server's name, which has no `_` at the end (D-MSN-01).

### Success -- installed single scope

Triggered by `plugin info <plugin>@<marketplace> --scope user` against an installed plugin in the user scope. The component lines are the ones the installation record holds (RMV-04). Body: marketplace header at column 0 with `<autoupdate>` marker; plugin row at 2-space indent (status glyph `●` + name + `v<version>` + `(installed)`); description at 4-space indent (hard-wrapped via `wrapDescription(text, 4, 66)`); per-kind component lines at 4-space indent in the fixed `agents, commands, mcp, skills` order (alphabetical kind order; alphabetical within each kind). Severity `info`; no reload-hint.

<!-- catalog-state: installed-single-scope -->

```text
● claude-plugins-official [user] <autoupdate>
  ● commit-commands v1.2.0 (installed)
    Helpful git commit commands for everyday use.
    agents: review-bot
    commands: c1, c2
    skills: commit-summary
    requires: pi-subagents
```

### Installed plugin with a different component prefix

<!-- catalog-state: installed-with-component-prefix -->

```text
● tools [user] <no autoupdate>
  ● alpha v1.0.0 (installed)
    component prefix: kit
    skills: kit-alpha-skill
```

### Success -- installed single scope with dependencies

Same as above but with a `dependencies: <plugin>@<marketplace>, ...` line emitted LAST (after every per-kind component line) per INFO-02. A plugin that is not installed shows the line as `(available)` and as `(partially-available)`, because the consent to `--partial` covers its dependencies too. An `(unavailable)` plugin does not show it. The first `--fetch` of a git plugin that is not downloaded yet shows only the dependencies that the marketplace entry names. PI-13 keeps the field opaque at the manifest layer; when it contains an array of `<plugin>@<marketplace>` strings the orchestrator passes them through (sorted alphabetically). Severity `info`.

<!-- catalog-state: installed-single-scope-with-dependencies -->

```text
● claude-plugins-official [user] <autoupdate>
  ● commit-commands v1.2.0 (installed)
    Helpful git commit commands for everyday use.
    agents: review-bot
    commands: c1, c2
    skills: commit-summary
    requires: pi-subagents
    dependencies: helper@utils-mp
```

### Success -- installed with workflows (WFLW-04)

The plugin ships workflow scripts. The `workflows:` line shows them LAST among the per-kind component lines, before any `dependencies:` line, which keeps the alphabetical kind order the other lines follow. Each entry is the generated command name, `<plugin>:<name>`, and not the script's file name. The line shows every ADMITTED script. Thus it shows a script that declares its own `meta.name`, and it also shows a script that has no readable name and takes its name from the file stem, because the install writes a saved-workflow file for both. A script that the command skips or refuses does not show on this line; its own advisory line reports it instead. If no script is admitted, the `workflows:` line does not show at all. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: installed-with-workflows -->

```text
● claude-plugins-official [user] <autoupdate>
  ● commit-commands v1.2.0 (installed)
    Helpful git commit commands for everyday use.
    agents: review-bot
    commands: c1, c2
    skills: commit-summary
    workflows: commit-commands:changelog, commit-commands:release
    requires: pi-dynamic-workflows, pi-subagents
```

### Success -- a workflow script that will not install (WR-09)

The plugin ships a workflow script that the command will not admit. The row shows a `note:` line for that script, after every component line and after any `dependencies:` line, one line per affected script, in the order the scan found them. The wording is in the FUTURE tense, because this surface writes nothing: it states what WOULD happen at install time, and it pairs one-for-one with the past-tense wording that the install surface shows for the same condition. The line names the script and the directory that holds it, and then it gives the reason. The directory shows as its name alone and never as a full path, so the row does not disclose where the user's home directory is (NFR-9) and its bytes do not change from one machine to another. A `note:` line does not change the severity of the row: it is a statement about one file, and not a failure of the read. If every script is admitted, no `note:` line shows. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: installed-with-workflow-preview-note -->

```text
● claude-plugins-official [user] <autoupdate>
  ● commit-commands v1.2.0 (installed)
    Helpful git commit commands for everyday use.
    skills: commit-summary
    workflows: commit-commands:changelog
    requires: pi-dynamic-workflows
    note: workflow script "roll.js" in "workflows" will be refused: roll.js calls `Math.random`, which the workflow engine refuses as nondeterministic
```

### Success -- a workflow script the engine will refuse to run (WGATE-01)

The plugin ships a workflow script that the command installs and that the host workflow engine will then refuse to run. The script is admitted, so its command name shows on the `workflows:` line like any other; the `note:` line for it names the script, the directory that holds it, and the engine check that will refuse it, so the author can fix the script before they install it. The wording is in the FUTURE tense, because this surface writes nothing: it states what WOULD happen. The directory shows as its name alone and never as a full path, so the row does not disclose where the user's home directory is (NFR-9) and its bytes do not change from one machine to another. A `note:` line does not change the severity of the row: it is a statement about one file, and not a failure of the read. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: installed-with-workflow-gate-note -->

```text
● claude-plugins-official [user] <autoupdate>
  ● commit-commands v1.2.0 (installed)
    Helpful git commit commands for everyday use.
    skills: commit-summary
    workflows: commit-commands:changelog, commit-commands:greet
    requires: pi-dynamic-workflows
    note: workflow script "greet.js" in "workflows" would be installed but the engine will refuse to run it: the engine refuses at its check 9 -- `meta.description` must be a non-empty string, and `meta.model` (a string) and `meta.phases` (an array of objects each carrying a string `title`) must match those shapes wherever they are declared
```

### Success -- a workflow script that runs an agent type the plugin does not install (PG-WF-02)

The plugin ships a workflow script that runs an agent type in the plugin's own namespace, and the plugin does not install that agent type. The row shows one `note:` line for each pair of a script and an agent type the plugin does not install, after every component line and after any `dependencies:` line. The line is the text the install diagnostic shows for the same script: install, update, and `info` print the same words. The line names the script, the directory that holds it, and the agent type, and then it says that the workflow engine runs a default agent in its place, where Claude Code fails the step. The directory shows as its name alone and never as a full path, so the row does not disclose where the user's home directory is (NFR-9) and its bytes do not change from one machine to another. One script gets at most five such lines; after them, one count line gives the number of the other agent types that the script runs and the plugin does not install. An agent type longer than 128 characters is counted and not printed. When no missing-agent note of the script comes before the count line, every type it counts was too long, so it says so and says what the engine does in its place. A note about an agent that restricts its tools may still come before it. The header of the install and update diagnostic counts lines, and not scripts or agent types: each note and the count line count as one declared component with a note, so a script with seven such agent types reads "6 declared components have notes". A `note:` line does not change the severity of the row: it is a statement about one file, and not a failure of the read. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: installed-with-workflow-missing-agent-note -->

```text
● claude-plugins-official [user] <autoupdate>
  ● commit-commands v1.2.0 (installed)
    Helpful git commit commands for everyday use.
    skills: commit-summary
    workflows: commit-commands:changelog
    requires: pi-dynamic-workflows
    note: workflow script "changelog.js" in "workflows" runs agent type "commit-commands:reviewer", which this plugin does not install; the workflow engine runs a default agent in its place, where Claude Code fails the step
```

### Info -- a hook Claude Code does not run on its event (D-RG1-02)

The plugin is not installed, and its hooks file declares a hook whose handler type Claude Code does not run on that hook's event. The row shows one `note:` line for each such hook, after every component line, in the order the hooks file declares them. The line names the event, the matcher when the hook has one, the handler type, and the cause. The wording is in the future tense, because the hook is never staged. No hook of this plugin runs, so the `hooks:` line lists each event that the hooks file declares, as `info` does for every plugin that stages no hooks file. A `note:` line adds no reason and no reload hint, and the row stays severity `info`. `info` reads only the plugin's own files to find these hooks, so it uses no network.

<!-- catalog-state: available-with-hook-type-mismatch-note -->

```text
● community-mp [user] <no autoupdate>
  ○ session-helper v0.5.0 (available)
    Greets each new session.
    hooks:
      SessionStart
    skills: greet
    note: hook on SessionStart of type "prompt" will not run: Claude Code does not run prompt hooks on SessionStart
    note: hook on SessionStart (matcher "startup") of type "prompt" will not run: Claude Code does not run prompt hooks on SessionStart
```

While Pi's built-in MCP is active, a plugin with an `mcp_tool` hook, in its own hooks or in a skill, gets one more line, however many such hooks it has: `note: mcp_tool hooks do not run: Pi's built-in MCP has no call for an extension`. It shows for a plugin that is not installed and for an installed one, but not for a disabled one. Under pi-mcp-adapter and with no MCP implementation, the line does not show (D-RG14-04).

A plugin with an `http` hook, in its own hooks or in a skill, shows `note: HTTP hook hosts: <host>, …` as the last of its notes about hooks, with each host once and in alphabetical order (`extensions/pi-claude-marketplace/orchestrators/plugin/info.ts`, locked by `test/orchestrators/plugin/info.test.ts` and `features/hook/http-info.feature`).

### Info -- a PostModelSwitch matcher that matches no Claude Code model name (D-RG3-02)

The plugin is not installed, and its hooks file declares a `PostModelSwitch` hook under a matcher that matches no Claude Code model name, such as `opus`. The hook is staged, so the `hooks:` line lists its event. It runs only for a model that Claude Code has no name for. The row shows one `note:` line for each distinct matcher, however many hooks its group holds, after the hook type mismatch notes. A `Notification` hook under a matcher that cannot match `idle_prompt`, such as `permission_prompt`, gets a note of the same kind, which reads `hook on Notification (matcher "permission_prompt") does not match idle_prompt, the one notification type that Pi raises: it never runs` (D-RG9-03). The row shows one note for each distinct event and matcher, the `PostModelSwitch` notes first. A `note:` line adds no reason and no reload hint, and the row stays severity `info`. `info` reads only the plugin's own files to find these matchers, so it uses no network.

<!-- catalog-state: available-with-hook-matcher-mismatch-note -->

```text
● community-mp [user] <no autoupdate>
  ○ model-watch v0.5.0 (available)
    Logs each model switch.
    hooks:
      PostModelSwitch
    note: hook on PostModelSwitch (matcher "opus") matches no Claude Code model name: it runs only for a model that Claude Code has no name for
```

### Info -- a hooks source Claude Code refuses (D-RG2-02)

The plugin is not installed, and one of its hooks sources is refused: a file that the `hooks` field of its `plugin.json` names and that does not exist, has no `hooks` wrapper, or lies outside the plugin; an inline object of that field or of the marketplace entry that fails the hook schema; or a `hooks/hooks.json` that is not valid JSON or fails the hook schema. So the plugin is not installable, and the row shows `(unavailable)` with the `{unsupported hooks}` reason. The first `note:` line gives the reason, and it names the source. A path shows as the manifest writes it, and an absolute path shows as its last segment, so the row does not disclose a path of the machine. A reason about a file that a path names starts with that path, as in `./extra/hooks.json: Stop: must be array`. A control or format character of the plugin's text, such as a line break in a path or an event name, shows escaped, as `\u{a}`, so the note stays one line. An inline object shows as Claude Code names it: `hooks.<index>` for an element of the manifest array, `hooks` for a lone manifest object, and `marketplace entry hooks` for the entry's object, followed by the failed place, as in `hooks.1.SessionStart: must be array`. A `hooks/hooks.json` reason starts with `hooks.json`. Any other `note:` line comes after it. A `note:` line adds no reason and no reload hint, and the row stays severity `info`. `info` reads only the plugin's own files, so it uses no network.

<!-- catalog-state: unavailable-with-hooks-source-note -->

```text
● community-mp [user] <no autoupdate>
  ⊘ hook-kit v1.0.0 (unavailable) {unsupported hooks}
    Adds a guard to each prompt.
    skills: guard
    note: Path not found: ./extra/hooks.json (hooks)
```

### Info -- a marketplace entry hooks form this extension does not load (D-CF5-20)

The plugin is not installed, and its marketplace entry gives `hooks` as a file path or an array. Claude Code loads an entry's `hooks` only as an inline object that maps event names to matcher arrays, so this extension reads no file that the entry names. The plugin's other components still install, so the row shows `(partially-available)` with the `{unsupported hooks}` reason, and `--partial` installs the rest, including the hooks of the plugin's own `hooks/hooks.json` and `plugin.json`. The `note:` line gives Claude Code's sentence, which names the forms an entry accepts. It comes after the workflow notes and before the hook type notes. A `note:` line adds no reason and no reload hint, and the row stays severity `info`. `info` reads only the plugin's own files, so it uses no network.

<!-- catalog-state: partially-available-with-entry-hooks-form-note -->

```text
● community-mp [user] <no autoupdate>
  ⊖ hook-kit v1.0.0 (partially-available) {unsupported hooks}
    Adds a guard to each prompt.
    skills: guard
    note: hooks: the file-path and array forms are not yet supported in a marketplace entry. Define hooks in the plugin's own hooks/hooks.json (or its plugin.json), or inline them here as an object mapping hook event names to matcher arrays.
```

### Info -- a marketplace entry hooks form on a plugin with nothing else to install (D-CF5-20, D-NSC-01)

The plugin is not installed, its marketplace entry gives `hooks` as a file path or an array, and the plugin has no other component that Pi installs. This extension reads no file that the entry names, so the plugin has nothing to install. The row shows `(unavailable)` with the `{unsupported hooks}` reason, and `--partial` does not help (D-NSC-01). The `note:` line gives Claude Code's sentence, which names the forms an entry accepts. A `note:` line adds no reason and no reload hint, and the row stays severity `info`. `info` reads only the plugin's own files, so it uses no network.

<!-- catalog-state: unavailable-with-entry-hooks-form-note -->

```text
● community-mp [user] <no autoupdate>
  ⊘ hook-kit v1.0.0 (unavailable) {unsupported hooks}
    Adds a guard to each prompt.
    note: hooks: the file-path and array forms are not yet supported in a marketplace entry. Define hooks in the plugin's own hooks/hooks.json (or its plugin.json), or inline them here as an object mapping hook event names to matcher arrays.
```

### Info -- a marketplace entry that conflicts with plugin.json (D-RG2-03)

The plugin is not installed. Its marketplace entry sets `strict: false` and holds one of the keys `hooks`, `commands`, `agents`, `skills`, `outputStyles`, or `themes`, and the plugin also has a `plugin.json`. Claude Code refuses such a plugin, whatever value the entry gives the key, so no component of it installs and no hook of it runs. The row shows `(unavailable)` with the `{invalid manifest}` reason. The `note:` line gives Claude Code's sentence with the plugin's name. A `note:` line adds no reason and no reload hint, and the row stays severity `info`. `info` reads only the marketplace's catalog and the plugin's own files, so it uses no network.

<!-- catalog-state: unavailable-with-conflicting-manifests-note -->

```text
● community-mp [user] <no autoupdate>
  ⊘ hook-kit v1.0.0 (unavailable) {invalid manifest}
    Adds a guard to each prompt.
    skills: guard
    note: Plugin hook-kit has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location.
```

### Info -- fields of plugin.json that have no effect (D-CPL5-10)

<!-- catalog-state: available-with-no-effect-fields-note -->

```text
● community-mp [user] <no autoupdate>
  ○ lint-kit v0.5.0 (available)
    Checks the style of each file.
    skills: lint
    note: plugin.json has fields that have no effect here: category, logo, scripts
```

### Info -- a marketplace entry that is refused (D-CPL5-08)

A field of the plugin's entry has a wrong type. Of such an entry only the name counts, so the row has no version and no description, and no component is resolved. The `note:` line names the field and the rule. The reason is `{invalid manifest}`, also for a wrong `source`. A plugin that is installed keeps its installed row with the components of its record, and shows the same reason and the same note.

<!-- catalog-state: unavailable-with-refused-marketplace-entry-note -->

```text
● community-mp [user] <no autoupdate>
  ⊘ hook-kit (unavailable) {invalid manifest}
    components: not resolved
    note: malformed marketplace entry: strict: must be boolean
```

### Info -- a plugin.json with a refused name (D-CPL5-02)

The plugin is not installed, and the `name` in its `plugin.json` breaks a rule of Claude Code. The `note:` line names the rule and the code point of the character, and never the name. The name, the version, and the description of the row come from the catalog entry, and the components are those that the plugin's folder holds. An installed plugin whose new `plugin.json` has a refused name keeps its installed row, with the same note and no reason.

<!-- catalog-state: unavailable-with-refused-plugin-json-name-note -->

```text
● community-mp [user] <no autoupdate>
  ⊘ hook-kit v1.0.0 (unavailable) {invalid manifest}
    Adds a guard to each prompt.
    skills: guard
    note: refused plugin.json name: must not contain a space, a control character, or a direction character (U+202E)
```

### Info -- a plugin.json with a syntax error (D-CPL5-08)

The plugin is not installed, and its `plugin.json` is not valid JSON. The reason is `{unparseable}`. The `note:` line holds no text of the file.

<!-- catalog-state: unavailable-with-unparseable-plugin-json-note -->

```text
● community-mp [user] <no autoupdate>
  ⊘ hook-kit v1.0.0 (unavailable) {unparseable}
    Adds a guard to each prompt.
    skills: guard
    note: plugin.json is not valid JSON
```

### Success -- installed single scope with dependency constraints

Same as above, but each dependency carries the constraint its manifest declared, in one parenthetical after the address (D-01-30). A version range renders bare, because a range is self-evidently a version. A sha renders labelled and short-formed to seven characters, because a 40-hex string is not. When an element declares both, the version comes first and a comma separates them inside the one parenthetical. An element that declares neither renders the bare address, as the state above shows. The line is ordered by dependency name, not by the rendered string (D-01-04). Severity `info`.

<!-- catalog-state: installed-single-scope-with-dependency-constraints -->

```text
● claude-plugins-official [user] <autoupdate>
  ● commit-commands v1.2.0 (installed)
    Helpful git commit commands for everyday use.
    agents: review-bot
    commands: c1, c2
    skills: commit-summary
    requires: pi-subagents
    dependencies: both@utils-mp (^2.0.0, sha def5678), helper@utils-mp (^1.0.0), pinned@utils-mp (sha abc1234)
```

### Success -- a companion the plugin needs is missing (ADET-01)

The plugin has agents and MCP servers, so it needs two companions: pi-subagents runs its agents, and either MCP implementation runs its stdio `github` server, so the line names `mcp`. The `requires:` line names both, sorted by name. The probe finds pi-subagents loaded and finds no MCP implementation: pi-mcp-adapter is absent, and the user's Pi settings turn off Pi's built-in MCP. So only `mcp` carries the `(missing)` tag. The tag does not change the severity. With no MCP implementation, the line shows the `github` server by its Claude Code name (D-MSN-01), and the server's state is `status unknown`. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: installed-with-missing-companion -->

```text
● claude-plugins-official [user] <autoupdate>
  ● commit-commands v1.2.0 (installed)
    Helpful git commit commands for everyday use.
    agents: review-bot
    mcp: plugin:commit-commands:github (status unknown)
    requires: mcp (missing), pi-subagents
```

### Success -- every companion, one of them missing (ADET-01)

The plugin has agents, MCP servers and workflow scripts, so it needs all three companions. Either MCP implementation runs its stdio `github` server, so the line names `mcp`. The `requires:` line lists them in name order: mcp, pi-dynamic-workflows, pi-subagents. The probe finds pi-subagents and an MCP implementation, pi-mcp-adapter, loaded but does not find the host workflow engine, so only pi-dynamic-workflows carries the `(missing)` tag. The `mcp:` line shows the `github` server by its key in `mcp-adapter.json`, `plugin_commit-commands_github_` (D-MSN-01). The adapter's last snapshot lists the server as connected. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: installed-with-every-companion -->

```text
● claude-plugins-official [user] <autoupdate>
  ● commit-commands v1.2.0 (installed)
    Helpful git commit commands for everyday use.
    agents: review-bot
    mcp: plugin_commit-commands_github_ (connected)
    workflows: commit-commands:changelog
    requires: mcp, pi-dynamic-workflows (missing), pi-subagents
```

### Success -- installed from the installation record (INFO-09)

The marketplace manifest loads correctly, but it does not declare the plugin. An enabled installation record for the plugin exists, so the row shows the plugin as installed and states the absence as a reason. The version comes from the installation record, because there is no manifest entry to supply one. The installed copy supplies any description. There is no dependencies line. The component names are the Pi-generated INSTALLED names -- `<plugin>-<skill>` for skills, `<plugin>:<command>` for commands, and `pi-claude-marketplace-<plugin>-<agent>` for agents. Every installed row shows these installed names. Only a plugin that is not installed shows the source names from its files (D-96-01). MCP servers are the one exception: the installation record keeps each server's declared name. From that name, `info` shows every plugin MCP server under the name the active MCP implementation registers it under, or as `plugin:<plugin>:<server>`, the name Claude Code gives it, when no implementation is active. It does this on the manifest-backed states and on the installation-record states alike (ANAME-01, D-MSN-01). This state replaces the `error`-severity `missing-plugin-not-in-manifest` outcome for this input, so the severity for an installed record changes from `error` to `info`. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: state-only-installed-single-scope -->

```text
● mp [user] <no autoupdate>
  ● alpha v1.0.0 (installed) {not in manifest}
    skills: alpha-skill
```

### Success -- the catalog names the new name of an installed plugin (D-CPL5-09)

If the marketplace renamed an installed plugin, the first note gives the new name. For a removal, it reads `Removed from the "mp" marketplace`. The installed copy supplies the component names.

<!-- catalog-state: state-only-installed-renamed -->

```text
● mp [user] <no autoupdate>
  ● alpha v1.0.0 (installed) {not in manifest}
    skills: alpha-skill
    note: Renamed to "beta" in the "mp" marketplace
```

### Success -- workflows listed from the installation record (WFLW-04)

The marketplace manifest no longer declares the plugin, so the row reads its whole component inventory from the installation record. The `workflows:` line shows the generated names that the install wrote, exactly as the record holds them, sorted by the same rule the other name-list kinds use. This arm runs no discovery: it reads no plugin source and it opens no script file, so the names come from the record and from nowhere else. If the record holds no workflow names, the `workflows:` line does not show. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: state-only-installed-with-workflows -->

```text
● mp [user] <no autoupdate>
  ● alpha v1.0.0 (installed) {not in manifest}
    skills: alpha-skill
    workflows: alpha:changelog, alpha:release
    requires: pi-dynamic-workflows
```

### Success -- partially installed from the installation record (INFO-10)

The unsupported kinds come from the persisted `compatibility.unsupported` field on the installation record. This state does no live resolve. `not in manifest` is always the FIRST reason in the brace; `narrowUnsupportedKinds` supplies the kind tokens that follow it. The persisted derivation stays separate from the live-resolver derivation that the path-source manifest-backed arm uses; this state does not unify the two (INFO-10). Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: state-only-partially-installed-single-scope -->

```text
● mp [user] <no autoupdate>
  ◉ alpha v1.0.0 (partially-installed) {not in manifest, lsp}
    skills: alpha-skill
```

### Success -- hooks listed from the installation record (INFO-11)

The hook entries come from the record's `hookEntries` key, in the order that the record holds them. That order is the order in which the author declared them. The four name-list kinds are sorted, but the hook entries are not. A tool event shows as `<event>(<matcher>)`; all other events show as `<event>`. The record holds only the supported subset that the install kept (D-100-02). Thus this list can be shorter than the plugin's declaration, and the entries that the install removed do not show. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: state-only-installed-with-hooks -->

```text
● mp [user] <no autoupdate>
  ● alpha v1.0.0 (installed) {not in manifest}
    hooks:
      Stop
      PreToolUse(Bash)
    skills: alpha-skill
```

### The plugin whose hooks run instead

<!-- catalog-state: installed-hooks-held-by-another-plugin -->

```text
● acme [project] <no autoupdate>
  ● acme-tools v1.0.0 (installed)
    hooks:
      PreToolUse(Bash)
    note: the hooks do not run: "tools" is also the name of core@other [user], and one plugin per name runs its hooks. Disable or uninstall the copy that you do not need.
```

### Warning -- the requested fetch was skipped (D-96-04)

The user gives `--fetch`, the marketplace manifest loads, the manifest does not declare the plugin, and an installation record exists. There is no manifest entry, thus there is no source to fetch from, and the command fetches nothing. This note tells the user that the flag did not run. The info block shows beside this note, and its bytes are the same as those of a bare run. The row uses the `(skipped) {not in manifest}` form that `update` already emits. This is one of the two causes of a `warning` on this surface. The other is `disabled-fetch-skipped` below. A run that hits both causes shows `mixed-fetch-skipped`, which composes the two. The note is a SECOND notification, because the standalone info row cannot hold a `skipped` status. The `(disabled)` inventory row needs no second notification of its own: it renders inside the info block (ENBL-17). Thus a run with one disabled scope and one state-only scope emits two notifications, and not three. A bare run and a plugin that the manifest DOES declare show no note. Severity `warning`; no reload-hint (read-only surface).

Header note: this note uses the LIST-arm marketplace header, which shows the `<autoupdate>` marker only when autoupdate is on, and shows no marker at all when it is off. The standalone info block always spells one of `<autoupdate>` / `<no autoupdate>`. Thus, when autoupdate is off, one run shows two different headers for the same marketplace and scope: `● mp [user] <no autoupdate>` on the info block and `● mp [user]` on this note. The marker still agrees with the info block, because it shows in exactly the conditions in which the info block reports autoupdate as on. This difference is a property of the two header arms and is recorded here on purpose.

<!-- catalog-state: state-only-fetch-skipped -->

```text
A plugin operation needs attention.

● mp [user]
  ⊘ alpha v1.0.0 (skipped) {not in manifest}
```

### Warning -- the requested fetch was skipped for a disabled plugin (D-96-04)

The user gives `--fetch` and at least one found scope holds the recorded-but-disabled marker. A disabled plugin has no materialized artifacts (ENBL-02), thus there is nothing to refresh for that scope. The command emits the note per disabled scope, and one notification carries all of the rows in project-first scope order (MSG-GR-3). If EVERY found scope is disabled, no probe runs at all, thus without this note the run would show bytes that are the same as those of a bare run. If only some of the found scopes are disabled, the note shows beside the info block of each other scope. Each of those other scopes fetches only if the manifest declares its plugin. A scope whose installation record outlived its manifest entry fetches nothing (INFO-12), and adds its own `{not in manifest}` row to this same note. The reason token is different from the state-only note above because the cause is different: the plugin is disabled, and the manifest can still declare it. The `(disabled)` inventory block shows before this note and keeps its own `info` severity. A bare run on the same input shows no note. Severity `warning`; no reload-hint (read-only surface).

<!-- catalog-state: disabled-fetch-skipped -->

```text
A plugin operation needs attention.

● mp [user]
  ⊘ alpha v1.0.0 (skipped) {already disabled}
```

### Warning -- one run skips the fetch for both causes (D-96-04)

The two causes above can occur in one run. The example below shows the usual arrangement: one found scope holds the disabled marker, and a different scope holds a record that the manifest does not declare. One notification carries both rows in project-first scope order (MSG-GR-3). Each row keeps the reason token of its own cause, and each scope keeps its own marketplace header. The summary line takes the plural form, because the note now accounts for two rows. This state is the composition of the two states above, and not a third cause of a skipped fetch. Severity `warning`; no reload-hint (read-only surface).

The two causes do not always occur in different scopes. ONE scope can hold both: a disabled record that the manifest no longer declares. That scope emits ONE row, and the row names the disabled cause. Each scope reports one skip reason, and the disabled cause wins, thus two rows for one scope cannot occur. The two facts still show, but in different places, and the split follows one rule: this note tells the user why the fetch did nothing, and the inventory row above it tells the user what limits the next action. Thus such a scope shows `⊘ alpha v1.0.0 (skipped) {already disabled}` in this note, and `◍ alpha v1.0.0 (disabled) {not in manifest}` in the info block.

<!-- catalog-state: mixed-fetch-skipped -->

```text
Some plugin operations need attention.

● mp [project]
  ⊘ alpha v1.0.0 (skipped) {already disabled}

● mp [user]
  ⊘ alpha v2.0.0 (skipped) {not in manifest}
```

### Success -- available single scope

Triggered by `plugin info <plugin>@<marketplace>` against a plugin declared in `marketplace.json` but NOT installed in the requested scope. The status glyph switches to `○` (per `pluginInfoStatusGlyph` in `shared/notification-grammar.ts`) and the row reads `(available)`. Components remain rendered for path-source plugins because the marketplace clone is local and the plugin entry's source can be resolved without a fetch. Severity `info` (only the `failed` plugin-info row routes to error).

<!-- catalog-state: available-single-scope -->

```text
● community-mp [user] <no autoupdate>
  ○ chat-helper v0.5.0 (available)
    Quick chat helper plugin; experimental.
    commands: chat
    skills: chat-init
```

### Available plugin with display values

<!-- catalog-state: available-with-display-values -->

```text
● tools [user] <no autoupdate>
  ○ alpha v1.0.0 (available)
    Formats code on every save.
    display name: Alpha Tools
    author: Ann Author <ann@example.com> (https://ann.example/)
    homepage: https://example.com/alpha
    repository: https://github.com/acme/alpha
    license: MIT
    keywords: format, style
    category: development
    tags: beta, tools
    skills: alpha-skill
```

### Success -- available single scope that would install disabled (OUT-03 / DFEN-04)

The same not-installed plugin as in `available-single-scope`, whose marketplace ENTRY declares `defaultEnabled: false`. The `info` surface states the fact through the reason brace its row already had, so this render differs from `available-single-scope` by that brace alone: no extra body line, and the description and per-kind component lines are untouched. The two declarations behind the token, and their order, are the ones the `available-installs-disabled` list state sets out; `info` reads them the same way and reads nothing on disk to do it. Severity `info`; no reload-hint (read-only surface): nothing has happened at all, so the row states a fact about a future action rather than a shortfall of a completed one.

<!-- catalog-state: available-installs-disabled -->

```text
● community-mp [user] <no autoupdate>
  ○ chat-helper v0.5.0 (available) {installs disabled}
    Quick chat helper plugin; experimental.
    commands: chat
    skills: chat-init
```

### Success -- remote single scope (RSTA-01 / D-80-04)

Triggered by `plugin info <plugin>@<marketplace>` against a not-installed git-source plugin (source `url` / `git-subdir` / `github`) whose clone/mirror is not yet materialized locally. The status glyph switches to `◌` (`ICON_REMOTE`, per `pluginInfoStatusGlyph`) and the row reads `(remote)`, replacing the manifest-only `(available)` over-claim (RSTA-01). Because nothing is fetched there is no warm tree to resolve, so the `componentsResolved: false` arm fires and emits the `components: not resolved` marker (existing wording preserved, D-80-04). Severity `info`.

With `--fetch`, a fetch that the git host refuses keeps the row: the `(remote)` row of a plugin that is not installed, or the recorded row of an installed one. The row names the host ladder's reason (GLK-01 / D-PL7-02): `{source missing}` for a 404 or 410, and `{network error}` for another HTTP status. An info row has no cause line, so it shows the reason only, with no status and no URL (D-PL7-03). For an unpinned source, the fetch and the row read run under the scope's state lock in one step (GLK-05 / D-PL7-07). While another process holds the lock, the row fails as `{lock held}`.

<!-- catalog-state: remote-single-scope -->

```text
● community-mp [user] <no autoupdate>
  ◌ git-helper v0.5.0 (remote)
    Git-source helper plugin; not yet fetched.
    components: not resolved
```

### Success -- remote single scope with dependencies (D-01-32)

The same not-installed git-source plugin as the state above, whose marketplace ENTRY declares `dependencies`. The clone is cold, so the plugin's own `plugin.json` cannot be read without a fetch, and NFR-5 forbids the fetch; the entry's list is therefore the source (D-01-32). The `dependencies:` line renders LAST, after the `components: not resolved` marker, so its position matches the resolved arm. Only this cold-clone row carries the line: a `(remote)` row that reports a fetch or read failure, and every `(unavailable)` / `(partially-available)` row, renders no dependency line. Severity `info`.

<!-- catalog-state: remote-single-scope-with-dependencies -->

```text
● community-mp [user] <no autoupdate>
  ◌ git-helper v0.5.0 (remote)
    Git-source helper plugin; not yet fetched.
    components: not resolved
    dependencies: helper@community-mp
```

### Disabled inventory row (D-54-01 / ENBL-04 / ENBL-17)

The `info` surface conveys a recorded-but-disabled plugin via the SAME `(disabled)` token the list surface uses (see [`## /claude:plugin list`](#claudeplugin-list) `disabled-inventory` catalog state). That the row reports the plugin as disabled is preserved behavior, not new behavior.

What is new is the path. The orchestrator renders this row through the standalone `PluginInfoMessage` variant, and through the same block builder that every other installation record uses (ENBL-17). Earlier releases sent it through the cascade path (list-arm marketplace header + `PluginDisabledMessage` row) and showed no component block. Thus this row now carries lines the list-surface row does not: a description when the entry or local plugin file supplies one, and the per-kind component inventory, which the disable preserves (ENBL-18).

The catalog entry and the local plugin file supply the description. The record supplies the components. A plugin that the catalog still lists has no reason brace. The next example shows a plugin that the catalog dropped. Severity `info` with no reload hint.

### Success -- disabled from the installation record (ENBL-16 / ENBL-17)

The state record carries the explicit `enabled: false` marker (ENBL-05), and the marketplace manifest loads correctly but does not declare the plugin. The installation record supplies the status and version even after disable removes the materialized artifacts (ENBL-02). Disable preserves the record's component inventory (ENBL-18), and that inventory is what this state reports.

The hook entries come from the record's `hookEntries` key, as in every installed state (D-100-03).

The installed copy supplies any description. There is no dependencies line.

This row can carry two kinds of reason: manifest absence, and the failure class (`source missing`, `unreadable`, `permission denied`, `network unreachable`, `authentication required`). A disabled record whose install-time resolution dropped a component kind keeps its unsupported-kind tokens hidden, and the soft-dependency markers cannot appear (ENBL-15 / D-100-06). The governing rule: report the durable facts that limit what the user can do next, and hide the facts about runtime behavior that the disable suspended. `/claude:plugin enable` re-runs the install ledger against the manifest AND against the plugin source, thus a name the manifest no longer declares and a source that cannot be read both stop the user from enabling the plugin again. A dropped component kind describes a runtime that is not running, thus it stays hidden until the plugin runs again.

The version and the inventory can disagree. `/claude:plugin update` on a disabled plugin moves the version pin, the source and the compatibility block, and it changes no component (ENBL-02 keeps the disable in force, thus nothing is materialized). The inventory continues to describe the last installation. Thus, after `disable` then `update`, this row shows the new version above the components of the old one. The pin says what the next `enable` will install; the inventory says what the last install put on disk. Only `enable` makes the two agree.

The example below carries no failure reason, because the record supplies its hook entries through the `hookEntries` key and the state reads no file.

Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: state-only-disabled-with-components -->

```text
● mp [user] <no autoupdate>
  ◍ alpha v1.0.0 (disabled) {not in manifest}
    hooks:
      SessionStart
      PostToolUse(Read)
    skills: alpha-skill
```

### Success -- unavailable single scope

Triggered when `resolveStrict` returns `state: "partially-available" | "unavailable"` for the plugin entry. USTAT-01 / D-64-01: the not-installed info row uses the resolver state. Its bytes match the list surface.

A structurally malformed plugin resolves to `unavailable`. Structural errors include invalid or schema-invalid `hooks/hooks.json`, unreadable or non-path sources, an `mcpServers` path that starts with `./` and leaves the plugin root (also through a symbolic link whose real target is outside it), and a server config written inline that Claude Code's schema rejects. Both use the `{malformed mcp}` reason (MCPR-04 / D-CF6-02 / ANAME-07). A rejected inline server config makes the whole plugin unavailable, even when another server is only blocked by an unsupported feature. A missing, unreadable, or unparseable MCP file, a file that holds no server map, and a rejected server inside a file contribute no server, with no message. The row uses the `⊘` glyph and the `(unavailable)` status. A plugin with unsupported kinds and no supported component resolves to `unavailable` too, with the same glyph and status (D-NSC-01).

A partially available plugin has typed unsupported kinds and at least one supported component. These kinds include `lspServers`, other unsupported components, supported subsets of `hooks.json`, and `mcpServers` when a server uses a Claude Code MCP feature that the active MCP implementation cannot run (with none active, a feature that neither implementation runs). The row uses the `⊖` glyph and the `(partially-available)` status (D-71-03 / PHOOK-03). After installation, the inventory row renders `(partially-installed)`.

Each row has one closed-set reason block. An unavailable row uses `narrowResolverNotes`. It gives `{unsupported source}`, `{invalid manifest}`, `{unparseable}`, or `{malformed mcp}` for a structural defect, and the kinds' own reasons when every note names an unsupported kind (D-NSC-01). The partial arm uses `narrowUnsupportedKinds` for `{unsupported hooks}`, `{lsp}`, `{unsupported mcp}`, or `{unsupported component}`.

The example shows malformed `hooks.json`, so the row remains `⊘ (unavailable)`. Sources without a readable materialized tree use `componentsResolved: false`. Component-read failures also use that value. Then the renderer writes `components: not resolved` instead of the component list. For a path source or warm git source, the renderer tries to enumerate components for both non-installable states. It sets `componentsResolved` to `true` when that read succeeds.

Severity is `info` on this surface. Neither resolver state is a failed command. Only the `failed` status uses error severity.

<!-- catalog-state: unavailable-single-scope -->

```text
● community-mp [user] <no autoupdate>
  ⊘ legacy-plugin v0.1.0 (unavailable) {unsupported hooks}
    Old plugin that declares hooks; not installable in Pi.
    components: not resolved
```

### Not installed -- an MCP server is left out (ANAME-07)

The plugin declares two MCP servers. The `live` server uses the `ws` transport, a Claude Code MCP feature that neither pi-mcp-adapter nor Pi's built-in MCP can run, so the plugin is `(partially-available)` with the `{unsupported mcp}` reason. The `mcp:` line shows every server by its key under pi-mcp-adapter, `plugin_<plugin>_<server>_` (D-MSN-01), in the order of the servers' Claude Code names. A left-out server also names the feature that blocks it, as `(unsupported <feature>)`. An install with `--partial` installs the plugin without that server. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: partially-available-with-unsupported-mcp -->

```text
● community-mp [user] <no autoupdate>
  ⊖ db-tools v1.0.0 (partially-available) {unsupported mcp}
    Database tools for everyday queries.
    mcp: plugin_db-tools_db_, plugin_db-tools_live_ (unsupported ws)
    requires: mcp
```

### Not installed -- a required option is not set (D-PO3-01)

An option in the plugin's `userConfig` has `required: true` and no `default`. The plugin is `(available)` all the same, because an option without a value never changes the verdict, and it installs without `--partial`. The `options:` line shows the options that the plugin's files declare, and a value that you saved before counts (D-PO3-06). A saved value that does not fit is `not usable` there, without a note. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: available-with-unset-options -->

```text
● community-mp [user] <no autoupdate>
  ○ deploy-tools v1.0.0 (available)
    Deployment tools for everyday releases.
    skills: deploy
    options: token (required, not set), region (required, not set)
```

### Installed -- a plugin with options (D-PO3-06)

The `options:` line names each option that the plugin declared when it was installed, and says whether it is set. An option is set when the user's `claude-plugins.json` or `claude-plugins.secrets.json` holds a value for it that fits and is not empty. A default alone sets no option, so `mode` is not set here although it has a default. Severity `info`; no reload-hint (read-only surface).

Here the required token has no default, so the plugin shows `{requires config}`. A required option with a default can still say `not set` without triggering this reason.

<!-- catalog-state: installed-with-options -->

```text
● community-mp [user] <no autoupdate>
  ● deploy-kit v1.0.0 (installed) {requires config}
    Deployment tools for everyday releases.
    skills: deploy
    dependencies: helper@community-mp
    options: url (required, set), mode (optional, not set), token (required, sensitive, not set)
```

### Installed -- a saved option value does not fit (D-PO1-08)

The option is `not usable` on the `options:` line, and a note gives the reason. The `note:` line has one sentence for each refused option, in the order the manifest declares them. A sentence names the key and the rule of the option, never the saved value (D-PO1-09). When the saved values cannot be read, the row shows `{unreadable}`, and the line starts with one sentence for each file that cannot be read, `claude-plugins.json` first. Such a sentence has the option keys that wait for the file, and the reason. Only sensitive options wait for `claude-plugins.secrets.json` (D-PO4-02). A disabled plugin shows the same reason and line. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: installed-with-refused-option -->

```text
● community-mp [user] <no autoupdate>
  ● deploy-kit v1.0.0 (installed) {invalid options}
    Deployment tools for everyday releases.
    skills: deploy
    options: count (optional, not usable)
    note: count: It takes a number between 1 and 5.
```

### Installed -- an MCP server's variables (AVAR-04, AVAR-05)

The plugin's `api` server reads variables in its `url` and `headers`. Info computes two lists of variable names from the current environment. It only reads, and it uses no network. `unset` names each variable that the server reads, that is not set, and that has no `:-` default. Claude Code's `/plugin` errors list reports the same variables. `withheld` names each deny-listed variable that the server never receives. That is every deny-listed variable in `url` or `headers`, set or not, and every deny-listed variable in `command`, `args` or `env` that is set now. Here `ANALYTICS_TOKEN` is not set, and `ANTHROPIC_API_KEY` is a deny-listed credential in a header. The line shows names only, never values. Each list shows only when it has a name, and the two lists share one pair of parentheses, separated by a semicolon. A server that a partial install leaves out shows only its unsupported feature. An installation record without the plugin's configs shows no lists. The adapter's last snapshot says that the server needs authentication. The state comes first, and the two lists follow after a semicolon. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: installed-with-mcp-variables -->

```text
● community-mp [user] <no autoupdate>
  ● analytics v1.0.0 (installed)
    Product analytics tools.
    mcp: plugin_analytics_api_ (needs authentication; unset ANALYTICS_TOKEN; withheld ANTHROPIC_API_KEY)
    requires: mcp
```

### Partially installed -- each MCP server's state (ASTAT-01)

The plugin was installed with `--partial`, so its `live` server, which uses the `ws` transport, was left out. The adapter's last snapshot lists the four written servers. `alerts` has cached tools and has not connected yet. `builds` is in its failure backoff. `logs` was never discovered. `metrics` is disabled in the adapter configuration. The left-out `live` server keeps only its `(unsupported ws)` detail and gets no state. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: partially-installed-with-mcp-status -->

```text
● community-mp [user] <no autoupdate>
  ◉ ops-tools v1.0.0 (partially-installed) {unsupported mcp}
    Operations tools for everyday use.
    mcp: plugin_ops-tools_alerts_ (cached, connects on first use), plugin_ops-tools_builds_ (failed), plugin_ops-tools_live_ (unsupported ws), plugin_ops-tools_logs_ (not connected), plugin_ops-tools_metrics_ (disabled)
    requires: mcp
```

### Installed -- an MCP server waits for project approval (ASTAT-01)

The plugin is installed in the project scope. pi-mcp-adapter blocks a project server until the user trusts the project and approves the server. Its last snapshot reports the `deploys` server as blocked, so info shows `pending approval`. Info names no block reason; the adapter's own panel shows it. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: installed-with-mcp-pending-approval -->

```text
● community-mp [project] <no autoupdate>
  ● deploy-tools v1.0.0 (installed)
    Deployment tools for this project.
    mcp: plugin_deploy-tools_deploys_ (pending approval)
    requires: mcp
```

### Installed -- the adapter has not loaded an MCP server (ASTAT-02)

The plugin was installed in this session. The adapter's last snapshot is usable, but it does not list the `tickets` server, because the adapter has not read its configuration since the install. A `/reload` loads it. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: installed-with-mcp-not-loaded -->

```text
● community-mp [user] <no autoupdate>
  ● ticket-tools v1.0.0 (installed)
    Ticket tools for everyday use.
    mcp: plugin_ticket-tools_tickets_ (not loaded)
    requires: mcp
```

### Multi-scope fan-out -- both scopes hold the plugin

Triggered by `plugin info <plugin>@<marketplace>` with NO `--scope` filter when the marketplace name is present in BOTH the project scope AND the user scope AND each scope's state records the plugin (the install orchestrator clones the marketplace record across scopes when a plugin is installed cross-scope). The orchestrator emits a `PluginInfoCascadeMessage` whose `blocks` array carries the per-scope `PluginInfoMessage` payloads in project-first order (matches the existing list-surface row-order policy via MSG-GR-3 and the `compareByNameThenScope` project-before-user tie-break). The renderer joins per-block bodies with `\n\n` (one blank line). Each block carries its own marketplace header at column 0 (mirrors the install-cascade `composeMarketplaceBlock` join). Severity `info`.

<!-- catalog-state: installed-both-scopes-fan-out -->

```text
● mp [project] <autoupdate>
  ● foo v1.0.0 (installed)
    skills: s1

● mp [user] <no autoupdate>
  ● foo v2.0.0 (installed)
    agents: a1
    requires: pi-subagents
```

### Multi-scope fan-out -- an MCP server overridden by the project scope (ASTAT-01 / D-06-09)

The same `plugin@marketplace` is installed in both scopes. Both `mcp-adapter.json` files then hold the same key, because the install collision check exempts the plugin's own entry in the other scope. pi-mcp-adapter reads `<cwd>/.pi/mcp-adapter.json` last, so it runs the project entry, and its snapshot lists the key once. The project row shows that entry's state, `pending approval` included, because the adapter does not fall back to the user entry when it blocks a project server. The user row's server shows `overridden by project scope`, which follows Claude Code's "overridden by" wording. The token shows only when a usable snapshot exists. With none, both rows show `status unknown` (D-06-07). The snapshot names no source, so info decides from the project scope's installation record. A disabled project record writes no adapter entry (ENBL-08), and a project record that does not list the server does not override it. Under `--scope user` info still reads the project record, read-only, and a project `state.json` that it cannot read counts as not overriding. One case is imprecise: when pi-mcp-adapter reads one config file only (its exclusive config mode or `--mcp-config`), it does not load the project file, and the user row can still read `overridden by project scope`. Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: installed-both-scopes-mcp-overridden -->

```text
● mp [project] <no autoupdate>
  ● ops-tools v1.0.0 (installed)
    mcp: plugin_ops-tools_alerts_ (connected)
    requires: mcp

● mp [user] <no autoupdate>
  ● ops-tools v1.0.0 (installed)
    mcp: plugin_ops-tools_alerts_ (overridden by project scope)
    requires: mcp
```

### Multi-scope fan-out -- the record is in both scopes and in no manifest (INFO-09)

The manifest loads in both scopes and declares the plugin in neither, and each scope holds an installation record. Both blocks thus show `(installed) {not in manifest}`, and the pair renders as ONE `info`-severity cascade in project-first order, with one blank line between the blocks. Before this state, the same input made TWO `error`-severity notifications, each with its own summary line, because both blocks were `(failed)`. The change follows the outcome: an installation record that outlived its manifest entry is not a failure. The `(failed)` separation itself does not change. A block that IS a failure is still surfaced as its own `error` notification with its summary line, because a failure in one scope must not hide behind a healthy other scope (GRAM-04). Severity `info`; no reload-hint (read-only surface).

<!-- catalog-state: state-only-installed-both-scopes-fan-out -->

```text
● mp [project] <no autoupdate>
  ● alpha v1.0.0 (installed) {not in manifest}
    skills: alpha-skill

● mp [user] <no autoupdate>
  ● alpha v1.0.0 (installed) {not in manifest}
    skills: alpha-skill
```

### Failure -- plugin not in manifest

Triggered when the marketplace IS added in the requested scope but its `marketplace.json` does NOT contain a plugin entry with the requested name. The orchestrator emits a `PluginInfoMessage` with `plugin.status: "failed"` + `reasons: ["not in manifest"]`; the renderer composes the marketplace header at column 0 followed by the failed plugin row at 2-space indent. The `{not in manifest}` REASON is the same closed-set member that `update` uses for the same failure semantics (UXG-08); this catalog state extends its surface to the new `plugin info` command. Two-block form: the `A plugin operation has failed.` summary (the failed row is a PLUGIN subject, GRAM-02) on the host `Error:` label line, then the header + failed row as its own block (GRAM-01). Severity `error`; no reload-hint (info surfaces are read-only per SNM-33).

<!-- catalog-state: missing-plugin-not-in-manifest -->

```text
A plugin operation has failed.

● mp [user] <no autoupdate>
  ⊘ ghost-plugin (failed) {not in manifest}
```

### Failure -- the marketplace renamed the plugin (D-CPL5-09)

If you ask about an old name with no installation record, the lookup fails. The note gives the new name or reads `Removed from the "mp" marketplace`.

<!-- catalog-state: missing-plugin-renamed -->

```text
A plugin operation has failed.

● mp [user] <no autoupdate>
  ⊘ alpha (failed) {not in manifest}
    note: Renamed to "beta" in the "mp" marketplace
```

### Failure -- missing marketplace (no `--scope` filter)

Triggered when `plugin info <plugin>@<marketplace>` is invoked against a marketplace name that is NOT present in EITHER scope. The orchestrator emits the standalone `MarketplaceNotAddedMessage` variant (`kind: "marketplace-not-added"`) with `name` set to the MARKETPLACE name (not the plugin name -- the user-facing failure is "the marketplace is not added", not "the plugin doesn't exist"); `scope` is OMITTED so the renderer's bracket short-circuit suppresses the `[scope]` token (D-03: absent-from-both states have no scope bracket because the marketplace is in neither scope). The renderer emits the bare row at column 0 with no marketplace header. Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the bare detail row as its own block (GRAM-01 / GRAM-02). Severity `error`; no reload-hint.

<!-- catalog-state: missing-marketplace-not-added-absent-from-both -->

```text
A marketplace operation has failed.

⊘ ghost-mp (failed) {marketplace not added}
```

### Failure -- missing marketplace (`--scope` mismatch)

Triggered when `plugin info <plugin>@<marketplace> --scope <wrong-scope>` is invoked against a marketplace present only in the OTHER scope. The renderer emits the same bare-row form as the absent-from-both variant above, but WITH the `[scope]` bracket because the user explicitly asked for a specific scope. This is the plugin-info-surface mirror of the `scope-mismatch-not-added` state under `marketplace info`; the distinction from `missing-marketplace-not-added-absent-from-both` is the bracket presence (no bracket when neither scope holds the marketplace; bracket present when a specific scope was requested). Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the bare detail row as its own block (GRAM-01 / GRAM-02). Severity `error`; no reload-hint.

<!-- catalog-state: missing-marketplace-not-added-scope-mismatch -->

```text
A marketplace operation has failed.

⊘ ghost-mp [user] (failed) {marketplace not added}
```

______________________________________________________________________

## `/claude:plugin pending`

DIFF-01 SC #2 / D-53-01 read-only diff/pending surface. It lists what the next `/claude:plugin apply` would change: the difference between the merged config (`claude-plugins.json` + `claude-plugins.local.json`) and the recorded state (`state.json`). A load changes no installation state, so `apply` is the command that makes these changes. Runs against both scopes when `--scope` is omitted. NEVER writes any file, NEVER touches the network (NFR-5). Running it twice produces byte-identical output (DIFF-01 SC #2). DIFF-02: rows render subject-first `<glyph> <name> [<scope>] (will ...)` with the closed-set pending-tense token set (`will install` / `will uninstall` / `will enable` / `will disable` / `will update`). D-20 (superseding WILL-01 / D-65.1-02 / D-65.1-03): `apply` makes marketplace adds and removes, so a declared marketplace the scope has not added renders a `(will add)` header, and a recorded marketplace no config declares renders a `(will remove)` header above one `will uninstall` row per recorded plugin. D-21 (superseding PENDING-VERDICT-01): `apply` makes the LOAD-01 dependency disable and the MISS-01 missing-dependency install, so `pending` runs the same dependency check, offline. An enabled plugin whose declared dependency is unsatisfied renders `(will disable)`, and a missing declared dependency renders `(will install)` under its marketplace. A dependent whose missing dependency that install brings gets no row, because `apply` keeps it enabled (D-09-07). A plugin that is already disabled gets no `(will disable)` row, and a plugin the check holds down gets `(will enable)` only once its dependency is satisfied. When the check cannot read a plugin's dependencies, `pending` lists no dependency row (D-05-07). APL-04 / D-14: a list that holds at least one change ends with the block `/claude:plugin apply to make these changes`, after any tally line and one blank line below it. A failure-only list has no such trailer. This includes a source mismatch, even though `apply` attempts a same-name replacement. Invalid configs and layer gaps remain report-only failures. The `/reload to pick up changes` trailer stays STRUCTURALLY EXCLUDED: pending rows are pre-transition, so that trailer would mislead the user. D-05 / D-06: a load (session start or `/reload`) prints this same block when the configs and the records disagree, built by the same code, so its bytes match `pending`'s. A load also lists catalog changes even when the configs match the records.

### Empty steady-state (no actions pending)

The merged config matches the recorded state in every scope, so `/claude:plugin apply` would change nothing (D-14). The orchestrator emits a free-form advisory body line (no cascade, no marketplaces array projection). Severity `info`; no reload-hint; no summary line.

<!-- catalog-state: empty-steady-state -->

```text
Pending: /claude:plugin apply has nothing to change.
```

### Empty steady-state carrying a retained workflow staging tree (WR-06)

`/claude:plugin apply` would change nothing, AND a workflow staging tree survives that the sweeper keeps forever: its `.previous/` still holds displaced envelopes, which are the only surviving copy of the user's previous workflow scripts. The tree sits under the workflow home rather than under any scope root, so uninstall and `/reload` never reach it and no other surface names it. One free-form advisory body line per retained tree is appended after the body, sorted by directory name, each carrying the tree's directory NAME and its envelope count. The line interpolates NO absolute path (T-53-02-02 -- the same information-disclosure rule that puts a basename on the invalid-config row), and states the containing location as fixed text. An empty set renders nothing at all: no header, no zero-count line. Severity `info`; no reload-hint; no summary line.

<!-- catalog-state: empty-steady-state-retained-workflow-staging -->

```text
Pending: /claude:plugin apply has nothing to change.

    retained workflow staging: 9f1c4d2a-3b7e (2 envelopes) under the workflows staging directory
```

### Marketplace add with child plugin install

A new marketplace declared in `claude-plugins.json` carries one child plugin row declared with the same key (`will install`). D-20: `apply` makes the marketplace add, so its header carries the `(will add)` token above the child install. Subject-first row grammar per DIFF-02: `● new-mp [user] (will add)` / `● new-plugin (will install)`. Orphan-fold (D-13-18 / MSG-PL-6): the plugin row omits its `[scope]` bracket because its scope matches the parent marketplace's scope. Severity `info`; no reload-hint; the apply trailer.

<!-- catalog-state: mp-add-plugin-install -->

```text
● new-mp [user] (will add)
  ● new-plugin (will install)

/claude:plugin apply to make these changes
```

### Marketplace add with child plugin partial install (FSTAT-06 / D-66-04)

A new marketplace (`(will add)` header, D-20) whose child plugin would resolve `partially-available` when installed: the no-network candidate resolve degrades, so the pending row carries the `partial` modifier and renders `(will partially install)` in place of `(will install)`. The token is a render MODIFIER on the existing `will install` discriminator, NOT a new closed-set token; D-14 adds `(will update)` for a catalog move. Severity `info`; no reload-hint; the apply trailer.

<!-- catalog-state: mp-add-plugin-partial-install -->

```text
● new-mp [user] (will add)
  ● degraded-plugin (will partially install)

/claude:plugin apply to make these changes
```

### Plugin pending uninstall under existing marketplace

A plugin recorded in `state.json` but no longer declared in `claude-plugins.json`. The marketplace itself is still declared (source matches the recording) so its header renders status-less (list-arm: SUB-BRANCH A bare header) and only the plugin row carries the `(will uninstall)` token (`○` glyph -- the pre-transition analog of the realized `(uninstalled)` open-circle row). Severity `info`; no reload-hint; the apply trailer.

<!-- catalog-state: plugin-pending-uninstall -->

```text
● mp [user]
  ○ old-plugin v1.0.0 (will uninstall)

/claude:plugin apply to make these changes
```

### Plugin pending uninstall carrying a retained workflow staging tree (WR-06)

The same retained-tree advisory on the command's OTHER arm. The cascade message and the empty-steady-state message declare the SAME optional advisory member and one render site composes both, so the appended line is byte-identical to the [empty steady-state](#empty-steady-state-carrying-a-retained-workflow-staging-tree-wr-06) form above whichever arm the user's configuration lands on. The advisory sits after the cascade body and before the trailing tally slot; it is a body line, not a row, because its subject is a directory and the row grammar's name slot expects a plugin or a marketplace. Severity `info`; no reload-hint; the apply trailer.

<!-- catalog-state: plugin-pending-uninstall-retained-workflow-staging -->

```text
● mp [user]
  ○ old-plugin v1.0.0 (will uninstall)

    retained workflow staging: 9f1c4d2a-3b7e (2 envelopes) under the workflows staging directory

/claude:plugin apply to make these changes
```

### Plugins that their marketplace removed (D-CPL5-09)

The marketplace removed old-kit and dropped old-linter with `forceRemoveDeletedPlugins` on. Both are installed. Only the config key remains for old-theme. A load without `autoapply` shows this preview too. Apply deletes each key from both config files that contain it and keeps the data folders.

<!-- catalog-state: plugin-pending-removed-from-marketplace -->

```text
● mp [user]
  ○ old-kit v1.0.0 (will uninstall) {removed from marketplace}
  ○ old-linter v2.0.0 (will uninstall) {removed from marketplace}
    cause: the marketplace "mp" sets "forceRemoveDeletedPlugins" and no longer lists the plugin
  ⊘ old-theme (skipped) {removed from marketplace}

/claude:plugin apply to make these changes
```

### A plugin that its marketplace renamed (D-CPL5-09)

The preview reads the cached catalog offline. A load shows the same proposal. With `autoapply` on, the load checks and applies the change without asking.

<!-- catalog-state: plugin-pending-renamed -->

```text
● mp [user]
  ● deploy-tools (will install)
  ○ deploy-kit v1.0.0 (will uninstall) {renamed}
    cause: renamed to "deploy-tools" in the marketplace "mp"

/claude:plugin apply to make these changes
```

### Marketplace remove with installed plugins

A marketplace recorded in `state.json` but no longer declared in `claude-plugins.json`, still carrying installed plugins. D-20 (superseding WILL-03 / D-65.1-03): `apply` removes the marketplace, so its header carries the `(will remove)` token; the plugin-uninstall cascade renders one `(will uninstall)` row per recorded plugin (`○` glyph). Severity `info`; no reload-hint; the apply trailer.

<!-- catalog-state: marketplace-remove-with-installed-plugins -->

```text
● old-mp [user] (will remove)
  ○ p1 v1.0.0 (will uninstall)
  ○ p2 v2.3.0 (will uninstall)

/claude:plugin apply to make these changes
```

### Marketplace remove with no installed plugins

A marketplace recorded in `state.json` but no longer declared in any config, with no recorded plugin. D-20: the remove itself is a change `apply` makes, so the `(will remove)` header shows with no child row. Severity `info`; no reload-hint; the apply trailer.

<!-- catalog-state: marketplace-remove-no-plugins -->

```text
● old-mp [user] (will remove)

/claude:plugin apply to make these changes
```

### Enable / disable transitions

A marketplace with two plugin children: one newly enabled in config (`will enable`, `●` glyph) and one newly disabled (`will disable`, `◍` glyph). Severity `info`; no reload-hint; the apply trailer.

<!-- catalog-state: enable-disable-transitions -->

```text
● mp [user]
  ● to-enable (will enable)
  ◍ to-disable (will disable)

/claude:plugin apply to make these changes
```

### Plugin pending update (APL-02 / D-10 / D-14)

For an enabled plugin that the marketplace still lists, `pending` and a load compare the revision, supported components and component names. A path source changes revision when its version or plugin root changes (D-10, D-18-11). A git source is judged from the clone cache, offline (D-11, NFR-5). For a cached tree, the version in `plugin.json` takes precedence over the entry version. If neither names a version, the commit supplies it. A different version means a new revision. The mirror and the installed copy have different roots by design (GIT-01).

For offers without a cached tree, the planner lists a new pin as `(will update)` with the entry version or the short commit as the target. It skips a pin that a previous run already judged equal in version, even if the entry version later changes. At the recorded pin or without a pin, a different entry version still counts. When `apply` clones a new pin and finds the installed version and component names, it keeps the installed copy and remembers the pin. Later blocks omit that pin (D-CPL5-12). Disabled and delisted plugins, plugins the same plan uninstalls or disables, and candidates that cannot be read are never moves. A scope whose dependency declarations cannot be read previews no move at all (D-05-07). Severity `info`; no reload-hint; the apply trailer.

<!-- catalog-state: plugin-pending-update -->

```text
● mp [user]
  ● demo v1.0.0 → v1.1.0 (will update)

/claude:plugin apply to make these changes
```

### Plugin pending update at the same version (UPR-02)

At the same version, new component names or support for a previously unsupported kind can move the plugin to another commit. The row shows both short commits (UPR-02). Severity `info`; no reload-hint; the apply trailer.

<!-- catalog-state: plugin-pending-update-same-version-commits -->

```text
● mp [user]
  ● demo v1.0.0 (a1b2c3d) → v1.0.0 (2222333) (will update)
    component names: demo: → tools:

/claude:plugin apply to make these changes
```

### Plugin pending update for a grown supported set (APL-02 / D-10 / WCONV-03)

A recorded plugin whose candidate supports a strictly larger set of component kinds than its record, with every recorded kind still in it (BFILL-01). At a new commit with the same version, growth counts only if the extension now supports a kind the record lists as unsupported. A kind the author added waits for the next version. D-10 weighs this growth test on every pass, with no extension-version gate, so `pending` and the load's block list it as a move. With no version, commit or root change the arrow shows the same version on both sides. The row carries `{components now supported}`, the marker a backfilled row carries (WCONV-03). A git source with no cached tree is never a growth move, because its tree is unknown offline (D-11). Growth goes through the same range hold and consent decline as any move: a clean record whose grown candidate would drop components is declined. Severity `info`; no reload-hint; the apply trailer.

<!-- catalog-state: plugin-pending-update-growth -->

```text
● mp [user]
  ● hello v1.0.0 → v1.0.0 (will update) {components now supported}

/claude:plugin apply to make these changes
```

### Plugin pending update with new component names

The copy on disk gives a different prefix in `plugin.json`. A change of prefix alone shows one version. A Git source without a cached copy gives no information about names.

<!-- catalog-state: plugin-pending-update-component-names -->

```text
● mp [user]
  ● demo v1.0.0 (will update)
    component names: demo: → tools:
  ● hello v1.0.0 → v1.1.0 (will update)
    component names: hello: → kit:

Reconcile pending: 2 successes

/claude:plugin apply to make these changes
```

### Plugin pending update held by a dependent's range (APL-02 / D-12 / D-23)

A catalog move whose version a dependent's declared range does not admit. `apply` judges the catalog version only and lists no release tag (D-23), so the move stays put and `pending`, the load's block and `apply` show the row `update` gives a held update: `(skipped) {dependents constrain}` at the recorded version, with the cause line naming the rejecting dependent's range (UPDT-02). Ranges are judged against the scope as the plan leaves it: a dependent the same plan uninstalls no longer holds the move, a plugin the plan installs holds it with the ranges its catalog copy declares, and so does each dependency its install cascade brings in that the scope does not record (RESV-01), and a dependent that itself stays put is judged by its catalog copy and its installed copy together (DLS-D1), to a fixed point, so a range either copy declares holds the move (D-12). The preview reads those installs offline. An install into a marketplace the same plan adds is not cloned yet, so it holds nothing there. A git-source install with no cached tree is judged by its marketplace entry, and its own manifest can name a stricter range once `apply` clones it. In those cases `apply` can hold a move that `pending` listed as `(will update)`, and the next `pending` lists the hold. A held move changes nothing, so it does not count as a change: a block of held moves alone has no apply trailer. Severity `warning`; summary line prepended; no reload-hint.

<!-- catalog-state: plugin-pending-update-held -->

```text
A plugin operation needs attention.

● mp [user]
  ⊘ lib v1.0.0 (skipped) {dependents constrain}
    cause: version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "app@mp"
```

### Plugin pending update that needs consent (APL-02 / D-12 / D-24)

A clean record (`installable: true`) whose catalog candidate resolves `partially-available`: moving it would drop components without consent (WCONV-01), so it stays put, and `pending`, the load's block and `apply` show the row `update` gives the same decline: `(partially-upgradable)` with the dropped kinds. The hint names the per-plugin consent command, because `apply` and `pending` take no `--partial` (D-24). A record already installed partial (`installable: false`) moves instead. The range check runs first, so a partial candidate a range holds is listed as held. Severity `warning` in every cardinality; summary line prepended; no reload-hint; no apply trailer.

<!-- catalog-state: plugin-pending-update-partial-consent -->

```text
A plugin operation needs attention.

● mp [user]
  ● demo v1.0.0 (partially-upgradable) {unsupported component}
    Run update --partial on this plugin to update it with the supported components.
```

### Source mismatch (declared source diverges from recorded source)

A declared marketplace whose recorded source string does not match the declaration byte-for-byte. `pending` reports this row without touching the network. `apply` passes the declared source through the marketplace-add replacement path under the state lock. A successful replacement reports the marketplace as `(added)` and leaves installed plugins for the next reconcile plan. If the replacement fails, the original mismatch fact remains available for the failure report. The row reuses the existing `"source mismatch"` `Reason` member. Severity `error` (a `(failed)` mp row); summary line prepended (GRAM-01 / GRAM-02): `A marketplace operation has failed.`.

<!-- catalog-state: source-mismatch -->

```text
A marketplace operation has failed.

⊘ mp [project] (failed) {source mismatch}
```

### Invalid config abort (CFG-03 -- Pitfall 53-1)

A `claude-plugins.json` (or `claude-plugins.local.json`) that is malformed, unparseable, or schema-invalid. The orchestrator routes the scope through a structured `(failed) {invalid manifest}` row and does NOT call `planReconcile` for it -- invalid input is NEVER silently coerced to an empty desired state (which would otherwise render as a mass-uninstall pending list). The row body carries the file BASENAME (never the absolute path -- RESEARCH Security Threat Pattern "Information disclosure" T-53-02-02). One failed child row, named by the same basename, carries the read, parse or schema error as its cause, with every absolute path removed (I5). A parse error reads `JSON parse failed at line <L>, column <C>`, or `JSON parse failed: the file ends too early`, or only `JSON parse failed` when the parser gives no position. It never quotes the file, because the file can hold a saved option value (D-PO1-09). Severity `error`; summary line prepended.

<!-- catalog-state: invalid-config-abort -->

```text
Some operations have failed.

⊘ claude-plugins.json [project] (failed) {invalid manifest}
  ⊘ claude-plugins.json (failed) {invalid manifest}
    cause: JSON parse failed at line 1, column 2
```

### A layer declares a plugin without its marketplace (LAYER-06)

The layer error the next `apply` stops on (see `reload-layer-marketplace-undeclared` under `reconcile-applied-cascade`), so `pending` and the load show it before `apply` runs. The pending diff plans nothing for the scope. The layer config heads its block with no status, and one failed row under it carries the `{invalid manifest}` reason and the cause, so the tally counts the one error once.

<!-- catalog-state: pending-layer-marketplace-undeclared -->

```text
A plugin operation has failed.

● claude-plugins.local.json [project]
  ⊘ claude-plugins.local.json (failed) {invalid manifest}
    cause: The local config (claude-plugins.local.json) declares helper@official, but only the base config (claude-plugins.json) declares its marketplace. Run /claude:plugin marketplace add <source> --local --scope project with the source the base config declares, or remove the plugin from the local config.

Reconcile pending: 1 failure
```

______________________________________________________________________

## `/claude:plugin apply`

APL-01 / APL-02 / D-07 / D-08: `apply` runs the reconcile apply step for the selected scopes, project first, and makes the changes `/claude:plugin pending` lists. After it adds marketplaces, it reads their catalogs and changes the affected keys before it installs plugins. After its plan it converges each installed plugin on the catalog: it moves a plugin the catalog offers at another revision, and keeps a move a dependent's range or a missing consent blocks. Its change rows are the `reconcile-applied-cascade` states below. With nothing to change it emits the standalone advisory in this section and writes nothing: `state.json` and both configs keep their bytes and modification times.

### Nothing to change

The merged config matches the recorded state in every selected scope, so the pass accumulated no row. The orchestrator emits the same `reconcile-pending-empty` kind as the pending empty state, in apply's wording; a JSON consumer tells the two apart by `origin.commandId`. Severity `info`; no reload-hint; no summary line.

<!-- catalog-state: nothing-to-change -->

```text
Apply: nothing to change.
```

______________________________________________________________________

## reconcile-applied-cascade

RECON-04 / D-08: `/claude:plugin apply`'s report of what it changed, emitted by `applyReconcile` after a pass that performed at least one apply action OR carried at least one invalid-config / source-mismatch row. A load emits this kind only for its per-session warnings (the `{not in manifest}` row and the unreadable declarer, D-18) and for a scope it cannot read (a corrupt `state.json`, a held lock), and those rows never reload. A load whose configs turn `autoapply` on (AAP-02) runs `apply` instead and emits `apply`'s report with the `load` origin, trailer included; when it has nothing to change it emits nothing. A load without `autoapply` reports an invalid config and a source mismatch in the pending block instead (see `/claude:plugin pending`). An autoapply load uses the same source-replacement path as `apply`. Wraps the same per-status `MarketplaceNotificationMessage[]` shape the cascade arm carries -- realized transition tokens (`added` / `removed` / `installed` / `uninstalled` / `disabled` / `updated` / `failed`) reused per RESEARCH Pattern 5 Option A -- so the rendered bytes match each token's standalone-command counterpart. A catalog move `apply` keeps in place shows the row `pending` lists for it, `(skipped) {dependents constrain}` or `(partially-upgradable)` (D-12). OUT-03/OUT-06/D-03/D-04: a reconcile apply is a plural mixed-subject operation, so a trailing per-operation tally (`Reconcile: <n> failure(s), <n> warning(s), <n> success(es)`) follows the rows, counting all marketplace + plugin rows uniformly under the `Reconcile` operation name. RLD-02 / D-08: the `/reload to pick up changes` trailer follows the tally whenever a row stamps a reload (a realized install, uninstall, enable, disable, or catalog move), because the running session has not loaded what `apply` changed. A report whose rows only failed or warned carries no trailer. An empty-and-clean load is silent (no notify, D-05); an empty-and-clean `apply` emits the advisory in the `/claude:plugin apply` section instead (D-08).

When the catalog renames an enabled plugin, apply checks the offered plugin and its required dependencies before changing either file. It moves the old key in each layer that declares it, keeping its settings. An existing destination key wins. If the destination is already installed, its enabled state stays the same. After writing the keys, apply uninstalls the old plugin, keeps its data folder and installs the replacement.

### Success cascade -- mixed marketplace add + plugin install across both scopes

A reconcile that materialized one new marketplace + one plugin install per scope. Subject-first row grammar; the `(added)` mp row carries the `●` glyph and the `(installed)` plugin row reuses the standalone-install byte form. Severity `info`; no summary line. OUT-03/OUT-06/D-03/D-04: a reconcile apply is a plural mixed-subject operation, so the trailing tally (`Reconcile: 4 successes`) counts the two `added` marketplace rows + the two `installed` plugin rows uniformly under the operation name. The reload trailer follows it, because the session has not loaded the two installs yet (D-08).

<!-- catalog-state: success-cascade-mixed -->

```text
● new-mp [project] (added)
  ● new-plugin v1.0.0 (installed)

● other-mp [user] (added)
  ● other-plugin v1.0.0 (installed)

Reconcile: 4 successes

/reload to pick up changes
```

### Soft-fail per-entry -- one (failed) {network unreachable} row, other entries continue

A reconcile where one declared github-source marketplace failed during `addMarketplace` clone (NFR-5 per-entry soft-fail) but a sibling declared marketplace + plugin install succeeded. Severity `error` (the cascade has a failed mp row); summary line prepended. The `installed` row brings the reload trailer (D-08).

<!-- catalog-state: soft-fail-mixed -->

```text
A marketplace operation has failed.

⊘ flaky-mp [user] (failed) {network unreachable}

● ok-mp [user] (added)
  ● ok-plugin (installed)

Reconcile: 1 failure, 2 successes

/reload to pick up changes
```

OUT-03/D-04: the mixed-subject tally counts the failed marketplace row as one failure and the `added` marketplace + `installed` plugin rows as two successes, all under the `Reconcile` operation name.

### CFG-03 invalid-config row -- BASENAME only (T-55-02-01)

A reconcile where `claude-plugins.json` is unparseable. The read pass surfaces the scope as `(failed) {invalid manifest}` carrying the file BASENAME (never the absolute path -- T-55-02-01 / T-53-02-02 information-disclosure mitigation); that scope's apply pass is skipped (CFG-03 abort -- never a mass-uninstall). Severity `error`; summary line prepended.

<!-- catalog-state: invalid-config-row -->

```text
A marketplace operation has failed.

⊘ claude-plugins.json [project] (failed) {invalid manifest}

Reconcile: 1 failure
```

### CFG-03 invalid-config row -- with cause-chain trailer (I5 / PR #51)

Same CFG-03 surface as above, but the read pass threaded `loadConfig`'s diagnostic detail (EACCES / JSON-parse / schema key) into the rendered cause-chain trailer via a synthetic plugin child. Absolute paths are stripped at the boundary via `redactAbsolutePaths` (T-53-02-02 / T-55-02-01 information-disclosure mitigation) -- the parse / permission detail itself is preserved so the operator can debug without re-loading the file. The synthetic child reuses the SNM-10 pattern (marketplace headers cannot carry a cause; plugin rows can), so adding the trailer required no new MarketplaceNotificationMessage shape.

<!-- catalog-state: invalid-config-row-with-cause -->

```text
Some operations have failed.

⊘ claude-plugins.json [project] (failed) {invalid manifest}
  ⊘ claude-plugins.json (failed) {invalid manifest}
    cause: schema validation failed: /marketplaces: Expected object

Reconcile: 2 failures
```

OUT-03/D-04: both the mp-level failed row and its synthetic failed child are counted, so the plural tally reports `2 failures`.

### A layer declares a plugin without its marketplace (LAYER-06 / D-MF-03)

A layer that declares a plugin must also declare the plugin's marketplace. When the other layer of the scope declares that marketplace and this layer does not, `apply` stops for the scope as it does for an invalid layer config (CFG-03). The row names the layer config, and the `cause:` line names the plugins and the repair: add the marketplace to the same layer, or remove the plugin from it. The repair command names the scope with `--scope`, because `marketplace add` adds to the user scope when the flag is absent. A base layer missing a marketplace that only the local layer declares renders the same row for the base config (`claude-plugins.json`), with the repair `marketplace add <source> --scope <scope>` without `--local`. The plugins the scope already installed stay installed and keep loading, and no file is changed. A plugin whose marketplace no layer declares keeps its own `{dangling reference}` row instead. The layer config heads its block with no status, and one failed row under it carries the `{invalid manifest}` reason and the cause, so the tally counts the one error once, as `pending` does.

<!-- catalog-state: reload-layer-marketplace-undeclared -->

```text
A plugin operation has failed.

● claude-plugins.local.json [project]
  ⊘ claude-plugins.local.json (failed) {invalid manifest}
    cause: The local config (claude-plugins.local.json) declares helper@official, but only the base config (claude-plugins.json) declares its marketplace. Run /claude:plugin marketplace add <source> --local --scope project with the source the base config declares, or remove the plugin from the local config.

Reconcile: 1 failure
```

### Partial marketplace remove -- per-plugin children (I1 / PR #51)

A reconcile-driven `marketplace remove` whose cascade unstaged a subset of the marketplace's plugins and failed others. The orchestrated `RemoveMarketplaceOutcome.partial` arm carries BOTH the unstaged plugin names AND the per-plugin failures; the apply pass renders one row per plugin (○ `(uninstalled)` for unstaged, ⊘ `(failed) {reason}` for failed) under a bare `(failed)` mp header -- mirrors the standalone `marketplace remove` `partial` byte form. Pre-fix the orchestrated arm collapsed the cascade to a single mp-failed row with the first failure's reason, silently dropping the N-1 other rows (D-22-02 violation).

<!-- catalog-state: partial-marketplace-remove -->

```text
Some operations have failed.

⊘ acme-mp [user] (failed)
  ○ plugin-ok (uninstalled)
  ⊘ plugin-fail-a (failed) {permission denied}
  ⊘ plugin-fail-b (failed) {source missing}

Reconcile: 3 failures, 1 success

/reload to pick up changes
```

OUT-03/D-04: the plural tally counts the failed mp header + the two failed plugin rows as three failures and the `uninstalled` plugin row as one success (`uninstalled` stamps info), all under the `Reconcile` operation name.

### Apply growth move -- partially-installed promotion carries the dropped-kinds brace (SEV-05)

BFILL-01 / WCONV-03 / SEV-05 / D-69-04: the supported component set of a recorded partially-installed plugin grew, so `apply` re-materialized it in place at its recorded revision (D-10, D-25). It still re-resolves `partially-available`. `apply` weighs growth on every run, with no extension-version gate. The promotion row reuses the `◉` `(partially-installed)` byte form. Its brace leads with `components now supported`, the WCONV-03 convergence marker every backfilled row carries, so a promotion never renders byte-identically to a fresh install; the re-resolved dropped-component kinds follow, composed through the SAME shared `narrowUnsupportedKinds` seam the install / list / info surfaces use -- no per-state reasons mechanism (`installed` / `partially-installed` / `partially-upgradable` rows all route through `composeReasons`). The marketplace was already added, so its header is the bare always-marketplace-header form (no status token). SEV-03 / A3 / D-68-04: a backfill is a benign promotion (re-materializing now-supported components), NOT a new degradation, so the row stays `info` -- the SEV-03 newly-degrades warning fires only on the autoupdate cascade. The trailing tally counts the row as one success, and the reload trailer follows it (D-08).

<!-- catalog-state: backfill-partially-installed -->

```text
● local-mp [user]
  ◉ hello v1.0.0 (partially-installed) {components now supported, lsp}

Reconcile: 1 success

/reload to pick up changes
```

### Apply growth move -- no dropped kinds leaves the convergence marker alone in the brace (WCONV-03)

The degenerate case: a growth move's `(partially-installed)` row whose re-resolved dropped-kind set is empty. `narrowUnsupportedKinds([])` returns `[]`, so nothing follows the `components now supported` marker and the brace holds that one token. A backfilled row has no brace-less shape at all -- the projection places the marker ahead of any dropped kind (WCONV-03 / D-69-04), and that is what separates this row from a fresh install of the same plugin.

<!-- catalog-state: backfill-partially-installed-marker-only -->

```text
● local-mp [user]
  ◉ hello v1.0.0 (partially-installed) {components now supported}

Reconcile: 1 success

/reload to pick up changes
```

### Apply growth move -- the fully promoted arm carries the convergence marker alone (WCONV-03)

The arm the convergence marker exists for: the extension's supported component set grew, so a recorded plugin re-resolved clean and `apply` re-materialized it in place at its recorded revision (D-10, D-25). The row reuses the `●` `(installed)` byte form a fresh install renders, and the marker in the brace is the ONLY thing that separates the two -- which is why `backfilledRowFromOutcome` places it unconditionally on this arm (WCONV-03 / D-69-04). Without it, the user could not tell the commands that a promotion brought from a plugin installed for the first time. The probe reports every companion loaded, so no soft-dep marker fires and this state isolates the marker. The marketplace was already added, so its header is the bare always-marketplace-header form (no status token). SEV-03 / A3 / D-68-04: a benign promotion is not a new degradation, so the row stays `info`; the trailing tally counts the row as one success, and the reload trailer follows it (D-08).

<!-- catalog-state: backfill-installed -->

```text
● local-mp [user]
  ● hello v1.0.0 (installed) {components now supported}

Reconcile: 1 success

/reload to pick up changes
```

### Apply growth move -- fully promoted in a session with no host workflow engine (WCONV-03 / WDEP-04)

The same promotion in the session the real population most likely renders it in first: the plugin declares `workflows`, the host workflow engine is not loaded, and both tokens land in ONE brace. The order is contractual, and these bytes are where it is pinned for a backfilled row: the convergence marker comes FIRST because the projection writes it into `reasons[]` as the caller, and `requires pi-dynamic-workflows` comes LAST because the resolve step appends the soft-dep markers after every caller-placed reason (MSG-GR-4 / D-16-15). `composeReasons` formats that resolved list. Severity stays `info` rather than the `warning` the standalone install row stamps for the same marker: this projection raises only on a malformed-frontmatter degrade its own re-materialization produced, so the SEV-01 companion raise does not fire here -- the same stance the sibling apply enable row takes.

<!-- catalog-state: backfill-installed-workflow-engine-absent -->

```text
● local-mp [user]
  ● hello v1.0.0 (installed) {components now supported, requires pi-dynamic-workflows}

Reconcile: 1 success

/reload to pick up changes
```

### Apply enable whose companion extension is unloaded (WR-06)

The load-time reconcile re-enabled a config-declared-enabled disabled record, and the ledger staged at least one agent or a hook that only pi-subagents can run (a hook on `SubagentStart` or `SubagentStop`, a tool hook whose exact-list matcher names only `Agent` and `Task`, or an `agent` hook, HMAT-01, D-RG13-04). The projected row derives its `dependencies` from the ledger's staged counts through the SAME seam the standalone `enable` row uses, so the `{requires pi-subagents}` marker fires here too -- it no longer depends on which surface drove the enable. Severity stays `info`: this projection applies the companion raise on NEITHER of its two arms (the sibling `plugin-installed` arm carries the marker at `info` as well), so the two arms of one file agree. The standalone `enable` verb, whose severity rule is the SEV-01 composition, DOES raise -- the marker is the shared fact, the severity stance is per surface.

<!-- catalog-state: reconcile-enable-soft-dep -->

```text
● local-mp [user]
  ● hello v1.0.0 (installed) {requires pi-subagents}

Reconcile: 1 success

/reload to pick up changes
```

### Apply install that lands disabled (DFEN-04 / OUT-01 / OUT-04)

The load-time counterpart of the standalone install-disabled row: the user hand-added a bare `"hello@mp": {}` entry, reloaded, and the plugin's own `defaultEnabled: false` declaration made the install land disabled. This is the COMMON way a plugin arrives inert, and nobody is watching a command run when it happens, so the row carries the same closed-set cause token and the same frozen enable-hint trailer the standalone row carries -- without them it would be indistinguishable from a disable the user asked for. The reload stamp is the one deliberate difference: this row shares the realized-transition arm every other reconcile disable uses, whereas the standalone row stamps `false` because nothing net entered or left Pi's resource view inside that command, so this report ends with the reload trailer (D-08). The trailing tally counts the row as one success.

<!-- catalog-state: reconcile-install-disabled -->

```text
● local-mp [user]
  ◍ hello v1.0.0 (disabled) {installs disabled}
    Run enable on this plugin to use its components.

Reconcile: 1 success

/reload to pick up changes
```

### Apply disable, declared dependency unsatisfied (LOAD-01)

`/claude:plugin apply`'s dependency check disabled a plugin whose declared dependency has no record in the scope; `pending` listed it first as `(will disable)` (D-21). The row reuses the realized `(disabled)` transition token -- the disable DID happen -- and carries `{dependency unsatisfied}`, the closed-set marker mirroring upstream's `dependency-unsatisfied` error code. The remedy names both parties and therefore cannot ride the token (a reason is 1-3 lowercase words, and the set is a closed literal union), so it rides the `cause:` trailer, the one channel in this grammar that interpolates an identifier. Each party is checked against the dependency token rule before it is quoted. A plugin or marketplace name its own marketplace chose reaches the state record with nothing but `assertSafeName` behind it, which admits quotes, commas and bidi controls, so a key that fails the rule is dropped and the sentence says `the declared dependency` or `this plugin` in its place. The row's own subject still names the held-down plugin, so the remedy stays actionable. This is the only `(disabled)` row that carries a cause line; the toggle disable and the `{installs disabled}` row above both omit it and stay byte-frozen. Severity is `warning`, not `info`: the disable was carried out in full, but the desired state -- the plugin loading -- was not reached. The disable is a CONSEQUENCE the config does not express, so it is never written back to `claude-plugins.json`; the record carries a `dependencyDisabled` marker instead, re-derived on every pass. A later `apply` that finds the dependency installed and enabled lifts the disable and the plugin returns to an ordinary `(installed)` row. The trailing tally counts the row as one warning, and the reload trailer follows it, because the disable unstaged what the session still has loaded (D-08).

<!-- catalog-state: reconcile-dependency-unsatisfied -->

```text
A plugin operation needs attention.

● mp [project]
  ◍ deploy-kit v1.0.0 (disabled) {dependency unsatisfied}
    cause: Install "secrets-vault@mp" or uninstall "deploy-kit@mp"

Reconcile: 1 warning

/reload to pick up changes
```

### Apply disable, declared dependency recorded but disabled (LOAD-01)

The second of the three shapes the dependency check reports when `/claude:plugin apply` disables a plugin. The dependency IS recorded in the scope, but its own record is disabled, so it materialized nothing for the dependent to load against. The token is the same `{dependency unsatisfied}` the missing-dependency row carries -- the dependency is not usable at all in both cases -- and only the remedy differs: it says enable rather than install, because an install remedy for a plugin that is already recorded would be false. Everything else about the row matches the state above: the realized `(disabled)` token, the `cause:` trailer as the only channel that may name both parties, `warning` severity, no write-back to `claude-plugins.json`, and a lift on the first pass that finds the dependency enabled again. The trailing tally counts the row as one warning.

<!-- catalog-state: reconcile-dependency-disabled -->

```text
A plugin operation needs attention.

● mp [project]
  ◍ deploy-kit v1.0.0 (disabled) {dependency unsatisfied}
    cause: Enable "secrets-vault@mp" or uninstall "deploy-kit@mp"

Reconcile: 1 warning

/reload to pick up changes
```

### Apply disable, declared dependency version unsatisfied (LOAD-01)

The third shape `/claude:plugin apply` disables a plugin for. The dependency is recorded AND enabled, and its recorded version falls outside the range the dependent declared. This row carries the second closed-set token, `{dependency version unsatisfied}`, mirroring upstream's second error code `dependency-version-unsatisfied`. The split is deliberate: the two remedies differ in kind -- one says install or enable a thing that is not usable, the other says move an existing thing's version -- so one token for both would make a grep for either fact return the other. The range on the cause line is every constraint the dependent declared for that dependency, as written and separated by commas as Claude Code prints them (INR-05): a `^2.0.0` renders as `^2.0.0`, and several declarations of one dependency render as their declared texts in declaration order. The satisfaction check still tests their intersection; only the reported text is the declared one. The verdict bounds the joined text once through the project renderer, so a pathological declared list ends with Claude Code's `… (+N chars)` overflow marker (D-PL3-10) instead of flooding the row. Severity, tally, write-back and lift behave exactly as on the two rows above.

<!-- catalog-state: reconcile-dependency-version-unsatisfied -->

```text
A plugin operation needs attention.

● mp [project]
  ◍ deploy-kit v1.0.0 (disabled) {dependency version unsatisfied}
    cause: Update "secrets-vault@mp" to satisfy ^2.0.0, or uninstall "deploy-kit@mp"

Reconcile: 1 warning

/reload to pick up changes
```

### Load or apply check, a declarer's dependencies cannot be read (REC-05)

The load-time dependency check could not read what one installed plugin declares, so it held no plugin in the scope down on this pass (D-05-07). The usual cause is a marketplace manifest that became invalid. A plugin the marketplace no longer lists is read from its installed copy (DLS-01), so it lands here only when that copy is gone or has no manifest -- for example a path-source plugin whose directory the marketplace deleted. The plugin stays installed and keeps loading; only the check is lost, so the row keeps the `(failed)` token at `warning` severity rather than `error`. The brace names the fault: `{not in manifest}` when the catalog dropped the plugin and its installed copy cannot be read. A marketplace manifest that fails to load takes the token `list` and `info` give the same fault: `{unparseable}` for malformed JSON, `{invalid manifest}` for a schema-invalid manifest, `{source missing}` when it is missing, `{permission denied}` when the process may not read it, and `{unreadable}` otherwise. A plugin `dependencies` value that does not parse is `{invalid manifest}`, and a plugin's own manifest that is present but cannot be used is `{unreadable manifest}`. The `cause:` trailer names the plugin and says why in fixed words this extension writes; it never carries manifest text. The check is re-run on every load and nothing is stored, so the row returns at each new session until the marketplace is repaired, the plugin is uninstalled, or the marketplace is removed. Only the first such plugin in a scope is reported per pass. A plugin this pass already reported as failed, or uninstalled, gets no second row; a success row for it (for example a config-driven disable) does not replace the warning. The trailing tally counts the row as one warning; no reload-hint.

<!-- catalog-state: reconcile-dependency-declarer-unreadable -->

```text
A plugin operation needs attention.

● mp [project]
  ⊘ deploy-kit (failed) {not in manifest}
    cause: cannot read the dependencies of deploy-kit@mp: not declared by its marketplace, and its installed copy cannot be read

Reconcile: 1 warning
```

### Load or apply warning, a plugin its marketplace no longer lists (REC-05 / DLS-01)

An enabled plugin stays installed after its marketplace's catalog dropped it. Claude Code reports this on every load as a `plugin-not-found` error and stops loading the plugin; Pi keeps it running and reads its dependencies from its installed copy (DLS-D1), so it still protects its dependencies and constrains other plugins. This row is Pi's counterpart to the upstream error: `(failed)` at `warning` severity with `{not in manifest}`, and a `cause:` line in upstream's words. It does not depend on the dependency check failing. A disabled plugin gets no row, because upstream raises the error only for plugins it loads. When the dependency check stops at a plugin whose installed copy cannot be read, that plugin gets the dependency-check row above instead; the check stops at the first such plugin, so any later one still gets this row. A plugin this pass already reported as failed, uninstalled, or disabled gets none. The row returns at each new session until the plugin is uninstalled or the marketplace lists it again. The trailing tally counts the row as one warning; no reload-hint.

<!-- catalog-state: reconcile-plugin-not-in-manifest -->

```text
A plugin operation needs attention.

● mp [project]
  ⊘ deploy-kit (failed) {not in manifest}
    cause: Plugin "deploy-kit" not found in marketplace "mp"

Reconcile: 1 warning
```

### Load or apply warning, a plugin its marketplace renamed or removed (D-CPL5-09)

The warning still appears for a dependency with no config key or one that an enabled plugin needs. If the catalog names a replacement, the warning gives its name. For a removal, the cause reads `Removed from the "mp" marketplace`. The plugin keeps running.

<!-- catalog-state: reconcile-plugin-renamed -->

```text
A plugin operation needs attention.

● mp [project]
  ⊘ deploy-kit (failed) {not in manifest}
    cause: Renamed to "deploy-tools" in the "mp" marketplace

Reconcile: 1 warning
```

### Load or apply warning, a renamed plugin that another plugin needs (D-CPL5-09)

An enabled plugin in the same scope still needs the old name. The warning names that plugin. The next `apply` can make the change once no enabled plugin needs the old name.

<!-- catalog-state: reconcile-renamed-plugin-needed -->

```text
A plugin operation needs attention.

● mp [project]
  ⊘ lib (failed) {not in manifest}
    cause: Renamed to "libs" in the "mp" marketplace. "app@mp" still needs "lib", so it stays

Reconcile: 1 warning
```

### Apply, plugins that their marketplace removed (D-CPL5-09)

The catalog maps old-theme and old-kit to `null`. Only old-kit was installed. The marketplace also dropped old-linter and set `forceRemoveDeletedPlugins`. Apply removes each key from both config files that contain it. It uninstalls old-kit and old-linter and keeps their data folders. With `autoapply` on, a load makes these changes without asking.

<!-- catalog-state: reconcile-removed-from-marketplace -->

```text
● mp [project]
  ⊘ old-theme (skipped) {removed from marketplace}
  ○ old-kit v1.0.0 (uninstalled) {removed from marketplace, data kept}
  ○ old-linter v2.0.0 (uninstalled) {removed from marketplace, data kept}
    cause: the marketplace "mp" sets "forceRemoveDeletedPlugins" and no longer lists the plugin

Reconcile: 3 successes

/reload to pick up changes
```

### Apply moved a plugin to its new name (D-CPL5-09)

Apply kept the old data folder. If the user disabled the old plugin, the replacement ends with a `(disabled)` row and no reason. The old plugin leaves before the new one installs, so the replacement can reuse its commands, agents and workflows even when its manifest keeps the old name. Names owned by other plugins remain reserved. A package manager warning leaves the new plugin installed. If a staging write fails after uninstall, the new key and old data remain. Fix the cause, run `/claude:plugin apply` again, then `/reload`. The retry installs the new plugin.

<!-- catalog-state: reconcile-renamed-plugin-moved -->

```text
● mp [project]
  ○ deploy-kit v1.0.0 (uninstalled) {renamed, data kept}
    cause: renamed to "deploy-tools" in the marketplace "mp"
  ● deploy-tools v1.1.0 (installed)

Reconcile: 2 successes

/reload to pick up changes
```

### Apply kept the old plugin after the replacement failed its checks (D-CPL5-09)

The source is missing. A name conflict or a required dependency that fails its checks also leaves both keys and the installed plugin alone. If the replacement needs `--partial`, install it by hand. Uninstall the old plugin first if the names clash.

<!-- catalog-state: reconcile-rename-refused -->

```text
A plugin operation has failed.

● mp [project]
  ⊘ deploy-tools (failed) {source missing}
    cause: the plugin "deploy-kit" stays as it is

Reconcile: 1 failure
```

### Apply moved the key of a renamed plugin that is not installed (D-CPL5-09)

Only the key changes for deploy-kit. With no installed copy to lose, apply goes straight to the install of deploy-tools.

<!-- catalog-state: reconcile-renamed-key -->

```text
● mp [project]
  ⊘ deploy-kit (skipped) {renamed}
    cause: renamed to "deploy-tools" in the marketplace "mp"
  ● deploy-tools v1.1.0 (installed)

Reconcile: 2 successes

/reload to pick up changes
```

### Load or apply warning, a plugin whose recorded options do not parse (D-PG10-25)

An enabled plugin whose install record holds its options in a form that does not parse, for example after a hand edit. The extension does not guess at the options: it refuses every part of the plugin that names one. Pi's built-in MCP does not register such a server, pi-mcp-adapter gets the server's `mcp-adapter.json` entry with `"disabled": true`, an exec-form hook that names an option fails as unreadable, a skill or a command that names one does not start, an agent keeps the reference in its text (D-PO2-07), and no option variable is set. The row is `(failed)` at `warning` severity with `{unreadable}`, and its `cause:` line names the parse failure and the remedy. It follows the delisted rows, and a plugin this pass already reported, uninstalled, or disabled gets none. A disabled plugin gets no row. The row returns at each new session until an `enable`, a `reinstall`, or an `update` that restages writes the options again. The cause line names `disable` and `enable`, which keep the plugin's data. `list` and `info` show the same fault as `{unreadable}` on the plugin's row, after any other reason, a disabled row included. The trailing tally counts the row as one warning; no reload-hint.

<!-- catalog-state: reconcile-plugin-options-unreadable -->

```text
A plugin operation needs attention.

● mp [project]
  ⊘ deploy-kit (failed) {unreadable}
    cause: The plugin options in the install record of deploy-kit@mp do not parse (userConfig is not an object). Run /claude:plugin disable deploy-kit@mp --scope project and then /claude:plugin enable deploy-kit@mp --scope project to restore them.

Reconcile: 1 warning
```

### Load or apply warning, a saved option value that does not fit (D-PO1-08)

An enabled plugin with a value that does not fit its option, under `pluginConfigs` in the user's `claude-plugins.json` or under `pluginSecrets` in the user's `claude-plugins.secrets.json`. The option has no value, not even its default. Each hook, skill, and command that names it does not start, each MCP server that names it is held back, and an agent that names it keeps the reference and still runs (D-PO1-05, D-PO2-07). A skill, a command, or an agent that names a sensitive option never shows its value and still runs (D-PO4-04). The row is `(failed)` at `warning` severity with `{invalid options}`. It has one `cause:` line for each refused option, in the order of the manifest, and then the way out. No line repeats a saved value (D-PO1-09). The saved value of a key that the plugin does not declare has a row only when it is too long for an environment variable. Its line comes after those of the declared options, and the last line names the entry to correct by hand. A refusal of more than one kind has a line for each kind. When `claude-plugins.secrets.json` cannot be read and no option of the plugin waits for it, the line `Correct the user's claude-plugins.secrets.json first, because its values cannot be read.` stands before the command, because `configure` saves nothing until then (D-PO4-02). The row follows the same rules as the row above: a plugin that this pass already reported gets none, a disabled plugin gets none, and it returns at each load until the value is corrected. `list` and `info` show the same reason. The trailing tally counts the row as one warning; no reload-hint.

<!-- catalog-state: reconcile-plugin-options-refused -->

```text
A plugin operation needs attention.

● mp [project]
  ⊘ deploy-kit (failed) {invalid options}
    cause: count: It takes a number between 1 and 5.
    cause: mode must be one of: fast, slow
    cause: Run /claude:plugin configure deploy-kit@mp KEY=VALUE to save a new value, and then run /reload.

Reconcile: 1 warning
```

### Load or apply warning, saved option values that cannot be read (D-PO1-08)

The saved values cannot be read, for example because `pluginConfigs` is not an object. Nobody knows then whether the user saved a value, so no option takes its default. Each hook, skill, and command that names an option does not start, and an agent keeps the reference (D-PO2-07). Each enabled plugin that declares an option gets the row, in both scopes, and a plugin with no option gets none. The first `cause:` line names every option of the plugin and what is wrong in the file, and the second line names the file to correct. The extension does not change the file. Severity `warning`; no reload-hint.

<!-- catalog-state: reconcile-saved-options-unreadable -->

```text
A plugin operation needs attention.

● mp [project]
  ⊘ deploy-kit (failed) {unreadable}
    cause: The saved values of count, mode cannot be read, because "pluginConfigs" in claude-plugins.json is not an object.
    cause: Correct the user's claude-plugins.json, and then run /reload.

Reconcile: 1 warning
```

### Load or apply warning, secrets that cannot be read (D-PO4-02)

The user's `claude-plugins.secrets.json` cannot be read, for example because it is not JSON. Nobody knows then whether the user saved a secret, so a sensitive option with no value in `claude-plugins.json` has no usable value, and each hook that names it does not start. Every other option works as before. Each enabled plugin with such an option gets the row, in both scopes, and a plugin with no sensitive option gets none. The first `cause:` line names the sensitive options and what is wrong with the file, and the second line names the file to correct. No line holds a part of the file (D-PO1-09). When `claude-plugins.json` cannot be read either, the row has a line of each kind for each file, `claude-plugins.json` first. A saved value that does not fit its option has its line after those of the files, and its way out comes last. The extension does not change the file. Severity `warning`; no reload-hint.

<!-- catalog-state: reconcile-saved-secrets-unreadable -->

```text
A plugin operation needs attention.

● mp [project]
  ⊘ deploy-kit (failed) {unreadable}
    cause: The saved values of token cannot be read, because claude-plugins.secrets.json cannot be read.
    cause: Correct the user's claude-plugins.secrets.json, and then run /reload.

Reconcile: 1 warning
```

### Apply install failed by a dependency (RESV-06)

The `apply` counterpart of the standalone dependency-cascade `{dependency failed}` row. The user declared `hello@mp` in `claude-plugins.json` and ran `/claude:plugin apply`; `hello` declares a dependency the marketplace does not declare, so the cascade fails before `hello`'s own ledger runs. A normal load only reports the pending install. A load with `autoapply` on runs this `apply` path. Reconcile drives exactly one orchestrated outcome for `hello@mp` (it does not install the dependency separately), so the two-row standalone form -- a dependency row plus a `{dependency failed}` root row -- collapses onto the ONE row reconcile can render: the requesting plugin's own row carries `{dependency failed}` and the failing dependency's own cause line, sourced from the SAME `DependencyCascadeError` the standalone cascade's dependency row carries (`orchestrators/plugin/install-cascade.messaging.ts::cascadeFailureCause`). Every reason the closed-set dependency-cascade vocabulary can classify a cascade failure with (`{dependency cycle}`, `{dependency marketplace not added}`, `{no matching version}`, `{version conflict}`, ...) reaches this surface the same way; only `{dependency failed}` is shown here. A plugin's own (non-dependency) failure is unaffected and keeps its ordinary reason (e.g. `{not in manifest}`, `{source missing}`) with no cause line. The trailing tally counts the row as one failure. Severity: `error`; no reload-hint.

<!-- catalog-state: reconcile-install-dependency-failed -->

```text
A plugin operation has failed.

● mp [project]
  ⊘ hello (failed) {dependency failed}
    cause: Dependency "missing@mp" is not declared by its marketplace.

Reconcile: 1 failure
```

### Apply installed a missing declared dependency (MISS-01)

`/claude:plugin apply` installs a declared dependency the scope lacks through the install cascade, on every run (D-02 supersedes D-09-13), with provenance `dependency`. One `(installed) {dependency installed}` row renders per materialized member, under the member's own marketplace block, with its bare name -- the block header carries the marketplace half of the key, so a cross-marketplace member files under its own marketplace (D-09-09). No cause line rides the row, and `info` answers who declares it: `apply`, on the dependent's behalf. Each member's row also carries its own ledger run's `{orphan rewake}`, `{hook type mismatch}`, and `{hook matcher mismatch}` signals (still `info`) and its `{malformed skill}` / `{malformed command}` signals (raising it to `warning`), and any member that fell back to its current copy carries `{dependency current copy}` after `{dependency installed}`. The dependent the install satisfied comes back up in the same `apply` as an ordinary `(installed)` row (D-09-07). Nothing is written to `claude-plugins.json` (D-04-02). A member the cascade found already installed renders no row (D-09-11).

<!-- catalog-state: reconcile-dependency-installed -->

```text
● mp [project]
  ● secrets-vault v1.0.0 (installed) {dependency installed}
  ● deploy-kit v1.0.0 (installed)

Reconcile: 2 successes

/reload to pick up changes
```

### Apply could not install a missing declared dependency (MISS-02)

`/claude:plugin apply` installs a missing declared dependency and the install cascade fails, so the failing dependency reports on its OWN row through the same `plugin-install-failed` outcome and `classifyOrchestratorThrow` path the config-install row uses (D-09-10): a closure or constraint failure the cascade wraps as `DependencyCascadeError` renders `{dependency failed}` with the redacted specific reason on the cause line (`is not declared by its marketplace`, `requires marketplace "mp", which is not added`, `has no release tag satisfying`, ...), and only a failure of the dependency's own ledger keeps its specific token (`{not in manifest}`, `{network unreachable}`, ...). A partial rollback keeps the dependency's `{rollback partial}` token and the same ordered phase children that `install` renders (MIM-05). No marketplace is added or cloned to satisfy a declaration (D-03-08). The dependent gets the LOAD-01 `(disabled) {dependency unsatisfied}` row with the install remedy from the re-derived check, or no row at all when it was already down. Nothing is half-materialized (D-03-07, NFR-3); the `apply` completes; and the install is retried on the next `apply` while the declaration stays unsatisfied, each attempt reporting the failure row alone once the dependent is down (D-09-14). Severity: `error`; the trailing tally counts one failure and one warning, and the dependent's disable row brings the reload trailer (D-08).

<!-- catalog-state: reconcile-dependency-install-failed -->

```text
A plugin operation has failed.

● mp [project]
  ⊘ secrets-vault (failed) {dependency failed}
    cause: Dependency "crypto-core@mp" is not declared by its marketplace.
  ◍ deploy-kit v1.0.0 (disabled) {dependency unsatisfied}
    cause: Install "secrets-vault@mp" or uninstall "deploy-kit@mp"

Reconcile: 1 failure, 1 warning

/reload to pick up changes
```

A missing dependency from the `anthropic-plugin-directory` marketplace installs the copy its catalog entry lists, never a release tag (GV-01). When that copy's `plugin.json` version falls outside the declared ranges, or it declares none, the dependency's row reads `{version conflict}` and carries Claude Code's own cause. The cause names each installed plugin whose declaration carries one of the ranges, as Claude Code names them when it installs a missing dependency.

<!-- catalog-state: reconcile-dependency-directory-pin-unsatisfied -->

```text
A plugin operation has failed.

● anthropic-plugin-directory [project]
  ⊘ secrets-vault (failed) {version conflict}
    cause: "secrets-vault" from the Anthropic Directory is pinned to its listed commit (version 1.0.0), which does not satisfy ^2.0.0 required by "deploy-kit".
  ◍ deploy-kit v1.0.0 (disabled) {dependency unsatisfied}
    cause: Install "secrets-vault@anthropic-plugin-directory" or uninstall "deploy-kit@anthropic-plugin-directory"

Reconcile: 1 failure, 1 warning

/reload to pick up changes
```

### Apply refused a foreign missing dependency

The original declaration from `a@alpha` needs `b@beta`. The `alpha` marketplace does not list `beta` in `allowCrossMarketplaceDependenciesOn`, so the dependency install fails before B's cascade starts. The failed row names the first eligible original declarer and the policy root. The dependent gets the `{dependency unsatisfied}` disable row. Install B by name or change the list in `alpha`'s `marketplace.json`, then run `/claude:plugin apply` again. No marketplace is added and no dependency is partly installed. Severity: `error`; the disable row brings the reload trailer (D-08).

<!-- catalog-state: reconcile-dependency-cross-marketplace -->

```text
A plugin operation has failed.

● alpha [project]
  ◍ a v1.0.0 (disabled) {dependency unsatisfied}
    cause: Install "b@beta" or uninstall "a@alpha"

● beta [project]
  ⊘ b (failed) {cross-marketplace}
    cause: Dependency "b@beta", declared by "a@alpha", is from marketplace "beta", which root marketplace "alpha" does not allow. Install "b@beta" manually first, or add "beta" to allowCrossMarketplaceDependenciesOn in the marketplace.json for root marketplace "alpha".

Reconcile: 1 failure, 1 warning

/reload to pick up changes
```

### Apply moved a plugin to the version its catalog offers (APL-02 / D-08 / D-26)

After its plan, `apply` runs the planner `pending` uses over each scope it changed and checks each enabled plugin for a new version, a new path source root, new component names or a larger supported set under the rules above. The move runs the runner `update` uses, not reinstall: the plugin data directory and the agent files a user edited are kept, a present git mirror is read without a fetch, and only a cache miss clones (D-11, D-26). The catalog chooses the version and no release tag is searched (D-23), so the row carries no range disclosure. A record already installed partial moves with `--partial`'s consent and reports `(partially-installed)` when a kind drops. Severity `info`; the reload trailer, because the running session has not loaded the new version (D-08).

<!-- catalog-state: apply-updated -->

```text
● mp [project]
  ● demo v1.0.0 → v1.1.0 (updated)

Reconcile: 1 success

/reload to pick up changes
```

### Apply with new component names

The plugin keeps its version and changes the prefix of its components.

<!-- catalog-state: apply-component-names -->

```text
● mp [project]
  ● demo v1.0.0 (updated)
    component names: demo: → tools:

Reconcile: 1 success

/reload to pick up changes
```

### Apply kept a move a dependent's range holds (APL-02 / D-12)

A catalog move whose version a dependent's declared range does not admit stays put. `apply` reports the row `pending` lists for it, `update`'s range-hold row, and `pending` keeps listing it (D-12). No runner runs for it, so nothing is written. Severity `warning`; summary line prepended; no reload-hint.

<!-- catalog-state: apply-update-held -->

```text
A plugin operation needs attention.

● mp [project]
  ⊘ lib v1.0.0 (skipped) {dependents constrain}
    cause: version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "app@mp"

Reconcile: 1 warning
```

### Apply installs one optional plugin and skips another

The skip raises the severity to `warning`. Reload to use the two installed plugins.

<!-- catalog-state: apply-optional-dependency -->

```text
A plugin operation needs attention.

● mp [project]
  ● app v1.0.0 (installed)
  ● helper v1.0.0 (installed) {dependency installed}
  ⊘ gone (skipped) {not in manifest}
    cause: app@mp lists it as optional -> Plugin "gone" not found in marketplace "mp".

Reconcile: 1 warning, 2 successes

/reload to pick up changes
```

### Apply kept a move that needs consent (APL-02 / D-12 / D-24)

A clean record whose catalog candidate resolves `partially-available` stays put, because the move would drop components without consent (WCONV-01). `apply` reports the decline row `pending` lists, with the hint naming the per-plugin consent command, since `apply` takes no `--partial` (D-24). Severity `warning`; summary line prepended; no reload-hint.

<!-- catalog-state: apply-update-partial-consent -->

```text
A plugin operation needs attention.

● mp [project]
  ● demo v1.0.0 (partially-upgradable) {unsupported component}
    Run update --partial on this plugin to update it with the supported components.

Reconcile: 1 warning
```

### Apply could not materialize a move (APL-02 / D-13)

A move that fails while it materializes, such as a source file `apply` cannot read, reports `(failed)` with its closed-set reason and the move it attempted, never the raw error text (T-55-02-02). The record keeps its version, and the next move still runs. `apply` is safe to retry: the next run plans the same move again (NFR-3). Severity `error`; summary line prepended; the realized move beside it brings the reload trailer.

<!-- catalog-state: apply-update-failed -->

```text
A plugin operation has failed.

● mp [project]
  ⊘ alpha v1.0.0 → v1.1.0 (failed) {permission denied}
  ● beta v1.0.0 → v1.1.0 (updated)

Reconcile: 1 failure, 1 success

/reload to pick up changes
```

______________________________________________________________________

## `/claude:plugin reset`

D-NBC-01 / D-NBC-04 / D-NBC-05: `reset` deletes the derived files of a scope and rebuilds them from the scope's config. It sweeps each selected scope first, project before user, or user before project when both are of another generation: under the scope's lock it removes the scope's derived files in the D-NBC-05 order, clearing the installation records last. If the scope has declined optional dependencies, `state.json` keeps those choices (D-CPL5-07). Then it rebuilds the user scope, then the project scope, through `apply`'s step code, because a project rebuild reads the user scope's records. The sweep writes a missing `claude-plugins.json` from the records (RST-06). The rebuild changes or removes keys only for plugins that their marketplace renamed or removed. It installs each plugin as declared (D-NBC-04, D-CPL5-09). `--scope` resets that scope alone. With no `--scope`, `reset` runs on the scopes whose `state.json` is of another generation, or on both scopes when neither is (GEN-02). The generation gate lets `reset` run while a scope is of another generation (GEN-03).

Reset reports one `reconcile-applied-cascade` under the tally label `Reset`. Its rows are `apply`'s rows, under `apply`'s row policies, which `RESET_APPLIED_CONTEXT` shares. Besides the rows of what the rebuild brings back, the report holds the rows the rebuild leaves out: an `(installed) {dependency installed}` row for each dependency the install step brought in, and an `(uninstalled)` or `(removed)` row for each plugin or marketplace recorded before the sweep that the rebuild did not bring back (RST-07). The `(uninstalled)` row says when the marketplace renamed or removed the plugin. The `/reload to pick up changes` trailer follows the tally whenever a row stamps a reload. A JSON consumer tells a reset report from an `apply` report by `origin.commandId`, which is `plugin reset`.

### Rebuilt cascade over both scopes

A reset with no `--scope` over both scopes. The user scope's rebuild adds `fixtures` and installs `alpha`. The project scope's rebuild adds `tools`, installs `app`, and installs `app`'s dependency `lib`; its config no longer declares `extras`, so `helper` and `extras` get the rows of what the reset removed for good (RST-07). Severity `info`; no summary line. The tally counts all seven rows, and the reload trailer follows it (D-NBC-01).

<!-- catalog-state: rebuilt-cascade -->

```text
● extras [project] (removed)
  ○ helper v1.0.0 (uninstalled)

● fixtures [user] (added)
  ● alpha v1.0.0 (installed)

● tools [project] (added)
  ● app v1.0.0 (installed)
  ● lib v1.2.0 (installed) {dependency installed}

Reset: 7 successes

/reload to pick up changes
```

### Data kept under `--keep-data`

The rebuilt cascade above, run with `--keep-data`. The flag keeps every plugin's data directory, so every plugin row of the run says so, after its own reasons: `{data kept}` on the installed and uninstalled rows, and `{dependency installed, data kept}` on the dependency row (D-NBC-02, DATA-01). Marketplace rows carry no such reason. Reset's `(uninstalled)` rows show their reasons, as `apply`'s do. Severity `info`; no summary line; the reload trailer follows the tally.

<!-- catalog-state: data-kept -->

```text
● extras [project] (removed)
  ○ helper v1.0.0 (uninstalled) {data kept}

● fixtures [user] (added)
  ● alpha v1.0.0 (installed) {data kept}

● tools [project] (added)
  ● app v1.0.0 (installed) {data kept}
  ● lib v1.2.0 (installed) {dependency installed, data kept}

Reset: 7 successes

/reload to pick up changes
```

### Config written from the records

A reset of the project scope whose base config is missing while its records name something to declare. Before the rebuild, the sweep writes `claude-plugins.json` from the records, and the rebuild then installs what it declares (RST-06). The file's block has the status `added` and no plugin rows; the tally counts it as one success. Severity `info`; no summary line; the reload trailer follows the tally.

<!-- catalog-state: config-written -->

```text
● claude-plugins.json [project] (added)

● fixtures [project] (added)
  ● demo v1.0.0 (installed)

Reset: 3 successes

/reload to pick up changes
```

### Reset installs a renamed plugin under its new name (D-CPL5-09)

After reset adds the marketplace, it changes the key in each config file that holds it. With `--keep-data`, the old plugin's row says `{renamed, data kept}`. Its data stays under its old name.

<!-- catalog-state: plugin-renamed -->

```text
● mp [project] (added)
  ○ deploy-kit v1.0.0 (uninstalled) {renamed}
    cause: renamed to "deploy-tools" in the marketplace "mp"
  ● deploy-tools v1.1.0 (installed)

Reset: 3 successes

/reload to pick up changes
```

### Refused scope -- a `state.json` this release cannot read

A reset of the project scope whose `state.json` names a schema version that reset's reader refuses. The scope gets one failed block, named by the file, with its reason and a cause that holds the file name only. Reset changes nothing in that scope, and the next scope still runs (D-NBC-05, RST-08). The same block reports a scope that shares its workflow folder and has an enabled plugin with workflows, when the `state.json` of the other scope, or of the project in the home folder, cannot be read. Its cause then names that record and the `reset --keep-data` to run for it, and asks to reset this scope again after that (D-SI-02). It also reports a project scope that declares a plugin while the user scope's `state.json` is of an earlier release or cannot be read, because the rebuild looks up marketplaces there (D-NBC-01). Severity `error`; the summary line comes first. The tally counts the block header and its row as two failures. No row stamps a reload, so no reload trailer follows.

<!-- catalog-state: refused-unreadable-state -->

```text
Some operations have failed.

⊘ state.json [project] (failed) {unreadable}
  ⊘ state.json (failed) {unreadable}
    cause: state.json at state.json has an unsupported schema version; move state.json aside, then run /claude:plugin reset again with --keep-data

Reset: 2 failures
```

### Refused scope -- a held lock

A reset with no `--scope` while another process holds the project scope's state lock. The project scope gets one failed block, named by `state.json`, with `{lock held}` and the lock's cause; reset changes nothing in that scope. The user scope still resets and rebuilds (D-NBC-05, RST-08). Severity `error`; the summary line comes first. The user scope's install stamps a reload, so the reload trailer follows the tally.

<!-- catalog-state: refused-lock-held -->

```text
Some operations have failed.

● fixtures [user] (added)
  ● alpha v1.0.0 (installed)

⊘ state.json [project] (failed) {lock held}
  ⊘ state.json (failed) {lock held}
    cause: Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it completes.

Reset: 2 failures, 2 successes

/reload to pick up changes
```

### Nothing to change

A reset whose sweeps and rebuilds produced no row, such as a reset of two empty scopes. Reset emits the standalone `reconcile-pending-empty` advisory in its own wording, and writes no config (RST-07). A JSON consumer tells it from `apply`'s advisory by `origin.commandId`. Severity `info`; no reload hint; no summary line.

<!-- catalog-state: nothing-to-change -->

```text
Reset: nothing to change.
```

______________________________________________________________________

## state-generation-skipped

GEN-02: the load (`orchestrators/reconcile/load.ts`) emits this warning once for each scope whose `state.json` is of another generation, project first, before any other row. The load then leaves every file of that scope as it was: it runs no apply step, read pass, MCP load step, pending block, or hook routing rebuild for it. The warning is a raw surface, not a `NotificationMessage`; `notifyStateGenerationSkipped` sends it with severity `warning`, and it carries no reload hint and no summary line. The schema version it shows is the generation the file names (`storedGeneration`): the decimal number of `schemaVersion`, `none` when the file has no `schemaVersion`, or `unknown` for any other value. This release reads only generation `4` (`STATE_SCHEMA_VERSION`). The remedy comes from `stateGenerationRemedy`. For a generation an earlier release wrote (`none`, `1`, `2`, `3`) it names the reset that rebuilds the scope. For any other generation it first asks the user to move `state.json` aside, because reset's reader refuses a newer or unknown generation.

### Earlier generation

The user scope's `state.json` names schema version `3`, which an earlier release wrote. The remedy names the reset of that scope. Severity `warning`; no reload hint (GEN-02).

<!-- catalog-state: earlier -->

```text
user scope skipped: this release does not read its state.json (schema version 3). Run /claude:plugin reset --scope user --keep-data to rebuild it.
```

### Newer or unknown generation

The user scope's `state.json` names schema version `5`, which no earlier release wrote. Reset's reader refuses that generation, so the remedy first asks the user to move `state.json` aside. Severity `warning`; no reload hint (GEN-02).

<!-- catalog-state: newer-or-unknown -->

```text
user scope skipped: this release does not read its state.json (schema version 5). A newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --scope user --keep-data to rebuild it.
```

### Both scopes of another generation

The project scope's `state.json` names schema version `3`, and the user scope's is of another generation too, so the project finding sets `bothScopes` (`otherGenerationScopes`). The remedy names the bare `/claude:plugin reset`, which runs on every scope of another generation, because a project rebuild reads the user scope's records (D-NBC-01). The user scope's own warning follows as a separate notification, with its own remedy. Severity `warning`; no reload hint (GEN-02).

<!-- catalog-state: both-scopes -->

```text
project scope skipped: this release does not read its state.json (schema version 3). Run /claude:plugin reset --keep-data to rebuild it.
```

______________________________________________________________________

## state-generation-refused

GEN-03: the generation gate (`edge/state-generation-gate.ts`) refuses every command while a scope's `state.json` is of another generation, except the commands it exempts (`EXEMPT_COMMAND_IDS`): `plugin reset`, `plugin help`, `marketplace help`, and `plugin reload`. It sends one refusal for each scope of another generation, project first, and the command changes nothing. The refusal is a raw surface, not a `NotificationMessage`; `notifyStateGenerationRefused` sends it with severity `error`, and it carries no reload hint and no summary line. The LLM tools give the same words through `stateGenerationRefusalText`. The schema version and the remedy follow the rules of `state-generation-skipped` above.

### Earlier generation

The user scope's `state.json` has no `schemaVersion`, so it names generation `none`, which the earliest releases wrote. The remedy names the reset of that scope. Severity `error`; no reload hint (GEN-03).

<!-- catalog-state: earlier -->

```text
user scope refused: this release does not read its state.json (schema version none), so nothing was changed. Run /claude:plugin reset --scope user --keep-data to rebuild it.
```

### Newer or unknown generation

The project scope's `state.json` holds a `schemaVersion` that is not a finite number, so it names generation `unknown`. Reset's reader refuses that generation, so the remedy first asks the user to move `state.json` aside. Severity `error`; no reload hint (GEN-03).

<!-- catalog-state: newer-or-unknown -->

```text
project scope refused: this release does not read its state.json (schema version unknown), so nothing was changed. A newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --scope project --keep-data to rebuild it.
```

### Both scopes of another generation

The project scope's `state.json` names schema version `3`, and the user scope's is of another generation too, so the project finding sets `bothScopes` (`otherGenerationScopes`). The remedy names the bare `/claude:plugin reset`, which runs on every scope of another generation, because a project rebuild reads the user scope's records (D-NBC-01). The user scope's own refusal follows as a separate notification, with its own remedy. Severity `error`; no reload hint (GEN-03).

<!-- catalog-state: both-scopes -->

```text
project scope refused: this release does not read its state.json (schema version 3), so nothing was changed. Run /claude:plugin reset --keep-data to rebuild it.
```

______________________________________________________________________

## scope-roots-shared

ISO-01: a read-only command (`list`, `info`, `search`, `pending`, `marketplace list`, `marketplace info`, `autoapply` with no value, and `configure` with only a plugin) and the load send this warning once when this project's `.pi` folder is the Pi agent folder, or may be. A shared store is read once, under the user scope, so its plugins never show twice. When the extension cannot tell whether the two folders are one, it reads only the user scope. A command sends the warning before its own outcome, and the warning never counts as that outcome. The warning is a raw surface, not a `NotificationMessage`; `notifyScopeRootsShared` sends it with severity `warning`, and it carries no reload hint and no summary line. The LLM tools give the same words through `scopeRootsSharedText`. The text names this project's `.pi` folder and `PI_CODING_AGENT_DIR`, never an absolute path or the value of the variable.

### Shared store

This project's `.pi` folder is the Pi agent folder, so the project scope is read as the user scope. Severity `warning`; no reload hint (ISO-01).

<!-- catalog-state: shared -->

```text
project scope read as the user scope: this project's .pi folder is also the Pi agent folder, so its plugins show once, under the user scope, and commands that change plugins are refused. Point PI_CODING_AGENT_DIR at a folder outside this project's .pi folder, or start Pi from another folder.
```

### Uncertain store

The extension could not tell whether this project's `.pi` folder is the Pi agent folder, for example because a link on the way is dangling, so it skips the project scope. Severity `warning`; no reload hint (ISO-01).

<!-- catalog-state: uncertain -->

```text
project scope skipped: it is not clear whether this project's .pi folder is also the Pi agent folder, so only the user scope is read, and commands that change plugins are refused. Point PI_CODING_AGENT_DIR at a folder outside this project's .pi folder, or start Pi from another folder.
```

______________________________________________________________________

## scope-roots-refused

ISO-03 / D-SI-01: every command that can write either scope refuses while this project's `.pi` folder is the Pi agent folder, or may be. One refusal covers both scopes, and the command changes nothing. The way out is to point `PI_CODING_AGENT_DIR` at a folder outside this project's `.pi` folder, or to start Pi from another folder, and then retry. The refusal is a raw surface, not a `NotificationMessage`; `notifyScopeRootsRefused` sends it with severity `error`, and it carries no reload hint and no summary line. It is the command's outcome. The text names no absolute path.

### Shared store

This project's `.pi` folder is the Pi agent folder, so both scopes share one store. Severity `error`; no reload hint (ISO-03).

<!-- catalog-state: shared -->

```text
project and user scopes refused: this project's .pi folder is also the Pi agent folder, so both scopes share one store, and nothing was changed. Point PI_CODING_AGENT_DIR at a folder outside this project's .pi folder, or start Pi from another folder, then retry.
```

### Uncertain store

The extension could not tell whether this project's `.pi` folder is the Pi agent folder, so it refuses as if they were one. Severity `error`; no reload hint (ISO-03).

<!-- catalog-state: uncertain -->

```text
project and user scopes refused: it is not clear whether this project's .pi folder is also the Pi agent folder, so nothing was changed. Point PI_CODING_AGENT_DIR at a folder outside this project's .pi folder, or start Pi from another folder, then retry.
```

______________________________________________________________________

## workflow-folder-shared

WISO-05 / D-SI-02: the load sends this warning when this project's `.pi/workflows` folder is your user workflow folder, or may be, and the records of the project scope already keep workflows there. Those workflows show in every project. The extension does not move, copy, or delete them; the warning names the plugins and the fix: uninstall them at project scope and install them at user scope. The warning is a raw surface, not a `NotificationMessage`; `notifyWorkflowFolderShared` sends it with severity `warning`, and it carries no reload hint and no summary line. Each load sends it at most once, before its other plugin rows, and only when Pi trusts the project, the two scope roots are distinct, and the project's records are of this generation and can be read. A pi-subagents child sends none. It is never a command's outcome. The text names the folders in words, never an absolute path, and it does not name `PI_CODING_AGENT_DIR`, because setting it to the default agent folder moves the user workflow folder and hides the user's workflows.

### Shared folder

This project's `.pi/workflows` folder is your user workflow folder, and two project plugins keep workflows there. Severity `warning`; no reload hint (WISO-05).

<!-- catalog-state: shared -->

```text
project workflows show in every project: this project's .pi/workflows folder is your user workflow folder, and these project plugins keep workflows there: review@tools, triage@tools. To fix it, uninstall them at project scope and install them at user scope.
```

### Uncertain folder

The extension could not tell whether this project's `.pi/workflows` folder is your user workflow folder, and two project plugins keep workflows there. Severity `warning`; no reload hint (WISO-05).

<!-- catalog-state: uncertain -->

```text
project workflows may show in every project: it is not clear whether this project's .pi/workflows folder is your user workflow folder, and these project plugins keep workflows there: review@tools, triage@tools. To fix it, uninstall them at project scope and install them at user scope.
```

______________________________________________________________________

## `/claude:plugin marketplace remove <name>`

Single-marketplace command that cascades plugin unstaging.

### Clean removal

<!-- catalog-state: clean -->

```text
● local-mp [user] (removed)
  ○ helper (uninstalled)

/reload to pick up changes
```

Clean (no-failure) removal carries one `PluginUninstalledMessage` row (`○` glyph, `(uninstalled)` token) per successfully unstaged plugin (D-22-02). The name-only row has no `v<version>` token because the `successfullyUnstaged` accumulator is a `string[]` of plugin names. The reload-hint fires because at least one `uninstalled` plugin row stamps `needsReload: true` (SNM-33 / D-22-01). An empty `marketplace remove` (no plugins were staged) renders the header alone with no trailer (G-MIL-02).

A named remove changes only its target layer: the base config (`claude-plugins.json`), or the local config (`claude-plugins.local.json`) with `--local` (LAYER-02). When the other layer still declares the marketplace, the remove renders this same `(removed)` row with one `(uninstalled)` child for each plugin that only the target layer declares. The marketplace then stays recorded and listed, because the other layer still declares it (LAYER-03). A remove that keeps a dependency another plugin still needs also renders this row, and the marketplace stays recorded and listed while it holds that dependency (LAYER-03). A dependency that the remove takes renders as a plain `(uninstalled)` row, the same as any other plugin.

### Partial removal (some plugins unstaged, others failed)

<!-- catalog-state: partial -->

```text
Some operations have failed.

⊘ local-mp [user] (failed)
  ○ helper (uninstalled)
  ⊘ tool (failed) {permission denied}
    cause: EACCES: permission denied

/reload to pick up changes
```

Marketplace header is `failed` (the marketplace remove did not fully complete). Plugin rows mix outcomes: `helper` uninstalled successfully (`○` glyph, `(uninstalled)` token); `tool` failed (`⊘` glyph, `{permission denied}` reason, 4-space-indent cause-chain trailer). Reload-hint fires because the `uninstalled` row stamps `needsReload: true` (RLD-02). Severity: `error` (the `failed` row stamps `error`, SEV-02).

`notify()` emits no free-text retry sentence above the reload-hint: `NotificationMessage` cannot express one (D-17-09).

### Failure -- missing marketplace (explicit `--scope`)

Triggered when `marketplace remove <name> --scope <scope>` targets a name that is NOT present in the requested scope (ATTR-06 / S3). The orchestrator's pre-guard existence check routes the miss to the standalone `MarketplaceNotAddedMessage` `{marketplace not added}` variant (`kind: "marketplace-not-added"`, `name`, `scope`) and returns BEFORE entering `withStateGuard` -- no raw `MarketplaceNotFoundError` escapes past the orchestrator (D-48-C Shape 1), and state is left untouched. The variant carries the requested `[scope]` bracket (SCOPE-01). Routed via `isInfoKind` -> `error` severity, no reload-hint. Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the bare detail row as its own block (GRAM-01 / GRAM-02).

<!-- catalog-state: remove-missing-not-added -->

```text
A marketplace operation has failed.

⊘ ghost-mp [user] (failed) {marketplace not added}
```

### Failure -- missing marketplace (bare form, absent from both scopes)

Triggered when `marketplace remove <name>` (no `--scope`) targets a name absent from BOTH scopes (ATTR-06 / S4). The bare-form `resolveScopeFromState` `MarketplaceNotFoundError` is caught at the orchestrator entrypoint and routed to the SAME standalone `MarketplaceNotAddedMessage` variant -- but with NO `scope`, so the renderer's bracket short-circuit suppresses the `[scope]` token ("absent from both"). `resolveScopeFromState`'s throw contract is unmodified (it is shared with `update.ts`); the catch lives at the remove entrypoint. Severity `error`; no reload-hint. Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the bare detail row as its own block (GRAM-01 / GRAM-02).

<!-- catalog-state: remove-missing-not-added-bare -->

```text
A marketplace operation has failed.

⊘ ghost-mp (failed) {marketplace not added}
```

### Failure -- the marketplace is declared only in the local layer (LAYER-02 / D-MF-03)

A named command without `--local` acts only on `claude-plugins.json`. When only `claude-plugins.local.json` declares the marketplace, the command is refused before anything changes. A marketplace row carries no cause (SNM-10), so one failed child row under it carries the reason and the `cause:` line, which names the remedy: run the command again with `--local`. `marketplace autoupdate` and `marketplace noautoupdate` render the same row. Severity `error`; no reload-hint.

<!-- catalog-state: remove-marketplace-in-local-layer-only -->

```text
Some operations have failed.

⊘ tools [project] (failed)
  ⊘ tools (failed) {marketplace in local layer only}
    cause: The marketplace tools is declared only in the local config (claude-plugins.local.json). Run the command again with --local.
```

### Failure -- the marketplace is declared only in the base layer (LAYER-02 / D-MF-03)

A named command with `--local` acts only on `claude-plugins.local.json`. When only `claude-plugins.json` declares the marketplace, the command is refused before anything changes. As above, one failed child row carries the reason and the `cause:` line, which names the remedy: run the command again without `--local`. `marketplace autoupdate --local` and `marketplace noautoupdate --local` render the same row. Severity `error`; no reload-hint.

<!-- catalog-state: remove-marketplace-in-base-layer-only -->

```text
Some operations have failed.

⊘ tools [project] (failed)
  ⊘ tools (failed) {marketplace in base layer only}
    cause: The marketplace tools is declared only in the base config (claude-plugins.json). Run the command again without --local.
```

### Failure -- a plugin that stays still needs a plugin the remove would uninstall (LAYER-03)

A remove from one layer never uninstalls a plugin that a plugin it leaves installed still declares: a plugin of the other layer, or a plugin of another marketplace. The remove is refused before anything changes. Each such plugin gets one failed child row carrying `{dependents remain}`, the reason `disable` uses for the same refusal, and its `cause:` line names the plugins that declare it, sorted, or their count when a name cannot be shown safely. Uninstall those plugins first, or remove the marketplace from the other layer too, then run the remove again. The full remove applies no such rule. Severity `error`; no reload-hint.

<!-- catalog-state: remove-dependents-remain -->

```text
Some operations have failed.

⊘ tools [project] (failed)
  ⊘ alpha (failed) {dependents remain}
    cause: Uninstall beta@tools first, then remove the marketplace tools again.
```

### Failure -- the config of the other layer cannot be read (LAYER-02)

A named remove changes only its target layer. When the config of the other layer fails schema validation, the remove is refused before anything changes, whether or not the target layer declares the marketplace: the unreadable config may declare the marketplace or any of its plugins, so the remove cannot tell which plugins it would leave without a declaration. The `cause:` line names that config by its basename. Repair the config, then run the remove again. Severity `error`; no reload-hint.

<!-- catalog-state: remove-other-config-file-invalid -->

```text
Some operations have failed.

⊘ tools [project] (failed)
  ⊘ tools (failed) {invalid manifest}
    cause: Config file "claude-plugins.local.json" failed schema validation.
```

### Failure -- a dependency declaration cannot be read (LAYER-03 / D-05-07)

When the marketplace holds a plugin that was installed as a dependency, the remove reads what every installed plugin of the scope declares, so that it never removes a dependency another plugin still needs. If one of those declarations cannot be read, the whole remove is refused before anything changes: a needed dependency must never be removed on incomplete information. The remove reads no declarations when the marketplace holds no dependency. The `cause:` line names the first plugin, in state order, whose declaration could not be read. It says why in words that this extension writes, such as `not declared by its marketplace` or `its marketplace manifest is invalid`. It leaves out the error text of a manifest that fails to load, because that text can come from the marketplace's own files. To repair it, update that plugin's marketplace (`marketplace update`), or fix the manifest of a path marketplace, then run the remove again. Severity `error`; no reload-hint.

<!-- catalog-state: remove-dependency-declarations-unreadable -->

```text
Some operations have failed.

⊘ tools [project] (failed)
  ⊘ tools (failed) {unreadable}
    cause: cannot read the dependencies of lib@tools: its marketplace manifest is invalid
```

______________________________________________________________________

## `/claude:plugin marketplace update [<name>]`

With `<name>`, this is a single marketplace, multi-plugin cascade and emits no tally. Without `<name>`, it is structurally plural before target discovery. The all-marketplaces implementation preserves one notification per target; each notification carries the plural tally because cardinality follows the invocation rather than that notification's row count. The marketplace header carries `(updated)`; plugin rows indent two spaces underneath. On the autoupdate-OFF path (manifest-only refresh, no plugin cascade) the header distinguishes a no-op from a genuine change: an unchanged manifest renders `(skipped) {up-to-date}` (UXG-05), a changed manifest renders `(updated)`. The same no-op vs changed distinction applies on the autoupdate-ON cascade path: when the validated manifest content is unchanged AND every cascaded plugin is `unchanged` (up-to-date), the marketplace converges to the SAME `(skipped) {up-to-date}` byte form (`plugins: []`, no cascade rows) rather than `(updated)`.

### All marketplaces -- empty

<!-- catalog-state: update-all-empty -->

```text
(no marketplaces)
```

The no-name invocation remains plural when target discovery finds nothing. The empty sentinel is the complete body. Nonempty examples retain their tally.

### All marketplaces -- one target

<!-- catalog-state: update-all-one -->

```text
● alpha [project] (skipped) {up-to-date}

Marketplace update: 1 success
```

One discovered target does not change the invocation to single.

### All marketplaces -- many targets, first notification

<!-- catalog-state: update-all-many-alpha -->

```text
● alpha [project] (skipped) {up-to-date}

Marketplace update: 1 success
```

### All marketplaces -- many targets, second notification

<!-- catalog-state: update-all-many-beta -->

```text
● beta [project] (skipped) {up-to-date}

Marketplace update: 1 success
```

The two blocks above are the ordered notifications from one two-target invocation. The command keeps its existing per-target emission behavior; both emissions retain the all-target invocation's plural cardinality.

### Autoupdate-off manifest refresh -- no change (no-op)

<!-- catalog-state: update-no-op-skipped -->

```text
● local-mp [user] (skipped) {up-to-date}
```

Manifest-only refresh whose validated `marketplace.json` content was byte-identical pre/post (UXG-05). The autoupdate-OFF path compares the parsed, typebox-validated manifest content (not `lastUpdatedAt`, not the git SHA), so the no-op is source-kind-uniform: a path source whose local manifest is unchanged, and a github source whose clone advanced but yielded byte-identical manifest content, both render this. `mp.status = "skipped"`, `mp.reasons = ["up-to-date"]`; no plugin children (`plugins: []`). Severity: `info` -- `up-to-date` is in the benign closed set, so this benign no-op computes info (the second arg is omitted) per UXG-02 / D-28-06/07. No reload-hint: with no plugin children there is no Pi-visible resource change, so a manifest-only refresh never warrants a `/reload` (SNM-33 / D-22-01 / G-MIL-06).

### Autoupdate-on cascade -- no change (no-op)

<!-- catalog-state: update-autoupdate-noop-skipped -->

```text
● official [user] (skipped) {up-to-date}
```

Autoupdate-ON cascade refresh whose validated `marketplace.json` content was byte-identical pre/post AND whose every cascaded plugin was `unchanged` (up-to-date) (UXG-05). The autoupdate-ON path consults the same content-compare detector as the OFF path (`snapshot.changed === false`) PLUS the cascade outcomes (`outcomes.every(o => o.partition === "unchanged")`). `unchanged` is the ONLY partition that qualifies, and it is narrow by construction: it means the resolved version matched the record exactly and nothing was written. Every other partition leaves the gate -- `updated` and `failed` obviously, and `skipped` too, including the disabled-record re-pin the next state shows (WR-10), because a re-pin writes to the record even though it materializes no artifacts. When both conditions hold, the marketplace converges to the SAME `(skipped) {up-to-date}` byte form as the autoupdate-OFF no-op -- the all-`unchanged` cascade rows are dropped (`plugins: []`), so this is byte-identical to the OFF no-op (a distinct mp name, `official`, matches the autoupdate-ON cascade examples in this section). `mp.status = "skipped"`, `mp.reasons = ["up-to-date"]`. Severity: `info` -- `up-to-date` is benign, so this no-op computes info (the second arg is omitted) per UXG-02 / D-28-06/07. No reload-hint: with no plugin children there is no Pi-visible resource change (SNM-33 / D-22-01 / G-MIL-06). The autoupdate-ON branch consults `snapshot.changed`, so a true no-op on an autoupdate-ON marketplace (e.g. `claude-plugins-official`) does not render `(updated)`.

### Autoupdate-on cascade -- a disabled record's pin moved (WR-10)

<!-- catalog-state: update-autoupdate-disabled-repin -->

```text
● disabled-mp [user] (updated)
  ⊘ hello (skipped) {already disabled}
```

The near miss of the no-op above, and the reason the gate keys on `unchanged` alone. The hash-version ladder is CONTENT-derived, so a plugin's files can move while `marketplace.json` stays byte-identical: `snapshot.changed` is `false`, but the plugin's pin moved. Over a DISABLED record the update rewrites the record's version, `resolvedSource`, `resolvedSha` and `compatibility` block and then declines to re-materialize artifacts -- an `ENBL-09` refresh, reported as `skipped` with the idempotent `already disabled` reason. That outcome is not `unchanged`, so it leaves the no-op gate and the marketplace renders `(updated)` with the row underneath. Collapsing it to `(skipped) {up-to-date}` would restate at the marketplace level the same false version claim the plugin row itself stopped making. Severity `info` -- `already disabled` is in the benign idempotent set, so the row and the notification both compute info (the second arg is omitted) and no summary line is emitted. No reload-hint: a `skipped` plugin row materialized nothing (SNM-33 / D-22-01).

### Autoupdate-on cascade -- a plugin the refreshed manifest no longer declares (LIFE-06)

<!-- catalog-state: update-autoupdate-cascade-not-in-manifest -->

```text
A plugin operation needs attention.

● auto-skip [user] (updated)
  ⊘ hello (skipped) {not in manifest}
```

LIFE-06 / D-98-13: the refreshed `marketplace.json` no longer lists an installed record's entry, so the shared update preflight stamps `partition: "skipped"` with `reasons: ["not in manifest"]` and `cascadeAutoupdates` passes that outcome through untouched (only a THROW is caught and converted). The cascade row carries NO version token, and the omission is deliberate: `outcomeToCascadePluginMessage`'s `skipped` arm forwards name, scope and reasons. For a rename or removal, it also forwards the cause shown in `update-renamed-plugin`. The single-plugin `update` surface includes the version and renders the skip above as `⊘ hello v1.0.0 (skipped) {not in manifest}`. Both forms are byte-pinned -- the cascade one in `test/orchestrators/marketplace/update.test.ts`, the version-carrying one in `test/orchestrators/plugin/update-flow.test.ts` -- so adding a version here would move a locked contract rather than correct a rendering bug. `not in manifest` is failure-class and not idempotent, so `skipSeverity` stamps the row `warning` and the cascade prepends the `A plugin operation needs attention.` summary line. The marketplace header keeps `(updated)`: a `skipped` outcome is not `unchanged`, so it leaves the all-unchanged no-op gate (UXG-05) exactly as the disabled re-pin above does. The record is left untouched -- a skipped plugin is a fixed point for the cascade, so a repeated `marketplace update` renders byte-identically. No reload-hint: a `skipped` plugin row materialized nothing (SNM-33 / D-22-01).

### Autoupdate-on cascade -- a plugin held by its dependents' declared range (D-10-12)

<!-- catalog-state: autoupdate-held-by-dependents -->

```text
A plugin operation needs attention.

● auto-mp [user] (updated)
  ⊘ shared-lib (skipped) {dependents constrain}
    cause: the declared ranges admit no version in common (^1.0.0, ^2.0.0) -- required by "alpha@mp", "beta@mp"
```

A background autoupdate reaches the same constraint gate a manual `update` does, so a held plugin renders the SAME token and the SAME cause line through the shared `constraintCauseFor` carrier -- `orchestrators/marketplace/update.messaging.ts` reads it off `../plugin/update-row.ts`, the leaf with no back-edges both cascades already share, never importing the constraint gate itself. Severity is `warning` here too (D-10-12): a deliberate departure from the `(updated)` partition's info-for-autoupdate split (WR-01), because an absent soft-dep companion is something the user could not act on anyway, while a constraint hold persists across every future run until the user changes a declaration -- a background run that reported it at `info` would hide the one fact that explains why the plugin never moves. Both severity sites reach `warning` through `skipSeverity`'s default alone, with no bespoke branch, and the held token must never join `IDEMPOTENT_REASONS`. No reload-hint (nothing changed on disk).

### Autoupdate-off manifest refresh -- changed

<!-- catalog-state: manifest-refresh-changed -->

```text
● local-mp [user] (updated)
```

Manifest-only refresh whose validated `marketplace.json` content actually changed (UXG-05). Bare marketplace `updated` block (no plugin children; `plugins: []` renders as the bare header alone per D-15-08). `mp.status = "updated"`. No reload-hint: with no plugin children there is no Pi-visible resource change, so a manifest-only refresh does not warrant a `/reload` (SNM-33 / D-22-01 / G-MIL-06).

### Mixed plugin outcomes

<!-- catalog-state: mixed-outcomes -->

```text
A plugin operation has failed.

● official [user] (updated)
  ● alpha v0.5.0 → v1.0.0 (updated)
  ⊘ beta (skipped) {up-to-date}
  ⊘ delta v1.0.0 (failed) {network unreachable}
    cause: git ls-remote failed: network, exit code 128 -> git printed: fatal: unable to access 'https://git.example.com/acme/delta.git/': Failed to connect to git.example.com port 443 after 0 ms: Couldn't connect to server

/reload to pick up changes
```

Marketplace header carries `(updated)`; plugin rows mix outcomes. Reload-hint fires (multiple state-changing rows). Severity: `error`. The `failed` `delta` row shows the installed version and its cause line: it failed to reach its source, before any candidate existed (SRC-01). A failed autoupdate that got as far as its candidate shows the arrow from the installed to the attempted version (UPR-03).

### Autoupdate cascade takes the partial path -- already-degraded plugin (info)

<!-- catalog-state: autoupdate-partially-installed-already-degraded -->

```text
● official [user] (updated)
  ◉ degraded-plugin v0.9.0 → v1.0.0 (partially-installed) {lsp}

/reload to pick up changes
```

SEV-03 / D-69-01: the autoupdate cascade TAKES the partial path automatically (`updateSinglePlugin` sets `force: true`), so a partially-upgradable candidate that re-resolves `partially-available` degrades IN PLACE -- the supported components materialize, the unsupported kinds skip -- and renders `(partially-installed) {dropped kinds}` with the dedicated `◉` glyph instead of declining with `(skipped) {no longer installable}`. The byte form REUSES `partiallyInstalledRow` (the SOLE composition site, D-notification-refactor-01-11 "call, never duplicate"), so it is identical to the install / update success surfaces. partially-installed is a realized transition, so the reload-hint fires. This state is the ALREADY-degraded case: the plugin's persisted `compatibility.unsupported` was already non-empty before the auto-update, so re-degrading it is benign -> severity `info` (no summary line). The NEWLY-degraded case (prior `partially-available` empty) raises the row to `warning` -- see `autoupdate-partially-installed-newly-degraded` below. `requirePartialInstallable` still BLOCKS an `unavailable`/structural candidate (FORCE-05), so that arm keeps its `(skipped) {no longer installable}` decline -- `--partial` never bypasses a hard failure.

### Autoupdate cascade takes the partial path -- newly-degraded plugin (warning)

<!-- catalog-state: autoupdate-partially-installed-newly-degraded -->

```text
A plugin operation needs attention.

● official [user] (updated)
  ◉ degraded-plugin v0.9.0 → v1.0.0 (partially-installed) {lsp}

/reload to pick up changes
```

SEV-03 / D-69-01: the SAME `(partially-installed)` autoupdate row as the already-degraded state above, but here the auto-update NEWLY degrades a previously-clean plugin -- the plugin's PERSISTED `compatibility.unsupported` was EMPTY before the auto-update applied (read from the prior install record, no new tracking, no schema change). An automatic upgrade that silently drops components the user never opted into is actionable, so the row stamps `warning` and the cascade prepends the `A plugin operation needs attention.` summary line. The per-row `◉ degraded-plugin v0.9.0 → v1.0.0 (partially-installed) {lsp}` bytes are identical to the already-degraded form -- only the stamped severity (and therefore the summary line) moves. The reload-hint still fires (partially-installed is a realized transition). The manual `update --partial` degrade is unaffected -- the explicit opt-in stays `info` (SEV-01); the warning fires ONLY on this autoupdate surface.

### Marketplace update failed (manifest unreachable)

<!-- catalog-state: mp-failure-network -->

```text
A marketplace operation has failed.

⊘ official [user] (failed)
```

Marketplace-level failure with no plugin children evaluated. No reload-hint (a failed marketplace row carries no `needsReload: true`, RLD-02). Severity: `error`. The cause-chain trailer for failed marketplaces is not emitted by the current `notify()` renderer (the v2 type model places `cause?: Error` on plugin variants only); orchestrators surfacing the cause must do so via a per-plugin manual-recovery or failed row inside the block.

### Marketplace update failed (path-source invalid manifest)

Triggered when `marketplace update <name>` refreshes a PATH-source marketplace whose `marketplace.json` is malformed JSON or schema-invalid (ATTR-10 / D-48-B). `loadMarketplaceManifest` throws the typed `InvalidMarketplaceManifestError`; `refreshRecord` wraps it as `MarketplaceUpdateError`, and the `refreshOneMarketplace` catch classifies it via `refreshFailureReasons` to `{invalid manifest}`, or to `{unparseable}` for malformed JSON as `list` and `info` read it (MPA-02) -- carried on the synthetic-child failed row (the marketplace header has no `reasons` field for this recipe; the reason rides the child, mirroring `mp-failure-network`). A path-source refresh touches ZERO network (NFR-5). Only a refresh failure is classified. A held state lock renders `{lock held}`. An HTTP answer from the git host renders `{network error}` (see `update-host-http-error`). A refresh failure that no rule names, and any other failure outside the refresh, such as a failed state save, renders the child row with no reason, followed by its cause chain. No reload-hint (a failed marketplace row carries no `needsReload: true`, RLD-02). Severity: `error`. The summary prefix counts the synthetic child as one plugin operation.

<!-- catalog-state: update-path-invalid-manifest -->

```text
Some operations have failed.

⊘ official [user] (failed)
  ⊘ official (failed) {invalid manifest}
```

### Marketplace update failed (git host HTTP error)

Triggered when `marketplace update <name>` fetches a github or url marketplace and the git host answers with an HTTP status other than the 401/403 auth challenge: a 5xx, a 404, or any other status (UPD-11). The reason is `{network error}`, because the host was reached and refused. `{network unreachable}` stays for connection failures, where git got no HTTP answer. The first frame of the cause line names the status and the URL the refresh fetched, as `{status} on {url}`, with URL credentials redacted. System git's typed line and `git printed:` with git's own output follow, with no remedy entry for an HTTP status (D-SG-34). The reason rides the synthetic child, as in `update-path-invalid-manifest`. Severity `error`; no reload-hint.

<!-- catalog-state: update-host-http-error -->

```text
Some operations have failed.

⊘ official [user] (failed)
  ⊘ official (failed) {network error}
    cause: 404 on https://git.example.com/acme/official.git -> git ls-remote failed: repository-not-found, exit code 128 -> git printed: fatal: repository 'https://git.example.com/acme/official.git/' not found
```

### Failure -- marketplace not added, explicit scope (SC#1 / ATTR-06 / D-48-C)

Triggered when `marketplace update <name> --scope <scope>` names a marketplace that is NOT added in the requested scope (or is present only in the OTHER scope). SC#1 cross-op convergence: the marketplace-form update now joins `install` / `uninstall` / `reinstall` / `update` (plugin form) / `marketplace remove` / `autoupdate` in routing the marketplace-absent precondition to the SAME standalone `MarketplaceNotAddedMessage` variant -- replacing the former raw `MarketplaceNotFoundError` escape past the orchestrator boundary (the last residual Class-C instance). A single pre-guard `loadState` existence read (NFR-5: network-free) blocks the miss BEFORE it reaches `snapshotAfterRefresh`'s `withStateGuard` throw; the `[scope]` bracket carries the REQUESTED scope (SCOPE-01). Genuine refresh failures (clone/manifest/lock) are untouched -- only `MarketplaceNotFoundError` reroutes here; everything else keeps its `(failed)` cascade (`mp-failure-network` / `update-path-invalid-manifest`). Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the bare column-0 detail row as its own block (GRAM-01 / GRAM-02). No cause-chain trailer. Severity `error`; no reload-hint.

<!-- catalog-state: update-missing-not-added -->

```text
A marketplace operation has failed.

⊘ ghost-mp [project] (failed) {marketplace not added}
```

### Failure -- marketplace not added, bare form absent from both scopes (SC#1 / ATTR-06)

Triggered when the bare `marketplace update <name>` form (no `--scope`) names a marketplace that is absent in BOTH scopes. `resolveScopeFromState` throws `MarketplaceNotFoundError`; the pre-guard catches it and emits the same standalone `{marketplace not added}` variant, but with NO `[scope]` bracket (the absent-from-both form: there is no requested scope to report). Byte-identical to `info`'s `missing-marketplace-not-added-absent-from-both` state and to the corresponding `reinstall` / `update` rows -- the cross-op byte convergence SC#1 proves. Severity `error`; no reload-hint.

<!-- catalog-state: update-missing-not-added-absent-from-both -->

```text
A marketplace operation has failed.

⊘ ghost-mp (failed) {marketplace not added}
```

______________________________________________________________________

## `/claude:plugin enable <plugin>@<marketplace>`

D-54-01 / ENBL-01 / ENBL-03. Re-materializes a previously-disabled plugin from the cached marketplace clone -- the orchestrator reads `marketplace.json` from disk (PI-2 cached read; NFR-5: no network), reuses the install ledger's phase sequence with `version: installed.version` (the pinned version from the state record), and writes `enabled: true` to the config of one layer of the resolved scope: the base config (`claude-plugins.json`), or the local config (`claude-plugins.local.json`) with `--local`. The config of the other layer keeps its bytes, and a plugin that only the other layer declares is refused (LAYER-04). The cascade renders the BARE always-marketplace-header form (`mp.status === undefined`, no `(added)` token -- that header belongs to `marketplace add`; v1.12 milestone UAT-04 decision, 2026-06-11) with the existing `(installed)` PluginStatus row token (state-changer; reload-hint fires).

### Fresh enable

<!-- catalog-state: enable-fresh -->

```text
● claude-plugins-official [user]
  ● foo-plugin v1.2.3 (installed)

/reload to pick up changes
```

Fresh enable -- a previously-disabled plugin is re-materialized. The marketplace header is the bare always-marketplace-header form (`mp.status === undefined`, no details -- byte-identical to the install command's header; the former `(added)` token leaked from reusing the install-cascade header shape and was dropped per UAT-04); plugin row = `PluginInstalledMessage` (status: `"installed"`, the existing state-change token). Severity `info`; reload-hint fires per SNM-33 (the plugin row is a state-change transition).

When the enabled plugin's MCP servers reference variables that are not set, or credentials that this extension withholds, this row keeps its own severity, `info`, and each MCP notice follows as its own `warning`: [MCP server variables not set](#mcp-server-variables-not-set-avar-04) and [MCP server credentials withheld](#mcp-server-credentials-withheld-avar-05) (D-08-03). An import that installs such a plugin renders its row the same way. With pi-mcp-adapter not loaded, the row carries `{requires pi-mcp-adapter}` and the SEV-01 raise to `warning`, as install does; see [Enable of a plugin whose companion extension is unloaded](#enable-of-a-plugin-whose-companion-extension-is-unloaded-sev-01--wr-06). The adapter-loaded shapes are pinned in `test/orchestrators/plugin/enable-disable.test.ts` and `test/orchestrators/import/execute.test.ts`.

### Enable with new component names

<!-- catalog-state: enable-component-names -->

```text
● official [user]
  ● acme-tools v1.0.0 (installed)
    component names: acme-tools: → tools:

/reload to pick up changes
```

The disabled plugin kept its previous prefix until enable wrote its files.

### Enable cascade -- a declared dependency is re-enabled through its own record (EDEP-01 / EDEP-03)

`enable <plugin>` resolves the plugin's declared dependency closure transitively in the same scope (D-08-03), reusing the install cascade's post-order walk and row conventions (RESV-01 / RESV-06): a member renders by its full `<plugin>@<marketplace>` key because it may resolve from a marketplace other than the header's, rows sort through the project's canonical name-then-scope comparator so the root takes its alphabetical place among the members, and one `notifyWithContext` call carries the whole block.

<!-- catalog-state: enable-cascade -->

```text
● official [user]
  ● formatter@tools v2.1.0 (installed) {dependency enabled}
  ● helper v1.0.0 (installed)

/reload to pick up changes
```

`helper` declares `formatter@tools`; both records are disabled. `formatter`'s record is re-materialized through the SAME `runInstallLedger` re-enable machinery `helper`'s own row already used (`pinVersionOverride` + `allowExistingRecord: true`), so its artifacts return to disk without the config file gaining a NEW key for it (D-04-02: the config still names only the plugins the user asked for by name). Where the config already declares `formatter` with `enabled: false` -- what disabling it directly writes -- this standalone command overwrites that entry to `true` instead of leaving it stale for the next `apply` to act on (CR-01/CR-06); a config entry the scope does not mention at all stays that way. The member row carries the new `{dependency enabled}` token (D-08-02) -- an `installed` row, not a skip, because the record changed and something was materialized. Severity `info` on both rows; the reload-hint fires per SNM-33. A closure member already enabled renders `(skipped) {already enabled}` instead (the existing idempotent-skip token, reused rather than duplicated per D-08-03's discretion); a member the scope records nothing for refuses the whole enable (see the next state). A root that declares no dependencies renders exactly the `enable-fresh` state above, byte for byte.

### Enable cascade -- refused, a dependency is not installed (EDEP-01)

<!-- catalog-state: enable-refused-missing-dependency -->

```text
A plugin operation has failed.

● official [user]
  ⊘ helper (failed) {dependency unsatisfied}
    cause: Install formatter@tools first, then enable helper@official.
```

`helper` is disabled and declares `formatter@tools`, which the scope has not installed. Claude Code refuses this enable as `dependency_missing`, so the enable is refused before anything changes: no member is re-materialized, `tx.save` is never called, and no config is written. The row reuses `{dependency unsatisfied}`, whose subject is the dependent, and `error` severity with no reload-hint. The `cause:` line names the missing dependencies in closure order, comma-joined, in the D-08-01 plain-English form; an unrenderable name collapses the list to a count, as the disable refusal does. A root that is already enabled is not refused: it renders `(skipped) {already enabled}`, as upstream answers it before it reads the closure.

### Partial enable -- component kinds dropped (ENBL-07)

<!-- catalog-state: enable-partial -->

```text
● claude-plugins-official [user]
  ◉ foo-plugin v1.2.3 (partially-installed) {lsp}

/reload to pick up changes
```

ENBL-07 widens the enable ledger's admission gate for a record disabled while soft-degraded (`compatibility.installable: false`), so the re-materialization runs through `requirePartialInstallable` and drops one or more component kinds. The row follows the resolution rather than the verb: plugin row = `PluginPartiallyInstalledMessage` with the dedicated `◉` glyph and the dropped kinds composed through the shared `narrowUnsupportedKinds` seam (FSTAT-07 / D-66-04) -- the same token, glyph and brace `list` renders for the record the enable just wrote, and the reason a `(installed)` row here would contradict the very next `list`. `dependencies` is derived from the ledger's staged counts on BOTH enable arms (WR-06), so a partial re-enable that still staged an agent, a hook that only pi-subagents can run, or an MCP server carries the soft-dep marker alongside the dropped kinds. Severity `info` (no summary line), matching the `install --partial` success row and the still-degraded `plugin-backfilled` arm per SEV-03: the shortfall predates the enable -- the record was already degraded when it was disabled -- so the requested enable was fully carried out and the dropped kinds ride the `{reasons}` brace rather than the severity channel. Reload-hint fires -- a partial re-materialization is still a realized transition. A fully-supported re-enable renders the `enable-fresh` row above unchanged.

### Enable with a degraded component (WARN-01 / D-86-03)

<!-- catalog-state: enable-degraded -->

```text
A plugin operation needs attention.

● claude-plugins-official [user]
  ● foo-plugin v1.2.3 (installed) {malformed skill}

/reload to pick up changes
```

The enable branch runs the SAME install ledger over the SAME bridges as `install`, so a skill or command whose source frontmatter cannot be parsed degrades identically on a re-enable (skill -> synthesized `disable-model-invocation` block; command -> neutralized frontmatter). The row keeps `(installed)` -- a degraded component is installed-but-short, NOT dropped, which is what `(partially-installed)` means -- and carries one `{malformed skill}` / `{malformed command}` token per kind. Severity `warning` with the summary line, the same raise the install success row takes: unlike the ENBL-07 dropped-kind case above, this degrade is one the enable's own ledger just produced, not a shortfall that predated the enable.

### Enable of a plugin with an orphan rewake handler (SURF-05 / D-63-08)

<!-- catalog-state: enable-orphan-rewake -->

```text
● claude-plugins-official [user]
  ● foo-plugin v1.2.3 (installed) {orphan rewake}

/reload to pick up changes
```

The re-materialized `hooks/hooks.json` declares `rewakeMessage` or `rewakeSummary` on a handler WITHOUT `asyncRewake: true`. One token per plugin regardless of N orphan handlers, exactly as on the install row. Severity `info` -- the config bug names itself in the brace; the enable itself was carried out in full. When more than one signal is present they share ONE brace in the install row's emit order: `{orphan rewake, malformed skill, lsp}`.

### Enable of a plugin whose companion extension is unloaded (SEV-01 / WR-06)

<!-- catalog-state: enable-soft-dep -->

```text
A plugin operation needs attention.

● claude-plugins-official [user]
  ● foo-plugin v1.2.3 (installed) {requires pi-subagents}

/reload to pick up changes
```

The re-enable's ledger staged at least one agent or a hook that only pi-subagents can run (a hook on `SubagentStart` or `SubagentStop`, a tool hook whose exact-list matcher names only `Agent` and `Task`, or an `agent` hook, HMAT-01, D-RG13-04), so the row DECLARES the `pi-subagents` companion; `dependencies` is derived from what the ledger staged (agents or such a hook -> `pi-subagents`, MCP servers -> `pi-mcp-adapter`), never from a hard-coded empty list. The soft-dep marker rides the same brace as any typed reasons, typed reasons first (MSG-GR-4): a re-enable that also degraded a skill renders `{malformed skill, requires pi-subagents}`. Severity `warning` per SEV-01 -- a declared companion that is not loaded silently degrades an otherwise clean re-enable, the same raise the install row takes for the same ledger run. The two raises COMPOSE: a malformed degrade is `warning` whatever the probe reports, and an unloaded companion is `warning` whatever degraded. A loaded companion -- or a plugin that stages no agent, no such hook, and no MCP server -- renders the `enable-fresh` row above unchanged.

### Enabling the earlier copy stops another plugin's hooks

<!-- catalog-state: enable-takes-hook-name -->

```text
A plugin operation needs attention.

● acme [user]
  ● acme-tools v1.0.0 (installed)
    cause: the hooks of core@other [project] no longer run: "tools" is also the name of this plugin, and one plugin per name runs its hooks

/reload to pick up changes
```

### Idempotent enable

<!-- catalog-state: enable-idempotent -->

```text
● claude-plugins-official [user]
  ⊘ foo-plugin (skipped) {already enabled}
```

Idempotent no-op -- the plugin is already enabled. Plugin row = `PluginSkippedMessage` carrying `reasons: ["already enabled"]`; `already enabled` is an idempotent reason, so the producer stamps the row `info` and the cascade routes to `info` severity (UXG-02 / D-28-06, mirrors the `already autoupdate` precedent). No reload-hint (skipped is not a state-changer).

### Source missing -- cached clone gone

<!-- catalog-state: enable-source-missing -->

```text
A plugin operation has failed.

● claude-plugins-official [user]
  ⊘ foo-plugin (failed) {source missing}
```

Triggered when the cached marketplace clone has been deleted between the recorded state and the enable invocation. The orchestrator aborts pre-ledger -- no artifacts are partially materialized, no state mutation occurs, and the config file is unchanged. Severity `error` (the cascade carries a failed row); the summary line names the failed plugin operation per GRAM-02.

### Stale installable gate -- the manifest entry degraded while the plugin was disabled (WR-02 / D-98-03)

<!-- catalog-state: enable-failed-stale-gate -->

```text
A plugin operation has failed.

● claude-plugins-official [user]
  ⊘ foo-plugin v1.2.3 (failed) {lsp}
    Run update --partial on this plugin, then enable it again.
    cause: Plugin "foo-plugin" is not installable: contains lspServers
```

The enable branch derives its ledger gate from the PERSISTED record (ENBL-07 / D-69-01), so a record that was fully installable when the user disabled it runs the strict `requireInstallable` gate. The gate goes stale when the marketplace publishes an unsupported kind into that plugin's manifest entry while the record sits disabled: the live resolution comes back `partially-available`, the strict gate rejects it, and the enable fails. The row names the dropped kinds through the SAME `narrowUnsupportedKinds` seam the `list (partially-upgradable)` inventory row uses, so the `{lsp}` brace is byte-identical across the two surfaces, and it carries its own frozen remediation trailer (`STALE_GATE_UPDATE_HINT_TRAILER`): `update --partial` re-pins the record against the current manifest entry, after which `enable` takes the partial gate and re-materializes the supported components. CR-01: the trailer NAMES `update` rather than saying "re-run", because the command that failed is `enable`, and `enable` rejects `--partial` with an `Unknown flag` usage error -- the XSURF-03 update-decline trailer is truthful only where the failed command IS `update`. The trailer fires ONLY on this narrowing -- every other producer of a `(failed)` row omits `partialHint` and stays byte-frozen. The cause-chain trailer keeps its position below the hint. Fail-clean: the record stays disabled, every `resources.*` array stays empty, and no artifact is staged. Severity `error`; no reload-hint.

### Not installed -- marketplace present, plugin row absent

<!-- catalog-state: enable-not-installed -->

```text
A plugin operation has failed.

● claude-plugins-official [user]
  ⊘ foo-plugin (skipped) {not installed}
```

Triggered when the marketplace container is recorded in the target scope but the plugin row is absent from state.json (never installed, or concurrently uninstalled). Mirrors the reinstall/update precedent: `{not in manifest}` is reserved for "plugin absent from a PRESENT manifest"; "marketplace present, plugin not installed" is the actionable `(skipped) {not installed}` skip (ATTR-08 taxonomy). D-01: nothing was enabled or disabled, so the operation was NOT carried out and the row stamps `error` with the `A plugin operation has failed.` summary -- the severity `uninstall`, `update`, and `reinstall` give their `(failed) {not installed}` rows for the identical `{not installed}` reason set. `(skipped)` remains enable's status token; severity is the separate tri-state axis. No reload-hint. The same arm fires for `disable` (the orchestrator's not-recorded outcome is shared by both verbs).

### Not installed -- marketplace one scope over (SCOPE-01)

<!-- catalog-state: enable-not-installed-cross-scope -->

```text
A plugin operation has failed.

● claude-plugins-official [project]
  ⊘ foo-plugin (skipped) {not installed, marketplace in user scope}
```

Triggered when `enable`/`disable` names an explicit `--scope` whose state.json holds no such marketplace container, while the OTHER scope does. Nothing of that marketplace is installed at the scope the operator named, so the PLUGIN is the row's subject (a marketplace absent from BOTH scopes keeps the `enable-marketplace-not-added` row instead). The brace then carries TWO facts, because the two absent-target misses take two different remedies: `{not installed}` alone (the `enable-not-installed` state above) means the container is right here and the fix is to install the plugin; the joined `{not installed, marketplace in user scope}` means the container is one scope over, so the fix is to target that scope or add the marketplace at the one named. `marketplace in user scope` is a CONTENT reason -- its subject is the plugin row it rides, not the marketplace -- which is why it JOINS `not installed` rather than replacing it, unlike the three structural `marketplace not added*` markers. The scope word names where the container IS, so it is always the OPPOSITE of the row's `[scope]` bracket. Severity `error`; no reload-hint.

### Marketplace not added (ENBL / SCOPE-01)

<!-- catalog-state: enable-marketplace-not-added -->

```text
A marketplace operation has failed.

⊘ ghost-mp [user] (failed) {marketplace not added}
```

Triggered when the requested marketplace is not added in EITHER scope. Routes through the standalone `MarketplaceNotAddedMessage` variant (`{marketplace not added}` on the marketplace subject) -- same pattern as install (ATTR-01..04). SCOPE-01: a marketplace present only in the OTHER scope does NOT reach this state; nothing is installed at the requested scope, so the row's subject is the PLUGIN and it renders the `enable-not-installed` state. Severity `error`; no reload-hint.

### Refused -- the local layer disables the plugin (LAYER-04)

Both layers declare the plugin, and the local layer sets `enabled: false`. A flagless enable writes the base layer, but the local value wins when the two layers merge at the next load, so the plugin would stay disabled. The enable is refused before anything changes, and the `cause:` line says to run the command again with `--local`. An enable with `--local` writes the local layer and is never refused by a value of the base layer. A local entry without `enabled` refuses nothing. Severity `error`; no reload-hint.

<!-- catalog-state: enable-disabled-in-local-layer -->

```text
A plugin operation has failed.

● claude-plugins-official [user]
  ⊘ foo-plugin (failed) {disabled in local layer}
    cause: Run the command again with --local to enable it.
```

### Invalid config (CFG-03)

<!-- catalog-state: enable-invalid-config -->

```text
A plugin operation has failed.

● claude-plugins-official [user]
  ⊘ foo-plugin (failed) {invalid manifest}
```

Triggered when either layer config of the scope (`claude-plugins.json` or `claude-plugins.local.json`) fails CFG-03 validation (0-byte, malformed JSON, or schema-invalid), because a named enable reads both layers (LAYER-04). The orchestrator aborts BEFORE entering the cascade -- state.json mtime is UNCHANGED. The `cause:` summary cites that file's basename (the file basename only, never the absolute path; T-53-02-02 information-disclosure mitigation). Severity `error`; no reload-hint.

______________________________________________________________________

## `/claude:plugin disable <plugin>@<marketplace>`

D-54-01 / ENBL-02. Removes a plugin's materialized artifacts (skills/commands/agents/MCP entries) via the existing uninstall cascade while PRESERVING the state record's `version` / `resolvedSource` / `compatibility` / `installedAt` fields. Every `resources.*` array is PRESERVED exactly, and the `compatibility` block is carried over unchanged (ENBL-18 / D-100-10: disable changes `enabled` and `updatedAt` and nothing else, so the record keeps describing what the plugin installed). The load-bearing "currently disabled" marker is the explicit `enabled: false` boolean alone (`persistence/state-io.ts::isRecordedButDisabled`); the retained arrays are no part of the marker, and availability is an orthogonal axis. The target layer gains `enabled: false` for the entry: the base layer, or the local layer with `--local`. A plugin that only the other layer declares is refused (LAYER-04). The cascade-row form uses the closed-set `(disabled)` PluginStatus token -- the SAME glyph + token as the list/info `disabled-inventory` row, version slot kept (v1.12 milestone UAT-03 decision, 2026-06-11, superseding the original `(uninstalled)`-token choice: a disable is not an uninstall, and the row should name the state the plugin entered). The reload-hint still fires: the fresh `(disabled)` row stamps `needsReload: true`, because it is a realized transition (SNM-33), and the list/info inventory rows stamp `false`.

### Fresh disable

<!-- catalog-state: disable-fresh -->

```text
● claude-plugins-official [user]
  ◍ foo-plugin v1.2.3 (disabled)

/reload to pick up changes
```

Fresh disable -- a previously-enabled plugin's artifacts are unstaged via `cascadeUnstagePlugin`. Plugin row = `PluginDisabledMessage` (status: `"disabled"`, byte-identical to the `disabled-inventory` row); the row stamps `needsReload: true`, so the reload-hint fires (artifacts were removed -- SNM-33 / UAT-03). Severity `info`.

### Fresh disable that retired a workflow command (WLIF-06)

<!-- catalog-state: disable-stale-workflow-command -->

```text
A plugin operation needs attention.

● claude-plugins-official [user]
  ◍ foo-plugin v1.2.3 (disabled) {stale workflow command}

/reload to pick up changes
```

The disable cascade took at least one workflow envelope off disk, so the command it registered stays live for the rest of the session. The gate is `cascade.dropped.workflows` -- what the cascade REPORTED removing -- and never `record.resources.workflows.length`: ENBL-18 deliberately keeps that array populated across a disable, so its length says what the plugin contains, not what just came off disk.

A partial cascade that removed two envelopes and then failed on a third stamps the same token on its `(failed)` row, joined to the failure reason rather than replacing it. Two commands are registered over nothing in that case, and a row reporting only the failure would say nothing changed, which is the opposite of what happened. That row stays `error` severity: the disable was not carried out, which outranks the warning band this token carries alone.

Severity `warning` here, with the summary line: the disable WAS carried out and the desired state is reached everywhere except the still-registered command. A disable over a plugin declaring no workflows renders the brace-less `disable-fresh` row above.

### Idempotent disable

<!-- catalog-state: disable-idempotent -->

```text
● claude-plugins-official [user]
  ⊘ foo-plugin (skipped) {already disabled}
```

Idempotent no-op -- the plugin is already disabled (the state record carries `enabled: false`). Plugin row = `PluginSkippedMessage` carrying `reasons: ["already disabled"]`; `already disabled` is an idempotent reason, so the producer stamps the row `info` and the cascade routes to `info` severity. No reload-hint.

### Refused -- an enabled plugin still declares it (EDEP-02)

<!-- catalog-state: disable-refused-dependents -->

```text
A plugin operation has failed.

● official [user]
  ⊘ shared-lib (failed) {dependents remain}
    cause: Disable helper@official first, then shared-lib@official.
```

Triggered when `disable <plugin>@<marketplace>` names a plugin that another installed AND ENABLED plugin in the SAME scope still declares as a dependency. Unlike `uninstall` (LOAD-03 / D-06-06), the disable is REFUSED -- nothing is unstaged, `tx.save` is never called, and state.json's mtime is unchanged. The declarer set is the scope's own (D-05-05): only installed records whose OWN record is currently enabled count (`persistence/state-io.ts::isRecordedButDisabled` narrows `buildScopeDeclarationIndex`'s D-05-04 disabled-declarers-included index down to the ENABLED ones), because a disabled declarer holds its declaration (D-05-04) but is not active, so the condition this guard asks about -- an ENABLED installed plugin still needs this one -- is false for it. A declarer one scope over never blocks (D-05-05): only the target scope's own state is consulted. The row carries the new `{dependents remain}` reason and `error` severity with no reload-hint -- the operation was NOT carried out, which is what keeps this token out of the `dependents unsatisfied` group (that token's subject is a removal that WENT THROUGH, on a success row). The `cause:` trailer is a plain-English instruction naming the target and the sorted dependents and stating the order (D-08-01): `disable` accepts exactly one `<plugin>@<marketplace>` target, so upstream's chained-command template is not available here. Two or more dependents are named sorted and comma-joined (`Disable alpha@official, zeta@official first, then shared-lib@official.`); an unrenderable name (T-08-06: a plugin name may carry a quote, comma, space or bidi control per `domain/name.ts::assertSafeName`) collapses the list to a count (`Disable 2 other plugins first, then shared-lib@official.`) rather than let a hostile name forge the sentence. A record whose declarations cannot be established refuses with `{unreadable}` instead, fail-closed exactly as the uninstall guard does (D-05-07) -- the cause line names the declarer and never an absolute path. A disabled declarer, an other-scope declarer, or no declarer at all leaves the disable proceeding exactly as the `disable-fresh` state above, byte for byte.

### Refused -- the local layer enables the plugin (LAYER-04)

The mirror of the enable refusal. Both layers declare the plugin, and the local layer sets `enabled: true`, so a flagless disable would be undone when the layers merge at the next load. The disable is refused before anything changes, and the `cause:` line says to run the command again with `--local`. Severity `error`; no reload-hint.

<!-- catalog-state: disable-enabled-in-local-layer -->

```text
A plugin operation has failed.

● claude-plugins-official [user]
  ⊘ foo-plugin (failed) {enabled in local layer}
    cause: Run the command again with --local to disable it.
```

### Marketplace not added

<!-- catalog-state: disable-marketplace-not-added -->

```text
A marketplace operation has failed.

⊘ ghost-mp [user] (failed) {marketplace not added}
```

Triggered when the requested marketplace is not added in the resolved scope (or is present only in the OTHER scope). Routes through the standalone `MarketplaceNotAddedMessage` variant. Severity `error`; no reload-hint.

### Invalid config (CFG-03)

<!-- catalog-state: disable-invalid-config -->

```text
A plugin operation has failed.

● claude-plugins-official [user]
  ⊘ foo-plugin (failed) {invalid manifest}
```

Triggered when either layer config of the scope fails CFG-03 validation, because a named disable reads both layers (LAYER-04). The orchestrator aborts BEFORE entering the cascade -- state.json mtime is UNCHANGED. The `cause:` summary cites that file's basename (basename only; T-53-02-02 mitigation). Severity `error`.

______________________________________________________________________

## `/claude:plugin configure [<plugin>@<marketplace> [KEY=VALUE ...]]`

With a plugin reference and one or more pairs, the command saves option values for one installed plugin (D-PO1-07). A sensitive option goes under `pluginSecrets` in the user scope's `claude-plugins.secrets.json`, and every other option goes under `pluginConfigs` in the user scope's `claude-plugins.json`. This also holds for a plugin that only the project installed (D-PO1-01, D-PO4-01, D-PO4-03). The plugin decides whether an option is sensitive, also in a project that Pi does not trust (D-PO-07). The command checks every pair before it writes. When one pair does not fit, it saves nothing. Options that the line does not name keep their values. The command takes no flag and uses no network. No message repeats a value that the user typed or saved (D-PO1-09).

After the save, the command brings `mcp-adapter.json` up to date in each scope where the plugin is installed and enabled: first in the user scope, then in the project scope, each under its own lock. It holds back each server whose options have no usable value, and it releases a held-back server whose options now have one. So one `/reload` is enough (D-PO1-06). It leaves the project file as it is when Pi does not trust the project. The command shows its rows first and then the MCP config notices. They name each server of the plugin that is still held back: see [MCP server left out](#mcp-server-left-out-d-pg10-21-d-pg10-11).

A config that is not valid stops the command before it changes a file, and so does a missing base config whose absence protects installed plugins. The command then prints the same block as `pending`: see [`/claude:plugin pending`](#claudeplugin-pending). When the user scope's state file cannot be read, the failed row is named `state.json`.

The command checks the line before it reads a file, and a line that it cannot read is a usage error. It has its own sentences for a first argument that is no reference, for a quote that does not enclose a whole value, for a flag, and for an argument that is no pair. None of them repeats an argument, because an argument can hold a part of a secret (D-PO1-09).

In the terminal, `configure` without pairs opens the marketplace overview or the editor for the named plugin (D-PBT-16). The overview shows states and reasons without values. Only the editor shows ordinary values. It masks secrets and submits only changes. Its footer shows the keys for the current field. A save uses the same result rows as a command with pairs.

For the read-only list, see [Plugin options](#plugin-options-d-po3-05).

For what an option is and where its value is saved, see [Plugin options](env-vars.md#plugin-options). For what works differently in Claude Code, see [Differences from Claude Code](env-vars.md#differences-from-claude-code).

### The values of an enabled plugin

<!-- catalog-state: configure-saved -->

```text
● tools [user]
  ● demo v1.0.0 (configured)

/reload to pick up changes
```

The row shows the installed version. The running session still uses the old values, so the reload-hint follows. Severity `info`.

### A plugin that both scopes have installed

<!-- catalog-state: configure-saved-both-scopes -->

```text
● tools [project]
  ● demo v1.0.0 (configured)

● tools [user]
  ● demo v1.1.0 (configured)

/reload to pick up changes
```

Both scopes have the plugin from one source, so there is one set of values, and both installations read it (D-PO-06). Each scope has its own block with one row. Each value must fit the option of every record that declares the key. Two scopes that have the plugin from two sources have two sets of values: see [A plugin that the two scopes have from two sources](#a-plugin-that-the-two-scopes-have-from-two-sources). Severity `info`.

### A disabled plugin

<!-- catalog-state: configure-saved-disabled -->

```text
● tools [user]
  ● demo v1.0.0 (configured)
```

A disabled plugin takes values like an enabled one. It reads them when it is enabled, so no reload-hint follows. Severity `info`.

### Saved values, and an `mcp-adapter.json` that could not follow

<!-- catalog-state: configure-saved-unsynced -->

```text
A plugin operation needs attention.

● tools [project]
  ● demo v1.0.0 (configured) {permission denied}
    cause: The option values are saved, but the project-scope mcp-adapter.json could not be brought up to date. Run /reload to try again. -> EACCES: permission denied, open 'mcp-adapter.json.1234567890'

● tools [user]
  ● demo v1.1.0 (configured)

/reload to pick up changes
```

The values are saved, so the row stays `(configured)`, and only the scope whose file failed gets the warning. The reason and the second part of the cause say what failed, for example `{lock held}` while another Pi process holds that scope's lock. The next load tries again. Severity `warning`.

### One value that does not fit

<!-- catalog-state: configure-refused-value -->

```text
A plugin operation has failed.

● tools [user]
  ⊘ demo (failed) {invalid options}
    cause: count: It takes a number between 1 and 5.
```

The sentence names the option and its rule. The command saved nothing. Severity `error`; no reload-hint.

### Options that the plugin does not declare, and values that do not fit

<!-- catalog-state: configure-refused-list -->

```text
A plugin operation has failed.

● tools [user]
  ⊘ demo (failed) {invalid options}
    cause: This plugin has no options with 2 of the names that you typed. Known options: mode, count, loud.
    cause: count: It takes a number between 1 and 5.
    cause: loud must be true or false (or 1/0, yes/no, on/off).
```

The first line says that the plugin does not declare the option names that the user typed, and it names the options that the plugin does declare, in the order of the manifest. It repeats no typed name, because a secret that is typed without its option name reads as a name up to its first equals sign (D-PO1-09). For one name, the line reads `This plugin has no option with a name that you typed.` Only when each such name is the name of an option in another letter case does the line repeat them, as in `This plugin has no option "Mode".` For a plugin with no options, the line reads `This plugin has no options to set.` Then each refused value has its own line. In JSON, each line is one entry of `causeChain`. Severity `error`; no reload-hint.

### A plugin that is not installed

<!-- catalog-state: configure-not-installed -->

```text
A plugin operation has failed.

● tools [user]
  ⊘ demo (failed) {not installed}
```

No scope has a record of the plugin. The row stands in the user scope, because the values would go into its files. Severity `error`; no reload-hint.

### A plugin that the two scopes have from two sources

<!-- catalog-state: configure-two-sources -->

```text
A plugin operation has failed.

● tools [user]
  ⊘ demo (failed) {source mismatch}
    cause: The user scope and the project scope have demo@tools from two different sources, so each has its own values. To save a value for one of them, run /claude:plugin install demo@tools --scope user --config KEY=VALUE, or the same command with --scope project.
```

Both scopes have a marketplace with this name, and the two marketplaces come from two sources (D-PO-06). The command cannot know for which of the two plugins the user typed the values, so it saves nothing. An install with `--scope` and `--config` saves the values for the source of that scope, also when the plugin is already installed. Severity `error`; no reload-hint.

### Saved values that cannot be read

<!-- catalog-state: configure-store-unreadable -->

```text
A plugin operation has failed.

● tools [user]
  ⊘ demo (failed) {unreadable}
    cause: "pluginConfigs" in claude-plugins.json is not an object
```

The text in the file is the user's own, so the command does not replace it. When `claude-plugins.secrets.json` cannot be read, the row is the same and the cause names that file, also when no option on the line is sensitive (D-PO4-01). The entry of the plugin and its `options` get the same row when they are not objects. A record whose options do not parse is `{unreadable}` too, with the cause that the load shows for it (D-PG10-25). Severity `error`; no reload-hint.

### Values that are saved in part (D-PO4-03)

<!-- catalog-state: configure-saved-in-part -->

```text
A plugin operation has failed.

● tools [user]
  ⊘ demo (failed) {unreadable}
    cause: The value of token is saved in claude-plugins.secrets.json, but claude-plugins.json could not be written. The value of mode is not saved. The old value of token is still in claude-plugins.json. Make sure that the user's claude-plugins.json is writable, and then run the command again.
    cause: saveConfig contains symlink claude-plugins.json -> synced.json (parent: agent, target: claude-plugins.json).
```

The line held a secret and another value. The command writes the secrets file first, and then `claude-plugins.json` could not be written. The first line names the options by what happened to them, and the second line gives the failure. The sentence on the old value stands only when `claude-plugins.json` still holds a value of the secret. The saved secret already counts, because the secrets file comes first. After you repair the file, the same command completes the save. Severity `error`; no reload-hint.

### An old value that is gone, and a new one that is not saved (D-PO4-03)

<!-- catalog-state: configure-old-value-gone -->

```text
A plugin operation has failed.

● tools [user]
  ⊘ demo (failed) {unreadable}
    cause: The value of mode is not saved, and the old value of mode is gone from claude-plugins.secrets.json. Make sure that the user's claude-plugins.json is writable, and then run the command again.
    cause: saveConfig contains symlink claude-plugins.json -> synced.json (parent: agent, target: claude-plugins.json).
```

The secrets file held a value of an option that the plugin does not mark as sensitive. The save took that value out of the file, and then it could not write the new one into `claude-plugins.json`. Now the option has the older value in `claude-plugins.json`, or its default. After you repair the file, the same command saves the new value. Severity `error`; no reload-hint.

### The state lock is held

<!-- catalog-state: configure-lock-held -->

```text
A plugin operation has failed.

● tools [user]
  ⊘ demo (failed) {lock held}
    cause: Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes.
```

The command writes the user scope's files, so it takes the user scope's lock for a plugin of either scope. The row stands in the user scope. Severity `error`; no reload-hint.

______________________________________________________________________

## `/claude:plugin marketplace autoupdate|noautoupdate [<name>]`

Marketplace-only flag flip. With `<name>`, the invocation is structurally single and emits no tally. Without `<name>`, it targets all marketplaces, is structurally plural, and emits a tally for zero, one, or many results. Cardinality is selected from invocation structure before any rows exist. Each marketplace block has no plugin children; the block's `mp.status` discriminates between the V2 outcomes. UXG-04: the flip surface renders the autoupdate state as the `<autoupdate>` / `<no autoupdate>` marker. Fresh flips render the bare marker, while idempotent no-ops add an `{already autoupdate}` / `{already no autoupdate}` brace. This shares byte form with the list-surface markers documented under [`## /claude:plugin marketplace list`](#claudeplugin-marketplace-list), but the two surfaces differ: the **list** surface conveys autoupdate-off by marker _absence_, whereas this **flip** surface emits the explicit `<no autoupdate>` off-marker.

### Fresh enable

<!-- catalog-state: enable-fresh -->

```text
● foo [user] <autoupdate>
```

Fresh state change -- the marketplace record was mutated. `mp.status` = `"autoupdate enabled"` (Strategy B: the discriminator is unchanged; only the emitted bytes are the `<autoupdate>` marker per UXG-04); severity = info (no severity arg). No reload-hint: the autoupdate flag lives on the marketplace record, not on any Pi-visible resource, so a fresh flip does not warrant a `/reload` (SNM-33 / D-22-01 / D-22-03, superseding the reload-trigger half of D-17.1-02).

### Fresh disable

<!-- catalog-state: disable-fresh -->

```text
● foo [user] <no autoupdate>
```

Fresh state change -- the marketplace record was mutated. `mp.status` = `"autoupdate disabled"` (Strategy B: discriminator unchanged; UXG-04 emits the explicit `<no autoupdate>` off-marker); severity = info (no severity arg). No reload-hint: the autoupdate flag lives on the marketplace record, not on any Pi-visible resource, so a fresh flip does not warrant a `/reload` (SNM-33 / D-22-01 / D-22-03, superseding the reload-trigger half of D-17.1-02).

### Idempotent enable

<!-- catalog-state: enable-idempotent -->

```text
● foo [user] <autoupdate> {already autoupdate}
```

Idempotent no-op -- the flag was already in the requested state. `mp.status` = `"skipped"`; `mp.reasons` = `["already autoupdate"]`; UXG-04 renders the marker-as-outcome plus the `{already autoupdate}` idempotence brace (no `(skipped)` token -- the marker conveys the state, the brace conveys idempotence); severity = `info` (`already autoupdate` is in the benign closed set, so this benign no-op computes info -- the second arg is omitted -- per UXG-02 / D-28-06/07); reload-hint suppressed.

### Idempotent disable

<!-- catalog-state: disable-idempotent -->

```text
● foo [user] <no autoupdate> {already no autoupdate}
```

Idempotent no-op -- the flag was already in the requested state. `mp.status` = `"skipped"`; `mp.reasons` = `["already no autoupdate"]`; UXG-04 renders the explicit `<no autoupdate>` off-marker plus the `{already no autoupdate}` idempotence brace (no `(skipped)` token); severity = `info` (`already no autoupdate` is in the benign closed set, so this benign no-op computes info -- the second arg is omitted -- per UXG-02 / D-28-06/07); reload-hint suppressed.

### All marketplaces -- empty

<!-- catalog-state: all-empty -->

```text
(no marketplaces)
```

The no-name invocation remains plural when no marketplace rows exist. The empty sentinel is the complete body. Nonempty examples retain their tally.

### All marketplaces -- one result

<!-- catalog-state: all-one -->

```text
● foo [project] <autoupdate>

Marketplace autoupdate: 1 success
```

One result does not turn the plural invocation into a single-target operation.

### All marketplaces -- many results

<!-- catalog-state: all-many -->

```text
● foo [project] <autoupdate>

● bar [user] <autoupdate> {already autoupdate}

Marketplace autoupdate: 2 successes
```

Changed and already-correct rows both count as successful plural outcomes.

### Config files

A named flip changes only its target layer: the base config (`claude-plugins.json`), or the local config (`claude-plugins.local.json`) with `--local` (LAYER-02). When only the other layer declares the marketplace, the flip is refused before anything changes, with the `{marketplace in local layer only}` or `{marketplace in base layer only}` rows documented under [`## /claude:plugin marketplace remove <name>`](#claudeplugin-marketplace-remove-name). A flip row reports the outcome in the target layer. A base entry without an `autoupdate` value has the default for the marketplace name: on for an official Claude Code marketplace name other than `knowledge-work-plugins` and `first-party-plugins`, off for any other name (MAU-4; D-PL8-07). A local entry without an `autoupdate` value has the value it inherits: the base entry's value, or the default for the name when the base config does not declare the marketplace or sets no value. So `{already autoupdate}` means the target layer already has the value, its own or inherited, and a flip writes a local value only when it changes the value that applies. When a local entry without a value needs the inherited value and the base config cannot be read, the flip fails with `{invalid manifest}` and writes nothing in that scope. `marketplace list` and `marketplace info` show the value that the two layers merge to, where a local entry's `autoupdate` wins over the base one (D-07). A flip without a name sets the value in the base config of each marketplace that config declares. It writes a local entry only when the value that applies to the entry still differs, so a local entry without a value takes the new base value when the base config declares the marketplace. With `--local`, it changes only the local config.

A flip that fails after it has written something reports both in one emission: the rows of the marketplaces it flipped in an earlier scope, or in an earlier file of the same scope, then the failed header with its failed child. A marketplace whose files were only partly written gets no row of its own; the failed row covers it. The failed child carries `{lock held}` for a held state lock, `{invalid manifest}` for an invalid config file, `{permission denied}` when the file system refuses a write, and `{unreadable}` for any other failure, such as a config file the writer refuses to replace.

### Failure -- missing marketplace (explicit `--scope`)

Triggered when `marketplace autoupdate <name> --scope <scope>` (or `noautoupdate`) targets a name NOT added in the requested scope (ATTR-05 / S1). The explicit-scope `MarketplaceNotFoundError` raised by `planNamedFlip` is a missing-marketplace precondition, NOT a flip failure -- the orchestrator routes it to the standalone `MarketplaceNotAddedMessage` `{marketplace not added}` variant (`kind: "marketplace-not-added"`, `name`, `scope`) carrying the requested `[scope]` bracket (D-48-C Shape 1). This supersedes the former reason-less / synthetic-child `{not found}` byte form: the reason is now the truthful `{marketplace not added}`. Routed via `isInfoKind` -> `error` severity, no reload-hint. Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the bare detail row as its own block (GRAM-01 / GRAM-02). A `StateLockHeldError` is NOT a missing-marketplace and keeps its separate synthetic-child `(failed) {lock held}` routing (unchanged by ATTR-05).

<!-- catalog-state: autoupdate-missing-not-added -->

```text
A marketplace operation has failed.

⊘ missing-mp [user] (failed) {marketplace not added}
```

### Failure -- missing marketplace (bare form, absent from both scopes)

Triggered when `marketplace autoupdate <name>` (no `--scope`) targets a name absent from EVERY iterated scope (ATTR-05 / S2, AU-08). The miss routes to the SAME standalone `MarketplaceNotAddedMessage` `{marketplace not added}` variant with no `scope`, so the renderer drops the `[scope]` token, as the bare forms of `marketplace remove`, `marketplace info`, and `marketplace update` do. Severity `error`; no reload-hint. Two-block form: the `A marketplace operation has failed.` summary on the host `Error:` label line, then the bare detail row as its own block (GRAM-01 / GRAM-02).

<!-- catalog-state: autoupdate-missing-not-added-bare -->

```text
A marketplace operation has failed.

⊘ missing-mp (failed) {marketplace not added}
```

The blocks above span two ladders. The severity ladder runs fresh → info, benign skipped → info, failed (and the `{marketplace not added}` precondition miss) → error (SEV-02, with UXG-02 / D-28-06: the two idempotent autoupdate no-ops carry benign reasons -- `already autoupdate` / `already no autoupdate` -- so they compute info, not warning; an mp-level `skipped` with non-benign or missing reasons would still route to warning). The reload-hint ladder is uniform here: every autoupdate flag flip suppresses the trailer (per SNM-33 / D-22-01 / D-22-03). The autoupdate flag lives on a marketplace record, not on any Pi-visible resource, so neither a fresh flip nor an idempotent no-op nor a missing-marketplace `{marketplace not added}` failure contributes to "/reload to pick up changes" -- only a plugin row state change does.

______________________________________________________________________

## Manual recovery anchors

The manual-recovery surface is the per-plugin `PluginManualRecoveryMessage` variant emitted inside a marketplace block. The type model has no system-level recovery anchor, so no top-level `(manual recovery)` line exists apart from the failed row (D-17-10).

### Per-plugin manual-recovery row inside a marketplace block

<!-- catalog-state: per-plugin-manual-recovery -->

```text
A plugin operation needs attention.

● official [user]
  ⊘ helper v1.0.0 (manual recovery) {unreadable}
    cause: bridge: agent staging conflict
```

The per-plugin `manual recovery` variant emits the literal `(manual recovery)` token (with the space) as the status discriminator. The `cause?: Error` trailer renders at 4-space indent below the row (D-16-08). Severity: `warning` (the manual-recovery row stamps `warning`). No reload-hint (the manual-recovery row stamps `needsReload: false`).

______________________________________________________________________

## Empty / no-op surfaces

| Surface                                  | Output                                                 |
| ---------------------------------------- | ------------------------------------------------------ |
| Empty top-level `marketplaces: []`       | `(no marketplaces)` (literal body)                     |
| Per-marketplace block with `plugins: []` | Bare marketplace header alone (no `(no plugins)` line) |
| List filtered to non-existent scope      | Empty token form per the rows above                    |

Notes:

- `(no marketplaces)` is the renderer's sentinel for an empty top-level `marketplaces: []` per D-16-17. No reload-hint, no severity arg.
- An empty per-marketplace `plugins: []` IS the structural representation of an empty cascade per D-15-08; the renderer does not emit a `(no plugins)` body line under the header.

______________________________________________________________________

## Usage errors

Routed via `notifyUsageError(ctx, UsageErrorMessage)`. The on-the-wire string is `${message}\n\n${usage}` with `"error"` severity (always; severity is structural, not a field).

<!-- catalog-state: usage-error -->

```text
Usage: /claude:plugin <subcommand> [args]

Subcommands: install, uninstall, update, reinstall, list, bootstrap, import, marketplace
```

The exact usage line is command-specific. An unknown flag and an extra positional argument use these exact message blocks:

```text
Unknown flag: "--bogus".

Usage: /claude:plugin list [<marketplace>] [--installed] [--available] [--unavailable] [--partial] [--remote] [--scope user|project]
```

```text
Too many arguments.

Usage: /claude:plugin help [marketplace|search]
```

`/claude:plugin reload` refuses with an empty usage block in two cases (RELOADCMD-D1). A one-shot run (print or json mode) gets the first block. A reload while a prompt runs or Pi compacts gets the second, Claude Code's words for its busy refusal.

```text
Reload is unavailable: this Pi run does not accept later commands, so the next run loads the changes.
```

```text
The session is busy, so plugins were not reloaded. Ask again once it is idle.
```

A typed skill or command whose body names a plugin option with no usable value does not start (D-PO2-07). You see the reason with an empty usage block, and nothing reaches the model. The first block is for a saved value that does not fit its option (`features/skill/options.feature`), and the second is for saved values that cannot be read (`features/slash-command/options.feature`).

```text
Plugin option "count" has no usable value. count: It takes a number between 1 and 5. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload.
```

```text
Plugin option "note" has no usable value. "pluginConfigs" in claude-plugins.json is not an object. Correct the user's claude-plugins.json, and then run /reload.
```

A `required` option with no saved value and no default stops the start too (D-PO3-04, `features/skill/options.feature`, `features/slash-command/options.feature`). An optional option with no value does not stop it. A hook that needs a required option shows this text after the words `Failed to run:`.

```text
Plugin option "token" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload.
```

A `!` command of the author that holds an option takes no value with `$(`, a backtick, or a line break (D-PO2-03, `features/skill/options.feature`).

```text
Plugin option "dir" can't go into a shell command, because its value holds "$(", a backtick, or a line break.
```

While `claude-plugins.secrets.json` cannot be read, `Correct the user's claude-plugins.secrets.json first, because its values cannot be read.` stands before the sentence that names `configure` (D-PO4-02).

No text repeats the saved value (D-PO1-09). When the model reads the skill or runs the command, it gets the same reason as an error, for each of the first three texts.

`help`, `import`, `bootstrap`, `browse`, `reload`, `pending`, `apply`, and `search` print `Unknown flag` through the shared helper `rejectUnknownFlag` (`edge/handlers/plugin/shared.ts`). The other commands check their flags in other code, such as the flag scan of `list` or `parseCommandArgs` (`edge/args-schema.ts`). Every command prints `Too many arguments.` for a surplus argument, except these: `search` takes any number of terms, and `import`, `bootstrap`, `browse`, `reload`, and `marketplace help` print their own message, such as `bootstrap takes no arguments.`. `configure` takes any number of pairs, and its own sentences repeat no argument (D-PO1-09). An `install` line with `--config` has sentences of its own too, which repeat nothing from the line. Every other command refuses `--config` as an unknown flag and shows nothing that stands after it (D-PO3-03, `features/plugin/install-options.feature`, `features/plugin/usage-errors.feature`). The two `--scope` errors come from `parseArgs` (`edge/args.ts`), which throws them. The handler then prints the thrown message as a usage error. `search` runs `parseArgs` through `withParsedArgs` before its other checks, so a `--scope` error comes first. The [search section](#claudeplugin-search-term) shows all eight of its usage errors. The renderer emits the message and usage blocks with one blank line between them.

## State lock failures

`install`, `enable`, `disable`, `configure`, `update`, `reinstall`, `marketplace add`, `marketplace remove`, and `reset` report a held scope lock as `{lock held}`. The cause names the scope and lock path, then asks the user to retry after the other operation completes. The command changes nothing. `configure` reports it only when it saves a value, because the list of options takes no lock (D-PO3-05). The prune and import sections above show the same byte shape. Reset changes nothing in the locked scope and still resets the other one; its `refused-lock-held` state shows the row.

`install --config` saves the values under the lock of the user scope, after the plugin is installed. When another process holds that lock, the plugin stays installed, its row gets `{lock held}` with the severity `warning`, and no value is saved (D-PO3-03, `features/plugin/install-options.feature`). These lines stand under the row, above the line on options that are not set:

```text
--config was not applied, so no option value was saved. To save the values, run /claude:plugin configure demo@fixtures KEY=VALUE.
Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes.
```

______________________________________________________________________

## Out-of-band notifications

Notifications emitted directly via `ctx.ui.notify(message, severity?)` from outside the structured `notify(ctx, run, NotificationMessage)` entrypoint. These bypass the renderer's severity, reload-hint, and soft-dependency pipeline. Some of these surfaces are older than the `NotificationMessage` payload contract. The diagnostics, the hook notice and the fork result are newer and use this path too. The last section, "Texts that are not notifications", lists texts that take no notification path at all, such as the refusal of a tool call.

The byte form is locked by per-surface unit tests (NOT by `test/architecture/catalog-uat/catalog-contract.test.ts`, whose driver only knows the structured `notify()` entrypoint). The `<!-- catalog-state: -->` annotations below are for human-readable discoverability; the catalog-uat parser intentionally skips this section because its H2 title is not a `/claude:plugin` command header. The state-generation, scope-roots, and workflow folder warnings and refusals are raw surfaces too, but they have their own sections above (`state-generation-skipped`, `state-generation-refused`, `scope-roots-shared`, `scope-roots-refused`, and `workflow-folder-shared`), and the catalog-uat contract checks those sections.

### Autoapply status (AAP-04 / AAP-D2)

`/claude:plugin autoapply [on|off|inherit] [--scope user|project] [--local]` reports the setting in effect and the file that determines it. Pi uses the most specific file that sets `autoapply`. It ignores project settings in a project it does not trust. If no setting applies, Pi shows `off (default)`. A successful command sends one `autoapply-status` result with severity `info` and no reload hint. Pi's print mode shows no output on success.

Without a value, the command reads the settings. It lists each file's own value from user base to project local. With no flags it lists all four files. `--scope` limits the list to one scope, and `--local` limits it to local files. Without `--local`, the list includes both layers.

<!-- catalog-state: autoapply-show -->

```text
Autoapply: on (claude-plugins.local.json [project])

claude-plugins.json [user]: on
claude-plugins.local.json [user]: off
claude-plugins.json [project]: not set
claude-plugins.local.json [project]: on
```

<!-- catalog-state: autoapply-show-default -->

```text
Autoapply: off (default)

claude-plugins.local.json [project]: not set
```

With `on`, `off`, or `inherit`, the command selects one file. It selects the user base file unless `--scope` or `--local` picks another. Changing the setting never runs `apply`. The next load reads the new value.

`on` and `off` write a boolean value. The first line says what the command wrote. A more specific file can still determine the setting in effect.

<!-- catalog-state: autoapply-set -->

```text
Set autoapply to on in claude-plugins.json [user].

Autoapply: off (claude-plugins.json [project])

claude-plugins.json [user]: on
```

`inherit` removes only the selected file's `autoapply` key. It leaves a missing file or key alone. Either way, the selected file reads `not set`. For example, the project local file sets Autoapply to off and the user base file sets it to on. No other file sets it. Run `/claude:plugin autoapply inherit --scope project --local` to use the user setting.

<!-- catalog-state: autoapply-inherit -->

```text
Autoapply: on (claude-plugins.json [user])

claude-plugins.local.json [project]: not set
```

Run `/claude:plugin autoapply inherit` next to clear the last setting. Running it again gives the same result without writing the file.

<!-- catalog-state: autoapply-inherit-default -->

```text
Autoapply: off (default)

claude-plugins.json [user]: not set
```

If any of the four files is invalid, `on`, `off`, and `inherit` write nothing, even in a project Pi does not trust (D-03). The command shows the same `{invalid manifest}` error as `/claude:plugin pending` and shows no value. A read checks the files that can affect the setting. If the command cannot take the scope's state lock or save the file, one failed row names the file and the reason, such as `{lock held}`.

`test/shared/notification-grammar.test.ts`, `test/orchestrators/reconcile/autoapply-setting.test.ts`, and `features/plugin/autoapply.feature` check the text.

### Plugin options (D-PO3-05)

In print, JSON and RPC modes, `/claude:plugin configure` requests the read-only list of installed plugins with options. It includes disabled plugins and groups them by marketplace and scope. Add a plugin reference to request only its options. If no installed plugin declares options, the text reads `No installed plugins have options.`

The terminal also uses this list when the scope roots share a store, a file of saved values cannot be read or there are no options to edit. The list emits `plugin-options` with severity `info` and no reload hint. It takes no lock and writes nothing. Each plugin lists its options in manifest order. A default alone counts as `not set`. The list never prints saved values or defaults (D-PO1-09, D-PO7-01).

<!-- catalog-state: configure-list -->

```text
● tools [user]
  ● demo
    ● url (required, set)
      Server URL
    ● depth (optional, not set)
      Depth
    ● token (required, sensitive, not set)
      API token

Set values with /claude:plugin configure demo@tools KEY=VALUE.
```

The title appears below the key. The list collapses line breaks in the title and omits empty titles.

<!-- catalog-state: configure-list-not-usable -->

```text
● tools [user]
  ● demo
    ● depth (optional, set) {invalid}
      Depth
      depth: It takes a number between 1 and 5.

Set values with /claude:plugin configure demo@tools KEY=VALUE.
```

A saved value that does not fit its option has the reason below it.

<!-- catalog-state: configure-list-unreadable -->

```text
● tools [user]
  ● demo
    ● url (required, claude-plugins.json cannot be read)
      Server URL
    ● depth (optional, claude-plugins.json cannot be read)
      Depth

Correct the user's claude-plugins.json, and then run /reload.
```

<!-- catalog-state: configure-list-secrets-unreadable -->

```text
● tools [user]
  ● demo
    ● token (required, sensitive, claude-plugins.secrets.json cannot be read)
      API token
    ● mode (optional, set)
      Mode

Correct the user's claude-plugins.secrets.json, and then run /reload.
```

While one of the user's two files cannot be read, the reason stands in the place of the state of each option that waits for the file. Only a sensitive option with no value in `claude-plugins.json` waits for `claude-plugins.secrets.json` (D-PO4-02). The end of the list names each such file on its own line, `claude-plugins.json` first. It does not name the command, because `configure` saves nothing while a file cannot be read.

<!-- catalog-state: configure-list-correct-first -->

```text
● tools [user]
  ● demo
    ● mode (optional, set)
      Mode

Correct the user's claude-plugins.secrets.json first, because its values cannot be read. Then set values with /claude:plugin configure demo@tools KEY=VALUE.
```

No option of this plugin waits for the file that cannot be read. `configure` still saves nothing until you correct the file, so the last line names the file before the command (D-PO4-02).

<!-- catalog-state: configure-list-both-scopes -->

```text
● tools [project]
  ● demo
    ● url (required, set)
      Server URL

● tools [user]
  ● demo
    ● depth (optional, not set)
      Depth

Set values with /claude:plugin configure demo@tools KEY=VALUE.
```

When both installations have the same source and declare the same options, one heading shows `[project, user]`. Otherwise each scope has its own list. The source determines which saved values apply (D-PO-06).

<!-- catalog-state: configure-list-no-options -->

```text
demo@tools has no options to set.
```

When only one of two scopes declares no option, its sentence names the scope, as in `demo@tools [user] has no options to set.`

A plugin that is not installed, a record whose options do not parse, and a `state.json` that does not load give the failed row that a save gives: see [`/claude:plugin configure`](#claudeplugin-configure-pluginmarketplace-keyvalue-).

### Reload started (RELOADCMD-D1)

`/claude:plugin reload` emits the `reload-started` kind right before Pi reloads, because Pi makes the command's context stale once it reloads, so the command cannot report after the reload. The text strategy shows nothing: Pi's terminal shows its own reload progress and then `Reloaded keybindings, extensions, skills, prompts, themes, and context files`. Over RPC the payload arrives first, and Pi answers the prompt once the reload is done. Severity `info`; no reload-hint. See [`docs/json-output.md`](json-output.md).

### Stop hook override cap reached (STOP-07 / D-88-01)

<!-- catalog-state: stop-override-cap -->

```text
Stop hook override cap reached.

`ralph-wiggum`'s Stop hook blocked 8 times in a row; the turn ended despite its active block.
```

Emitted exactly once by the Stop boundary handler (`extensions/pi-claude-marketplace/bridges/hooks/settle.ts`) via `notifyStopHookOverrideCap` when Stop hooks block a ninth time in a row. The limit counts the continuations of one run, and block decisions and `additionalContext` continuations share one count (D-88-08). Eight continuations are granted, and the ninth block is overridden, so a livelocking hook cannot spin the agent forever (D-PG2-11, D-PG5-04). The `8` of the text is the number of granted continuations. This warning surfaces the override so that it is never silent (D-88-01 transparency). Severity: `warning` (the second arg to `ctx.ui.notify` is the magic string `"warning"`) -- the run ended (the protection worked) but the plugin's block was overridden. The one-shot latch is per-session: a tool call, a user input, a Stop run that asks for no continuation, or a reload resets the count and re-arms it (D-88-08, D-PG5-04), so eight more continuations are required before the warning fires again. The literal example names a mock `ralph-wiggum` plugin; the production string interpolates the blocking plugin's id. The byte form is locked by `test/architecture/hooks-cap-notify.test.ts` (NOT `test/architecture/catalog-uat/catalog-contract.test.ts`, whose driver only knows the structured `notify()` entrypoint -- this seam is a bridge diagnostic, not a `NotificationMessage`).

### MCP config comments removed (AFILE-04)

<!-- catalog-state: mcp-comments-dropped -->

```text
MCP config comments removed.

The user-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.
```

Emitted via `notifyMcpConfigNotices` by every command that rewrites an MCP config file whose read bytes held JSONC comments: install, update, reinstall, enable, uninstall, disable, configure, marketplace remove, prune, reset, and the reconcile, import and marketplace update cascades. Only `reset` writes the scope's `mcp.json`: it removes the entries that an earlier release marked there (RST-05), so for `reset` the line can name `mcp.json`. The command's own row comes first. The notice fires at most once per file per command, because the rewrite removes the comments and the next read finds none. A trailing comma alone is not a comment. Severity: `warning`. One line per file; the line names the scope and the file name (`mcp-adapter.json` or `mcp.json`), never an absolute path. The byte form is locked by `test/architecture/mcp-config-notices.test.ts` (NOT `test/architecture/catalog-uat/catalog-contract.test.ts`, whose driver only knows the structured `notify()` entrypoint).

### MCP config left unchanged (AFILE-02)

<!-- catalog-state: mcp-config-left-unchanged -->

```text
MCP config left unchanged.

The project-scope mcp-adapter.json is not a valid MCP config, so it was left unchanged. Fix it before you install or update a plugin that has MCP servers.
```

Emitted via `notifyMcpConfigNotices` when a command with no MCP servers to write (install, update, reinstall or enable of such a plugin, directly or inside a cascade) meets an `mcp-adapter.json` that is not a valid MCP config, or one in which an entry of the plugin holds a `_piClaudeMarketplace` marker member of another shape than this extension writes (D-PG9-03). The file is not rewritten and keeps its exact bytes. A plugin that does have MCP servers refuses instead, and its failed row names the file. An uninstall or disable refuses such a marker too. `configure` also shows this notice when the file is not a valid MCP config, because it cannot hold back or release a server there. The notice names only `mcp-adapter.json`, because only `reset` writes the scope's `mcp.json` (RMV-03). The MCP collision check of staging reads `mcp.json` for the user's own servers, and it skips a `mcp.json` that is not valid (D-NBC-08). When `reset` cannot read the scope's `mcp.json`, it shows one failed row for the scope and changes nothing in that scope (D-NBC-05). Severity: `warning`. The byte form is locked by `test/architecture/mcp-config-notices.test.ts`.

### MCP server override kept (AFILE-06)

<!-- catalog-state: mcp-override-kept -->

```text
MCP server override kept.

hello now provides "plugin_hello_srv_" in the project-scope mcp-adapter.json. Your override for "plugin_hello_srv_" is kept, but these fields of it stop applying: requestTimeoutMs, env. It comes back when you uninstall or disable hello.
```

Emitted via `notifyMcpConfigNotices` when a command that stages a plugin's MCP servers finds a user override under one of the plugin's server keys. The server is named by its adapter key, `plugin_<plugin>_<server>_`. The commands are install, update, reinstall and enable, run directly or inside the reconcile, import and marketplace update cascades. An override is a marker-less entry with no `command`, `url` or `socket` in the target `mcp-adapter.json`, such as the `{ "disabled": true }` stub that `/mcp-adapter disable` writes. The notice fires only when the override holds a field that stops applying.

The plugin's entry replaces the override and keeps it verbatim as `_piClaudeMarketplace.keptOverride`. pi-mcp-adapter does not read that member. The carried fields (`disabled`, `approveTools`, `includeTools`, `excludeTools`, `lifecycle`, `idleTimeout`, `requestTimeoutMs`, `debug`, `searchKeywords`, `openUi`, `trace`, `appendStructuredContent`, `roots`, `protocolVersion`, `tasks`, `exposeResources`, `caFile`) apply from the entry. The one exception is a carried field that the plugin's entry also sets. Today that is only `requestTimeoutMs`, which comes from the server's `timeout`. Such a field takes the plugin's value on install, update and reinstall, so it stops applying too. When a later version stops setting it, the override's own value applies again. The marker lists the names of these plugin-set fields as `_piClaudeMarketplace.pluginSetFields`, never their values. The line names every field that stops applying, never its value, in the override's key order. An override whose fields all still apply is kept with no notice.

Uninstall, disable, prune, marketplace remove, a cascade undo, and an update that drops the server write the override back. A plugin-set field comes back with the override's own value. Each other carried field the override holds takes the value of the plugin's entry at that time, so a `/mcp-adapter enable` or `disable` made while the plugin was installed wins. A carried field the override lacks is not added, so a value the plugin declares stays out of the user's entry. Every other field comes back as kept. When the plugin's entry leaves `mcp-adapter.json`, the user's choices that it held, the carried fields that the plugin did not set and that no written-back override holds, are kept under the file's top-level `_piClaudeMarketplace.serverChoices` member with the plugin's name and marketplace, until the same plugin from the same marketplace stages the server again (D-08-02). pi-mcp-adapter ignores that member. When the server starts to run without an entry, because its `command`, `args`, or `url` names a secret (D-PO5-03), no later command writes the override back. Its fields that still apply stay in `serverChoices`, and the notice "MCP server fields dropped" names the others. A command that writes the override back in the same run shows no notice for it. The command's rows come first, then any comments-removed notice, then this one. Severity: `warning`. One line per server. The byte form is locked by `test/architecture/mcp-config-notices.test.ts` (NOT `test/architecture/catalog-uat/catalog-contract.test.ts`).

### MCP server variables not set (AVAR-04)

<!-- catalog-state: mcp-variables-missing -->

```text
MCP server variables not set.

Server "plugin_hello_srv_" from hello in the project-scope mcp-adapter.json uses environment variables that were not set at install: DD_API_KEY, DD_SITE.
```

Emitted via `notifyMcpConfigNotices` by every command that stages a plugin's MCP servers: install, update, reinstall and enable, run directly or inside the reconcile, import and marketplace update cascades. Following Claude Code, a variable counts as missing only when it is unset and has no `:-` default, so `${DD_API_KEY:-}` with `DD_API_KEY` unset is not reported. The written entry keeps `${NAME}`, so pi-mcp-adapter reads the variable when it starts the server. A withheld credential in `command`, `args` or `env` is the exception: it is written as the literal text `${NAME}`, so a value set later never reaches the server. For this reason the line says only that the variables were not set at install. A command that removes the server's entry again in the same run, as a rollback or an install that lands disabled does, shows no line for it. One line per server, which names each missing variable once, in first-seen order. The line names variables, never their values. The command's rows come first, then any comments-removed and override-kept notices, then this one. Severity: `warning`. The byte form is locked by `test/architecture/mcp-config-notices.test.ts` (NOT `test/architecture/catalog-uat/catalog-contract.test.ts`).

### MCP server credentials withheld (AVAR-05)

<!-- catalog-state: mcp-credentials-blanked -->

```text
MCP server credentials withheld.

Server "plugin_hello_srv_" from hello in the project-scope mcp-adapter.json references credential variables that Claude Code never sends to a remote server: ANTHROPIC_API_KEY. They were written as empty values.
```

Emitted via `notifyMcpConfigNotices` by the same commands as the missing-variable notice. It fires when a remote server's `url` or `headers` references a variable on Claude Code's credential deny-list and that variable is set at install. The written entry carries an empty value in its place, so a value set later never reaches the server. Claude Code writes the same fact only to its debug log, so this user-visible warning is a documented divergence. Like the missing-variable notice, it shows no line for a server whose entry the same command removed again. One line per server, which names each withheld variable once, in first-seen order. The line names variables, never their values. It follows the missing-variable notice. Severity: `warning`. The byte form is locked by `test/architecture/mcp-config-notices.test.ts` (NOT `test/architecture/catalog-uat/catalog-contract.test.ts`).

### MCP server tool rules not enforced (ANAME-07)

<!-- catalog-state: mcp-tool-rules-unenforced -->

```text
MCP server tool rules not enforced.

Server "plugin_hello_srv_" from hello in the project-scope mcp-adapter.json declares tool permission rules that pi-mcp-adapter does not enforce: tools[].permission_policy, toolPermissions. Its tools run without these rules.
```

Emitted via `notifyMcpConfigNotices` by every command that stages a plugin's MCP servers: install, update, reinstall and enable, run directly or inside the reconcile, import and marketplace update cascades. It fires when a remote server declares a `tools` element with a `permission_policy` or a non-empty `toolPermissions`. The server is installed and works, but its per-tool restrictions are not enforced, because pi-mcp-adapter does not read these fields, and this extension does not turn them into the adapter's own `excludeTools` and `approveTools`. The written entry carries neither field. A command that removes the server's entry again in the same run shows no line for it. One line per server, which names the fields in the order `tools[].permission_policy`, `toolPermissions`. The line names fields, never tool names or policy values. It follows the credentials-withheld notice. Severity: `warning`. The byte form is locked by `test/architecture/mcp-config-notices.test.ts` (NOT `test/architecture/catalog-uat/catalog-contract.test.ts`).

### MCP server caFile removed (D-PG9-14)

<!-- catalog-state: mcp-ca-file-removed -->

```text
MCP server caFile removed.

Server "plugin_hello_srv_" from hello in the user-scope mcp-adapter.json is not an https server, so its entry no longer holds your caFile: pi-mcp-adapter accepts a caFile only on an https server.
```

<!-- catalog-state: mcp-ca-file-removed-origin-changed -->

```text
MCP server caFile removed.

Server "plugin_hello_srv_" from hello in the user-scope mcp-adapter.json is now an https server, but your caFile was set for another origin or for a server with no url, so its entry no longer holds it: pi-mcp-adapter uses a caFile only for the origin of the server's url. Set it on the entry again if the server at the new origin needs it.
```

<!-- catalog-state: mcp-ca-file-removed-url-unresolved -->

```text
MCP server caFile removed.

Server "plugin_hello_srv_" from hello in the user-scope mcp-adapter.json has a new url, and its old or new url names a variable that is not set or does not read as a url, so the two origins could not be compared and its entry no longer holds your caFile. Set it on the entry again if the server needs it.
```

<!-- catalog-state: mcp-ca-file-removed-entry-removed -->

```text
MCP server caFile removed.

Server "plugin_hello_srv_" from hello in the user-scope mcp-adapter.json was removed, and your caFile on it was not kept with your other fields: a caFile applies only to the url it was set for, and this extension keeps no url for a removed server. Set it on the entry again if the server comes back.
```

Emitted via `notifyMcpConfigNotices` by every command that stages a plugin's MCP servers: install, update, reinstall and enable, run directly or inside the reconcile, import and marketplace update cascades. The entry the stage replaces holds a `caFile` that you wrote, or that an override stub gave it, and the plugin's new entry is a stdio server, a remote server whose url is not `https:`, or an https server whose origin differs from the origin of the entry it replaces. pi-mcp-adapter 7.0.1 refuses to connect an entry whose `caFile` sits beside `command` or a url that is not https, and it uses the bundle only for the entry's origin (its `http-ca.ts`), so the stage leaves `caFile` out of the new entry. The origin is the `URL.origin` of the url as pi-mcp-adapter reads it, with each variable reference replaced from the command's environment, so a default port, userinfo, and the case of the host do not count. When either url names a variable that is not set, or does not parse, the `caFile` stays only while the url text is unchanged. An override stub names no url, so only the transport decides for the caFile of a stub, and a url that names a variable that is not set keeps it: pi-mcp-adapter decides when it connects. The stub stays verbatim in the marker's `keptOverride`, but an uninstall or disable writes the stub back with the entry's `caFile`, so a removed `caFile` does not come back. The kept choices of D-08-02 hold no `caFile`, because they record no url. A url change that keeps the origin keeps the `caFile`. The next stage finds no `caFile` on the entry, so the notice fires once. A command that removes the server's entry again in the same run shows no line for it. One line per server; the line names the adapter key, the plugin, the scope and the file name, never the path of the bundle, and escapes control characters in the names. The line gives only the cause that applies, from the notice's `reason`: `not-https` (the first block) when the new entry is a stdio server, a socket server, or a url that reads as another scheme than `https:`; `origin-changed` (the second) when its https url is at another origin than the entry it replaces, or that entry was a stdio or socket server; `url-unresolved` (the third) when the url changed and the old or the new url names a variable that is not set or does not parse, or when the entry it replaces was a stdio or socket server and the new url names a variable that is not set or does not parse; `entry-removed` (the fourth) when the command removed the server's entry and its `caFile` with it. Uninstall, disable, and marketplace remove emit `entry-removed` for each entry they remove that holds a `caFile` you wrote, and so does a stage for an entry of a server that the plugin no longer declares, because the kept choices of D-08-02 hold no `caFile`. An override stub that the removal writes back with the `caFile` keeps it, so that entry has no line. It follows the notice on tool rules, and the notices on dropped fields, on a taken server name, on the tools that an agent does not get, and on a server that is held back come after it. Severity: `warning`. The byte form is locked by `test/architecture/mcp-config-notices.test.ts` (NOT `test/architecture/catalog-uat/catalog-contract.test.ts`).

### MCP server fields dropped (D-PO5-03)

<!-- catalog-state: mcp-entry-fields-dropped -->

```text
MCP server fields dropped.

Server "plugin_hello_srv_" from hello no longer has an entry in the user-scope mcp-adapter.json, because its command, arguments, or address hold a secret. It runs without an entry, and these fields that you set on the entry do not apply to it: caFile, directTools.
```

This notice goes through `notifyMcpConfigNotices`. It tells that a server of a plugin has no entry in `mcp-adapter.json` any more, and that fields that the user set on that entry do not apply to the server. A server runs without an entry when its `command`, `args`, or `url` names a plugin option that is a secret, because no file holds a secret for it. The notice comes from the command or the load that takes the entry out of the file. That is an update, a reinstall, an enable, or an import when it stages the plugin, `/claude:plugin configure` or `/claude:plugin install --config` when it saves the secret, and a load when the user wrote the secret into the secrets file by hand. The fields are the `caFile` that the user set and the fields of the user's override that never applied to the plugin's entry, such as `directTools`. The other fields of the user, such as `approveTools`, still apply to the server and stay under `_piClaudeMarketplace.serverChoices`. The value `disabled: true` stays in the file as an entry of its own. When that member cannot hold them, because `_piClaudeMarketplace` is not an object, the line names them too. The next command finds no entry, so the notice shows once. One line per server. The line names the adapter key, the plugin, the scope, the file name, and each field, and it escapes control characters in the names. It never shows the value of a field or the secret. The notice follows the `caFile` notice. Severity: `warning`. The byte form is locked by `test/architecture/mcp-config-notices.test.ts` (NOT `test/architecture/catalog-uat/catalog-contract.test.ts`).

### MCP server name taken (D-PO5-03)

<!-- catalog-state: mcp-server-name-taken -->

```text
MCP server name taken.

Server "plugin_hello_srv_" from hello in the project scope was not started, because the user-scope mcp-adapter.json has an entry with this name. Remove the entry, and then run /reload.
```

<!-- catalog-state: mcp-server-name-taken-installation -->

```text
MCP server name taken.

Server "plugin_hello_srv_" from hello in the project scope was not started, because another installed plugin, or hello in the other scope, has a server with this name. Disable or uninstall one of the two, and then run /reload.
```

<!-- catalog-state: mcp-server-name-taken-other -->

```text
MCP server name taken.

Server "plugin_hello_srv_" from hello in the user scope was not started, because pi-mcp-adapter already has a server with this name. Run /reload. If you see this message again, another MCP configuration file or another extension uses the name. Remove or rename the server there.
```

This notice goes through `notifyMcpConfigNotices`. It tells that a server that runs without an entry was not started, because something else has its name. A load sends it at its end, for each server that it could not register in pi-mcp-adapter, also after a second try. No command sends it, and each load sends it again while the name stays taken. The load says nothing in two cases: the user turned the server off with `disabled` in an entry of that name, or the server of the user scope does not run because the same plugin in the project scope replaces it. The notice's `holder` picks the sentence: `user-file` (the first block) and `project-file` for an entry in the `mcp-adapter.json` of that scope, `installation` (the second) for a second plugin of the same name or the same plugin in the other scope, and `other` (the third) when pi-mcp-adapter has the name and does not tell from where. With `project-file`, the line names the project-scope file. The JSON form has a `file` for these two holders only. For `other`, the line names `/reload` first, because pi-mcp-adapter can still hold an entry that this extension removed from the file a moment before, and the reload clears it. One line per server. The line names the adapter key, the plugin, the scope, and at most one file name, and it escapes control characters in the names. It never shows a field of the server or of the entry that has the name. The notice follows the one on dropped fields. Severity: `warning`. The byte form is locked by `test/architecture/mcp-config-notices.test.ts` (NOT `test/architecture/catalog-uat/catalog-contract.test.ts`).

### MCP tools of an agent left out (D-PO5-04)

<!-- catalog-state: mcp-agent-grant-left-out -->

```text
MCP tools of an agent left out.

Agent "demo:runner" from demo in the user scope does not get these tools of the server "plugin_demo_stub_": echo, ping. The command, arguments, or address of the server hold a secret, so the server runs without an entry, and pi-subagents can give an agent only all tools of such a server. To give the agent all of them, name mcp__plugin_demo_stub_ in the tools of a pi-subagents agent override.
```

<!-- catalog-state: mcp-agent-grant-left-out-denied -->

```text
MCP tools of an agent left out.

Agent "demo:runner" from demo in the project scope does not get the server "plugin_demo_stub_", because the agent denies one or more of its tools. The command, arguments, or address of the server hold a secret, so the server runs without an entry, and pi-subagents can give an agent only all tools of such a server. To give the agent all of them, name mcp__plugin_demo_stub_ in the tools of a pi-subagents agent override.
```

<!-- catalog-state: mcp-agent-grant-left-out-no-start -->

```text
MCP tools of an agent left out.

Agent "demo:runner" from demo in the user scope does not get these tools of the server "plugin_demo_stub_": echo. No tool of the agent's list is left, so pi-subagents does not start the agent. The command, arguments, or address of the server hold a secret, so the server runs without an entry, and pi-subagents can give an agent only all tools of such a server. To give the agent all of them, name mcp__plugin_demo_stub_ in the tools of a pi-subagents agent override.
```

This notice goes through `notifyMcpConfigNotices`. It tells that an agent of a plugin does not get tools of a server that runs without an entry. pi-subagents reads the tools of a server from its entry, so without an entry it can give an agent all tools of the server or none, and this extension leaves the server out of the agent's list instead of giving it more than the plugin's author allowed. The first block stands for an agent whose `tools` names single tools of the server, and the notice's `tools` holds their names. The second stands for an agent whose `tools` grants the whole server while the agent denies one or more of its tools, and then the notice's `tools` is empty. When the notice's `starts` is false, the line has one more sentence (the third block), because pi-subagents refuses an agent whose list names no tool that it has. One line per agent and server. The line names the agent, the plugin, the scope, the adapter key, the tools, and the tool name that stands for all tools of the server, and it escapes control characters in the names. It names no file and shows no value. The notice follows the one on a taken server name. Every command that stages the agents of a plugin shows it: `install`, `update`, `reinstall`, and `enable`, run directly or inside `import`, `apply`, `reset`, a marketplace update, or a load with `autoapply`. `configure` and an `install` with `--config` show it too when the saved value takes the entry of a server away, and the agent's file then follows at the next `/reload`. A later save that leaves the agent's list as it is shows nothing more. A load shows the notice at its end when it wrote the shorter list into the agent's file, at the start of the session or after it. That happens after a switch from Pi's built-in MCP to pi-mcp-adapter, and after a change by hand that takes the entry of a server away. It names only the grants that the file did not leave out before and that no save named, so the next load shows nothing. When a save could not write down that it named a grant, because another Pi process or command held the lock of the scope, the next load names the grant a second time. `info` repeats the sentence for as long as the agent's file holds the shorter list (see [info](#claudeplugin-info-pluginmarketplace)). Severity: `warning`. The byte form is locked by `test/architecture/mcp-config-notices.test.ts` (NOT `test/architecture/catalog-uat/catalog-contract.test.ts`).

### Agent not updated (D-PO5-04)

<!-- catalog-state: mcp-agent-not-updated -->

```text
Agent not updated.

Agent "demo:runner" from demo in the user scope was not brought up to date, because another Pi process or command was changing the same scope. Until then, pi-subagents can refuse to start it, or it can use an earlier option value. Run /reload.
```

This notice goes through `notifyMcpConfigNotices`. It tells that the generated file of an agent should change and could not, because another process or command held the lock of the scope. The file can still name an MCP server by an entry that is gone, or by the name that the other MCP implementation uses, and it can hold an earlier option value. A load sends the notice at its end, after a first try at the start of the session and three more tries, 100 milliseconds apart, at its end. No command sends it. A load that brings the files up to date does not send it. An agent whose file is right already gets no line, and without pi-subagents no agent gets one, because nothing can start an agent then. When you edited the text of an agent, the agent gets a line only if the tools in its frontmatter must change, and the next load keeps your text. An agent whose frontmatter you edited gets no line, because this extension leaves its file as it is. When the load needed the lock too, its own row with `{lock held}` comes first. One line per agent. The line names the agent, the plugin, and the scope, and it escapes control characters in the names. It names no file and shows no value. The notice follows the one on MCP tools that an agent does not get. Severity: `warning`. The byte form is locked by `test/architecture/mcp-config-notices.test.ts` (NOT `test/architecture/catalog-uat/catalog-contract.test.ts`).

### MCP server left out (D-PG10-21, D-PG10-11)

<!-- catalog-state: mcp-option-blocked-unreadable -->

```text
MCP server left out.

Server "srv" from hello is held back in the project-scope mcp-adapter.json, because the saved option values in claude-plugins.json cannot be read: token, mode. Correct the user's claude-plugins.json, and then run /reload.
```

<!-- catalog-state: mcp-option-blocked-refused -->

```text
MCP server left out.

Server "srv" from hello is held back in the user-scope mcp-adapter.json, because the saved values of these plugin options cannot be used: count. Run /claude:plugin configure hello@mp KEY=VALUE to save a new value, and then run /reload.
```

<!-- catalog-state: mcp-option-blocked-too-long -->

```text
MCP server left out.

Server "srv" from hello is held back in the user-scope mcp-adapter.json, because the values of these plugin options are too long for an environment variable (over 128 KB): note. Run /claude:plugin configure hello@mp KEY=VALUE to save a new value, and then run /reload.
```

<!-- catalog-state: mcp-option-blocked -->

```text
MCP server left out.

Server "srv" from hello is held back in the project-scope mcp-adapter.json, because it names plugin options that have no value: token. Run /claude:plugin configure hello@mp KEY=VALUE to save a new value, and then run /reload.
```

<!-- catalog-state: mcp-option-blocked-undeclared -->

```text
MCP server left out.

Server "srv" from hello is held back in the user-scope mcp-adapter.json, because it names plugin options that have no value: region. /claude:plugin configure cannot save region, because the plugin does not declare it. You can write or correct the value by hand in the entry of hello@mp in "pluginConfigs" in the user's claude-plugins.json, and then run /reload.
```

<!-- catalog-state: mcp-option-blocked-undeclared-saved -->

```text
MCP server left out.

Server "srv" from hello is held back in the user-scope mcp-adapter.json, because the values of these plugin options are too long for an environment variable (over 128 KB): region. /claude:plugin configure cannot save region, because the plugin does not declare it. Change or remove the value by hand in the entry of hello@mp in "pluginConfigs" in the user's claude-plugins.json, and then run /reload.
```

<!-- catalog-state: mcp-option-blocked-home-path -->

```text
MCP server left out.

Server "srv" from hello is held back in the user-scope mcp-adapter.json, because plugin options at the start of its command or arguments hold a home path: tool. Run /claude:plugin configure hello@mp KEY=VALUE to save a new value, and then run /reload.
```

<!-- catalog-state: mcp-option-blocked-unreadable-secrets -->

```text
MCP server left out.

Server "srv" from hello is held back in the user-scope mcp-adapter.json, because the saved option values in claude-plugins.secrets.json cannot be read: token. Correct the user's claude-plugins.secrets.json, and then run /reload.
```

Emitted via `notifyMcpConfigNotices` by install, update, reinstall, enable, and import, by the install cascade, and by `configure` for each server of the plugin that is still held back after the save (D-PO1-07), when a plugin server's `command`, an `args` element, an `env` value, its `url`, or a `headers` value names `${user_config.KEY}` for an option that has no value that the server can use. Following Claude Code 2.1.323, an option has no value for these fields when it has `required: true`, no default, and no saved value, or when the manifest does not declare the key and the user saved no value for it. An option that is not required and has no default is the empty string, so it holds nothing back. A plugin that declares no `userConfig` keeps the reference as written, and its server is written as usual. Claude Code does not load the one server whose option has no value, and loads the plugin's other servers. The stage holds such a server back instead: it writes and records it like the plugin's other servers, but its entry has `"disabled": true`, and the entry's marker has the member `withheld`, so pi-mcp-adapter does not start it (D-PO1-05). After the option gets a usable value, `/reload` takes both away, and the server runs without a reinstall. `configure` does the same as soon as it saved the value. An option that is a secret holds a server back like any other option: when it is required and has no value, when its value cannot be read, or when its value does not fit. A server with a saved secret in its `command`, `args`, or `url` runs without an entry in `mcp-adapter.json`. When `configure` finds that such a server waits for an option and the file has no entry for it, the line names the scope and no file, as in `is held back in the user scope` (D-PO5-03). After a hand edit of the saved values, the reload does it before pi-mcp-adapter reads the file, for the user scope and for a trusted project (D-PO1-06). A second `/reload` is needed only when that early step left the file to the load: when the file holds comments, whose removal needs a notice, or when another Pi process held the scope's lock. An entry that you disabled yourself stays as it is and keeps no `withheld`. The plugin stays installed and enabled. The notice of a stage names the file under both MCP implementations, because the stage writes `mcp-adapter.json` under both. The line names the server by its declared name, not by the key of its entry. It also names the plugin, the scope, the file name when the file has the entry, and each option key once, in first-seen field order, never a value, and escapes control characters in the names. The line gives only the first cause that applies, from the notice's `reason`. `unreadable` applies when one of the user's two files with saved option values cannot be read, such as a `pluginConfigs` member that is not an object. For `claude-plugins.json` (`mcp-option-blocked-unreadable`), it also applies to an option that has a default, because nobody knows whether you saved another value. For `claude-plugins.secrets.json` (`mcp-option-blocked-unreadable-secrets`), it applies to an option that the plugin declares as sensitive and that has no value in `claude-plugins.json`. The other reasons are: `refused` (`mcp-option-blocked-refused`) for an option whose saved value does not fit its type or its other rules; `too-long` (`mcp-option-blocked-too-long`) for an option whose saved value or default is over 131,072 bytes as an environment variable, after the variable names in it are filled; `unset` (`mcp-option-blocked`) for a required option that has no value, or for a key that the manifest does not declare; and `home-path` (`mcp-option-blocked-home-path`, D-PG10-11) when a stdio server's `command`, or an `args` element, starts with `${user_config.KEY}` for an option whose value is `~`, or starts with `~/` (or `~` and the platform's path separator). pi-mcp-adapter 7.0.1 fills the variables in those fields and then expands a leading `~` to the user's home, and Pi's built-in MCP does the same, while Claude Code 2.1.323 passes the value as written, so the server would run a program that the plugin does not name. The same option later in a field, or in `env`, `url`, or `headers`, holds nothing back. A server with more than one cause gets the line of the first one only, in the order of this list. For `unreadable`, the line names each file that cannot be read and not `/claude:plugin configure`, because `configure` refuses such a file (D-PO1-07). For the other reasons, the line ends with the sentences that the load warning about a saved value uses (`shared/option-remedies.ts`). The `configure` sentence stands only for an option that `configure` can save. When one of the user's two files cannot be read, a sentence before it says to correct that file first (D-PO4-02). For a key that the plugin does not declare, it says that `configure` cannot save it. You can write a value for it in the file by hand (`mcp-option-blocked-undeclared`), or change or remove the one that the file holds (`mcp-option-blocked-undeclared-saved`). When the key has a name that no option can have, such as `a-b`, the file cannot help, and the line says so. The notice's `undeclared` names these keys. A command that removes the server's entry again in the same run shows no line for it. It is the last MCP config notice. Severity: `warning`. The byte form is locked by `test/architecture/mcp-config-notices.test.ts` (NOT `test/architecture/catalog-uat/catalog-contract.test.ts`).

### Background update notice (AUP-03 / D-PL8-10)

<!-- catalog-state: background-update-one -->

```text
Plugin updated: demo · Run /reload to apply
```

<!-- catalog-state: background-update-two -->

```text
Plugins updated: alpha and beta · Run /reload to apply
```

<!-- catalog-state: background-update-many -->

```text
Plugins updated: 3 plugins · Run /reload to apply
```

Emitted once by `notifyBackgroundUpdate` after a background update that moved at least one plugin. A background update runs after the first message of a tui session, once for each extension runtime. The notice names plugins, without their marketplace. A plugin is named once even when it was updated in both scopes or from two marketplaces (D-PL8-21), and names keep the order of the update. The background update changes the project scope only when Pi trusts the project (D-LOC-01). Two names are joined with "and". Three or more names are counted instead. Severity: `info`. The notice always asks for `/reload`, because Claude Code reloads a plugin in the running session only for a plugin source kind this extension does not have (D-PL8-11). A background update that moved nothing, failed, or was skipped prints nothing, and its detail goes to the debug log (`PI_CLAUDE_MARKETPLACE_DEBUG=1`). A json or rpc session never runs the background update, so it never receives its `background-update` entry; the payload kind stays in the schema (D-PL8-20, see [`docs/json-output.md`](json-output.md)). The byte form is locked by `test/architecture/background-update-notice.test.ts`, not by the catalog-uat walk, whose parser skips this section.

### Agent frontmatter not parsed (PG-AGENT-05 / D-PG7-04)

<!-- catalog-state: agent-frontmatter-not-parsed -->

```text
Plugin "demo" [user] installed; 1 declared component has a note.

agent "demo:broken": its source frontmatter could not be parsed (Missing closing "quote at line 3, column 12); the agent is loaded with no frontmatter fields, so its tools, model, and description settings are not applied.
```

Emitted when a plugin agent's frontmatter does not parse as YAML, even after the one-line repair, and when it parses to text or to a list, which holds no keys; that note gives the reason `the frontmatter is not a mapping of keys`. The agent still installs, under its file name, with no frontmatter fields. Every staging verb prints the note: install, update, reinstall, enable, and the apply, import, and marketplace update cascades. It comes from the discovery warnings of the agents bridge (`extensions/pi-claude-marketplace/bridges/agents/discover.ts`) and is shown as a staging diagnostic after the command's own row. The note names the agent as `subagent list` shows it and holds only the first line of the parser's message, so it is one line and holds no path. When the repair changed the block, the message is the one for the repaired block, which names the defect the repair left at its line in the source block. Severity: `warning`. The byte form is locked by `test/bridges/agents/discover.test.ts` and by the scenario "Installing an agent whose frontmatter cannot be parsed reports the agent" in `features/agent/frontmatter.feature`, not by the catalog-uat walk, whose parser skips this section.

### Hook notice (HOOK-05 / D-CF5-14 / D-CF5-24)

<!-- catalog-state: hook-notice -->

```text
UserPromptSubmit says: remember the tests
```

Emitted by `notifyHookNotice` from the hooks bridge (`extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts`), once per notice, in the routing order of the hooks. A hook's `systemMessage` reads `<Event>[:<Tool>] says: <text>`, as in Claude Code; a tool event names the Claude tool, such as `PreToolUse:Bash says: checked`. The bridge composes the text. Hook output can echo data a hook read, so the notice removes terminal escape sequences, turns every other control character except a line break or a tab into a space, and cuts a text longer than 2,000 characters, ending it with `… (+N chars)`. An empty `systemMessage`, or one that holds only escapes, shows nothing. The text never reaches the model. The same kind carries more notices. A hook that fails without blocking shows `<label> hook error: Failed with non-blocking status code: <line>`, with the first line of its stderr. A hook that cannot start shows `<label> hook error: Failed with non-blocking status code: Error occurred while executing hook command: <error>` or `<label> hook error: Failed to run: <error>` (D-PG5-10, D-PG5-11). A missing script on `Stop` or `UserPromptSubmit` shows `<label> hook error: Hook script appears to be missing`, then an em dash, then `"<command>" exited 2 with: <stderr>. Treating as non-blocking. Run /claude:plugin reinstall <plugin>@<marketplace> --scope <scope> --keep-data to reinstall it.` (D-PG5-11). A `continue: false` shows `Operation stopped by hook: <stopReason>` on `UserPromptSubmit`, `PreToolUse:<Tool> hook stopped continuation: <stopReason>` on `PreToolUse`, and `Stop hook stopped continuation: <stopReason>` on `Stop`, once the run stops. When Pi continues the run anyway, for example for another extension, the `Stop` line is not shown (D-PG5-13). A typed command that a `UserPromptExpansion` hook blocks shows `UserPromptExpansion operation blocked by hook:`, then the reason, or `[<command>]: <stderr>` for an exit 2, on the next line. A prompt that a `UserPromptSubmit` hook blocks shows `UserPromptSubmit operation blocked by hook:` in the same way. Both notices then end with a blank line and `Original prompt: <prompt>`: the submitted text on `UserPromptSubmit`, and on `UserPromptExpansion` the typed command, `/<name>` and its arguments (D-PG6-20). The part is left out when the first blocking hook prints JSON with `hookSpecificOutput.suppressOriginalPrompt: true` and a `hookEventName` that names the running event, and when the block comes from `onFailure: "block"`. A typed command that such a hook stops shows the text of a stopped prompt, `Operation stopped by hook: <stopReason>` (D-PG6-20). A subagent in Pi's own process whose plugin hooks could not start shows `Plugin hooks do not run in a subagent: <reason>. No hook checks its tool calls.` once in a load for each reason. The reasons are `it could not read the hooks of <plugin>@<marketplace>`, `the name of its agent cannot be read`, `its launch cannot be read`, and `its hooks did not register` (D-FCH-04, `extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts`, locked by `test/bridges/hooks/child-lane.test.ts` and `features/hook/foreground-children.feature`). When another extension answers or locks the approval request of pi-mcp-adapter for a server without an entry, and a matching `PreToolUse` hook has not run for the call, the notice is `A PreToolUse hook did not run for a call to the MCP server "<server>", because another Pi extension answered or locked the approval request of pi-mcp-adapter. The hook did not stop the call. Remove that extension, or load it after pi-claude-marketplace, then run /reload.`, once in a load for each server. A request of an unknown form shows `pi-mcp-adapter announced an MCP call in a form that pi-claude-marketplace cannot read, so a PreToolUse hook for MCP tools may not have run for it. The call was not stopped. Update pi-claude-marketplace and pi-mcp-adapter, then run /reload.` once in a load, when a hook can be for a tool of a server without an entry (D-PO5-04, `extensions/pi-claude-marketplace/bridges/hooks/unchecked-calls.ts`, locked by `test/bridges/hooks/unchecked-calls.test.ts` and `features/hook/mcp-reached-tools.feature`). The settle module (`extensions/pi-claude-marketplace/bridges/hooks/settle.ts`) shows the `Stop` notices, and the event adapters (`extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts`) show the `UserPromptSubmit`, `UserPromptExpansion`, and `PreToolUse` stop notices. Failures have severity `error`. Blocked prompts, blocked compactions and Stop decisions have severity `warning`. System messages have severity `info`. The JSON strategy appends a `hook-notice` entry whose origin is `hook` (see [`docs/json-output.md`](json-output.md)). The byte form is locked by `test/architecture/hooks-notice-notify.test.ts`, not by the catalog-uat walk, whose parser skips this section.

When the parent observes a completed child, each block produces the warning `SubagentStop:<agent> hook could not block because the subagent had already finished`. The next line shows the reason, or `[<command>]: <stderr>` for an exit 2. The child stays finished.

The tables below give the texts of the hook types that call a URL, a model, an agent or an MCP tool. Their sources are under `extensions/pi-claude-marketplace/`, and `<…>` is a variable part. A text of the first table follows `<label> hook error:` and a space, and the notice cuts it at 200 characters.

| Hook type               | Text                                                                                                                                                                                                                                                        | Source                                        | Test                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------- |
| `http`                  | `HTTP hook request failed`                                                                                                                                                                                                                                  | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `HTTP <status> from <url>`                                                                                                                                                                                                                                  | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `Invalid HTTP hook response`                                                                                                                                                                                                                                | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `Invalid HTTP hook URL`                                                                                                                                                                                                                                     | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `HTTP hook blocked: cannot read <scope> <file>`                                                                                                                                                                                                             | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `Unsupported HTTP hook protocol`                                                                                                                                                                                                                            | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `HTTP hook blocked: port 0 is not a valid destination`                                                                                                                                                                                                      | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `HTTP hook blocked: <url> does not match any pattern in allowedHttpHookUrls`                                                                                                                                                                                | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `Invalid HTTP hook headers or allowedEnvVars`                                                                                                                                                                                                               | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `Invalid HTTP hook proxy configuration`                                                                                                                                                                                                                     | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `HTTP hook proxy tunnel failed`                                                                                                                                                                                                                             | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `HTTP hook response exceeded the text limit`                                                                                                                                                                                                                | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `socket hang up`                                                                                                                                                                                                                                            | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `Hook cancelled`, after the time limit of the hook                                                                                                                                                                                                          | `bridges/hooks/http-exec.ts`                  | `test/bridges/hooks/http-exec.test.ts`                               |
| `http`                  | `HTTP hook blocked: <address> is a link-local, cloud metadata or reserved address. Use 127.0.0.1 or ::1 for a local server.`                                                                                                                                | `domain/components/hooks/http-address.ts`     | `test/domain/components/hooks/http-address.test.ts`                  |
| `http`                  | `HTTP hook blocked: <host> resolves to <address> (private/link-local address). Loopback (127.0.0.1, ::1) is allowed for local dev.`, or `, which HTTP hooks may not reach` in place of the part in parentheses                                              | `domain/components/hooks/http-address.ts`     | `test/domain/components/hooks/http-address.test.ts`                  |
| `prompt`                | `<plugin>@<marketplace> prompt hook: <cause>. The hook did not check this action.`                                                                                                                                                                          | `bridges/hooks/hook-labels.ts`                | `test/bridges/hooks/hook-labels.test.ts`                             |
| `agent`                 | `<plugin>@<marketplace> agent hook: <cause>. The hook did not check this action.`                                                                                                                                                                           | `bridges/hooks/hook-labels.ts`                | `test/bridges/hooks/hook-labels.test.ts`                             |
| `mcp_tool`              | `The MCP tool returned an error.`                                                                                                                                                                                                                           | `domain/components/hooks/mcp-tool-failure.ts` | `test/domain/components/hooks/mcp-tool-failure.test.ts`              |
| `mcp_tool`              | `MCP server '<server>' not connected`                                                                                                                                                                                                                       | `domain/components/hooks/mcp-tool-failure.ts` | `test/domain/components/hooks/mcp-tool-failure.test.ts`              |
| `mcp_tool`              | `The call to the MCP server failed.`                                                                                                                                                                                                                        | `domain/components/hooks/mcp-tool-failure.ts` | `test/domain/components/hooks/mcp-tool-failure.test.ts`              |
| `mcp_tool`              | `The MCP tool's answer looks like JSON, but is not a valid hook output.`                                                                                                                                                                                    | `domain/components/hooks/mcp-tool-failure.ts` | `test/domain/components/hooks/mcp-tool-failure.test.ts`              |
| `mcp_tool`              | `MCP tool "<tool>" on server "<server>" answered without its text, which happens when a result is too large, so this hook gave no verdict. If this keeps happening, the tool must send a smaller answer.` On `PreToolUse` the hook refuses the call instead | `domain/components/hooks/mcp-tool-failure.ts` | `test/domain/components/hooks/mcp-tool-failure.test.ts`              |
| `mcp_tool`              | `Hook cancelled`, after the time limit of the hook                                                                                                                                                                                                          | `domain/components/hooks/mcp-tool-failure.ts` | `test/domain/components/hooks/mcp-tool-failure.test.ts`              |
| command hook of a skill | `Failed to run: Hook command references ${CLAUDE_PLUGIN_DATA} but only ${CLAUDE_PLUGIN_ROOT} is available for skill hooks (${CLAUDE_PLUGIN_DATA} is plugin-only).`                                                                                          | `shared/errors-bridges.ts`                    | `test/shared/errors-bridges.test.ts`, `features/skill/hooks.feature` |

The causes in the `prompt` and `agent` rows are fixed texts:

| Hook type | Causes                                                                                                                                                                                                                                                                                                                                                                                   |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prompt`  | `No model is available`, `The model request failed`, `The model request was canceled`, `The model request timed out`, `Previous model requests are still running`, `The model returned no text`, `The model returned an incomplete answer`, `The answer was not valid JSON`, `The answer had invalid fields`, `The hook input was unavailable`                                           |
| `agent`   | `The hook input was unavailable`, `No model is available`, `The agent could not be registered`, `The agent could not confirm its permissions`, `The agent request failed`, `The agent check timed out`, `Previous checks are still running`, `The agent reached its tool limit`, `The agent did not report valid usage`, `The answer had invalid fields`, `The agent returned no result` |

After the first failure of an `mcp_tool` hook on `PreToolUse`, the notice has a second line: `A hook of the "<plugin>" plugin gave no usable answer, so it didn't check this action.` A skill's hook gets `A hook gave no usable answer, so it didn't check this action.` The line shows once in a load for each plugin and tool (`bridges/hooks/dispatch.ts`, locked by `test/bridges/hooks/dispatch.test.ts`).

The user never sees two texts of an `mcp_tool` hook as a `hook error:` notice, because the hook blocks instead. `The MCP tool's answer is not a hook's JSON output, {} or empty.` stands only in the block of a hook that sets `onFailure`. A hook whose `input` is nested too deep blocks a prompt, or a tool call before it runs, with `Blocked, and retrying will not help. An MCP tool hook can't run because the input in its definition is nested more than 256 levels deep. Fix or remove that hook.`, and for a plugin's hook with a second line, `This hook comes from the <plugin>@<marketplace> plugin.` On the other events, only the line after `/compact` shows that this hook did not run. The sources are `domain/components/hooks/mcp-tool-failure.ts` and `bridges/hooks/mcp-tool-exec.ts`, and `test/bridges/hooks/mcp-tool-exec.test.ts` locks both texts.

A denial of a `prompt` or `agent` hook with no reason reads `The hook gave no reason.` A `prompt` hook that finds its condition impossible ends the turn with `Stop hook stopped continuation: The prompt hook condition is impossible.` (`bridges/hooks/dispatch-prompt.ts` and `bridges/hooks/dispatch-agent.ts`, locked by `test/bridges/hooks/dispatch-prompt.test.ts` and `test/bridges/hooks/dispatch-agent.test.ts`).

The labels `SubagentStart:<agent type>`, `SubagentStop:<agent type>` and `PostModelSwitch:<model name>` name the value that the matcher of the hook reads. When Claude Code has no name for the model, the label is `PostModelSwitch` alone.

### Fork result in print mode (FMRUN-04 / D-RG6-02)

<!-- catalog-state: fork-result -->

```text
Done.
```

Emitted by `notifyForkResult` from `extensions/pi-claude-marketplace/edge/fork-output.ts`, once for each result of a skill or command that the user typed and that ran in a child, and only in print mode (`pi -p`). In print mode a fork always waits for its child. The result goes into the session as the `claude-fork-result` message, which starts no turn. Pi's print mode does not show that message, and it gives an extension no way to print. So the result also goes out on the notify path, as every notice does. Pi's print mode does not show notices either (`ctx.ui.notify` does nothing there), so the user cannot see this notice. This is a limit of Pi. Nothing writes to stdout or stderr (IL-2). The notice shows the result text only. The model wrote that text, so the notice removes terminal escape sequences, turns every other control character except a line break or a tab into a space, and cuts a text longer than 2,000 characters, ending it with `… (+N chars)`. The terminal, RPC, and JSON modes emit no `fork-result` notice. They show the result as the session message. Severity: `info`. The JSON strategy appends a `fork-result` entry whose origin is `command`, with `name` and `text` (see [`docs/json-output.md`](json-output.md)). The byte form is locked by `test/shared/notification-grammar.test.ts` and `test/edge/fork-output.test.ts`, not by the catalog-uat walk, whose parser skips this section.

### Frontmatter notes of a skill or command (D-CF1-05 / D-RG17-02)

<!-- catalog-state: invocation-frontmatter-notes -->

```text
Plugin "demo" [user] installed; 4 declared components have notes.

[greet] dropped fields: paths
[greet] unknown effort value "turbo" -- the session's thinking level applies
[greet] unknown context value "inline" -- the body runs in the main session
[greet] hooks: Notification hooks do not run from a skill
```

Emitted when the frontmatter of a skill or command sets a field that has no effect. `invocationFieldWarnings` in `extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts` builds the lines, in the order of the example. Every staging verb prints them as a staging diagnostic after its own row: install, update, reinstall, enable, and the apply, import, and marketplace update cascades. The header counts lines, so the example with one skill says four. The dropped field is `paths` for a skill, and `hooks` or `paths` for a command. Claude Code ignores these fields there too. A text value stands in quotes, with its hidden characters shown as code points, and is cut after 64 characters. A list or a mapping shows as `a list` or `a mapping`. A skill whose `hooks` value does not parse gets the place and the problem in place of the last line, such as `[greet] hooks.PreToolUse: must be array`, and then none of its hooks run. Severity: `warning`. The lines are locked by `test/domain/invocation-frontmatter.test.ts`, `test/bridges/skills/stage.test.ts` and `test/bridges/commands/stage.test.ts`, not by the catalog-uat walk, whose parser skips this section.

An agent's own note is of another kind. A plain `install` does not print it, but `apply`, `import`, and the marketplace updates do (D-19-01), and their header counts it as a staging warning. An agent whose deny list holds `*` gets `[<agent>] disallowedTools lists *, so the whole list is ignored, as in Claude Code -- no tool is removed` (D-RG17-08). The source is `extensions/pi-claude-marketplace/bridges/agents/convert.ts`, and `test/bridges/agents/convert.test.ts` locks the text.

### A model that cannot run (FMRUN-05 / D-RG7-03)

<!-- catalog-state: run-model-unavailable -->

```text
The skill /skill:demo-review runs on this session's model.

pi has no model named "banana".
```

Emitted by `resolveRunModel` in `extensions/pi-claude-marketplace/edge/run-model.ts`, once for each start of a typed skill or command whose `model` value cannot run. A command reads `The command /demo:deploy runs on this session's model.` When Pi knows the model but no provider with a key offers it, the second line reads `No provider with a key offers the model "<value>".` The skill or command still runs. Severity: `warning`. The byte form is locked by `test/edge/run-model.test.ts`, not by the catalog-uat walk, whose parser skips this section.

### A fork that runs in the session (FMRUN-04 / HTYP-08)

<!-- catalog-state: fork-in-session -->

```text
The skill /skill:demo-fork ran in this session, not in a child.

pi-subagents did not answer.
```

Emitted by `notifyForkInline` in `extensions/pi-claude-marketplace/edge/fork-output.ts` when a typed skill or command has `context: fork` and no child can start. A command reads `The command /demo:deploy ran in this session, not in a child.` In a pi-subagents child, the second line reads `This session is a pi-subagents child, and a child starts no child of its own.` The body runs in the session. Severity: `warning`. The byte form is locked by `test/edge/fork-output.test.ts`, not by the catalog-uat walk, whose parser skips this section.

### Texts that are not notifications

These texts take no notification path. Most of them are the reason of a refused tool call or the text of a tool result, which the model reads and Pi shows in the transcript. The sources are under `extensions/pi-claude-marketplace/`, and `<…>` is a variable part.

| Text                                                                                                                                                                                                                                             | Who reads it                                                 | Source                                        | Test                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `<x> runs in a child. Press Escape to stop it.`                                                                                                                                                                                                  | the user, in the footer                                      | `edge/fork-wait-ui.ts`                        | `test/edge/fork-wait-ui.test.ts`                                                                 |
| `Running in the background as <id>`                                                                                                                                                                                                              | the model as a tool result, or the user under the typed line | `domain/fork-plan.ts`                         | `test/domain/fork-plan.test.ts`                                                                  |
| `Skill "<name>" launched (forked execution, running in the background).`, then the line above                                                                                                                                                    | the model                                                    | `domain/fork-plan.ts`                         | `test/domain/fork-plan.test.ts`                                                                  |
| `Skill "<name>" completed (forked execution).`, then `Result:` and the result of the child                                                                                                                                                       | the model                                                    | `domain/fork-plan.ts`                         | `test/domain/fork-plan.test.ts`                                                                  |
| `Skill <name> is already executing in this forked context`, an em dash, and `you are the subagent running it. Execute the instructions in the skill body directly instead of re-invoking the Skill tool.`                                        | the model                                                    | `domain/fork-plan.ts`                         | `test/domain/fork-plan.test.ts`                                                                  |
| `[Request interrupted by user]`                                                                                                                                                                                                                  | the model as a tool result, or the user under the typed line | `domain/fork-plan.ts`                         | `test/domain/fork-plan.test.ts`                                                                  |
| `Command completed`, for a child whose last reply holds no text                                                                                                                                                                                  | the model as a tool result, or the user under the typed line | `orchestrators/fork/run-fork.ts`              | `test/orchestrators/fork/run-fork.test.ts`                                                       |
| `The tool limits of this fork cannot be passed to its child, so the fork failed.`                                                                                                                                                                | the model as a tool result, or the user under the typed line | `orchestrators/fork/run-fork.ts`              | `test/orchestrators/fork/run-fork.test.ts`                                                       |
| `The file fork-child.ts of this extension is missing, so a fork with tool limits cannot run.`                                                                                                                                                    | the model as a tool result, or the user under the typed line | `orchestrators/fork/run-fork.ts`              | `test/orchestrators/fork/run-fork.test.ts`                                                       |
| `The child of this fork did not load its tool limits, so the fork failed.`                                                                                                                                                                       | the model as a tool result, or the user under the typed line | `orchestrators/fork/run-fork.ts`              | `test/orchestrators/fork/run-fork.test.ts`                                                       |
| `The tool limits of this fork take <n> bytes, more than the 16384 that pi-subagents passes to a child.`                                                                                                                                          | the model as a tool result, or the user under the typed line | `orchestrators/fork/run-fork.ts`              | `test/orchestrators/fork/run-fork.test.ts`                                                       |
| `The tool limits of this fork cannot be read, so every tool call is refused.`                                                                                                                                                                    | the model of the child                                       | `fork-child.ts`                               | `test/fork-child.test.ts`                                                                        |
| `This extension did not load in the child of this fork, so every tool call is refused.`                                                                                                                                                          | the model of the child                                       | `fork-child.ts`                               | `test/fork-child.test.ts`                                                                        |
| `This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "<name>" skill for you.`                                                                                                                                 | the user, under the typed line                               | `domain/user-invocable.ts`                    | `test/domain/user-invocable.test.ts`                                                             |
| `Permission to use <Tool> has been denied.`                                                                                                                                                                                                      | the model                                                    | `orchestrators/run-settings/limit-rules.ts`   | `test/orchestrators/run-settings/limit-rules.test.ts`                                            |
| `Permission to use <Tool> with command <command> has been denied.`                                                                                                                                                                               | the model                                                    | `orchestrators/run-settings/tool-limits.ts`   | `test/orchestrators/run-settings/tool-limits.test.ts`                                            |
| `A permission rule denies a command inside this shell -c script, so Claude Code could not check it for dangerous removals. Approving runs the whole script, including that command.`                                                             | the model                                                    | `orchestrators/run-settings/tool-limits.ts`   | `test/orchestrators/run-settings/tool-limits.test.ts`                                            |
| `File is in a directory that is denied by your permission settings.`                                                                                                                                                                             | the model                                                    | `orchestrators/run-settings/tool-limits.ts`   | `test/orchestrators/run-settings/tool-limits.test.ts`                                            |
| `PreToolUse hook for <Tool> returned updatedInput that the tool refused: File is in a directory that is denied by your permission settings.`, then `The tool input from the model was valid; the hook's rewrite of it was not.` on a second line | the model                                                    | `orchestrators/run-settings/tool-limits.ts`   | `test/orchestrators/run-settings/tool-limits.test.ts`                                            |
| `Error: No such tool available: <name>. <name> is disabled for this session, in subagents as well as here.`                                                                                                                                      | the model of a background child                              | `orchestrators/run-settings/tool-limits.ts`   | `test/orchestrators/run-settings/tool-limits.test.ts`                                            |
| `The inherited tool limits cannot be read, so every tool call is refused.`                                                                                                                                                                       | the model of a background child                              | `orchestrators/run-settings/tool-limits.ts`   | `test/orchestrators/run-settings/tool-limits.test.ts`                                            |
| `Error: No such tool available: <name>`                                                                                                                                                                                                          | the model                                                    | `orchestrators/run-settings/mcp-limits.ts`    | `test/orchestrators/run-settings/mcp-limits.test.ts`                                             |
| `Agent type '<type>' has been denied by permission rule '<rule>' from command.`                                                                                                                                                                  | the model                                                    | `orchestrators/run-settings/start-limits.ts`  | `test/orchestrators/run-settings/start-limits.test.ts`                                           |
| `Skill execution blocked by permission rules`                                                                                                                                                                                                    | the model                                                    | `orchestrators/run-settings/start-limits.ts`  | `test/orchestrators/run-settings/start-limits.test.ts`, `features/skill/run-tool-limits.feature` |
| `PreToolUse:Edit hook error: conflicting edit targets`                                                                                                                                                                                           | the model                                                    | `bridges/hooks/dispatch.ts`                   | `test/bridges/hooks/dispatch.test.ts`                                                            |
| `[<hook>]: failed; blocking because onFailure is "block"`                                                                                                                                                                                        | the model on a tool event, the user on a prompt event        | `bridges/hooks/on-failure.ts`                 | `test/bridges/hooks/on-failure.test.ts`                                                          |
| The rest of that block for an `mcp_tool` hook, given below the table                                                                                                                                                                             | the model on a tool event, the user on a prompt event        | `domain/components/hooks/mcp-tool-failure.ts` | `test/domain/components/hooks/mcp-tool-failure.test.ts`                                          |
| `a PreToolUse mcp_tool hook could not run (<cause>); refusing rather than skipping that gate`                                                                                                                                                    | the model                                                    | `domain/components/hooks/mcp-tool-failure.ts` | `test/domain/components/hooks/mcp-tool-failure.test.ts`                                          |

A hook with `onFailure: "block"` that fails gives the block `[<hook>]: failed; blocking because onFailure is "block"`, or `timed out` in place of `failed`. An `mcp_tool` hook gives a longer first line: `[<server>/<tool>]: failed; blocking because onFailure is "block" and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.` The cause stands on the next line, except after a timeout. After each cause but a missing connection comes `Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again.` These longer texts stand only in the block of an `mcp_tool` hook that sets `onFailure`.

______________________________________________________________________

## Cross-references

- [`docs/messaging-style-guide.md`](messaging-style-guide.md) -- thin-pointer style guide; binding closed-set authority via the literal unions in `shared/notification-types.ts`.
- [`docs/adr/v2-001-structured-notify.md`](adr/v2-001-structured-notify.md) -- design rationale for the structured `NotificationMessage` model.
- [`extensions/pi-claude-marketplace/shared/notification-types.ts`](../extensions/pi-claude-marketplace/shared/notification-types.ts) -- closed notification unions.
- [`extensions/pi-claude-marketplace/shared/notification-grammar.ts`](../extensions/pi-claude-marketplace/shared/notification-grammar.ts) -- icon, row, header, trailer, and information-body rendering.
- [`extensions/pi-claude-marketplace/shared/notification-summary.ts`](../extensions/pi-claude-marketplace/shared/notification-summary.ts) -- severity, tally, reload, and cascade-summary folding.
- [`extensions/pi-claude-marketplace/shared/notification-dispatch.ts`](../extensions/pi-claude-marketplace/shared/notification-dispatch.ts) -- `notify(ctx, run, message)`, `notifyUsageError(ctx, run, message)`, diagnostic, hook, and raw entrypoints; SOLE direct Pi output owner.
- [`extensions/pi-claude-marketplace/shared/redact-absolute-paths.ts`](../extensions/pi-claude-marketplace/shared/redact-absolute-paths.ts) -- notification diagnostic path redaction.
- [`extensions/pi-claude-marketplace/shared/compare-name-scope.ts`](../extensions/pi-claude-marketplace/shared/compare-name-scope.ts) -- stable name-first, project-before-user ordering.
- [`extensions/pi-claude-marketplace/shared/notify-reasons.ts`](../extensions/pi-claude-marketplace/shared/notify-reasons.ts) -- compile-time closed-set membership proof: the `UncoveredReason` / `ExtraReason` reason-coverage check, plus the per-command `satisfies CommandContext` checks in the `*.messaging.ts` modules.
- [`test/architecture/catalog-uat/catalog-contract.test.ts`](../test/architecture/catalog-uat/catalog-contract.test.ts) -- user-contract gate; drives this catalog's `<!-- catalog-state: STATE -->` annotated fixtures through `notify()` via mock `ctx` and asserts byte-equality. It drives the two state-generation sections through their raw dispatch helpers, `notifyStateGenerationSkipped` and `notifyStateGenerationRefused`. It drives the two scope-roots sections through `notifyScopeRootsShared` and `notifyScopeRootsRefused`, and the workflow-folder-shared section through `notifyWorkflowFolderShared`.
- [`docs/prd/pi-claude-marketplace-prd.md`](prd/pi-claude-marketplace-prd.md) §6.12 ES-5 -- the origin of the stable user-contract strings. No renderer arm emits an ES-5 marker, and no test bans the marker strings. A reintroduction is caught only where `test/architecture/catalog-uat/catalog-contract.test.ts` records the row byte-for-byte.
