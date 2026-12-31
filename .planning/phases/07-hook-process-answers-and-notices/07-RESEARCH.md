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
- A wrapper recorded its option followed by a single argument containing both shell commands. Exec kept a literal argument beginning with a dash. The PowerShell stand-in recorded a noninteractive, no-profile invocation with an execution policy override and an exit-2 check. PLDG-09 leaves the override for a separate decision. See the [Windows hook rules](https://code.claude.com/docs/en/hooks#failed-hooks-on-windows-without-git-bash) and Windows item 156.
- The [subprocess scrub](https://code.claude.com/docs/en/env-vars#what-the-subprocess-environment-scrub-removes) removed test cloud credentials, config paths, SSH_AUTH_SOCK, NPM_TOKEN and URLs with passwords. It kept the test GitHub token and proxy settings, and removed user information from registry URLs. D-CPL7-01 identifies Pi's own login variable.
- A valid Stop answer on UserPromptSubmit reported a mismatched event. With a top-level block, the prompt drop log kept its reason and system message. A schema failure prevented the top-level block from applying. A string reason made a line count as an answer in a stream of JSON objects. A numeric reason alone did not.
