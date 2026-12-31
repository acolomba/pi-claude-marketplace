# API Coverage -- Pi's virtual models

> Full coverage by default. Opt-outs are explicit, reasoned decisions.

Plan 04-04 uses a part of Pi's extension API that this extension did not use before: the virtual models of `@earendil-works/pi-coding-agent` 1.11.0 (`docs/virtual-models.md`, `dist/core/virtual-models.d.ts`). The phase uses no service and no other new API. pi-subagents and the workflow engine only start agents on these models.

| capability | decision | reason |
| --- | --- | --- |
| `pi.registerVirtualModel(definition)` | INTEGRATE | |
| `provider` and `id` of a definition | INTEGRATE | |
| `name` of a definition | INTEGRATE | |
| `thinkingLevels` of a definition | INTEGRATE | |
| `route` that returns a real model and a thinking level | INTEGRATE | |
| `request.reason` | INTEGRATE | |
| `request.previous` and `request.failed` | INTEGRATE | |
| `ctx.model`, `ctx.modelRegistry`, and `ctx.sessionManager` in `route` | INTEGRATE | |
| An error that `route` throws | INTEGRATE | |
| Readers of `ctx.model` and `model_select` that see a virtual model | INTEGRATE | |
| `contextWindow` and `maxTokens` of a definition | OPT-OUT | Pi takes the limits of the real model that answers, so a fixed number here could only be wrong |
| `input` of a definition | OPT-OUT | The default of text and images fits, and Pi gives a placeholder to a real model without images |
| `request.messages` | OPT-OUT | The name in the agent's file decides, never the text of the conversation |
| `request.signal` | OPT-OUT | The route is worked out in the process, with no request and no wait |
| `request.state` and the `state` of an answer | OPT-OUT | `request.previous` and `request.failed` already keep the model of a run |
| `pi.unregisterVirtualModel(provider, id)` | OPT-OUT | A reload builds the list again from the installed agents, so an id that nobody needs goes then |
| A virtual model under a provider that has real models | OPT-OUT | An own provider says where the model comes from and hides no real model (D-CPL4-09) |
| A route that asks another model, such as `ctx.modelRegistry.classify` | OPT-OUT | It would cost money and time, and Claude Code picks the model by its name |
| `modelRuntime.registerVirtualModel` for a program that holds Pi | OPT-OUT | An extension has `pi.registerVirtualModel` |
| A session that is resumed while it was on a virtual model | OPT-OUT | Pi restores the model before our registration at `session_start`, and then goes on with the real model that answered last |
