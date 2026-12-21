/** @fileoverview Checks isolation of the two Pi browser launchers. */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { writeMarketplace } from "../features/lib/path-marketplace.ts";
import { piArguments } from "../features/lib/pi-rpc.ts";
import { PiTuiSession } from "../features/lib/pi-tui.ts";

import { cases } from "./tui-browser-cases.mjs";

const pin = "a0b0e3cbfb846f1d7d836abd227ca34d931dd849";
const repo = path.resolve(import.meta.dirname, "..");
const spike = ".planning/spikes/029-plugin-browser-terminal";
const extension = "extensions/pi-claude-marketplace";
const renderer = `${spike}/terminal.mjs`;

function git(...args) {
  return execFileSync("git", ["--no-replace-objects", ...args], {
    cwd: repo,
    encoding: "utf8",
    timeout: 60_000,
    env: {
      PATH: process.env.PATH,
      GIT_ALLOW_PROTOCOL: "/",
      GIT_SSH_COMMAND: "false",
      GIT_NO_LAZY_FETCH: "1",
      GIT_LFS_SKIP_SMUDGE: "1",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_TERMINAL_PROMPT: "0",
    },
  });
}

async function verifyTree(tree) {
  for (const file of [
    renderer,
    `${spike}/support.mjs`,
    `${extension}/edge/args.ts`,
    `${extension}/domain/search-match.ts`,
    `${extension}/edge/flag-catalog.ts`,
  ]) {
    const source = path.join(tree, file);
    assert.equal(await realpath(source), source);
    if ((await readFile(source, "utf8")) !== git("cat-file", "blob", `${pin}:${file}`)) {
      throw new Error(`Reference differs from ${pin}: ${file}`);
    }
  }
}

