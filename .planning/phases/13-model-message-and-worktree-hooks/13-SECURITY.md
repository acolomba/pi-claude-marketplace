# Phase 13 security review

| Risk | Control and evidence |
| --- | --- |
| Model refusal changes unrelated Pi state | Use Pi's setModel for the live session and suppress the nested callback. The trial used isolated settings and fake providers. Pi itself saves the selected default before delivery. D-CPL13-01 leaves that setting alone. |
| A command or skill observes the wrong session | Router and model tests cover superseded choices and session changes. Active skill scenarios check dormant siblings and the absence of plugin data. |
| A directory changes agent identity or machine placement | Resolve the same installed local agent at source and destination after the hook answers. A source pin added during dispatch failed the new test before the fix. The event-router pair passed with full direct coverage after the fix. |
| A hook selects an inaccessible directory or escapes through a project link | Require a usable directory and apply project path checks to in-project targets. Hook-owned external directories remain possible. The bridge never creates or deletes the supplied directory. |
| An unsuccessful guard disappears | Exercise a second RPC selection and a second direct launch after an invalid path. Keep the guard available when approval or placement fails. |
| An observer controls the launch | Use the actual background transition when the command opts in on stdout. Unit cases cover a lone observer and one paired with a synchronous creator. |

The implementation introduces no new network permission, settings writer, workflow callback or message renderer. A separate process can still change the filesystem between the final lookup and the companion's own launch.
