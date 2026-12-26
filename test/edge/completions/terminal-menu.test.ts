import assert from "node:assert/strict";
import test from "node:test";

import { pluginMenuSuggestions } from "../../../extensions/pi-claude-marketplace/edge/completions/terminal-menu.ts";

import type { AutocompleteProvider } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type Suggestions = Awaited<ReturnType<AutocompleteProvider["getSuggestions"]>>;

const FILES = { items: [{ label: "notes.md", value: "notes.md" }], prefix: "" };

const AUTOAPPLY_VALUES = {
  items: [
    { label: "on", value: "autoapply on " },
    { label: "off", value: "autoapply off " },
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

/** Asks for the menu of `line`, with the cursor at its end unless given. */
function requester(
  current: AutocompleteProvider,
): (line: string, force: boolean, cursorCol?: number) => Promise<Suggestions> {
  const getSuggestions = pluginMenuSuggestions(current);
  const { signal } = new AbortController();
  return (line, force, cursorCol = line.length) =>
    getSuggestions([line], 0, cursorCol, { signal, force });
}

test("typing a command that can run as typed opens no menu", async () => {
  // arrange
  const { current } = piProvider({ "/claude:plugin autoapply": AUTOAPPLY_VALUES });
  const request = requester(current);

  // act
  const suggestions = await request("/claude:plugin autoapply", false);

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
  const suggestions = await request("/claude:plugin update @hub", false);

  // assert
  assert.strictEqual(suggestions, null);
});

test("typing an unfinished argument opens its menu", async () => {
  // arrange
  const menu = { items: [{ label: "on", value: "autoapply on " }], prefix: "autoapply o" };
  const { current } = piProvider({ "/claude:plugin autoapply o": menu });
  const request = requester(current);

  // act
  const suggestions = await request("/claude:plugin autoapply o", false);

  // assert
  assert.deepStrictEqual(suggestions, menu);
});

test("Tab offers the arguments of a command that can run as typed", async () => {
  // arrange
  const { current, requests } = piProvider({ "/claude:plugin autoapply": AUTOAPPLY_VALUES });
  const request = requester(current);

  // act
  const suggestions = await request("/claude:plugin autoapply", true);

  // assert
  assert.deepStrictEqual(suggestions, AUTOAPPLY_VALUES);
  assert.deepStrictEqual(requests, [["/claude:plugin autoapply", false]]);
});

test("Tab offers file names where the command offers no argument", async () => {
  // arrange
  const { current } = piProvider({});
  const request = requester(current);

  // act
  const suggestions = await request("/claude:plugin marketplace add ./", true);

  // assert
  assert.deepStrictEqual(suggestions, FILES);
});

test("a menu that Tab opened closes once the command can run as typed", async () => {
  // arrange
  const { current } = piProvider({
    "/claude:plugin autoapply": AUTOAPPLY_VALUES,
    "/claude:plugin autoapply o": AUTOAPPLY_VALUES,
    "/claude:plugin autoapply on": {
      items: [{ label: "on", value: "autoapply on " }],
      prefix: "autoapply on",
    },
  });
  const request = requester(current);

  // act
  const opened = await request("/claude:plugin autoapply", true);
  const refreshed = await request("/claude:plugin autoapply o", true);
  const finished = await request("/claude:plugin autoapply on", true);
  const reopened = await request("/claude:plugin autoapply", true);

  // assert
  assert.deepStrictEqual(
    [opened, refreshed, finished, reopened],
    [AUTOAPPLY_VALUES, AUTOAPPLY_VALUES, null, AUTOAPPLY_VALUES],
  );
});

test("a menu that Tab opened closes, with no file names, where no argument is left to offer", async () => {
  // arrange
  const { current } = piProvider({ "/claude:plugin autoapply": AUTOAPPLY_VALUES });
  const request = requester(current);
  await request("/claude:plugin autoapply", true);

  // act
  const suggestions = await request("/claude:plugin autoapply on ", true);

  // assert
  assert.strictEqual(suggestions, null);
});

test("a lone argument that Tab inserts leaves no menu open", async () => {
  // arrange
  const menu = { items: [{ label: "hub", value: "list hub " }], prefix: "list" };
  const { current } = piProvider({ "/claude:plugin list": menu });
  const request = requester(current);
  await request("/claude:plugin list", true);

  // act
  const suggestions = await request("/claude:plugin list", true);

  // assert
  assert.deepStrictEqual(suggestions, menu);
});

test("Tab reopens a menu that was closed on an unchanged command line", async () => {
  // arrange
  const { current } = piProvider({ "/claude:plugin autoapply": AUTOAPPLY_VALUES });
  const request = requester(current);
  await request("/claude:plugin autoapply", true);

  // act
  const suggestions = await request("/claude:plugin autoapply", true);

  // assert
  assert.deepStrictEqual(suggestions, AUTOAPPLY_VALUES);
});

for (const { change, openedAt, line } of [
  { change: "the cursor moves", openedAt: 26, line: "/claude:plugin autoapply o" },
  { change: "text after the cursor is deleted", openedAt: 24, line: "/claude:plugin autoapply" },
]) {
  test(`a menu that Tab opened is refreshed when ${change}`, async () => {
    // arrange
    const { current } = piProvider({
      "/claude:plugin autoapply": AUTOAPPLY_VALUES,
      "/claude:plugin autoapply o": AUTOAPPLY_VALUES,
    });
    const request = requester(current);
    await request("/claude:plugin autoapply o", true, openedAt);

    // act
    const suggestions = await request(line, true, 24);

    // assert
    assert.strictEqual(suggestions, null);
  });
}

for (const line of ["/other autoapply", "/claude:plugin", "autoapply"]) {
  test(`passes the request for ${JSON.stringify(line)} to Pi unchanged`, async () => {
    // arrange
    const { current, requests } = piProvider({});
    const request = requester(current);

    // act
    const suggestions = await request(line, true);

    // assert
    assert.deepStrictEqual(suggestions, FILES);
    assert.deepStrictEqual(requests, [[line, true]]);
  });
}

test("offers what Pi offers for a line the buffer does not hold", async () => {
  // arrange
  const { current } = piProvider({ "": FILES });
  const getSuggestions = pluginMenuSuggestions(current);

  // act
  const suggestions = await getSuggestions([], 2, 5, { signal: new AbortController().signal });

  // assert
  assert.deepStrictEqual(suggestions, FILES);
});
