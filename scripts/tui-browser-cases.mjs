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
      { name: "Focus Install", text: "\x1b[F" },
      { name: "Install lint", text: "\r" },
      { name: "Info", text: "\r" },
      back,
      back,
      installed,
    ],
  },
];
