/** @fileoverview Match compiled browser examples and Cucumber runs without relying on random IDs. */

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";

import { scenarios } from "./tui-gherkin.mjs";

const cucumber = createRequire(import.meta.resolve("@cucumber/cucumber"));
const { parse } = cucumber("@cucumber/tag-expressions");
const config = JSON.parse(await readFile(new URL("../cucumber.json", import.meta.url), "utf8"));
const selection = ["adapter", "builtin"].map((profile) => {
  assert.equal(config[profile].worldParameters.mcpImplementation, profile);
  return { profile, expression: parse(config[profile].tags) };
});

export function signature({ uri, name, steps, tags }) {
  return JSON.stringify([
    uri,
    name,
    steps.map(({ type, text, argument }) => [type, text, argument]),
    tags.map((t) => t.name),
  ]);
}

function key({ uri, name, example }) {
  return JSON.stringify([uri, name, example]);
}

export function indexCases(rows, examples) {
  assert.ok(rows.length && examples.length, "empty browser inventory");
  const pending = new Map(rows.map((row) => [key(row), row]));
  assert.equal(pending.size, rows.length, "duplicate example");
  const index = new Map();
  for (const example of examples) {
    const row = pending.get(key(example));
    assert.ok(row, "unmapped: " + key(example));
    pending.delete(key(example));
    const target = example.steps[row.step - 1];
    assert.ok(
      example.steps.some((s) => s.type === "Action") &&
        target?.type === "Outcome" &&
        target.text &&
        row.fault,
      "missing action or outcome: " + row.id,
    );
    const tags = example.tags.map((t) => t.name);
    const applicable = selection.filter(({ expression }) => expression.evaluate(tags));
    assert.deepEqual(
      applicable.map(({ profile }) => profile),
      row.profiles,
      row.id,
    );
    index.set(signature(example), {
      ...row,
      signature: signature(example),
      target: target.text,
      steps: example.steps.length,
    });
  }

  assert.equal(
    pending.size,
    0,
    "missing example: " + [...pending.values()].map((c) => c.id).join(", "),
  );
  assert.equal(index.size, rows.length, "indistinguishable examples");
  return index;
}

const profiles = selection.map(({ profile }) => profile);
const ledger = new URL("./tui-browser-evidence.json", import.meta.url);

function selected(index, profile) {
  return [...index.values()].filter((r) => r.profiles.includes(profile));
}

function evidenceKey(row, profile) {
  const digest = createHash("sha256")
    .update(JSON.stringify([row.id, row.example, row.fault, row.step, row.signature]))
    .digest("hex");
  return [row.id, profile, digest, row.step, row.target, row.fault];
}

function requireSet(actual, expected, reason) {
  assert.ok(expected.length, reason);
  assert.deepEqual([...actual].sort(), [...expected].sort(), reason);
}

function checkInventory(visual, rows, examples) {
  const index = indexCases(rows, examples);
  assert.equal(new Set(rows.map((row) => row.id)).size, examples.length, "duplicate case ID");
  requireSet(
    rows.filter((r) => !r.id.startsWith("A")).map((r) => r.id),
    visual.map((c) => c.id),
    "visual cases",
  );
  requireSet(
    rows.map((r) => r.id).filter((id) => id.startsWith("A")),
    [
      "A1",
      "A2",
      "A3",
      "A4",
      "A5",
      "A6-terminal-extra",
      "A6-terminal-scope",
      "A6-terminal-bogus",
      "A6-json-extra",
      "A6-json-bogus",
      "A6-print-extra",
      "A6-print-bogus",
    ],
    "admission cases",
  );
  return index;
}

function only(items, message) {
  assert.equal(items.length, 1, message);
  return items[0];
}

function markers(log, runId, type) {
  return log.filter((a) => a.testCaseStartedId === runId && a.mediaType === type);
}

function checkFault(row, step, result, attachments) {
  const marker = only(attachments, row.id + " needs one fault");
  assert.equal(marker.testStepId, step.id, row.id);
  assert.equal(marker.body, row.fault, row.id);
  assert.match(result.message, /^AssertionError \[ERR_ASSERTION\]/u, row.id);
  const location = /\/features\/step_definitions\/([\w/-]+\.steps\.ts:\d+):\d+/u.exec(
    result.message,
  );
  assert.ok(location, row.id + " must fail in a step assertion");
  return location[1];
}

function checkSteps(row, pickle, planned, results, faults, attachments) {
  const body = planned.filter((s) => s.pickleStepId);
  assert.deepEqual(
    body.map((s) => s.pickleStepId),
    pickle.steps.map((s) => s.id),
    row.id + " step order",
  );
  assert.equal(results.length, planned.length, row.id + " unfinished");
  const target = body[row.step - 1];
  for (const step of planned) {
    const result = only(
      results.filter((r) => r.testStepId === step.id),
      row.id,
    ).testStepResult;
    const position = body.indexOf(step) + 1;
    const afterFault = position === row.step ? "FAILED" : "SKIPPED";
    const status = !faults || position < row.step ? "PASSED" : afterFault;
    assert.equal(result.status, status, row.id + ": " + (result.message ?? position));
    if (step.pickleStepId) {
      assert.equal(step.stepDefinitionIds.length, 1, row.id);
    }
  }

  if (!faults) {
    assert.equal(attachments.length, 0, row.id);
    return body.length;
  }

  const failure = results.find((r) => r.testStepId === target.id);
  return checkFault(row, target, failure.testStepResult, attachments);
}

