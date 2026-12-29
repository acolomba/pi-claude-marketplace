// A scripted model. In the main session it plays the steps of
// `$SPIKE_DIR/model.json` in order, one per model call. A pi-subagents child
// finds its one step in its task: `[child] {"tool": ..., "args": ...}`. Each
// call writes the tools and the messages it received to
// `$SPIKE_DIR/model.jsonl`.
import { appendFileSync, existsSync, readFileSync } from "node:fs";

// By path, because a background child's loader does not resolve the package's
// subpath `providers/faux`.
import {
  contentText,
  getCurrentTools,
} from "../../../node_modules/@earendil-works/pi-ai/dist/index.js";
import {
  createFauxCore,
  fauxAssistantMessage,
  fauxText,
  fauxToolCall,
} from "../../../node_modules/@earendil-works/pi-ai/dist/providers/faux.js";

const dir = process.env.SPIKE_DIR!;

/** `{ text }` ends the turn; `{ tool, args }` calls a tool. */
export type Step = { text: string } | { tool: string; args: Record<string, unknown> };

/** The step in the task of a child, as JSON; undefined in the main session. */
function childStep(messages: any[]): string | undefined {
  const first = messages.find(({ role }) => role === "user");
  return /\[child\] (.*)/.exec(contentText(first?.content ?? ""))?.[1];
}

/** How many model calls of the main session the log holds. */
function mainCalls(log: string): number {
  const lines = existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : [];
  return lines.filter((line) => !JSON.parse(line).child).length;
}

export default function model(pi: any): void {
  const faux = createFauxCore({ api: "scripted" });
  const play = ({ messages }: any) => {
    const log = `${dir}/model.jsonl`;
    const task = childStep(messages);
    const steps: Step[] =
      task === undefined
        ? JSON.parse(readFileSync(`${dir}/model.json`, "utf8"))
        : [JSON.parse(task)];
    const index =
      task === undefined
        ? mainCalls(log)
        : messages.filter(({ role }: any) => role === "assistant").length;
    const tools = getCurrentTools(messages).map(({ name, description }) => ({ name, description }));
    const entry = { child: task !== undefined, pid: process.pid, tools, messages };
    appendFileSync(log, `${JSON.stringify(entry)}\n`);
    const step = steps[index] ?? { text: "done" };
    return "text" in step
      ? fauxAssistantMessage([fauxText(step.text)], { stopReason: "stop" })
      : fauxAssistantMessage([fauxToolCall(step.tool, step.args as any)], {
          stopReason: "toolUse",
        });
  };
  pi.registerProvider(faux.provider, {
    baseUrl: "http://localhost:0",
    apiKey: "none",
    api: faux.api,
    streamSimple: (chosen: any, context: any, options: any) => {
      faux.appendResponses([play]);
      return faux.streamSimple(chosen, context, options);
    },
    models: faux.models,
  });
}
