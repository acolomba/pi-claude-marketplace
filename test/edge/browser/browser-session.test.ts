import assert from "node:assert/strict";
import test from "node:test";

import { createBrowserSession } from "../../../extensions/pi-claude-marketplace/edge/browser/browser-session.ts";

test("PBO-06: a session has no due reload until something changed, and then keeps it", () => {
  // arrange
  const session = createBrowserSession();

  // act
  const before = session.reloadDue;
  session.changed();
  const first = session.reloadDue;
  session.changed();
  const second = session.reloadDue;

  // assert
  assert.deepStrictEqual([before, first, second], [false, true, true]);
});

test("PBO-06: a change in one session makes no reload due in another", () => {
  // arrange
  const changed = createBrowserSession();
  const other = createBrowserSession();

  // act
  changed.changed();

  // assert
  assert.equal(changed.reloadDue, true);
  assert.equal(other.reloadDue, false);
});
