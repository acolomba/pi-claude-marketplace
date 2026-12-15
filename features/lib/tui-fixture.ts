/** @fileoverview Disposable local marketplace and Pi session for agent exploration. */

import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { writeMarketplace } from "./path-marketplace.ts";
import { PiTuiSession } from "./pi-tui.ts";

import type { RpcSandbox } from "./pi-rpc.ts";

/** A fixture session owns its home, project, marketplace, and child processes. */
export interface TuiFixture {
  readonly tui: PiTuiSession;
  readonly sandbox: RpcSandbox;
  readonly marketplace: string;
  readonly close: () => Promise<void>;
}

/** Starts a model-free Pi with a local marketplace ready to add through its command. */
export async function startTuiFixture(theme: "dark" | "light" = "dark"): Promise<TuiFixture> {
  const root = await mkdtemp(path.join(tmpdir(), "pi-tui-inspect-"));
  const home = path.join(root, "home");
  const sandbox = {
    home,
    agentDir: path.join(home, ".pi", "agent"),
    cwd: path.join(root, "project"),
  };
  let tui: PiTuiSession | undefined;
  try {
    await mkdir(sandbox.agentDir, { recursive: true });
    await mkdir(sandbox.cwd);
    await writeFile(path.join(sandbox.agentDir, "settings.json"), JSON.stringify({ theme }));
    const marketplace = path.join(home, "marketplaces", "inspection-tools");
    await writeMarketplace(
      marketplace,
      "inspection-tools",
      [
        { name: "formatter-with-a-long-readable-name", version: "1.0.0" },
        { name: "lint", version: "2.0.0" },
      ],
      path.join(marketplace, ".claude-plugin", "marketplace.json"),
    );
    tui = await PiTuiSession.start({
      sandbox,
      git: {
        NODE_EXTRA_CA_CERTS: "",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_SSL_CAINFO: "",
        GIT_ALLOW_PROTOCOL: "file",
        PATH: process.env.PATH ?? "",
      },
    });
    await tui.waitUntilReady(60_000);
    const session = tui;
    return {
      tui,
      sandbox,
      marketplace,
      close: async () => {
        try {
          await session.stop();
        } finally {
          await rm(root, { recursive: true, force: true });
        }
      },
    };
  } catch (error: unknown) {
    try {
      await tui?.stop();
    } finally {
      await rm(root, { recursive: true, force: true });
    }

    throw error;
  }
}
