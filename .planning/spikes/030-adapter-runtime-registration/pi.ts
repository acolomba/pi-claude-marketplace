// Starts real Pi in a throwaway home, and reads what a run left behind.
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { resolveCompanion } from "../../../features/lib/companions.ts";
import { resolvePiRuntime } from "../../../features/lib/pi-runtime.ts";

import type { Step } from "./model-extension.ts";
import type { Plan } from "./probe-extension.ts";

export type Rec = Record<string, any>;

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../..");
const root = process.env.SPIKE_ROOT ?? path.join(tmpdir(), "spike030");

export const runtime = resolvePiRuntime(repo);
export const adapter = await resolveCompanion("pi-mcp-adapter");
export const subagents = await resolveCompanion("pi-subagents");
export const MODEL = path.join(here, "model-extension.ts");
export const PROBE = path.join(here, "probe-extension.ts");
export const OBSERVER = path.join(here, "observer-extension.ts");
export const REDACT = path.join(here, "redact-extension.ts");
export const STUB = path.join(here, "stub-mcp.mjs");
/** The usual load order: the adapter first, then the extension under test. */
export const USUAL = [MODEL, adapter.entry, PROBE, OBSERVER];

/** The folders of one run. */
export interface Box {
  /** Everything Pi may write to: the leak search covers this tree. */
  readonly dir: string;
  readonly home: string;
  readonly agentDir: string;
  readonly project: string;
  /** The plan, the model's script, and the logs. The leak search leaves it out. */
  readonly evidence: string;
}

/** Makes the folders of a run, and writes its plan, its model script, and the adapter's config. */
export function newBox(
  name: string,
  setup: {
    plan: Plan;
    steps?: Step[];
    /** `<agentDir>/mcp-adapter.json`. */
    config?: Rec;
    /** `<project>/.pi/mcp-adapter.json`. */
    projectConfig?: Rec;
    trusted?: boolean;
    settings?: Rec;
  },
): Box {
  mkdirSync(root, { recursive: true });
  const run = mkdtempSync(path.join(root, `${name}-`));
  const dir = path.join(run, "box");
  const box: Box = {
    dir,
    home: path.join(dir, "home"),
    agentDir: path.join(dir, "home", ".pi", "agent"),
    project: path.join(dir, "project"),
    evidence: path.join(run, "evidence"),
  };
  for (const folder of [box.agentDir, box.project, path.join(dir, "tmp"), box.evidence]) {
    mkdirSync(folder, { recursive: true });
  }

  writeFileSync(path.join(box.evidence, "plan.json"), JSON.stringify(setup.plan));
  setSteps(box, setup.steps ?? []);
  // Pi's first-start overlay would cover the terminal run.
  const settings = { radiusIntroShown: true, ...setup.settings };
  writeFileSync(path.join(box.agentDir, "settings.json"), JSON.stringify(settings));
  // A background child looks for its model before it loads model-extension.ts.
  const faux = { baseUrl: "http://localhost:0", api: "scripted", apiKey: "none" };
  const models = { providers: { faux: { ...faux, models: [{ id: "faux-1" }] } } };
  writeFileSync(path.join(box.agentDir, "models.json"), JSON.stringify(models));
  if (setup.config !== undefined) {
    writeFileSync(path.join(box.agentDir, "mcp-adapter.json"), JSON.stringify(setup.config));
  }
  if (setup.projectConfig !== undefined) {
    mkdirSync(path.join(box.project, ".pi"));
    writeFileSync(
      path.join(box.project, ".pi", "mcp-adapter.json"),
      JSON.stringify(setup.projectConfig),
    );
  }
  if (setup.trusted) {
    writeFileSync(path.join(box.agentDir, "trust.json"), JSON.stringify({ [box.project]: true }));
  }
  return box;
}

/** Writes the model's script. A step's number counts from the first model call of the box. */
export function setSteps(box: Box, steps: Step[]): void {
  writeFileSync(path.join(box.evidence, "model.json"), JSON.stringify(steps));
}

/** Pi's environment, built from nothing, so no key or setting of this shell reaches it. */
function environment(box: Box, extra: Rec): Rec {
  return {
    PATH: process.env.PATH,
    HOME: box.home,
    TMPDIR: path.join(box.dir, "tmp"),
    TERM: "xterm-256color",
    PI_CODING_AGENT_DIR: box.agentDir,
    PI_OFFLINE: "1",
    // Keeps the adapter away from this machine's own credential store.
    PI_MCP_ADAPTER_TEST_AUTH_STORE: "memory",
    SPIKE_DIR: box.evidence,
    ...extra,
  };
}

function command(extensions: string[], more: string[]): string[] {
  const loads = extensions.flatMap((entry) => ["--extension", entry]);
  return [
    runtime.cliPath,
    "--offline",
    "--provider",
    "faux",
    "--model",
    "faux-1",
    ...loads,
    ...more,
  ];
}

