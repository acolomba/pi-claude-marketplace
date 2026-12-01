# Git authentication

How the extension authenticates the git commands that clone and fetch marketplaces and plugins, and the environment variables that change how it runs git.

To clone a private repository, git uses the credentials that your machine already has, as in Claude Code. For an ssh address, git uses your ssh key or your ssh agent. For an `https://` address, git uses a git credential helper, a program that stores passwords and tokens for git. To set up a credential helper, use one of these methods:

- For GitHub, run `gh auth login`, then run `gh auth setup-git`.
- For GitLab, run `glab auth setup-git`.
- For any host, install [Git Credential Manager](https://github.com/git-ecosystem/git-credential-manager).

The extension never asks you to sign in. It reads no token from an environment variable such as `GITHUB_TOKEN`.

## Environment variables

These environment variables change how the extension runs git:

- `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS`: the time limit of each git command, in milliseconds. Use a whole number above 0. A number above 2147483647 counts as 2147483647. Any other value keeps the default of 120000.
- `CLAUDE_CODE_PLUGIN_PREFER_HTTPS`: with `1`, `true`, `yes`, or `on`, a GitHub `owner/repo` source and every GitHub tag read use HTTPS, with no ssh test. A source that you write as an SSH address stays as written.
- `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE`: with `1`, `true`, `yes`, or `on`, a marketplace update that cannot reach its remote keeps the current copy and shows a warning, instead of failing.
- `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`: an `https://` base URL that every GitHub address goes to, SSH addresses included. It cannot hold a user name, a password, a query, a fragment, or `=`. An empty value counts as unset. A base that breaks these rules fails the command that reads it. While it is set, the extension runs no ssh test and makes no SSH attempt.
- `PI_CLAUDE_MARKETPLACE_DEBUG`: with `1`, the extension writes a debug log to standard error. The log names each git command that failed, and no line shows a password or a token.
- `GIT_ALLOW_PROTOCOL`: the list of protocols that git may use, with each name separated by `:`. A name must match exactly. The extension blocks each of `https`, `http`, `ssh`, and `file` that your list leaves out.
- `GIT_SSH_COMMAND` and `GIT_SSH`: your own ssh command. When you set either one, a plugin from a GitHub `owner/repo` source clones over SSH, with no ssh test. `CLAUDE_CODE_PLUGIN_PREFER_HTTPS` and `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` take priority over them.
