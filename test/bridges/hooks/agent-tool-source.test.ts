import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import {
  createAgentToolSource,
  createWorkflowToolSource,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/agent-tool-source.ts";
import { readFileHead } from "../../../extensions/pi-claude-marketplace/bridges/hooks/bounded-read.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

import type { FileHead } from "../../../extensions/pi-claude-marketplace/bridges/hooks/bounded-read.ts";

const FANOUT_CHILD_SOURCE = "<inline:pi-subagents:fanout-child>";

// The tool source of a package laid out as pi-subagents ships: its
// `package.json` at the root and its extension entry in `bundle/`.
async function packageSource(t: TestContext, packageJson: string | undefined): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "agent-tool-source-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "bundle"));
  if (packageJson !== undefined) {
    await writeFile(path.join(root, "package.json"), packageJson);
  }

  return path.join(root, "bundle", "index.js");
}

// A reader that records each file it is asked for and reads the real file.
function recordingReader(files: string[]): (file: string, maxBytes: number) => Promise<FileHead> {
  return (file, maxBytes) => {
    files.push(file);
    return readFileHead(file, maxBytes);
  };
}

test("D-RG4-01: proves a tool whose nearest package.json names pi-subagents", async (t) => {
  // arrange
  const source = await packageSource(t, '{"name":"pi-subagents","version":"0.89.2"}');
  const agentToolSource = createAgentToolSource();

  // act
  const own = await agentToolSource.isPiSubagents(source);

  // assert
  assert.strictEqual(own, true);
});

test("D-RG4-01: proves the subagent tool of a fan-out child by its exact path, with no read", async () => {
  // arrange
  const files: string[] = [];
  const agentToolSource = createAgentToolSource(recordingReader(files));

  // act
  const own = await agentToolSource.isPiSubagents(FANOUT_CHILD_SOURCE);

  // assert
  assert.strictEqual(own, true);
  assert.deepStrictEqual(files, []);
});

test("D-RG4-01: compares the fan-out child path exactly", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const agentToolSource = createAgentToolSource();

  // act
  const own = await agentToolSource.isPiSubagents("<inline:pi-subagents:Fanout-child>");

  // assert
  assert.strictEqual(own, false);
  assert.deepStrictEqual(logged, [
    "[hooks] agent-tool-source: the tool source <inline:pi-subagents:Fanout-child> proves nothing: relative path",
  ]);
});

test("D-RG4-01: a nearest package.json with another name makes the tool foreign, with no debug line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const source = await packageSource(t, '{"name":"pi-subagents-fork"}');
  const agentToolSource = createAgentToolSource();

  // act
  const own = await agentToolSource.isPiSubagents(source);

  // assert
  assert.strictEqual(own, false);
  assert.deepStrictEqual(logged, []);
});

test("D-RG4-01: a nearer package.json with another name decides over a pi-subagents one higher up", async (t) => {
  // arrange
  const outer = await packageSource(t, '{"name":"pi-subagents"}');
  const inner = path.join(path.dirname(outer), "vendor");
  await mkdir(inner);
  await writeFile(path.join(inner, "package.json"), '{"name":"other"}');
  const agentToolSource = createAgentToolSource();

  // act
  const own = await agentToolSource.isPiSubagents(path.join(inner, "index.js"));

  // assert
  assert.strictEqual(own, false);
});

test("D-RG4-01: a package.json that is not a JSON object makes the tool foreign", async (t) => {
  // arrange
  const source = await packageSource(t, '"pi-subagents"');
  const agentToolSource = createAgentToolSource();

  // act
  const own = await agentToolSource.isPiSubagents(source);

  // assert
  assert.strictEqual(own, false);
});

test("D-RG4-01: a relative source path makes the tool foreign, with one debug line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const files: string[] = [];
  const agentToolSource = createAgentToolSource(recordingReader(files));

  // act
  const own = await agentToolSource.isPiSubagents("bundle/index.js");

  // assert
  assert.strictEqual(own, false);
  assert.deepStrictEqual(files, []);
  assert.deepStrictEqual(logged, [
    "[hooks] agent-tool-source: the tool source bundle/index.js proves nothing: relative path",
  ]);
});

test("D-RG4-01: a source with no package.json up to the root makes the tool foreign, with one debug line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const files: string[] = [];
  const agentToolSource = createAgentToolSource((file) => {
    files.push(file);
    return Promise.resolve({ kind: "absent" });
  });

  // act
  const own = await agentToolSource.isPiSubagents("/tools/bundle/index.js");

  // assert
  assert.strictEqual(own, false);
  assert.deepStrictEqual(files, [
    "/tools/bundle/package.json",
    "/tools/package.json",
    "/package.json",
  ]);
  assert.deepStrictEqual(logged, [
    "[hooks] agent-tool-source: the tool source index.js proves nothing: no package.json",
  ]);
});

