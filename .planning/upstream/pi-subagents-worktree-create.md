# Let an extension supply a working directory at child launch

Local draft for pi-subagents 0.91.0. Nothing sent.

## What the user sees

A Claude plugin can create an isolated folder in place of a git worktree. A direct Pi tool call can carry a different working directory, but a workflow child keeps the directory selected before the launch offer. See the [launch trials](../phases/13-model-message-and-worktree-hooks/13-WORKTREE-TRIAL.md).

## Reproduction

Start a workflow with a local child in an existing project. At the child's `subagent_launch` offer, replace `cwd` with a different existing folder that contains a marker. Ask the child to print its working directory and read the marker. It reports the original project and cannot read the marker. A refusal at the same point stops the child.

## Requested behavior

Offer a callback for each local worktree after resolving placement, permissions and agent defaults, before running git. The extension can decline to handle the request, supply an existing directory or refuse the launch with a reason. In the second case, leave setup and cleanup to the provider. Preserve the child's normal permissions and make the chosen directory visible to checks that depend on it. Cover foreground and background launches, scripts and task arrays. A resumed child keeps the original directory.
