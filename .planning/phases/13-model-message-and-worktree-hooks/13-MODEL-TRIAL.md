# PHEV-06 trial of PreModelSwitch on Pi 1.11.0

**A refusal can restore the session model. An explicit save still changes the default.** This leaves the saved-default part of Phase 13 criterion 1 open for explicit saves. The trial simulates a refusal in a real Pi extension callback. It does not exercise a plugin script, confirmation UI or reason delivery.

## Observations

On 2027-01-01 on Marbles, Node v26.13.1, installed `@earendil-works/pi-coding-agent` 1.11.0, branch `features/gaps17`, source revision `9deb887c00a3aec747af0388968572620d11aab9`. All seven cases passed their assertions offline (exit 0). No prompt or provider request was made.

A is Sonnet 4.6, B is Opus 5 and C is Haiku 4.5, all Anthropic. D is OpenAI GPT-4o with no configured credential. Each case starts with C saved on disk independently of the session. History shows the session branch's `model_change` entries, including the initial model. The settings column comes from reading `settings.json` after `SettingsManager.flush()`.

| SDK action | Callback order | Return from pi.setModel | Final session | Saved default | History |
| --- | --- | --- | --- | --- | --- |
| Set B | set AB, set BA | true | A | C | ABA |
| Cycle to B | cycle AB, set BA | true | A | C | ABA |
| Set B and persist | set AB, set BA | true | A | B | ABA |
| Cycle to B and persist | cycle AB, set BA | true | A | B | ABA |
| Save current A | none | — | A | A | AA |
| Allow set B | set AB | — | B | C | AB |
| Set B from D | set DB | false | B | C | DB |

During the first callback, `ctx.model` is already B. The API reports default B on an explicit save and C on a session-only switch. The reverse call emits a nested `set` inside the outer handler. The existing `createOwnModelSwitches` mark identified only the reverse selection and was clear after the call. A second extension registered after the handler saw target A with live A first, then target B with live A. Both cycles returned B to the caller despite live A. Other extensions and Pi's own status messages can therefore still refer to B.

## Contract and limits

