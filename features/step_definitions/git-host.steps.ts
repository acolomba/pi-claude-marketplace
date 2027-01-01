/**
 * @fileoverview Steps about the https git host that serves the repositories
 * of git marketplaces and git plugins, and the catalog files of hosted
 * marketplaces: arming one repository or catalog to fail, to redirect, to
 * refuse fetches by SHA, or to require a credential, serving a catalog of a
 * given size, letting it serve again, the GitHub base address pi runs with, a
 * pi with no git on its path, a pi with upstream's git timeout or keep
 * variable, the credential a user stores for the host or for github.com, the
 * credentials the user's git credential store holds after a command, and
 * the requests the host receives, with a check that no path or header of
 * them carries a secret. A step names a repository
 * through the `git repository` parameter type, by the marketplace or the
 * plugin it serves; a hosted marketplace names the directory its catalog is
 * served under. Every arm is released with its scenario (HOST-03).
 *
 * A pi without the GitHub base override starts with the GitHub redirect,
 * which sends its github.com requests to the git host and refuses and logs
 * every other request, and with a CONNECT proxy that tunnels its git's
 * `github.com:443` connections to the git host and refuses every other host.
 * A step states the requests the redirect routed or refused (D-BG-01,
 * 03-SECURITY F-5). Such a pi may also start with upstream, ssh, or token
 * variables of the user's shell (D-SG-18, D-SG-24, SG-AUTH-01).
 */

import assert from "node:assert/strict";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { startGitHubConnectProxy } from "../lib/github-redirect/connect-proxy.ts";
import {
  GITHUB_REDIRECT_EXTENSION,
  GITHUB_REDIRECT_LOG,
  readRedirectLog,
  writeRedirectConfig,
} from "../lib/github-redirect/extension.ts";
import { runFailingGit, runGit } from "../lib/hermetic-git.ts";
import { armedStatus } from "../lib/https-git-host/server.ts";
import { expandTokens } from "../lib/run-tokens.ts";
import { harnessDirectory } from "../lib/turn-records.ts";
import {
  readUserGitProgramRuns,
  removeUserGitProgram,
  writeUserGitProgram,
} from "../lib/user-git-programs.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../support/world.ts";

import type { GitHostArm } from "../lib/https-git-host/server.ts";
import type { UserGitCredential, UserGitProgramKind } from "../lib/user-git-programs.ts";
import type { GitRepositoryReference } from "../support/git-repository.ts";
import type { ProfilePiVariables, ScenarioWorld } from "../support/world.ts";

interface ServedRepository {
  readonly owner: string;
  readonly directory: string;
}

/** Returns the owner and directory the git host serves `reference` under. */
function servedRepository(
  world: ScenarioWorld,
  reference: GitRepositoryReference,
): ServedRepository {
  if (reference.subject === "plugin") {
    const repository = world.gitRepositoryServing(reference.name);
    return { owner: repository.owner, directory: repository.name };
  }

  const published = world.requirePublished(reference.name);
  if (published.kind === "url" || published.kind === "github") {
    return { owner: published.owner, directory: published.repository };
  }

  if (published.kind === "hosted") {
    return { owner: published.owner, directory: published.directory };
  }

  assert.fail(`the marketplace ${reference.name} is not published on the git host`);
}

const CREDENTIAL_STORE_CONFIG = "[credential]\n\thelper = store\n";

/**
 * Writes the sandbox HOME's git config, which Pi's git reads through its
 * global config (DRV-03), so git keeps credentials in its credential store,
 * and registers its removal. Returns the path of the config.
 */
async function useCredentialStore(world: ScenarioWorld): Promise<string> {
  const config = path.join(world.tokens.home, ".gitconfig");
  await writeFile(config, CREDENTIAL_STORE_CONFIG, { flag: "wx" });
  world.onRelease(() => rm(config, { force: true }));
  return config;
}

/** Returns the text of `file`, or undefined when there is no such file. */
async function readOptionalText(file: string): Promise<string | undefined> {
  try {
    return await readFile(file, "utf8");
  } catch (error: unknown) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return undefined;
    }

    throw error;
  }
}

