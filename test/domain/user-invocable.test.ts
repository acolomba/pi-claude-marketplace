import assert from "node:assert/strict";
import { test } from "node:test";

import {
  isUserInvocable,
  userInvocableRefusal,
} from "../../extensions/pi-claude-marketplace/domain/user-invocable.ts";
import { parseFrontmatter } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

/** The frontmatter Pi parses from a skill file whose only key is `user-invocable: <written>`. */
function frontmatterOf(written: string): Record<string, unknown> {
  return parseFrontmatter(`---\nuser-invocable: ${written}\n---\n\nBody.\n`).frontmatter;
}

for (const { written, userInvocable } of [
  { written: "true", userInvocable: true },
  { written: "TRUE", userInvocable: true },
  { written: "True", userInvocable: true },
  { written: '"true"', userInvocable: true },
  { written: '"True"', userInvocable: true },
  { written: "yes", userInvocable: true },
  { written: "YES", userInvocable: true },
  { written: '"yes"', userInvocable: true },
  { written: "on", userInvocable: true },
  { written: "On", userInvocable: true },
  { written: "1", userInvocable: true },
  { written: '"1"', userInvocable: true },
  { written: "1.0", userInvocable: true },
  { written: "0x1", userInvocable: true },
  { written: "false", userInvocable: false },
  { written: "False", userInvocable: false },
  { written: '"false"', userInvocable: false },
  { written: '"FALSE"', userInvocable: false },
  { written: "no", userInvocable: false },
  { written: '"no"', userInvocable: false },
  { written: "off", userInvocable: false },
  { written: "0", userInvocable: false },
  { written: "2", userInvocable: false },
  { written: '""', userInvocable: false },
  { written: "", userInvocable: false },
  { written: "null", userInvocable: false },
  { written: "~", userInvocable: false },
  { written: "[]", userInvocable: false },
  { written: "[true]", userInvocable: false },
  { written: "maybe", userInvocable: false },
  { written: "Y", userInvocable: false },
  { written: '" true "', userInvocable: false },
]) {
  test(`D-RG8-03: user-invocable written as ${JSON.stringify(written)} reads as ${userInvocable}`, () => {
    // arrange
    const frontmatter = frontmatterOf(written);

    // act
    const invocable = isUserInvocable(frontmatter);

    // assert
    assert.strictEqual(invocable, userInvocable);
  });
}

test("D-RG8-03: a frontmatter with no user-invocable key reads as user-invocable", () => {
  // arrange
  const { frontmatter } = parseFrontmatter("---\nname: quiet\n---\n\nBody.\n");

  // act
  const invocable = isUserInvocable(frontmatter);

  // assert
  assert.strictEqual(invocable, true);
});

test("D-RG8-03: an inherited user-invocable key does not count", () => {
  // arrange
  const frontmatter = Object.create({ "user-invocable": false }) as Record<string, unknown>;

  // act
  const invocable = isUserInvocable(frontmatter);

  // assert
  assert.strictEqual(invocable, true);
});

for (const { label, text } of [
  { label: "a bare string", text: "---\njust text\n---\n\nBody.\n" },
  { label: "a list", text: "---\n- user-invocable\n- false\n---\n\nBody.\n" },
]) {
  test(`D-RG8-03: a frontmatter that is ${label}, not a mapping, reads as user-invocable`, () => {
    // arrange
    const { frontmatter } = parseFrontmatter(text);

    // act
    const invocable = isUserInvocable(frontmatter);

    // assert
    assert.strictEqual(invocable, true);
  });
}

for (const { typedName, expected } of [
  {
    typedName: "skill:demo-quiet",
    expected:
      'This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.',
  },
  {
    typedName: "hush",
    expected:
      'This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "hush" skill for you.',
  },
]) {
  test(`D-RG8-01: the refusal of the typed ${typedName} names it as typed in Claude Code's text`, () => {
    // arrange
    const name = typedName;

    // act
    const refusal = userInvocableRefusal(name);

    // assert
    assert.strictEqual(refusal, expected);
  });
}
