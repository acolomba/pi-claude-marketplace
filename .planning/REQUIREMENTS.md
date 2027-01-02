# Requirements: pi-claude-marketplace, milestone parity-ledger (Claude Code Parity Ledger)

**Defined:** 2026-12-26
**Core Value:** A Pi user can run `/claude:plugin install <plugin>@<marketplace>` and, after `/reload`, have every supported Claude plugin component appear as a working Pi-native artifact -- atomically, recoverably, and with soft-dependency degradation that never blocks the install.

**Milestone goal:** know, for each thing that Claude Code can do with a plugin, whether this extension does it, and close every gap that Pi's feature set lets us close (D-CPL-01).

**Evidence:** `.planning/research/` (SUMMARY.md, FEATURES-HOOKS.md, FEATURES-SKILLS-AGENTS.md, FEATURES-CONTAINER.md, STACK.md, ARCHITECTURE.md, 2026-12-26), read against Claude Code 2.1.358, Pi 1.11.0 and 1.12.0, pi-subagents 0.91.0, pi-mcp-adapter 7.0.1, and pi-dynamic-workflows 3.15.0 and 3.19.1. Nothing in it was run.

**How a requirement closes:** each row that a requirement names ends in one of these states, and the ledger records it.

1. Shipped, with a cucumber scenario that fails without the change.
2. Declined or deferred by the maintainer, with a decision ID in `.planning/PROJECT.md`. A decision that waits for the maintainer's review does not count.
3. A named Pi or companion gap: the missing API, the package, and the version that was read. A row of this milestone reaches this state only after a trial shows that the route in the research does not work. A companion gap also gets a drafted request under `.planning/upstream/`. A Pi gap gets none (D-RG-02).

A project rule (NFR-5, NFR-10, a rule-pack chokepoint, an earlier exclusion) is never a state 3 reason. It is a question for the maintainer.

**Marks:**

- **[trial]** -- the research read the route and did not run it. The phase tries it before it plans the work.
- **[decision]** -- the row changes a recorded rule, a file outside the NFR-10 roots, a use of the network, or what every session sees. The maintainer decides in the discuss step of the owning phase.

**Rows** are the row ids of the FEATURES files. Every row that they mark OPEN-BUILDABLE or QUESTION stands in exactly one requirement or in "Closed by decision".

## v1 Requirements

### The ledger (PLDG)

