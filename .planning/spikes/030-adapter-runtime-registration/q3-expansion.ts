// Question 3: what does the adapter expand inside a registered definition, and
// does the project's escape keep a literal value literal?
import { mkdirSync, symlinkSync } from "node:fs";
import path from "node:path";

import { serializeLiteral } from "../../../extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts";
import { lines, newBox, show, startRpc, STUB } from "./pi.ts";
import { node } from "./servers.ts";
import { serveHttp } from "./stub-mcp.mjs";

import type { Rec } from "./pi.ts";

const http = await serveHttp();

/** Registers `servers`, calls each one through the event, and returns what each stub received. */
async function received(name: string, servers: Record<string, Rec>, env: Rec): Promise<Rec[]> {
  const box = newBox(name, { plan: { when: "command", servers } });
  mkdirSync(path.join(box.home, "bin"));
  symlinkSync(node, path.join(box.home, "bin", "node"));
  http.log(box.evidence);
  const pi = startRpc(box, { env });
  for (const server of Object.keys(servers)) {
    await pi.prompt(`/spike register ${server}`);
    await pi.prompt(`/spike call ${server} echo {}`);
  }
  await pi.stop();
  for (const { server, ok, text } of lines(box, "probe").filter(({ event }) => event === "call")) {
    if (!ok) show(`${server} fails`, text);
  }
  return lines(box, "stub");
}

/** Each form that could expand. The probe registers it as it stands here. */
const FORMS = {
  braces: "${SPIKE_VAR}",
  default: "${SPIKE_UNSET:-fallback}",
  dollarEnv: "$env:SPIKE_VAR",
  braceEnv: "{env:SPIKE_VAR}",
  unset: "[${SPIKE_UNSET}]",
  home: "~/x",
  bang: "!echo ran",
  twoBangs: "!!echo ran",
};

async function forms(): Promise<void> {
  console.log("Q3a: SPIKE_VAR=expanded; each form in each field");
  const names = Object.keys(FORMS);
  const query = Object.entries(FORMS).filter(([name]) => name !== "unset");
  const stdio = { command: node, args: [STUB, "stdio", ...Object.values(FORMS)], env: FORMS };
  const servers: Record<string, Rec> = {
    stdio,
    literalEnv: { ...stdio, args: [STUB, "literalEnv"], literalEnv: true },
    paths: { command: "~/bin/${SPIKE_NODE}", args: [STUB, "paths"], cwd: "~/{env:SPIKE_BIN}" },
    remote: {
      url: `${http.url}/200/remote?${query.map(([name, form]) => `${name}=${form}`).join("&")}`,
      headers: Object.fromEntries(names.map((name) => [`x-${name}`, (FORMS as Rec)[name]])),
    },
    "url-unset": { url: `${http.url}/200/unset?key=\${SPIKE_UNSET}` },
  };
  const env = { SPIKE_VAR: "expanded", SPIKE_NODE: "node", SPIKE_BIN: "bin" };
  const stubs = await received("q3a", servers, env);
  const of = (tag: string) => stubs.find((line) => line.tag === tag)!;
  const each = (read: (name: string, index: number) => unknown) =>
    Object.fromEntries(names.map((name, index) => [name, read(name, index)]));
  show("written", FORMS);
  show(
    "args",
    each((_name, index) => of("stdio").argv[index]),
  );
  show(
    "env",
    each((name) => of("stdio").env[name]),
  );
  show(
    "env with literalEnv",
    each((name) => of("literalEnv").env[name]),
  );
  show(
    "headers",
    each((name) => of("remote").headers[`x-${name.toLowerCase()}`]),
  );
  show("url", Object.fromEntries(new URL(of("remote").url, http.url).searchParams));
  show(
    "command ~/bin/${SPIKE_NODE} and cwd ~/{env:SPIKE_BIN} start in",
    of("paths").cwd.split("/").slice(-2),
  );
}

/** Values that an option can hold and that the adapter would change. */
const LITERALS = [
  "a${SPIKE_VAR}b",
  "${SPIKE_VAR:-x}",
  "$env:SPIKE_VAR",
  "{env:SPIKE_VAR}",
  "$${SPIKE_VAR}$",
  "{env:$env:SPIKE_VAR}",
  "!echo ran",
  "!!echo ran",
  "!${SPIKE_VAR}",
  "~",
  "~/x",
  'quote " back\\slash',
];

async function escaped(label: string, env: Rec): Promise<void> {
  console.log(`Q3b: literal values written with the project's serializeLiteral; ${label}`);
  const args = LITERALS.map((value) => serializeLiteral(value, false));
  const record = (prefix: string, write: (value: string) => string) =>
    Object.fromEntries(LITERALS.map((value, index) => [`${prefix}${index}`, write(value)]));
  const secret = (value: string) => serializeLiteral(value, true);
  const url = (tag: string, write: (value: string) => string) =>
    `${http.url}/200/${tag}?${LITERALS.map((value, index) => `q${index}=${write(value)}`).join("&")}`;
  const servers = {
    stdio: { command: node, args: [STUB, "stdio", ...args], env: record("V", secret) },
    literal: {
      command: node,
      args: [STUB, "literal"],
      env: record("V", (value) => value),
      literalEnv: true,
    },
    headers: { url: `${http.url}/200/headers`, headers: record("x-", secret) },
    url: {
      url: serializeLiteral(
        url("url", (value) => value),
        false,
      ),
    },
    encoded: { url: serializeLiteral(url("encoded", encodeURIComponent), false) },
  };
  const stubs = await received("q3b", servers, { SPIKE_VAR: "expanded", ...env });
  const of = (tag: string) => stubs.find((line) => line.tag === tag);
  const search = (tag: string) => new URL(of(tag)?.url ?? "/", http.url).searchParams;
  const places: [string, (index: number) => string | null | undefined][] = [
    ["args", (index) => of("stdio")?.argv[index]],
    ["env", (index) => of("stdio")?.env[`V${index}`]],
    ["env with literalEnv, not escaped", (index) => of("literal")?.env[`V${index}`]],
    ["headers", (index) => of("headers")?.headers[`x-${index}`]],
    ["url", (index) => search("url").get(`q${index}`)],
    ["url, percent-encoded first", (index) => search("encoded").get(`q${index}`)],
  ];
  for (const [place, read] of places) {
    const wrong = LITERALS.flatMap((value, index) =>
      read(index) === value ? [] : [`${value} arrives as ${read(index)}`],
    );
    show(place, wrong.length === 0 ? "every value arrives as written" : wrong);
  }
}

await forms();
await escaped("PI_CLAUDE_MARKETPLACE_EMPTY is empty, as the project sets it", {
  PI_CLAUDE_MARKETPLACE_EMPTY: "",
});
await escaped("PI_CLAUDE_MARKETPLACE_EMPTY is not set", {});
http.close();
