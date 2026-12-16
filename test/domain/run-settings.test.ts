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
    assert.deepStrictEqual(settings, { effort });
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
