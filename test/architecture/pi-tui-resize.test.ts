/** @fileoverview Checks that PTY resize acknowledgments and screen redraws are separate. */

import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { PiTuiSession } from "../../features/lib/pi-tui.ts";

test(
  "resize acknowledges without output and a screen wait requires the new frame",
  { timeout: 10_000 },
  async (t) => {
    // arrange
    const root = await mkdtemp(path.join(tmpdir(), "pi-tui-resize-"));
    t.after(async () => rm(root, { recursive: true, force: true }));
    const bin = path.join(root, "bin");
    const home = path.join(root, "home");
    const agentDir = path.join(home, ".pi", "agent");
    const cwd = path.join(root, "project");
    await Promise.all([mkdir(bin), mkdir(agentDir, { recursive: true }), mkdir(cwd)]);
    await writeFile(
      path.join(bin, "python3"),
      `#!/usr/bin/python3
import json, sys
print("PI_TUI_PTY_READY child=1 isatty=true", file=sys.stderr, flush=True)
print("ready", end="", flush=True)
for line in sys.stdin:
    request = json.loads(line)
    if request["type"] == "resize":
        print(f"PI_TUI_PTY_RESIZED {request['columns']} {request['rows']}", file=sys.stderr, flush=True)
    elif request["text"] == "old":
        print("\\r\\nold frame", end="", flush=True)
    elif request["text"] == "new":
        print("\\r\\nnew frame", end="", flush=True)
    else:
        break
`,
      { mode: 0o755 },
    );
    const tui = await PiTuiSession.start({
      sandbox: { home, agentDir, cwd },
      git: {
        NODE_EXTRA_CA_CERTS: "",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_SSL_CAINFO: "",
        GIT_ALLOW_PROTOCOL: "file",
        PATH: bin,
      },
      readyText: "ready",
      stopMs: 500,
    });
    t.after(async () => tui.stop());
    await tui.waitUntilReady(2_000);

    // act
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        tui.resize(80, 24),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            reject(new Error("resize did not acknowledge"));
          }, 500);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }

    tui.typeText("old");
    await tui.waitForScreen(
      (lines) => lines.some((line) => line.includes("old frame")),
      2_000,
      "old frame",
    );
    // assert
    await assert.rejects(
      tui.waitForScreen(
        (lines) => lines.some((line) => line.includes("new frame")),
        100,
        "new frame",
      ),
      { name: "Error", message: /^new frame timed out after 100 ms:/u },
    );
    tui.typeText("new");
    await tui.waitForScreen(
      (lines) => lines.some((line) => line.includes("new frame")),
      2_000,
      "new frame",
    );
  },
);
