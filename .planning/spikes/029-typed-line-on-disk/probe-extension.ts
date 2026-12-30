// A command that does nothing with its arguments but count them, plus an
// input handler that logs which typed lines reach "input" handlers.
import { appendFileSync } from "node:fs";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
export default function (pi: ExtensionAPI): void {
  const log = process.env.PROBE_LOG as string;
  pi.registerCommand("probe", {
    description: "probe",
    handler: (args) => {
      appendFileSync(log, `command length=${args.length}\n`);
      return Promise.resolve();
    },
  });
  pi.on("input", (event) => {
    appendFileSync(log, `input startsWithProbe=${event.text.trimStart().startsWith("/probe")} length=${event.text.length}\n`);
    return undefined;
  });
}
