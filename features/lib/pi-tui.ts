/**
 * @fileoverview A bounded real-terminal driver for one Pi TUI session.
 *
 * The Python bridge owns only the pseudoterminal. This module owns sandbox
 * validation, the allowlisted environment, terminal output, and process-group
 * cleanup. It deliberately does not parse the RPC JSON protocol.
 */

// fallow-ignore-file unused-class-member -- step definitions and harness modules reach an instance through a scenario world field or an interface type, and fallow does not resolve such a receiver to this class.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { killProcessGroup, piArguments, resolveRpcSandbox, rpcChildEnvironment } from "./pi-rpc.ts";
import { TuiScreen, validateTuiSize } from "./tui-screen.ts";
import { readTextIfPresent } from "./turn-records.ts";

import type { RpcGitEnvironment, RpcSandbox } from "./pi-rpc.ts";
import type { TuiSnapshot } from "./tui-screen.ts";
import type { ChildProcessByStdio } from "node:child_process";
import type { Readable, Writable } from "node:stream";

const PTY_BRIDGE = fileURLToPath(new URL("./pi-tui-pty.py", import.meta.url));
const READY_PREFIX = "PI_TUI_PTY_READY";
const READY_CHILD = new RegExp(`${READY_PREFIX} child=(\\d+) `, "u");
const READY_TEXT = "Warning: No models available.";
const DEFAULT_READY_MS = 15_000;
const DEFAULT_STOP_MS = 5_000;

// Pi prints this status once `/reload` has run the session handlers.
const RELOADED_TEXT = "Reloaded keybindings";

// A reload rebuilds the extension runtime in well under this.
const DEFAULT_RELOAD_MS = 20_000;

// The pseudoterminal's size, which `pi-tui-pty.py` sets. A caller may ask
// for more columns.
const PTY_ROWS = 40;
const PTY_COLUMNS = 120;

/**
 * What `PiTuiSession.start` needs: the sandbox, the git environment, and the
 * time limits. D-CF2-12: a scenario that profiles the TUI, such as with the
 * scripted model, also passes its extensions, its extra CLI arguments, and the
 * text its first screen shows; every other caller passes none of them.
 */
export interface PiTuiOptions {
  /** Select the isolated browser reference instead of the production extension. */
  readonly reference?: "browser";
  readonly sandbox: RpcSandbox;
  readonly git: RpcGitEnvironment;
  /** Variables added to the child's environment after the allowlisted ones. */
  readonly variables?: Readonly<Record<string, string>>;
  /** Absolute paths of the extensions Pi loads after the real one, in load order. */
  readonly extensions?: readonly string[];
  /** CLI arguments added after the extensions, such as the model to select. */
  readonly arguments?: readonly string[];
  /** The text the first rendered screen shows; `Warning: No models available.` by default. */
  readonly readyText?: string;
  /** The terminal's width; 120 columns by default. */
  readonly columns?: number;
  readonly rows?: number;
  readonly signal?: AbortSignal;
  readonly readyMs?: number;
  readonly stopMs?: number;
}

/** Whether the child terminal is interactive and the TUI has rendered its first screen. */
export interface PiTuiReadiness {
  readonly isatty: boolean;
  readonly ready: boolean;
}

type TuiChild = ChildProcessByStdio<Writable, Readable, Readable>;

// From Pi 1.9.1, a fullscreen Pi whose user settings lack `radiusIntroShown`
// plays the Pi-to-Radius animation in an overlay that takes the keyboard until
// it is dismissed. The sandbox's agent directory is new in each scenario, so
// the harness marks the animation as played, keeping every other setting.
async function markRadiusIntroShown(agentDir: string): Promise<void> {
  const file = path.join(agentDir, "settings.json");
  const found = await readTextIfPresent(file);
  const settings: unknown = found === undefined ? {} : JSON.parse(found);
  assert.ok(
    typeof settings === "object" && settings !== null && !Array.isArray(settings),
    `${file} holds no settings object`,
  );
  await writeFile(file, `${JSON.stringify({ ...settings, radiusIntroShown: true }, null, 2)}\n`);
}

function controlSequenceEnd(text: string, start: number): number {
  for (let index = start; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (code >= 0x40 && code <= 0x7e) {
      return index;
    }
  }

  return text.length;
}

// An operating system command ends with BEL (U+0007) or with ESC (U+001B)
// followed by a backslash.
function operatingSystemCommandEnd(text: string, start: number): number {
  for (let index = start; index < text.length; index += 1) {
    if (text[index] === "\u0007") {
      return index;
    }

    if (text[index] === "\u001b" && text[index + 1] === "\\") {
      return index + 1;
    }
  }

  return text.length;
}