export interface Options {
  extensions?: string[];
  env?: Rec;
  args?: string[];
}

/** One prompt in print or JSON mode; resolves when Pi has exited. */
export async function oneShot(
  box: Box,
  mode: "print" | "json",
  message: string,
  { extensions = USUAL, env = {}, args = [] }: Options = {},
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  const tail = mode === "print" ? ["-p", message] : ["--mode", "json", message];
  const child = spawn(process.execPath, command(extensions, [...args, ...tail]), {
    cwd: box.project,
    env: environment(box, env) as NodeJS.ProcessEnv,
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 90_000,
    killSignal: "SIGKILL",
  });
  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8").on("data", (chunk) => (stdout += chunk));
  child.stderr.setEncoding("utf8").on("data", (chunk) => (stderr += chunk));
  const code = await new Promise<number | null>((resolve) => child.on("close", resolve));
  return { code, stdout, stderr };
}

/** A Pi in RPC mode. */
export interface Rpc {
  readonly pid: number;
  readonly records: Rec[];
  stderr(): string;
  /** Sends one RPC request and returns its response with the records before it. */
  request(body: Rec): Promise<{ response: Rec; records: Rec[] }>;
  /** Runs a slash command, or a model turn up to its end. */
  prompt(message: string): Promise<Rec[]>;
  stop(): Promise<void>;
}

const DIALOGS = ["select", "confirm", "input", "editor"];
const REQUEST_TIMEOUT_MS = 60_000;

export interface RpcOptions extends Options {
  answer?: (dialog: Rec) => Rec;
  /** A program that runs Pi, such as strace with its arguments. */
  wrap?: string[];
}

export function startRpc(
  box: Box,
  { extensions = USUAL, env = {}, args = [], answer, wrap = [] }: RpcOptions = {},
): Rpc {
  const [program, ...rest] = [
    ...wrap,
    process.execPath,
    ...command(extensions, ["--mode", "rpc", ...args]),
  ];
  const child = spawn(program!, rest, {
    cwd: box.project,
    env: environment(box, env) as NodeJS.ProcessEnv,
    stdio: ["pipe", "pipe", "pipe"],
  });
  const exited = new Promise((resolve) => child.on("exit", resolve));
  let stderr = "";
  child.stderr.setEncoding("utf8").on("data", (chunk) => (stderr += chunk));
  const records: Rec[] = [];
  const waiting = new Set<(record: Rec) => void>();
  const write = (record: Rec) => child.stdin.write(`${JSON.stringify(record)}\n`);
  createInterface({ input: child.stdout }).on("line", (line) => {
    if (!line.startsWith("{")) return;
    const record: Rec = JSON.parse(line);
    records.push(record);
    if (record.type === "extension_ui_request" && DIALOGS.includes(record.method)) {
      write({
        type: "extension_ui_response",
        id: record.id,
        ...(answer?.(record) ?? { cancelled: true }),
      });
    }
    for (const check of waiting) check(record);
  });
  const next = (matches: (record: Rec) => boolean, what: string) =>
    new Promise<Rec>((resolve, reject) => {
      const timer = setTimeout(() => {
        waiting.delete(check);
        reject(new Error(`no ${what} within ${REQUEST_TIMEOUT_MS} ms\n${stderr}`));
      }, REQUEST_TIMEOUT_MS);
      const check = (record: Rec) => {
        if (!matches(record)) return;
        clearTimeout(timer);
        waiting.delete(check);
        resolve(record);
      };
      waiting.add(check);
    });
  let count = 0;
  const request: Rpc["request"] = async (body) => {
    const id = `r${++count}`;
    const from = records.length;
    const response = next((record) => record.type === "response" && record.id === id, body.type);
    write({ ...body, id });
    return { response: await response, records: records.slice(from) };
  };
  return {
    pid: child.pid!,
    records,
    stderr: () => stderr,
    request,
    async prompt(message) {
      const from = records.length;
      if (message.startsWith("/")) {
        const { response, records: seen } = await request({ type: "prompt", message });
        if (!response.success) throw new Error(`${message}: ${response.error}`);
        return seen;
      }

      const settled = next((record) => record.type === "agent_settled", "end of the turn");
      await request({ type: "prompt", message });
      await settled;
      return records.slice(from);
    },
    async stop() {
      child.stdin.end();
      const timer = setTimeout(() => child.kill("SIGKILL"), 10_000);
      await exited;
      clearTimeout(timer);
    },
  };
}

/** A Pi in a real terminal. */
export interface Terminal {
  /** Everything Pi has printed, without its control sequences. */
  text(): string;
  /** Types keys, such as `\u001b` for Escape. */
  type(text: string): void;
  /** Types a line, waits until the editor shows it, and submits it. */
  submit(line: string): Promise<void>;
  /** Waits until the text printed after `from` matches, and returns that text. */
  waitFor(matches: RegExp | ((shown: string) => boolean), from?: number): Promise<string>;
  stop(): Promise<void>;
}

