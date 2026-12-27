/**
 * @fileoverview A real Pi that loads a probe extension of a conformance test
 * in the place of the real one, beside the cached pi-mcp-adapter. The probe
 * runs our client against the installed release and tells the test what it saw.
 */

import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { resolveCompanion } from "../../features/lib/companions.ts";
import {
  adapterCredentialStoreEnvironment,
  writeAdapterOnboardingSeed,
} from "../../features/lib/mcp-implementation.ts";
import { PiProcess } from "../../features/lib/pi-process.ts";
import { harnessDirectory } from "../../features/lib/turn-records.ts";

import type { TestContext } from "node:test";

/** The folders that a probe's Pi runs in, which a test fills before the start. */
export interface ProbeSandbox {
  readonly home: string;
  readonly agentDir: string;
  readonly cwd: string;
  /** Where the stub servers find their answers and write their logs. */
  readonly harness: string;
  /** Starts a Pi in the sandbox, which can be started again after a stop. */
  readonly start: (launch: ProbeLaunch) => Promise<PiProcess>;
}

/** What one Pi of a sandbox loads. */
export interface ProbeLaunch {
  /** The absolute path of the probe extension. */
  readonly probe: string;
  /** Which of the two extensions Pi loads first. */
  readonly first: "probe" | "adapter";
  /** The servers that this start writes into the user's `mcp-adapter.json`. */
  readonly userServers?: Readonly<Record<string, unknown>>;
  /** Turns the debug log of this extension's modules on. */
  readonly debugLog?: true;
  /** Marks this Pi as a background child of pi-subagents. */
  readonly backgroundChild?: true;
}

/**
 * Makes the sandbox, and registers with `t` the stop of each Pi started in it
 * and the removal of its folders.
 */
export async function createProbeSandbox(t: TestContext): Promise<ProbeSandbox> {
  const adapter = await resolveCompanion("pi-mcp-adapter");
  // The onboarding seed goes only into a root with this prefix.
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "pi-cm-features-mcp-probe-")));
  const started: PiProcess[] = [];
  t.after(async () => {
    try {
      await Promise.all(started.map((pi) => pi.stop()));
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
  const home = path.join(root, "home");
  const agentDir = path.join(home, ".pi", "agent");
  const cwd = path.join(root, "project");
  const harness = harnessDirectory(home);
  const temporaryDirectory = path.join(home, "tmp");
  const certificates = path.join(root, "no-extra-certificates.pem");
  await mkdir(agentDir, { recursive: true });
  await mkdir(cwd);
  await mkdir(temporaryDirectory);
  await mkdir(harness);
  await writeFile(certificates, "");
  await writeAdapterOnboardingSeed(agentDir, adapter.version);

  const start = async (launch: ProbeLaunch): Promise<PiProcess> => {
    const { probe, first, userServers, debugLog, backgroundChild } = launch;
    if (userServers !== undefined) {
      await writeFile(
        path.join(agentDir, "mcp-adapter.json"),
        JSON.stringify({ mcpServers: userServers }),
      );
    }

    const pi = await PiProcess.start(
      { home, agentDir, cwd },
      {
        NODE_EXTRA_CA_CERTS: certificates,
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_CONFIG_GLOBAL: path.join(home, ".gitconfig"),
        GIT_SSL_CAINFO: certificates,
        PATH: process.env.PATH ?? "",
        ...(debugLog === true ? { PI_CLAUDE_MARKETPLACE_DEBUG: "1" } : {}),
      },
      {
        realExtension: probe,
        ...(first === "adapter"
          ? { leadingExtensions: [adapter.entry], extensions: [] }
          : { extensions: [adapter.entry] }),
        environment: {
          TMPDIR: temporaryDirectory,
          ...adapterCredentialStoreEnvironment(),
          ...(backgroundChild === true ? { PI_SUBAGENT_CHILD: "1" } : {}),
        },
      },
    );
    started.push(pi);
    return pi;
  };

  return { home, agentDir, cwd, harness, start };
}
