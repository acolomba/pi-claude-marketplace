// A second extension, which stands for any other one that a user installs. It
// asks the adapter and Pi for a registered definition, and writes down the
// tool events that a hook would see.
import { appendFileSync } from "node:fs";

const dir = process.env.SPIKE_DIR!;

export default function observer(pi: any): void {
  const log = (event: string, data: object) =>
    appendFileSync(`${dir}/observer.jsonl`, `${JSON.stringify({ event, ...data })}\n`);
  pi.registerCommand("observe", {
    description: "Reads the definition of a server that another extension registered.",
    handler: async (name: string) => {
      const request: any = { version: 1, name: name.trim() };
      pi.events.emit("pi-mcp-adapter:runtime-snapshot:v1", request);
      const { result } = request;
      log("snapshot", {
        name: request.name,
        answer: result?.ok ? result.snapshot : (result?.error.message ?? "no answer"),
        listedByPi: pi.getMcpServers(),
      });
    },
  });
  pi.on("tool_call", ({ toolName, input }: any) => log("tool_call", { toolName, input }));
  pi.on("tool_result", ({ toolName, isError }: any) => log("tool_result", { toolName, isError }));
}
