// Definitions that the cases share. `@SECRET@` is where the probe puts the
// dummy secret.
import { STUB } from "./pi.ts";

import type { Step } from "./model-extension.ts";
import type { Rec } from "./pi.ts";

/** Makes a stdio server take 3 seconds to start, as one that a package runner starts can. */
export const slow = <T extends { command: string; args: string[] }>(server: T): T => ({
  ...server,
  command: "sh",
  args: ["-c", 'sleep 3; exec "$0" "$@"', server.command, ...server.args],
});

export const node = process.execPath;

/** The four places that a definition can hold a secret in. */
export function fourServers(url: string): Record<string, Rec> {
  return {
    "s-env": { command: node, args: [STUB, "s-env"], env: { TOKEN: "@SECRET@" } },
    "s-args": { command: node, args: [STUB, "s-args", "--token", "@SECRET@"] },
    "h-headers": { url: `${url}/200/h-headers`, headers: { "X-Api-Key": "@SECRET@" } },
    "h-url": { url: `${url}/200/h-url?key=@SECRET@` },
  };
}

/** A call of a server's `echo` tool through the adapter's proxy tool. */
export function echo(server: string, args: Rec = { text: "hello" }): Step {
  return { tool: "mcp", args: { server, tool: "echo", args: JSON.stringify(args) } };
}