- [x] **PLDG-01**: A maintainer can read one ledger that has a row for each Claude Code plugin capability. A row holds a stable id (Claude Code's own name where it has one), one state, the evidence for the state, and the Claude Code version that was checked.
- [x] **PLDG-02**: `npm run check` fails on a ledger row with no valid state, a shipped row whose scenario does not exist, a decision ID that PROJECT.md does not hold or that waits for review, a gap without the missing API, package and version, and a row that a table in the code contradicts.
- [x] **PLDG-03**: The ledger holds every row of the three FEATURES files and of STACK.md. Where two of them disagree on a state, the row is checked in the code again and holds one state.
- [x] **PLDG-04**: A scheduled check reads each new Claude Code release and turns red when the release has a capability that the ledger does not hold, or lacks one that the ledger holds. It fails when an extraction returns nothing.
- [ ] **PLDG-05**: A user reads the state of a capability in one place: the pages under `docs/` take it from the ledger and do not state it a second time by hand.
- [x] **PLDG-06**: Each claim in the project's documents that the research found wrong is corrected or removed, and a Pi or companion gap that a document names is one that the ledger holds.
- [ ] **PLDG-07**: Each shipped row that has a limit says whether the limit can be closed. A limit that can be closed is closed or gets a row of its own.
- [ ] **PLDG-08**: The project instructions say that a milestone that claims parity is audited against the ledger, and the milestone skill and the compatibility research skill use it.
- [ ] **PLDG-09**: A capability that has no meaning for a plugin on Pi is marked "not applicable", and one that this milestone leaves out is marked "deferred" or "declined", each with a reason in one sentence and a decision that the maintainer approved. Until then its row is open and names this requirement (D-CPL1-02).
- [ ] **PLDG-10**: Each capability that works today with no scenario that proves it gets a scenario, or its row says why none can be written. Until then its row is open and names this requirement.

### Models (PMDL)

- [x] **PMDL-01**: The model aliases of a skill, a command, and an agent select the models that Claude Code 2.1.358 selects, `opus` and `sonnet` 5.6 included. An agent's `model` that names a family selects a model of that family when a call of the tool `subagent` or a fork starts the agent. An agent that a workflow, `/run`, or another extension starts gets no model from its file (D-CPL-10). A call that starts an agent takes the aliases too. Rows: SK-15, AF-06.
- [x] **PMDL-02**: A hook matcher on a model name knows every model name of Claude Code 2.1.358. Rows: MA-16.
- [x] **PMDL-03**: `CLAUDE_CODE_SUBAGENT_MODEL` selects the model of forks and of the agents of plugins as in Claude Code. It does not reach an agent that a workflow, `/run`, or another extension starts, nor an agent that no plugin installed (D-CPL-09). Rows: AR-14.
- [x] **PMDL-04**: An agent that a call of the tool `subagent` or a fork starts runs on the model that its frontmatter names, with no `--map-model`, when Pi has that model and a key for it (D-CPL-08, D-CPL-10). This amends AG-7 and D-PG7-11. **[decision]** Rows: AF-04.

### Hook events (PHEV)

- [x] **PHEV-01**: `PostToolBatch` hooks run after a batch of tool calls, with their input, their added context, and their blocking rule. Rows: EV-12, IE-82 to IE-85, OH-26, EX-17.
- [x] **PHEV-02**: `PermissionRequest` hooks run for the extension's own `ask` dialog, including MCP tools (D-CPL9-01). Rows: EV-08, IE-78 to IE-80, OH-37 to OH-40, EX-27, MA-26, IF-03.
- [x] **PHEV-03**: `InstructionsLoaded` hooks run for the instruction files that Pi selects, at the first agent run and after successful compaction (D-CPL10-03). Rows: EV-23, IE-61 to IE-63, EX-30, MA-24.
- [x] **PHEV-04**: `FileChanged` hooks run when a watched file changes, and hooks set the watch list. Rows: EV-28, IE-107, IE-108, OH-04, OH-44, EX-35, MA-22.
- [x] **PHEV-05**: D-CPL10-04 declines `ConfigChange`, including observation without a reload veto. **[closed by decision]** Rows: EV-25, IE-101, IE-102, MA-21, EX-19.
- [x] **PHEV-06**: `PreModelSwitch` hooks run on a switch of the session model, and a refusal puts the model back. Pi can already have saved the requested default (D-CPL13-01). Rows: EV-34, IE-111 to IE-118, OH-32, OH-33, EX-18, MA-20, AS-12, IE-119.
- [x] **PHEV-07**: `PreSkillShellCommand` hooks run before a `!` command of a skill or command, and can stop it. A hook that returns a changed command has Claude Code's effect. Rows: EV-06, IE-67 to IE-72, OH-34 to OH-36, EX-16, MA-25, IF-04, BD-15.
- [ ] **PHEV-08**: `MessageDisplay` hooks run on the text of the model's messages and can change what the user sees. **[skipped by maintainer, D-CPL13-02]** Rows: EV-13, IE-73 to IE-77, OH-46, EX-31, AS-13.
- [x] **PHEV-09**: `Interrupt` hooks run when the user stops a run. Rows: EV-21, IE-98, IE-99, EX-32, MA-23, AS-05, IE-100.
- [x] **PHEV-10**: D-CPL10-01 declines the Setup launch flags and `Setup` hooks. **[closed by decision]** Rows: EV-02, IE-60, EX-29, MA-19.
- [ ] **PHEV-11**: `WorktreeCreate` hooks run for a subagent call that asks for a worktree and for the agent of a workflow that asks for one, and can name the worktree's path. **[workflow agents deferred by D-CPL13-03, WFWORKTREE-01]** Rows: EV-29, EV-30, IE-109, OH-45, EX-20, W-15.
- [x] **PHEV-12**: `Notification` hooks run for a permission prompt, and for a finished sign-in when the maintainer wants it (NT-09). Rows: NT-02.
- [x] **PHEV-13**: Each event that this milestone adds also works in the hooks of a skill. Rows: FM-06.
- [x] **PHEV-14**: D-CPL21-04 defers interception of `Elicitation` and `ElicitationResult` and associated notifications to the MCP clients. D-CPL21-06 defers built-in tool hook invocation, server error text and cancellation at the server. Existing adapter hooks remain available. **[closed by decision]** Rows: EV-37 to EV-39, IE-120 to IE-130, OH-47, OH-48, EX-25, EX-26, MA-29, NT-03 to NT-06, HT-04, HF-45, HF-46, P-23.
- [x] **PHEV-15**: `PermissionDenied` hooks run when a model denies a tool call of a subagent. **[trial]** Rows: EV-09, IE-86 to IE-90, OH-42, EX-28, MA-27, IF-05.

### Hook input and output (PHIO)

- [x] **PHIO-01**: Each hook gets the common input fields that Pi can supply: `prompt_id`, `scratchpad_dir`, `model`, and the context window size. Rows: CI-05, CI-06, CI-09, CI-10.
- [x] **PHIO-02**: Each event gets its remaining input fields that Pi can supply. Rows: IE-05 to IE-08, IE-12, IE-13, IE-23, IE-25, IE-27, IE-27b, IE-39, IE-40, IE-24, IE-27a, IE-28, IE-41, IE-42, IE-51.
- [x] **PHIO-03**: A `statusMessage` shows while its hook runs. Rows: HF-04.
- [x] **PHIO-04**: A `SessionStart` or `UserPromptSubmit` hook can name the session, and a `SessionStart` hook can give the first user message and reload the skills. **[trial]** Rows: OH-02, OH-03, OH-05, OH-08.
- [x] **PHIO-05**: `continue: false` after a tool ends the turn. **[trial]** Rows: OU-02.
- [x] **PHIO-06**: `terminalSequence` sets the terminal title, and rings or notifies in the forms that Claude Code allows. **[trial]** Rows: OU-09, OU-10.
- [x] **PHIO-10**: The text that a `PreCompact` hook prints becomes instructions of that compaction. **[trial]** Row of STACK.md: F-14. Rows: OH-49.
- [x] **PHIO-07**: Hook output is read by Claude Code's rules: the async line and its timeout, a wrong event name, a schema failure, and several JSON lines. Rows: OU-11, OU-12, OU-14, OU-15, OU-16.
- [x] **PHIO-08**: Preserve pi-mcp-adapter approval when a `PreToolUse` hook allows an MCP call (D-CPL9-01). Rows: OH-13.
- [x] **PHIO-09**: The user sees the hook notices that Claude Code shows, each with its severity. Rows: EX-41, EX-48, EX-49, EX-50.
- [x] **PHIO-11**: A hook gets a transcript file in the form of Claude Code, the effort level at which the model runs, and an `async` hook gives its answer to the model inside a longer run. Rows: CI-02, CI-08, HF-18.

### Hook matching and running (PHRN)

- [x] **PHRN-01**: A matcher and an `if` rule take every form that Claude Code takes, and a hook with a rule that Claude Code never runs is held back. Rows: MA-05, IF-12, IF-13, IF-15, IF-18, IF-21, IF-23.
- [x] **PHRN-02**: A hook that names a Claude Code tool runs for the Pi or companion tool that does the same work. Defer the three Cron selectors until a session prompt scheduler exists (D-CPL6-04). Match installed skill reads only as Skill (D-CPL6-05) and translate equivalent inputs and rewrites (D-CPL6-06). Rows: TN-12 to TN-16, TN-18 to TN-24.
- [x] **PHRN-03**: Keep `--partial` when a hook matcher selects only tools Pi lacks. Verify the existing behavior and record the exception to parity (D-CPL6-01). Row MA-30.
- [x] **PHRN-04**: Preserve the existing refusal of malformed hook sources and entries. Keep bare event maps valid in the default `hooks/hooks.json` and require the wrapper for a named event file. Verify and document these exceptions (D-CPL6-02). Rows SRC-11, SRC-12, SRC-13.
- [x] **PHRN-05**: A symbolic link in a hooks path is followed when its target stays inside the plugin or its marketplace. Rows: SRC-14.
- [x] **PHRN-06**: When two enabled plugins have the same manifest name, the hooks of one run. Startup warns once when a conflict appears or changes (D-CPL5-04). Rows: SRC-16.
- [x] **PHRN-07**: Hook timing follows Claude Code: the wait for open output, the end of a session, the missing-script rule after a timeout, and the environment variables that change the limits. Rows: AS-07, AS-15, AS-16, EX-45, EX-47.
- [x] **PHRN-08**: On Windows, a hook with no `shell` runs in the shell that Claude Code chooses. On each system, `bash` and `powershell` start the shell that Claude Code starts. Rows: HF-12 to HF-15.
- [ ] **PHRN-09**: A skill's hooks and tool limits behave as in Claude Code in the remaining cases. Rows: FM-07, FM-10, SK-13, FM-02.
- [x] **PHRN-10**: A user can turn off all plugin hooks with one setting. Rows: SRC-17, G-21.
- [x] **PHRN-11**: A headless `defer` stops the run before the tool executes. Pi cannot replay the call automatically. Any new request runs the hook again (D-CPL9-02). Rows: OH-16.
- [x] **PHRN-12**: An `agent` hook also checks the tool calls and the end of a subagent. Rows: HT-07.
- [x] **PHRN-13**: The tool hooks of a plugin run for each call of an MCP tool that pi-mcp-adapter makes inside its `mcp` tool, so that a `PreToolUse` hook can block the call. Rows: EV-07, EV-10, EV-11 (the limit about these calls).
- [x] **PHRN-14**: The tool hooks of a plugin run in a subagent that a background subagent starts in its own process, so that a `PreToolUse` hook can block its calls. Rows: EV-07, EV-10, EV-11 (the limit about these subagents).
- [x] **PHRN-15**: A `SubagentStop` hook that takes longer than one second can still keep the subagent working, up to its own timeout, as in Claude Code (D-CPL-09). **[trial]** Rows: the limits about this second under `SubagentStop`.

### Shell environment (PENF)

- [x] **PENF-01**: Supply `CLAUDE_ENV_FILE` to eligible `SessionStart` and `FileChanged` hooks. Omit it for PowerShell hooks. Setup is declined (D-CPL10-01). Import into native shell calls is a Pi gap (D-CPL10-02). **[trial]** Rows: EN-15, EN-16, EN-17, EN-19.
- [x] **PENF-02**: Pi 1.11.0 lacks a per-call environment API for native Bash. Hook processes retain `CLAUDE_EFFORT` when applicable, `CLAUDE_PID` and `CLAUDE_CODE_CHILD_SESSION`. **[Pi gap, D-CPL10-02]** Rows: EN-20.
- [x] **PENF-03**: A hook process does not get the variables that Claude Code removes, and the shell prefix variable wraps hook commands. Rows: EN-21, EN-22, EN-23.

### Agents (PAGT)

- [x] **PAGT-01**: An agent stops after its `maxTurns`, in the foreground and in the background, and a fork that reaches the limit is reported as partial. **[trial]** Rows: AF-07, FK-15.
- [x] **PAGT-02**: An agent and a fork start with the context that Claude Code gives them: the user's global context file, a git status with the project instructions. `omitClaudeMd` skips both files but keeps git status. Explore and Plan skip all three (D-CPL14-02). Rows: AF-25, AR-03, AR-04, FK-09, FK-10.
- [x] **PAGT-03**: An agent with `memory: local` keeps its warning pending pi-subagents support (D-CPL14-01). A fork sees its plugin agent’s user or project memory. **[trial]** Rows: AF-21, FK-11.
- [x] **PAGT-04**: An agent whose tool lists leave no tool starts with none or is refused, as in Claude Code, and a denied MCP server is denied with no `tools` list. Rows: AF-11, AF-12, AF-15, AT-04.
- [x] **PAGT-05**: The remaining agent fields work: a long name, a numeric effort, a skill of another plugin, the limit of 32 skills, `autoCompactWindow`, `cacheTtl`, and a file with lone carriage returns. Rows: AF-02, AF-09, AF-18, AF-19, AF-26, AF-28, AF-35.
- [ ] **PAGT-06**: The model knows each installed agent before it calls one, a user can start one with an `@` mention, a call can name an agent for later messages, and the built-in agent names that a plugin's text uses reach an agent. Rows: AR-05, AR-07, AR-11, AR-19, AR-12.
- [x] **PAGT-07**: Plugin agents run only as subagents. A plugin's `agent` setting leaves the main session unchanged. D-CPL16-01 declines main-agent selection and the startup option. Rows: AR-15, AR-16, AR-17, T-01.
- [ ] **PAGT-08**: An agent with `isolation: worktree`, in its file or in the call that starts it, works in a worktree of its own by Claude Code's rules (amends D-RG15-04, and NFR-10 for the worktree's path). **[decision]** Rows: AF-24.

