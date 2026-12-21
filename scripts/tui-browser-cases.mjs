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

const viewports = [
  [60, 20],
  [61, 21],
  [79, 24],
  [80, 24],
  [100, 32],
];
const appearances = [{ theme: "dark" }, { theme: "light" }, { theme: "dark", noColor: true }];

export function* journeys(scenario, all) {
  yield { ...scenario, columns: 120, rows: 40, theme: "dark" };
  if (!all) {
    return;
  }

  for (const appearance of appearances) {
    for (const [columns, rows] of viewports) {
      const events = scenario.events.filter((event) => !event.columns);
      if (columns === 60) {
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
