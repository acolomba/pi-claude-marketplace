// The extension under test: it registers MCP servers in memory with
// pi-mcp-adapter. `$SPIKE_DIR/plan.json` says which servers and when. The plan
// holds `@SECRET@`; only this process puts the dummy secret in its place.
import { appendFileSync, readFileSync } from "node:fs";

const dir = process.env.SPIKE_DIR!;
export const SECRET = ["SECRET", "DUMMY", "030"].join("-");

export interface Plan {
  /** `pi` registers through `pi.registerMcpServer()` and not through the adapter's event. */
  api?: "pi";
  /** When the servers are registered; `command` leaves it to `/spike register`. */
  when: "factory" | "session_start" | "resources_discover" | "command";
  /** Whether `session_shutdown` disposes them, as the adapter's docs advise. */
  dispose?: boolean;
  /**
   * The server that gets a call of a missing tool right after, which makes the
   * adapter start. With the name of a registered server, that server starts too.
   */
  wake?: string;
  /** The same in a background child of pi-subagents: empty for no call, `wake` when undefined. */
  wakeInChild?: string;
  /** Whether the event's handler waits for that call, so that Pi's first turn waits too. */
  wait?: boolean;
  servers: Record<string, Record<string, unknown>>;
}

export default function probe(pi: any): void {
  const plan: Plan = JSON.parse(readFileSync(`${dir}/plan.json`, "utf8"));
  const live = new Map<string, { dispose(): Promise<void> }>();
  const log = (event: string, data: object = {}) => {
    const at = performance.timeOrigin + performance.now();
    const line = { at, pid: process.pid, event, ...data };
    appendFileSync(`${dir}/probe.jsonl`, `${JSON.stringify(line)}\n`);
  };

  function register(name: string, when: string, secret = SECRET): void {
    const text = JSON.stringify(plan.servers[name]).replaceAll("@SECRET@", secret);
    const definition = JSON.parse(text);
    if (plan.api === "pi") {
      pi.registerMcpServer(name, definition);
      log("register", { when, name, result: "ok" });
      return;
    }

    const request: any = { version: 1, name, definition };
    pi.events.emit("pi-mcp-adapter:runtime-register:v1", request);
    const { result } = request;
    if (result?.ok) live.set(name, result.registration);
    log("register", {
      when,
      name,
      result: result === undefined ? "no answer" : result.ok ? "ok" : result.error.message,
    });
  }

  const wake = process.env.PI_SUBAGENT_CHILD === "1" ? (plan.wakeInChild ?? plan.wake) : plan.wake;
  const registerAll = (when: string): Promise<void> | undefined => {
    for (const name of Object.keys(plan.servers)) register(name, when);
    const woken = wake ? call([wake, "none"]) : undefined;
    return plan.wait ? woken : undefined;
  };
  const disposeAll = async (when: string) => {
    for (const [name, registration] of live) {
      await registration.dispose().then(
        () => log("dispose", { when, name, result: "ok" }),
        (error) => log("dispose", { when, name, result: error.message }),
      );
    }
    live.clear();
  };

  log("factory");
  if (plan.when === "factory") void registerAll("factory");
  pi.on("session_start", async (event: any) => {
    log("session_start", { reason: event.reason });
    if (plan.when === "session_start") await registerAll(`session_start ${event.reason}`);
  });
  pi.on("resources_discover", async () => {
    if (plan.when === "resources_discover") await registerAll("resources_discover");
  });
  pi.on("session_shutdown", async (event: any) => {
    log("session_shutdown", { reason: event.reason });
    if (plan.dispose) await disposeAll("session_shutdown");
  });

  /** Calls a tool as an `mcp_tool` hook does. */
  async function call([server, tool, args = "{}"]: string[]): Promise<void> {
    const request: any = { version: 1, server, tool, args: JSON.parse(args) };
    pi.events.emit("pi-mcp-adapter:runtime-tool-call:v1", request);
    const answer = await request.result;
    const text = answer?.ok
      ? answer.result.content[0].text
      : (answer?.error.message ?? "no answer");
    log("call", { server, tool, ok: answer?.ok === true, text });
  }

  const actions: Record<string, (words: string[], ctx: any) => unknown> = {
    register: ([name]) => register(name!, "command"),
    dispose: () => disposeAll("command"),
    /** Replaces a definition by one that holds another secret. */
    replace: async ([name, secret]) => {
      await disposeAll("command");
      register(name!, "command", secret);
    },
    call,
    tools: () => {
      const active = new Set(pi.getActiveTools());
      const tools = pi.getAllTools().map((tool: any) => ({
        name: tool.name,
        exposure: tool.exposure,
        namespace: tool.namespace?.name,
        active: active.has(tool.name),
      }));
      log("tools", { tools });
    },
    env: () => log("env", { env: process.env }),
    reload: (_words, ctx) => ctx.reload(),
  };
  pi.registerCommand("spike", {
    description: "Drives the spike's probe.",
    handler: async (text: string, ctx: any) => {
      const [action, ...words] = text.trim().split(" ");
      await actions[action!]!(words, ctx);
    },
  });
}
