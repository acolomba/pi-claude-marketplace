# Compatibility

Claude Code 2.1.358 installed locally matches the ledger. High confidence from plugin help.
Install takes a bare name or marketplace selector. Disable accepts --all, except default built-ins.
List --data-size requires --json. Enable and disable select an installation scope.
Init writes ~/.claude/skills, tag creates a Git ref and can push, validate includes directory review checks.
The local binary describes a headless synchronous wait before init. Pi already awaits autoapply at discovery.
N-15 already has passing scenarios for background versus explicit updates. See parity/settings-and-variables.json.

## Compatibility evidence

The [install guide](https://code.claude.com/docs/en/plugins/install#install-from-a-git-address) describes a repository with one plugin and a repository with several. In an isolated 2.1.358 session with Git redirected to a local fixture, the terminal install reported a missing marketplace. Marketplace add accepted the repository with a catalog and refused plugin.json alone. The implementation therefore requires a catalog and leaves the repository-only case open.

The [CLI reference](https://code.claude.com/docs/en/plugins/cli-reference#plugin-enable) describes scope precedence. A disposable local installation showed that install JSON is an object, list JSON an array and list with available plugins an object with two arrays. The CLI rejected an enabled filter and rejected an explicit scope with bulk disable. The in-session list has separate filters.

The [environment variables](https://code.claude.com/docs/en/env-vars) describe waiting in a headless session. Pi awaits autoapply already. The timeout here covers marketplace acquisition. It cannot force arbitrary plugin operations to finish by the deadline.
