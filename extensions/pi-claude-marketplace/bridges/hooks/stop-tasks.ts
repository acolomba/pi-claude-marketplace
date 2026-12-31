import { randomUUID } from "node:crypto";

import Type from "typebox";
import { Compile } from "typebox/compile";

import type { ExtensionAPI, ExtensionContext } from "../../platform/pi-api.ts";
import type { HooksRuntime } from "./runtime.ts";

const RUN = Type.Object({
  id: Type.String(),
  state: Type.String(),
  kind: Type.String(),
  label: Type.String(),
  children: Type.Optional(Type.Array(Type.Object({ agent: Type.Optional(Type.String()) }))),
});

const STATUS = Compile(
  Type.Object({
    version: Type.Literal(1),
    requestId: Type.String(),
    success: Type.Literal(true),
    data: Type.Object({
      asyncSnapshot: Type.Object({ version: Type.Literal(1), runs: Type.Array(RUN) }),
    }),
  }),
);

function task(run: Type.Static<typeof RUN>) {
  const { id, kind, label, state } = run;
  if (state !== "running" && state !== "queued") {
    return [];
  }

  const description =
    label.length <= 1000 ? label : `${label.slice(0, 1000)}… [+${label.length - 1000} chars]`;
  const active = {
    id,
    type: kind,
    status: state === "queued" ? "pending" : "running",
    description,
  };
  return [
    kind === "workflow"
      ? { ...active, name: label }
      : { ...active, agent_type: run.children?.[0]?.agent ?? label },
  ];
}

/** Lists the main session's active work. Scheduled workflows start fresh sessions and supply no cron prompts. */
export async function stopTasks(
  runtime: HooksRuntime,
  pi: ExtensionAPI,
  ctx: ExtensionContext,
): Promise<{ tasks?: StopTasks }> {
  if (runtime.backgroundChild) {
    return {};
  }

  const host = runtime.host({ pi, ctx }).pi;
  const events: ExtensionAPI["events"] | undefined = (host as Partial<ExtensionAPI>).events;
  if (!events || !host.getAllTools().some((tool) => tool.name === "subagent")) {
    return {};
  }

  const requestId = randomUUID();
  return new Promise<{ tasks?: StopTasks }>((resolve) => {
    const timer = setTimeout(() => {
      finish({});
    }, 500);
    const off = events.on(`subagents:rpc:v1:reply:${requestId}`, (reply) => {
      if (STATUS.Check(reply) && reply.requestId === requestId) {
        finish({
          tasks: {
            background_tasks: reply.data.asyncSnapshot.runs.flatMap(task),
            session_crons: [],
          },
        });
      } else {
        finish({});
      }
    });
    function finish(fields: Parameters<typeof resolve>[0]) {
      clearTimeout(timer);
      off();
      resolve(fields);
    }

    events.emit("subagents:rpc:v1:request", { version: 1, requestId, method: "status" });
  });
}

/** Fields shared by Stop and SubagentStop when the parent's registry answers. */
export interface StopTasks {
  readonly background_tasks: ReturnType<typeof task>;
  readonly session_crons: never[];
}