/**
 * Arms the repository `reference` names to fail as `arm`, and registers a
 * release that disarms it, so the arm never outlives the scenario. The release
 * ignores whether the repository was still armed: a scenario may have let it
 * serve again.
 */
async function armRepository(
  world: ScenarioWorld,
  reference: GitRepositoryReference,
  arm: GitHostArm,
): Promise<void> {
  const { owner, directory } = servedRepository(world, reference);
  const { gitHost } = world;
  await gitHost.arm(directory, arm, owner);
  world.onRelease(() => {
    gitHost.disarm(directory, owner);
  });
}

/**
 * Disarms the repository `reference` names, so the git host serves it again,
 * and fails when the host had not armed it.
 */
function disarmRepository(world: ScenarioWorld, reference: GitRepositoryReference): void {
  const { owner, directory } = servedRepository(world, reference);
  assert.strictEqual(
    world.gitHost.disarm(directory, owner),
    true,
    `the git host has not armed the repository ${owner}/${directory}.git`,
  );
}

Given(
  "the git host answers {int} for the {git repository}",
  async function (
    this: ScenarioWorld,
    status: number,
    reference: GitRepositoryReference,
  ): Promise<void> {
    await armRepository(this, reference, { kind: "status", status: armedStatus(status) });
  },
);

/**
 * The words that this machine's git prints after `fatal: unable to access
 * '<url>': ` when the git host drops the connection to `url`. They come from
 * the libcurl that git links and its TLS library, so they differ between git
 * builds, and the step reads them back by making the same request.
 */
async function droppedConnectionWords(world: ScenarioWorld, url: string): Promise<string> {
  const { gitHost } = world;
  const stderr = await runFailingGit(
    gitHost.gitHome,
    gitHost.gitHome,
    { GIT_SSL_CAINFO: gitHost.certificatePath },
    "ls-remote",
    url,
  );
  const prefix = `fatal: unable to access '${url}/': `;
  const line = stderr.split("\n").find((printed) => printed.startsWith(prefix));
  assert.ok(line !== undefined, `git printed no dropped connection line: ${stderr}`);
  const words = line.slice(prefix.length);
  assert.notStrictEqual(words, "", "git named no reason for the dropped connection");
  return words;
}

// D-SG-32: a dropped connection's line comes from the libcurl and TLS library
// that git links, so a result shows it as `{dropped connection error}`. The
// step records it from the same request; a hosted catalog is read without
// git, so its arm records nothing.
Given(
  "the git host drops the connection for the {git repository}",
  async function (this: ScenarioWorld, reference: GitRepositoryReference): Promise<void> {
    await armRepository(this, reference, { kind: "drop" });
    if (
      reference.subject === "marketplace" &&
      this.requirePublished(reference.name).kind === "hosted"
    ) {
      return;
    }

    const { owner, directory } = servedRepository(this, reference);
    const url = `https://${this.tokens.gitHost}/${owner}/${directory}.git`;
    this.recordErrorMessage("{dropped connection error}", await droppedConnectionWords(this, url));
  },
);

Given(
  "the git host holds the response body for the {git repository}",
  async function (this: ScenarioWorld, reference: GitRepositoryReference): Promise<void> {
    await armRepository(this, reference, { kind: "hold-git-body" });
  },
);

Given(
  "the git host sends an invalid response for the {git repository}",
  async function (this: ScenarioWorld, reference: GitRepositoryReference): Promise<void> {
    await armRepository(this, reference, { kind: "invalid-response" });
  },
);

// SG-TRN-02: the repository serves protocol v0 with no SHA wants, so a
// fetch of a commit by its SHA is refused while a clone and a fetch of a ref
// still serve.
Given(
  "the git host refuses fetches by sha for the {git repository}",
  async function (this: ScenarioWorld, reference: GitRepositoryReference): Promise<void> {
    await armRepository(this, reference, { kind: "refuse-sha-want" });
  },
);

Given(
  "the git host requires the user {string} with the password {string} for the {git repository}",
  async function (
    this: ScenarioWorld,
    user: string,
    password: string,
    reference: GitRepositoryReference,
  ): Promise<void> {
    await armRepository(this, reference, { kind: "credential", user, password });
  },
);

