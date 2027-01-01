import assert from "node:assert/strict";
import test from "node:test";
import { supportFixture, supportInfo, supportStatus, inspectFixture } from "./support.mjs";

test("missing companions do not invent partial compatibility", () => {
  const plugin = supportFixture(6);
  assert.equal(supportStatus(plugin), "available");
  assert.match(supportInfo(plugin).join("\n"), /requires pi-subagents/);
  assert.match(supportInfo(plugin).join("\n"), /requires @quintinshaw\/pi-dynamic-workflows/);
});

test("unavailable reasons distinguish unsupported-only content and malformed hooks", () => {
  assert.match(supportInfo(supportFixture(3)).join("\n"), /only lspServers/);
  assert.match(supportInfo(supportFixture(4)).join("\n"), /missing its required command/);
  for (const index of [3, 4]) {
    assert.equal(supportStatus(supportFixture(index)), "unavailable");
    assert.match(supportInfo(supportFixture(index)).join("\n"), /Partial cannot override/);
  }
});

test("unset options retain their names without inventing an input flow", () => {
  const plugin = supportFixture(5);
  assert.equal(supportStatus(plugin), "partially available");
  assert.match(supportInfo(plugin).join("\n"), /\{options not set\} workspace, apiToken/);
});

test("MCP examples separate implementation support and runtime readiness", () => {
  assert.equal(supportStatus(supportFixture(7)), "partially available");
  assert.match(supportInfo(supportFixture(7)).join("\n"), /SSE is unsupported by built-in MCP/);
  for (const index of [8, 9, 17]) assert.equal(supportStatus(supportFixture(index)), "available");
  assert.match(supportInfo(supportFixture(8)).join("\n"), /disconnected/);
  assert.match(supportInfo(supportFixture(9)).join("\n"), /none active/);
  assert.match(supportInfo(supportFixture(17)).join("\n"), /awaiting project trust/);
});

test("prospective degradation never relabels the clean installation as partially installed", () => {
  assert.equal(supportStatus(supportFixture(10)), "upgradable");
  assert.equal(supportStatus(supportFixture(11)), "partially upgradable");
  assert.equal(supportFixture(11).partial, false);
  assert.match(supportInfo(supportFixture(11)).join("\n"), /current installation is supported/);
  assert.equal(supportStatus(supportFixture(12)), "disabled");
  assert.equal(supportStatus(supportFixture(13)), "partially installed");
});

test("fetch resolves an unknown source to its concrete partial verdict", () => {
  const cold = supportFixture(18);
  assert.equal(supportStatus(cold), "remote");
  assert.deepEqual(supportInfo(cold), ["Compatibility unknown until the source is fetched."]);
  const inspected = { ...cold, ...inspectFixture(cold) };
  assert.equal(supportStatus(inspected), "partially available");
  assert.match(supportInfo(inspected).join("\n"), /WebSocket transport/);
  assert.equal(cold.remote, true);
  assert.deepEqual(inspectFixture(inspected), {});
});

test("per-handler losses and bundle failures remain distinct from workflow warnings", () => {
  assert.match(
    supportInfo(supportFixture(14)).join("\n"),
    /SessionStart prompt.*this handler is dropped/,
  );
  assert.match(supportInfo(supportFixture(15)).join("\n"), /\.mcpb bundle/);
  assert.equal(supportStatus(supportFixture(16)), "available");
  assert.match(supportInfo(supportFixture(16)).join("\n"), /Workflow publish.ts was skipped/);
});

test("fetch can resolve clean or structurally unavailable without partial ambiguity", () => {
  for (const [index, expected] of [
    [2, "available"],
    [19, "unavailable"],
  ]) {
    const cold = supportFixture(index);
    assert.equal(supportStatus(cold), "remote");
    assert.equal(supportStatus({ ...cold, ...inspectFixture(cold) }), expected);
  }
});
