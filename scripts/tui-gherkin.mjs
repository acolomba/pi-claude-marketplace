/** @fileoverview Compile the TUI features with Cucumber's own Gherkin parser. */

import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";

const cucumber = createRequire(import.meta.resolve("@cucumber/cucumber"));
const { generateMessages } = cucumber("@cucumber/gherkin");
const { IdGenerator } = cucumber("@cucumber/messages");

export async function scenarios() {
  const folder = "features/plugin/tui";
  const result = [];
  for (const file of (await readdir(folder)).filter((name) => name.endsWith(".feature"))) {
    const uri = folder + "/" + file;
    const source = await readFile(uri, "utf8");
    const messages = generateMessages(source, uri, "text/x.cucumber.gherkin+plain", {
      includeGherkinDocument: true,
      includePickles: true,
      newId: IdGenerator.incrementing(),
    });
    const examples = new Map();
    for (const { gherkinDocument, parseError, pickle } of messages) {
      assert.equal(parseError, undefined);
      loadExamples(gherkinDocument, examples);
      if (pickle) {
        result.push({ ...pickle, example: examples.get(pickle.astNodeIds[1]) ?? [] });
      }
    }
  }

  return result;
}

function loadExamples(gherkinDocument, examples) {
  for (const child of gherkinDocument?.feature.children ?? []) {
    for (const block of child.scenario?.examples ?? []) {
      for (const row of block.tableBody) {
        examples.set(
          row.id,
          row.cells.map((cell) => cell.value),
        );
      }
    }
  }
}
