/**
 * The `GitCommandError` a catalog fixture shows: one failed system git
 * command, with git's exit code, git's stderr, and the remote the command
 * reached (D-SG-31, D-SG-32). The cause line of a fixture row renders the
 * error's typed line, the remedy of its class, and `git printed: <output>`,
 * as the product renders a real failure.
 *
 * Each fixture passes the stderr that system git prints for its answer, with
 * `example` hosts or `gitlab.com` only and no credential. `gitHub` follows
 * the product's own fold (`gitHubAddressOf`, D-SG-23) unless the fixture
 * states it.
 */
import {
  GitCommandError,
  type GitFailure,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { gitHubAddressOf } from "../../../extensions/pi-claude-marketplace/shared/github-base-url.ts";

/** The command facts of one fixture failure. */
export interface FixtureGitCommand {
  readonly operation: string;
  readonly exitCode: number;
  readonly stderr: string;
  readonly url: string;
  readonly gitHub?: boolean;
}

/** Builds the error system git gives for `command`, with `options.cause` as its next link. */
export function fixtureGitFailure(
  failure: GitFailure,
  command: FixtureGitCommand,
  options?: ErrorOptions,
): GitCommandError {
  const gitHub = command.gitHub ?? gitHubAddressOf(command.url) !== undefined;
  return new GitCommandError(
    failure,
    {
      operation: command.operation,
      exitCode: command.exitCode,
      stderr: command.stderr,
      remote: { url: command.url, gitHub },
    },
    options,
  );
}

/**
 * The `network` failure of `operation` when the connection to the host of
 * `url` is refused, with the line system git prints for it.
 */
export function connectionRefused(operation: string, url: string): GitCommandError {
  const host = new URL(url).hostname;
  return fixtureGitFailure(
    { kind: "network" },
    {
      operation,
      exitCode: 128,
      stderr: `fatal: unable to access '${url}/': Failed to connect to ${host} port 443 after 0 ms: Couldn't connect to server`,
      url,
    },
  );
}
