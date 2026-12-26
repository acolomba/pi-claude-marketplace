import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { readLedger, rowProblems } from "./parity-ledger.mjs";
import { PAGE_ROOT, renderPages } from "./parity-pages.mjs";

// Writes the pages of the parity ledger. `npm run check:parity` compares them with the ledger.

const projectRoot = path.resolve(fileURLToPath(new URL("..", import.meta.url)));

function main() {
  const areas = readLedger(projectRoot);

  if (areas.some(({ rows }) => rows.some((row) => rowProblems(row).length > 0))) {
    throw new Error("The ledger has a row with a wrong shape. Run npm run check:parity.");
  }

  mkdirSync(path.join(projectRoot, PAGE_ROOT), { recursive: true });

  for (const [page, content] of renderPages(areas)) {
    writeFileSync(path.join(projectRoot, page), content);
    process.stdout.write(`Wrote ${page}\n`);
  }
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