### Skills and commands (PSKL)

- [x] **PSKL-01**: The run fields of a skill or command take each spelling that Claude Code takes, and the size limit and the YAML alias rule apply. Rows: SK-07, CM-07, SK-21, SK-29, SK-30.
- [ ] **PSKL-02**: The limits and the effort of a skill reach the user's own MCP servers and the children that it starts. Rows: SK-12, SK-17, IN-12.
- [x] **PSKL-03**: A `!` command gives the text that Claude Code gives: mixed output, a file for a long output, a search with no match, and a start by the model. A user can turn these commands off. Rows: BD-11 to BD-14, BD-22, G-22.
- [x] **PSKL-04**: An `@` reference in a body reads a folder, an image, and a PDF file. Rows: BD-17, BD-18.
- [x] **PSKL-05**: `ultrathink` requests deeper reasoning in installed skill and command text without changing Pi effort. Its variable turns that off (D-CPL12-02). Rows: BD-20, BD-21.
- [x] **PSKL-06**: Discovery finds a `SKILL.md` at the plugin root, dot-named command files, and a linked skill, command, or agent whose target stays inside the plugin or its marketplace (amends SK-5 and D-14). Rows: DN-03, DN-04, DN-05, DN-06, DN-09.
- [x] **PSKL-07**: Pi lists marketplace skills natively. Preserve full descriptions and ignore Claude Code listing budgets and overrides (D-CPL16-03). Rows: DN-17, DN-18, G-23.
- [x] **PSKL-08**: Repeated identical inline command results get a short note (IN-08). Pi keeps single-skill invocation and native compaction (IN-03 and IN-09 declined under D-CPL12-03 and D-CPL12-04).
- [x] **PSKL-09**: An item with `user-invocable: false` does not show in the `/` menu (amends D-RG8-04). **[decision]** Rows: SK-09, CM-09.
- [ ] **PSKL-10**: A fork waits when background tasks are off, offers the plugin's MCP tools, ends with Claude Code's text, and can start another fork. Rows: FK-05, FK-12, FK-13, FK-14.

