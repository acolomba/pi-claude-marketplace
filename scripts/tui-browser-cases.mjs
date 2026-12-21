/** @fileoverview Input facts and literal keystrokes shared by both browser terminals. */

const empty = { markets: [], plugins: [], installations: [], declarations: [] };
const local = {
  ...empty,
  markets: [{ name: "inspection-tools", scope: "project" }],
  plugins: [
    { market: "inspection-tools", name: "formatter-with-a-long-readable-name", version: "1.0.0" },
    { market: "inspection-tools", name: "lint", version: "2.0.0" },
  ],
};

const offers = {
  ...empty,
  markets: [
    { name: "extras", scope: "project" },
    { name: "tools", scope: "user" },
  ],
  plugins: [
    { market: "extras", name: "lint", version: "2.0.0" },
    { market: "tools", name: "app", version: "1.0.0" },
  ],
};

const browse = "/claude:plugin browse";
const installed = { name: "Installed", text: "\x1b[C" };
const back = { name: "Back", text: "\x1b" };
const exit = { name: "Editor", text: "\x1b", exit: true };
const lint = { name: "Focus lint", text: "\x1b[B" };

export const cases = [
  {
    id: "E1",
    fixture: empty,
    events: ["/claude:plugin", browse].flatMap((open) => [
      { name: "Browse", open },
      installed,
      exit,
    ]),
  },
  {
    id: "E2",
    fixture: offers,
    events: ["/claude:plugin", browse].flatMap((open) => [{ name: "Browse", open }, exit]),
  },
  {
    id: "E5",
    fixture: local,
    events: [
      { name: "Browse", open: browse },
      { name: "Reflow", columns: 240, rows: 24 },
      exit,
      { name: "Reopen", open: browse },
      exit,
    ],
  },
  {
    id: "K3",
    fixture: offers,
    events: [
      { name: "Browse", open: browse },
      { name: "Focus app", text: "\x1b[B" },
      { name: "App details", text: "\r" },
      { name: "Focus Info", text: "\x1b[B" },
      { name: "Read Info", text: "\r" },
      back,
      back,
      exit,
    ],
  },
  {
    id: "I1",
    fixture: local,
    events: [
      { name: "Browse", open: browse },
      { name: "Compact browser", columns: 80, rows: 24 },
      lint,
      { name: "Focus formatter", text: "\x1b[A" },
      lint,
      { name: "Lint details", text: "\r" },
      { name: "Install form", text: "\r" },
      { name: "Install lint", text: "\r" },
      { name: "Info", text: "\r" },
      back,
      back,
      installed,
    ],
  },
];

const user = "user";
const project = "project";
const app = { name: "app", market: "tools", version: "1.0.0" };
const tools = (scope, local = false) => ({ name: "tools", scope, local });
const catalog = (markets, plugins = [app], installations = []) => ({
  markets,
  plugins,
  installations,
  declarations: [],
});
const personal = catalog([tools(user)]);
const repository = catalog([tools(project)]);
const both = [tools(project), tools(user)];
const held = (scope, local = false, plugin = app, enabled = true) => ({
  scope,
  local,
  name: plugin.name,
  market: plugin.market,
  enabled,
});
const twins = catalog([tools(user)], [app], [held(project), held(user)]);
const half = catalog(offers.markets, offers.plugins, [held(user)]);
const siblings = catalog([tools(user)], [app, { ...app, name: "lib" }]);

const keys = {
  B: { name: "Bare", open: "/claude:plugin" },
  X: { name: "Browse", open: browse },
  I: installed,
  Back: back,
  Exit: exit,
  Enter: { name: "Enter", text: "\r" },
  Up: { name: "Up", text: "\x1b[A" },
  Down: { name: "Down", text: "\x1b[B" },
  Right: { name: "Right", text: "\x1b[C" },
  Left: { name: "Left", text: "\x1b[D" },
  Home: { name: "Home", text: "\x1b[H" },
  End: { name: "End", text: "\x1b[F" },
  Space: { name: "Space", text: " " },
  Interrupt: { name: "Interrupt", text: "\x03", exit: true },
  Release: { name: "Release Enter", text: "\x1b[13;1:3u", unchanged: true },
  Secondary: { name: "Secondary button", text: "\x1b[<2;4;8M", unchanged: true },
  Ignore: { name: "Ignore Enter", text: "\r", unchanged: true },
};

function route(id, fixture, sequence, productionOnly) {
  const events = sequence.split(" ").map((key) => {
    if (!Object.hasOwn(keys, key)) {
      throw new Error("Unknown input: " + key);
    }

    return keys[key];
  });
  return { id, fixture, events, productionOnly };
}

