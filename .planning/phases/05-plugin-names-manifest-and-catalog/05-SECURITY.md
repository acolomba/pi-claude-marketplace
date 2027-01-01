---
phase: "5"
slug: "plugin-names-manifest-and-catalog"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-29"
---

# Phase 5 security

## Changes after the original audit

The review on 2026-12-29 retired the engine gates and fallback searches in Plans 18–21 (D-CPL5-06). The original register below documents the audited revision. The runtime no longer parses an engine range, renders a refusal or downloads tags or releases in response to that field. Explicit dependency version constraints retain their existing checks.

- A scope stores declined optional keys separately from the user's config. The state reader and reset reader validate the list. Reset keeps the choices when it clears installation records. A decline cannot authorize an install or bypass a required dependency check.
- A hook conflict cache holds hashes of the competing keys, scopes and prefix. The reader bounds file size and checks containment. The writer rechecks the cache under the scope lock before an atomic write. Cache contents control notices only. They never choose which hooks run. The tests in `test/orchestrators/reconcile/hook-conflicts.test.ts` cover malformed data, a symlink, concurrent starts and changes of holder. A missing cache can cause a repeat warning and a busy lock can defer it.
- The component rename warning adds fixed text. Existing display and JSON handling still redact the two prefix values.

## Trust Boundaries

| Boundary | Description | Data Crossing |
| --- | --- | --- |
| Marketplace to resolver | Parse catalog and manifest fields inside the source boundary | Names, paths, versions, dependencies, renames and metadata |
| Resolver to Pi | Keep the catalog key separate from component identity | User-visible strings, skill names, agent names, hooks and MCP registrations |
| Git to local store | Select and retain compatible plugin copies | Refs, tags, commits and cached files |
| Config to installed state | Check replacements and preserve scope ownership during recovery | Base and local keys, installation records and plugin data |

## Threat Register

The auditor checked the 27 plan registers at `1639500be`. Paths to extension code start under `extensions/pi-claude-marketplace/`. Each plan has its own supply chain entry. The dependency files did not change. For plan 26 the package test used the loopback registry in `features/lib/npm-registry.ts` and checked one failed request in `features/plugin/rename-preflight.feature`.

