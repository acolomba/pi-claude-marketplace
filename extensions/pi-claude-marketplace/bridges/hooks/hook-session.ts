import { randomUUID } from "node:crypto";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";

import { locationsFor } from "../../persistence/locations.ts";
import { atomicWriteText } from "../../shared/atomic-json.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { assertPathInside } from "../../shared/path-safety.ts";

import { hookTranscript, savedHookTranscript } from "./hook-transcript.ts";

import type { AssistantMessage, ExtensionContext } from "../../platform/pi-api.ts";
import type { ChildRootSession } from "./child-root-session.ts";
import type { ChildIdentity } from "./runtime.ts";

export const TOOL_CONTEXT: ReadonlySet<string> = new Set([
  "PreToolUse",
  "PostToolUse",
  "PostToolUseFailure",
  "PostToolBatch",
  "PermissionRequest",
  "Interrupt",
  "Stop",
  "StopFailure",
  "SubagentStop",
]);

export interface HookSessionInput {
  readonly promptId: string | undefined;
  readonly scratchpad?: string;
  readonly transcript: string;
  readonly agentTranscript?: string;
  readonly providerEffort?: string;
}

type SessionContext = Pick<ExtensionContext, "cwd" | "sessionManager">;

export interface HookSession {
  readonly state: "new" | "active" | "closed";
  start(): void;
  beginPrompt(ctx: object): void;
  acceptPrompt(ctx: object, text: string, queued: boolean): void;
  messageStarted(text: string | undefined): void;
  recordChildAnswer(ctx: object, message: AssistantMessage): void;
  prepare(
    ctx: Pick<ExtensionContext, "cwd" | "sessionManager">,
    event: unknown,
    identity?: ChildIdentity,
    hook?: string,
  ): Promise<HookSessionInput>;
  close(): Promise<void>;
}

function observedAgent(event: unknown, ownId: string) {
  if (
    event &&
    typeof event === "object" &&
    "agent_id" in event &&
    typeof event.agent_id === "string"
  ) {
    if ("agent_transcript_path" in event && typeof event.agent_transcript_path === "string") {
      return { file: event.agent_transcript_path, id: event.agent_id };
    }

    if (event.agent_id === ownId && "stop_hook_active" in event) {
      return { file: "", id: ownId };
    }
  }

  return undefined;
}

function lastEffort(branch: ReturnType<SessionContext["sessionManager"]["getBranch"]>) {
  for (const entry of [...branch].reverse()) {
    if (
      entry.type === "model_change" ||
      entry.type === "thinking_level_change" ||
      (entry.type === "message" && entry.message.role === "user")
    ) {
      break;
    }

    if (entry.type === "message" && entry.message.role === "assistant") {
      return entry.message.providerThinkingLevel;
    }
  }

  return undefined;
}

type SessionHost = () => { readonly ctx: SessionContext } | undefined;

async function launchingTranscript(host: SessionHost | undefined, root: ChildRootSession) {
  const parent = host?.()?.ctx;
  if (parent?.sessionManager.getSessionId() === root.sessionId) {
    return hookTranscript(parent.sessionManager.getBranch(), root.sessionId, parent.cwd);
  }

  return savedHookTranscript(root.transcriptPath, root.sessionId);
}

