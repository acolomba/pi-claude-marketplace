import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { getAgentDir } from "../../platform/pi-api.ts";
import { isSubagentChild } from "../../platform/subagent-child.ts";

const BINDING = "pi-claude-marketplace-agent/1";

// Pi passes the same input object through all handlers, including a rewrite.
// Keep a request out of the tool input until the final handler resolves its runner.
const pending = new WeakSet();

/** Remember a single launch whose result an Agent hook will read. */
export function requestAgentBinding(input: object): void {
  pending.add(input);
}

/** Consume the request at most once, after PreToolUse rewrites. */
export function takeAgentBinding(input: object): boolean {
  return pending.delete(input);
}

type Fields = Record<string, unknown>;

function record(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function bindingsAllowed() {
  try {
    const text = await readFile(
      path.join(getAgentDir(), "extensions", "subagent", "config.json"),
      "utf8",
    );
    const config = JSON.parse(text) as { disabledFeatures?: string[] };
    return !config.disabledFeatures?.includes("extension-bindings");
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ENOENT";
  }
}

/** Carry a launch id through pi-subagents, preserving other extensions' bindings. */
export async function bindBackgroundAgent(input: Record<string, unknown>): Promise<void> {
  const options = input.options ?? {};
  if (!record(options) || !(await bindingsAllowed())) {
    return;
  }

  const bindings = options.extensionBindings ?? {};
  if (!record(bindings)) {
    return;
  }

  const next = { ...bindings, [BINDING]: randomUUID() };
  let count = 0;
  const text = JSON.stringify(next, (_key, value: unknown) => {
    if (record(value)) {
      count += Object.keys(value).length;
    }

    return value;
  });
  // pi-subagents checks these limits on the combined bindings.
  if (Object.keys(next).length <= 16 && count <= 256 && Buffer.byteLength(text) <= 16 * 1024) {
    input.options = { ...options, extensionBindings: next };
  }
}

function agentId(bindings: unknown) {
  const id = record(bindings) ? bindings[BINDING] : undefined;
  return typeof id === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u.test(id)
    ? id
    : undefined;
}

/** The background child's id in the parent launch result. */
export function launchAgentId(input: unknown): string | undefined {
  const options = record(input) ? input.options : undefined;
  return record(options) ? agentId(options.extensionBindings) : undefined;
}

/** Translate the runner's own session id only. Nested foreground children keep their own id. */
export function backgroundAgentId(
  env: NodeJS.ProcessEnv,
  sessionId: string | undefined,
  actual: unknown,
): string | undefined {
  if (!isSubagentChild(env) || !sessionId || actual !== sessionId) {
    return undefined;
  }

  try {
    return agentId(JSON.parse(env.PI_SUBAGENT_EXTENSION_BINDINGS ?? "{}"));
  } catch {
    return undefined;
  }
}
