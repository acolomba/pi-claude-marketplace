---
phase: "05"
slug: "secrets-in-mcp-servers"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-28"
---

# Phase 05 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

Paths stand under `extensions/pi-claude-marketplace/`, except those that start with `test/`, `features/`, `docs/`, `scripts/`, `rule-packs/`, or a dot. Line numbers are those of commit `d83b8412`. The rows from T-05-73 on and the new text of AR-05-13 came later. They name functions, as of commit `cb3b4545`.

---

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| a project's marketplace records to the user's saved values | a project can bring a marketplace with any name and any source (05-01) |
| the address of a marketplace to the user's file | an address can hold user information or a token (05-01) |
| a typed value to a plugin | the command line names a plugin and a marketplace, not a source (05-01) |
| a project's marketplace records to the user's secrets | a project can bring a marketplace with any name and any source (05-02) |
| the secrets file to a reason that a user reads | the file can hold a secret in any place (05-02) |
| an MCP server to Pi | the server chooses the text and the shape of a result (05-03) |
| a tool result to the session file | Pi saves the result as plain text (05-03) |
| the plugin's manifest to the entry | the author chooses the text of the field, the keys, and the name of the server (05-04) |
| the entry to the shell | pi-mcp-adapter gives the text after `!` to a shell (05-04) |
| the user's two files to the program | the program reads secrets and prints one text (05-04) |
| a project's files to the user's secrets | a project can bring a config, an entry, and an install record (05-04) |
| this extension to a remote server | the header carries the secret to the address that the plugin chose (05-05) |
| a server's error output to the model | the adapter puts the text into its answer (05-05) |
| the check of Claude Code to this machine | the program under test can look for credentials and for the network (05-05) |
| a plugin's names to the limits, the hooks, and an agent's `excludeTools` | the plugin chooses the names of its server and tools (05-06) |
| pi-mcp-adapter's tool list to this extension | the names and namespaces come from another extension (05-06) |
| this extension to pi-mcp-adapter | a definition with a secret leaves this extension inside one process (05-07) |
| a project's files to this extension | an untrusted project can hold a record, a file of entries, and a catalog (05-07) |
| a server to this extension | a server can hang, fail, or answer with a text that holds the secret (05-07) |
| a plugin's and a file's names to the terminal | a plugin, a server, an agent, a tool, and a field can have names that a stranger chose (05-08) |
| the file `mcp-adapter.json` to the record | the user can change the file between two commands (05-08) |
| the user's secrets file to a config that every child can read | the entry of a server stands in a file, and its variables stand in Pi's environment (05-09) |
| a plugin's `.mcp.json` to this extension | a plugin chooses the field, the text around the secret, and the name of its server (05-09) |
| the user's `mcp-adapter.json` to this extension | the file holds entries of the user, of this extension, and of other plugins (05-09) |
| a file of the user or of a project to this extension | an entry can hold any name, and a project can bring its own file (05-10) |
| a plugin to another plugin | the name of a plugin and of its server together make the key (05-10) |
| an install record to the terminal | the notice shows names from records and files (05-10) |
| a plugin's agent file to pi-subagents | the tools list is the limit of what the agent can do (05-11) |
| a plugin to another plugin | the names of a plugin and of its server together make the key (05-11) |
| a file of the user to this extension | the agents index, the agent files, and `mcp-adapter.json` can be edited by hand (05-11) |
| a plugin's names to the terminal and to a generated file | names of agents and tools come from the plugin (05-11) |
| a skill's limits to the model | the model chooses which of several names it calls a tool by (05-12) |
| a scenario to the logs of CI | a failure message is public (05-12) |
| a project to pi-mcp-adapter | the adapter asks no question for a server in memory (05-12) |
| the documents -> the user | a user decides from them where to save a secret, which server to trust with it, and which file to share (05-13) |
| the documents -> the author of a plugin | an author decides from them in which field a server names a secret (05-13) |
| the decision log -> a later change of the code | a later change relies on what a row says is protected (05-13) |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-05-01 | Elevation of Privilege | `secretFieldCommand` | high | mitigate | `bridges/mcp/secret-command.ts:61-117`; `test/bridges/mcp/secret-command.test.ts:52-190`; `test/domain/secret-field.test.ts:39` | closed |
| T-05-02 | Elevation of Privilege | text of the manifest in a field | high | mitigate | `domain/secret-field.ts:61-63` (base64url only), `:75-104`; `bridges/mcp/adapter-escape.ts:150` (second `!`); `bridges/mcp/adapter-substitution.ts:57-79` (key from the record); `test/bridges/mcp/adapter-escape.test.ts:315` | closed |
| T-05-03 | Information disclosure | `mcpValues`, process variables, `mcp-adapter.json` | high | mitigate | `serverSecretsOf` has three users only: the judges in `domain/claude-mcp-variables.ts:535`, `:592`, `bridges/mcp/substitute.ts:195`, `bridges/mcp/option-withhold.ts:304`; `test/bridges/mcp/adapter-substitution.test.ts:71`, `:79`; `features/mcp-server/secrets.feature:90` | closed |
| T-05-04 | Information disclosure | output of the program | high | mitigate | `print-option.ts:24-57` (one `try`, exit 1, nothing printed); `test/print-option.test.ts:83-139` | closed |
| T-05-05 | Tampering | the path of the program or of Node | medium | accept | Reason in 05-04-PLAN: who can write there can change the extension. AR-05-07 | closed |
| T-05-06 | Information disclosure | a project whose install record states the source of another marketplace | medium | accept | Reason in 05-04-PLAN: needs Pi's trust, and the adapter asks for approval. AR-05-08 | closed |
| T-05-07 | Denial of Service | the command at each connect | low | mitigate | `print-option.ts:17-19` imports `node:fs` and one small module, no writer; the adapter stops the command after 10 s (`utils.ts:226-262`) | closed |
| T-05-08 | Tampering | a value that the user wrote into an entry | medium | mitigate | `bridges/mcp/option-withhold.ts:403-437` (replaces only our command or an option variable); `features/mcp-server/secrets.feature:452` | closed |
| T-05-09 | Information disclosure | results of MCP tools | high | mitigate | `edge/secret-results.ts:57-100`, `:144-163`; registered in `index.ts` before `registerHooksBridge`, in children too; `test/index.test.ts:3711`; `features/mcp-server/tool-results.feature:27` (searches the session and every file), `:59`, `:78` | closed |
| T-05-10 | Information disclosure | a handler that fails | high | mitigate | `shared/redact-secrets.ts:21`, `:172-189` (below 200 levels becomes `[secret]`); `orchestrators/secret-values.ts:81-174` (a failed scope is caught, earlier secrets stay known); `test/shared/redact-secrets.test.ts:308-313`; `test/orchestrators/secret-values.test.ts:179`, `:394`, `:444`. Rest AR-05-14 | closed |
| T-05-11 | Denial of Service | a very large result | low | accept | Reason in 05-03-PLAN: linear walk, image data skipped, the adapter limits the size. AR-05-05 | closed |
| T-05-12 | Information disclosure | a server that changes the form of its secret on purpose | low | accept | Reason in 05-03-PLAN: it can send the secret away itself. AR-05-06 | closed |
| T-05-13 | Information disclosure | environments of other processes and files | high | mitigate | `features/mcp-server/secrets.feature:678` (searches bash, a hook, another server and every file) | closed |
| T-05-14 | Information disclosure | error text of a server that fails | high | mitigate | `features/mcp-server/secrets.feature:751`, `:866`; `edge/secret-results.ts:74-100` | closed |
| T-05-15 | Spoofing | a header without its secret | medium | mitigate | `domain/secret-field.ts:106-116`, `:123-140`; `test/integration/mcp-adapter-entry-conformance.test.ts:152` | closed |
| T-05-16 | Information disclosure | the check of Claude Code | high | mitigate | `.planning/phases/05-secrets-in-mcp-servers/05-05-SUMMARY.md:156` (own namespaces, empty file systems over the home folders, dummy key, closed local port). This is a record; I did not repeat the run | closed |
| T-05-17 | Elevation of privilege | `disallowed-tools` limits | high | mitigate | `orchestrators/run-settings/mcp-limits.ts:113`, `:158-191`, `:348-377`; `test/orchestrators/run-settings/mcp-limits.test.ts:543`; `features/skill/run-tool-limits.feature:1688` | closed |
| T-05-18 | Spoofing | names that fold to the same text | medium | mitigate | `orchestrators/mcp/runtime-servers.ts:354-390`, `:486-516` (one key for each namespace); `test/orchestrators/mcp/runtime-servers.test.ts:630`, `:1388`; `test/domain/components/hooks/builtin-mcp-tool-names.test.ts:817` | closed |
| T-05-19 | Elevation of privilege | a name that ends with a hash | medium | mitigate | `domain/components/hooks/builtin-mcp-tool-names.ts:434-446`; `test/domain/components/hooks/builtin-mcp-tool-names.test.ts:801`; `test/integration/adapter-tool-name-conformance.test.ts:264` | closed |
| T-05-20 | Tampering | the own proxy of a server whose key holds `__` | medium | mitigate | `domain/components/hooks/builtin-mcp-tool-names.ts:140-177`; `test/domain/components/hooks/builtin-mcp-tool-names.test.ts:442`; `test/orchestrators/run-settings/mcp-limits.test.ts:569`, `:607` | closed |
| T-05-21 | Elevation of privilege | a record in an untrusted project | high | mitigate | `orchestrators/mcp/runtime-servers.ts:457-459`; `orchestrators/mcp/enabled-records.ts:227-233`; `test/orchestrators/mcp/runtime-servers.test.ts:611`; `test/integration/mcp-runtime-register-conformance.test.ts:376` (real Pi) | closed |
| T-05-22 | Information disclosure | the adapter's cache file, which holds an unsalted hash of a definition | medium | mitigate | `orchestrators/mcp/runtime-servers.ts:447`; `bridges/mcp/runtime-definition.ts:46-71`; adapter `metadata-cache.ts:172`; `test/integration/mcp-runtime-register-conformance.test.ts:253` | closed |
| T-05-23 | Information disclosure | answers and error texts of the adapter | high | mitigate | `platform/mcp-runtime-register.ts:33-107`; `test/platform/mcp-runtime-register.test.ts:126`; `test/orchestrators/mcp/runtime-servers.test.ts:1102` | closed |
| T-05-24 | Denial of service | a server that never answers its wake call | medium | mitigate | `orchestrators/mcp/runtime-servers.ts:160`, `:622-626`; `shared/settles-within.ts:2-15` (clears its timer); `test/orchestrators/mcp/runtime-servers.test.ts:1117` | closed |
| T-05-25 | Tampering | a second pass that registers twice, or another definition under a used key | medium | mitigate | `orchestrators/mcp/runtime-servers.ts:519-532`, `:565-605`; `test/orchestrators/mcp/runtime-servers.test.ts:935`, `:1155`, `:1176`; `test/integration/mcp-runtime-register-conformance.test.ts:222` | closed |
| T-05-26 | Information disclosure | a secret in an entry or a process variable | high | mitigate | `bridges/mcp/memory-route.ts:26-45`; `bridges/mcp/stage.ts:541-543`; `test/bridges/mcp/stage.test.ts:3452`, `:3739`; `features/mcp-server/secrets.feature:1121` | closed |
| T-05-27 | Tampering | an entry of the user or of another plugin under the key | medium | mitigate | `bridges/mcp/adapter-doc.ts:658-671`, `:738`; `test/bridges/mcp/adapter-doc.test.ts:1611`, `:1864`; `test/bridges/mcp/stage.test.ts:3583` | closed |
| T-05-28 | Tampering | a server with two forms, or an enabled entry with an empty argument | medium | mitigate | `domain/claude-mcp-variables.ts:519-557`, `:584-594`; `test/orchestrators/mcp/runtime-servers.test.ts:782`, `:796`; `test/bridges/mcp/stage.test.ts:3407`, `:3600` | closed |
| T-05-29 | Information disclosure | the reason `home-path`, notices, and debug lines | medium | mitigate | `domain/claude-mcp-variables.ts:519-557` (keys only); `orchestrators/mcp/runtime-servers.ts:197-199`; `test/orchestrators/mcp/runtime-servers.test.ts:409`, `:1586`; `features/mcp-server/secrets.feature:1180` | closed |
| T-05-30 | Information disclosure | a plugin of the same name from another marketplace with a server of the same name | high | mitigate | `orchestrators/mcp/enabled-records.ts:170`; `test/orchestrators/mcp/runtime-servers.test.ts:816`; `features/mcp-server/secrets.feature:221` | closed |
| T-05-31 | Information disclosure | a taken name that catches the secret of another server | high | mitigate | `orchestrators/mcp/runtime-servers.ts:310-390`, `:486-516`; `test/orchestrators/mcp/runtime-servers.test.ts:664`, `:1287`; `features/mcp-server/secrets.feature:1209`, `:1249` | closed |
| T-05-32 | Spoofing | control characters in the name of a plugin or a server, which could change the terminal | low | mitigate | `shared/notification-mcp.ts:75`, `:156`; `test/shared/notification-mcp.test.ts:467` | closed |
| T-05-33 | Denial of service | an entry in the file of a project without trust, under the key of a server of the user | low | accept | Reason in 05-10-PLAN: fails closed, in that folder only. AR-05-10 | closed |
| T-05-34 | Elevation of privilege | a plugin record of a project without trust | high | mitigate | `orchestrators/mcp/runtime-servers.ts:457-459`; `features/mcp-server/secrets.feature:1438` (both MCP implementations) | closed |
| T-05-35 | Elevation of privilege | an agent that gets a tool its author denied, because the server's own tool reaches every tool | high | mitigate | `bridges/agents/memory-grants.ts:65-69`, `:99-139`; `test/bridges/agents/memory-grants.test.ts:65-125`, `:269`; `features/mcp-server/agent-grants.feature:958`; `features/plugin/subagent-child.feature:1065`, `:1105` (real children) | closed |
| T-05-36 | Elevation of privilege | an agent that gets the server of another plugin through a shared folded name | medium | mitigate | `orchestrators/mcp/runtime-servers.ts:260-284`; `test/bridges/agents/grant-rewrite.test.ts:933`; `test/orchestrators/mcp/runtime-servers.test.ts:1606-1770` | closed |
| T-05-37 | Tampering | a user's edit of a generated agent file that a session start overwrites | medium | mitigate | `bridges/agents/grant-rewrite.ts:269-286`; `test/bridges/agents/grant-rewrite.test.ts:731`, `:967` | closed |
| T-05-38 | Elevation of privilege | a limited tool of a server in memory that the model reaches under another name | high | mitigate | `features/skill/run-tool-limits.feature:1688` (own proxy, `mcp` and direct name refused; the server gets no call) | closed |
| T-05-39 | Information disclosure | a secret in a feature text, a log, or the message of a failed step | high | mitigate | `features/step_definitions/plugin/secrets.steps.ts:187-202` compares file names, not contents; the values are `dummy-value-7`, `core-7`, `blue-8`; a search for token shapes in the changed feature files found none | closed |
| T-05-40 | Information Disclosure | an example in a document that holds a text like a real token, or that tells a user to write a secret into an entry or on a line that stays | high | mitigate | The examples hold placeholders and dummy names. A search of all added lines in `docs`, `CHANGELOG.md`, `features`, and `PROJECT.md` for common token shapes found none | closed |
| T-05-41 | Information Disclosure | a document or a row that promises more than the code holds, such as "no program can read the secret" | medium | mitigate | `docs/mcp-compatibility.md:762-788`; `docs/env-vars.md:417-425`; `docs/hooks-compatibility.md:754` | closed |
| T-05-42 | Information disclosure | a plugin of the same name from another source | high | mitigate | `persistence/option-owner.ts:57-66`; `domain/option-stores.ts:78-103`; `features/hook/options.feature:1090`; `features/skill/options.feature:884`; `features/mcp-server/saved-options.feature:1825` | closed |
| T-05-43 | Spoofing | two sources that fold into one identity | high | mitigate | `domain/source-identity.ts:107-126` (folds GitHub only, 84-87), `:62-76`; `test/domain/source-identity.test.ts:24-100`, `:205`; `test/persistence/option-owner.test.ts:48`, `:112` | closed |
| T-05-44 | Information disclosure | user information or a token of an address in the key | high | mitigate | `domain/source-identity.ts:47-55` (digest only), `:79-84`; `test/domain/source-identity.test.ts:251`, `:300` | closed |
| T-05-45 | Information disclosure | a value typed for one source that is saved for the other | high | mitigate | `orchestrators/plugin/option-save.ts:498`, and the `twoSourcesSentence` refusal at `:520`; `orchestrators/plugin/configure.messaging.ts:173-179`; `test/orchestrators/plugin/option-save.test.ts:1211`, `:1250`; `features/plugin/configure.feature:332`; `features/plugin/install-options.feature:371`. The plan says "before it reads a file". In the code, the config and the records are read already; the refusal comes before the secrets file is read and before any write | closed |
| T-05-46 | Tampering | a trusted project whose `state.json` states the source of another marketplace | medium | accept | Reason in 05-01-PLAN: needs Pi's trust, and hooks of a trusted project already run with the user's rights. AR-05-01 | closed |
| T-05-47 | Elevation of Privilege | a link whose target another person can change | low | accept | Reason in 05-01-PLAN: who can change the folder can change its plugins. `persistence/option-owner.ts:37-44`. AR-05-02 | closed |
| T-05-48 | Denial of Service | a project that makes `configure` refuse | low | accept | Reason in 05-01-PLAN: the refusal names the command for each scope, `configure.messaging.ts:173-179`. AR-05-03 | closed |
| T-05-49 | Elevation of Privilege | a user who does not know that a server of a trusted project runs with no approval of pi-mcp-adapter | medium | mitigate | `docs/mcp-compatibility.md:186`, `:717` | closed |
| T-05-50 | Information disclosure | a plugin of the same name from another source | high | mitigate | `domain/option-stores.ts:127-136`, `:192-206` (owner key only); `test/domain/option-stores.test.ts:218`, `:480-549`; `features/plugin/secrets.feature:796`, `:851`, `:914` | closed |
| T-05-51 | Information disclosure | a reason that names a wrong entry | high | mitigate | `domain/option-stores.ts:78-103` (plugin, member and file only), `:60-67` (drops the parser's error); `persistence/secrets-io.ts:40-55`; `test/domain/option-stores.test.ts:179`, `:271`, `:406` | closed |
| T-05-52 | Tampering | a save that drops the secrets of another plugin | medium | mitigate | `domain/option-stores.ts:233-266` (one change function); `persistence/secrets-io.ts:63-72`; `test/domain/option-stores.test.ts:360-406` | closed |
| T-05-53 | Information disclosure | a kept secret that a later plugin of the same source and name gets | medium | accept | User decision D-PO-05, `.planning/PROJECT.md:3252`; `docs/env-vars.md:622`. AR-05-04 | closed |
| T-05-54 | Spoofing | the names in the three notices | medium | mitigate | `shared/notification-mcp.ts:75`, `:135`, `:156-184`; `shared/notification-resolve.ts:885-932`; `test/shared/notification-mcp.test.ts:421`, `:467`, `:526` | closed |
| T-05-55 | Tampering | the record after a removal that fails late | low | mitigate | `orchestrators/marketplace/shared.ts:609-614`; `test/orchestrators/marketplace/shared.test.ts:1174`, `:1204`, `:1227` | closed |
| T-05-56 | Information disclosure | the list of processes of the machine, which shows the arguments of a stdio server | medium | accept | `docs/env-vars.md:419`; `docs/mcp-compatibility.md:766`; D-PO5-03 at `.planning/PROJECT.md:3290`. AR-05-09 | closed |
| T-05-57 | Elevation of privilege | an agent's `disallowedTools` | high | mitigate | `domain/components/hooks/builtin-mcp-tool-names.ts:463-475`; `bridges/agents/convert.ts:153`; `test/integration/adapter-tool-name-conformance.test.ts:289`, `:306`; `features/mcp-server/agent-grants.feature:806`; `features/plugin/subagent-child.feature:1105`. Rest AR-05-17 | closed |
| T-05-58 | Information disclosure | a value of an option in the index, a file, a notice, or a log | high | mitigate | The memory form is built from grants and names only, `bridges/agents/memory-grants.ts:99-139`; read errors log the error name only, `orchestrators/mcp/agent-grants-step.ts`; `test/orchestrators/mcp/agent-grants-step.test.ts:511`, `:717` | closed |
| T-05-59 | Tampering | a name of an agent or a tool with a line break, which adds a line to the generated frontmatter | medium | mitigate | `bridges/agents/frontmatter.ts:117-120`, `:533-556`, `:574`; `test/bridges/agents/frontmatter.test.ts:1360`, `:1400` | closed |
| T-05-60 | Tampering | a stored block in the agents index that somebody changed by hand | medium | mitigate | `bridges/agents/grant-rewrite.ts:223-227`, `:280`, `:329-335`; `test/bridges/agents/grant-rewrite.test.ts:987` | closed |
| T-05-61 | Denial of service | two sessions in two projects that write one agent file in turn | low | mitigate | `orchestrators/mcp/runtime-servers.ts:260-284` (one scope alone); `test/orchestrators/mcp/runtime-servers.test.ts:1783` | closed |
| T-05-62 | Elevation of privilege | a server of a trusted project that starts without the question that pi-mcp-adapter asks for an entry | medium | accept | Reason in 05-12-PLAN; D-PO5-03 at `.planning/PROJECT.md:3290`; `features/mcp-server/secrets.feature:2223`. AR-05-11 | closed |
| T-05-63 | Denial of Service | a user who does not know why Pi starts slowly, or which server opens a sign-in | low | mitigate | `docs/mcp-compatibility.md:693-702`: a start at each load, 10 seconds at most, measured times, and the sign-in of `autoAuth` | closed |
| T-05-SC | Tampering | npm installs | high | accept | See AR-05-12. Thirteen rows, one for each plan. `git diff 42ca05d3..HEAD` changes no package or lock file. Only `rule-packs/architecture.json` and `scripts/build-package.mjs` change | closed |

---

## Accepted Risks Log

The autonomous run accepted every row, on the plan's threat model and the named decision. On 2026-12-28 the maintainer accepted the phase with its decisions and known risks.

| Risk ID | Threat Ref | Rationale | Documented for the user |
|---------|------------|-----------|-------------------------|
| AR-05-01 | T-05-46 | A trusted project's record can state another marketplace's source, and its plugin then gets the values. The hooks of a trusted project can read the file already | Not documented |
| AR-05-02 | T-05-47 | A person who controls the target of a link controls the plugins behind it too | Not documented |
| AR-05-03 | T-05-48 | A project can make `configure` refuse. The refusal names the command for each scope | In the message |
| AR-05-04 | T-05-53 | A kept secret goes to a later plugin of the same source and name. Decision of the maintainer, D-PO-05 | `docs/env-vars.md:622` |
| AR-05-05 | T-05-11 | The search through a large result takes time: 387 ms for a secret of 120 KB | Not needed |
| AR-05-06 | T-05-12 | A server can change the form of its own secret in a result. It can send the secret away itself | Not documented |
| AR-05-07 | T-05-05, T-05-65 | A person who can change the path of Node or of the program, `NODE_OPTIONS`, or on Windows `PATH` or the installer's folder, controls the program that prints a secret. That person can change the extension too | Not documented |
| AR-05-08 | T-05-06 | As AR-05-01, for the entry of a server | Not documented |
| AR-05-09 | T-05-56 | The arguments of a server stand in the list of processes, as with Claude Code | `docs/env-vars.md:419`, `docs/mcp-compatibility.md:766` |
| AR-05-10 | T-05-33 | An entry of an untrusted project can block the user's server in that folder. No message names it | `docs/mcp-compatibility.md:797` |
| AR-05-11 | T-05-62 | A trusted project's server without an entry runs with no approval question, also when the user did not approve its entry before. `/mcp-adapter disable` holds | `docs/mcp-compatibility.md:186`, `:717` |
| AR-05-12 | T-05-SC of all 13 plans | The phase installs no package | Not needed |
| AR-05-13 | T-05-64, T-05-79, T-05-91 | A `PreToolUse` hook can miss a call to an MCP server of pi-mcp-adapter when the check just before the call does not run (AR-05-21). A tool then can pass by the name that Pi has for it, or by an unusual spelling of its name, and the user reads a notice. A hook with `*` still runs before each call that the model makes, except a call that the adapter makes inside its proxy tool to a server with an entry. For that call, and for a call from another extension or from the page of an MCP app, this check is the only one, so then no hook runs. At this check, a hook can deny the call, but it cannot change its input, and `continue: false` does not end the turn. `PostToolUse` and `PostToolUseFailure` hooks do not run for a call from another extension or from a page, or for a call inside the proxy tool that reads a resource of a server with an entry. After any other call of the model, they are selected by the tool that the call reached, also when it failed. A pattern can miss such a call only when it is not certain which tool the call reached. The cases are: equal calls at the same time that ask for different tools; arguments that another extension changed after the hooks, while a second open call asks for the same tool under another name or through a proxy; arguments that another extension changed so that they equal those of another open call of a different tool; a request of an unknown form; and a resource tool whose name in Pi ends in a hash. A script that compares `tool_name` gets the name that Pi has when that name selects the hook, so it must accept `_` for `-` and a shortened name that ends in a hash. When another extension changes the arguments after a `PreToolUse` hook, the hook judges them again and can deny the call, but the server gets them without the change that the hook makes. | `docs/hooks-compatibility.md`, "The check just before a server gets a call" and "Calls that a hook can miss" |
| AR-05-14 | T-05-09, T-05-10, rest | The replacement in results does not reach a secret of fewer than 8 characters, another form such as split text or base64, image data, the result of another tool, the answer to an `mcp_tool` hook, partial output on the screen, or the logs and files of pi-mcp-adapter and npm. It does not know a sensitive value in a `claude-plugins.json` that it cannot read, or a secret that was saved and replaced between two results | `docs/mcp-compatibility.md:762-788` |
| AR-05-15 | none | Another branch, tag, or commit of the same repository gets the secrets. Decision of the maintainer, D-PO-06 | `docs/env-vars.md:365` |
| AR-05-16 | none | The argument of the command in `mcp-adapter.json` holds paths of the user's home folder | `docs/mcp-compatibility.md:675` |
| AR-05-17 | T-05-57, rest | A deny of `get_it` can miss a second tool with the same folded name. A deny of one tool leaves the general tool `mcp`, which can call each tool | `docs/agents-compatibility.md:110` |
| AR-05-18 | none | Another extension in Pi's process can read a server's definition. It can read the secrets file too | `docs/mcp-compatibility.md:774` |
| AR-05-19 | T-05-67, T-05-68, T-05-69 | These fail to the safe side, and the text or the document names the way out | See the rows |
| AR-05-20 | T-05-70, T-05-71, T-05-72 | These need several servers without an entry, or a slow pattern of a plugin that already runs commands | `docs/hooks-compatibility.md:748` |
| AR-05-21 | T-05-73, T-05-76, T-05-78 | The check just before a call does not run when another extension answers the request of pi-mcp-adapter first, when it makes the request read-only, or when the request has a shape that this extension does not know. The call then goes on. This holds for every server of pi-mcp-adapter, with or without an entry in `mcp-adapter.json`. The user reads a hook notice that says what to do: in the first two cases once in a load for each server, when a matching hook had not run for the call, and in the third case once in a load, when a hook can be for an MCP tool. A pattern whose words are all parts of the names of Claude Code's own tools, such as `.*Write.*`, gives no notice in the third case. The debug log has one line for each such call, and one more when the notice itself cannot be built or shown. The check also does not run for a call that another extension sends over the adapter's event from inside a running call of an `mcp_tool` hook, and no notice tells that. An installed extension runs with full rights in Pi, and a conformance test checks the shape against the installed release. | `docs/hooks-compatibility.md`, "The check just before a server gets a call" and "Calls that a hook can miss" |
| AR-05-22 | T-05-85 | A page of an MCP app that repeats a call repeats the hook run, its notice, its question, and its context. The user can close the page | Not documented |
| T-05-86 | Repudiation | A switch to pi-mcp-adapter, or a change by hand, took a single-tool grant from an agent without a notice | low | closed. `bridges/agents/memory-grants.ts` (`newLeftOutNotices`), `features/mcp-server/agent-grants.feature` |
| T-05-87 | Repudiation | A `PostToolUseFailure` pattern missed a failed direct call whose arguments are too large or were changed | low | closed. `bridges/hooks/open-calls.ts` (`keepReached`). Rest AR-05-13 |
| T-05-88 | Information disclosure, Denial of service | The notice about an unchecked call could show a value or come too often. It shows none, once for each server and load | low | closed. `bridges/hooks/unchecked-calls.ts` |
| T-05-89 | Spoofing | A failed call could get the name of another tool in one corner case, for a hook that cannot block | low | closed. `bridges/hooks/open-calls.ts` (`certainlyReaching`) |
| T-05-90 | Elevation of privilege | A server key that shared a prefix with another key escaped a hook | medium | closed. `bridges/hooks/mcp-server-table.ts` compares the entire key from the adapter. See `features/hook/mcp-entry-tools.feature`. |
| T-05-91 | Tampering | A later extension changed the arguments after a hook checked them | medium | closed. `bridges/hooks/dispatch.ts` checks changed arguments again. A denial stops the call. AR-05-13 covers a second edit. See `features/hook/mcp-entry-tools.feature`. |
| T-05-92 | Spoofing | A direct call and a nested proxy call could inherit each other's checks | medium | closed. `bridges/hooks/open-calls.ts` checks the origin. See `test/bridges/hooks/open-calls.test.ts`. |
| T-05-93 | Repudiation | A server proxy call got different IDs before and after the call | low | closed. `bridges/hooks/proxied-call.ts` reads proxy arguments and `open-calls.ts` recognizes the server proxy. See `features/hook/mcp-entry-tools.feature`. |

AR-05-15 supersedes AR-04-07: a marketplace of the same name from another source no longer gets the values.

*Accepted risks do not resurface in future audit runs.*

---

## Unregistered Threats

05-11-SUMMARY flags `hook-bypass`, which is T-05-64. The other summaries say "None". The auditor met the rest.

| Threat ID | Category | Finding | Severity | Status |
|-----------|----------|---------|----------|--------|
| T-05-64 | Elevation of privilege | A hook that denies a tool of a server without an entry was passed by a call through the server's own proxy tool or through `mcp` | medium | closed. `bridges/hooks/proxied-call.ts:62-207`; `bridges/hooks/gateway-servers.ts:59-84`; `bridges/hooks/dispatch.ts:2152-2250`; `features/hook/mcp-tool-names.feature:363`, `:461`, `:726`; `features/plugin/subagent-child.feature:1119`. The scenario of the audit was stopped, and the server answered when the old filter was put back. Rest AR-05-13 |
| T-05-65 | Tampering | On Windows, the command of a secret can name a `node.exe` from `PATH`. Only absolute entries count, never a bare `node`: `bridges/mcp/secret-command.ts:91-102`, `platform/process-run.ts:447-452` | low | closed, rest AR-05-07 |
| T-05-66 | Tampering | The `-e` form for Windows runs code from a command line. The code is fixed, and its one variable part is the extension's own path in base64url: `bridges/mcp/secret-command.ts:85-88`, `test/bridges/mcp/secret-command.test.ts:144-190`. It never ran on Windows | low | closed |
| T-05-67 | Denial of service | While the user's secrets file is broken, each result of an MCP tool is hidden. The text names the file: `edge/secret-results.ts:152-154`, `docs/mcp-compatibility.md:788` | low | closed, AR-05-19 |
| T-05-68 | Denial of service | A hook for a server without an entry can stop a call through `mcp` that is meant for another server, until the call names `server`. A changed input does the same: `bridges/hooks/dispatch.ts:789`, `docs/hooks-compatibility.md:748`, `:752` | low | closed, AR-05-19 |
| T-05-69 | Spoofing | A user's server with an entry runs in the place of a trusted project's server of the same name without one. No notice shows while an option blocks the project's server. `docs/mcp-compatibility.md:721` | low | closed, AR-05-19 |
| T-05-70 | Elevation of privilege | One answer of the user to a hook's question holds for each server that the call can reach, and for the nested call. The dialog says so: `bridges/hooks/call-runs.ts:90-96`, `docs/hooks-compatibility.md:748` | low | closed, AR-05-20 |
| T-05-71 | Tampering | A hook for every tool that changes the input in another way for each server: only its first change counts. `bridges/hooks/call-runs.ts:76-88`, `docs/hooks-compatibility.md:748` | low | closed, AR-05-20 |
| T-05-72 | Denial of service | A pattern is tested against up to about 96 spellings of one name, with no time limit. `domain/components/hooks/proxied-tool-names.ts:191`. Backlog entry HOOKMATCHRUN-01 | low | closed, AR-05-20 |
| T-05-73 | Elevation of privilege | The mark of an own call stayed on work that the call left behind, so a page that an `mcp_tool` hook opened skipped the check | medium | closed. `platform/mcp-tool-call.ts` (`isOwnMcpCall`): the mark ends with the call. Rest AR-05-21 |
| T-05-74 | Elevation of privilege | A claim after an `await` was accepted, so its permission skipped `approveTools` | low | closed. `platform/mcp-approval.ts` (`emitOf`) |
| T-05-75 | Elevation of privilege | A hook counted as run before it answered, so an equal nested call could pass | low | closed. `bridges/hooks/open-calls.ts` (`pass`) |
| T-05-76 | Tampering | With a read-only request, the denial of a later extension was lost | low | closed. `platform/mcp-approval.ts` (`claimWithNext`). Rest AR-05-21 |
| T-05-77 | Information disclosure | The reason of a hook reached the page of an MCP app without the replacement of secrets | low | closed. `platform/mcp-approval.ts` (`onMcpToolReached`) |
| T-05-78 | Repudiation | The check is skipped without a notice | low | closed, AR-05-21. `test/integration/mcp-approval-conformance.test.ts` |
| T-05-79 | Elevation of privilege | A script that compares `tool_name` can be passed by another spelling | low | closed, AR-05-13 |
| T-05-80 | Elevation of privilege | The extension answers approval requests and could approve a call. It never answers with a permission of its own, and a failed check denies | medium | closed. `platform/mcp-approval.ts` (`refusalOf`, `onMcpToolReached`) |
| T-05-81 | Elevation of privilege | A remembered approval could skip the hooks. The adapter asks this extension first on each call | medium | closed. pi-mcp-adapter 7.0.1, `ensureToolCallApproved` |
| T-05-82 | Elevation of privilege | An old listener could answer after `/reload`. Pi removes the listeners of an old load | low | closed |
| T-05-83 | Tampering, Information disclosure | The agent step at the end of a load could write where it must not, or show a value | low | closed. `orchestrators/mcp/agent-grants-step.ts` keeps each gate, and the notice holds names only |
| T-05-84 | Elevation of privilege | A denial was lost when the listener of another extension has a context of its own | low | closed. `platform/mcp-approval.ts` (`withoutPermission`), `test/platform/mcp-approval.test.ts` |
| T-05-85 | Denial of service | The page of an MCP app repeats a refused call, and with it the notice | low | closed, AR-05-22 |

Outside this phase, the audit found that a hook can miss the tools of the user's own server when the server's name holds a `-`. That is older than the milestone. Backlog entry HOOKDASHKEY-01.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-28 | 76 rows declared, 1 unregistered | 72 | 4 rows waited for the documents, T-05-40 `high` among them; T-05-64 `medium` | gsd-security-auditor at `150e32f7` (ASVS L1, block_on high) |
| 2026-12-28 | 76 rows declared, 6 unregistered | 80 | T-05-41 and T-05-64, `medium` | gsd-security-auditor at `471373c8` |
| 2026-12-28 | 76 rows declared, 9 unregistered | 85 | 0 | gsd-security-auditor at `87173202` |
| 2026-12-28 | 11 more, on the check before a call and the agent step of a load | 6 | 5, none of them `high` | gsd-security-auditor at `804768ce` |
| 2026-12-28 | 2 more | 12 of 13 | T-05-84, `low` | gsd-security-auditor at `fc767b08` |
| 2026-12-28 | none | 13 of 13 | 0 | The orchestrator at `6e51d040`, with the fix for T-05-84 that the auditor had tested |
| 2026-12-28 | 4 more | 15 of 17 | T-05-86 and T-05-87, `low` | gsd-security-auditor at `e008404f`, as the code reviewer too |
| 2026-12-28 | none | 17 of 17 | 0 | The orchestrator, which read `cb3b4545`. It follows the auditor's proposals |

The audit read the code, the tests, the scenarios, and the installed pi-mcp-adapter 7.0.1. It ran nine unit test files, nine scenarios in real Pi, and probes with throwaway homes and dummy values. It ran nothing on Windows or macOS. Commits `2cf5cd90` and `d83b8412` came after the last pass. They follow the auditor's note on a draft and the code reviewer's last finding.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter
- [ ] The maintainer reviewed the accepted risks

**Approval:** verified 2026-12-28 by the autonomous run
