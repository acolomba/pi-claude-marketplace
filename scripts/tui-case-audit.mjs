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
      example.steps.slice(0, row.step - 1).some((s) => s.type === "Action") &&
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
  const byId = new Map(examples.map((example) => [index.get(signature(example)).id, example]));
  for (const { id, fixture } of visual.filter((route) => route.id.startsWith("C8-"))) {
    const example = byId.get(id);
    const stored = example.steps.filter((step) => step.text.includes(" has the stored "));
    const expected = only(stored, id + " stored source").text;
    const { name, scope, stored: source } = only(fixture.markets, id + " stored source");
    assert.equal(
      `the marketplace "${name}" has the stored ${source.kind} source "${source.raw}" in the ${scope} scope`,
      expected,
      id + " stored source",
    );
  }

  // The cases before a browser opens have no route.
  const isAdmission = (id) => /^A\d/u.test(id);
  requireSet(
    rows.filter((r) => !isAdmission(r.id)).map((r) => r.id),
    visual.map((c) => c.id),
    "visual cases",
  );
  requireSet(
    rows.map((r) => r.id).filter(isAdmission),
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
      "A7-hosted",
      "A7-url",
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
  assert.ok(planned[0]?.hookId && planned.at(-1)?.hookId, row.id + " missing setup or cleanup");
  const body = planned.filter((s) => s.pickleStepId);
  assert.deepEqual(
    body.map((s) => s.pickleStepId),
    pickle.steps.map((s) => s.id),
    row.id + " step order",
  );
  assert.equal(results.length, planned.length, row.id + " unfinished");
  assert.deepEqual(
    results.map((r) => r.testStepId),
    planned.map((s) => s.id),
    row.id + " result order",
  );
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
    const rows = selected(index, profile);
    if (!rows.length) {
      continue;
    }

    const report = (color) =>
      readReport(
        path.join(directory, color + "-" + profile + ".ndjson"),
        index,
        profile,
        color === "red",
      );
    const red = await report("red");
    const green = await report("green");
    for (const row of rows) {
      entries.push([...evidenceKey(row, profile), red.get(row.id), green.get(row.id)]);
    }
  }

  return entries;
}

function ledgerOrder(index) {
  return profiles.flatMap((profile) => selected(index, profile).map((row) => ({ row, profile })));
}