Given(
  "the git host redirects the {git repository} to {string}",
  async function (
    this: ScenarioWorld,
    reference: GitRepositoryReference,
    location: string,
  ): Promise<void> {
    await armRepository(this, reference, {
      kind: "redirect",
      location: expandTokens(location, this.tokens),
    });
  },
);

Given(
  "the git host serves {int} bytes as the catalog of the marketplace {string}",
  function (this: ScenarioWorld, size: number, name: string): void {
    const published = this.requirePublished(name);
    if (published.kind !== "hosted") {
      assert.fail(`the marketplace ${name} is not published as a hosted source`);
    }

    this.gitHost.serveFile(
      published.directory,
      published.file,
      Buffer.alloc(size),
      published.owner,
    );
  },
);

Given(
  "the git host serves the {git repository} again",
  function (this: ScenarioWorld, reference: GitRepositoryReference): void {
    disarmRepository(this, reference);
  },
);

// GHB-03: a value pi refuses fails every command that reaches GitHub. The
// variable is read when Pi starts, so the scenario gets a Pi of its own.
Given(
  "pi runs with the github base address {string}",
  async function (this: ScenarioWorld, value: string): Promise<void> {
    await this.usePiWithGitHubBaseUrl(value);
  },
);

// D-SG-15, SG-TRN-06: upstream's variable keeps a marketplace's checkout when
// its remote is unreachable. A Pi reads its environment when it starts, and
// the run's Pi never sets the variable, so the scenario gets a Pi of its own.
Given(
  'pi runs with the environment variable "CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE" set to {string}',
  async function (this: ScenarioWorld, value: string): Promise<void> {
    await this.usePiWithKeptMarketplaceOnFailure(value);
  },
);

// D-SG-13, SG-TRN-05: upstream's variable bounds every git command. A Pi reads
// its environment when it starts, and the run's Pi never sets the variable,
// so the scenario gets a Pi of its own.
Given(
  'pi runs with the environment variable "CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS" set to {string}',
  async function (this: ScenarioWorld, value: string): Promise<void> {
    await this.usePiWithGitTimeout(value);
  },
);

// OBS-01, D-SG-35: the variable turns the extension's debug log on, and every
// line it writes goes through the one redaction pass. A Pi reads its
// environment when it starts, and the run's Pi never sets the variable, so
// the scenario gets a Pi of its own.
Given(
  'pi runs with the environment variable "PI_CLAUDE_MARKETPLACE_DEBUG" set to {string}',
  async function (this: ScenarioWorld, value: string): Promise<void> {
    await this.usePiWithDebugLog(value);
  },
);

// D-SG-38: the user's own list of the transports git may use. A Pi reads its
// environment when it starts, and the run's Pi never sets the variable, so
// the scenario gets a Pi of its own.
Given(
  'pi runs with the environment variable "GIT_ALLOW_PROTOCOL" set to {string}',
  async function (this: ScenarioWorld, value: string): Promise<void> {
    await this.usePiWithGitTransports(value);
  },
);

// SG-PRC-06: the scenario's Pi finds no git on its PATH. Pi itself starts
// from an absolute Node path, so only the extension's git lookup changes.
Given("pi runs without git on its path", async function (this: ScenarioWorld): Promise<void> {
  await this.usePiWithoutGit();
});

// D-SG-33: the scenario's Pi finds one git, which fails every command and
// prints nothing, so a failed clone shows the remedy of a git with no output.
Given(
  "pi runs with a git that fails and prints nothing",
  async function (this: ScenarioWorld): Promise<void> {
    await this.usePiWithSilentGit();
  },
);

/**
 * Stores the credential of `user` and `password` for `host` in the credential
 * store of the sandbox HOME, which Pi's git reads through its global config
 * (DRV-03), and asserts what the two files hold. No git process runs to store
 * it.
 */
async function storeCredential(
  world: ScenarioWorld,
  host: string,
  user: string,
  password: string,
): Promise<void> {
  const credentials = path.join(world.tokens.home, ".git-credentials");
  const credentialsText = `https://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}\n`;
  const config = await useCredentialStore(world);
  await writeFile(credentials, credentialsText, { flag: "wx", mode: 0o600 });
  world.onRelease(() => rm(credentials, { force: true }));
  assert.deepStrictEqual(
    [await readFile(config, "utf8"), await readFile(credentials, "utf8")],
    [CREDENTIAL_STORE_CONFIG, credentialsText],
  );
}

