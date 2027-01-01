import assert from "node:assert/strict";
import test from "node:test";

import {
  createTabKey,
  pluginMenuSuggestions,
} from "../../../extensions/pi-claude-marketplace/edge/completions/terminal-menu.ts";

import type { AutocompleteProvider } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type Suggestions = Awaited<ReturnType<AutocompleteProvider["getSuggestions"]>>;

const FILES = { items: [{ label: "notes.md", value: "notes.md" }], prefix: "" };

const AUTOAPPLY_VALUES = {
  items: [
    { label: "on", value: "autoapply on " },
    { label: "off", value: "autoapply off " },
    { label: "inherit", value: "autoapply inherit " },
  ],
  prefix: "autoapply",
};

/**
 * Pi's own provider: `menus` maps a line to its menu, and a forced request
 * gets file names. `requests` lists each line asked for and its force option.
 */
function piProvider(menus: Readonly<Record<string, Suggestions>>): {
  current: AutocompleteProvider;
  requests: [line: string, force: boolean | undefined][];
} {
  const requests: [line: string, force: boolean | undefined][] = [];
  const current = {
    getSuggestions: (lines, cursorLine, cursorCol, options) => {
      const line = (lines[cursorLine] ?? "").slice(0, cursorCol);
      requests.push([line, options.force]);
      return Promise.resolve(options.force === true ? FILES : (menus[line] ?? null));
    },
    applyCompletion: () => {
      throw new Error("a suggestion request must not apply a completion");
    },
  } satisfies AutocompleteProvider;
  return { current, requests };
}

/**
 * Asks for the menu of `line` with the cursor at its end, as Pi does: typing
 * opens a menu unforced, and Tab and a Tab menu's refresh force the request.
 */
function requester(
  current: AutocompleteProvider,
): (line: string, asked: "typing" | "tab" | "refresh") => Promise<Suggestions> {
  let tabPressed = false;
  const getSuggestions = pluginMenuSuggestions(current, () => tabPressed);
  const { signal } = new AbortController();
  return (line, asked) => {
    tabPressed = asked === "tab";
    return getSuggestions([line], 0, line.length, { signal, force: asked !== "typing" });
  };
}

test("typing a command that can run as typed opens no menu", async () => {
  // arrange
  const { current } = piProvider({ "/claude:plugin autoapply": AUTOAPPLY_VALUES });
  const request = requester(current);

  // act
  const suggestions = await request("/claude:plugin autoapply", "typing");

  // assert
  assert.strictEqual(suggestions, null);
});

test("typing a bare marketplace reference opens no menu of file names", async () => {
  // arrange
  const { current } = piProvider({
    "/claude:plugin update @hub": {
      items: [{ label: "hub.md", value: "@hub.md" }],
      prefix: "@hub",
    },
  });
  const request = requester(current);

  // act
  const suggestions = await request("/claude:plugin update @hub", "typing");

  // assert
  assert.strictEqual(suggestions, null);
});

test("typing an unfinished argument opens its menu", async () => {
  // arrange
  const menu = { items: [{ label: "on", value: "autoapply on " }], prefix: "autoapply o" };
  const { current } = piProvider({ "/claude:plugin autoapply o": menu });
  const request = requester(current);

  // act
  const suggestions = await request("/claude:plugin autoapply o", "typing");

  // assert
  assert.deepStrictEqual(suggestions, menu);
});

test("Tab offers the arguments of a command that can run as typed", async () => {
  // arrange
  const { current, requests } = piProvider({ "/claude:plugin autoapply": AUTOAPPLY_VALUES });
  const request = requester(current);

  // act
  const suggestions = await request("/claude:plugin autoapply", "tab");

  // assert
  assert.deepStrictEqual(suggestions, AUTOAPPLY_VALUES);
  assert.deepStrictEqual(requests, [["/claude:plugin autoapply", false]]);
});

test("Tab offers file names where the command offers no argument", async () => {
  // arrange
  const { current } = piProvider({});
  const request = requester(current);

  // act
  const suggestions = await request("/claude:plugin marketplace add ./", "tab");

  // assert
  assert.deepStrictEqual(suggestions, FILES);
});

test("a refresh of a Tab menu closes it once the command can run as typed", async () => {
  // arrange
  const { current } = piProvider({
    "/claude:plugin autoapply o": AUTOAPPLY_VALUES,
    "/claude:plugin autoapply on": {
      items: [{ label: "on", value: "autoapply on " }],
      prefix: "autoapply on",
    },
  });
  const request = requester(current);

  // act
  const unfinished = await request("/claude:plugin autoapply o", "refresh");
  const finished = await request("/claude:plugin autoapply on", "refresh");

  // assert
  assert.deepStrictEqual([unfinished, finished], [AUTOAPPLY_VALUES, null]);
});

test("a refresh of a Tab menu offers no file names where no argument is left", async () => {
  // arrange
  const { current } = piProvider({});
  const request = requester(current);

  // act
  const suggestions = await request("/claude:plugin autoapply on ", "refresh");

  // assert
  assert.strictEqual(suggestions, null);
});

test("a refresh keeps the file menu open while the user types a path", async () => {
  // arrange
  const { current } = piProvider({});
  const request = requester(current);

  // act
  const suggestions = await request("/claude:plugin marketplace add ./s", "refresh");

  // assert
  assert.deepStrictEqual(suggestions, FILES);
});

test("spaces before the command do not open the menu", async () => {
  // arrange
  const { current } = piProvider({ "  /claude:plugin autoapply": AUTOAPPLY_VALUES });
  const request = requester(current);

  // act
  const suggestions = await request("  /claude:plugin autoapply", "typing");

  // assert
  assert.strictEqual(suggestions, null);
});

for (const { keys, pressed } of [
  { keys: ["\t"], pressed: true },
  { keys: ["\t", "a"], pressed: false },
  { keys: ["\u001b[9u", "\u001b[9;1:3u"], pressed: true },
  { keys: [], pressed: false },
]) {
  test(`after the input ${JSON.stringify(keys)} the last key ${pressed ? "is" : "is not"} Tab`, () => {
    // arrange
    const tabKey = createTabKey();

    // act
    keys.forEach(tabKey.observe);

    // assert
    assert.strictEqual(tabKey.pressedLast(), pressed);
  });
}

for (const line of ["/other autoapply", "/claude:plugin", "autoapply"]) {
  test(`passes the request for ${JSON.stringify(line)} to Pi unchanged`, async () => {
    // arrange
    const { current, requests } = piProvider({});
    const request = requester(current);

    // act
    const suggestions = await request(line, "tab");

    // assert
    assert.deepStrictEqual(suggestions, FILES);
    assert.deepStrictEqual(requests, [[line, true]]);
  });
}

test("offers what Pi offers for a line the buffer does not hold", async () => {
  // arrange
  const { current } = piProvider({ "": FILES });
  const getSuggestions = pluginMenuSuggestions(current, () => false);

  // act
  const suggestions = await getSuggestions([], 2, 5, { signal: new AbortController().signal });

  // assert
  assert.deepStrictEqual(suggestions, FILES);
});
