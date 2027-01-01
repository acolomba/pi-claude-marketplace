/** @fileoverview A loopback Messages stream for two real Pi children. No headers or prompts are retained. */

import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { json } from "node:stream/consumers";

interface MessagesBody {
  readonly model: string;
  readonly system: readonly {
    readonly text: string;
    readonly cache_control?: { readonly ttl?: string };
  }[];
}

export interface ChildRequestObservation {
  lifetime: string;
  calls: number;
  compacted: boolean;
}

// The second tool turn leaves 90k tokens in use. Pi's reserve then puts a
// 100k window over its threshold while the control's 200k window still fits.
function messagesReply(model: string, call: number, summary: boolean): string {
  const tool = !summary && call <= 2;
  const input = call === 2 && tool ? 90000 : 1;
  const block = tool
    ? { type: "tool_use", id: `probe${call}`, name: "bash", input: {} }
    : { type: "text", text: "" };
  const delta = tool
    ? { type: "input_json_delta", partial_json: JSON.stringify({ command: "printf '%045000d' 0" }) }
    : { type: "text_delta", text: "Task complete." };
  const events = [
    {
      type: "message_start",
      message: {
        type: "message",
        id: "fixture",
        model,
        role: "assistant",
        content: [],
        usage: { input_tokens: input, output_tokens: 1 },
      },
    },
    { type: "content_block_start", index: 0, content_block: block },
    { type: "content_block_delta", index: 0, delta },
    { type: "content_block_stop", index: 0 },
    {
      type: "message_delta",
      delta: { stop_reason: tool ? "tool_use" : "end_turn", stop_sequence: null },
      usage: { output_tokens: 1 },
    },
    { type: "message_stop" },
  ];
  return events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join("");
}

/** Keep just the first lifetime, request count and whether Pi asked for a summary. */
export async function observeMessages(): Promise<{
  port: number;
  observations: ReadonlyMap<string, ChildRequestObservation>;
  close: () => Promise<void>;
}> {
  const observations = new Map<string, ChildRequestObservation>();
  const server = createServer((request, response) => {
    void json(request)
      .then((raw: unknown) => {
        const { model, system } = raw as MessagesBody;
        const control = system.find((entry) => entry.cache_control)?.cache_control;
        const observation = observations.get(model) ?? {
          lifetime: control === undefined ? "missing" : (control.ttl ?? "default"),
          calls: 0,
          compacted: false,
        };
        const summary = system.some((entry) =>
          entry.text.includes("context summarization assistant"),
        );
        observation.compacted ||= summary;
        if (!summary) {
          observation.calls++;
        }

        observations.set(model, observation);
        response.writeHead(200, { "content-type": "text/event-stream" });
        response.end(messagesReply(model, observation.calls, summary));
      })
      .catch(() => response.end());
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return {
    observations,
    port: address.port,
    close: async () => {
      server.closeAllConnections();
      server.close();
      await once(server, "close");
    },
  };
}
