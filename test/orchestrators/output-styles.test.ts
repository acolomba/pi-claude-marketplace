import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { test } from "node:test";

import {
  activeOutputStyle,
  readOutputStyles,
} from "../../extensions/pi-claude-marketplace/orchestrators/output-styles.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { pluginRecord, seedState, stateFor } from "./scope-state-seeds.ts";

test("a trusted project's first forced style overrides the saved user choice", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "style-scope-");
  const user = locationsFor("user", cwd);
  const project = locationsFor("project", cwd);
  const chosen = {
    name: "demo:Warm",
    description: "",
    prompt: "Be friendly.",
    keepCodingInstructions: true,
    forceForPlugin: false,
  };
  const forced = { ...chosen, name: "work:Short", prompt: "Keep it short.", forceForPlugin: true };
  const later = { ...forced, name: "work:Other" };
  await seedState(
    user.extensionRoot,
    stateFor("user", cwd, {
      demo: { ...pluginRecord("demo", true), outputStyles: [chosen] },
      plain: pluginRecord("plain", true),
    }),
  );
  await seedState(
    project.extensionRoot,
    stateFor("project", cwd, {
      work: { ...pluginRecord("work", true), outputStyles: [forced, later] },
    }),
  );
  await writeFile(user.baseConfigJsonPath, '{"outputStyle":"demo:Warm"}');

  // act
  const trusted = await readOutputStyles(cwd, true);
  const untrusted = await readOutputStyles(cwd, false);

  // assert
  assert.deepStrictEqual(trusted, { styles: [chosen, forced, later], selected: "demo:Warm" });
  assert.deepStrictEqual(untrusted, { styles: [chosen], selected: "demo:Warm" });
  assert.deepStrictEqual(activeOutputStyle(trusted.styles, trusted.selected), forced);
  assert.deepStrictEqual(activeOutputStyle(untrusted.styles, untrusted.selected), chosen);
  assert.strictEqual(activeOutputStyle(untrusted.styles, "missing"), undefined);
});