function checkLedger(index, entries) {
  const rows = ledgerOrder(index);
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

function reportIndex(index, mode, ids) {
  if (mode !== "--record-selected") {
    return index;
  }

  const names = (ids ?? "").split(",");
  const requested = new Set(names);
  const subset = new Map([...index].filter(([, row]) => requested.has(row.id)));
  assert.ok(
    !requested.has("") && requested.size === names.length && subset.size === names.length,
    "invalid case selection: " + names.join(","),
  );
  return subset;
}

function combineEvidence(index, subset, fresh, previous) {
  // A selected proof must come from this run, even when the ledger has a valid old copy.
  checkLedger(subset, fresh);
  const proofKey = ([id, profile]) => JSON.stringify([id, profile]);
  const replaced = new Set(fresh.map(proofKey));
  const retained = previous.filter((entry) => !replaced.has(proofKey(entry)));
  const proofs = new Map();
  for (const entry of [...retained, ...fresh]) {
    const key = proofKey(entry);
    assert.ok(!proofs.has(key), "duplicate proof " + key);
    proofs.set(key, entry);
  }

  const entries = ledgerOrder(index).map(({ row, profile }) => {
    const entry = proofs.get(proofKey([row.id, profile]));
    assert.ok(entry, row.id + " missing proof for " + profile);
    return entry;
  });
  assert.equal(proofs.size, entries.length, "unexpected proof");
  checkLedger(index, entries);
  return entries;
}

function testAudit(visual, rows, examples, index) {
  test("paired source kind and raw address must match the scenario", () => {
    for (const [id, field, replacement] of [
      ["C8-apostrophe", "kind", "url"],
      ["C8-apostrophe-info", "kind", "hosted"],
      ["C8-question", "raw", "https://example.test/m"],
    ]) {
      const changed = structuredClone(visual);
      changed.find((route) => route.id === id).fixture.markets[0].stored[field] = replacement;
      assert.throws(() => checkInventory(changed, rows, examples), /stored source/u);
    }
  });
  test("focused recording rejects empty, repeated and unknown case IDs", async () => {
    for (const ids of ["", "M3-left,", "M3-left,M3-left", "unknown"]) {
      await assert.rejects(
        runAudit(visual, rows, ["--record-selected", "missing", ids]),
        /invalid case selection/,
      );
    }
  });
  test("the nominated outcome must follow an action", () => {
    const first = index.get(signature(examples[0]));
    const reversed = {
      ...examples[0],
      steps: [
        { type: "Outcome", text: first.target },
        { type: "Action", text: "too late" },
      ],
    };
    assert.throws(() => indexCases([{ ...first, step: 1 }], [reversed]), /missing action/);
  });
  test("every browser example needs its own production case", () => {
    assert.equal(new Set(rows.map((r) => r.id)).size, examples.length);
    const { id } = index.get(signature(examples[0]));
    assert.throws(
      () => checkInventory(visual, rows, examples.slice(1)),
      new RegExp("missing example: " + id),
    );
    const missing = examples.filter(
      (e) => key(e) !== key(rows.find((r) => r.id === "I2-project-local")),
    );
    assert.throws(() => checkInventory(visual, rows, missing), /missing example: I2-project-local/);
    assert.throws(() => indexCases(rows, []), /empty browser inventory/);
    const renamed = { ...examples[0], name: "stale title" };
    assert.throws(() => indexCases(rows, examples.with(0, renamed)), /unmapped/);
    const noProfile = { ...examples[0], tags: [{ name: "@builtin-only" }] };
    assert.throws(() => indexCases(rows, examples.with(0, noProfile)), new RegExp(id));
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
    const result = {
      message:
        "AssertionError [ERR_ASSERTION]\n    at /features/step_definitions/plugin/picker.steps.ts:1:1",
    };
    assert.equal(checkFault(row, { id: "step" }, result, [marker]), "plugin/picker.steps.ts:1");
    assert.throws(() => checkFault(row, { id: "later" }, result, [marker]), /control/);
    assert.throws(
      () => checkFault(row, { id: "step" }, result, [{ ...marker, body: "lost sibling" }]),
      /control/,
    );
    assert.throws(() => checkLedger(index, []), /incomplete evidence/);
  });
  test("focused proofs replace only executed rows and preserve both profiles", () => {
    const subset = reportIndex(index, "--record-selected", "M3-tab,M3-left");
    const proofs = (cases, source) =>
      ledgerOrder(cases).map(({ row, profile }) => [
        ...evidenceKey(row, profile),
        source,
        row.steps,
      ]);
    const previous = proofs(index, "old.steps.ts:1");
    const fresh = proofs(subset, "new.steps.ts:2");
    const combined = combineEvidence(index, subset, fresh, previous);
    assert.deepEqual(
      combined.filter(([id]) => id === "M3-left" || id === "M3-tab"),
      fresh,
    );
    assert.deepEqual(
      combined.filter(([, profile]) => profile === "builtin"),
      previous.filter(([, profile]) => profile === "builtin"),
    );
    assert.throws(() => combineEvidence(index, subset, fresh.slice(1), previous), /incomplete/);
    const both = reportIndex(index, "--record-selected", "I10");
    const adapterOnly = proofs(both, "new.steps.ts:2").filter(([, p]) => p === "adapter");
    assert.throws(() => combineEvidence(index, both, adapterOnly, previous), /incomplete/);
    const stale = previous.with(0, previous[0].with(2, "stale"));
    assert.throws(() => combineEvidence(index, subset, fresh, stale), /stale or absent/);
    for (const mode of ["--record-cases", "--audit-cases"]) {
      assert.throws(() => checkLedger(reportIndex(index, mode), fresh), /incomplete evidence/);
    }
  });
}

export async function runAudit(visual, rows, [mode, directory, ...rest]) {
  const examples = await scenarios();
  const index = checkInventory(visual, rows, examples);
  const focused = mode === "--record-selected";
  assert.ok(
    focused
      ? rest.length === 1
      : !rest.length && ["--audit-cases", "--record-cases", "--test-audit"].includes(mode),
    "Use --audit-cases [directory], --record-cases directory, --record-selected directory ID,ID or --test-audit",
  );
  if (mode === "--test-audit") {
    assert.equal(directory, undefined);
    return testAudit(visual, rows, examples, index);
  }

  const subset = reportIndex(index, mode, rest[0]);
  if (mode === "--record-cases" || focused) {
    assert.ok(directory, "missing report directory");
    const fresh = await evidence(directory, subset);
    const entries = combineEvidence(
      index,
      subset,
      fresh,
      focused ? JSON.parse(await readFile(ledger, "utf8")) : [],
    );
    process.stdout.write(
      "[\n" + entries.map((entry) => "  " + JSON.stringify(entry)).join(",\n") + "\n]\n",
    );
    return;
  }

  const entries = JSON.parse(await readFile(ledger, "utf8"));
  checkLedger(index, entries);
  if (directory !== undefined) {
    assert.ok(directory, "missing report directory");
    assert.deepEqual(await evidence(directory, subset), entries, "replay differs from evidence");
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