- **Claude Code.** The [hooks reference](https://code.claude.com/docs/en/hooks#premodelswitch) as pinned in the repository's [2.1.358 event ledger](../../../docs/parity/hook-events.md), [decision rows](../../../docs/parity/hook-output.md) and [exit rules](../../../docs/parity/hook-running.md) places the decision before the switch. Deny or exit 2 prevents it. An ask requires confirmation. On 2027-01-01 I also inspected the embedded PreModelSwitch schema in the older installed `~/.local/share/claude/versions/2.1.332` with `LC_ALL=C grep -aoE 'hookEventName:P\("PreModelSwitch"\),permissionDecision:.{0,400}'`. It distinguishes allow, deny and ask and specifies refusal for headless ask. High confidence in the decision contract. The older binary alone cannot establish every 2.1.358 behavior. There is no known Claude Code contract for Pi's separate default-save action.
- **Pi.** Under `node_modules/@earendil-works/pi-coding-agent/dist/`, `core/agent-session.js:2188–2292,3000–3005` applies the selection, records history, optionally saves the default and only then emits. Equal models skip emission. `core/extensions/types.d.ts:936–941,1295,1377–1389` exposes no veto, persistence flag, former default or default setter. `pi.setModel` changes only the session and can return false. The former session model cannot stand in for the former default, as A and C demonstrate. High confidence for this installed version.
- **Entry points.** `modes/interactive/interactive-mode.js:3983–3994,4605–4609,4733–4756` uses ordinary cycling, session-only exact selection and two picker paths including save as default. `modes/rpc/rpc-mode.js:391–395` uses session-only set and cycle. These are source observations. The trial exercised the SDK paths directly. Persistent cycle is an SDK case. The event alone cannot distinguish command, picker and SDK selection.

## Options

1. Support rollback for ordinary switches and disclose the Pi limitation on explicit saves. Mark the reverse switch through `finally`, suppress this bridge's pre and post handlers on the marked event, and skip post on a successful refusal. Recheck the current selection before reversing so a late answer cannot overwrite a newer choice. Report the refusal reason and any failed restoration accurately. Never promise that an explicit save was reversed. This is the closest observed native behavior and still needs a decision on the criterion.
2. Keep PHEV-06 open if the saved-default guarantee must include explicit saves. The installed extension API cannot meet that guarantee. Editing global Pi settings would exceed this project's allowed write roots and could overwrite independent changes.

## Reproduction

From the repository root on Linux with the installed dependencies, save the JavaScript block below as `tmp/model-trial.mjs`, then run this in Bash. The temporary home and the per-case settings directories are disposable.

```bash
set -eu
home=$(mktemp -d "$PWD/tmp/model-trial-home-XXXXXXXX")
trap 'rm -r -- "$home"' EXIT
env -i PATH="$PATH" HOME="$home" PI_CODING_AGENT_DIR="$home/agent" \
  ANTHROPIC_API_KEY=offline PI_OFFLINE=1 timeout 30s unshare -rn node tmp/model-trial.mjs
```

```js
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import {
  createAgentSession,
  DefaultResourceLoader,
  ModelRuntime,
  SettingsManager,
  SessionManager,
} from "@earendil-works/pi-coding-agent";
import { createOwnModelSwitches } from "../extensions/pi-claude-marketplace/shared/own-model-switch.ts";

assert.equal(dirname(process.env.HOME), resolve("tmp"));
assert.equal(process.env.PI_CODING_AGENT_DIR, join(process.env.HOME, "agent"));
const runtime = await ModelRuntime.create();
const [a, b, c] = ["claude-sonnet-4-6", "claude-opus-5", "claude-haiku-4-5"].map((id) =>
  runtime.getModel("anthropic", id),
);
assert.ok(a && b && c);
const d = runtime.getModel("openai", "gpt-4o");
assert.ok(d && !runtime.hasConfiguredAuth(d.provider));
const tag = (model) => [null, a, b, c, d].findIndex((candidate) => candidate?.id === model?.id);
const label = (model) => "-ABCD"[tag(model)];
for (const action of ["set", "cycle", "save", "save-cycle", "same-save", "allow", "no-auth"]) {
  const cwd = mkdtempSync(join(process.env.HOME, "model-trial-"));
  const agentDir = join(cwd, "agent");
  const settingsManager = SettingsManager.create(cwd, agentDir);
  settingsManager.setDefaultModelAndProvider(c.provider, c.id);
  await settingsManager.flush();
  const disk = () => {
    const { defaultProvider, defaultModel } = JSON.parse(
      readFileSync(join(agentDir, "settings.json"), "utf8"),
    );
    assert.equal(defaultProvider, "anthropic");
    return label({ id: defaultModel });
  };
  assert.equal(disk(), "C");
  const marks = createOwnModelSwitches();
  const events = [];
  const results = [];
  const observer = [];
  const factory = (pi) => {
    pi.on("model_select", async (event, ctx) => {
      const own = marks.isOwn(event.model);
      events.push([
        event.source,
        label(event.previousModel) + label(event.model),
        label(ctx.model),
        label({ id: pi.getSettings().defaultModel }),
        own,
      ]);
      if (own || action === "allow" || events.length > 2) return;
      marks.begin(event.previousModel);
      try {
        results.push(await pi.setModel(event.previousModel));
      } finally {
        marks.end(event.previousModel);
      }
    });
  };
  const audit = (pi) => {
    pi.on("model_select", (event, ctx) => {
      observer.push(label(event.model) + label(ctx.model));
    });
  };
  const resourceLoader = new DefaultResourceLoader({
    cwd,
    agentDir,
    settingsManager,
    noExtensions: true,
    noSkills: true,
    noPromptTemplates: true,
    noThemes: true,
    extensionFactories: [factory, audit],
  });
  await resourceLoader.reload();
  const sessionManager = SessionManager.inMemory(cwd);
  const { session } = await createAgentSession({
    cwd,
    agentDir,
    settingsManager,
    sessionManager,
    resourceLoader,
    modelRuntime: runtime,
    model: action === "no-auth" ? d : a,
    scopedModels: [{ model: a }, { model: b }],
    noTools: "all",
  });
  try {
    await session.bindExtensions({
      onError: (error) => process.stderr.write(JSON.stringify(error)),
    });
    const persist = action.includes("save");
    const result = action.includes("cycle")
      ? await session.cycleModel("forward", { persist })
      : await session.setModel(action === "same-save" ? a : b, { persist });
    await settingsManager.flush();
    const history = sessionManager
      .getBranch()
      .filter((entry) => entry.type === "model_change")
      .map((entry) => label({ id: entry.modelId }))
      .join("");
    const live = label(session.model);
    const saved = disk();
    process.stdout.write(
      JSON.stringify({
        action,
        events,
        results,
        live,
        saved,
        history,
        cycleResult: label(result?.model),
        observer,
      }) + "\n",
    );
    const refused = action !== "allow" && action !== "same-save" && action !== "no-auth";
    assert.equal(live, action === "allow" || action === "no-auth" ? "B" : "A");
    assert.equal(saved, action === "same-save" ? "A" : persist ? "B" : "C");
    assert.deepEqual(results, refused ? [true] : action === "no-auth" ? [false] : []);
    assert.deepEqual(
      events.map((event) => event[4]),
      refused ? [false, true] : action === "same-save" ? [] : [false],
    );
    assert.equal(marks.isOwn(a), false);
    if (refused) {
      assert.deepEqual(observer, ["AA", "BA"]);
      assert.equal(history, "ABA");
      assert.deepEqual(events, [
        [action.includes("cycle") ? "cycle" : "set", "AB", "B", saved, false],
        ["set", "BA", "A", saved, true],
      ]);
      if (action.includes("cycle")) assert.equal(label(result.model), "B");
    }
  } finally {
    session.dispose();
    rmSync(cwd, { recursive: true });
  }
}
```

## Follow-up with the extension's handler

After review, the same seven SDK actions ran offline on Node 24.15.0 with Pi 1.11.0. This time the Pi factory registered the real `modelSelectHandlerFor` with both model buckets and the shared switch mark. The executor returned a block with reason “Session budget” except on allow. The test used `SettingsManager.inMemory` with default C and did not write Pi settings. A second extension observed the nested selections. All assertions passed.

- Set and cycle both ended at A with default C. With explicit persistence, both ended at A with default B. Each of these four refusals ran the pre hook exactly once and skipped the post hook.
- Saving A again emitted no selection. Allowing B ran both hooks in order. The unavailable former model case left B active, and the post hook ran for B.
- This checks the bridge against the real SDK. The plugin scenarios cover the command protocol and visible notices separately.
