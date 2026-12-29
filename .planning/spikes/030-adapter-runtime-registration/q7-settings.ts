// Question 7: which settings of a definition, and of the adapter, does an
// in-memory server follow?
import { chmodSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import { filesWith, lines, newBox, oneShot, show, startRpc, STUB, toolTexts } from "./pi.ts";
import { SECRET } from "./probe-extension.ts";
import { echo, node } from "./servers.ts";
import { serveHttp } from "./stub-mcp.mjs";

import type { Box, Rec } from "./pi.ts";

const stub = (name: string, fields: Rec = {}) => ({
  command: node,
  args: [STUB, name],
  env: { TOKEN: "@SECRET@" },
  ...fields,
});

async function approval(): Promise<void> {
  const cases: [string, Rec, Rec][] = [
    ["approveTools: true in the definition", { approveTools: true }, {}],
    ["approveTools: true in the adapter's settings", {}, { approveTools: true }],
  ];
  for (const [label, fields, settings] of cases) {
    console.log(`Q7a: ${label}`);
    const setup = {
      plan: { when: "session_start" as const, servers: { s: stub("s", fields) } },
      steps: [echo("s"), { text: "end" }],
      config: { mcpServers: {}, settings },
    };
    for (const choice of ["Allow once", "Allow server for this session", "Deny"]) {
      const box = newBox("q7a", setup);
      const dialogs: Rec[] = [];
      const answer = (dialog: Rec) => {
        dialogs.push(dialog);
        return { value: dialog.options.find((option: string) => option.startsWith(choice)) };
      };
      const pi = startRpc(box, { answer });
      const [result] = toolTexts(await pi.prompt("go"));
      await pi.stop();
      if (choice === "Allow once") show("the dialog", [dialogs[0]?.title, dialogs[0]?.options]);
      show(`the user picks "${choice}"`, [`${dialogs.length} dialogs`, result!.text]);
      show("files with the secret", filesWith(box, SECRET));
    }

    const { stdout } = await oneShot(newBox("q7a", setup), "json", "go");
    const records = stdout.split("\n").filter((line) => line.startsWith("{"));
    show("no user, in json mode", toolTexts(records.map((line) => JSON.parse(line)))[0]!.text);
  }
}

async function fields(): Promise<void> {
  console.log("Q7b: disabled and requestTimeoutMs in the definition");
  const box = newBox("q7b", {
    plan: {
      when: "session_start",
      servers: {
        off: stub("off", { disabled: true }),
        slow: stub("slow", { requestTimeoutMs: 300 }),
      },
    },
    steps: [
      { tool: "mcp", args: {} },
      echo("off"),
      echo("slow", { text: "at once" }),
      echo("slow", { text: "late", waitMs: 2000 }),
      { text: "end" },
    ],
  });
  const pi = startRpc(box);
  const texts = toolTexts(await pi.prompt("go")).map(({ text }) => text);
  await pi.stop();
  const registered = lines(box, "probe").filter(({ event }) => event === "register");
  show("register", registered.map(({ name, result }) => `${name}: ${result}`).join(", "));
  const calls = [
    "the list",
    "a call of `off`",
    "a fast call of `slow`",
    "a call of `slow` that takes 2 s",
  ];
  for (const [i, call] of calls.entries()) show(call, texts[i]);
}

/** When each server started and stopped, in seconds since the session started. */
function times(box: Box, event: string): string {
  const { at: zero } = lines(box, "probe").find((line) => line.event === "session_start")!;
  return lines(box, "stub")
    .filter((line) => line.event === event)
    .map(({ tag, at }) => `${tag} at ${Math.round((at - zero) / 1000)} s`)
    .join(", ");
}

async function lifecycle(): Promise<void> {
  const modes = ["lazy", "eager", "keep-alive", "lazy-keep-alive"];
  const memory = Object.fromEntries(
    modes.map((mode) => [
      mode,
      stub(mode, { lifecycle: mode, ...(mode === "lazy" ? { idleTimeout: 0.01 } : {}) }),
    ]),
  );
  const configured = Object.fromEntries(
    modes.map((mode) => [`file-${mode}`, stub(`file-${mode}`, { lifecycle: mode, env: {} })]),
  );
  const box = newBox("q7c", {
    plan: { when: "session_start", servers: memory },
    steps: [...modes.map((mode) => echo(mode)), { text: "end" }],
    config: { mcpServers: configured },
  });
  console.log("Q7c: lifecycle; the servers file-* are in mcp-adapter.json, the others in memory");
  const pi = startRpc(box);
  await sleep(45_000);
  show("started with no call, in 45 s", times(box, "start"));
  await pi.prompt("go");
  show("started after a call of each in-memory server", times(box, "start"));
  await sleep(35_000);
  show("stopped 35 s later", times(box, "exit"));
  // These are this run's own servers.
  const running = lines(box, "stub").filter(
    ({ event, pid }) =>
      event === "start" &&
      !lines(box, "stub").some((line) => line.event === "exit" && line.pid === pid),
  );
  for (const { pid } of running) process.kill(pid, "SIGKILL");
  const before = lines(box, "stub").length;
  await sleep(65_000);
  const again = lines(box, "stub")
    .slice(before)
    .filter(({ event }) => event === "start");
  show(
    "started again by themselves, in 65 s after each was killed",
    again.map(({ tag }) => tag).join(", "),
  );
  await pi.stop();
  show("files with the secret", filesWith(box, SECRET));
}

/** A browser whose user is signed in: it opens the link and follows it back. */
function fakeBrowser(box: Box): string {
  const file = path.join(box.evidence, "browser");
  writeFileSync(file, `#!${node}\nfetch(process.argv[2]);\n`);
  chmodSync(file, 0o755);
  return file;
}

async function oauth(): Promise<void> {
  const http = await serveHttp();
  const store = { oauthCredentialStore: "encrypted-file" };
  const cases: [string, Rec, Rec][] = [
    ["a server that asks for a sign-in; no autoAuth", {}, store],
    ["settings.autoAuth: true", {}, { ...store, autoAuth: true }],
    [
      "oauth: false in the definition, settings.autoAuth: true",
      { oauth: false },
      { ...store, autoAuth: true },
    ],
    [
      "oauth with client_credentials, the secret as clientSecret",
      { oauth: { grantType: "client_credentials", clientId: "me", clientSecret: "@SECRET@" } },
      { ...store, autoAuth: true },
    ],
  ];
  for (const [label, definition, settings] of cases) {
    console.log(`Q7d: ${label}`);
    const box = newBox("q7d", {
      plan: {
        when: "session_start",
        servers: { o: { url: `${http.url}/200/oauth?key=@SECRET@`, ...definition } },
      },
      steps: [echo("o"), { text: "end" }],
      config: { mcpServers: {}, settings },
    });
    http.log(box.evidence);
    const key = Buffer.alloc(32, 7).toString("base64");
    const env = { BROWSER: fakeBrowser(box), PI_MCP_ADAPTER_OAUTH_FILE_KEY: key };
    const pi = startRpc(box, { env });
    const turn = await pi.prompt("go");
    const { text } = toolTexts(turn)[0]!;
    await pi.stop();
    show("the model reads", text);
    const urls = lines(box, "stub").map(({ url }) => url.split("?")[0]);
    show("requests", [...new Set(urls)].join(" "));
    const token = lines(box, "stub").find(({ url }) => url.startsWith("/token"));
    show("the token request holds the secret", token?.body.includes(SECRET) ?? "no token request");
    const link = lines(box, "stub").find(({ url }) => url.startsWith("/authorize"));
    show("the link in the browser holds the secret", link?.url.includes(SECRET) ?? "no browser");
    show("files with the secret", filesWith(box, SECRET));
    show("files with the token", filesWith(box, "token-of-the-stub"));
  }
  http.close();
}

/** Which tools the model has, and which events a hook gets, under the settings that change them. */
async function surfaces(): Promise<void> {
  const cases: [string, Rec, Rec][] = [
    ["no settings", {}, {}],
    ["freezeDirectTools: true", { freezeDirectTools: true }, {}],
    ["MCP_DIRECT_TOOLS=__none__", {}, { MCP_DIRECT_TOOLS: "__none__" }],
    ["namespaceProxyTools: false", { namespaceProxyTools: false }, {}],
    ["disableProxyTool: true", { disableProxyTool: true }, {}],
  ];
  for (const [label, settings, env] of cases) {
    for (const where of ["in mcp-adapter.json", "in memory", "in memory, called at the start"]) {
      console.log(`Q7e: ${label}; the server is ${where}`);
      const inFile = where === "in mcp-adapter.json";
      const wake = where === "in memory" ? "none" : "s";
      const other = stub("other", { directTools: true, env: {} });
      const box = newBox("q7e", {
        plan: {
          when: "session_start",
          ...(inFile ? { servers: {} } : { wake, servers: { s: stub("s") } }),
        },
        steps: [echo("s"), { text: "end" }, echo("s"), { text: "end" }],
        config: { mcpServers: { other, ...(inFile ? { s: stub("s") } : {}) }, settings },
      });
      for (const run of ["no cache", "with the cache"]) {
        const seen = { model: lines(box, "model").length, observer: lines(box, "observer").length };
        const pi = startRpc(box, { env });
        await sleep(3000);
        const [answer] = toolTexts(await pi.prompt("go"));
        await pi.stop();
        const [first] = lines(box, "model").slice(seen.model);
        const names = first!.tools
          .map(({ name }: Rec) => name)
          .filter((name: string) => /mcp|echo/.test(name));
        const calls = lines(box, "observer")
          .slice(seen.observer)
          .filter(({ event }) => event === "tool_call");
        show(run, {
          "the model has": names.join(" "),
          "events of its call": calls.map(({ toolName }) => toolName).join(" "),
          answer: answer!.text,
        });
      }
    }
  }
}

const parts: Record<string, () => Promise<void>> = { approval, fields, lifecycle, oauth, surfaces };
for (const part of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(parts))
  await parts[part]!();
