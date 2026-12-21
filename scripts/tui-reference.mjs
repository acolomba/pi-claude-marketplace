/** @fileoverview Checks isolation of the two Pi browser launchers. */

// fallow-ignore-file unused-file -- node invokes this standalone probe directly.

import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { piArguments } from "../features/lib/pi-rpc.ts";

if (import.meta.main && process.argv[2] === "--probe") {
  test("the reference terminal loads only the browser wrapper", () => {
    const reference = { reference: "browser" };
    const args = piArguments("tui", [], reference);
    assert.deepEqual(args.slice(args.indexOf("--extension")), [
      "--extension",
      fileURLToPath(import.meta.url),
    ]);
    assert.ok(args.includes("--offline"));
    for (const mode of ["tui", "rpc", "json"]) {
      assert.equal(
        piArguments(mode).at(-1),
        path.resolve(import.meta.dirname, "../extensions/pi-claude-marketplace/index.ts"),
      );
    }

    assert.throws(() => piArguments("rpc", [], reference), /reference/i);
    assert.throws(() => piArguments("json", [], reference), /reference/i);
    assert.throws(() => piArguments("tui", ["extra"], reference), /reference/i);
    assert.throws(() => piArguments("tui", [], { reference: "/tmp/arbitrary" }), /reference/i);
  });
}