const form = "X Enter Enter";
const cancel = "Back Back Exit";
const inspectBoth = "X I Enter Back Down Enter Back";
const chooseLocal = "Home Right End ";
const result = "Enter Back I Exit";
const wide = "東京 e\u0301 👩‍💻";
const clipped = ["a", "b"].map((end) => ({
  ...app,
  name: "formatter-with-an-identical-prefix-and-final-" + end,
  description: wide,
}));

function targets(scope) {
  const fixture = catalog([tools(scope)]);
  return ["base", "local"].flatMap((layer) => {
    const local = layer === "local";
    const choose = scope === user ? "Home Down Right End " : chooseLocal;
    const select = local ? choose : "";
    const secondLocal = scope === user ? local : !local;
    const key = scope + "-" + layer;
    return [
      route("I2-" + key, fixture, form + " " + select + result),
      route(
        "I7-" + key,
        catalog(both, [app], [held(scope, local)]),
        "X I Enter End Up Enter " + (secondLocal ? chooseLocal : "") + "Enter Back Exit",
      ),
      route(
        "I8-" + key,
        fixture,
        "B Enter Enter " + (local ? "" : choose) + "Enter Back Exit",
        "Pending override precedence and original " + key + " bytes",
      ),
      route(
        "I9-" + key,
        fixture,
        form + " Back Enter " + cancel,
        "Malformed " + key + " file and repair before reopening the form",
      ),
    ];
  });
}

function small(columns, rows, close) {
  const name = columns + "x" + rows;
  const id = "K4-" + name + (close ? "-" + close : "");
  const scenario = route(id, repository, form);
  const recovery = [
    keys.Ignore,
    { ...keys.Right, unchanged: true },
    { name: "Recover form", columns: 60, rows: 20, restore: 2 },
    back,
    back,
    exit,
  ];
  scenario.events.push({ name, columns, rows }, ...(close ? [keys[close]] : recovery));
  return scenario;
}