Given(
  "the user has stored a credential for the git host with the user {string} and the password {string}",
  async function (this: ScenarioWorld, user: string, password: string): Promise<void> {
    await storeCredential(this, this.gitHost.address, user, password);
  },
);

// D-BG-1105: the git host's stored-credential step stores the loopback address
// of the override host, so a credential that answers a github.com fill needs
// its own step.
Given(
  "the user has stored a credential for github.com with the user {string} and the password {string}",
  async function (this: ScenarioWorld, user: string, password: string): Promise<void> {
    await storeCredential(this, "github.com", user, password);
  },
);

// The program of `kind` and the config that names it lie in the sandbox HOME,
// which Pi's git reads through its global config (DRV-03). The config keeps
// what an earlier credential-store step wrote, and its release puts it back
// as it was.
async function nameUserGitProgram(
  world: ScenarioWorld,
  kind: UserGitProgramKind,
  credential: UserGitCredential,
): Promise<void> {
  const { home } = world.tokens;
  const program = await writeUserGitProgram(home, kind, credential);
  world.onRelease(() => removeUserGitProgram(home, kind));
  const config = path.join(home, ".gitconfig");
  const previous = await readOptionalText(config);
  const setting = kind === "askpass" ? `[core]\n\taskPass` : `[credential]\n\thelper`;
  const text = `${previous ?? ""}${setting} = ${program}\n`;
  world.onRelease(() =>
    previous === undefined ? rm(config, { force: true }) : writeFile(config, previous),
  );
  await writeFile(config, text);
  assert.deepStrictEqual(
    [await readFile(config, "utf8"), await readUserGitProgramRuns(home, kind)],
    [text, []],
  );
}

// SG-PRC-02: the product never runs the askpass program.
Given(
  "the user's git configuration names an askpass program that answers the user {string} with the password {string}",
  async function (this: ScenarioWorld, user: string, password: string): Promise<void> {
    await nameUserGitProgram(this, "askpass", { user, password });
  },
);

// SG-AUTH-03: git asks this helper for every https request.
Given(
  "the user's git configuration names a credential helper that answers the user {string} with the password {string}",
  async function (this: ScenarioWorld, user: string, password: string): Promise<void> {
    await nameUserGitProgram(this, "credential-helper", { user, password });
  },
);

// SG-PRC-03: a credential lookup never reads the configuration of the
// repository Pi runs in. The suite's hermetic git makes that repository, so the
// developer's own configuration never reaches it, and the release removes it.
Given(
  "the project is a git repository whose own configuration names a credential helper that answers the user {string} with the password {string}",
  async function (this: ScenarioWorld, user: string, password: string): Promise<void> {
    const { home, projectDir } = this.tokens;
    const program = await writeUserGitProgram(home, "credential-helper", { user, password });
    this.onRelease(() => removeUserGitProgram(home, "credential-helper"));
    await runGit(projectDir, home, "init", "-q");
    this.onRelease(() => rm(path.join(projectDir, ".git"), { recursive: true, force: true }));
    await runGit(projectDir, home, "config", "credential.helper", program);
    assert.deepStrictEqual(
      [
        await runGit(projectDir, home, "config", "--local", "--get-all", "credential.helper"),
        await readUserGitProgramRuns(home, "credential-helper"),
      ],
      [program, []],
    );
  },
);

// D-SG-18: the settings of the user's own git config that keep a github
// plugin install on ssh, each with the one value a scenario may give it: an
// ssh command that names the ssh stand-in, or a rewrite of GitHub's ssh
// address to https.
const USER_GIT_SETTINGS: ReadonlyMap<string, string> = new Map([
  ["core.sshCommand", "ssh"],
  ["url.https://github.com/.insteadOf", "git@github.com:"],
]);