### Manifest and catalog (PMNF)

- [x] **PMNF-01**: The user sees a plugin's display name, description, author, links, license, keywords, category, and tags, and the entry's values win over `plugin.json`. Rows: M-03, M-05 to M-10, E-08, E-09, E-10.
- [x] **PMNF-02**: The manifest name is the prefix of a plugin's components, as in Claude Code. An installed plugin moves to the new names through a documented command. **[decision]** Rows: M-02.
- [x] **PMNF-03**: Pi ignores `engines.claude-code` (D-CPL5-06). Optional dependencies install independently. A user can decline one across resets or disable it without removing it (D-CPL5-07). Rows: M-18, M-20, Y-10.
- [x] **PMNF-04**: A catalog's own fields work, its owner included, and one bad entry does not refuse the catalog. A duplicate plugin name still does (D-PS-16). Rows: K-03, K-04, K-07 to K-11, K-13, E-05.
- [x] **PMNF-05**: A `settings.json` with no key that Claude Code honors does not make a plugin partial, and `info` names a manifest field that nothing reads. Rows: C-23, C-24.
- [x] **PMNF-06**: The `binaries` field has the effect that Claude Code gives it, once the phase finds the contract. **[decision]** Rows: C-21.
- [x] **PMNF-07**: `update` moves a plugin from git to a new commit only when the version that the plugin or its entry names has changed, as in Claude Code (D-CPL-09). A plugin that names no version moves with each commit, as today. Rows: the limits of `manifest.plugin.version` and `marketplace.entry.version`.

