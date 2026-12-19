// bridges/hooks/terminal-key.ts
//
// Decides whether a chunk of terminal input holds a user key, for the idle
// clock's first-key cancel (D-RG9-01). Pi's terminal input listeners see
// every byte before the editor, a paste included; pi-tui hides only its own
// color replies from them. So a listener also sees what the terminal reports
// on its own, and these are not a key:
//
// - focus reports (`ESC [I`, `ESC [O`);
// - SGR mouse reports (`ESC [<b;x;yM` and their `m` release) and X10 mouse
//   reports (`ESC [M` and three bytes);
// - CSI replies that end in `t`, such as the cell size;
// - device-attribute replies (`ESC [?...c`, `ESC [>...c`);
// - keyboard-flags replies (`ESC [?flagsu`);
// - OSC replies, ended by BEL or by `ESC \`;
// - key releases of the Kitty keyboard protocol: a CSI sequence whose
//   modifier field ends in `:3` before `u`, `~`, `A`, `B`, `C`, `D`, `H`,
//   `F`, `P`, `Q`, or `S`.
//
// Any other byte is a key, so input the filter does not know cancels the
// notice rather than letting it through. A bracketed paste is a key, because
// its start marker is no report. A chunk that holds only reports is not a
// key, and an empty chunk is not.

const ESC = "\u001b";
const BEL = "\u0007";
const CSI = String.raw`${ESC}\[`;

// Each pattern matches one report at the start of the rest of the chunk.
const TERMINAL_REPORTS: readonly RegExp[] = [
  new RegExp(String.raw`^${CSI}[IO]`),
  new RegExp(String.raw`^${CSI}<\d+;\d+;\d+[Mm]`),
  new RegExp(String.raw`^${CSI}M[\s\S]{3}`),
  new RegExp(String.raw`^${CSI}\d+(?:;\d+)*t`),
  new RegExp(String.raw`^${CSI}[?>]\d+(?:;\d+)*c`),
  new RegExp(String.raw`^${CSI}\?\d+u`),
  new RegExp(String.raw`^${ESC}\][^${BEL}${ESC}]*(?:${BEL}|${ESC}\\)`),
  new RegExp(String.raw`^${CSI}[\d:]*;\d+:3[u~ABCDHFPQS]`),
];

function reportLength(rest: string): number {
  for (const report of TERMINAL_REPORTS) {
    const match = report.exec(rest);
    if (match !== null) {
      return match[0].length;
    }
  }

  return 0;
}

/** D-RG9-01: whether a chunk of terminal input holds a user key. */
export function isUserKey(data: string): boolean {
  let position = 0;
  while (position < data.length) {
    const length = reportLength(data.slice(position));
    if (length === 0) {
      return true;
    }

    position += length;
  }

  return false;
}