/** A private workspace per runtime, created only when a matching hook needs input. */
export function createHookSession(
  host?: () => { readonly ctx: Pick<ExtensionContext, "cwd" | "sessionManager"> } | undefined,
): HookSession {
  let directory: { root: string; folder: string } | undefined;
  let state: HookSession["state"] = "new";
  let promptId: string | undefined;
  // Pi creates one context per input, shared by that input's handlers.
  // Only the final input handler sees a submission that passed both hooks.
  const submissions = new WeakMap<object, string>();
  // Pi gives each message_end a fresh context and saves the answer only after
  // its handlers return. Only the hooks of this message see the pending answer.
  const childAnswers = new WeakMap<object, AssistantMessage>();
  const pending: { text: string; id: string }[] = [];
  const agents = new Map<string, string>();
  const writes = new Map<unknown, Promise<HookSessionInput>>();

  function hookBranch(ctx: SessionContext) {
    const { sessionManager } = ctx;
    const branch = sessionManager.getBranch();
    const answer = childAnswers.get(ctx);
    if (answer) {
      branch.push({
        type: "message",
        id: randomUUID(),
        parentId: sessionManager.getLeafId(),
        timestamp: new Date(answer.timestamp).toISOString(),
        message: answer,
      });
    }

    return branch;
  }

  async function snapshot(
    ctx: SessionContext,
    event: unknown,
    identity: ChildIdentity | undefined,
    hook: string | undefined,
  ): Promise<HookSessionInput> {
    const prompt =
      hook === "UserPromptSubmit" || hook === "UserPromptExpansion"
        ? submissions.get(ctx)
        : promptId;
    const rootSession = identity?.kind === "known" ? identity.root : undefined;
    try {
      const { sessionManager, cwd } = ctx;
      const branch = hookBranch(ctx);
      const providerEffort = hook && TOOL_CONTEXT.has(hook) ? lastEffort(branch) : undefined;
      const facts = { promptId: prompt, ...(providerEffort ? { providerEffort } : {}) };
      // A saved child can still have an unsaved parent. Keep both conversations off disk.
      if (!sessionManager.getSessionFile() || rootSession?.transcriptPath === "") {
        return { ...facts, transcript: "" };
      }

      const loc = locationsFor("user", cwd);
      directory ??= {
        root: loc.scopeRoot,
        folder: path.join(loc.dataRoot, "_shared", "hook-sessions", randomUUID()),
      };

      const { root, folder } = directory;
      const scratchpad = path.join(folder, "scratchpad");
      await assertPathInside(root, scratchpad, "hook scratchpad");
      await mkdir(scratchpad, { recursive: true, mode: 0o700 });

      const ownId = sessionManager.getSessionId();
      const transcript = path.join(folder, "session.jsonl");
      const main = rootSession
        ? await launchingTranscript(host, rootSession)
        : hookTranscript(branch, ownId, cwd);
      await assertPathInside(root, transcript, "hook transcript");
      await atomicWriteText(transcript, main);

      let agentTranscript: string | undefined;
      const agent = observedAgent(event, ownId);
      if (agent) {
        agentTranscript = agents.get(agent.id) ?? path.join(folder, `agent-${randomUUID()}.jsonl`);
        agents.set(agent.id, agentTranscript);
        const child =
          agent.id === ownId
            ? hookTranscript(branch, agent.id, cwd)
            : await savedHookTranscript(agent.file, agent.id);
        await assertPathInside(root, agentTranscript, "agent transcript");
        await atomicWriteText(agentTranscript, child);
      }

      return {
        ...facts,
        scratchpad,
        transcript,
        ...(agentTranscript ? { agentTranscript } : {}),
      };
    } catch (error: unknown) {
      hookDebugLog(`hook session input unavailable: ${errorMessage(error)}`);
      return { promptId: prompt, transcript: "" };
    }
  }

  return {
    start(): void {
      state = "active";
    },
    get state(): HookSession["state"] {
      return state;
    },
    beginPrompt(ctx): void {
      submissions.set(ctx, randomUUID());
    },
    acceptPrompt(ctx, text, queued): void {
      const id = submissions.get(ctx);
      submissions.delete(ctx);
      if (id) {
        if (!queued) {
          pending.length = 0;
        }

        pending.push({ text, id });
      }
    },
    messageStarted(text): void {
      if (text === undefined || pending.length === 0) {
        return;
      }

      // A steer can overtake a follow-up. A template can change the text.
      const index = pending.findIndex((submission) => submission.text === text);
      promptId = pending.splice(Math.max(0, index), 1)[0]?.id;
    },
    recordChildAnswer(ctx, message): void {
      childAnswers.set(ctx, message);
    },
    async prepare(ctx, event, identity, hook): Promise<HookSessionInput> {
      if (state !== "active") {
        return { promptId: undefined, transcript: "" };
      }

      // Hooks on one event must reach the executor in registration order.
      // Let them await the same write, even when their checks run in parallel.
      // Each edit in a batch has its own event, but Pi gives the tool call one context.
      const key =
        hook === "PreToolUse" || hook === "PostToolUse" || hook === "PostToolUseFailure"
          ? ctx
          : event;
      const pendingWrite = writes.get(key);
      if (pendingWrite) {
        return pendingWrite;
      }

      const write = snapshot(ctx, event, identity, hook).finally(() => {
        writes.delete(key);
      });
      writes.set(key, write);
      return write;
    },
    async close(): Promise<void> {
      state = "closed";
      promptId = undefined;
      pending.length = 0;
      await Promise.all(writes.values());
      agents.clear();
      if (directory) {
        const { root, folder } = directory;
        directory = undefined;
        try {
          await assertPathInside(root, folder, "hook session cleanup");
          await rm(folder, { recursive: true, force: true });
        } catch (error: unknown) {
          hookDebugLog(`hook session cleanup failed: ${errorMessage(error)}`);
        }
      }
    },
  };
}
