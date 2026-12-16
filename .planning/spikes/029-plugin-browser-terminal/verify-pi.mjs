import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { PiTuiSession } from "../../../features/lib/pi-tui.ts";
const root = await mkdtemp(path.join(tmpdir(), "pi-browser-native-"));
const sandbox = {
  home: path.join(root, "home"),
  agentDir: path.join(root, "home/.pi/agent"),
  cwd: path.join(root, "project"),
};
await mkdir(sandbox.agentDir, { recursive: true });
await mkdir(sandbox.cwd);
let tui;
try {
  tui = await PiTuiSession.start({
    sandbox,
    git: {
      NODE_EXTRA_CA_CERTS: "",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_SSL_CAINFO: "",
      GIT_ALLOW_PROTOCOL: "file",
      PATH: process.env.PATH,
    },
    extensions: [fileURLToPath(new URL("./terminal.mjs", import.meta.url))],
    columns: 100,
    rows: 32,
  });
  await tui.waitUntilReady(60000);
  tui.sendLine("/browser-prototype");
  await tui.waitForScreen(
    (lines) => lines.some((l) => l.includes("review-kit")),
    15000,
    "prototype overlay",
  );
  tui.typeText("/review-kit\r");
  await tui.waitForScreen(
    (lines) => lines.some((l) => l.includes("1–1 of 1")),
    10000,
    "search inside real Pi",
  );
  tui.typeText("\r");
  await tui.waitForScreen(
    (lines) => lines.some((l) => l.includes("Plugin details")),
    10000,
    "detail inside real Pi",
  );
  const shot = await tui.snapshot();
  await writeFile("/private/tmp/prototype-in-pi.snapshot.json", JSON.stringify(shot));
  process.stdout.write(
    shot.lines.join("\n") + "\nPASS prototype loaded and navigated inside real Pi\n",
  );
} finally {
  await tui?.stop();
  await rm(root, { recursive: true, force: true });
}