function escapeEnd(text: string, start: number): number {
  switch (text[start + 1]) {
    case "[":
      return controlSequenceEnd(text, start + 2);
    case "]":
      return operatingSystemCommandEnd(text, start + 2);
    case undefined:
      return start;
    default:
      return start + 1;
  }
}

function isVisibleTerminalCharacter(character: string): boolean {
  return character === "\n" || character === "\t" || character >= " ";
}

function removeTerminalControls(text: string): string {
  let plain = "";
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index] ?? "";
    if (character === "\u001b") {
      index = escapeEnd(text, index);
    } else if (isVisibleTerminalCharacter(character)) {
      plain += character;
    }
  }

  return plain;
}

/**
 * Returns distinct notice texts from terminal output, not emission counts.
 * Redraws and separate identical emissions can write the same text. Aggregate
 * scenarios must use distinct plugin names to detect separate notices.
 */
export function backgroundUpdateNoticeTexts(terminalOutput: string): readonly string[] {
  const notices =
    removeTerminalControls(terminalOutput).match(
      /Plugins? updated: .*? · Run \/reload to apply/g,
    ) ?? [];
  return [...new Set(notices)];
}

/**
 * Returns the distinct error and warning notices in terminal output. Pi's TUI
 * shows a notice at error severity as `Error: <text>` and one at warning
 * severity as `Warning: <text>`, whether Pi or an extension sent it. Pi pads
 * each row it draws to the terminal's width, so a notice ends at a run of two
 * or more spaces, at a line feed, or at the end of the output.
 */
export function tuiNoticeTexts(terminalOutput: string): readonly string[] {
  const notices =
    removeTerminalControls(terminalOutput).match(/\b(?:Error|Warning): .*?(?= {2,}|\n|$)/g) ?? [];
  return [...new Set(notices)];
}

/** Checks that Pi started and finished the latest redraw after the output mark. */
export function hasTuiFrame(output: string, mark: number): boolean {
  // A PTY read can end between rows. Pi brackets each redraw with
  // synchronized output sequences, even when only the cursor changes.
  const start = output.lastIndexOf("\x1b[?2026h");
  return start >= mark && output.lastIndexOf("\x1b[?2026l") > start;
}

/** One Pi TUI whose stdio is a real pseudoterminal. */
export class PiTuiSession {
  private readonly child: TuiChild;
  private readonly stopMs: number;
  private readonly readyText: string;
  private readonly screen: TuiScreen;
  private output = "";
  private parsedLength = 0;
  private bridgeOutput = "";
  private bridgeReady = false;
  private exited = false;
  private released = false;
  private readonly changes = new Set<() => void>();

