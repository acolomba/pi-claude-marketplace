# Hook data flow

dispatch-exec and async-rewake/registry share planSpawn and prepareHookEnv. Keep argument arrays separate from shell strings. The timer ladder signals the process group. Use its cancellation path on close. The wire protocol supplies HookExecResult to endedResult and onFailureBlock. Dispatch owns the notice and hook-labels formats its detail.
