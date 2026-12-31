import assert from "node:assert/strict";
import { test } from "node:test";

import { frontmatterSizeWarning } from "../../extensions/pi-claude-marketplace/shared/frontmatter-size.ts";

const LIMIT = "é".repeat(32_768);

for (const { label, source } of [
  { label: "a long body without fences", source: LIMIT + "x" },
  { label: "a header between padded fences", source: `--- \t\n${LIMIT}\n--- \t\n${LIMIT}` },
  { label: "a missing closing fence", source: `---\n${LIMIT}x` },
  { label: "exactly 64 KB and a long body", source: `---\r\n${LIMIT}\r\n---\r\n${LIMIT}` },
]) {
  test(`allows ${label}`, () => {
    // arrange
    const file = "review.md";

    // act
    const warning = frontmatterSizeWarning(source, file);

    // assert
    assert.strictEqual(warning, undefined);
  });
}

for (const newline of ["\n", "\r", "\r\n"]) {
  test(`reports 65,537 bytes after a byte order mark with ${JSON.stringify(newline)} line endings`, () => {
    // arrange
    const source = ["\uFEFF---", LIMIT + "x", "---"].join(newline);

    // act
    const warning = frontmatterSizeWarning(source, "review.md");

    // assert
    assert.strictEqual(warning, 'Skipped "review.md" because its frontmatter exceeds 64 KB.');
  });
}

test("counts an indented rule as YAML and stops at Pi's first closing fence", () => {
  // arrange
  const source = `---\nbody: |\n  ---\n  ${LIMIT}\n----\nBody.`;

  // act
  const warning = frontmatterSizeWarning(source, "ship.md");

  // assert
  assert.strictEqual(warning, 'Skipped "ship.md" because its frontmatter exceeds 64 KB.');
});

for (const { label, source } of [
  { label: "a four-dash line before the closing fence", source: `---\n----\n${LIMIT}\n---\n` },
  { label: "an opening fence that only Pi accepts", source: `---x\n${LIMIT}\n---\n` },
]) {
  test(`enforces the size limit with ${label}`, () => {
    // arrange
    const file = "review.md";

    // act
    const warning = frontmatterSizeWarning(source, file);

    // assert
    assert.strictEqual(warning, 'Skipped "review.md" because its frontmatter exceeds 64 KB.');
  });
}
