import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { CLAUDE_CODE_VERSION } from "../../extensions/pi-claude-marketplace/domain/claude-code-version.ts";
import {
  earlierReleaseNote,
  engineInfoNote,
  engineMisfit,
  engineRangeError,
  localFolderEngineNote,
} from "../../extensions/pi-claude-marketplace/domain/engine-range.ts";

function engines(range: unknown) {
  return { "claude-code": range };
}

describe("engineMisfit", () => {
  test("ignores absent, inherited, unusable and satisfied ranges", () => {
    // arrange
    const declarations: unknown[] = [
      undefined,
      {},
      [],
      "text",
      1,
      null,
      { node: "*" },
      Object.create(engines(">99")),
      engines(1),
      engines(" "),
      engines("*"),
      engines("latest"),
      engines(">99".padEnd(4097)),
    ];

    // act
    const refusals = declarations.map((declaration) => engineMisfit(declaration, undefined));

    // assert
    assert.deepEqual(
      refusals,
      declarations.map(() => undefined),
    );
  });

  test("uses the first usable range, including one of exactly 4096 characters", () => {
    // arrange
    const entry = engines(">99".padEnd(4096));

    // act
    const answers = [engines("*"), engines("latest"), engines("<1")].map((manifest) =>
      engineMisfit(manifest, entry, "2.1.358"),
    );

    // assert
    assert.deepEqual(answers, [
      undefined,
      { range: ">99", needsNewer: true },
      { range: "<1", needsNewer: false },
    ]);
  });

  for (const range of [
    ">=2.1.400",
    "^2.1.400",
    "=2.1.400",
    ">2.1.358",
    ">=2.1.359-0",
    "^1.0.0 || >=2.1.400",
    "<2.1.358",
    "2.1.0 - 2.1.300",
    "2.1.100",
  ]) {
    test("reports which direction would satisfy " + range, () => {
      // arrange
      const needsNewer = !["<2.1.358", "2.1.0 - 2.1.300", "2.1.100"].includes(range);

      // act
      const mismatch = engineMisfit(engines(range), undefined, "2.1.358");

      // assert
      assert.deepEqual(mismatch, { range, needsNewer });
    });
  }

  test("flattens a range and shows at most 200 characters", () => {
    // arrange
    const range = ">99 ".repeat(49) + ">999";

    // act
    const shown = [range, range + "9", ">99\n<101"].map(
      (text) => engineMisfit(engines(text), undefined)?.range,
    );

    // assert
    assert.deepEqual(shown, [range, range, ">99 <101"]);
  });
});

const versions = [
  ["2", " 2"],
  [undefined, ""],
  ["\u001b[31ma\nb", " a b"],
  ["v".repeat(65), " " + "v".repeat(64)],
] as const;
function sentenceFor(shown: string): string {
  return (
    '"tool"' +
    shown +
    " needs Claude Code >99. This extension follows Claude Code " +
    CLAUDE_CODE_VERSION +
    "."
  );
}

describe("engineRangeError", () => {
  for (const [version, shown] of versions) {
    const sentence = sentenceFor(shown);
    test("keeps the raw version and cleans the message for " + JSON.stringify(version), () => {
      // arrange
      const misfit = { range: ">99", needsNewer: true };

      // act
      const error = engineRangeError("tool", version, misfit);

      // assert
      assert.equal(error.version, version);
      assert.equal(error.message, sentence + " Update pi-claude-marketplace.");
    });
  }

  test("suggests a newer plugin when the range ends below the followed release", () => {
    // arrange
    const misfit = { range: "<1", needsNewer: false };

    // act
    const error = engineRangeError("tool", undefined, misfit);

    // assert
    assert.equal(
      error.message,
      '"tool" needs Claude Code <1. This extension follows Claude Code ' +
        CLAUDE_CODE_VERSION +
        ". A newer version of the plugin may fit.",
    );
  });
});
describe("localFolderEngineNote", () => {
  for (const [version, shown] of versions) {
    const sentence = sentenceFor(shown);
    test("explains the local exception for " + JSON.stringify(version), () => {
      // arrange
      const misfit = { range: ">99", needsNewer: true };

      // act
      const note = localFolderEngineNote("tool", version, misfit);

      // assert
      assert.equal(
        note,
        sentence + " It is installed anyway, because its marketplace is a local folder.",
      );
    });
  }
});

describe("engineInfoNote", () => {
  for (const [version, shown] of versions) {
    test("describes the running copy at " + JSON.stringify(version), () => {
      // arrange
      const misfit = { range: ">99", needsNewer: true };

      // act
      const note = engineInfoNote(version, misfit, true);

      // assert
      assert.equal(
        note,
        sentenceFor(shown).replace('"tool"', version === undefined ? "The plugin" : "version") +
          " Update pi-claude-marketplace. The installed plugin keeps running.",
      );
    });
  }

  test("leaves out the running claim for a disabled record", () => {
    // arrange
    const misfit = { range: "<1", needsNewer: false };

    // act
    const note = engineInfoNote("2", misfit, false);

    // assert
    assert.equal(
      note,
      "version 2 needs Claude Code <1. This extension follows Claude Code " +
        CLAUDE_CODE_VERSION +
        ". A newer version of the plugin may fit.",
    );
  });
});

test("the explanation bounds both displayed versions and removes control characters", () => {
  // arrange
  const version = "\u001b[31m2\n" + "x".repeat(70);
  const installed = "1\t" + "y".repeat(70);

  // act
  const note = earlierReleaseNote(installed, {
    version,
    misfit: { range: ">99", needsNewer: true },
  });

  // assert
  assert.equal(
    note,
    `1 ${"y".repeat(62)} is the newest release that works with Claude Code ${CLAUDE_CODE_VERSION}. Release 2 ${"x".repeat(62)} needs Claude Code >99.`,
  );
});

test("an unversioned offer is identified by its marketplace", () => {
  // arrange
  const misfit = { range: "<1", needsNewer: false };

  // act
  const note = earlierReleaseNote("1.0.0", { version: undefined, misfit });

  // assert
  assert.equal(
    note,
    `1.0.0 is the newest release that works with Claude Code ${CLAUDE_CODE_VERSION}. The release that the marketplace offers needs Claude Code <1.`,
  );
});