### Plugin sources (PSRK)

- [x] **PSRK-01**: A plugin with an `npm` source installs, updates, and uninstalls, with install scripts off (D-CPL-04). Rows: S-05.
- [x] **PSRK-02**: A plugin with an `archive` source installs from a zip file over HTTPS. The checksum is checked when the source gives one, and no entry of the file can leave the plugin's folder (D-CPL-04). Rows: S-06, E-12, E-13.
- [x] **PSRK-03**: A plugin with a `command` source installs after the user accepts the exact command, and a changed command asks again (D-CPL-04). Rows: S-07, X-06.
- [x] **PSRK-04**: A marketplace can name another catalog path, request headers, a sparse checkout, and a catalog written in the config, and `import` takes a marketplace whose source is one catalog file. Rows: S-12, S-13, S-16, S-17, S-18, S-20, G-02.
- [x] **PSRK-05**: D-CPL18-01 declines the plugin cache, seed and session folder controls. Rows: N-04, N-05, N-06, N-07, X-50, X-51.

### Plugin options (POPT)

- [x] **POPT-01**: A user sets a plugin's options in a dialog, at install, at enable, or with `configure`, and the values are kept. Rows: U-12, U-13, X-04, X-23, X-24, G-04.
- [x] **POPT-02**: A sensitive option is masked, never shown, and kept outside the shared config file. **[decision]** Rows: U-11.

### Commands and settings (PCMD)