// D-SG-18: Pi's git reads the sandbox HOME's git config as the user's global
// config (DRV-03), so the setting reaches every git command of the scenario
// and no config of the user's own.
Given(
  "the user's git config sets {string} to {string}",
  async function (this: ScenarioWorld, key: string, value: string): Promise<void> {
    assert.strictEqual(
      USER_GIT_SETTINGS.get(key),
      value,
      `a scenario may set ${key} only to ${USER_GIT_SETTINGS.get(key) ?? "nothing"}`,
    );
    const { home } = this.tokens;
    const config = path.join(home, ".gitconfig");
    await runGit(home, home, "config", "--file", config, key, value);
    this.onRelease(() => rm(config, { force: true }));
    assert.strictEqual(await runGit(home, home, "config", "--file", config, "--get", key), value);
  },
);

// SG-AUTH-01: the token variables a user's shell may hold. The product reads
// none of them, so any non-empty value serves.
const TOKEN_VARIABLES: ReadonlySet<string> = new Set(["GITHUB_TOKEN", "GH_TOKEN"]);

// D-BG-01: the pi runs without the GitHub base override, so SG-SSH-02 runs
// the ssh probe, and the redirect keeps every request on this machine. A
// system git of that pi reaches `github.com` through the CONNECT proxy, which
// tunnels only to the git host and logs to the redirect log. The redirect
// config must be written already. `variables` go to that pi only (D-SG-24).
async function startPiWithGitHubRouted(
  world: ScenarioWorld,
  variables?: ProfilePiVariables,
): Promise<void> {
  const proxy = await startGitHubConnectProxy({
    gitHost: world.gitHost.address,
    logPath: path.join(harnessDirectory(world.tokens.home), GITHUB_REDIRECT_LOG),
  });
  world.onRelease(() => proxy.close());
  await world.usePiWithProfile({
    companions: [],
    extraExtensions: [GITHUB_REDIRECT_EXTENSION],
    withoutGitHubBaseOverride: true,
    httpsProxy: `http://${proxy.address}`,
    ...(variables !== undefined && { variables }),
  });
  const loads = (await readRedirectLog(world.profileHarness())).flatMap((line) =>
    line.decision === "loaded" ? [line] : [],
  );
  // SG-AUTH-01: a token scenario proves nothing unless its variables reached Pi.
  const tokenVariables = Object.keys(variables ?? {}).filter((name) => TOKEN_VARIABLES.has(name));
  assert.deepStrictEqual(
    loads.map((line) => ({
      configured: line.configured,
      ownProcess: line.pid === process.pid,
      tokenVariables: [...line.tokenVariables].sort(),
    })),
    [{ configured: true, ownProcess: false, tokenVariables: tokenVariables.sort() }],
  );
}

// D-BG-01: the redirect sends every github.com request of the pi to the git
// host, with its path kept, and refuses and logs every other non-loopback
// request.
Given(
  "pi runs with github's requests routed to the git host",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld): Promise<void> {
    await writeRedirectConfig(this.tokens.home, { gitHost: this.gitHost.address });
    await startPiWithGitHubRouted(this);
  },
);

// D-SG-18: the user's ssh variables. Their value names the ssh stand-in, the
// `ssh` first on Pi's path, or is empty, so git never runs another program.
const SSH_VARIABLES: ReadonlySet<string> = new Set(["GIT_SSH_COMMAND", "GIT_SSH"]);
const SSH_VARIABLE_VALUES: ReadonlySet<string> = new Set(["ssh", ""]);

/**
 * D-SG-24, D-SG-18, SG-AUTH-01: the one upstream, ssh, or token variable
 * `name` set to `value`, for a profile Pi.
 */
function profilePiVariable(name: string, value: string): ProfilePiVariables {
  if (SSH_VARIABLES.has(name)) {
    if (!SSH_VARIABLE_VALUES.has(value)) {
      assert.fail(`${name} must name the ssh stand-in "ssh" or be empty, not ${value}`);
    }

    return { [name]: value };
  }

  if (TOKEN_VARIABLES.has(name)) {
    if (value === "") {
      assert.fail(`${name} must hold a value`);
    }

    return { [name]: value };
  }

  if (name !== "CLAUDE_CODE_PLUGIN_PREFER_HTTPS" && name !== "CLAUDE_CODE_REMOTE") {
    assert.fail(`a profile pi takes no variable ${name}`);
  }

  return { [name]: value };
}