for (const { label, place, verdict } of [
  {
    label: "invalid JSON",
    place: (file: string) => writeFile(file, "{"),
    verdict: "unreadable package.json",
  },
  {
    label: "more than 65,536 bytes",
    place: (file: string) =>
      writeFile(file, `{"name":"pi-subagents","pad":"${"x".repeat(65_536)}"}`),
    verdict: "unreadable package.json",
  },
  {
    label: "a directory",
    place: (file: string) => mkdir(file),
    verdict: "package.json read failed",
  },
  {
    label: "a FIFO",
    place: (file: string) => {
      execFileSync("mkfifo", [file]);
      return Promise.resolve();
    },
    verdict: "package.json read failed",
  },
]) {
  test(`D-RG4-01: a package.json that is ${label} makes the tool foreign, with one debug line`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const source = await packageSource(t, undefined);
    await place(path.join(path.dirname(path.dirname(source)), "package.json"));
    const agentToolSource = createAgentToolSource();

    // act
    const own = await agentToolSource.isPiSubagents(source);

    // assert
    assert.strictEqual(own, false);
    assert.deepStrictEqual(logged, [
      `[hooks] agent-tool-source: the tool source index.js proves nothing: ${verdict}`,
    ]);
  });
}

test("D-RG4-01: a failed read answers foreign for that ask only, and the next ask reads again", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const files: string[] = [];
  const source = await packageSource(t, '{"name":"pi-subagents"}');
  const packageFile = path.join(path.dirname(path.dirname(source)), "package.json");
  let refusals = 1;
  const agentToolSource = createAgentToolSource((file, maxBytes) => {
    files.push(file);
    if (file === packageFile && refusals > 0) {
      refusals -= 1;
      return Promise.resolve({ kind: "refused" });
    }

    return readFileHead(file, maxBytes);
  });

  // act
  const answers = [
    await agentToolSource.isPiSubagents(source),
    await agentToolSource.isPiSubagents(source),
    await agentToolSource.isPiSubagents(source),
  ];

  // assert
  assert.deepStrictEqual(answers, [false, true, true]);
  assert.deepStrictEqual(files, [
    path.join(path.dirname(source), "package.json"),
    packageFile,
    path.join(path.dirname(source), "package.json"),
    packageFile,
  ]);
  assert.deepStrictEqual(logged, [
    "[hooks] agent-tool-source: the tool source index.js proves nothing: package.json read failed",
  ]);
});

test("OBS-01: a read that fails at each ask reads again each time and writes one debug line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const files: string[] = [];
  const source = await packageSource(t, '{"name":"pi-subagents"}');
  const agentToolSource = createAgentToolSource((file) => {
    files.push(file);
    return Promise.resolve({ kind: "refused" });
  });

  // act
  const answers = [
    await agentToolSource.isPiSubagents(source),
    await agentToolSource.isPiSubagents(source),
    await agentToolSource.isPiSubagents(source),
  ];

  // assert
  assert.deepStrictEqual(answers, [false, false, false]);
  assert.deepStrictEqual(files, [
    path.join(path.dirname(source), "package.json"),
    path.join(path.dirname(source), "package.json"),
    path.join(path.dirname(source), "package.json"),
  ]);
  assert.deepStrictEqual(logged, [
    "[hooks] agent-tool-source: the tool source index.js proves nothing: package.json read failed",
  ]);
});

test("D-RG4-01: two asks of one path at once share one failed read", async (t) => {
  // arrange
  const files: string[] = [];
  const source = await packageSource(t, '{"name":"pi-subagents"}');
  const agentToolSource = createAgentToolSource((file) => {
    files.push(file);
    return Promise.resolve({ kind: "refused" });
  });

  // act
  const answers = await Promise.all([
    agentToolSource.isPiSubagents(source),
    agentToolSource.isPiSubagents(source),
  ]);

  // assert
  assert.deepStrictEqual(answers, [false, false]);
  assert.deepStrictEqual(files, [path.join(path.dirname(source), "package.json")]);
});

for (const { label, packageJson, verdict } of [
  { label: "does not parse", packageJson: "{", verdict: "unreadable package.json" },
  {
    label: "holds more than 65,536 bytes",
    packageJson: `{"name":"pi-subagents","pad":"${"x".repeat(65_536)}"}`,
    verdict: "unreadable package.json",
  },
]) {
  test(`D-RG5-04: keeps the answer for a path whose package.json ${label}, so a second ask reads nothing and writes no second debug line`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const files: string[] = [];
    const source = await packageSource(t, packageJson);
    const agentToolSource = createAgentToolSource(recordingReader(files));

    // act
    const answers = [await agentToolSource.proofOf(source), await agentToolSource.proofOf(source)];

    // assert
    assert.deepStrictEqual(answers, ["unknown", "unknown"]);
    assert.deepStrictEqual(files, [
      path.join(path.dirname(source), "package.json"),
      path.join(path.dirname(path.dirname(source)), "package.json"),
    ]);
    assert.deepStrictEqual(logged, [
      `[hooks] agent-tool-source: the tool source index.js proves nothing: ${verdict}`,
    ]);
  });
}