// eslint-disable-next-line no-control-regex -- the control sequences are what it removes
const CONTROL =
  /\u001b(?:\[[0-?]*[ -/]*[@-~]|[\]_P^][^\u0007\u001b]*(?:\u0007|\u001b\\)|[@-Z\\-_a-z=>78])/g;

export function startTerminal(
  box: Box,
  { extensions = USUAL, env = {}, args = [] }: Options = {},
): Terminal {
  const pty = path.join(repo, "features", "lib", "pi-tui-pty.py");
  const size = ["--columns", "180", "--rows", "60"];
  const child = spawn(
    "python3",
    [pty, ...size, "--", process.execPath, ...command(extensions, args)],
    { cwd: box.project, env: environment(box, env) as NodeJS.ProcessEnv, stdio: "pipe" },
  );
  const exited = new Promise((resolve) => child.on("exit", resolve));
  let output = "";
  child.stdout.setEncoding("utf8").on("data", (chunk) => (output += chunk));
  child.stdin.on("error", () => undefined);
  const text = () => output.replaceAll(CONTROL, "");
  const type = (input: string) =>
    void child.stdin.write(`${JSON.stringify({ type: "input", text: input })}\n`);
  const waitFor = async (matches: RegExp | ((shown: string) => boolean), from = 0) => {
    const deadline = Date.now() + REQUEST_TIMEOUT_MS;
    const found = (shown: string) =>
      matches instanceof RegExp ? matches.test(shown) : matches(shown);
    while (!found(text().slice(from))) {
      if (Date.now() > deadline)
        throw new Error(`not on the screen: ${matches}\n${text().slice(-3000)}`);
      await sleep(50);
    }
    return text().slice(from);
  };
  return {
    text,
    type,
    waitFor,
    async submit(line) {
      // Pi drops an Enter that comes before it has started, so wait for quiet.
      await waitFor(/─{40}/);
      for (let seen = -1; seen !== output.length; await sleep(500)) seen = output.length;
      const from = text().length;
      type(line);
      await waitFor((shown) => shown.includes(line), from);
      type("\r");
    },
    async stop() {
      type("\u0003");
      await sleep(200);
      type("\u0003");
      const timer = setTimeout(() => child.kill("SIGKILL"), 10_000);
      await exited;
      clearTimeout(timer);
    },
  };
}

/** The JSON lines of a log in the run's evidence folder. */
export function lines(box: Box, log: "stub" | "probe" | "observer" | "model"): Rec[] {
  const file = path.join(box.evidence, `${log}.jsonl`);
  return existsSync(file)
    ? readFileSync(file, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line))
    : [];
}

/** What the probe and the stdio servers did, in order, from the line `from` on. */
export function story(box: Box, from = 0): string[] {
  const tell = (line: Rec): string | undefined => {
    if (line.tag !== undefined) {
      if (line.event === "start") return `[${line.tag} starts with ${line.env.TOKEN}]`;
      return line.event === "exit" ? `[${line.tag} stops]` : undefined;
    }

    switch (line.event) {
      case "factory":
        return "factory";
      case "session_start":
      case "session_shutdown":
        return `${line.event} ${line.reason}`;
      case "register":
      case "dispose":
        return `${line.event} ${line.name}: ${line.result}`;
      case "call":
        return `call ${line.server}: ${line.text}`;
      default:
        return undefined;
    }
  };
  return [...lines(box, "probe"), ...lines(box, "stub")]
    .filter(({ at }) => at !== undefined)
    .sort((a, b) => a.at - b.at)
    .map(tell)
    .filter((text) => text !== undefined)
    .slice(from);
}

/** Every file under the run's box, by its path in the box. */
export function files(box: Box): string[] {
  return readdirSync(box.dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(box.dir, path.join(entry.parentPath, entry.name)))
    .sort();
}

/** The files under the run's box that hold `text`, as it is or in base64. */
export function filesWith(box: Box, text: string): string[] {
  const forms = [text, Buffer.from(text).toString("base64").replaceAll("=", "").slice(0, -1)];
  return files(box).filter((file) => {
    const content = readFileSync(path.join(box.dir, file), "latin1");
    return forms.some((form) => content.includes(form));
  });
}

/** The text that each tool call of a turn gave the model, with the tool's name. */
export function toolTexts(records: Rec[]): { tool: string; text: string }[] {
  return records
    .filter((record) => record.type === "message_end" && record.message.role === "toolResult")
    .map(({ message }) => ({
      tool: message.toolName,
      text: message.content.map((part: Rec) => part.text ?? `[${part.type}]`).join("\n"),
    }));
}

/** Prints one finding. */
export function show(label: string, value: unknown): void {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  console.log(`  ${label}: ${text}`);
}