- [x] **PCMD-01**: D-CPL20-01 keeps qualified installs and a separate marketplace add. Rows: X-02, X-07, X-08.
- [x] **PCMD-02**: D-CPL20-02 defers command-level `--json` pending comparison with Pi JSON and RPC modes. Rows: X-09, X-20, X-37.
- [x] **PCMD-03**: Ship `disable --all`, `list --enabled` and `list --disabled`. Decline stats, manage and errors. Defer data size (D-CPL20-03, D-CPL20-08, D-CPL20-09). Rows: X-14, X-19, X-21, X-43, X-44, X-45.
- [x] **PCMD-04**: D-CPL20-04 declines the author commands `init`, `validate` and `tag`. Rows: X-28, X-31, X-33, X-34.
- [x] **PCMD-05**: D-CPL20-05 keeps explicit `/reload` and `Reload now` and declines automatic reload when the panel closes. Rows: X-49.
- [x] **PCMD-06**: Keep headless autoapply opt-in, limit marketplace transfers and preserve DISABLE_UPDATES (D-CPL20-06). Rows: N-08, N-09, N-15.
- [x] **PCMD-07**: Enable and disable support user and project scopes. A trusted project can hide a user plugin without changing shared files (D-CPL20-07). Rows: the limits of `setting.key.enabledPlugins`, `cli.plugin.enable.scope`, and `cli.plugin.disable.scope`.

### MCP servers (PMCP)

- [x] **PMCP-01**: A server with `headersHelper` connects under each MCP implementation. Rows: P-12.
- [x] **PMCP-02**: Support local and HTTPS bundles, their options and legacy oauth.xaa. Reject bare paths. Defer WebSockets, keep the literal tilde refusal and accept --config for both bundle forms (D-CPL21-04, D-CPL21-11, D-CPL21-12). Rows: P-04, P-08, P-17, P-27, P-28, P-29, U-20.
- [x] **PMCP-03**: Keep the first matching launch within a plugin. Deduplication across plugins and user configurations is in the backlog under D-CPL21-13. Rows: P-30.
- [x] **PMCP-04**: Use native resource tools. Omit resource mentions and server skills (D-CPL21-10). Rows: P-39, P-41.
- [x] **PMCP-05**: Keep native timeouts and process environment rules (D-CPL21-11). Rows: N-18, N-19, N-20, N-25, P-18.
- [x] **PMCP-06**: Keep native tool controls and the warnings for unenforced plugin rules (D-CPL21-08, ANAME-07). **[closed by decision]** Rows: P-21, P-22, P-49.
- [x] **PMCP-07**: Use native call scheduling and retry rules. (D-CPL21-09) **[closed by decision]** Rows: P-35, P-54, N-24.
- [x] **PMCP-08**: Leave schema validation and conversion to the client. (D-CPL21-09) **[closed by decision]** Rows: P-51, P-52.
- [x] **PMCP-09**: Keep native output limits, file handling and image delivery. (D-CPL21-09) **[closed by decision]** Rows: P-46, P-47, P-50, N-21.
- [x] **PMCP-10**: Keep native tool discovery and server-wide loading settings. (D-CPL21-09) **[closed by decision]** Rows: P-48, N-22.
- [x] **PMCP-11**: Keep native failure reports, sign-in, retry and header expansion (D-CPL21-11). Rows: P-11, P-58, P-59.
- [x] **PMCP-12**: Keep native prompts and task negotiation (D-CPL21-10). Rows: P-36, P-40.
- [x] **PMCP-13**: Use each MCP client's native disable switch. The adapter persists a project choice and built-in MCP keeps it for the session (D-CPL21-07). Rows: G-30.
- [x] **PMCP-14**: Deliberately ignore Claude Code's user `allowedMcpServers` and `deniedMcpServers` lists (D-CPL21-07, supersedes this part of D-CPL-09). Administrator lists remain declined (D-CPL-05). Rows: `setting.key.allowedMcpServers`, `setting.key.deniedMcpServers`.

### Workflows (PWFL)

- [ ] **PWFL-01**: The user approves a workflow that the model starts, one variable and one setting turn workflows off, and one variable sets how many agents run at once. Rows: W-44, N-31, W-30, W-45, N-32, G-25.
- [ ] **PWFL-02**: The agents of a workflow run the plugin's hooks and see its skills. Rows: W-47, W-48, EV-36, W-46.
- [ ] **PWFL-03**: A workflow script can set an agent's effort, the user is told of each option that the engine ignores, and a dot-named script installs. **[decision]** Rows: W-14, W-20, W-52.
- [ ] **PWFL-04**: The model knows the installed workflows of the plugins, with their names and descriptions, before it starts one. Row of STACK.md: F-45. Rows: W-02, W-42.
- [ ] **PWFL-05**: A workflow script behaves as in Claude Code: the tool lists and the model of an agent hold, an unknown agent type is an error, `parallel()` and `pipeline()` give `null` for a failed part, and timers and each `console` call work. Rows: W-13, W-17, W-18, W-21, W-23, W-24, W-27, W-28.

