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
  // Pi must pass the control keys of the row above a list to the browser.
  const press = async (keys, text, what) => {
    tui.typeText(keys);
    await tui.waitForScreen((lines) => lines.some((l) => l.includes(text)), 10000, what);
  };
  await press("\x13", "(x) Project", "Ctrl+S scope inside real Pi");
  await press("\x13", "(x) User", "Ctrl+S again inside real Pi");
  await press("\x13", "(x) All", "Ctrl+S back to all scopes inside real Pi");
  await press("\x06", "Search marketplaces", "Ctrl+F filters inside real Pi");
  await press("\x1b", "Search plugins", "back from filters inside real Pi");
  await press("\x02", "‹ Bootstrap", "Ctrl+B bootstrap inside real Pi");
  await press("\x1b", "Search plugins", "back from bootstrap inside real Pi");
  await press("\x1b[C", "Actions ^A", "Right to Installed inside real Pi");
  await press("\x01", "‹ Plugin actions", "Ctrl+A actions inside real Pi");
  await press("\x1b", "Actions ^A", "back from actions inside real Pi");
  await press("\x1b[C", "Add marketplace ^N", "Right to Marketplaces inside real Pi");
  await press("\x0e", "‹ Add marketplace", "Ctrl+N add marketplace inside real Pi");
  await press("acme/tools", "Source: acme/tools", "type a fixture source");
  await press("\x15", "Ctrl+Y paste deleted text", "Ctrl+U cuts the source inside Pi");
  await press("\x19", "Source: acme/tools", "Ctrl+Y restores the source inside Pi");
  await press("\x02\x0bX", "Source: acme/toolX", "Ctrl+B then Ctrl+K in Source");
  await press("\x7f\x19\x01\x06X\x05Y", "Source: aXcme/toolsY", "field shortcuts inside Pi");
  await press("\x1bbZ", "Source: aXcme/ZtoolsY", "Alt+B in a path inside Pi");
  await press("\x1b", "Add marketplace ^N", "back from the form inside real Pi");
  await press("\x1b[D", "Actions ^A", "Left to Installed inside real Pi");
  await press("\x1b[D", "Filters ^F", "Left to Browse inside real Pi");
  tui.typeText("/review-kit\r");
  await tui.waitForScreen(
    (lines) => lines.some((l) => l.includes("1–1 of 1")),
    10000,
    "search inside real Pi",
  );
  tui.typeText("\r");
  await tui.waitForScreen(
    (lines) => lines.some((l) => l.includes("Marketplace: ")),
    10000,
    "detail inside real Pi",
  );
  const shot = await tui.snapshot();
  await writeFile("/private/tmp/prototype-in-pi.snapshot.json", JSON.stringify(shot));
  await press("\r", "lspServers · unsupported", "inline compatibility details on Install");
  await press("\x1b", "Marketplace: ", "return to plugin details");
  await press("\x1b", "1–1 of 1", "back to the filtered list");
  await press("\x1b[C", "Actions ^A", "Installed for a fixture change");
  await press(" ", "Disabled formatter.", "disable in the fixture");
  await press("\x1b[C", "Add marketplace ^N", "Marketplaces after a change");
  await press("\x1b[C", "Install formatter@marketplace-01 [project]", "inline plan in Pending");
  await press("\r", "No pending changes.", "apply the whole plan from the first row");
  await press("\x1b[C", "Clear messages ^L", "fixture messages");
  await press("\x0c", "Clear all messages?", "Ctrl+L asks before clearing");
  await press("\x1b", "Clear messages ^L", "cancel clearing messages");
  tui.typeText("\x12");
  await tui.waitForScreen(
    (lines) =>
      !lines.some((line) => line.includes("Reload now ^R") || line.includes("Clear messages ^L")),
    10000,
    "Ctrl+R closes the fixture overlay",
  );
  tui.sendLine("/browser-prototype pending");
  await tui.waitForScreen(
    (lines) => lines.some((line) => line.includes("❯ Apply all pending changes")),
    10000,
    "Pi accepts another command after the overlay closes",
  );
  await press("\x1b[C", "No messages", "Messages after reopening");
  await press("\x1b[C", "❯ Autoapply", "Settings");
  await press("\r", "❯ Inherit", "Autoapply matrix");
  await press(" ", "Effective: On · [user] Base", "enable User Base");
  await press("\x1b[C", "❯ Inherit", "move to User Local");
  await press("\r", "Effective: On · [user] Local", "enable User Local");
  await press(" ", "Effective: Off · [user] Local", "override User Base");
  await press(" ", "Effective: On · [user] Base", "restore inheritance");
  await press("\x1b", "❯ Autoapply", "return to Settings");
  await press("\x1b[B", "❯ Import", "focus Import");
  await press("\r", "❯ All", "open Import choices");
  await press("\r", "Imported from Claude Code into both scopes.", "run the default Import");
  await press("\x1b[B", "❯ Reset", "focus Reset");
  await press("\r", "❯ All", "open Reset choices");
  await press("\x1b[B", "❯ Project", "choose Project");
  await press("\r", "Reset Project?", "preview Reset");
  await press("\r", "❯ Project", "cancel Reset");
  process.stdout.write(
    shot.lines.join("\n") + "\nPASS prototype loaded and navigated inside real Pi\n",
  );
} finally {
  await tui?.stop();
  await rm(root, { recursive: true, force: true });
}