// Each production-only note identifies the part that needs the matching
// public scenario. The shared prefix is still subject to full cell equality.
cases.push(
  route("E3", catalog([tools(user)], []), "X Ignore I Exit"),
  route("E4", half, "B Enter Back I Exit", "Unreadable file and diagnostic"),
  route(
    "C1",
    catalog(offers.markets, offers.plugins, [held(project, false, offers.plugins[0])]),
    "B I Enter Back Right Enter Enter Back Back Exit",
    "Partial, remote, missing files and malformed catalog",
  ),
  route(
    "C2",
    catalog(
      [tools(project), { name: "extras", scope: project }],
      [{ ...app, market: "extras", version: "2.0.0" }, app],
      [held(project, false, { ...app, market: "extras" }), held(project)],
    ),
    inspectBoth + " Exit",
  ),
  route(
    "C3",
    catalog(
      both,
      [app, { ...app, name: "lint", version: "2.0.0" }],
      [held(user), held(project, false, { ...app, name: "lint" })],
    ),
    inspectBoth + " Right Enter Enter Back Back Down Enter Enter Back Back Exit",
  ),
  route(
    "C4",
    catalog([tools(user)], [app], [held(project), held(user, false, app, false)]),
    "X I Enter End Enter Ignore Back Back Down Enter End Enter Ignore Back Back Exit",
  ),
  route("C5", personal, form + " " + cancel, "Unsafe metadata and terminal escape rejection"),
  route("C6", catalog([tools(user)], clipped), "X Down Enter Enter Enter Back Exit"),
  route("C7-empty", personal, "B Enter Back Exit"),
  route("C7-controls", personal, "B Enter Back Exit", "Control-only description becomes empty"),
  route("C7-wide", catalog([tools(user)], [{ ...app, description: wide }]), "B Enter Back Exit"),
  ...targets(user),
  ...targets(project),
  route("I3", personal, form + " Home Left End Enter Back Exit"),
  route(
    "I4",
    personal,
    "B Enter Enter Home Right Left Right End Enter Back Exit",
    "Offer replacement between conflicting sources",
  ),
  route(
    "I5",
    personal,
    form + " Back Down Enter " + cancel,
    "Missing Project offer blocks fallback",
  ),
  route(
    "I6",
    catalog(
      [tools(user), tools(project, true)],
      [
        { ...app, scope: project },
        { ...app, scope: user },
      ],
    ),
    form + " Home Down Right Left Up Right Left Right End Enter Back Exit",
  ),
  route("I6-local", catalog([tools(user, true)]), form + " Enter Back Exit"),
  route(
    "I10",
    catalog(
      [tools(user)],
      [
        {
          ...app,
          components: [
            { kind: "Skills", state: "supported" },
            { kind: "MCP servers", state: "supported" },
          ],
        },
      ],
    ),
    form + " Enter Back Exit",
    "Real MCP files, reload, server and skill",
  ),
  route(
    "R1",
    local,
    "X Down Up Down Enter Enter Enter Enter Back Back I Exit",
    "Burst during real write and single operation count",
  ),
  route("R2", personal, form + " Enter Back Exit", "Package warning beside success"),
  route("R3", repository, "B Enter Enter Enter Back Exit", "Skipped dependency and stable bytes"),
  route("R4", repository, form, "Concurrent installation and refusal"),
  route(
    "R5-local",
    repository,
    form + " Home Right End",
    "Competing Base writer and Local declaration",
  ),
  route("R5-base", repository, form, "Competing Local writer and Base declaration"),
  route("R6", siblings, form, "Write failure, rollback and second offer"),
  route("R7", repository, form, "Changed generation and refusal"),
  route("R8", repository, form, "Failed refresh after successful write"),
  route("R9", repository, "X Enter", "Files removed during inspection"),
  route(
    "R10",
    catalog([tools(project)], [app], [held(project)]),
    "X I Enter",
    "Competing disable and no-op",
  ),
  route("K1", half, form + " Home Right " + cancel),
  route("K2", half, "B Exit"),
  small(59, 20),
  small(60, 19),
  small(59, 19),
  small(59, 20, "Exit"),
  small(60, 19, "Interrupt"),
  route("K5", repository, form + " Release Secondary " + cancel),
  route("K6", repository, form + " Interrupt X Exit"),
  route(
    "K7",
    repository,
    form,
    "Interrupt during a real pending operation and verify once on return",
  ),
  route("K8", repository, "X Exit B I Exit", "Host reload between browser instances"),
  route(
    "K9",
    siblings,
    "X Enter Back Down Enter Back Exit",
    "Delay the first response until after Back",
  ),
  route(
    "M1",
    catalog(offers.markets, offers.plugins, [
      held(user, false, app, false),
      held(project, false, offers.plugins[0]),
    ]),
    "B I Enter Back Down Enter Back Exit",
  ),
  route("M2", twins, "X I Enter Enter Enter Back Exit"),
  route("M2-space", twins, "X I Space Space Exit"),
  route("M3", twins, "X I Enter End Up Enter Enter Enter Back Back Exit"),
  route("M3-confirm", twins, "X I Enter End Up Enter Enter Right Enter Exit"),
);

const viewports = [
  [60, 20],
  [61, 21],
  [79, 24],
  [80, 24],
  [100, 32],
];
const appearances = [{ theme: "dark" }, { theme: "light" }, { theme: "dark", noColor: true }];

export function* journeys(scenario, all) {
  const size = scenario.id.startsWith("K4-") ? [60, 20] : [120, 40];
  if (!all || size[0] === 120) {
    yield { ...scenario, columns: size[0], rows: size[1], theme: "dark" };
  }

  if (!all) {
    return;
  }

  for (const appearance of appearances) {
    for (const [columns, rows] of viewports) {
      const events = scenario.id.startsWith("K4-")
        ? scenario.events.map((event) =>
            event.restore === 2 ? { ...event, columns, rows } : event,
          )
        : scenario.events.filter((event) => !event.columns);
      if (columns === 60 && !scenario.id.startsWith("K4-")) {
        events.splice(
          1,
          0,
          { name: "Below minimum width", columns: 59, rows: 20 },
          { name: "Ignore Right", text: installed.text, unchanged: true },
          { name: "Recover width", columns, rows, restore: 0 },
          { name: "Below minimum height", columns: 60, rows: 19 },
          { name: "Ignore Enter", text: "\r", unchanged: true },
          { name: "Recover height", columns, rows, restore: 0 },
        );
      }

      yield { ...scenario, ...appearance, columns, rows, events };
    }
  }
}

if (import.meta.main && process.argv[2] === "--test-audit") {
  const { test } = await import("node:test");
  const { default: assert } = await import("node:assert/strict");
  test("every browser example needs its own production case", async () => {
    const { scenarios } = await import("./tui-gherkin.mjs");
    const examples = await scenarios();
    assert.equal(new Set(cases.map(({ id }) => id)).size, examples.length);
  });
}