### New component kinds (PKND)

- **PKND-01** (deferred to OUTSTYLE-01, D-CPL16-02). Output style selection and coding instructions. Rows: C-15, C-16, G-24.
- **PKND-02** (deferred to OUTSTYLE-01, D-CPL16-02). Forced plugin styles. Rows: C-17.
- [x] **PKND-03**: A plugin's monitors start with the session or with their skill, their output reaches the model, and they stop with the session (D-CPL-02). Rows: C-04, C-05, C-06.
- [x] **PKND-04**: With pi-mcp-adapter, a plugin channel can start a turn only after the user opts in. Both MCP implementations keep server tools and options (D-CPL-02, D-CPL23-02). Rows: C-07, C-08, C-09.

## Closed by decision

- **Declined, D-CPL-02** (themes, language servers, hooks modules): C-03, C-11, C-12, C-13, C-14, C-19, U-19, SRC-10, NT-14.
- **Deferred to a later milestone, D-CPL-03** (tools of our own, and the rows that need one): IN-04, IN-05, N-29, P-42, AT-05, AT-06, AT-07, AT-08, TN-90, EV-17, EV-18, IE-91 to IE-95, EX-23, EX-24.
- **Declined, D-CPL-05** (administrator policies, and the suggestions that work only for marketplaces that an administrator lists): E-11, G-05 to G-20, X-16.
- **Deferred, D-CPL-06** (features that Pi lacks, BACKLOG PIFEATURE-01): the 40 rows and 2 limits that PHEV-16 held. The requirement is closed by that decision and gone from the list.

## Out of Scope

| Feature | Reason |
| --- | --- |
| A change to Pi itself | D-RG-02 |
| Claude Code's `local` scope | SC-1 |
| Other plugin formats, and reading the content of `.claude/` in place | Maintainer decisions of 2026-12-13 |
| Capabilities for which a second reading finds no public interface | Only such a row is a gap (PLDG-03, D-CPL2-07). The research marked more rows as gaps, and the ledger holds none so far. A draft request goes to a companion only through the maintainer |

## Traceability

The roadmap fills this table.