// D-SG-24: upstream's switch to https, or its remote-session marker, which the
// product does not read. D-SG-18: the user's ssh command or program, which
// keeps a github plugin install on ssh. A Pi reads its environment when it
// starts, and the run's Pi never sets any of them, so the scenario gets a Pi
// of its own.
Given(
  "pi runs with github's requests routed to the git host and the environment variable {string} set to {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, name: string, value: string): Promise<void> {
    const variables = profilePiVariable(name, value);
    await writeRedirectConfig(this.tokens.home, { gitHost: this.gitHost.address });
    await startPiWithGitHubRouted(this, variables);
  },
);

// SG-AUTH-01: several variables at once, such as both token variables a
// user's shell may hold, each under the rule of the one-variable step. A
// name may appear once.
Given(
  "pi runs with github's requests routed to the git host and these environment variables:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, table: DataTable): Promise<void> {
    const [header, ...rows] = table.raw();
    assert.deepStrictEqual(header, ["name", "value"]);
    let variables: ProfilePiVariables = {};
    for (const [name = "", value = ""] of rows) {
      if (Object.hasOwn(variables, name)) {
        assert.fail(`the variable ${name} appears twice`);
      }

      variables = { ...variables, ...profilePiVariable(name, value) };
    }

    await writeRedirectConfig(this.tokens.home, { gitHost: this.gitHost.address });
    await startPiWithGitHubRouted(this, variables);
  },
);

// A retry after a held request: the host answers the repository again, so the
// next command reaches it (HOST-03).
When(
  "the git host stops holding the response body for the {git repository}",
  function (this: ScenarioWorld, reference: GitRepositoryReference): void {
    disarmRepository(this, reference);
  },
);

Then("the git host receives these requests:", function (this: ScenarioWorld, table: DataTable) {
  const rows = this.requestsOfLastCommand().requests.map((request) => [
    request.method,
    request.path,
    String(request.status),
  ]);
  assert.deepStrictEqual([["method", "path", "status"], ...rows], table.raw());
});

// A header value as sent and, for a Basic credential, also decoded, because
// git sends a user and a password base64-encoded.
function headerTexts(value: string): string[] {
  const basic = /^basic\s+(\S+)$/iu.exec(value);
  return basic?.[1] === undefined
    ? [value]
    : [value, Buffer.from(basic[1], "base64").toString("utf8")];
}

// SG-AUTH-01: a secret, such as a token, appears in no path and no header of
// any request the last command sent to the git host, a Basic credential
// decoded. A command that sent no request would pass over nothing, so the
// step requires one (D-07-03).
Then(
  "no request the git host received carries {string}",
  function (this: ScenarioWorld, secret: string) {
    const requests = this.requestHeadersOfLastCommand();
    assert.notStrictEqual(requests.length, 0, "the git host received no request");
    const carrying = requests.filter(
      (request) =>
        request.path.includes(secret) ||
        Object.values(request.headers).some((value) =>
          headerTexts(value).some((text) => text.includes(secret)),
        ),
    );
    assert.deepStrictEqual(carrying, [], `a request the git host received carries ${secret}`);
  },
);

// The `loaded` lines are not requests; every routed and refused one is a row.
Then(
  "pi routes these github requests:",
  async function (this: ScenarioWorld, table: DataTable): Promise<void> {
    const log = await readRedirectLog(this.profileHarness());
    const lines = log.slice(this.harnessLogLinesBeforeLastWhen(GITHUB_REDIRECT_LOG));
    const rows = lines.flatMap((line) => {
      switch (line.decision) {
        case "loaded":
          return [];
        case "routed":
          return [[line.method, line.url, line.target]];
        case "refused":
          return [[line.method, line.url, "refused"]];
      }
    });
    assert.deepStrictEqual([["method", "url", "routed to"], ...rows], table.raw());
  },
);

// A command whose every request goes to the git host's loopback address
// passes the redirect unchanged, so a routed or refused line would be a
// request of its own, such as one to GitHub's API.
Then("pi routes no github request", async function (this: ScenarioWorld): Promise<void> {
  const log = await readRedirectLog(this.profileHarness());
  const lines = log.slice(this.harnessLogLinesBeforeLastWhen(GITHUB_REDIRECT_LOG));
  assert.deepStrictEqual(
    lines.filter((line) => line.decision !== "loaded"),
    [],
  );
});