  private constructor(
    child: TuiChild,
    stopMs: number,
    readyText: string,
    columns: number,
    rows: number,
    signal: AbortSignal | undefined,
  ) {
    this.child = child;
    this.stopMs = stopMs;
    this.readyText = readyText;
    this.screen = new TuiScreen(columns, rows);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      this.output += chunk;
      void this.screen.write(chunk).then(() => {
        this.parsedLength += chunk.length;
        this.changed();
      });
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      this.bridgeOutput += chunk;
      if (this.bridgeOutput.includes(`${READY_PREFIX} `)) {
        this.bridgeReady = this.bridgeOutput.includes("isatty=true");
      }

      this.changed();
    });
    child.on("error", (error) => {
      this.bridgeOutput += `\nspawn: ${error.message}`;
      this.changed();
    });
    child.stdin.on("error", () => undefined);
    child.on("close", () => {
      this.exited = true;
      this.changed();
    });
    signal?.addEventListener(
      "abort",
      () => {
        this.stopNow();
      },
      { once: true },
    );
  }

  /** Spawns the bridge after applying the RPC harness's containment checks. */
  static async start(options: PiTuiOptions): Promise<PiTuiSession> {
    const sandbox = await resolveRpcSandbox(options.sandbox);
    if (options.reference !== undefined && options.arguments?.length) {
      throw new Error("A reference terminal cannot take additional Pi arguments.");
    }

    await markRadiusIntroShown(sandbox.agentDir);

    options.signal?.throwIfAborted();
    const piCommand = [
      process.execPath,
      ...piArguments(
        "tui",
        options.extensions,
        options.reference === undefined ? {} : { reference: options.reference },
      ),
      ...(options.arguments ?? []),
    ];
    const columns = options.columns ?? PTY_COLUMNS;
    const rows = options.rows ?? PTY_ROWS;
    validateTuiSize(columns, rows);
    const child = spawn(
      "python3",
      [PTY_BRIDGE, "--columns", String(columns), "--rows", String(rows), "--", ...piCommand],
      {
        cwd: sandbox.cwd,
        detached: true,
        env: { ...rpcChildEnvironment(sandbox, options.git), ...options.variables },
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    return new PiTuiSession(
      child,
      options.stopMs ?? DEFAULT_STOP_MS,
      options.readyText ?? READY_TEXT,
      columns,
      rows,
      options.signal,
    );
  }

  /** Waits for an interactive slave and the first rendered TUI screen. */
  async waitUntilReady(readyMs = DEFAULT_READY_MS): Promise<PiTuiReadiness> {
    await this.waitFor(() => this.bridgeReady && this.tuiRendered(), readyMs, "Pi TUI readiness");
    return this.readiness;
  }

  /**
   * Pi's process id from the bridge's ready line, or nothing before that line.
   * The bridge forks and execs Pi, so its child is Pi itself (HVAR-01).
   */
  get piPid(): number | undefined {
    const child = READY_CHILD.exec(this.bridgeOutput)?.[1];
    return child === undefined ? undefined : Number(child);
  }

  /** The child-terminal and rendered-screen readiness observed so far. */
  get readiness(): PiTuiReadiness {
    return {
      isatty: this.bridgeReady,
      ready: this.tuiRendered(),
    };
  }

  /** The Python bridge that owns this terminal. */
  get bridgePid(): number | undefined {
    return this.child.pid;
  }

  /** Terminal text with control sequences removed for user-visible assertions. */
  get text(): string {
    return removeTerminalControls(this.output);
  }

  /** Counts complete control sequences before display text normalization. */
  sequenceCount(sequence: string): number {
    return this.output.split(sequence).length - 1;
  }

  /** The terminal's current screen, one string per row with its trailing spaces removed. */
  screenLines(): readonly string[] {
    return this.screen.lines();
  }

  /** Waits for PTY acknowledgement and, on request, Pi's full redraw at the new size. */
  async resize(
    columns: number,
    rows: number,
    options: { waitForRedraw?: boolean } = {},
  ): Promise<void> {
    validateTuiSize(columns, rows);
    const current = await this.screen.snapshot();
    if (current.columns === columns && current.rows === rows) {
      return;
    }

    await this.screen.resize(columns, rows);
    const outputMark = this.markOutput();
    const mark = this.bridgeOutput.length;
    this.child.stdin.write(`${JSON.stringify({ type: "resize", columns, rows })}\n`);
    await this.waitFor(
      () => this.bridgeOutput.slice(mark).includes(`PI_TUI_PTY_RESIZED ${columns} ${rows}`),
      DEFAULT_READY_MS,
      "PTY resize acknowledgement",
    );
    if (options.waitForRedraw) {
      // Pi clears the screen on a size change. A cursor update alone
      // can come from a render queued before the resize.
      await this.waitForScreen(
        (_lines, output) =>
          hasTuiFrame(output, outputMark) && output.includes("\x1b[2J", outputMark),
        DEFAULT_READY_MS,
        "Pi redraw after resize",
      );
    }
  }

  /** Captures parsed state and the output, input, and resize events that produced it. */
  async snapshot(): Promise<TuiSnapshot> {
    return this.screen.snapshot();
  }

  /** Types one line into the TUI. */
  sendLine(line: string): void {
    this.typeText(`${line}\r`);
  }

  /** Types `text` into the TUI as keystrokes, with no Enter after it, such as a Tab. */
  typeText(text: string): void {
    if (this.exited) {
      throw new Error(`Pi TUI exited before input:\n${this.diagnostics()}`);
    }

    this.screen.recordInput(text);
    this.child.stdin.write(`${JSON.stringify({ type: "input", text })}\n`);
  }

  /** Waits until the normalized terminal contains `text`. */
  async waitForText(text: string, timeoutMs: number): Promise<void> {
    await this.waitFor(() => this.text.includes(text), timeoutMs, `terminal text ${text}`);
  }

  /** Tests the current screen with only the output that the emulator has parsed. */
  async waitForScreen(
    condition: (lines: readonly string[], output: string) => boolean,
    timeoutMs: number,
    description: string,
  ): Promise<void> {
    await this.waitFor(
      () => condition(this.screenLines(), this.output.slice(0, this.parsedLength)),
      timeoutMs,
      description,
    );
  }

  /** Types `/reload` and waits until Pi reports the reload done. */
  async reload(timeoutMs?: number): Promise<void> {
    const mark = this.markOutput();
    this.sendLine("/reload");
    await this.waitForReload(mark, timeoutMs);
  }

  /**
   * Waits until Pi reports after `mark` that a reload is done, which it does
   * only after the new extensions' `session_start` and `resources_discover`
   * handlers ran.
   */
  async waitForReload(mark: number, timeoutMs = DEFAULT_RELOAD_MS): Promise<void> {
    await this.waitForTextAfter(RELOADED_TEXT, mark, timeoutMs);
  }

  /** Marks the current raw terminal position for a later event-driven wait. */
  markOutput(): number {
    return this.output.length;
  }

  /** Returns the terminal text written before `mark`, with control sequences removed. */
  textBefore(mark: number): string {
    return removeTerminalControls(this.output.slice(0, mark));
  }

  /** Returns the terminal text written after `mark`, with control sequences removed. */
  textAfter(mark: number): string {
    return removeTerminalControls(this.output.slice(mark));
  }

  /** Waits until terminal output written after `mark` contains `text`. */
  async waitForTextAfter(text: string, mark: number, timeoutMs: number): Promise<void> {
    await this.waitFor(
      () => this.textAfter(mark).includes(text),
      timeoutMs,
      `terminal text ${text}`,
    );
  }

  /** Waits for terminal output to stay unchanged for `quietMs`, within `timeoutMs`. */
  waitForQuiet(quietMs: number, timeoutMs: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const waiter: {
        quiet?: NodeJS.Timeout;
        hardStop?: NodeJS.Timeout;
        changed: () => void;
        finish: () => void;
      } = { changed: () => undefined, finish: () => undefined };
      const cleanup = (): void => {
        clearTimeout(waiter.quiet);
        clearTimeout(waiter.hardStop);
        this.changes.delete(waiter.changed);
      };

      waiter.finish = (): void => {
        cleanup();
        resolve();
      };

      waiter.changed = (): void => {
        clearTimeout(waiter.quiet);
        waiter.quiet = setTimeout(waiter.finish, quietMs);
      };

      waiter.quiet = setTimeout(waiter.finish, quietMs);
      waiter.hardStop = setTimeout(() => {
        cleanup();
        reject(
          new Error(`Pi TUI output did not settle after ${timeoutMs} ms:\n${this.diagnostics()}`),
        );
      }, timeoutMs);

      this.changes.add(waiter.changed);
    });
  }

  /** Releases the TUI, escalating from its quit key to a process-group kill. */
  async stop(): Promise<void> {
    if (this.released) {
      return;
    }

    this.released = true;
    if (!this.exited) {
      // Two Ctrl-C (U+0003) keystrokes are Pi's quit key.
      this.typeText("\u0003\u0003");
      try {
        await this.waitFor(() => this.exited, this.stopMs, "Pi TUI shutdown");
      } catch {
        this.stopNow();
        await this.waitFor(() => this.exited, this.stopMs, "Pi TUI forced shutdown");
      }
    }

    killProcessGroup(this.child);
    await this.screen.dispose();
  }

  private stopNow(): void {
    killProcessGroup(this.child);
  }

  private changed(): void {
    for (const change of [...this.changes]) {
      change();
    }
  }

  private diagnostics(): string {
    return `${this.screenLines().join("\n")}\n${this.bridgeOutput}`.trim();
  }

  private tuiRendered(): boolean {
    const text = removeTerminalControls(this.output);
    return text.includes(this.readyText) && !text.includes("Invalid mode");
  }

  private waitFor(condition: () => boolean, timeoutMs: number, description: string): Promise<void> {
    if (condition()) {
      return Promise.resolve();
    }

    if (this.exited) {
      return Promise.reject(
        new Error(`${description} ended with the process:\n${this.diagnostics()}`),
      );
    }

    return new Promise((resolve, reject) => {
      const waiter: { timer?: NodeJS.Timeout; finish: () => void } = {
        finish: () => undefined,
      };
      const cleanup = (): void => {
        clearTimeout(waiter.timer);
        this.changes.delete(waiter.finish);
      };

      waiter.finish = (): void => {
        if (!condition()) {
          if (this.exited) {
            cleanup();
            reject(new Error(`${description} ended with the process:\n${this.diagnostics()}`));
          }

          return;
        }

        cleanup();
        resolve();
      };

      waiter.timer = setTimeout(() => {
        cleanup();
        reject(new Error(`${description} timed out after ${timeoutMs} ms:\n${this.diagnostics()}`));
      }, timeoutMs);

      this.changes.add(waiter.finish);
    });
  }
}
