import assert from "node:assert/strict";
import { test } from "node:test";

import { prepareImportHeaders } from "../../../extensions/pi-claude-marketplace/orchestrators/import/headers.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { marketplaceHeaders } from "../../../extensions/pi-claude-marketplace/persistence/secrets-io.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

test("only a marker and the helper reach the import plan", async (t) => {
  const { cwd } = await createHermeticEnvironment(t, "import-header-");
  const scope = "project";
  const url = "https://example.com/tools.json";
  const headers = { Authorization: "example" };
  const entry = {
    scope,
    marketplace: "demo",
    source: url,
    options: { headers, headersHelper: "command" },
  } as const;
  const other = { scope, marketplace: "local", source: "./local" } as const;
  const plan = {
    scope,
    marketplacesToEnsure: [entry, other],
    pluginsToInstall: [],
    skippedPlugins: [],
    diagnostics: [],
  } as const;
  const conflicting = {
    ...entry,
    marketplace: "other",
    options: { headers: { Authorization: "other" } },
  };
  assert.throws(
    () => prepareImportHeaders({ ...plan, marketplacesToEnsure: [entry, conflicting] }, cwd),
    /Conflicting headers/,
  );
  const { safe, save } = prepareImportHeaders(plan, cwd);
  await assert.rejects(
    marketplaceHeaders(
      { kind: "hosted", url, raw: url, useStoredHeaders: true },
      locationsFor(scope, cwd),
    ),
    /unavailable/,
  );
  await save();
  assert.deepEqual(safe.marketplacesToEnsure, [
    { ...entry, options: { headersHelper: "command", useStoredHeaders: true } },
    other,
  ]);
  const again = prepareImportHeaders(safe, cwd);
  await again.save();
  assert.deepEqual(again.safe, safe);
  assert.deepEqual(
    await marketplaceHeaders(
      { kind: "hosted", url, raw: url, useStoredHeaders: true },
      locationsFor(scope, cwd),
    ),
    headers,
  );
  assert.throws(
    () =>
      prepareImportHeaders(
        { ...plan, marketplacesToEnsure: [{ ...entry, source: "./local" }] },
        cwd,
      ),
    /HTTPS catalog/,
  );
});