// A request over a kept-alive socket shows only in the requests, and a non-TLS
// attempt that never becomes a request shows only in the connection count, so
// the step asserts both.
Then("the git host receives no request", function (this: ScenarioWorld) {
  assert.deepStrictEqual(this.requestsOfLastCommand(), { requests: [], connections: 0 });
});

// A plain-http attempt on the host's TLS port is a connection that never
// becomes a request, so it proves the command reached the host (D-SG-17).
Then(
  "the git host accepts {int} connection(s) and receives no request",
  function (this: ScenarioWorld, connections: number) {
    assert.deepStrictEqual(this.requestsOfLastCommand(), { requests: [], connections });
  },
);

// SG-PRC-02: the product never runs the user's askpass program.
Then(
  "the askpass program has recorded no run",
  async function (this: ScenarioWorld): Promise<void> {
    assert.deepStrictEqual(await readUserGitProgramRuns(this.tokens.home, "askpass"), []);
  },
);

// SG-PRC-03: the product never asks the project repository's credential helper.
Then(
  "the credential helper has recorded no run",
  async function (this: ScenarioWorld): Promise<void> {
    assert.deepStrictEqual(await readUserGitProgramRuns(this.tokens.home, "credential-helper"), []);
  },
);

// SG-AUTH-03: git runs the helper with one action per run. A `git credential
// reject` of the extension's own would add an `erase` run to git's.
Then(
  "the credential helper has recorded these runs:",
  async function (this: ScenarioWorld, table: DataTable): Promise<void> {
    const runs = await readUserGitProgramRuns(this.tokens.home, "credential-helper");
    assert.deepStrictEqual([["action"], ...runs.map((action) => [action])], table.raw());
  },
);

// The lines of the credential store in the sandbox HOME, in file order and
// without blank lines. An absent store holds no lines.
async function credentialStoreLines(world: ScenarioWorld): Promise<string[]> {
  const text = await readOptionalText(path.join(world.tokens.home, ".git-credentials"));
  return (text ?? "").split("\n").filter((line) => line !== "");
}

// D-BG-1102: the store lies in the sandbox HOME, so a credential that git
// keeps never reaches the user's own store. D-SG-28: the extension runs no
// `git credential reject` and deletes no stored credential, so an entry the
// command never sent stays in the store.
Then(
  "the user's git credential store holds these credentials:",
  async function (this: ScenarioWorld, table: DataTable): Promise<void> {
    const rows = (await credentialStoreLines(this)).map((line) => {
      const credential = new URL(line);
      return [
        credential.protocol.replace(/:$/u, ""),
        credential.host,
        decodeURIComponent(credential.username),
        decodeURIComponent(credential.password),
      ];
    });
    assert.deepStrictEqual([["protocol", "host", "user", "password"], ...rows], table.raw());
  },
);

// Git's `store` helper can leave an empty file after it erases a credential,
// so an empty store and an absent one both hold no credentials.
Then(
  "the user's git credential store holds no credentials",
  async function (this: ScenarioWorld): Promise<void> {
    assert.deepStrictEqual(await credentialStoreLines(this), []);
  },
);

Then(
  "the git host receives these catalog credentials:",
  function (this: ScenarioWorld, table: DataTable) {
    const rows = this.requestHeadersOfLastCommand().map(({ path, headers }) => [
      path,
      headers.authorization,
      headers["x-registry"],
    ]);
    assert.deepStrictEqual([["path", "authorization", "registry"], ...rows], table.raw());
  },
);

Given(
  "the git host holds its answer for the {git repository}",
  async function (this: ScenarioWorld, reference: GitRepositoryReference): Promise<void> {
    await armRepository(this, reference, { kind: "hold" });
  },
);

/** The command that waits for the held answer goes on. */
When(
  "the git host gives its answer for the {git repository}",
  function (this: ScenarioWorld, reference: GitRepositoryReference): void {
    disarmRepository(this, reference);
  },
);