test("D-RG5-04: keeps the answer for a source with no package.json up to the root, so a second ask reads nothing", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const files: string[] = [];
  const agentToolSource = createAgentToolSource((file) => {
    files.push(file);
    return Promise.resolve({ kind: "absent" });
  });

  // act
  const answers = [
    await agentToolSource.proofOf("/tools/index.js"),
    await agentToolSource.proofOf("/tools/index.js"),
  ];

  // assert
  assert.deepStrictEqual(answers, ["unknown", "unknown"]);
  assert.deepStrictEqual(files, ["/tools/package.json", "/package.json"]);
  assert.deepStrictEqual(logged, [
    "[hooks] agent-tool-source: the tool source index.js proves nothing: no package.json",
  ]);
});

test("D-RG4-01: keeps the answer for a path another package provides, so a second ask reads nothing", async (t) => {
  // arrange
  const files: string[] = [];
  const source = await packageSource(t, '{"name":"other"}');
  const agentToolSource = createAgentToolSource(recordingReader(files));

  // act
  const answers = [
    await agentToolSource.isPiSubagents(source),
    await agentToolSource.isPiSubagents(source),
  ];

  // assert
  assert.deepStrictEqual(answers, [false, false]);
  assert.deepStrictEqual(files, [
    path.join(path.dirname(source), "package.json"),
    path.join(path.dirname(path.dirname(source)), "package.json"),
  ]);
});

for (const { label, packageJson, proof } of [
  { label: "names pi-subagents", packageJson: '{"name":"pi-subagents"}', proof: "own" },
  { label: "names another package", packageJson: '{"name":"other"}', proof: "foreign" },
  { label: "does not parse", packageJson: "{", proof: "unknown" },
  { label: "is missing", packageJson: undefined, proof: "unknown" },
]) {
  test(`D-RG5-04: a source whose package.json ${label} proves ${proof}`, async (t) => {
    // arrange
    captureDebugLog(t);
    const source = await packageSource(t, packageJson);
    const agentToolSource = createAgentToolSource((file, maxBytes) =>
      file.startsWith(path.dirname(path.dirname(source)))
        ? readFileHead(file, maxBytes)
        : Promise.resolve({ kind: "absent" }),
    );

    // act
    const answer = await agentToolSource.proofOf(source);

    // assert
    assert.strictEqual(answer, proof);
  });
}

test("D-RG4-01: two asks of one path at once share one read", async (t) => {
  // arrange
  const files: string[] = [];
  const source = await packageSource(t, '{"name":"pi-subagents"}');
  const agentToolSource = createAgentToolSource(recordingReader(files));

  // act
  const answers = await Promise.all([
    agentToolSource.isPiSubagents(source),
    agentToolSource.isPiSubagents(source),
  ]);

  // assert
  assert.deepStrictEqual(answers, [true, true]);
  assert.deepStrictEqual(files, [
    path.join(path.dirname(source), "package.json"),
    path.join(path.dirname(path.dirname(source)), "package.json"),
  ]);
});

for (const { label, packageJson, proof } of [
  {
    label: "names pi-dynamic-workflows",
    packageJson: '{"name":"@quintinshaw/pi-dynamic-workflows","version":"3.15.0"}',
    proof: "own",
  },
  { label: "names pi-subagents", packageJson: '{"name":"pi-subagents"}', proof: "foreign" },
]) {
  test(`D-RG5-04: a workflow tool whose nearest package.json ${label} proves ${proof}`, async (t) => {
    // arrange
    const source = await packageSource(t, packageJson);
    const workflowToolSource = createWorkflowToolSource();

    // act
    const answer = await workflowToolSource(source);

    // assert
    assert.strictEqual(answer, proof);
  });
}

test("D-RG5-04: the fan-out child path of pi-subagents proves nothing about a workflow tool", async (t) => {
  // arrange
  captureDebugLog(t);
  const files: string[] = [];
  const workflowToolSource = createWorkflowToolSource(recordingReader(files));

  // act
  const answer = await workflowToolSource(FANOUT_CHILD_SOURCE);

  // assert
  assert.strictEqual(answer, "unknown");
  assert.deepStrictEqual(files, []);
});
