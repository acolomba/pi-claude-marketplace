# Hook probes

2026-12-30, Claude Code 2.1.358 on Linux. Each test used unshare -rn, a fresh temporary HOME and cwd, a dummy key, a loopback endpoint and no ambient config. The command was
`timeout 25 claude -p hello --settings "$HOME/settings.json" --verbose --output-format stream-json --include-hook-events --debug-file "$HOME/log"`.
One UserPromptSubmit command hook had timeout 1 and onFailure block.

- printf '%s\n' '{"x":1}' '{"y":2}' gave success and both lines, then CLI status 1 at the unreachable API.
- Replacing the second argument with '{"decision":"block"}' gave error for invalid JSON, a dropped prompt and CLI status 0.
- sleep 5 gave cancelled, debug text "timed out after 1000ms", a dropped prompt and CLI status 0.

Use the ledger links and the installed executable to check each remaining boundary during implementation.

The terminal study used a private tmux server (125 by 36), temporary project and HOME, unshare -rn, a dummy key and no inherited credentials. Claude Code 2.1.358 on 2026-12-30 showed `UserPromptSubmit hook [sleep 5] timed out after 1s` followed by `Its output was discarded. Raise the hook's "timeout" to allow more time.` in a run with the default failure policy. Its heading and that of a command exiting 1 had color 211. A command exiting 2 blocked the prompt in color 220. A loopback-only model stub returning Done. twice and a Stop command `echo try-again >&2; exit 2` with CLAUDE_CODE_STOP_HOOK_BLOCK_CAP=1 produced two yellow warnings headed `Stop hook reported a problem` with the command and stderr, then an override. The study stopped the disposable sessions after capture. The mapping to error and warning is based on those observations.

## Checks against the installed CLI

All probes below used the isolated Linux environment above on 2026-12-30.

- A second UserPromptSubmit hook slept one second while the first printed an async line with a 100 ms timeout, trapped termination and wrote markers on each side of a 700 ms wait. The CLI logged a 100 ms registration and both markers appeared. It also registered 1 and 10,000 as milliseconds, and null as 15,000 ms. The probe confirms the unit and default. It does not establish the exact moment Claude Code terminates the child. Pi starts termination at the requested deadline under the phase goal.
- A wrapper recorded its option followed by a single argument containing both shell commands. Exec kept a literal argument beginning with a dash. The PowerShell stand-in recorded a noninteractive, no-profile invocation with an execution policy override and an exit-2 check. The maintainer resolved the policy question in D-CPL7-05 on 2026-12-31. See the [Windows hook rules](https://code.claude.com/docs/en/hooks#failed-hooks-on-windows-without-git-bash) and Windows item 156.
- The [subprocess scrub](https://code.claude.com/docs/en/env-vars#what-the-subprocess-environment-scrub-removes) removed test cloud credentials, config paths, SSH_AUTH_SOCK, NPM_TOKEN and URLs with passwords. It kept the test GitHub token and proxy settings, and removed user information from registry URLs. D-CPL7-01 identifies Pi's own login variable.
- A valid Stop answer on UserPromptSubmit reported a mismatched event. With a top-level block, the prompt drop log kept its reason and system message. A schema failure prevented the top-level block from applying. A string reason made a line count as an answer in a stream of JSON objects. A numeric reason alone did not.

## PowerShell policy and live checks on 2026-12-31

An isolated Claude Code 2.1.358 UserPromptSubmit hook on Linux invoked a pwsh argument recorder. The default, 0 and false supplied `-ExecutionPolicy Bypass` before `-Command`. The values 1, true, TRUE, yes and on omitted the pair. The [Claude Code variable reference](https://code.claude.com/docs/en/env-vars#variables) describes the process scope.

Homebrew PowerShell 7.7.1 on Fedora ran nine checks with each policy choice. Both runs reported Unrestricted. The checks covered a real script path with spaces and an apostrophe, environment substitution, native exit 2, quoted strings and the generated fallback guard. For the fallback tests the Windows launcher supplied the arguments and Linux pwsh executed them. The guard returned 127 for a quoted path, 1 for a native exit 5 and 2 for a native exit 2. Four temporary Pi cases ran real PowerShell without the stand-ins. Both hook policy modes, skill context and slash-command context passed. These checks establish script behavior on Linux. [Microsoft documents enforcement only on Windows](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_execution_policies).

## First-line async lifetime

On 2026-12-31, the installed Claude Code 2.1.358 on Linux ran with only loopback in a fresh network namespace (`unshare -rn`), a temporary HOME, config and project, a dummy key and a local model stub that answered "Done." The print runs used
`claude -p --input-format stream-json --output-format stream-json --include-hook-events --verbose --settings "$HOME/settings.json" --debug-file "$HOME/log"`.

Eight UserPromptSubmit commands each used `exec python3` to print and flush `{"async":true}` with an optional `asyncTimeout` on line one. Each recorded its PID, monotonic start, 50 ms heartbeats, signals and natural completion. One logged and ignored SIGTERM. Repeat invocations exited immediately. The observer checked the original PIDs in /proc. Debug logs confirmed the registrations below.

| Registered asyncTimeout (ms) | Command timeout (seconds) |
| --- | --- |
| 100 | 3, 9, 9 (ignores SIGTERM), 180 |
| 2,000 | 180 |
| 15,000 (field omitted) | 180 |
| 150,000 | 5, 180 |

- All eight finished naturally after 70 seconds with a parallel synchronous hook holding the first prompt open for 71 seconds. All eight also finished naturally after 75 seconds with stdin open, both idle and with another prompt every four seconds (19 turns).
- Separate runs printed a unique marker in each final system message and additional context after three or 22 seconds. The stub saw all eight markers in the next model request at four or 24 seconds respectively. In the 22-second run the requests through 20 seconds had none. Both runs exited 0.
- Closing stdin six seconds after the first hook started caused all eight to record SIGTERM at ages 6.058 to 6.093 seconds. The hook ignoring SIGTERM disappeared at age 7.48 seconds. The observer could not identify its final signal. The CLI exited 0.
- In a private tmux terminal, `claude --debug-file "$HOME/log"` ran two hooks with registrations of 100 and 15,000 ms and command timeouts of three and six seconds respectively. After a successful prompt, the harness submitted `/exit` at about 20 seconds. The terminal session was gone five seconds later. Both hooks recorded natural completion at age 45 seconds without a trapped signal.
- With stdin held open for 185 seconds, all eight outlived both configured limits. Closing stdin triggered SIGTERM at ages 185.215 to 185.411 seconds. The hook ignoring it disappeared at 186.598 seconds. The CLI exited 0.

- In a separate run, the stub held the first response for 18 seconds. Six of eight registrations expired before the model returned `end_turn` (100 ms, two seconds and the 15-second default). All eight hooks were still alive at the CLI result, completed naturally at 22 seconds and supplied markers to the next model request at 25 seconds. The CLI exited 0.

These observations establish print teardown as a trigger. They leave open whether a longer independent timer exists. Under D-CPL7-06 Pi lets these commands run and delivers their late results. See ASYNCTIMEOUT-01. The probes cover commands that opt into async on stdout only.