| Requirement | Phase | Status |
| --- | --- | --- |
| PLDG-01 | Phase 1 | Complete |
| PLDG-02 | Phase 1 | Complete |
| PLDG-03 | Phase 2 | Complete |
| PLDG-04 | Phase 3 | Complete |
| PLDG-05 | Phase 24 | Pending |
| PLDG-06 | Phase 2 | Complete |
| PLDG-07 | Phase 24 | Pending |
| PLDG-08 | Phase 24 | Pending |
| PLDG-09 | Phase 24 | Pending |
| PLDG-10 | Phase 24 | Pending |
| PMDL-01 | Phase 4 | Complete |
| PMDL-02 | Phase 4 | Complete |
| PMDL-03 | Phase 4 | Complete |
| PMDL-04 | Phase 4 | Complete |
| PHEV-01 | Phase 9 | Complete |
| PHEV-02 | Phase 9 | Complete |
| PHEV-03 | Phase 10 | Complete |
| PHEV-04 | Phase 10 | Complete |
| PHEV-05 | Phase 10 | Declined by D-CPL10-04 |
| PHEV-06 | Phase 13 | Complete |
| PHEV-07 | Phase 12 | Complete |
| PHEV-08 | Phase 13 | Skipped by D-CPL13-02 after the display trial |
| PHEV-09 | Phase 9 | Complete |
| PHEV-10 | Phase 10 | Declined by D-CPL10-01 |
| PHEV-11 | Phase 13 | Direct local calls verified, workflow agents deferred by D-CPL13-03 |
| PHEV-12 | Phase 9 | Complete |
| PHEV-13 | Phase 13 | Complete |
| PHEV-14 | Phase 21 | Deferred by D-CPL21-04 and D-CPL21-06 |
| PHEV-15 | Phase 9 | Complete |
| PHIO-01 | Phase 8 | Complete |
| PHIO-02 | Phase 8 | Complete |
| PHIO-03 | Phase 8 | Complete |
| PHIO-04 | Phase 8 | Complete |
| PHIO-05 | Phase 9 | Complete |
| PHIO-06 | Phase 8 | Complete |
| PHIO-10 | Phase 8 | Complete |
| PHIO-07 | Phase 7 | Complete |
| PHIO-08 | Phase 9 | Complete |
| PHIO-09 | Phase 7 | Complete |
| PHIO-11 | Phase 8 | Complete |
| PHRN-01 | Phase 6 | Complete |
| PHRN-02 | Phase 6 | Complete |
| PHRN-03 | Phase 6 | Complete |
| PHRN-04 | Phase 6 | Complete |
| PHRN-05 | Phase 11 | Complete |
| PHRN-06 | Phase 5 | Complete |
| PHRN-07 | Phase 7 | Complete |
| PHRN-08 | Phase 7 | Complete |
| PHRN-09 | Phase 15 | Pending |
| PHRN-10 | Phase 6 | Complete |
| PHRN-11 | Phase 9 | Complete |
| PHRN-12 | Phase 9 | Complete |
| PHRN-13 | Phase 9 | Complete |
| PHRN-14 | Phase 9 | Complete |
| PHRN-15 | Phase 9 | Complete |
| PENF-01 | Phase 10 | Complete |
| PENF-02 | Phase 10 | Pi gap (D-CPL10-02) |
| PENF-03 | Phase 7 | Complete |
| PAGT-01 | Phase 14 | Complete |
| PAGT-02 | Phase 14 | Complete |
| PAGT-03 | Phase 14 | Complete |
| PAGT-04 | Phase 14 | Complete |
| PAGT-05 | Phase 14 | Complete |
| PAGT-06 | Phase 15 | Pending |
| PAGT-07 | Phase 16 | Complete |
| PAGT-08 | Phase 15 | Pending |
| PSKL-01 | Phase 11 | Complete |
| PSKL-02 | Phase 15 | Pending |
| PSKL-03 | Phase 12 | Complete |
| PSKL-04 | Phase 12 | Complete |
| PSKL-05 | Phase 12 | Complete |
| PSKL-06 | Phase 11 | Complete |
| PSKL-07 | Phase 16 | Complete |
| PSKL-08 | Phase 12 | Complete |
| PSKL-09 | Phase 11 | Complete |
| PSKL-10 | Phase 15 | Pending |
| PMNF-01 | Phase 5 | Complete |
| PMNF-02 | Phase 5 | Complete |
| PMNF-03 | Phase 5 | Complete |
| PMNF-04 | Phase 5 | Complete |
| PMNF-05 | Phase 5 | Complete |
| PMNF-06 | Phase 5 | Complete |
| PMNF-07 | Phase 5 | Complete |
| PSRK-01 | Phase 17 | Complete |
| PSRK-02 | Phase 17 | Complete |
| PSRK-03 | Phase 17 | Complete |
| PSRK-04 | Phase 18 | Complete |
| PSRK-05 | Phase 18 | Complete |
| POPT-01 | Phase 19 | Complete |
| POPT-02 | Phase 19 | Complete |
| PCMD-01 | Phase 20 | Complete |
| PCMD-02 | Phase 20 | Complete |
| PCMD-03 | Phase 20 | Complete |
| PCMD-04 | Phase 20 | Complete |
| PCMD-05 | Phase 20 | Complete |
| PCMD-06 | Phase 20 | Complete |
| PCMD-07 | Phase 20 | Complete |
| PMCP-01 | Phase 21 | Implemented with D-CPL21-05 |
| PMCP-02 | Phase 21 | Implemented with limits |
| PMCP-03 | Phase 21 | Complete within plugins, cross-source work deferred (D-CPL21-13) |
| PMCP-04 | Phase 21 | Native controls D-CPL21-10 |
| PMCP-05 | Phase 21 | Native controls D-CPL21-11 |
| PMCP-06 | Phase 21 | Declined by D-CPL21-08 |
| PMCP-07 | Phase 21 | Native controls D-CPL21-09 |
| PMCP-08 | Phase 21 | Native controls D-CPL21-09 |
| PMCP-09 | Phase 21 | Native controls D-CPL21-09 |
| PMCP-10 | Phase 21 | Native controls D-CPL21-09 |
| PMCP-11 | Phase 21 | Native controls D-CPL21-11 |
| PMCP-12 | Phase 21 | Native controls D-CPL21-10 |
| PMCP-13 | Phase 21 | Native controls with limits |
| PMCP-14 | Phase 21 | Declined by D-CPL21-07 |
| PWFL-01 | Phase 22 | Pending |
| PWFL-02 | Phase 22 | Pending |
| PWFL-03 | Phase 22 | Pending |
| PWFL-04 | Phase 22 | Pending |
| PWFL-05 | Phase 22 | Pending |
| PKND-01 | OUTSTYLE-01 | Deferred |
| PKND-02 | OUTSTYLE-01 | Deferred |
| PKND-03 | Phase 23 | Complete |
| PKND-04 | Phase 23 | Complete |