| Plan | Threat ID | Category | Component | Severity | Disposition | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [01](05-01-PLAN.md) | T-05-0101 | Tampering | `add-owner.mjs` changes a file outside the tests | medium | mitigate | `05-01-PLAN.md:232-234,354-359` | closed |
| [01](05-01-PLAN.md) | T-05-0102 | Repudiation | An edit weakens a test without a word | medium | mitigate | `d415e61` | closed |
| [01](05-01-PLAN.md) | T-05-SC | Tampering | npm/pip/cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [02](05-02-PLAN.md) | T-05-0201 | Denial of service | one bad entry makes a whole catalog unusable | medium | mitigate | `domain/manifest.ts:145-168` | closed |
| [02](05-02-PLAN.md) | T-05-0202 | Tampering | a refused entry reads as one that needs nothing, and `prune` removes a dependency in use | high | mitigate | `orchestrators/plugin/dependency-index.ts:327-357` | closed |
| [02](05-02-PLAN.md) | T-05-0203 | Spoofing | a value with a line break or an escape sequence in a fault forges a line of the output | medium | mitigate | `domain/components/plugin.ts:272-322` | closed |
| [02](05-02-PLAN.md) | T-05-0204 | Tampering | an author writes a stub of his own to skip a check | medium | mitigate | `domain/manifest.ts:67-71,166` | closed |
| [02](05-02-PLAN.md) | T-05-0205 | Information disclosure | the new cause of a refused `hooks` source quotes the first characters of a file that `hooks/hooks.json` links to | low | accept | Risk R-02-0205 | closed |
| [02](05-02-PLAN.md) | T-05-SC | Tampering | npm/pip/cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [03](05-03-PLAN.md) | T-05-0301 | Spoofing | a name with direction or control characters makes a line read as another one | medium | mitigate | `domain/name.ts:83-88,116-119` | closed |
| [03](05-03-PLAN.md) | T-05-0302 | Tampering | a name with `/`, `\`, `.`, or `..` leaves the folder of the scope | high | mitigate | `domain/plugin-resolver.ts:344,467` | closed |
| [03](05-03-PLAN.md) | T-05-0303 | Information disclosure | the message of the JSON parser or the detail of an option quotes the file | low | mitigate | `shared/probe-classifiers.ts:165` | closed |
| [03](05-03-PLAN.md) | T-05-0304 | Denial of service | an installed plugin stops because its author's new `plugin.json` is refused | medium | mitigate | `orchestrators/plugin/update-preflight.ts:687` | closed |
| [03](05-03-PLAN.md) | T-05-0305 | Denial of service | the status cache throws away each read of a marketplace with such a plugin | low | mitigate | `shared/completion-cache.ts:54-85` | closed |
| [03](05-03-PLAN.md) | T-05-SC | Tampering | npm/pip/cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [04](05-04-PLAN.md) | T-05-0401 | Information disclosure | a path such as `./../../secret` that passes the new check | high | mitigate | `domain/component-paths.ts:16,167` | closed |
| [04](05-04-PLAN.md) | T-05-0402 | Spoofing | a path or an event name with a line break or an escape sequence in a fault | medium | mitigate | `domain/components/plugin.ts:247-257,302-322` | closed |
| [04](05-04-PLAN.md) | T-05-0403 | Tampering | removing the arms for absolute paths in `info.ts` opens a read outside the plugin | medium | mitigate | `orchestrators/plugin/info.ts:501,1241` | closed |
| [04](05-04-PLAN.md) | T-05-0404 | Denial of service | a list of many thousand paths or events | low | accept | Risk R-04-0404 | closed |
| [04](05-04-PLAN.md) | T-05-0405 | Denial of service | an installed plugin stops because its author's path is now refused | medium | mitigate | `orchestrators/plugin/update-preflight.ts:687` | closed |
| [04](05-04-PLAN.md) | T-05-SC | Tampering | npm/pip/cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [05](05-05-PLAN.md) | T-05-0501 | Elevation of privilege | a `pluginRoot` such as `./../..` or `/etc` that places a plugin outside its marketplace | high | mitigate | `domain/manifest.ts:90-115` | closed |
| [05](05-05-PLAN.md) | T-05-0502 | Spoofing | a bare word that is read as a GitHub repository | high | mitigate | `domain/source.ts:616-624` | closed |
| [05](05-05-PLAN.md) | T-05-0503 | Tampering | names such as `__proto__`, `..`, or `a/b` | medium | mitigate | `domain/manifest.ts:190-201` | closed |
| [05](05-05-PLAN.md) | T-05-0504 | Repudiation | an entry disappears without a word | medium | mitigate | `domain/manifest.ts:170-182` | closed |
| [05](05-05-PLAN.md) | T-05-0505 | Denial of service | an author drops `owner`, and every user's plugins of this catalog get no updates | medium | accept | Risk R-05-0505 | closed |
| [05](05-05-PLAN.md) | T-05-0506 | Denial of service | ten thousand items with no name, or a root of many slashes | low | mitigate | `domain/manifest.ts:81-99,145-182` | closed |
| [05](05-05-PLAN.md) | T-05-SC | Tampering | npm/pip/cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [06](05-06-PLAN.md) | T-05-0601 | Spoofing | a line break in a description fakes a row such as `● x v1.0.0 (installed)` | high | mitigate | `shared/notification-present.ts:212-217,282-305` | closed |
| [06](05-06-PLAN.md) | T-05-0602 | Tampering | escape sequences color or clear the screen, set links, or write to the clipboard (OSC 8, OSC 52) | high | mitigate | `shared/display-text.ts:7-25` | closed |
| [06](05-06-PLAN.md) | T-05-0603 | Spoofing | direction characters let a text read as another one | medium | mitigate | `shared/display-text.ts:17-23` | closed |
| [06](05-06-PLAN.md) | T-05-0604 | Information disclosure | an escape sequence inside a token hides it from the redaction | medium | mitigate | `shared/notification-present.ts:285,325-331` | closed |
| [06](05-06-PLAN.md) | T-05-0605 | Denial of service | many open sequences or blanks, or a text of many megabytes | medium | mitigate | `shared/display-text.ts:7-28` | closed |
| [06](05-06-PLAN.md) | T-05-0606 | Spoofing | an owner's link with `javascript:`, a password, or look-alike letters | medium | mitigate | `shared/display-text.ts:32-39` | closed |
| [06](05-06-PLAN.md) | T-05-0607 | Spoofing | a path or a key of the author inside a cause sets a line of its own | medium | mitigate | `shared/errors.ts:206-217,1249-1252` | closed |
| [06](05-06-PLAN.md) | T-05-0608 | Tampering | the skill description and the argument hint in Pi's `/` menu | low | mitigate | `orchestrators/skill-alias-state.ts:226-254` | closed |
| [06](05-06-PLAN.md) | T-05-SC | Tampering | npm/pip/cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [07](05-07-PLAN.md) | T-05-0701 | Tampering | A name in `plugin.json` that leaves the target folder | high | mitigate | `domain/name.ts:108-116,512,591,647,842,973` | closed |
| [07](05-07-PLAN.md) | T-05-0702 | Elevation of Privilege | A `Skill(<name>)` limit misses a plugin whose name has a colon | high | mitigate | `orchestrators/run-settings/limit-rules.ts:197-211` | closed |
| [07](05-07-PLAN.md) | T-05-0703 | Elevation of Privilege | A limit passes a skill of a plugin whose update stopped halfway | medium | mitigate | `orchestrators/run-settings/start-limits.ts:384,410` | closed |
| [07](05-07-PLAN.md) | T-05-0704 | Spoofing | A plugin takes the name of another plugin in its `plugin.json` and replaces its command | medium | mitigate | `orchestrators/plugin/install-outcome.ts:1149,1462` | closed |
| [07](05-07-PLAN.md) | T-05-0705 | Denial of Service | A record with a broken `manifestName` stops a load | low | mitigate | `persistence/state-io.ts:121` | closed |
| [07](05-07-PLAN.md) | T-05-0706 | Denial of Service | A name that is too long leaves half a plugin | medium | mitigate | `orchestrators/plugin/install-outcome.ts:1599,1650,2081-2088` | closed |
| [07](05-07-PLAN.md) | T-05-0707 | Tampering | A format character in the name forges a line of the terminal | low | mitigate | `domain/name.ts:87-88,95-119` | closed |
| [07](05-07-PLAN.md) | T-05-SC | Tampering | npm/pip/cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [08](05-08-PLAN.md) | T-05-0801 | Elevation of Privilege | `Agent(<type>)` misses an agent whose plugin has a colon in its name, when the call uses the name of its file | high | mitigate | `orchestrators/run-settings/limit-rules.ts:175-192` | closed |
| [08](05-08-PLAN.md) | T-05-0802 | Elevation of Privilege | A name with a comma gives two aliases, and one of them passes the limit | medium | mitigate | `bridges/agents/convert.ts:975-978` | closed |
| [08](05-08-PLAN.md) | T-05-0803 | Denial of Service | A long type with many colons makes a limit slow | low | mitigate | `orchestrators/run-settings/limit-rules.ts:180-181` | closed |
| [08](05-08-PLAN.md) | T-05-0804 | Tampering | A name in `plugin.json` changes other lines of the agent file | medium | mitigate | `bridges/agents/frontmatter.ts:130` | closed |
| [08](05-08-PLAN.md) | T-05-0805 | Spoofing | A plugin takes the name of another plugin and replaces its agent | medium | mitigate | `bridges/agents/index-mutation.ts:84` | closed |
| [08](05-08-PLAN.md) | T-05-0806 | Information Disclosure | An agent reads the notes of another plugin with the same name | low | accept | Risk R-08-0806 | closed |
| [08](05-08-PLAN.md) | T-05-0807 | Denial of Service | An index of an earlier release has no declared names | low | mitigate | `orchestrators/agent-models/installed-agent.ts:63-72` | closed |
| [08](05-08-PLAN.md) | T-05-SC | Tampering | npm/pip/cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [09](05-09-PLAN.md) | T-05-0901 | Elevation of Privilege | A server that the user disabled, or a tool that waits for an approval, runs because its key changed | high | mitigate | `bridges/mcp/stage.ts:576-586,707,763` | closed |
| [09](05-09-PLAN.md) | T-05-0902 | Elevation of Privilege | `/mcp-adapter disable` wrote the choice for a user-scope plugin into a project file, and the server starts there under its new name | medium | accept | Risk R-09-0902 | closed |
| [09](05-09-PLAN.md) | T-05-0903 | Tampering | A choice reaches the server of another plugin, or another plugin loses the stub that turns its server off | medium | mitigate | `bridges/mcp/adapter-doc.ts:736-753,781` | closed |
| [09](05-09-PLAN.md) | T-05-0904 | Spoofing | A plugin takes the name of another one in its `plugin.json`, and a limit, a hook, a sign-in, or an approval for the other one fits it | medium | accept | Risk R-09-0904 | closed |
| [09](05-09-PLAN.md) | T-05-0905 | Tampering | Two plugins with one name write one key, and one server replaces the other | medium | mitigate | `bridges/mcp/stage.ts:181,563-577` | closed |
| [09](05-09-PLAN.md) | T-05-0906 | Denial of Service | A key that is taken, or a chain of keys, loses a value of the user | low | mitigate | `bridges/mcp/adapter-doc.ts:732-764,778-796` | closed |
| [09](05-09-PLAN.md) | T-05-0907 | Elevation of Privilege | The server runs in Pi's built-in MCP under both names after an update | low | mitigate | `orchestrators/mcp/builtin-registration-step.ts:415-430` | closed |
| [09](05-09-PLAN.md) | T-05-SC | Tampering | npm/pip/cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [10](05-10-PLAN.md) | T-05-1001 | Spoofing | `swapPluginUpdate`, `assertNamesFree` | high | mitigate | `orchestrators/plugin/update-swap.ts:1699,1773-1778,1806-1808` | closed |
| [10](05-10-PLAN.md) | T-05-1002 | Elevation of privilege | tool limits and hook matchers that name an old name | medium | mitigate | `shared/notification-grammar.ts:1315` | closed |
| [10](05-10-PLAN.md) | T-05-1003 | Tampering | `composeRowTailLines` | medium | mitigate | `domain/name.ts:83-88,116` | closed |
| [10](05-10-PLAN.md) | T-05-1004 | Information disclosure | `readInstalledCopyName` | medium | mitigate | `orchestrators/plugin/own-manifest-read.ts:206-220` | closed |
| [10](05-10-PLAN.md) | T-05-1005 | Information disclosure | `resolveRows` | low | mitigate | `shared/notification-resolve.ts:422-434,478` | closed |
| [10](05-10-PLAN.md) | T-05-1006 | Denial of service | a move that stops halfway | medium | mitigate | `orchestrators/plugin/update-swap.ts:1052-1055,1214-1216` | closed |
| [10](05-10-PLAN.md) | T-05-SC | Tampering | npm installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [11](05-11-PLAN.md) | T-05-1101 | Spoofing | a load that would give a plugin other names without a command | high | mitigate | `orchestrators/reconcile/convergence.ts:547-558` | closed |
| [11](05-11-PLAN.md) | T-05-1102 | Spoofing | `apply` started by `autoapply` or by the background update | medium | mitigate | `orchestrators/plugin/materialize-latest.ts:147,219` | closed |
| [11](05-11-PLAN.md) | T-05-1103 | Information disclosure | `recordMove` | medium | mitigate | `orchestrators/reconcile/convergence.ts:441-451,547-551` | closed |
| [11](05-11-PLAN.md) | T-05-1104 | Repudiation | `runStep`, `grownMoveOutcomes` | low | mitigate | `orchestrators/reconcile/apply.ts:2104-2133` | closed |
| [11](05-11-PLAN.md) | T-05-1105 | Denial of service | a move whose new names belong to another plugin stands in each `pending` | low | accept | Risk R-11-1105 | closed |
| [11](05-11-PLAN.md) | T-05-SC | Tampering | npm installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [12](05-12-PLAN.md) | T-05-1201 | Denial of service | `isSameRevision` | medium | accept | Risk R-12-1201 | closed |
| [12](05-12-PLAN.md) | T-05-1202 | Tampering | `isSameRevision` | low | accept | Risk R-12-1202 | closed |
| [12](05-12-PLAN.md) | T-05-1203 | Tampering | `settleHeldCommit` | medium | mitigate | `orchestrators/plugin/update-preflight.ts:1273-1295` | closed |
| [12](05-12-PLAN.md) | T-05-1204 | Denial of service | the collection after a held commit | medium | mitigate | `orchestrators/plugin/clone-gc.ts:54-59,118,163` | closed |
| [12](05-12-PLAN.md) | T-05-1205 | Spoofing | `heldSha` of a record that somebody wrote by hand | low | accept | Risk R-12-1205 | closed |
| [12](05-12-PLAN.md) | T-05-1206 | Repudiation | a commit that `pending` never lists | medium | mitigate | `orchestrators/plugin/update-preflight.ts:1238-1250,1516-1529` | closed |
| [12](05-12-PLAN.md) | T-05-SC | Tampering | npm installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [13](05-13-PLAN.md) | T-05-1301 | Tampering | a plugin that takes the name of a trusted guard to switch its hooks off | medium | mitigate | `domain/components/hooks/name-holder.ts:11-35` | closed |
| [13](05-13-PLAN.md) | T-05-1302 | Tampering | an update that renames an older plugin onto the name of another one | medium | mitigate | `orchestrators/plugin/hook-names.ts:92-138` | closed |
| [13](05-13-PLAN.md) | T-05-1303 | Spoofing | `installedAt` in a state file that a repository commits | low | accept | Risk R-13-1303 | closed |
| [13](05-13-PLAN.md) | T-05-1304 | Spoofing | a name with control characters in a sentence | medium | mitigate | `orchestrators/plugin/hook-names.ts:80,111` | closed |
| [13](05-13-PLAN.md) | T-05-1305 | Denial of service | a record that is missing or unreadable when the cache is filled or `info` reads the names | low | mitigate | `bridges/hooks/event-router.ts:1232-1242` | closed |
| [13](05-13-PLAN.md) | T-05-1306 | Elevation of privilege | a rebuild that starts the hooks of a waiting plugin when the holder goes | low | accept | Risk R-13-1306 | closed |
| [13](05-13-PLAN.md) | T-05-1307 | Repudiation | the first load of this release, which stops the hooks of a second copy with no row | low | accept | Risk R-13-1307 | closed |
| [13](05-13-PLAN.md) | T-05-SC | Tampering | npm installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [14](05-14-PLAN.md) | T-05-1401 | Spoofing | a display name such as `Official Formatter` on another author's plugin | medium | mitigate | `shared/notification-grammar.ts:1302-1309` | closed |
| [14](05-14-PLAN.md) | T-05-1402 | Spoofing | escape sequences, line breaks, and direction characters in the display name | high | mitigate | `shared/notification-resolve.ts:422,437-446` | closed |
| [14](05-14-PLAN.md) | T-05-1403 | Denial of service | very long texts in the cache file | medium | mitigate | `shared/completion-cache.ts:125-126,294-296` | closed |
| [14](05-14-PLAN.md) | T-05-1404 | Denial of service | the first search reads the files of every plugin of a large catalog | medium | accept | Risk R-14-1404 | closed |
| [14](05-14-PLAN.md) | T-05-1405 | Information disclosure | `plugin.json` as a link to a file outside the plugin | medium | mitigate | `domain/plugin-resolver.ts:422,724` | closed |
| [14](05-14-PLAN.md) | T-05-1406 | Tampering | a search that starts a clone to find a text | medium | mitigate | `orchestrators/plugin/list-candidate-version.ts:75-83` | closed |
| [14](05-14-PLAN.md) | T-05-SC | Tampering | npm/pip/cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [15](05-15-PLAN.md) | T-05-1501 | Information disclosure | `plugin.json` as a link to a file outside the plugin | high | mitigate | `orchestrators/plugin/own-manifest-read.ts:157-181` | closed |
| [15](05-15-PLAN.md) | T-05-1502 | Information disclosure | a record whose folder lies outside its clone root | medium | mitigate | `orchestrators/plugin/own-manifest-read.ts:206-220` | closed |
| [15](05-15-PLAN.md) | T-05-1503 | Spoofing | a line break in a text that fakes a row, a status, or `skills:` | high | mitigate | `shared/notification-present.ts:149-167,282-295,325-331` | closed |
| [15](05-15-PLAN.md) | T-05-1504 | Spoofing | a link such as `javascript:`, one with a password, or one with look-alike letters | medium | mitigate | `shared/display-text.ts:32-39` | closed |
| [15](05-15-PLAN.md) | T-05-1505 | Denial of service | a very long text, thousands of keywords, a device or a pipe | medium | mitigate | `shared/notification-present.ts:212,263-279` | closed |
| [15](05-15-PLAN.md) | T-05-1506 | Tampering | `info` that clones to find a value | medium | mitigate | `orchestrators/plugin/info.ts:1469,2812-2813` | closed |
| [15](05-15-PLAN.md) | T-05-SC | Tampering | npm/pip/cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [16](05-16-PLAN.md) | T-05-1601 | Spoofing | a display name that repeats or imitates the name of another plugin | medium | mitigate | `edge/browser/plugin-browser.ts:468-469,521,545` | closed |
| [16](05-16-PLAN.md) | T-05-1602 | Spoofing | an escape sequence or a line break that fakes a row, an action, or a border | high | mitigate | `edge/browser/plugin-browser.ts:266-268,528-533` | closed |
| [16](05-16-PLAN.md) | T-05-1603 | Spoofing | a link such as `javascript:`, one with a password, or a cut one that leads elsewhere | medium | mitigate | `edge/browser/plugin-browser.ts:539-541` | closed |
| [16](05-16-PLAN.md) | T-05-1604 | Tampering | details of one plugin that arrive on the screen of another | medium | mitigate | `edge/browser/plugin-browser.ts:338,480,499-503` | closed |
| [16](05-16-PLAN.md) | T-05-1605 | Information disclosure | a `plugin.json` that links out of the plugin, or a record that names a foreign folder | high | mitigate | `orchestrators/plugin/plugin-details.ts:50-57` | closed |
| [16](05-16-PLAN.md) | T-05-1606 | Denial of service | a description that fills the screen, or a slow disk | low | mitigate | `edge/browser/plugin-browser.ts:127,252-256,494-495` | closed |
| [16](05-16-PLAN.md) | T-05-SC | Tampering | npm/pip/cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [17](05-17-PLAN.md) | T-05-1701 | Information disclosure | `settings.json` as a link to a file outside the plugin | high | mitigate | `domain/plugin-settings.ts:37-43,51-73,103` | closed |
| [17](05-17-PLAN.md) | T-05-1702 | Denial of service | `settings.json` as a pipe, a device, or a folder | medium | mitigate | `domain/plugin-resolver.ts:798-803` | closed |
| [17](05-17-PLAN.md) | T-05-1703 | Denial of service | a very large `settings.json` | low | accept | Risk R-17-1703 | closed |
| [17](05-17-PLAN.md) | T-05-1704 | Spoofing | a field name with an escape sequence or a line break that fakes a line of `info` | high | mitigate | `domain/manifest-fields.ts:87` | closed |
| [17](05-17-PLAN.md) | T-05-1705 | Denial of service | thousands of fields | low | mitigate | `domain/manifest-fields.ts:92` | closed |
| [17](05-17-PLAN.md) | T-05-1706 | Repudiation | a plugin with an `agent` setting, or with `binaries` in one of Anthropic's marketplaces, that installs with no word about it | medium | mitigate | `domain/unsupported-components.ts:125-134` | closed |
| [17](05-17-PLAN.md) | T-05-SC | Tampering | npm/pip/cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [18](05-18-PLAN.md) | T-05-1801 | Spoofing | a range or a version with escape sequences or line breaks | medium | mitigate | `domain/engine-range.ts:49,59,85-86` | closed |
| [18](05-18-PLAN.md) | T-05-1802 | Denial of service | a range of any length reaches the parser | low | mitigate | `domain/engine-range.ts:11,31-35` | closed |
| [18](05-18-PLAN.md) | T-05-1803 | Elevation of privilege | another command installs what `install` refuses | medium | mitigate | `orchestrators/plugin/install-outcome.ts:977,1009,1118,1143,1437` | closed |
| [18](05-18-PLAN.md) | T-05-1804 | Denial of service | after a downgrade of this extension a working plugin cannot be turned on again | medium | mitigate | `orchestrators/plugin/install-outcome.ts:1023-1035` | closed |
| [18](05-18-PLAN.md) | T-05-1805 | Repudiation | a plugin of a local folder installs although it does not fit | low | mitigate | `orchestrators/plugin/engine-check.ts:48-53` | closed |
| [18](05-18-PLAN.md) | T-05-1806 | Tampering | the followed release is raised in one place only | low | mitigate | `scripts/check-parity-ledger.mjs:411-418` | closed |
| [18](05-18-PLAN.md) | T-05-SC | Tampering | npm, pip, or cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [19](05-19-PLAN.md) | T-05-1901 | Elevation of privilege | a command that goes around the refusal: `reinstall`, `apply`, a dependency move, the background update | medium | mitigate | `orchestrators/plugin/update-preflight.ts:1472,1518,1626` | closed |
| [19](05-19-PLAN.md) | T-05-1902 | Denial of service | an author locks users out of a security fix with a wrong range | low | accept | Risk R-19-1902 | closed |
| [19](05-19-PLAN.md) | T-05-1903 | Denial of service | a plugin cannot be repaired, because its recorded release does not fit any more | medium | mitigate | `orchestrators/plugin/update-preflight.ts:1468-1469` | closed |
| [19](05-19-PLAN.md) | T-05-1904 | Repudiation | `pending` hides a release that the user could take | medium | mitigate | `orchestrators/reconcile/convergence.ts:400-401,441-442,476-480` | closed |
| [19](05-19-PLAN.md) | T-05-1905 | Tampering | `heldSha` and `heldFor` of a record that somebody wrote by hand | low | accept | Risk R-19-1905 | closed |
| [19](05-19-PLAN.md) | T-05-1906 | Tampering | the write of the memory races with another command | medium | mitigate | `orchestrators/plugin/update-preflight.ts:1273-1295,1487-1493` | closed |
| [19](05-19-PLAN.md) | T-05-1907 | Spoofing | a range or a version with escape sequences on a skipped row | medium | mitigate | `domain/engine-range.ts:49,59-70` | closed |
| [19](05-19-PLAN.md) | T-05-SC | Tampering | npm, pip, or cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [20](05-20-PLAN.md) | T-05-2707 | Tampering | A tag redirects the install or bypasses an explicit pin | high | mitigate | `orchestrators/plugin/engine-release-search.ts:46-59` | closed |
| [20](05-20-PLAN.md) | T-05-2708 | Elevation of privilege | A replacement declares a foreign dependency or points its manifest outside the copy | high | mitigate | `orchestrators/plugin/install-cascade.ts:1741-1758,1811-1823` | closed |
| [20](05-20-PLAN.md) | T-05-2709 | Denial of service | A changing graph repeats probes indefinitely | medium | mitigate | `orchestrators/plugin/engine-release-search.ts:26,79-99` | closed |
| [20](05-20-PLAN.md) | T-05-2710 | Information disclosure | A background or read-only command contacts the host, or a listing error reaches output | high | mitigate | `orchestrators/plugin/engine-release-search.ts:21-22,81-83` | closed |
| [20](05-20-PLAN.md) | T-05-2711 | Spoofing | A version hides the release actually installed | medium | mitigate | `orchestrators/plugin/install-outcome.ts:977-980` | closed |
| [20](05-20-PLAN.md) | T-05-2712 | Tampering | An older release includes code the author replaced | medium | mitigate | `orchestrators/plugin/install-cascade.ts:1918,2085-2097` | closed |
| [20](05-20-PLAN.md) | T-05-SC | Tampering | Package installation | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [21](05-21-PLAN.md) | T-05-2713 | Tampering | A misfit induces selection of an older vulnerable release | high | mitigate | `orchestrators/plugin/update-preflight.ts:1433-1451` | closed |
| [21](05-21-PLAN.md) | T-05-2714 | Elevation of privilege | A move swaps code its plan did not approve | high | mitigate | `orchestrators/plugin/update-preflight.ts:1351,1412-1424,1523` | closed |
| [21](05-21-PLAN.md) | T-05-2715 | Information disclosure | An unattended update or catalog move gains network use | high | mitigate | `orchestrators/plugin/update-preflight.ts:228-231,1435-1443` | closed |
| [21](05-21-PLAN.md) | T-05-2716 | Denial of service | A missing path pin loops on the rejected copy | medium | mitigate | `orchestrators/plugin/engine-release-search.ts:79-104` | closed |
| [21](05-21-PLAN.md) | T-05-2717 | Spoofing | A fabricated holder or author text misstates the selected release | medium | mitigate | `orchestrators/plugin/constraint-fold.ts:180-189,319-337` | closed |
| [21](05-21-PLAN.md) | T-05-2718 | Tampering | Preview cleanup destroys a recorded or concurrently replaced copy | high | mitigate | `orchestrators/plugin/clone-gc.ts:118,172-185` | closed |
| [21](05-21-PLAN.md) | T-05-SC | Tampering | Package installation | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [22](05-22-PLAN.md) | T-05-2201 | Elevation of privilege | one command installs more plugins than the user named | high | mitigate | `orchestrators/plugin/dependency-index.ts:479-500` | closed |
| [22](05-22-PLAN.md) | T-05-2202 | Elevation of privilege | a plugin that the user turned off comes back | high | mitigate | `orchestrators/plugin/optional-dependencies.ts:199-205,290-320,338-341` | closed |
| [22](05-22-PLAN.md) | T-05-2203 | Tampering | a failed optional dependency takes its plugin with it | medium | mitigate | `orchestrators/plugin/install-flow-dependency-ledger.ts:344,459-474` | closed |
| [22](05-22-PLAN.md) | T-05-2204 | Tampering | names with control characters, `..`, or `__proto__` in the list | medium | mitigate | `domain/dependencies.ts:206,258-279` | closed |
| [22](05-22-PLAN.md) | T-05-2205 | Denial of service | plugins that list each other, or a long chain | medium | mitigate | `orchestrators/plugin/optional-dependencies.ts:345-351,366-378` | closed |
| [22](05-22-PLAN.md) | T-05-2206 | Information disclosure | the cause of a failed install names a path or a credential | medium | mitigate | `orchestrators/plugin/install.messaging.ts:404-417` | closed |
| [22](05-22-PLAN.md) | T-05-2207 | Tampering | `prune` deletes a plugin and its data although a plugin lists it | medium | mitigate | `orchestrators/plugin/dependency-index.ts:565-576` | closed |
| [22](05-22-PLAN.md) | T-05-2208 | Denial of service | the state or the config changes between the read of the step and its install | low | accept | Risk R-22-2208 | closed |
| [22](05-22-PLAN.md) | T-05-SC | Tampering | npm, pip, or cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [23](05-23-PLAN.md) | T-05-2301 | Elevation of privilege | an update, the background one included, or an enable installs more plugins than the user named, with their hooks | high | mitigate | `orchestrators/plugin/enable-disable.ts:2821-2832,2864` | closed |
| [23](05-23-PLAN.md) | T-05-2302 | Elevation of privilege | a plugin that the user removed comes back with a later command | high | mitigate | `orchestrators/plugin/uninstall.ts:573-579,1733-1737,1827,1867,2002` | closed |
| [23](05-23-PLAN.md) | T-05-2303 | Tampering | text of a plugin author makes `uninstall` write into a file that a project shares | medium | mitigate | `orchestrators/plugin/uninstall.ts:539-579` | closed |
| [23](05-23-PLAN.md) | T-05-2304 | Denial of service | a `false` turns off a plugin that another one needs | medium | mitigate | `orchestrators/plugin/install-flow-results.ts:510-524` | closed |
| [23](05-23-PLAN.md) | T-05-2305 | Tampering | a typed install changes a file of the project against the project's own word | low | mitigate | `orchestrators/plugin/install-flow-results.ts:484-489,519-524` | closed |
| [23](05-23-PLAN.md) | T-05-2306 | Denial of service | a failed optional dependency, or a copy that cannot be read, makes an update, an enable, or an uninstall fail | medium | mitigate | `orchestrators/plugin/optional-dependencies.ts:320-321,374-382` | closed |
| [23](05-23-PLAN.md) | T-05-2307 | Information disclosure | the sentence on a row shows a key with control characters, or a path | low | mitigate | `orchestrators/plugin/uninstall.messaging.ts:164,184` | closed |
| [23](05-23-PLAN.md) | T-05-2308 | Repudiation | two processes change the scope between the read of the step and its install | low | accept | Risk R-23-2308 | closed |
| [23](05-23-PLAN.md) | T-05-SC | Tampering | npm, pip, or cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [24](05-24-PLAN.md) | T-05-2401 | Spoofing | a new name with escape sequences or a forged line in a row | medium | mitigate | `domain/catalog-renames.ts:35-42` | closed |
| [24](05-24-PLAN.md) | T-05-2402 | Tampering | `__proto__`, `constructor`, or `toString` as a plugin name or as a key of `renames` | medium | mitigate | `domain/catalog-renames.ts:26,63` | closed |
| [24](05-24-PLAN.md) | T-05-2403 | Denial of service | a circle, or a chain of many thousand names | low | mitigate | `domain/catalog-renames.ts:22-26,35,69` | closed |
| [24](05-24-PLAN.md) | T-05-2404 | Denial of service | a wrong `renames` takes away the whole catalog | medium | mitigate | `domain/catalog-renames.ts:31-33,58-69` | closed |
| [24](05-24-PLAN.md) | T-05-2405 | Spoofing | the sentence sends a user to another plugin | low | accept | Risk R-24-2405 | closed |
| [24](05-24-PLAN.md) | T-05-SC | Tampering | npm, pip, or cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [25](05-25-PLAN.md) | T-05-2501 | Denial of service | an emptied or stolen catalog with the flag uninstalls every plugin of that marketplace | medium | accept | Risk R-25-2501 | closed |
| [25](05-25-PLAN.md) | T-05-2502 | Denial of service | a slip in the catalog counts as a removal | medium | mitigate | `orchestrators/reconcile/catalog-changes.ts:77-91` | closed |
| [25](05-25-PLAN.md) | T-05-2503 | Tampering | the write reaches a file outside the scope (NFR-10) | medium | mitigate | `persistence/config-write-back.ts:279-283` | closed |
| [25](05-25-PLAN.md) | T-05-2504 | Tampering | another Pi process edits the config between the read and the write | medium | mitigate | `orchestrators/reconcile/catalog-changes.ts:281-301` | closed |
| [25](05-25-PLAN.md) | T-05-2505 | Tampering | the catalog of one marketplace removes a plugin of another one | high | mitigate | `orchestrators/reconcile/catalog-changes.ts:56-70,81-87,221-238` | closed |
| [25](05-25-PLAN.md) | T-05-2506 | Denial of service | a plugin goes that another one needs | medium | mitigate | `orchestrators/reconcile/catalog-changes.ts:106-119,364` | closed |
| [25](05-25-PLAN.md) | T-05-SC | Tampering | npm, pip, or cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [26](05-26-PLAN.md) | T-05-2601 | Tampering | a new name that leaves its folder or breaks a key | high | mitigate | `orchestrators/reconcile/catalog-changes.ts:136` | closed |
| [26](05-26-PLAN.md) | T-05-2602 | Elevation of privilege | a rename runs a plugin that the user did not choose | medium | mitigate | `orchestrators/reconcile/pending.ts:456,517` | closed |
| [26](05-26-PLAN.md) | T-05-2603 | Tampering | the write reaches another file, or loses an edit of another process (NFR-10) | high | mitigate | `orchestrators/reconcile/catalog-changes.ts:281-301` | closed |
| [26](05-26-PLAN.md) | T-05-2604 | Denial of service | a failed move leaves neither plugin | medium | mitigate | `orchestrators/reconcile/catalog-change-step.ts:58-78,126-150` | closed |
| [26](05-26-PLAN.md) | T-05-2605 | Tampering | `replaces` lets a plugin take the names of a third one | medium | mitigate | `orchestrators/plugin/install-outcome.ts:1149-1175,1191-1192` | closed |
| [26](05-26-PLAN.md) | T-05-2606 | Tampering | a team's shared `.pi/claude-plugins.json` changes with one user's `apply` | low | accept | Risk R-26-2606 | closed |
| [26](05-26-PLAN.md) | T-05-2719 | Denial of service | an unrelated uninstall or marketplace cascade deletes a preview clone and forces another network fetch | medium | mitigate | `orchestrators/plugin/clone-gc.ts:118,153-185,212-232` | closed |
| [26](05-26-PLAN.md) | T-05-SC | Tampering | npm, pip, or cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |
| [27](05-27-PLAN.md) | T-05-2701 | Elevation of privilege | with `autoapply`, a load installs a plugin under a new name with no question, and can use the network for it | medium | accept | Risk R-27-2701 | closed |
| [27](05-27-PLAN.md) | T-05-2702 | Tampering | the rebuild writes outside the scope, or loses an edit of another process (NFR-10) | medium | mitigate | `orchestrators/reconcile/catalog-change-step.ts:165,218` | closed |
| [27](05-27-PLAN.md) | T-05-2703 | Elevation of privilege | a plugin that the user turned off runs again under a new name | high | mitigate | `orchestrators/reconcile/catalog-changes.ts:322-334` | closed |
| [27](05-27-PLAN.md) | T-05-2704 | Denial of service | an enabled plugin loses the plugin that it needs | medium | mitigate | `orchestrators/reconcile/delisted-plugins.ts:263-275` | closed |
| [27](05-27-PLAN.md) | T-05-2705 | Denial of service | a reset takes out a key with a typing error, because the catalog drops by force | medium | mitigate | `orchestrators/reset/reset.ts:268,321-322` | closed |
| [27](05-27-PLAN.md) | T-05-2706 | Tampering | a team's shared `.pi/claude-plugins.json` changes with one user's `reset` or `autoapply` | low | accept | Risk R-27-2706 | closed |
| [27](05-27-PLAN.md) | T-05-SC | Tampering | npm, pip, or cargo installs | high | mitigate | `package.json` and `package-lock.json` unchanged | closed |

## Accepted Risks Log

Each entry records the disposition already present in the linked plan. Maintainer review of the product decisions remains pending.

| Risk ID | Threat Ref | Rationale | Recorded in |
| --- | --- | --- | --- |
| R-02-0205 | T-05-0205 | `info` shows the same line today, absolute paths are redacted, and HOOKSTDLINKNOTE-01 stays open | [05-02](05-02-PLAN.md) |
| R-04-0404 | T-05-0404 | One pass over each list, with no pattern that can run long | [05-04](05-04-PLAN.md) |
| R-05-0505 | T-05-0505 | Claude Code refuses the same catalog. The installed plugins keep running, and each load warns | [05-05](05-05-PLAN.md) |
| R-08-0806 | T-05-0806 | Two plugins with one agent name cannot be installed in one scope. Across the two scopes they share a folder, as in Claude Code (D-RG15-01) | [05-08](05-08-PLAN.md) |
| R-09-0902 | T-05-0902 | D-CPL5-03 leaves the user's files alone. The CHANGELOG and the page on MCP servers tell the user to turn the server off again | [05-09](05-09-PLAN.md) |
| R-09-0904 | T-05-0904 | Claude Code compares names too, and two plugins cannot hold one key. pi-mcp-adapter ties a sign-in to the name and the URL, and an approval to the name and the whole entry (`getAuthForUrl` and `isApproved`, read in its source) | [05-09](05-09-PLAN.md) |
| R-11-1105 | T-05-1105 | Each `apply` fails with the cause that names the other plugin, and nothing changes. The user uninstalls the other plugin or disables this one. A disabled plugin keeps its names (ENBL-18), so to disable the other one does not help | [05-11](05-11-PLAN.md) |
| R-12-1201 | T-05-1201 | A security fix that an author publishes with no new version does not reach the users through `update`. Claude Code behaves the same, and the author controls it. `/claude:plugin reinstall` takes the commit, and the CHANGELOG says so | [05-12](05-12-PLAN.md) |
| R-12-1202 | T-05-1202 | An author can change the code at the same version, and `update` says `up-to-date`. Nothing of the new code is installed, so the user runs what was installed before | [05-12](05-12-PLAN.md) |
| R-12-1205 | T-05-1205 | It is only compared as text with the pin of the entry. It reaches no path and no git command. At worst `pending` leaves out one commit, and `update` still reads it | [05-12](05-12-PLAN.md) |
| R-13-1303 | T-05-1303 | It can only order the plugins of that project. The user scope always comes first, and a project that Pi does not trust claims nothing, in the router and in `info` | [05-13](05-13-PLAN.md) |
| R-13-1306 | T-05-1306 | The user installed and enabled that plugin. An untrusted project never enters the cache | [05-13](05-13-PLAN.md) |
| R-13-1307 | T-05-1307 | Only two copies with one entry name are concerned, because an earlier release recorded no other name. The CHANGELOG, the documents, and `info` say it | [05-13](05-13-PLAN.md) |
| R-14-1404 | T-05-1404 | It costs what one `list` costs, and the documents say so | [05-14](05-14-PLAN.md) |
| R-17-1703 | T-05-1703 | No manifest of a plugin has a size limit here, as in Claude Code | [05-17](05-17-PLAN.md) |
| R-19-1902 | T-05-1902 | Claude Code does the same. The row names the range and the way out, and the installed release keeps working | [05-19](05-19-PLAN.md) |
| R-19-1905 | T-05-1905 | Both are only compared as text. They reach no path and no git command. At worst `pending` leaves out one commit, and `update` still reads it | [05-19](05-19-PLAN.md) |
| R-22-2208 | T-05-2208 | The install takes the lock and reads the records again. A plugin that another process installed first is left alone. A key written to the config in that moment is honored by the next `apply`, which turns the plugin off | [05-22](05-22-PLAN.md) |
| R-23-2308 | T-05-2308 | The install takes the lock and reads the records again. A key that another process wrote in that moment is honored by the next `apply`, which turns the plugin off | [05-23](05-23-PLAN.md) |
| R-24-2405 | T-05-2405 | It names only a plugin of the same marketplace, which the user added. The user still types the install, and Claude Code says the same | [05-24](05-24-PLAN.md) |
| R-25-2501 | T-05-2501 | Claude Code does the same, and the user added this marketplace. `pending` and a load list it first, only `apply` acts, and the data folders stay. The output catalog says that `autoapply` runs it with no question | [05-25](05-25-PLAN.md) |
| R-26-2606 | T-05-2606 | The new key is what every member needs, the row names the change, and the file shows it in the diff of the project | [05-26](05-26-PLAN.md) |
| R-27-2701 | T-05-2701 | Only a user who turned `autoapply` on gets this, and an update of the old plugin could bring the same code. The new plugin comes from the same marketplace. The README and the output catalog say it. Scenario | [05-27](05-27-PLAN.md) |
| R-27-2706 | T-05-2706 | The new key is what every member needs, the row names the change, and the diff of the project shows it. The README says to commit the file | [05-27](05-27-PLAN.md) |

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
| --- | --- | --- | --- | --- |
| 2026-12-29 | 192 | 192 | 0 | GSD security auditor |

The auditor found evidence for 168 mitigations, including all 62 high severity entries. The plans accept 7 medium and 17 low severity risks. All 27 execution summaries report no additional threat flags. The audit checked the registered mitigations at ASVS level 1 with a high severity blocking threshold.

T-05-2305 covers the named root of a local install. Required members follow CR-06. T-05-2704 covers apply. Reset follows the sweep in `05-27-PLAN.md` and the retention rules in the README.

## Sign-Off

- [x] Every threat has a disposition and a reference to its plan.
- [x] The log records all 24 accepted risks.
- [x] No threats remain open.
- [x] The auditor returned verified status.