async function temporary(prefix, run) {
  const root = await mkdtemp(prefix);
  try {
    return await run(await realpath(root));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

export async function withReference(run) {
  assert.equal(git("rev-parse", "--verify", `${pin}^{commit}`).trim(), pin);
  return temporary(path.join(tmpdir(), "pi-reference-"), async (root) => {
    const tree = path.join(root, pin);
    const archive = path.join(root, "source.tar");
    await mkdir(tree);
    git("archive", "--format=tar", "--output", archive, pin);
    execFileSync("tar", ["-xf", archive, "-C", tree], { timeout: 60_000 });
    await verifyTree(tree);
    await symlink(path.join(repo, "node_modules"), path.join(tree, "node_modules"), "dir");
    return run({ root, pin, production: git("rev-parse", "HEAD").trim() });
  });
}

function seed(app, fixture) {
  app.markets = fixture.markets.map((market) => ({
    ...market,
    source: path.join(process.env.HOME, "marketplaces", market.name),
    auto: false,
  }));
  app.selectedMarkets = new Set(app.markets.map((market) => market.name));
  app.plugins = fixture.plugins.map((plugin) => ({
    scope: app.markets.find((market) => market.name === plugin.market).scope,
    description: "",
    sourceType: "path",
    enabled: true,
    components: [{ kind: "Skills", state: "supported" }],
    reasons: [],
    runtimeRequirements: [],
    runtimeWarnings: [],
    optionsUnset: [],
    ...plugin,
  }));
  app.installations = new Map(fixture.installations);
  app.declarations = new Map(fixture.declarations);
}

// Pi loads this entry only in the reference child. Resolve the renderer from
// that child's private archive, never through the working copy.
export default async function registerReference(pi) {
  const tree = path.resolve("..", "..", pin);
  await verifyTree(tree);
  const { BrowserPrototype, themePalette } = await import(
    pathToFileURL(path.join(tree, renderer)).href
  );
  const fixture = JSON.parse(await readFile("../fixture.json", "utf8"));
  pi.registerCommand("browser-prototype", {
    description: "Open the pinned browser",
    handler: async (_args, ctx) => {
      await ctx.ui.custom(
        (tui, theme, _keys, done) => {
          const app = new BrowserPrototype(
            () => tui.requestRender(),
            () => {
              app.dispose();
              done();
            },
            () => ({ columns: tui.terminal.columns, rows: tui.terminal.rows }),
            "empty",
            themePalette(theme),
          );
          seed(app, fixture);
          return app;
        },
        { overlay: true, overlayOptions: { width: "100%", maxHeight: "100%", anchor: "top-left" } },
      );
    },
  });
}

async function terminal(root, options, run) {
  const home = path.join(root, "home");
  const sandbox = {
    home,
    cwd: path.join(root, "project"),
    agentDir: path.join(home, ".pi", "agent"),
  };
  await mkdir(sandbox.agentDir, { recursive: true });
  await mkdir(sandbox.cwd);
  await writeFile(
    path.join(sandbox.agentDir, "settings.json"),
    JSON.stringify({ theme: options.theme }),
  );
  const tui = await PiTuiSession.start({
    sandbox,
    reference: options.reference,
    variables: {
      TERM: "xterm-256color",
      COLORTERM: "truecolor",
      ...(options.noColor && { NO_COLOR: "1" }),
    },
    columns: options.columns,
    rows: options.rows,
    stopMs: 1000,
    git: {
      NODE_EXTRA_CA_CERTS: "",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_SSL_CAINFO: "",
      GIT_ALLOW_PROTOCOL: "file",
      PATH: process.env.PATH,
    },
  });
  try {
    const readiness = await tui.waitUntilReady(30_000);
    assert.deepEqual(readiness, { isatty: true, ready: true });
    await tui.waitForQuiet(150, 5000);
    return await run({ tui, sandbox, readiness });
  } finally {
    await tui.stop();
  }
}

async function setup({ tui, sandbox }, fixture) {
  for (const market of fixture.markets) {
    const folder = path.join(sandbox.home, "marketplaces", market.name);
    const plugins = fixture.plugins.filter((plugin) => plugin.market === market.name);
    await writeMarketplace(
      folder,
      market.name,
      plugins,
      path.join(folder, ".claude-plugin", "marketplace.json"),
    );
    const mark = tui.markOutput();
    tui.sendLine(`/claude:plugin marketplace add ${folder} --scope ${market.scope}`);
    await tui.waitForTextAfter(`${market.name} [${market.scope}] (added)`, mark, 20_000);
    await tui.waitForQuiet(150, 5000);
  }
}

export function withPair(source, fixture, options, run) {
  assert.equal(options.reference, undefined, "only the expected terminal may select the reference");
  return temporary(path.join(source.root, "expected-"), async (root) => {
    await writeFile(path.join(root, "fixture.json"), JSON.stringify(fixture));
    return terminal(root, { ...options, reference: "browser" }, (expected) =>
      temporary(path.join(tmpdir(), "pi-actual-"), (actualRoot) =>
        terminal(actualRoot, options, async (actual) => {
          assert.notEqual(expected.sandbox.home, actual.sandbox.home);
          await setup(actual, fixture);
          return run({ expected, actual });
        }),
      ),
    );
  });
}

async function probe(source, scenario, context) {
  const { id, fixture, events } = scenario;
  await withPair(source, fixture, { theme: "dark" }, async ({ expected, actual }) => {
    const production = actual.tui;
    const reference = expected.tui;
    const mark = production.markOutput();
    production.sendLine(events[0].open);
    reference.sendLine("/browser-prototype");
    const empty = fixture.markets.length === 0;
    await reference.waitForScreen(
      (lines) =>
        lines.some((line) =>
          empty
            ? line.includes("No marketplaces.")
            : line.includes("❯") && line.includes(fixture.plugins[0].name),
        ),
      10_000,
      "pinned Browse",
    );
    await production.waitForScreen(
      () => production.markOutput() > mark,
      10_000,
      "production command",
    );
    await production.waitForQuiet(200, 5000);
    if (empty) {
      assert.match(production.screenLines().join("\n"), /marketplace/i);
    } else {
      assert.match(production.screenLines().join("\n"), /inspection-tools/);
      reference.typeText(events[2].text);
      await reference.waitForScreen(
        (lines) => lines.some((line) => line.includes("❯") && line.includes("lint")),
        5000,
        "lint selected",
      );
    }

    assert.ok(reference.bridgePid && production.bridgePid);
    assert.notEqual(reference.bridgePid, production.bridgePid);
    const identity = ({ sandbox, readiness, tui }, entry) => ({
      ...sandbox,
      ...readiness,
      entry,
      bridgePid: tui.bridgePid,
    });
    context.diagnostic(
      JSON.stringify({
        id,
        pin,
        expected: identity(expected, fileURLToPath(import.meta.url)),
        actual: identity(actual, piArguments("tui").at(-1)),
      }),
    );
  });
}

if (import.meta.main && process.argv[2] === "--probe") {
  test("the reference terminal loads only the browser wrapper", () => {
    const reference = { reference: "browser" };
    const args = piArguments("tui", [], reference);
    assert.deepEqual(args.slice(args.indexOf("--extension")), [
      "--extension",
      fileURLToPath(import.meta.url),
    ]);
    assert.ok(args.includes("--offline"));
    for (const mode of ["tui", "rpc", "json"]) {
      assert.equal(
        piArguments(mode).at(-1),
        path.resolve(import.meta.dirname, "../extensions/pi-claude-marketplace/index.ts"),
      );
    }

    assert.throws(() => piArguments("rpc", [], reference), /reference/i);
    assert.throws(() => piArguments("json", [], reference), /reference/i);
    assert.throws(() => piArguments("tui", ["extra"], reference), /reference/i);
    assert.throws(() => piArguments("tui", [], { reference: "/tmp/arbitrary" }), /reference/i);
  });

  test("empty and local fixtures open in independent Pi terminals", async (context) => {
    await withReference(async (source) => {
      await assert.rejects(verifyTree(source.root), { code: "ENOENT" });
      for (const id of ["E1", "I1"]) {
        const scenario = cases.find((item) => item.id === id);
        assert.ok(scenario, `Missing fixture ${id}`);
        await probe(source, scenario, context);
      }
    });
  });
}
