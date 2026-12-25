import assert from "node:assert/strict";
import { test } from "node:test";

import { runSettingsOf } from "../../extensions/pi-claude-marketplace/domain/run-settings.ts";

for (const { raw, effort } of [
  { raw: "low", effort: "low" },
  { raw: "High", effort: "high" },
  { raw: " med ", effort: "medium" },
  { raw: "Medium", effort: "medium" },
  { raw: "XHIGH", effort: "xhigh" },
  { raw: "max\n", effort: "max" },
] as const) {
  test(`D-RG5-02: reads the effort ${JSON.stringify(raw)} as ${effort}`, () => {
    // act
    const settings = runSettingsOf({ name: "review", effort: raw });

    // assert
    assert.deepStrictEqual(settings, { effort, limits: [] });
  });
}

for (const { label, raw } of [
  { label: "a word that is no effort", raw: "banana" },
  { label: "the word auto", raw: "auto" },
  { label: "the Pi level off", raw: "off" },
  { label: "the Pi level minimal", raw: "minimal" },
  { label: "an empty string", raw: "" },
  { label: "a blank string", raw: "   " },
  { label: "a very long string", raw: "high".repeat(10_000) },
  { label: "an integer", raw: 42 },
  { label: "a boolean", raw: true },
  { label: "a list", raw: ["high"] },
  { label: "a mapping", raw: { level: "high" } },
  { label: "no value", raw: undefined },
]) {
  test(`D-RG5-02: gives no settings for an effort that is ${label}`, () => {
    // act
    const settings = runSettingsOf({ name: "review", effort: raw });

    // assert
    assert.strictEqual(settings, undefined);
  });
}

for (const { label, frontmatter } of [
  { label: "sets no effort", frontmatter: { name: "review" } },
  {
    label: "only inherits an effort",
    frontmatter: Object.create({ effort: "high" }) as Record<string, unknown>,
  },
  {
    label: "sets the effort under a __proto__ key",
    frontmatter: JSON.parse('{"__proto__": {"effort": "high"}}') as Record<string, unknown>,
  },
]) {
  test(`FMRUN-01: gives no settings for a frontmatter that ${label}`, () => {
    // act
    const settings = runSettingsOf(frontmatter);

    // assert
    assert.strictEqual(settings, undefined);
  });
}

for (const { label, raw, limits } of [
  { label: "a string", raw: "Bash(rm *), Write", limits: ["Bash(rm *)", "Write"] },
  { label: "a list", raw: ["Read", "Bash(echo *)"], limits: ["Read", "Bash(echo *)"] },
  { label: "a name given twice", raw: "Write Bash Write", limits: ["Write", "Bash"] },
  { label: "names it does not know", raw: "WebFetch, bash", limits: ["WebFetch", "bash"] },
]) {
  test(`FMRUN-02: reads the tool limits of ${label} in their order`, () => {
    // act
    const settings = runSettingsOf({ name: "guard", "disallowed-tools": raw });

    // assert
    assert.deepStrictEqual(settings, { effort: undefined, limits });
  });
}

test("FMRUN-02: gives the effort and the tool limits of one frontmatter together", () => {
  // act
  const settings = runSettingsOf({ effort: "low", "disallowed-tools": "Write" });

  // assert
  assert.deepStrictEqual(settings, { effort: "low", limits: ["Write"] });
});

for (const { label, frontmatter } of [
  { label: "an empty string", frontmatter: { "disallowed-tools": "" } },
  { label: "an empty list", frontmatter: { "disallowed-tools": [] } },
  { label: "a number", frontmatter: { "disallowed-tools": 3 } },
  {
    label: "a value it only inherits",
    frontmatter: Object.create({ "disallowed-tools": "Write" }) as Record<string, unknown>,
  },
]) {
  test(`FMRUN-02: gives no settings for tool limits that are ${label}`, () => {
    // act
    const settings = runSettingsOf(frontmatter);

    // assert
    assert.strictEqual(settings, undefined);
  });
}

test("FMRUN-05: gives settings with the trimmed model when a frontmatter sets only a model", () => {
  // act
  const settings = runSettingsOf({ name: "review", model: "  haiku " });

  // assert
  assert.deepStrictEqual(settings, { effort: undefined, limits: [], model: "haiku" });
});

test("FMRUN-05: keeps the model beside the effort and the tool limits", () => {
  // act
  const settings = runSettingsOf({ effort: "low", "disallowed-tools": "Write", model: "opus" });

  // assert
  assert.deepStrictEqual(settings, { effort: "low", limits: ["Write"], model: "opus" });
});

for (const { label, frontmatter } of [
  { label: "an empty string", frontmatter: { effort: "high", model: "" } },
  { label: "a blank string", frontmatter: { effort: "high", model: " \n " } },
  { label: "a number", frontmatter: { effort: "high", model: 5 } },
  { label: "a list", frontmatter: { effort: "high", model: ["haiku"] } },
  { label: "null", frontmatter: { effort: "high", model: null } },
  {
    label: "a value it only inherits",
    frontmatter: Object.assign(Object.create({ model: "haiku" }) as Record<string, unknown>, {
      effort: "high",
    }),
  },
]) {
  test(`FMRUN-05: leaves the model out for a model that is ${label}`, () => {
    // act
    const settings = runSettingsOf(frontmatter);

    // assert
    assert.deepStrictEqual(settings, { effort: "high", limits: [] });
  });
}

test("FMRUN-05: gives no settings for a frontmatter whose only model is blank", () => {
  // act
  const settings = runSettingsOf({ name: "review", model: "  " });

  // assert
  assert.strictEqual(settings, undefined);
});