async function readReport(file, index, profile, faults) {
  const events = (await readFile(file, "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  const all = (kind) => events.flatMap((event) => event[kind] ?? []);
  assert.equal(only(all("testRunFinished"), file).success, !faults, file);
  const starts = all("testCaseStarted");
  const ends = all("testCaseFinished");
  assert.equal(ends.length, starts.length, file);
  const out = new Map();
  for (const run of starts) {
    const finished = only(
      ends.filter((t) => t.testCaseStartedId === run.id),
      run.id,
    );
    assert.ok(!finished.willBeRetried && run.attempt === 0, run.id);
    const plan = only(
      all("testCase").filter((c) => c.id === run.testCaseId),
      run.id,
    );
    const pickle = only(
      all("pickle").filter((p) => p.id === plan.pickleId),
      run.id,
    );
    const row = index.get(signature(pickle));
    assert.ok(row && !out.has(row.id), "unmapped or repeated: " + pickle.name);
    const attached = (type) => markers(all("attachment"), run.id, type);
    const proof = only(attached("application/vnd.pi.browser+json"), row.id);
    assert.deepEqual(JSON.parse(proof.body), { id: row.id, profile, faults });
    const results = all("testStepFinished").filter((r) => r.testCaseStartedId === run.id);
    out.set(
      row.id,
      checkSteps(
        row,
        pickle,
        plan.testSteps,
        results,
        faults,
        attached("text/vnd.pi.browser-fault"),
      ),
    );
  }

  requireSet(
    out.keys(),
    selected(index, profile).map((r) => r.id),
    file,
  );
  return out;
}

async function evidence(directory, index) {
  const entries = [];
  for (const profile of profiles) {
    const report = (color) =>
      readReport(
        path.join(directory, color + "-" + profile + ".ndjson"),
        index,
        profile,
        color === "red",
      );
    const red = await report("red");
    const green = await report("green");
    for (const row of selected(index, profile)) {
      entries.push([...evidenceKey(row, profile), red.get(row.id), green.get(row.id)]);
    }
  }

  return entries;
}

function checkLedger(index, entries) {
  const rows = profiles.flatMap((profile) =>
    selected(index, profile).map((row) => ({ row, profile })),
  );
  assert.equal(entries.length, rows.length, "incomplete evidence");
  for (const [i, { row, profile }] of rows.entries()) {
    const entry = entries[i];
    assert.deepEqual(
      entry.slice(0, -2),
      evidenceKey(row, profile),
      row.id + " stale or absent proof",
    );
    assert.match(entry.at(-2), /^[\w/-]+\.steps\.ts:\d+$/u, row.id + " missing failure");
    assert.equal(entry.at(-1), row.steps, row.id + " missing passed steps");
  }
}

function testAudit(visual, rows, examples, index) {
  test("every browser example needs its own production case", () => {
    assert.equal(new Set(rows.map((r) => r.id)).size, examples.length);
    assert.throws(() => checkInventory(visual, rows, examples.slice(1)), /missing example: E1/);
    const missing = examples.filter(
      (e) => key(e) !== key(rows.find((r) => r.id === "I2-project-local")),
    );
    assert.throws(() => checkInventory(visual, rows, missing), /missing example: I2-project-local/);
    assert.throws(() => indexCases(rows, []), /empty browser inventory/);
    const renamed = { ...examples[0], name: "stale title" };
    assert.throws(() => indexCases(rows, examples.with(0, renamed)), /unmapped/);
    const noProfile = { ...examples[0], tags: [{ name: "@builtin-only" }] };
    assert.throws(() => indexCases(rows, examples.with(0, noProfile)), /E1/);
    const hollow = { ...examples[0], steps: [] };
    assert.throws(() => indexCases(rows, examples.with(0, hollow)), /missing action or outcome/);
  });
  test("a setup error cannot prove a regression", () => {
    const row = { id: "control", fault: "wrong layer" };
    const marker = { testStepId: "step", body: row.fault };
    assert.throws(
      () => checkFault(row, { id: "step" }, { message: "Error: timeout" }, [marker]),
      /control/,
    );
    assert.throws(() => checkFault(row, { id: "later" }, {}, [marker]), /control/);
    assert.throws(() => checkLedger(index, []), /incomplete evidence/);
  });
}

export async function runAudit(visual, rows, [mode, directory, ...rest]) {
  assert.ok(
    !rest.length && ["--audit-cases", "--record-cases", "--test-audit"].includes(mode),
    "Use --audit-cases [directory], --record-cases directory or --test-audit",
  );
  const examples = await scenarios();
  const index = checkInventory(visual, rows, examples);
  if (mode === "--test-audit") {
    return testAudit(visual, rows, examples, index);
  }

  if (mode === "--record-cases") {
    assert.ok(directory, "missing report directory");
    const entries = await evidence(directory, index);
    checkLedger(index, entries);
    process.stdout.write(
      "[\n" + entries.map((entry) => "  " + JSON.stringify(entry)).join(",\n") + "\n]\n",
    );
    return;
  }

  const entries = JSON.parse(await readFile(ledger, "utf8"));
  checkLedger(index, entries);
  if (directory) {
    assert.deepEqual(await evidence(directory, index), entries, "replay differs from evidence");
  }

  for (const profile of profiles) {
    const proofs = entries.filter((e) => e[1] === profile);
    const total = proofs.reduce((n, e) => n + e.at(-1), 0);
    process.stdout.write(
      profile +
        ": " +
        proofs.length +
        " assertion failures and green reruns, " +
        total +
        " passing steps" +
        (directory ? " (replayed)" : " (recorded)") +
        "\n",
    );
  }
}
