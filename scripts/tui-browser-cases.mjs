/** @fileoverview Input facts and literal keystrokes shared by both browser terminals. */

import { numberedWords } from "../features/lib/path-marketplace.ts";
import { pickerKeys, pickerPaste } from "../features/lib/plugin-picker.ts";

const empty = { markets: [], plugins: [], installations: [], declarations: [] };
const local = {
  ...empty,
  markets: [{ name: "inspection-tools", scope: "project" }],
  plugins: [
    { market: "inspection-tools", name: "formatter-with-a-long-readable-name", version: "1.0.0" },
    { market: "inspection-tools", name: "lint", version: "2.0.0" },
  ],
};

const offers = {
  ...empty,
  markets: [
    { name: "extras", scope: "project" },
    { name: "tools", scope: "user" },
  ],
  plugins: [
    { market: "extras", name: "lint", version: "2.0.0" },
    { market: "tools", name: "app", version: "1.0.0" },
  ],
};

const browse = "/claude:plugin browse";
const installed = { name: "Installed", text: "\x1b[C" };
const back = { name: "Back", text: "\x1b" };
const exit = { name: "Editor", text: "\x1b", exit: true };
const lint = { name: "Focus lint", text: "\x1b[B" };

export const cases = [
  {
    id: "E1",
    fixture: empty,
    events: ["/claude:plugin", browse].flatMap((open) => [
      { name: "Browse", open },
      installed,
      exit,
    ]),
  },
  {
    id: "E2",
    fixture: offers,
    events: ["/claude:plugin", browse].flatMap((open) => [{ name: "Browse", open }, exit]),
  },
  {
    id: "E5",
    fixture: local,
    events: [
      { name: "Browse", open: browse },
      { name: "Reflow", columns: 240, rows: 24 },
      exit,
      { name: "Reopen", open: browse },
      exit,
    ],
  },
  {
    id: "K3",
    fixture: offers,
    events: [
      { name: "Browse", open: browse },
      { name: "Focus lint", text: "\x1b[B" },
      { name: "Lint details", text: "\r" },
      { name: "Focus Info", text: "\x1b[B" },
      { name: "Read Info", text: "\r" },
      back,
      back,
      exit,
    ],
  },
  {
    id: "I1",
    fixture: local,
    events: [
      { name: "Browse", open: browse },
      { name: "Compact browser", columns: 80, rows: 24 },
      lint,
      { name: "Focus formatter", text: "\x1b[A" },
      lint,
      { name: "Lint details", text: "\r" },
      { name: "Install form", text: "\r" },
      { name: "Install lint", text: "\r" },
      { name: "Info", text: "\r" },
      back,
      back,
      installed,
    ],
  },
];

const user = "user";
const project = "project";
const app = { name: "app", market: "tools", version: "1.0.0" };
const tools = (scope, local = false) => ({ name: "tools", scope, local });
const catalog = (markets, plugins = [app], installations = []) => ({
  markets,
  plugins,
  installations,
  declarations: [],
});
export function catalogSource(long) {
  const path = long
    ? Array.from(
        { length: 23 },
        (_, i) => "catalog-" + String(i + 1).padStart(2, "0") + "/regional/2026/manifest/",
      ).join("") + "end"
    : "m";
  return {
    kind: "url",
    raw:
      "https://alice:demo@example.test/" +
      path +
      "?token=DEMO42" +
      (long ? "&key=HIDDEN71#ref=PRIVATE8" : ""),
    display: "https://***@example.test/" + path + "?token=***" + (long ? "&key=***#ref=***" : ""),
  };
}

const prefix = "123456789012345678901234567890123456789012345678901234567       ";
const wrapped = prefix + "❯ Install";
const notes =
  "Section 1 東京 é lists the formatter options. Section 2 東京 é lists the formatter options. Section 3 東京 é lists the formatter options. Section 4 東京 é lists the formatter options. Section 5 東京 é lists the formatter options. Section 6 東京 é lists the formatter options. Section 7 東京 é lists the formatter options. End of notes.";

export function referenceDescription(description, columns = 60) {
  switch (description) {
    case "\u0001\u0085\t\u2066\u2029":
      return "";
    case "❯ Install":
      return "│ ❯ Install";
    case "✓ Installed":
      return "│ ✓ Installed";
    case "\u034f❯ Install":
    case "\u034f✓ Installed":
    case "\u034f⊘ Install failed":
      return "│ " + description;
    case prefix + "\u034f❯ Install":
      return columns <= 61 ? prefix + "│ \u034f❯ Install" : description;
    case wrapped:
      return columns <= 61 ? prefix + "│ ❯ Install" : description;
    default:
      return description;
  }
}

function described(description) {
  return catalog([tools(project)], [{ ...app, description }]);
}

const toolsFolder = "../home/marketplaces/tools";
const marketUrl = "https://example.test/teams/marketplaces/development-tools/marketplace.json";
const storedTools = {
  ...tools(project),
  stored: { kind: "url", raw: marketUrl, display: marketUrl },
};
const longSource = "/home/日本語/プラグイン/市場/very/long/path/to/marketplaces/日本/tools";
const addressWithPassword =
  "https://alice:demo@example.test/acme/tools.git?user=a@b&token=DEMO42?private";
/** The folder of `tools` holds a marketplace that no scope has yet. */
const toolsBeside = (markets = []) => ({
  ...catalog(markets),
  plugins: markets.map(({ name }) => ({ ...app, market: name })),
  published: [{ name: "tools", plugins: [{ name: "app", version: "1.0.0" }] }],
});
/** No folder has this name, so the add fails without help. */
const mistyped = {
  operation: "Add marketplace",
  reason: "source missing",
  causes: [],
  isMistyped: true,
};
const besideBeta = toolsBeside([{ name: "beta", scope: user }]);
const tooling = { name: "tooling", plugins: [{ name: "app", version: "1.0.0" }] };
const toolingBeside = { ...besideBeta, published: [...besideBeta.published, tooling] };
const personal = catalog([tools(user)]);
const repository = catalog([tools(project)]);
const apostrophe = {
  kind: "hosted",
  raw: "https://example.test/org's/catalog.json?token=demo",
  display: "https://example.test/org's/catalog.json?token=***",
};
const questionSource = {
  kind: "url",
  raw: "https://example.test/m?token=demo?private",
  display: "https://example.test/m?token=***",
};
function sourceFixture(stored) {
  return catalog([{ ...tools(project), stored }]);
}

function wrappedSource(raw, display) {
  const long = catalogSource(true);
  return sourceFixture({
    kind: "url",
    raw: long.raw.replace("end?token=DEMO42&key=", raw + "&token="),
    display: long.display.replace("end?token=***&key=", display + "&token="),
  });
}

const both = [tools(project), tools(user)];
const scopedApps = both.map(({ scope }) => ({ ...app, scope }));
const laterCatalog = catalog(
  [
    { ...tools(user), name: "beta" },
    ...[project, user].map((scope) => ({
      ...tools(scope),
      next: [{ ...app, version: "2.0.0" }],
    })),
  ],
  scopedApps,
);
const held = (scope, local = false, plugin = app, enabled = true) => ({
  scope,
  local,
  name: plugin.name,
  market: plugin.market,
  enabled,
});
const twins = catalog([tools(user)], [app], [held(project), held(user)]);
const unasked = { autoInstalled: true };
const removeFirst = "X Right Enter End Up Enter End Enter ";
const openReinstall = "X Right Enter Down Down Enter ";
/** One marketplace whose plugins are all installed: name, dependencies and record facts. */
const needed = (rows) =>
  catalog(
    [tools(project)],
    rows.map(([name, needs]) => ({
      ...app,
      name,
      dependencies: needs.map((need) => need + "@tools"),
    })),
    rows.map(([name, , facts]) => ({ ...held(project, false, { ...app, name }), ...facts })),
  );
/** An earlier removal of `gone` left the dependency `old` behind. */
const leftOver = needed([
  ["app", ["lib"]],
  ["core", [], unasked],
  ["lib", ["core"], unasked],
  ["off", ["app"], { enabled: false }],
  ["old", [], unasked],
  ["top", ["app"]],
]);
const gone = {
  ...leftOver,
  plugins: [...leftOver.plugins, { ...app, name: "gone", dependencies: ["old@tools"] }],
  uninstalled: ["gone@tools"],
};
function removalFixture(layers) {
  return catalog(
    [
      { ...tools(project), layers },
      { name: "spare", scope: user },
    ],
    [app],
    [{ ...held(project), layers }],
  );
}

const layered = removalFixture(["base", "local"]);
function layeredApp(local) {
  const fixture = removalFixture(["base", "local"]);
  const [record] = fixture.installations;
  record.enabledLayers = local === undefined ? { base: true } : { base: true, local };
  record.enabled = local ?? true;
  return fixture;
}

const newer = { updateAvailable: true, candidateVersion: "2.0.0" };
/** Pi leaves out a hook of the newer version. */
const newerInPart = {
  ...newer,
  candidatePartial: true,
  candidateComponents: [
    { kind: "Hook: ConfigChange", state: "unsupported" },
    { kind: "Skills", state: "supported" },
  ],
};
const withCommand = {
  ...newer,
  candidateComponents: ["Skills", "Commands"].map((kind) => ({ kind, state: "supported" })),
};
const outdated = (plugin) => ({ ...held(project, false, plugin), ...newer });
const toggleForm = "X I Enter Enter Back Enter End Enter Back Exit";
const removal = "X I Enter End Up Enter ";
const confirmed = "End Enter Right Enter Back Exit";
const retain = "X I Enter End Up Enter Down Enter";
const race =
  "A second Pi changes Local. Refuse stale confirmation, refresh and cancel the new preview.";
const lib = { ...app, name: "lib" };
const util = { ...app, name: "util" };
const more = { ...tools(user), name: "more" };
const tool = { ...app, name: "tool", market: "more" };
const top = { ...app, name: "top", dependencies: ["app"] };
const needsLib = { ...app, name: "top", dependencies: ["lib"] };
const scopedMarkets = [tools(project), { name: "extras", scope: user, local: false }];
const scopedOffers = [app, lib, { name: "lint", market: "extras", version: "2.0.0" }];
const scopedCatalog = catalog(scopedMarkets, scopedOffers);
const scopedInstalled = catalog(scopedMarkets, scopedOffers, [held(project)]);
const scopedDetail = "X Right Right Down Enter Enter Enter";
const dependent = catalog(
  [tools(user)],
  [{ ...app, dependencies: ["lib@tools"] }, lib],
  [project, user].flatMap((scope) => [
    held(scope),
    { ...held(scope, false, lib), autoInstalled: true },
  ]),
);
const resultMarkets = [tools(project), { name: "spare", scope: user }];
const withAgent = {
  ...app,
  components: ["Skills", "Agents"].map((kind) => ({ kind, state: "supported" })),
  agents: ["helper"],
  runtimeRequirements: ["pi-subagents"],
};

// Pi reads the server from its files. The pin gets the same facts as text.
const withServer = (headers, url, facts, server = "api") => ({
  ...app,
  components: ["Skills", "MCP servers"].map((kind) => ({ kind, state: "supported" })),
  mcpImplementation: "builtin",
  mcpServers: { [server]: { type: "http", url, ...(headers && { headers }) } },
  runtimeWarnings: facts.map((fact) => "MCP server: " + server + " \u00b7 " + fact),
});
const unsetPort = withServer(
  undefined,
  "http://127.0.0.1:${PI_CM_UNSET_PORT}/mcp",
  ["variables not set: PI_CM_UNSET_PORT"],
  "web",
);
// Only an enabled plugin has a state for its server.
const refusedServer = {
  ...held(project),
  runtimeWarnings: ["MCP server: web \u00b7 not loaded", ...unsetPort.runtimeWarnings],
};
const numberedLibraries = (length) =>
  Array.from({ length }, (_, i) => ({ ...lib, name: "lib-" + String(i + 1).padStart(2, "0") }));
const libraries = numberedLibraries(11);
const numbered = catalog([tools(project)], libraries.slice(0, 8));
const overflow = catalog(
  resultMarkets,
  [
    { ...withAgent, agents: ["first", "second"], dependencies: libraries.map((p) => p.name) },
    ...libraries,
  ],
  libraries.map((plugin) => held(project, false, plugin)),
);

const ranked = catalog(
  [tools(project)],
  [
    { ...app, name: "lint", displayName: "Code Review" },
    { ...app, description: "Runs a code review on every file." },
    { ...lib, description: "Reviews code by hand." },
  ],
);

// A plugin in a git repository, before and after a fetch.
const gits = (scope) => ({ name: "gits", scope, local: false });
const ghp = { name: "ghp", market: "gits", version: "1.0.0", sourceType: "git" };
const remotely = ({ version, ...plugin }) => ({
  ...plugin,
  remote: true,
  components: [],
  fetchedSupport: { version, components: [{ kind: "Skills", state: "supported" }] },
});
const zed = remotely({ ...app, name: "zed" });
/** The fetch finds a server that Pi leaves out. */
const ghpInPart = remotely(ghp);
Object.assign(ghpInPart.fetchedSupport, {
  partial: true,
  components: [
    { kind: "Skills", state: "supported" },
    { kind: "MCP server: live", state: "unsupported", reason: "ws" },
  ],
  reasons: ["unsupported mcp"],
});
/** The fetch finds a server that no program can read. */
const ghpBroken = remotely(ghp);
Object.assign(ghpBroken.fetchedSupport, { blocked: true, reasons: ["malformed mcp"] });
const ghpGone = {
  reason: "source missing",
  causes: [
    "git clone --depth failed: repository-not-found, exit code 128",
    "git printed: Cloning into '{mirror of ghp}'...; fatal: 'ghp.git' does not appear to be a git " +
      "repository; fatal: Could not read from remote repository.; Please make sure you have the " +
      "correct access rights; and the repository exists.",
  ],
  repositories: ["ghp"],
};
const lintOffer = { ...app, name: "lint" };
const inGits = { ...app, market: "gits" };
const remotes = (...names) => names.map((name) => remotely({ ...ghp, name }));
const everywhere = catalog(
  [gits(project), { name: "more", scope: user }],
  [inGits, ...remotes("one", "two"), remotely({ ...ghp, name: "three", market: "more" })],
  [held(project, false, inGits)],
);
const threeRemote = catalog([gits(project)], remotes("one", "two", "three"));
const formatter = { ...app, name: "formatter" };
const pair = [app, lintOffer];
const kit = { ...app, name: "kit" };
const kitOfSpare = { ...kit, market: "spare" };
const kitInPart = { ...kit, partial: true, reasons: ["unsupported hooks"] };
const part = { ...kitInPart, name: "part" };
const ghpBad = { ...ghpBroken, name: "bad" };
const old = { ...app, name: "old" };
const helpCommands = [
  "bootstrap",
  "browse",
  "list",
  "info",
  "search",
  "install",
  "update",
  "fetch",
  "reinstall",
  "enable",
  "disable",
  "uninstall",
  "prune",
  "pending",
  "apply",
  "reset",
  "autoapply",
  "import",
  "reload",
  "marketplace add",
  "marketplace remove",
  "marketplace info",
  "marketplace list",
  "marketplace update",
  "marketplace autoupdate",
  "marketplace noautoupdate",
  "configure",
  "help",
  "marketplace help",
];
const resetCatalog = { ...catalog(both), sharedCatalog: "tools" };
const resetInstalled = { ...resetCatalog, installations: [held(project)] };
const resetStores = catalog(both, [app], [held(project), held(user)]);
const installedApp = [held(project)];
const installedRepository = catalog([tools(project)], undefined, installedApp);
const searchable = catalog([tools(project)], pair);
const searchableInstalled = catalog([tools(project)], pair, installedApp);

const missing = { blocked: true, components: [], reasons: ["source missing"] };
const longCatalog = catalog([tools(project)], numberedLibraries(40));

// The first page mixes plugins with and without a description, and every later page has
// only plugins without one. There the prototype leaves out no plugin.
const mixedCatalog = catalog(
  [tools(project)],
  numberedLibraries(40).map((p, i) => (i < 4 ? { ...p, description: "Checks the code." } : p)),
);

// Both scopes offer app and lint, so each record of the marketplace has its own entry.
const twoScopes = catalog(
  [{ name: "extras", scope: project }, tools(project), tools(user)],
  [
    { ...lib, market: "extras" },
    ...pair.flatMap((plugin) => [project, user].map((scope) => ({ ...plugin, scope }))),
  ],
);
const threeOffers = catalog([tools(project)], [app, lib, lintOffer]);
const everyStatus = catalog(
  [tools(project)],
  [
    app,
    { ...formatter, partial: true },
    { ...lib, remote: true },
    { ...lib, name: "lib-02", ...missing },
    lintOffer,
  ],
  installedApp,
);

const fmt = { market: "extras", name: "fmt", version: "1.0.0" };
const twoLayers = ["base", "local"];
const spare = { ...tools(project), name: "spare", allows: "tools" };
const holders = ["one", "two"].map((name) => ({
  ...app,
  name,
  market: "spare",
  dependencies: ["lib@tools"],
}));
function withHolders(count) {
  return catalog(
    [spare, tools(project)],
    [lib, ...holders],
    [lib, ...holders.slice(0, count)].map((plugin) => held(project, false, plugin)),
  );
}

function retainedDependency(twin) {
  const dependents = twin ? holders : [{ ...holders[0], name: "top" }];
  return {
    ...catalog(
      [spare, tools(project), ...(twin ? [tools(user)] : [])],
      [{ ...app, dependencies: ["lib@tools"] }, lib, ...dependents],
      [
        held(project),
        held(project, false, dependents[0]),
        { ...held(project, false, lib), ...unasked },
      ],
    ),
    sharedCatalog: twin ? "tools" : undefined,
  };
}

const firstQuestion = "X Right Right Down Enter End Enter";
const retrySwitch = "X Right Right Ctrl+A Down Enter Down ";
const applyWarning = "D-PBT-11. Only Pi checks the declarations before submitting the install.";
const twoResults = catalog(
  [
    { name: "extras", scope: user },
    { ...tools(project), layers: twoLayers },
  ],
  [app, fmt],
  [{ ...held(project), layers: twoLayers }, held(user, false, fmt)],
);

const lastLib = { ...fmt, name: "lib" };
const kitOfExtras = { ...fmt, name: "kit" };
/** The descriptions of the list `Selected plugins`: one short, one too long, and none. */
const selectedOffers = [
  { ...app, description: "Runs before lint." },
  {
    ...kit,
    description:
      "Checks each file of a repository against the rules of its team, names the first line " +
      "that breaks a rule, and writes one report for the whole run. The report groups what it " +
      "found by rule and by folder, and it keeps the reports of earlier runs, so that a team " +
      "can see whether its code gets better.",
  },
  lintOffer,
];
const review = catalog([tools(user)], [app, kit, lintOffer]);
const twoOfUser = catalog(
  [{ name: "extras", scope: user }],
  [fmt, lastLib],
  [held(user, false, fmt), held(user, false, lastLib)],
);
const twoHeld = catalog(
  [tools(project)],
  [app, lib],
  [app, lib].map((plugin) => held(project, false, plugin)),
);
const threeHeld = catalog(
  [tools(project)],
  [app, lib, lintOffer],
  [app, lib, lintOffer].map((plugin) => held(project, false, plugin)),
);

const twoOutdated = catalog([tools(project)], [app, lib], [app, lib].map(outdated));

/** Each plugin has an update. That of `lib` loses a hook, and `off` is disabled. */
const off = { ...app, name: "off" };
const bulk = catalog(
  [tools(project), more],
  [app, lib, off, tool],
  [
    outdated(app),
    { ...held(project, false, lib), ...newerInPart },
    { ...outdated(off), enabled: false },
    { ...held(user, false, tool), ...newer },
  ],
);
/** The results of a bulk update and of a prune need more than two rows at 60 columns. */
const longParts = ["dependency-visualizer-2", "incident-responder", "telemetry-dashboard"];
const longDependencies = ["release-notes-writer", "schema-migration-helper", "translation-checker"];
const longPlugins = ["accessibility-linter", "changelog-composer", ...longParts];
const longNames = {
  ...catalog(
    [tools(user)],
    [
      ...[...longPlugins, ...longDependencies].map((name) => ({ ...app, name })),
      { ...app, name: "gone", dependencies: longDependencies.map((name) => name + "@tools") },
    ],
    [
      ...longPlugins.map((name) => ({
        ...held(user, false, { ...app, name }),
        ...(longParts.includes(name) ? newerInPart : newer),
      })),
      ...longDependencies.map((name) => ({
        ...held(user, false, { ...app, name }),
        ...newer,
        ...unasked,
      })),
    ],
  ),
  uninstalled: ["gone@tools"],
};
/** Updates over both scopes, of which four lose a hook. */
const extras = { ...tools(user), name: "extras" };
const overScopes = (() => {
  const own = (name, market) => ({ ...app, name, market });
  const plugins = [
    own("fmt", "extras"),
    own("lint", "more"),
    own("web", "more"),
    ...["app", "kit", "lib"].map((name) => own(name, "tools")),
  ];
  return catalog(
    [extras, more, tools(project)],
    plugins,
    plugins.map((plugin) => ({
      ...held(plugin.market === "tools" ? project : user, false, plugin),
      ...(["fmt", "lib"].includes(plugin.name) ? newer : newerInPart),
    })),
  );
})();
/** Removals left dependencies behind, which no plugin of these scopes needs any more. */
const unused = {
  ...catalog(
    [tools(user), { ...more, scope: project }],
    [
      app,
      { ...app, name: "gone", dependencies: ["lib@tools", "old@tools"] },
      lib,
      old,
      { ...tool, name: "kit", dependencies: ["mid@more"] },
      { ...tool, name: "mid" },
      tool,
    ],
    [
      held(user),
      { ...held(user, false, lib), ...unasked },
      { ...held(user, false, old), ...unasked },
      { ...held(project, false, { ...tool, name: "mid" }), ...unasked },
      held(project, false, tool),
    ],
  ),
  uninstalled: ["gone@tools", "kit@more"],
};
/** The same for one dependency of User scope. */
const oneUnused = {
  ...catalog(
    [tools(user)],
    [app, { ...app, name: "gone", dependencies: ["lib@tools"] }, lib],
    [held(user), { ...held(user, false, lib), ...unasked }],
  ),
  uninstalled: ["gone@tools"],
};
const fresh = { ...app, name: "fresh" };
const savedData =
  "D-PBT-09. Pi denies the cleanup, checks the files and names the affected plugin in Messages.";
const option = { ...app, name: "opt" };
const required = { required: true };
const mode = { ...app, userConfig: { mode: required } };
const optionalToken = { sensitive: true };
const disabledMode = (plugin) =>
  catalog(
    [tools(project)],
    [plugin],
    [{ ...held(project, false, plugin, false), prompt: !!plugin.userConfig.mode.required }],
  );
const configure =
  "D-PBT-16 to D-PBT-18. Only Pi can open Configure options and read or write the selected installation's settings.";

/** Pi leaves out these hooks. */
const withoutHooks = (events, description) => ({
  ...app,
  partial: true,
  components: [
    { kind: "Skills", state: "supported" },
    ...events.map((event) => ({ kind: "Hook: " + event, state: "unsupported" })),
  ],
  reasons: ["unsupported hooks"],
  ...(description && { description }),
});
/** Pi leaves out a hook and a server of this one. */
const appInPart = {
  ...app,
  partial: true,
  components: [
    { kind: "Skills", state: "supported" },
    { kind: "Hook: ConfigChange", state: "unsupported" },
    { kind: "MCP server: live", state: "unsupported", reason: "ws" },
  ],
  reasons: ["unsupported mcp", "unsupported hooks"],
};

const sixEvents = [
  "ConfigChange",
  "PermissionRequest",
  "TeammateIdle",
  "TaskCompleted",
  "WorktreeCreate",
  "WorktreeRemove",
];

const half = catalog(offers.markets, offers.plugins, [held(user)]);
const siblings = catalog([tools(user)], [app, { ...app, name: "lib" }]);
const siblingsOfProject = catalog([tools(project)], [app, lib]);
const official = "claude-plugins-official";
const officialBesideTools = { ...catalog([tools(project)]), isOfficialPublished: true };

const keys = {
  B: { name: "Bare", open: "/claude:plugin" },
  X: { name: "Browse", open: browse },
  I: installed,
  Back: back,
  Exit: exit,
  ...Object.fromEntries(Object.entries(pickerKeys).map(([name, text]) => [name, { name, text }])),
  Interrupt: { name: "Interrupt", text: "\x03", exit: true },
  Release: { name: "Release Enter", text: "\x1b[13;1:3u", unchanged: true },
  Secondary: { name: "Secondary button", text: "\x1b[<2;4;8M", unchanged: true },
  Ignore: { name: "Ignore Enter", text: "\r", unchanged: true },
  IgnoreSpace: { name: "Ignore Space", text: pickerKeys.Space, unchanged: true },
  IgnoreDown: { name: "Ignore Down", text: pickerKeys.Down, unchanged: true },
  Inspect: { name: "Inspect missing source", text: "\r" },
};

function keyEvents(sequence) {
  return sequence.split(" ").map((key) => {
    if (!Object.hasOwn(keys, key)) {
      throw new Error("Unknown input: " + key);
    }

    return keys[key];
  });
}

// A route is one key sequence, or a list of key sequences and typed texts.
function route(id, fixture, parts, productionOnly) {
  const events = [parts]
    .flat()
    .flatMap((part) => (typeof part === "string" ? keyEvents(part) : [part]));
  return { id, fixture, events, productionOnly };
}

function typed(text) {
  return { name: "Type " + text, text };
}

function pasted(text) {
  return { name: "Paste " + JSON.stringify(text), text: pickerPaste(text) };
}

function ignoredPaste(text) {
  return { ...pasted(text), unchanged: true };
}

function ignored(key) {
  return { ...keys[key], name: "Ignore " + key, unchanged: true };
}

const slash = typed("/");
const checked = ["X Space Down Space Down Space", slash, typed("i"), "Down i"];

// A pointer event names its target. Each program draws its own frame, so the
// comparison looks the target up in the last frame of the side that gets the report.
function pointer(type, target, unchanged = false) {
  const name = "Pointer " + type + (target ? " on " + JSON.stringify(target) : "");
  return { name, pointer: type, target, ...(unchanged && { unchanged }) };
}

// The operation that this key starts fails on both sides.
const failing = (name) => ({ ...keys[name], name: name + ", which fails", fails: true });
const fails = failing("Enter");
/** The failure of an operation while another process holds the lock of its scope. */
const lockHeld = (operation, lock) => ({
  operation,
  reason: "lock held",
  causes: [
    `Another pi-claude-marketplace operation is in progress for ${lock} scope (.state-lock). Retry after it completes.`,
    "Lock file is already being held",
  ],
  lock,
});

// The press of a click draws nothing.
const click = (target) => [pointer("press", target, true), pointer("release", target)];
const bar = (part) => ({ bar: part });
// The neighbor in the full tab strip, or the arrow to it in the compact one.
const tabTo = (tab, arrow) => ({ tab, arrow });
const arrowCell = (part) => [pointer("press", bar(part)), pointer("release", bar(part), true)];
const drag = (part) => [
  pointer("press", bar("thumb"), true),
  pointer("drag", bar(part)),
  pointer("release", bar(part), true),
];

const form = "X Enter Enter";
const cancel = "Back Back Exit";
const inspectProse = form + " Back End Enter " + cancel;
const quoted = "Pi receives the raw marker and must keep it outside trusted rows.";
const privateSource = "Only Pi reads the stored URL and checks the raw output for credentials.";

function cancelRemoval(id, choices, fixture = twins, sequence = removal + "End Enter") {
  const question = route(
    id,
    fixture,
    sequence,
    "Compare both scopes' declarations and staged files and the saved Project notes.txt after exit",
  );
  question.events.push(...choices, keys.Enter, back, back, exit);
  return question;
}

const inspectBoth = "X I Enter Back Down Enter Back";
const chooseLocal = "Home Right End ";
const result = "Enter Back I Exit";
const wide = "東京 e\u0301 👩‍💻";
const clipped = ["a", "b"].map((end) => ({
  ...app,
  name: "formatter-with-an-identical-prefix-and-final-" + end,
  description: wide,
}));

function targets(scope) {
  const fixture = catalog([tools(scope)]);
  return ["base", "local"].flatMap((layer) => {
    const local = layer === "local";
    const choose = scope === user ? "Home Down Right End " : chooseLocal;
    const select = local ? choose : "";
    const secondLocal = scope === user ? local : !local;
    const key = scope + "-" + layer;
    return [
      route("I2-" + key, fixture, form + " " + select + result),
      route(
        "I7-" + key,
        catalog(both, [app], [held(scope, local)]),
        "X I Enter End Up Enter " + (secondLocal ? chooseLocal : "") + "Enter Back Exit",
      ),
      route(
        "I8-" + key,
        { ...fixture, pending: [{ scope, local, plugins: { app: false, later: undefined } }] },
        "B Enter Enter" + (local ? "" : " " + choose.trimEnd()),
        applyWarning + " Confirm with Right Enter and check the original " + key + " bytes.",
      ),
      route(
        "I9-" + key,
        fixture,
        form + " Back Enter " + cancel,
        "Malformed " + key + " file and repair before reopening the form",
      ),
    ];
  });
}

function small(columns, rows, close) {
  const name = columns + "x" + rows;
  const id = "K4-" + name + (close ? "-" + close : "");
  const scenario = route(id, repository, form);
  const recovery = [
    keys.Ignore,
    { ...keys.Right, unchanged: true },
    { name: "Recover form", columns: 60, rows: 20, restore: 2 },
    back,
    back,
    exit,
  ];
  scenario.events.push({ name, columns, rows }, ...(close ? [keys[close]] : recovery));
  return scenario;
}

// Each edit supplies the same declaration to Pi's files and to the pin's model.
function pendingFixture(scopes, pending, offers = pair, installed = [app]) {
  return {
    ...catalog(
      scopes.map((scope) => tools(scope)),
      offers,
      scopes.flatMap((scope) => installed.map((offer) => held(scope, false, offer))),
    ),
    sharedCatalog: "tools",
    pending,
    edits: pending.map(({ scope, local, plugins }) => ({
      scope,
      layer: local ? "local" : "base",
      plugins: Object.entries(plugins).map(([plugin, enabled]) => ({
        marketplace: "tools",
        plugin,
        enabled: String(enabled),
      })),
    })),
  };
}

const pendingDisables = (projectEnabled) =>
  pendingFixture(
    [project, user],
    [
      { scope: project, local: true, plugins: { app: projectEnabled } },
      { scope: user, local: false, plugins: { app: false } },
    ],
  );

const projectDisable = { scope: project, local: false, plugins: { app: false } };
const userDisable = { scope: user, local: false, plugins: { app: false } };
const bothDisables = pendingFixture([project, user], [projectDisable, userDisable]);
const oneDisable = pendingFixture([project], [projectDisable]);
const changedPlan = pendingFixture(
  [project],
  [{ ...projectDisable, plugins: { app: false, lint: true } }],
  pair,
  pair,
);

const scrollCatalog = [
  pointer("wheel up", undefined, true),
  ...arrowCell("↓"),
  pointer("wheel down"),
  pointer("wheel up"),
  ...arrowCell("↑"),
  ...drag("end"),
  pointer("wheel down", undefined, true),
  ...drag("start"),
  pointer("press", bar("end")),
  pointer("release", bar("end"), true),
];

// Each production-only note identifies the part that needs the matching
// public scenario. The shared prefix is still subject to full cell equality.
cases.push(
  route(
    "MJ1",
    { ...toolsBeside(), isOfficialPublished: true, failure: { ...mistyped, afterBootstrap: true } },
    [
      "X Enter Enter Right Right Ctrl+N",
      typed("../home/marketplaces/tols"),
      fails,
      "Alt+Backspace",
      typed("tools"),
      "Enter Left Left Enter Enter Enter Back Exit",
    ],
    "Only Pi can update the plugin, reload, call its MCP server and remove it.",
  ),
  route("MV4-hidden", catalog([{ ...storedTools, layers: twoLayers, autoLayers: {} }], [app]), [
    "X Right Right Enter",
    { name: "Compact page", columns: 60, rows: 20 },
    "End Up Enter",
    { name: "Widen behind form", columns: 100, rows: 20 },
    "Back Enter",
    { name: "Narrow behind form", columns: 60, rows: 20 },
    "Back Back Exit",
  ]),
  route("MV4", catalog([storedTools], [app, zed], installedApp), [
    "X Right Right Enter End Up",
    { name: "Compact page", columns: 60, rows: 20 },
    { name: "Wide page", columns: 100, rows: 32 },
    { name: "Below minimum width", columns: 59, rows: 20 },
    { name: "Recover page", columns: 60, rows: 20 },
    "Enter Back Exit",
  ]),
  route("BS1", empty, "X IgnoreDown Right Right Ctrl+B Back Exit"),
  route(
    "BS2-browse",
    { ...empty, isOfficialPublished: true },
    "X Enter Enter Left Left Enter Back Exit",
  ),
  route(
    "BS2-failed",
    { ...empty, isOfficialPublished: true, failure: lockHeld("Bootstrap", user) },
    ["X Enter", fails, "Back Left Left Enter Enter Down Enter Back Exit"],
  ),
  route("BS2-markets", officialBesideTools, [
    "X Right Right",
    typed("to"),
    "Enter Ctrl+S Ctrl+B Enter Exit",
  ]),
  // The pin adds the marketplace at once. The scenarios check what Pi shows until then.
  route("BS2-left", officialBesideTools, [
    "X Right Right Ctrl+B Enter",
    typed("to"),
    "Left Back Back Exit",
  ]),
  route("BS2-closed", { ...empty, isOfficialPublished: true }, "X Enter Enter Exit"),
  route(
    "MU1",
    catalog(
      [{ ...tools(user), next: [app, { ...app, name: "new" }] }],
      [app, { ...app, name: "old" }],
    ),
    [
      "X Right Right Enter",
      ...click("Update marketplace").map((step) => ({
        ...step,
        publish: step.pointer === "press",
      })),
      "Enter Enter Back Left Left Left Left Enter Back Exit",
    ],
  ),
  route(
    "MU2",
    catalog(
      [{ ...tools(user), next: [app, { ...app, name: "new" }, { ...app, name: "more" }] }],
      [app, { ...app, name: "old" }],
    ),
    [
      "X Space Down Space Right Right Enter",
      ...click("Update marketplace").map((step) => ({
        ...step,
        publish: step.pointer === "press",
      })),
      "Enter Back Left Left Exit",
    ],
  ),
  route(
    "MU5-moved",
    catalog([tools(user)]),
    ["X Right Right Enter", ...click("Update marketplace"), "Back Exit"],
    "Plugin moves, omissions and an installed dependency",
  ),
  route(
    "MU5-notices",
    catalog([tools(project)]),
    ["X Right Right Enter", ...click("Update marketplace"), "Back Exit"],
    "An updated plugin reports staging and MCP configuration warnings in Pi.",
  ),
  route(
    "MU5-closed",
    catalog([tools(user)]),
    ["X Right Right Enter", ...click("Update marketplace"), "Back Exit"],
    "An update that outlives the browser",
  ),
  route(
    "MU5-held",
    catalog([tools(user)]),
    ["X Right Right Enter", ...click("Update marketplace"), "Back Exit"],
    "A held version and a repository that is gone",
  ),
  route(
    "MU6",
    catalog([tools(user)]),
    ["X Right Right Enter", ...click("Update marketplace"), "Back Exit"],
    "A no-op with autoupdate on and an installed plugin",
  ),
  route("MU3-all", laterCatalog, [
    "X Right Right Ctrl+A Enter",
    { ...keys.Enter, publish: true },
    "Back Exit",
  ]),
  route("MU3-user", laterCatalog, [
    "X Right Right Ctrl+A Enter Down Down",
    { ...keys.Enter, publish: true },
    "Back Exit",
  ]),
  route(
    "MU4",
    catalog([tools(user)]),
    "X Right Right Ctrl+A Enter Back Back Exit",
    "An unavailable git host",
  ),
  route(
    "MU4-kept",
    catalog([tools(user)]),
    ["X Right Right Enter", ...click("Update marketplace"), "Back Exit"],
    "Keeping the checkout after a lost connection",
  ),
  route(
    "MU4-closed",
    catalog([tools(user)]),
    "X Right Right Ctrl+A Enter Back Back Exit",
    "A retry after closing the browser",
  ),
  route(
    "MU7",
    catalog([tools(user)]),
    "X Right Right Ctrl+A Enter Back Back Exit",
    "Removal by another Pi session",
  ),
  route("BS3", catalog([tools(user)]), [
    "X Right Right Left Left Left Left Right Right",
    typed("app"),
    "Ctrl+B Back Back Exit",
  ]),
  route(
    "BS3-project",
    {
      ...catalog(
        [{ ...tools(project), name: official }],
        [
          {
            ...app,
            name: "frontend-design",
            market: official,
            description: "Design and implement interfaces.",
          },
        ],
      ),
      isOfficialPublished: true,
    },
    ["X", ignored("Ctrl+B"), "Right Right", ignored("Ctrl+B"), "Exit"],
  ),
  route(
    "AU4-scope",
    catalog(
      [
        tools(project),
        { ...tools(user), autoLayers: { base: true } },
        { name: "beta", scope: user },
        { name: "spare", scope: user },
      ],
      scopedApps,
    ),
    "X Right Right Ctrl+A Down Enter Enter Enter Down Down Enter Back Exit",
  ),
  route(
    "AU4-local",
    catalog([tools(project), { ...tools(user), layers: twoLayers, autoLayers: {} }], scopedApps),
    "X Right Right Ctrl+A Down Enter Enter Down Enter Up Enter Enter Down Down Enter Back Left Left Left Left Enter Back Exit",
  ),
  route(
    "AU5",
    catalog(both, scopedApps),
    "X Right Right Ctrl+A Down Enter Down Down Enter Back Exit",
    "The bytes of four configuration files after a bulk switch",
  ),
  route(
    "AU6",
    catalog(both, scopedApps),
    retrySwitch + "Down",
    "D-PBT-12. Only Pi locks User after Project succeeds and retries User alone.",
  ),
  ...["enable", "disable"].flatMap((action) =>
    ["base", "local"].map((layer) => {
      const auto = action === "disable";
      const markets = both.map((market) => ({
        ...market,
        layers: twoLayers,
        autoLayers: { base: auto, local: auto },
      }));
      return route(
        "AU7-" + action + "-" + layer,
        catalog(markets, scopedApps),
        retrySwitch + (layer === "local" ? "Enter Down" : "Down"),
        "D-PBT-12. Only Pi locks User and changes Project between attempts.",
      );
    }),
  ),
  route(
    "AU8",
    catalog(both, scopedApps),
    retrySwitch + "Down",
    "D-PBT-12. Only Pi can hold the Project lock and leave User unstarted.",
  ),
  route(
    "W5-closed",
    repository,
    "X Right Right Enter End Up",
    "D-PBT-12. Only Pi can hold the write until the browser closes and inspect Messages later.",
  ),
  route(
    "AU1-left",
    catalog([tools(project), { name: "extras", scope: project }]),
    ["X Right Right Down Enter", ...click("Enable autoupdate"), "Enter Back Up Enter Back Exit"],
    "A switch that waits under the lock while another page opens",
  ),
  route("AU2", catalog([{ ...tools(user), layers: twoLayers, autoLayers: {} }]), [
    "X Right Right Enter",
    ...click("Enable autoupdate"),
    "Enter Enter Down Enter Enter Back Back Exit",
  ]),
  ...[
    ["AU3-now", { local: false }],
    ["AU3-already", { base: true, local: false }],
  ].map(([id, autoLayers]) =>
    route(id, catalog([{ ...tools(user), layers: twoLayers, autoLayers }]), [
      "X Right Right Enter",
      ...click("Enable autoupdate"),
      "Enter Enter Down Enter Back Exit",
    ]),
  ),
  route(
    "MV3",
    catalog([tools(user)], [app], [held(user)]),
    "X Right Right Enter Back Exit",
    "A manifest broken after installation and repaired while the page stays open",
  ),
  route(
    "MV1-none",
    catalog([tools(project)]),
    "X Right Right Enter Back Exit",
    "A configuration emptied by hand after adding a marketplace",
  ),
  route(
    "RM1-data",
    catalog([tools(project)], [app]),
    "X Right Right Enter End Enter Enter Enter Right Enter Exit",
    "Only Pi keeps files from an earlier uninstall.",
  ),
  route(
    "RM6-config",
    catalog([tools(project)], [app]),
    "X Right Right Enter End Enter Back Back Exit",
    "Another terminal declares the marketplace and then adds an unapplied Local plugin key while the question is open.",
  ),
  route(
    "MU5-replaced",
    catalog([{ ...tools(user), next: [app, { ...app, name: "new" }] }], [app]),
    [
      "X Right Right Enter",
      ...click("Update marketplace").map((step) => ({
        ...step,
        publish: step.pointer === "press",
      })),
      "Up Back Exit",
    ],
    "Only Pi can replace a failed target in another terminal before Retry reads its source again.",
  ),
  route(
    "MU5-refused",
    catalog([tools(project)], [app]),
    "X Right Right Ctrl+A Enter Back Back Exit",
    "Only Pi checks the state generation again when the user submits a bulk update.",
  ),
  route(
    "AU1-quoted",
    personal,
    "X Right Right Enter End Up Back Exit",
    "Only Pi sends a quoted marketplace name to the typed command handler.",
  ),
  route(
    "AU6-declaration",
    personal,
    "X Right Right Enter End Up Back Exit",
    "Only Pi can edit a declaration without changing the record before Retry.",
  ),
  route(
    "AU6-replaced",
    personal,
    "X Right Right Enter End Up Back Exit",
    "Only Pi can replace a marketplace in another terminal before Retry checks the selected source.",
  ),
  route(
    "AU5-empty",
    catalog([{ ...tools(user), layers: twoLayers, autoLayers: {} }], [app]),
    "X Right Right Ctrl+A Down Enter Down Enter Back Back Exit",
    "Only Pi can lose the last Local declaration while the bulk autoupdate form is open.",
  ),
  route(
    "AU6-partial",
    catalog(
      [
        tools(project),
        {
          name: "beta",
          scope: project,
          layers: twoLayers,
          autoLayers: { base: false, local: false },
        },
      ],
      [app],
    ),
    "X Right Right Ctrl+A Down Enter Down Down Enter Back Exit",
    "Only Pi can refuse to replace a linked Local file after writing the Base configuration.",
  ),
  route(
    "AU4-base",
    catalog(
      [
        tools(project),
        { name: "beta", scope: project, layers: twoLayers, autoLayers: { local: true } },
      ],
      [app],
    ),
    "X Right Right Ctrl+A Down Enter Down Enter Enter Down Enter Back Exit",
    "Only Pi writes Base for another marketplace while its Local value stays on.",
  ),
  route(
    "AU3-refresh",
    catalog([{ ...tools(project), layers: twoLayers, autoLayers: {} }], [app]),
    "X Right Right Enter End Up Enter Down Enter Back Exit",
    "Only Pi can lose the User configuration while applying a Project setting.",
  ),
  route(
    "RM4-neither",
    catalog(
      [{ ...tools(project), layers: twoLayers, autoLayers: {} }],
      [app],
      [held(project, false)],
    ),
    "X Right Right Enter End Enter Down Enter Back Back Back Exit",
    "Only Pi can retain an installed plugin after both declaration files stop naming it.",
  ),
  route(
    "AD8-alias",
    empty,
    ["X Right Right Enter", pasted("git@github.com:acme/tools.git"), "Back Exit"],
    "Only Pi can add a second spelling of the repository in another terminal.",
  ),
  route(
    "AD8-folder",
    besideBeta,
    "X Right Right Ctrl+N Back Exit",
    "Only Pi can retry a User Add from another directory after a lock failure.",
  ),
  route(
    "AD8-repair",
    catalog([tools(user)], [app]),
    "X Right Right Ctrl+N Back Exit",
    "Only Pi can lose a registered download and retry its repair after a temporary host failure.",
  ),
  route(
    "RM3",
    needed([
      ["app", ["lib"]],
      ["lib", [], unasked],
    ]),
    "X Right Right Enter End Enter Right Enter Exit",
    "Only Pi knows that a dependency is unused and removes its saved data.",
  ),
  route(
    "RM4",
    retainedDependency(false),
    firstQuestion + " Back Back Exit",
    "Pi confirms instead of cancelling and verifies the retained dependency and its record.",
  ),
  route(
    "RT1",
    retainedDependency(false),
    firstQuestion,
    "D-PBT-14. Only Pi removes the last declaration and preserves the reason after clearing Messages and reopening.",
  ),
  route(
    "RT2",
    retainedDependency(true),
    firstQuestion,
    "D-PBT-14. Only Pi refreshes the undeclared Project record after another terminal changes the dependents.",
  ),
  route(
    "RM7-refused",
    needed([
      ["app", ["lib"]],
      ["lib", [], unasked],
    ]),
    "X Right Right Enter End Enter Back Back Exit",
    "Pi has to read the catalog to decide whether a dependency goes.",
  ),
  route(
    "RM7-goes",
    catalog(
      [{ ...tools(project), name: "spare" }, tools(project)],
      [app, { ...app, name: "one", market: "spare" }],
      [held(project), held(project, false, { name: "one", market: "spare" })],
    ),
    firstQuestion,
    "D-PBT-13. Only Pi can break both manifests, refuse removal and retry after repair.",
  ),
  route(
    "RM8-left",
    catalog([{ name: "spare", scope: project }, tools(project)], [app], [held(project)]),
    "X Right Right Down Enter End Enter Right Enter Left Right Exit",
    "The removal in Pi finishes on the page of the plugin it uninstalled.",
  ),
  route(
    "RM10",
    {
      ...catalog([tools(project)], [app], [held(project)]),
      failure: lockHeld("Remove marketplace", project),
    },
    [
      "X Right Right Enter End Enter Right",
      fails,
      "Back Left Left Left Left Enter Down Enter Back Enter Down Enter Right Enter Down Enter Back Exit",
    ],
  ),
  route(
    "RM10-closed",
    catalog([{ name: "spare", scope: project }, tools(project)], [app], [held(project)]),
    "X Right Right Down Enter End Enter Right Enter Exit",
    "The command in Pi can finish after the user closes the terminal browser.",
  ),
  route(
    "RM10-part",
    catalog([tools(project)], [app, lib], [held(project), held(project, false, lib)]),
    "X Right Right Enter End Enter Back Back Exit",
    "Only Pi can uninstall one plugin before another fails.",
  ),
  route(
    "RM8",
    {
      ...catalog(
        [{ name: "spare", scope: user }, tools(user)],
        [app, { ...app, name: "bar", market: "spare" }],
      ),
      readded: "tools",
    },
    [
      "X Space Down Space Ctrl+F End Space Back Right Right End Enter End Enter Right Enter Ctrl+N",
      typed(toolsFolder),
      "Enter Left Left Exit",
    ],
  ),
  route(
    "RM8-twin",
    {
      ...catalog(
        [{ name: "spare", scope: user }, ...both],
        [app, { ...app, name: "bar", market: "spare" }],
      ),
      sharedCatalog: "tools",
    },
    "X Down Space Down Space Ctrl+F End Space Back Right Right End Enter End Enter Right Enter Left Left Ctrl+F End Space Back Right Left Exit",
  ),
  route(
    "RM5-warns",
    withHolders(1),
    firstQuestion,
    "D-PBT-13. A second Pi installs two@spare. Confirm twice, reload and verify Apply in Pi.",
  ),
  route(
    "DC3",
    withHolders(2),
    firstQuestion,
    "D-PBT-13. Only Pi reorders and shrinks the dependents before confirmation.",
  ),
  route(
    "DC1",
    withHolders(1),
    removeFirst.trimEnd(),
    "D-PBT-13. Only Pi adds two@spare after the first uninstall question.",
  ),
  route(
    "RM5-refused",
    catalog(
      [
        { name: "spare", scope: project },
        { ...tools(project), layers: twoLayers },
      ],
      [lib],
      [held(project, true, lib)],
    ),
    "X Right Right Down Enter End Enter Right Down Enter Back Back Back Exit",
    "A plugin in another marketplace blocks the removal.",
  ),
  route(
    "RM6",
    catalog([tools(project)], [app, { ...app, name: "extra" }], [held(project)]),
    "X Right Right Enter End Enter Back Back Exit",
    "Another terminal installs a plugin after the question opens.",
  ),
  route(
    "RM2",
    catalog(
      [{ ...tools(user), layers: twoLayers, autoLayers: {} }],
      [app, lib],
      [held(user, true), { ...held(user, false, lib), layers: twoLayers }],
    ),
    "X Right Right Enter End Enter Right Down Enter Right Enter Enter Back Back Exit",
  ),
  route(
    "RM9",
    catalog(
      [storedTools],
      [...numberedLibraries(12), zed],
      numberedLibraries(12).map((p) => held(project, false, p)),
    ),
    "X Right Right Enter End Enter PgDn End Enter Back Exit",
  ),
  route(
    "RM1",
    catalog(
      [{ name: "spare", scope: user }, tools(user), { name: "zeta", scope: user }],
      [app, lib],
      [held(user), held(user, false, lib)],
    ),
    "X Right Right Down Enter End Enter Enter Enter Right Enter Left Left Left Left Enter Back Exit",
  ),
  route("AU1", catalog([tools(user)]), [
    "X Right Right Enter",
    ...click("Enable autoupdate"),
    "Enter Enter Back Left Left Left Left Enter Back Exit",
  ]),
  route(
    "MV1",
    catalog([{ ...tools(project), autoLayers: { base: true } }, tools(user)], [app], [held(user)]),
    "X Right Right Enter Back Down Enter Back Exit",
  ),
  route(
    "MV1-value",
    catalog([{ ...tools(user), layers: twoLayers, autoLayers: { base: true } }]),
    "X Right Right Enter Back Exit",
  ),
  route("AD1", toolsBeside(), [
    "X Right Right Enter",
    typed(toolsFolder),
    "Down Down Down Enter Left Left Left Left Enter Back Exit",
  ]),
  route("AD2-cut", catalog([{ name: "beta", scope: user }], []), [
    "X Right Right",
    typed("/beta"),
    "Ctrl+W Ctrl+N Ctrl+Y Ctrl+U",
    typed(toolsFolder),
    "Alt+B Ctrl+W Ctrl+Y Alt+Y Back Exit",
  ]),
  route("AD2-long", empty, [
    "X Right Right Enter",
    typed(longSource),
    "Home Ctrl+Right Ctrl+Right Ctrl+Right Ctrl+K Ctrl+Y Down Back Exit",
  ]),
  route("AD3", empty, [
    "X Right Right Enter",
    typed(toolsFolder),
    "Home Alt+Delete Ctrl+Y",
    ignored("Ctrl+Shift+Home"),
    "Alt+Home Ctrl+Delete End Back Exit",
  ]),
  route("AD4-paste", toolsBeside(), [
    "X Right Right Enter",
    pasted(toolsFolder + "\r\n"),
    ignoredPaste("a\nb"),
    "Enter Exit",
  ]),
  route("AD4-text", empty, [
    "X Right Right Enter",
    ...[..."/?i m"].map(typed),
    "Down Left Home Back Ctrl+N Back Exit",
  ]),
  route("AD5", empty, [
    "X Right Right Enter Enter Space Space Down Down Down Enter Space",
    typed("a"),
    "Back Left Left Left Left Exit",
  ]),
  route("AD6", { ...toolsBeside(), failure: mistyped }, [
    "X Right Right Enter",
    typed("../home/marketplaces/tols"),
    fails,
    "Alt+Backspace",
    typed("tools"),
    "Enter Exit",
  ]),
  route("AD6-retry", { ...toolsBeside(), failure: lockHeld("Add marketplace", project) }, [
    "X Right Right Enter",
    typed(toolsFolder),
    "Down Left Down Right Down",
    fails,
    "Back Left Left Left Left Enter Enter Down Enter Back Exit",
  ]),
  route(
    "AD7-scope",
    toolsBeside([
      { name: "beta", scope: project },
      { name: "gamma", scope: user },
    ]),
    ["X Right Right Ctrl+S Ctrl+N", typed(toolsFolder), "Enter Exit"],
  ),
  route("AD7-search", toolingBeside, [
    "X Right Right",
    typed("beta"),
    "Ctrl+N",
    typed(toolsFolder),
    "Enter",
    typed("too"),
    "Ctrl+N",
    typed("../home/marketplaces/tooling"),
    "Enter Back Exit",
  ]),
  route("AD8-same", toolsBeside(), [
    "X Right Right Enter",
    typed(toolsFolder),
    "Enter Ctrl+N",
    typed(toolsFolder),
    "Enter Exit",
  ]),
  route("AD8-local", toolsBeside(), [
    "X Right Right Enter",
    typed(toolsFolder),
    "Enter Ctrl+N",
    typed(toolsFolder),
    "Down Down Right Down Enter Enter Back Exit",
  ]),
  route("AD9", { ...toolsBeside(), duplicate: true }, [
    "X Right Right Enter",
    typed(toolsFolder),
    "Enter Ctrl+N",
    typed("../home/marketplaces/other/tools"),
    "Enter",
    typed("x"),
    "Back Left Left Left Left Enter Back Exit",
  ]),
  route("AD10", repository, [
    "X Ctrl+F End Up Enter Back Right Right Ctrl+N",
    typed(toolsFolder),
    "Enter Left Left Exit",
  ]),
  route(
    "AD11",
    {
      ...empty,
      isOfficialPublished: true,
      alias: addressWithPassword,
      failure: {
        operation: "Add marketplace",
        reason: "source missing",
        repositories: ["anthropics/claude-plugins-official"],
        causes: [],
      },
    },
    ["X Right Right Enter", pasted(addressWithPassword), fails, "Back Exit"],
    "Retry against a git host and whole-session credential checks",
  ),
  route(
    "AD11-slash",
    empty,
    ["X Right Right Enter", pasted("https:///alice:demo@example.test/catalog.json"), "Back Exit"],
    "Pi rejects a malformed address and masks the command",
  ),
  route(
    "AD12-blank",
    empty,
    ["X Right Right Enter", typed("  ../home/marketplaces/my tools "), "Back Exit"],
    "A folder with a blank and the copied command",
  ),
  route(
    "AD12-quote",
    empty,
    ["X Right Right Enter", typed(`../home/marketplaces/it's "tools"`), "Back Exit"],
    "A folder with quotes and the copied command",
  ),
  route(
    "AD12-home",
    toolsBeside(),
    ["X Right Right Enter", typed("~/marketplaces/tools"), "Enter Exit"],
    "The copied command with a home folder",
  ),
  route(
    "AD12-dash",
    empty,
    ["X Right Right Enter", typed("--local"), "Back Exit"],
    "A leading dash at the typed command boundary",
  ),
  route(
    "AD12-message",
    empty,
    ["X Right Right Enter", typed("--local"), "Back Exit"],
    "Only Pi parses the typed Add command after the form refuses the source",
  ),
  route(
    "AD12-needed",
    toolsBeside(),
    ["X Right Right Enter", typed(toolsFolder), "Enter Exit"],
    "Installation of a waiting dependency and the reload notice",
  ),
  route(
    "AD12-closed",
    toolsBeside(),
    ["X Right Right Enter", typed(toolsFolder), "Enter Exit"],
    "Closing Pi before the git host answers and reopening Messages",
  ),
  route(
    "AD12-left",
    toolsBeside([{ name: "spare", scope: project }]),
    [
      "X Right Right Ctrl+N",
      typed(toolsFolder),
      "Enter Ctrl+N",
      typed("../home"),
      "Left Back Exit",
    ],
    "An answer after the user opened a new form",
  ),
  route(
    "BS4-action",
    { ...empty, isOfficialPublished: true },
    "X Enter Enter Exit",
    "Another terminal adds the official marketplace first",
  ),
  route(
    "BS4-project",
    { ...empty, isOfficialPublished: true },
    "X Enter Enter Left Left Enter Back Exit",
    "Another terminal adds the official marketplace in Project before confirmation",
  ),
  route(
    "BS4-local",
    { ...empty, isOfficialPublished: true },
    "X Enter Enter Left Left Enter Back Exit",
    "Another terminal adds the official marketplace in User Local before confirmation",
  ),
  route(
    "BS4-retry",
    { ...empty, isOfficialPublished: true, failure: lockHeld("Bootstrap", user) },
    ["X Enter", fails, "Back Left Left Enter Enter Exit"],
    "Another terminal adds the official marketplace before Retry",
  ),
  route(
    "BS4-retry-project",
    { ...empty, isOfficialPublished: true, failure: lockHeld("Bootstrap", user) },
    ["X Enter", fails, "Back Left Left Enter Enter Exit"],
    "Another terminal adds the official marketplace in Project before Retry",
  ),
  route("E3", catalog([tools(user)], []), "X Ignore I Exit"),
  route("E4", half, "B Enter Back I Exit", "Unreadable file and diagnostic"),
  route(
    "C1",
    catalog(offers.markets, offers.plugins, [held(project, false, offers.plugins[0])]),
    "B I Enter Back Right Enter Enter Back Back Exit",
    "Partial, remote, missing files and malformed catalog",
  ),
  route(
    "C2",
    catalog(
      [tools(project), { name: "extras", scope: project }],
      [{ ...app, market: "extras", version: "2.0.0" }, app],
      [held(project, false, { ...app, market: "extras" }), held(project)],
    ),
    inspectBoth + " Exit",
  ),
  route(
    "C3",
    catalog(
      both,
      [app, { ...app, name: "lint", version: "2.0.0" }],
      [held(user), held(project, false, { ...app, name: "lint" })],
    ),
    inspectBoth + " Right Enter Enter Back Back Down Enter Enter Back Back Exit",
  ),
  route(
    "C4",
    catalog([tools(user)], [app], [held(project), held(user, false, app, false)]),
    "X I Enter End Enter Ignore Back Back Down Enter End Enter Ignore Back Back Exit",
  ),
  route("C5", personal, form + " " + cancel, "Unsafe metadata and terminal escape rejection"),
  route("C6", catalog([tools(user)], clipped), "X Down Enter Enter Enter Back Exit"),
  route("C7-empty", personal, "B Enter Back Exit"),
  route("C7-controls", personal, "B Enter Back Exit", "Control-only description becomes empty"),
  route("C7-wide", catalog([tools(user)], [{ ...app, description: wide }]), "B Enter Back Exit"),
  route(
    "C8-short",
    catalog([{ ...tools(project), stored: catalogSource(false) }]),
    "X Right Right Enter Back Exit",
    privateSource,
  ),
  route(
    "C8-long",
    catalog([{ ...tools(project), stored: catalogSource(true) }]),
    "X Right Right Enter End Up Up Up Enter End Back Back Exit",
    privateSource,
  ),
  route("C9-start", described("❯ Install"), inspectProse, quoted),
  route("C9-wrap", described(wrapped), inspectProse, quoted),
  route("C9-feedback", described("✓ Installed"), inspectProse, quoted),
  // D-PL5-32: a hosted catalog cannot resolve the fixture's relative plugin path.
  route(
    "C8-apostrophe",
    catalog([{ ...tools(project), stored: apostrophe }], [{ ...app, blocked: true }]),
    "X Right Right Enter Back Exit",
    privateSource,
  ),
  route(
    "C8-question",
    sourceFixture(questionSource),
    "X Right Right Enter Back Exit",
    privateSource,
  ),
  route(
    "C8-apostrophe-info",
    wrappedSource("org's/catalog.json?token=demo", "org's/catalog.json?token=***"),
    "X Right Right Enter End Up Up Up Enter End Back Back Exit",
    privateSource,
  ),
  route(
    "C8-question-info",
    wrappedSource("m?token=demo?private", "m?token=***"),
    "X Right Right Enter End Up Up Up Enter End Back Back Exit",
    privateSource,
  ),
  route(
    "C8-stale",
    sourceFixture(questionSource),
    form,
    "Only Pi changes the private query and checks refusal.",
  ),
  route("C9-join-start", described("\u034f❯ Install"), inspectProse, quoted),
  route("C9-join-wrap", described(prefix + "\u034f❯ Install"), inspectProse, quoted),
  route("C9-join-ok", described("\u034f✓ Installed"), inspectProse, quoted),
  route("C9-join-stop", described("\u034f⊘ Install failed"), inspectProse, quoted),
  route("C10", described(notes), "X Enter End Enter Back Back Exit"),
  // The pin does not quote the crafted name of the scenario in the row below a result.
  route("C11-forged", { ...catalog([tools(project)]), failure: lockHeld("Install", project) }, [
    "X Enter Enter",
    fails,
    "Back Left Left Exit",
  ]),
  ...targets(user),
  ...targets(project),
  route("I3", personal, form + " Home Left End Enter Back Exit"),
  route(
    "I4",
    personal,
    "B Enter Enter Home Right Left Right End Enter Back Exit",
    "Offer replacement between conflicting sources",
  ),
  route(
    "I5",
    personal,
    form + " Back Down Enter " + cancel,
    "Missing Project offer blocks fallback",
  ),
  route(
    "I6",
    catalog(
      [tools(user), tools(project, true)],
      [
        { ...app, scope: project },
        { ...app, scope: user },
      ],
    ),
    form + " Home Down Right Left Up Right Left Right End Enter Back Exit",
  ),
  route("I6-local", catalog([tools(user, true)]), form + " Enter Back Exit"),
  route(
    "I10",
    catalog(
      [tools(user)],
      [
        {
          ...app,
          components: [
            { kind: "Skills", state: "supported" },
            { kind: "MCP servers", state: "supported" },
          ],
        },
      ],
    ),
    form + " Enter Back Exit",
    "Real MCP files, reload, server and skill",
  ),
  route(
    "R1",
    local,
    "X Down Up Down Enter Enter Enter Enter Back Back I Exit",
    "Burst during real write and single operation count",
  ),
  route("R2", personal, form + " Enter Back Exit", "Package warning beside success"),
  route("R3", repository, "B Enter Enter Enter Back Exit", "Skipped dependency and stable bytes"),
  route("R4", repository, form, "Concurrent installation and refusal"),
  route(
    "R5-local",
    repository,
    form + " Home Right End",
    "Competing Base writer and Local declaration",
  ),
  route("R5-base", repository, form, "Competing Local writer and Base declaration"),
  route("R6", siblings, form, "Write failure, rollback and second offer"),
  route("R7", repository, form, "Changed generation and refusal"),
  route("R8", repository, form, "Failed refresh after successful write"),
  route(
    "R9",
    {
      ...repository,
      missingSource: { blocked: true, components: [], reasons: ["source missing"] },
    },
    "X Enter Inspect Ignore Back Back Exit",
    "Only Pi loses the app directory before the install inspection.",
  ),
  route(
    "R10",
    catalog([tools(project)], [app], [held(project)]),
    "X I Enter",
    "Competing disable and no-op",
  ),
  route(
    "R11-agent",
    catalog(resultMarkets, [withAgent]),
    form + " Enter Enter " + cancel,
    "Pi stages helper and reports the missing pi-subagents companion after confirmation.",
  ),
  route(
    "R11-dependent",
    catalog(
      resultMarkets,
      [app, { ...lib, dependencies: ["app"] }],
      [held(project), held(project, false, lib)],
    ),
    removal + "End Enter Right Enter Exit",
    "Pi removes app, leaves lib installed and reports its unsatisfied dependency.",
  ),
  route(
    "R12-disabled",
    catalog(resultMarkets, [{ ...app, defaultEnabled: false }]),
    form + " Enter Enter " + cancel,
    "Pi resolves defaultEnabled on confirmation and verifies one disabled write and no activation after reload.",
  ),
  route(
    "R13-overflow",
    overflow,
    form + " Enter Enter Back Back Left Left Enter End Back Exit",
    "Pi skips eleven installed dependencies and stages duplicate agents.",
  ),
  route(
    "R14-control",
    catalog(resultMarkets, [withAgent]),
    scopedDetail + " Enter Enter Back Back Back Exit",
    "Only Pi holds the refreshed inspection until the checked write settles.",
  ),
  route(
    "R15-gone",
    catalog([tools(project)], [app]),
    "X Enter Enter Back Back Exit",
    "Only Pi has another process that removes the marketplace. The comparison ends in the form.",
  ),
  route(
    "R16-lost",
    catalog([tools(project)], [app]),
    "X Enter Enter Back Back Exit",
    "Only Pi has a catalog that changes while the form is open. The comparison ends in the form.",
  ),
  route(
    "R14-short",
    catalog(resultMarkets, [withAgent]),
    scopedDetail + " Enter Enter Back Back Back Exit",
    "Only Pi acknowledges Down while the refreshed inspection is pending.",
  ),
  route(
    "R14-long",
    overflow,
    scopedDetail + " Enter Enter Back Back Back Left Left Left Left Enter End Back Exit",
    "Only Pi holds the read and acknowledges Down.",
  ),
  route("D6", catalog([tools(project)], [appInPart]), "X Enter End Enter " + cancel),
  route(
    "H1-partial",
    catalog([tools(project)], [appInPart]),
    form + " End Enter Up Space End Enter Back Left Left Enter Back Down Enter Back Exit",
  ),
  route(
    "H1-refused",
    catalog([tools(project)], [withoutHooks(["ConfigChange"])]),
    form + " End Enter Back Back Exit",
    "Only Pi counts the attempts to lock the scope.",
  ),
  route(
    "H3-model",
    catalog([tools(project)], [withAgent]),
    form + " Enter Back Left Left Enter Back Exit",
    "D-PBT-11. Only Pi writes the agent and preserves its model provenance.",
  ),
  route("H4-long", catalog([tools(project)], [withoutHooks(sixEvents, numberedWords(500))]), [
    form + " PgDn",
    pointer("wheel down"),
    "Down Up End " + cancel,
  ]),
  route(
    "H5-scope",
    catalog([tools(user)], [withoutHooks(["ConfigChange"])]),
    form + " End Up Space Home Left End Enter Back Left Left Enter Back Exit",
    "Only Pi compares the records of both scopes.",
  ),
  route(
    "H6-second",
    catalog(
      [tools(user)],
      [{ ...app, description: "Project app." }],
      [{ ...held(project), ...withCommand, description: "Project app." }],
    ),
    "X Right Enter End Up Enter " + cancel,
  ),
  route(
    "U31-form",
    catalog(
      [{ ...tools(project), layers: twoLayers }],
      [app, lib, util],
      [
        { ...held(project), layers: twoLayers },
        { ...held(project, false, lib), ...newerInPart },
        { ...held(project, false, util), ...withCommand },
      ],
    ),
    "X Right Enter Down Enter Back Back " + "Down Enter Down Enter Back Back ".repeat(2) + "Exit",
  ),
  route(
    "U32-unknown",
    catalog([gits(project)], [{ ...ghp, components: [] }], [held(project, false, ghp)]),
    "X Right Enter Down Enter Up Enter Back Back Back Exit",
    "Only Pi can miss the source of an offer. The comparison opens the form with a known offer.",
  ),
  route(
    "U33-info",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
    "X Right Enter End Enter Back Home Down Enter Down Enter Back Back Back Exit",
  ),
  route(
    "U34-plain",
    catalog([tools(project)], [app], [{ ...held(project), ...newer }]),
    "X Right Enter Down Enter Enter Enter Enter Back Exit",
  ),
  route(
    "U34-same",
    catalog([gits(project)], [{ ...ghp, components: [] }], [held(project, false, ghp)]),
    "X Right Enter Down Enter Enter Back Exit",
    "Only Pi has a repository that gets a commit. The comparison finds no new one.",
  ),
  route(
    "U35-current",
    catalog([tools(project)], [app], [held(project)]),
    "X Right Enter Down Enter Enter Back Exit",
  ),
  route(
    "U36-partial",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
    "X Right Enter Down Enter End Enter Up Enter Back Back Back Exit",
  ),
  route(
    "U37-omits",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
    "X Right Enter Down Enter Space End Enter Back Exit",
  ),
  route(
    "U38-moved",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
    "X Right Enter Down Enter Space End Back Back Exit",
    "Only Pi has a source that moves while the form is open. The comparison ends in the form.",
  ),
  route(
    "U38-grown",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
    "X Right Enter Down Enter Space End Back Back Exit",
    "Only Pi has a source that moves while the form is open. The comparison ends in the form.",
  ),
  route(
    "U38-fewer",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
    "X Right Enter Down Enter Space End Up Enter Back Back Back Exit",
    "Only Pi has a source that moves while the form is open. The comparison ends in the form.",
  ),
  route(
    "U38-unknown",
    catalog([gits(project)], [{ ...ghp, components: [] }], [held(project, false, ghp)]),
    "X Right Enter Down Enter Home Space End Back Back Exit",
    "Only Pi can miss an offer. The comparison opens the form with a known one and ends there.",
  ),
  route(
    "U38-disabled",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib, false), ...newer }]),
    "X Right Enter Down Enter Home Back Back Exit",
    "The page of the pin says that the update of a disabled plugin leaves parts out. Pi says it in " +
      "Info alone. The comparison has an offer that Pi can use whole.",
  ),
  route(
    "U39-disabled",
    catalog([tools(project)], [app], [{ ...held(project, false, app, false), ...newer }]),
    "X Right Enter Down Enter Enter Back Exit",
  ),
  route(
    "U40-held",
    catalog(
      [tools(project)],
      [app, top],
      [{ ...held(project), ...newer }, held(project, false, top)],
    ),
    "X Right Enter Down Enter Back Back Exit",
    "The pin updates a plugin that another one holds back. The comparison ends in the form.",
  ),
  route(
    "U40-locked",
    {
      ...catalog([tools(user)], [app], [{ ...held(user), ...newer }]),
      failure: lockHeld("Update", user),
    },
    ["X Right Enter Down Enter Home End", fails, "Back Left Left Left Enter Back Exit"],
  ),
  route(
    "U41-same",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
    "X Right Enter Down Enter End Up Enter Back Back Back Exit",
    "Only Pi can offer other content under the installed version. The comparison has a newer one.",
  ),
  route(
    "U41-none",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
    "X Right Enter Down Enter Down Enter Back Back Back Exit",
    "Only Pi has a plugin without a version. The comparison has two versions.",
  ),
  route(
    "U42-off",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib, false), ...newer }]),
    "X Right Enter Down Enter Up Enter Back Back Back Exit",
    "The pin calls the installation of a disabled plugin supported. The comparison has an offer that Pi can use whole.",
  ),
  route(
    "U43-gone",
    catalog([tools(project)], [app], [{ ...held(project), ...newer }]),
    "X Right Enter Down Enter Home End Back Back Exit",
    "Only Pi has another process that removes the marketplace. The comparison ends in the form.",
  ),
  route(
    "U44-path",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
    "X Right Enter Down Enter End Up Enter Back Back Back Exit",
    "Only Pi can offer other content under the installed version. The comparison has a newer one.",
  ),
  route(
    "U45-named",
    catalog([tools(project)], [lib], [held(project, false, lib)]),
    "X Right Enter Down Enter Up Enter Back Back Back Exit",
    "The pin names no part that a current version leaves out. The comparison has a version that Pi can use whole.",
  ),
  route(
    "U46-option",
    catalog(
      [tools(project)],
      [option],
      [{ ...held(project, false, option), ...newer, candidateOptions: { key: required } }],
    ),
    "X Right Enter Down Enter Up Enter Back Back Back Exit",
    "D-PO-03. Pi discovers the new requirement from the offered manifest.",
  ),
  route(
    "U47-words",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
    "X Right Enter Down Enter End Up Enter Back Back Back Exit",
    "Only Pi can offer other content under the installed version. The comparison has a newer one.",
  ),
  route(
    "U48-left",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
    "X Right Enter Down Enter Back End Enter Back Back Exit",
    "Only Pi has a source that answers late. The comparison leaves the form and reads Info.",
  ),
  route(
    "R31-form",
    catalog(
      [{ ...tools(project), layers: twoLayers }],
      [app, lib, util],
      [
        { ...held(project), layers: twoLayers },
        { ...held(project, false, lib), ...newerInPart },
        held(project, false, util),
      ],
    ),
    openReinstall + "Enter Back Back " + "Down Enter Down Down Enter Back Back ".repeat(2) + "Exit",
  ),
  route(
    "R33-moves",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
    openReinstall + "Space End Enter Back Exit",
  ),
  route(
    "R34-offline",
    catalog([gits(project)], [{ ...ghp, components: [] }], [held(project, false, ghp)]),
    openReinstall + "End Enter Back Exit",
    "Only Pi has a host that counts its requests.",
  ),
  ...[
    ["R32-delete", ""],
    ["R32-keep", "Enter "],
  ].map(([id, choice]) =>
    route(
      id,
      catalog([tools(project)], [app], [held(project)]),
      openReinstall + choice + "End Enter Back Left Left Left Exit",
      "Only Pi has data on the disk, and staged files to repair.",
    ),
  ),
  route(
    "R32-failed",
    {
      ...catalog([tools(project)], [app], [held(project)]),
      failure: lockHeld("Reinstall", project),
    },
    [openReinstall + "End", fails, "Back Left Left Left Enter Back Exit"],
    "Only Pi has data on the disk.",
  ),
  route("B1-actions", repository, [
    "X Right",
    ignored("Ctrl+A"),
    "Left Enter Enter Enter Back Right Ctrl+A Back Exit",
  ]),
  route("B2-installed", bulk, "X Right Ctrl+A Enter Enter Back Left Left Left Enter Back Exit"),
  route(
    "B2-count",
    twoOutdated,
    "X Right Ctrl+A Enter Enter Back Exit",
    "The pin ends an update at once, so only Pi can show how far it is.",
  ),
  route(
    "B3-market",
    catalog(
      [more, tools(user)],
      [app, lib, tool],
      [
        { ...held(user), ...newer },
        { ...held(user, false, lib), ...newerInPart },
        { ...held(user, false, tool), ...newer },
      ],
    ),
    [
      "X Right Right Down Enter",
      ...click("Update plugins"),
      "Enter Down Space End Enter Enter Back Back Left Left Left Left Enter Back Exit",
    ],
  ),
  route(
    "B4-local",
    catalog(
      [{ ...tools(project), layers: twoLayers }],
      [app, lib, util],
      [{ ...outdated(app), layers: twoLayers }, outdated(lib), { ...outdated(util), local: true }],
    ),
    "X Right Ctrl+A Enter Down Down Down Space Home Enter Back Left Left Left Enter Back Exit",
  ),
  route(
    "B5-causes",
    bulk,
    "X Right Ctrl+A Enter Down Enter Back Left Left Left Enter Back Exit",
    "The pin holds no plugin back, and none of its plugins fails or leaves its marketplace.",
  ),
  route(
    "B6-stopped",
    bulk,
    "X Right Ctrl+A Enter Down Down Enter Back Left Left Left Enter Back Exit",
    "The pin updates from the facts that it holds, so no command of it stops early.",
  ),
  route("B7-none", catalog([tools(user)], [app], [held(user)]), [
    "X Right Ctrl+A Enter Enter Enter Down Enter Enter Down Down Down Space Home Enter",
    "Back Right Enter",
    ...click("Update plugins"),
    "Enter End Enter Back Exit",
  ]),
  route(
    "B10-thrown",
    bulk,
    "X Right Ctrl+A Enter End Back Back Exit",
    "No command of the pin ends with an error. The comparison ends in the form.",
  ),
  route(
    "B10-again",
    bulk,
    "X Right Ctrl+A Down Enter Enter Home Back Back Exit",
    "No command of the pin ends with an error. The comparison ends in the form.",
  ),
  route(
    "B11-option",
    catalog(
      [tools(project)],
      [{ ...option, userConfig: { key: required } }],
      [{ ...outdated(option), prompt: true }],
    ),
    "X Right Ctrl+A Down Enter Home Enter Back Left Left Left Enter Back Exit",
    "D-PBT-10. Pi verifies that an unset option is not an omission.",
  ),
  route(
    "B8-installed",
    catalog([tools(project), more], [app, tool], [held(project), held(user, false, tool)]),
    "X Right Ctrl+A Down Enter Enter Home Enter Back Left Left Left Enter Back Exit",
  ),
  route(
    "B8-market",
    catalog(
      [{ name: "extras", scope: project }, tools(project)],
      [app, lib, fmt],
      [app, lib, fmt].map((plugin) => held(project, false, plugin)),
    ),
    [
      "X Right Right Down Enter",
      ...click("Reinstall plugins"),
      "Enter End Enter Back Left Left Left Left Enter Back Exit",
    ],
  ),
  route(
    "B9-force",
    catalog(
      [tools(project)],
      [app, lib],
      [{ ...held(project), ...newerInPart }, held(project, false, lib)],
    ),
    "X Right Ctrl+A Down Enter Space Down Enter Enter Space End Enter Back Exit",
  ),
  route(
    "B9-disabled",
    catalog(
      [tools(project), more],
      [app, lib, off, tool],
      [
        held(project),
        { ...held(project, false, lib), ...newerInPart },
        held(project, false, off, false),
        held(user, false, tool, false),
      ],
    ),
    [
      "X Right Ctrl+A Down Enter Home Down Enter Enter Home Down Down Enter",
      "Back Left Left Left Down Enter Back Exit",
    ],
  ),
  route(
    "P30-form",
    catalog([{ name: "extras", scope: user }, tools(project)], [fmt, app], [held(project)]),
    [
      "X Right Ctrl+A End Enter Back Back Left Enter Enter Enter",
      "Back Right Ctrl+A End Enter Space Down Space",
      ...click("User (all projects)"),
      ...click("[x]"),
      "Back Back Exit",
    ],
  ),
  route(
    "P31-dry",
    unused,
    "X Right Ctrl+A End Enter Down Space End Enter Back Left Left Left Enter Back Exit",
  ),
  route(
    "P32-prune",
    unused,
    "X Right Ctrl+A End Enter End Enter Back Ctrl+S Ctrl+S Left Left Left Enter Back Exit",
  ),
  route(
    "P32-none",
    catalog([tools(user)], [app], [held(user)]),
    "X Right Ctrl+A End Enter End Enter Enter Down Space End Enter Back Left Left Left Exit",
  ),
  route(
    "P33-kept",
    {
      ...catalog(
        [tools(user)],
        [
          { ...app, dependencies: ["dep@tools"] },
          { ...app, name: "dep" },
          { ...app, name: "free" },
          { ...app, name: "gone", dependencies: ["own@tools", "free@tools"] },
          { ...app, name: "own" },
        ],
        [
          held(user, false, app, false),
          { ...held(user, false, { ...app, name: "dep" }), ...unasked },
          { ...held(user, false, { ...app, name: "free" }), ...unasked },
          held(user, false, { ...app, name: "own" }),
        ],
      ),
      uninstalled: ["gone@tools"],
    },
    "X Right Ctrl+A End Enter End Enter Back Exit",
    "The pin has a rule of its own for unused dependencies, and no files.",
  ),
  route(
    "P34-locked",
    { ...oneUnused, failure: lockHeld("Prune", user) },
    ["X Right Ctrl+A End Enter End", fails, "Enter Back Exit"],
    "The first operation of the pin fails, so the comparison leaves out the dry run.",
  ),
  route(
    "P34-unreadable",
    oneUnused,
    "X Right Ctrl+A End Enter Down Space End Up Space Back Back Exit",
    "The pin reads no manifest, so none can break. The comparison ends in the form.",
  ),
  route(
    "P34-changed",
    {
      ...catalog(
        [tools(user)],
        [
          app,
          fresh,
          { ...app, name: "gone", dependencies: ["old@tools"] },
          old,
          { ...app, name: "tool", dependencies: ["fresh@tools"] },
        ],
        [
          held(user),
          held(user, false, { ...app, name: "tool" }),
          ...[fresh, old].map((plugin) => ({ ...held(user, false, plugin), ...unasked })),
        ],
      ),
      uninstalled: ["gone@tools"],
    },
    "X Right Ctrl+A End Enter Down Space End Enter",
    "D-PBT-09. Only Pi can uninstall tool after the dry run and require review of fresh.",
  ),
  route(
    "D09-P",
    {
      ...catalog(
        [tools(user)],
        [app, { ...app, name: "gone", dependencies: ["lib@tools", "old@tools"] }, lib, old],
        [held(user), ...[lib, old].map((plugin) => ({ ...held(user, false, plugin), ...unasked }))],
      ),
      uninstalled: ["gone@tools"],
    },
    "X Right Ctrl+A End Enter End Enter",
    savedData,
  ),
  route(
    "D09-U",
    needed([
      ["app", ["lib"]],
      ["lib", [], unasked],
    ]),
    removeFirst + "Right Enter",
    savedData,
  ),
  route(
    "D09-R",
    catalog([tools(project)], [app], [outdated(app)]),
    openReinstall + "End Enter",
    savedData,
  ),
  route("D09-B", twoHeld, "X Right Right Enter Down Down Down Enter End Enter", savedData),
  route(
    "D09-M",
    { ...catalog(both, [app], [held(user), held(project)]), sharedCatalog: "tools" },
    "X Right Right Enter End Enter Right Enter",
    savedData,
  ),
  route(
    "Y36-confirm",
    { ...catalog([tools(user)], [app], [held(user)]), failure: lockHeld("Reinstall", user) },
    [openReinstall + "End", fails, "Back Left Left Left Enter"],
    "D-PBT-09. Pi creates saved data, releases the lock and checks that Retry asks before deletion.",
  ),
  route(
    "B10-confirm",
    catalog(
      [tools(project, true)],
      [app, kit, lib],
      [app, kit, lib].map((plugin) => held(project, true, plugin)),
    ),
    "X Right Ctrl+A Down Enter Up Space",
    "D-PBT-09. Only Pi can fail two Local reinstalls and disable one before Retry.",
  ),
  route(
    "R34-long",
    catalog(
      [tools(project)],
      [app],
      [
        {
          ...held(project),
          ...newer,
          candidatePartial: true,
          candidateComponents: [
            ...Array.from({ length: 14 }, (_, index) => ({
              kind: "MCP server: ws" + String(index + 1).padStart(2, "0"),
              state: "unsupported",
              reason: "ws",
            })),
            { kind: "Skills", state: "supported" },
          ],
        },
      ],
    ),
    "X Right Enter Down Down",
    "D-PBT-10. Pi pages through the omitted servers while keeping the data warning and action visible.",
  ),
  route(
    "R34-offer",
    installedRepository,
    openReinstall + "Space",
    "D-PBT-10. Only Pi can change the offer twice and require fresh confirmation of both lost hooks.",
  ),
  route(
    "MU6-auto-omissions",
    catalog(
      [{ ...tools(user), autoLayers: { base: true } }],
      [app, lib],
      [{ ...held(user), ...newerInPart }, held(user, false, lib)],
    ),
    "X Right Right Enter Down",
    "D-PBT-10. Pi runs the automatic update and lists both unsupported hooks and the output style.",
  ),
  route(
    "X32-closed",
    catalog([tools(project)], [app], [{ ...held(project), ...newer }]),
    "X Right Enter Down Enter Enter Interrupt",
    "Only Pi can close during an update. The comparison closes after it.",
  ),
  route(
    "H7-offer",
    catalog(
      [tools(project), tools(user)],
      [project, user].map((scope) => ({ ...withoutHooks(["ConfigChange"]), scope })),
    ),
    form + " End Up Space Home Left " + cancel,
    "The pin keeps one offer for both scopes, so here both scopes have the same one.",
  ),
  route(
    "OC1",
    catalog([tools(project)], [{ ...app, userConfig: { token: required } }]),
    form,
    configure,
  ),
  route(
    "OC2",
    catalog(
      [tools(user)],
      [
        {
          ...app,
          userConfig: { mode: required, token: optionalToken, host: { default: "local" } },
        },
      ],
    ),
    form,
    configure,
  ),
  route("OC3", catalog([tools(project)], [{ ...app, userConfig: { mode: {} } }]), form, configure),
  route(
    "OC4",
    catalog(
      [tools(project)],
      [{ ...app, userConfig: { mode: { required: true, default: "fast" } } }],
    ),
    form,
    configure,
  ),
  route(
    "OC5",
    catalog(
      [tools(project)],
      [{ ...app, userConfig: { mode: required, token: optionalToken }, savedMode: "fast" }],
    ),
    form,
    configure,
  ),
  route(
    "OC6",
    catalog(
      [tools(project)],
      [
        { ...app, dependencies: ["lib"] },
        { ...lib, userConfig: mode.userConfig },
      ],
    ),
    form,
    configure,
  ),
  route("OC7", catalog([tools(project)], [mode]), "X Space i", configure),
  route("OC8", catalog([tools(project)], [mode, lib]), "X Space Down Space i", configure),
  route(
    "OC9",
    catalog(
      [tools(user)],
      [{ ...app, userConfig: { mode: {}, token: optionalToken } }],
      [held(user, false, app, false), held(project)],
    ),
    "X Right Down",
    configure,
  ),
  route(
    "OC10",
    disabledMode({ ...app, userConfig: { mode: { default: "fast" }, token: optionalToken } }),
    "X Right",
    configure,
  ),
  route("OC11", disabledMode(mode), "X Right Space", configure),
  route(
    "OC12",
    catalog([tools(project)], [mode]),
    form,
    "D-PBT-17. Only Pi can delay the result while the user leaves the page.",
  ),
  route(
    "D7",
    catalog([tools(project)], [app, { ...lib, ...missing }]),
    "X Right Right Enter Enter Down Enter Enter Back Back Back Back Exit",
  ),
  route(
    "D8",
    catalog([tools(project)], [{ ...app, userConfig: { token: required } }]),
    "X Enter End Enter Back Back Exit",
    "D-PBT-16. Pi reads the option facts from the manifest.",
  ),
  route("D9", catalog([tools(project)], [withAgent]), form + " Back End Enter " + cancel),
  route(
    "D9-variables",
    catalog(
      [tools(project)],
      [
        withServer(
          { "X-Key": "${ANTHROPIC_API_KEY}", "X-Token": "${PI_CM_UNSET_TOKEN}" },
          "http://127.0.0.1:9/mcp",
          ["variables not set: PI_CM_UNSET_TOKEN", "credentials it never gets: ANTHROPIC_API_KEY"],
        ),
      ],
    ),
    "X Enter End Enter " + cancel,
    "The form of the pin names the MCP implementation, so only the shared scenario compares its lines.",
  ),
  route(
    "D9-state",
    catalog(
      [tools(project)],
      [
        withServer(undefined, "http://127.0.0.1:${PI_CM_UNSET_PORT}/mcp", [
          "not loaded",
          "variables not set: PI_CM_UNSET_PORT",
        ]),
      ],
      [held(project)],
    ),
    "X Right Enter End Enter " + cancel,
  ),
  route(
    "D9-disable",
    catalog([tools(project)], [unsetPort], [refusedServer]),
    "X Right Enter End Enter Back Home Enter End Enter " + cancel,
  ),
  route(
    "D10",
    catalog([tools(project)], [{ ...app, dependencies: ["lint", "lib"] }, lib, lintOffer]),
    "X Enter Down Enter " + cancel,
  ),
  route(
    "D11",
    catalog(
      [tools(project)],
      [{ ...app, name: "lib", remote: true, components: [], version: undefined }],
    ),
    "X Enter End Enter " + cancel,
  ),
  route(
    "X1-fetch",
    catalog([gits(project)], [remotely(ghp)]),
    "X Enter Down Enter Down Enter Back Back Left Left Enter Back Exit",
  ),
  route(
    "X2-none",
    catalog(
      [gits(project)],
      [{ ...lib, market: "gits" }, remotely({ ...ghp, name: "pin", pinned: true })],
    ),
    "X Enter Back Down Enter Down Enter Back Exit",
  ),
  route(
    "X3-scope",
    catalog(
      [gits(project), gits(user)],
      [
        { ...ghp, scope: user, remote: false },
        { ...remotely(ghp), scope: project },
      ],
      [held(user, false, ghp)],
    ),
    "X Ctrl+S Enter Down Enter End Enter Back Right Exit",
  ),
  route(
    "X4-keep",
    catalog(
      [gits(project), tools(project)],
      [app, ...["lint", "lint-more"].map((name) => remotely({ ...ghp, name }))],
    ),
    [
      "X Ctrl+F Down Space Down Down Space End Space Back",
      typed("lin"),
      "Enter Enter Down Enter Back Ctrl+F Down Space Back Back Exit",
    ],
  ),
  route(
    "X16-gone",
    catalog([gits(project)], [remotely(ghp)]),
    "X Enter Down Back Exit",
    "Only Pi has another process that removes the marketplace. The comparison ends on the page.",
  ),
  route(
    "X5-fail",
    catalog([gits(project)], [{ ...ghp, components: [] }], [held(project, false, ghp)]),
    "X Right Enter End Up Enter Down Enter Back Back Left Left Left Enter Back Exit",
  ),
  // A long source gives the page of a marketplace one more row in a narrow terminal, so a
  // click finds the fetch there.
  route("X6-market", catalog([gits(project)], [inGits, ...remotes("one", "two")]), [
    "X Right Right Enter",
    ...click("Fetch plugins"),
    "Enter Home Enter Back Back Left Left Left Left Enter Enter Back Back Exit",
  ]),
  route(
    "X7-all",
    everywhere,
    "X Right Ctrl+A Down Enter Enter Back Left Left Left Enter Back Exit",
  ),
  route(
    "X8-none",
    catalog(
      [gits(project), tools(user)],
      [inGits, ...remotes("one"), lintOffer],
      [held(project, false, inGits)],
    ),
    [
      "X Right Ctrl+A Down Enter Down",
      ignored("Down"),
      "Enter Back Left Left Left Enter Back Exit",
    ],
  ),
  // The pin fetches at once, so nothing can stop it there or hold the lock of one scope.
  route(
    "X9-cancel",
    everywhere,
    "X Right Ctrl+A Down Enter Down Enter Back Left Left Left Enter Back Exit",
  ),
  route("X10-again", catalog([gits(project)], remotes("one", "two", "three")), [
    "X Right Right Enter",
    ...click("Fetch plugins"),
    "Enter Home",
    ...click("Fetch plugins"),
    "Enter Back Exit",
  ]),
  route("X11-closed", catalog([gits(project)], remotes("one", "two", "three")), [
    "X Right Right Enter",
    ...click("Fetch plugins"),
    "Enter Interrupt",
  ]),
  route(
    "X12-lock",
    everywhere,
    "X Right Ctrl+A Down Enter End Enter Back Left Left Left Enter Back Exit",
  ),
  // The pin ends each fetch at once, so only the scenario moves the marker before the end.
  route(
    "X13-mark",
    catalog([gits(project)], [{ ...ghp, components: [] }], [held(project, false, ghp)]),
    "X Right Enter End Up Enter Home Back Left Left Left Enter Back Exit",
  ),
  // The pin has ended the fetch before Info can open, so this is Info after a fetch.
  route(
    "X14-info",
    catalog([tools(project)], [{ ...remotely(ghp), market: "tools" }]),
    "X Enter Down Enter Down Enter Back Back Exit",
  ),
  // The pin has one browser at a time. This is the fetch of the lower one.
  route("X15-below", catalog([gits(project)], [remotely(ghp)]), "X Enter Down Enter Back Exit"),
  // The pin has no source that changes after the offer, so this is the form before the install.
  route(
    "J9-broken",
    catalog([gits(project)], [remotely({ ...ghp, name: "app" })]),
    "X Enter Down Enter Up Enter Back Back Exit",
  ),
  route(
    "J7-moved",
    catalog([gits(project)], [remotely({ ...ghp, name: "app" })]),
    "X Enter Down Enter Up Enter Up Space End Back Back Exit",
    "The sources of the pin never move, so the comparison ends before the install.",
  ),
  route(
    "J1-remote",
    catalog([gits(project)], [remotely(ghp)]),
    form + " Enter Back Left Left Enter Back Exit",
    "Only Pi has a host that counts its requests.",
  ),
  route(
    "J2-omits",
    catalog([gits(project)], [ghpInPart]),
    form + " Enter Up Space End Enter Back Left Left Enter Back Down Enter Back Exit",
  ),
  route(
    "J3-unavailable",
    catalog([gits(project)], [ghpBroken]),
    form + " Enter Back Back Left Left Exit",
    "Only the message of Pi names the reason and offers the plugin.",
  ),
  route(
    "J4-fail",
    {
      ...catalog([gits(project)], [remotely(ghp)]),
      failure: { operation: "Install", ...ghpGone },
    },
    [form, fails, "Back Left Left Enter Down Enter Down Enter Back Exit"],
  ),
  // The pin downloads at once, so nothing can stop it there.
  route(
    "J5-cancel",
    catalog([gits(project)], [remotely(ghp)]),
    form + " " + cancel,
    "Only Pi can stop the download. The comparison ends before it.",
  ),
  // The pin installs what it just found when Partial is on (04-CASES.md).
  route(
    "J6-consent",
    catalog([gits(project)], [ghpInPart]),
    form + " Up Space End " + cancel,
    "Only Pi asks again. The comparison ends before the download.",
  ),
  route(
    "J8-named",
    catalog([gits(project)], [ghpInPart]),
    "X Enter Down Enter Up Enter Down Space End " + cancel,
    "The sources of the pin never move, so the comparison ends before the install.",
  ),
  route(
    "Q1-box",
    everyStatus,
    "X Ctrl+F Space Down Down Space Back Space Down Down IgnoreSpace Right Right Enter End Home Enter Back Back Exit",
  ),
  route("Q2-click", searchable, [
    "X Space",
    ...click("[ ]"),
    ...click("app"),
    ...click("app"),
    "Back Right Right Enter Enter Space Back Back Exit",
  ]),
  // An empty list keeps the place of the marker in Pi (PBC-03), so the marker goes to the
  // first row before the filter.
  route("Q3-keep", catalog([tools(project)], [app, kit, old], [held(project, false, old)]), [
    "X Space Down Space",
    typed("kit"),
    "Enter Back Up Ctrl+F Down Space Back Ctrl+F Down Space Back Right Enter Enter Back Left Exit",
  ]),
  route("Q4-none", catalog([tools(project)], [app, kit]), [
    "X Space",
    typed("zzz"),
    "Enter i Back Back Ctrl+F Down Space Back Exit",
  ]),
  route(
    "Q5-market",
    catalog([tools(project), { name: "extras", scope: project }], [app, kitOfExtras]),
    "X Space Down Space Right Right Down Enter Enter i Back Back Back Exit",
  ),
  // A pinned source has no new fetch, so both sides have only Info after this one.
  route(
    "Q6-ends",
    catalog([gits(project), tools(project)], [{ ...ghpBroken, pinned: true }, app]),
    "X Space Down Space Enter Down Enter Back Ctrl+F Down Down Space Back Exit",
  ),
  route(
    "Q7-removed",
    catalog([gits(project), { name: "extras", scope: project }], [inGits, fmt, remotely(ghp)]),
    "X Space Down Space Down Enter Down Back Exit",
    "No marketplace of the pin leaves the scope, so the comparison ends before the fetch.",
  ),
  route(
    "Q8-scope",
    catalog([tools(user), { name: "extras", scope: user, local: false }], [app, fmt, kitOfExtras]),
    "X Space Down Space Down Space Right Right Down Enter Enter Enter Enter Home Left End Enter " +
      "Back Back Back Left Left i Home Left End Enter Right Right Down Enter Enter Back Back Exit",
  ),
  route(
    "U1-two",
    catalog(
      [tools(user), { name: "extras", scope: user, local: false }],
      [app, { ...kit, market: "extras", version: "2.0.0" }, { ...lintOffer, market: "extras" }],
    ),
    "X Space Down Space i Enter Left Left Enter Back Exit",
  ),
  route(
    "U2-one",
    personal,
    "X Space i Home Left End Enter Right Right Down Enter Enter Back Back Exit",
  ),
  route(
    "U3-scope",
    catalog([tools(user), { name: "extras", scope: project }], [app, kitOfExtras]),
    "X Space Down Space i Back Space i Back Exit",
  ),
  route(
    "U22-lacks",
    catalog([tools(user)], [app, kit]),
    "X Space Down Space i Home Back Exit",
    "The pin offers a scope that lacks one of the plugins, so here User has both.",
  ),
  // The comparison presses the keys one by one. The scenario sends the last three at once.
  route(
    "U20-quick",
    catalog([tools(user)], [app, kit]),
    "X Space Down Space i Home Left End Enter Exit",
  ),
  route(
    "U5-uncheck",
    review,
    [...checked, "Up Enter Down"],
    "D-PBT-15. Only Pi removes the focused plugin on Space.",
  ),
  route(
    "U5-empty",
    catalog([tools(project), extras], [app, { ...app, market: "extras", version: "2.0.0" }]),
    ["X", typed("app"), "Down Space Down Space i Up Up Space Down Enter"],
    "D-PBT-15. Only Pi can deselect the last plugin from the review page.",
  ),
  route(
    "E-ctrl-a",
    catalog([tools(project)], [lintOffer], [held(project, false, lintOffer)]),
    ["X Right", typed("int")],
    "D-PBT-15. In Pi Ctrl+A moves to line start while editing. Down then Ctrl+A opens Actions.",
  ),
  ...["local", "base", "both"].map((layer) =>
    route(
      "AW1-" + layer,
      {
        ...personal,
        pending: [
          { scope: user, plugins: { app: layer === "local" } },
          { scope: user, local: true, plugins: { app: layer === "base" ? undefined : false } },
        ],
      },
      form,
      applyWarning,
    ),
  ),
  route(
    "AW2",
    { ...personal, pending: [{ scope: user, local: true }], failure: lockHeld("Install", user) },
    [form + " Up Space End", fails, "Back Left Left Enter"],
    "D-PBT-11. Only Pi changes Local after the failed install and checks it again on Retry.",
  ),
  route(
    "AW3",
    {
      ...review,
      pending: [
        { scope: user, local: true, plugins: { app: false, kit: false } },
        { scope: project, plugins: { lint: false } },
      ],
    },
    checked,
    applyWarning,
  ),
  route("U5-list", catalog([tools(user)], selectedOffers), [
    "X Space Down Space Down Space i Home Down Down Space Down Enter",
    { name: "Compact list", columns: 60, rows: 20 },
    "Down Enter Down Enter Back Back Back Back Exit",
  ]),
  route(
    "U23-scoped",
    catalog([tools(user)], [withoutHooks(["ConfigChange"])]),
    "X Space i End Up Enter Enter Back Back Home Left End Up Enter Enter Back Back Back Exit",
    "The pin keeps one offer for both scopes, so here Project takes the one of User.",
  ),
  route(
    "U24-nofit",
    catalog([tools(user)], [app, kit]),
    "X Space Down Space i Home Down Down Space Back Exit",
    "The pin installs a batch as a whole. The comparison ends before the run.",
  ),
  route(
    "U6-follow",
    catalog([tools(user)], [app, kit, lintOffer]),
    "X Space Down Space Down Space i Home Down Down Space Down Enter " +
      "Enter Enter Enter Back Back Enter Enter Enter Enter Back Back " +
      "Enter Enter Enter Enter Back Exit",
  ),
  // The pin runs every member at once and fails as a whole.
  route(
    "U4-fail",
    catalog([gits(project), tools(project)], [ghpBad, remotely(ghp), kit, part]),
    "X Space Down Space Down Space Down Space i End Back Exit",
    "The pin has no batch where one plugin fails, so the comparison ends before the run.",
  ),
  route(
    "U7-mixed",
    catalog([gits(project), tools(project)], [ghpBroken, app, part]),
    "X Space Down Space Down Space i End Enter Exit",
  ),
  route(
    "U8-partial",
    catalog([tools(user)], [{ ...app, partial: true, reasons: ["unsupported hooks"] }, kitInPart]),
    "X Space Down Space i Down Right End Enter Up Up Space End Enter Exit",
  ),
  route(
    "U9-none",
    catalog([gits(project), tools(project)], [ghpBad, ghpBroken, app]),
    "X Down Space Down Space i Enter Exit",
  ),
  route(
    "U10-names",
    catalog(
      [tools(project)],
      ["app", "fmt", "kit", "lint", "wiki"].map((name) => ({ ...kitInPart, name })),
    ),
    [
      "X Space Down Space Down Space Down Space Down Space i End Enter",
      { name: "Compact form", columns: 60, rows: 20 },
      "Up Down Back Exit",
    ],
  ),
  // The pin installs a plugin with Partial also when nobody knew what it leaves out (04-CASES.md).
  route(
    "U11-known",
    catalog([gits(project), tools(project)], [ghpInPart, part]),
    "X Space Down Space i Down Space End Back Exit",
    "Only Pi asks again for the second plugin. The comparison ends before the run.",
  ),
  route(
    "U12-dependency",
    catalog([tools(project)], [{ ...app, dependencies: ["lib"] }, lib]),
    "X Space Down Space i Enter Exit",
  ),
  route(
    "U19-brought",
    catalog(
      [tools(user), { name: "extras", scope: user, local: false }],
      [app, kitOfExtras, { ...kitOfExtras, name: "lib" }],
    ),
    "X Space Down Space Down Space i Home Left End Enter Exit",
  ),
  route(
    "U13-message",
    catalog([tools(user)], [app, kit]),
    "X Space Down Space i Enter Left Left Enter Back Exit",
  ),
  route(
    "U14-omits",
    catalog(
      [tools(project)],
      [
        { ...app, dependencies: ["lib"] },
        { ...lib, partial: true, reasons: ["unsupported hooks"] },
      ],
    ),
    form + " Up Space End " + cancel,
    "The pin has no parts of a dependency, so the comparison ends before the install.",
  ),
  // The pin downloads at once, so nothing can stop it there.
  route(
    "U18-one",
    catalog([gits(project)], [ghpInPart]),
    "X Space i Back Exit",
    "Only Pi can stop the download. The comparison ends before it.",
  ),
  // The pin installs a batch at once, so nothing runs that a user can watch, stop or leave.
  route(
    "U15-progress",
    threeRemote,
    "X Space Down Space Down Space i Back Exit",
    "Only Pi has a batch that runs. The comparison ends before it.",
  ),
  route(
    "U16-cancel",
    threeRemote,
    "X Space Down Space Down Space i Up End Back Exit",
    "Only Pi can stop a batch. The comparison ends before it.",
  ),
  route(
    "U21-joined",
    catalog(
      [gits(project)],
      remotes("app", "lib").map((it) =>
        it.name === "app" ? { ...it, dependencies: ["lib"] } : it,
      ),
    ),
    "X Space Down Space i Up End Back Exit",
    "Only Pi can stop a batch. The comparison ends before it.",
  ),
  route(
    "U25-late",
    catalog(
      [tools(project)],
      [{ ...app, dependencies: ["fan"] }, remotely({ ...app, name: "fan" })],
    ),
    "X Space Down Space i Up Up Space End Back Exit",
    "The pin has no download that finds a part to leave out after another plugin.",
  ),
  route(
    "U26-held",
    catalog(
      [tools(project)],
      [remotely({ ...app, name: "fan" }), { ...kit, dependencies: ["fan"] }],
    ),
    "X Space Down Space i Up Up Space End Back Exit",
    "The pin has no download that finds a part to leave out before the next plugin.",
  ),
  route(
    "U26-part",
    catalog(
      [tools(project)],
      [remotely({ ...app, name: "fan" }), { ...kitInPart, dependencies: ["fan"] }],
    ),
    "X Space Down Space i Down Space End Back Exit",
    "The pin has no download that finds a part to leave out before the next plugin.",
  ),
  route(
    "U17-closed",
    threeRemote,
    "X Space Down Space Down Space i Interrupt X Exit",
    "Only Pi has a batch that runs while the browser closes. The comparison closes the form.",
  ),
  route(
    "V1-again",
    { ...catalog([tools(project)], [app, kit]), failure: lockHeld("Install", project) },
    [
      "X Space Down Space i",
      fails,
      "Back Left Left Enter End Up Enter Down Enter Back Right Right Exit",
    ],
  ),
  // The pin fails or installs a batch as a whole, and it has no second Pi.
  route(
    "V2-rest",
    catalog([gits(user)], remotes("one", "two")),
    "X Space Down Space i Home Left Down Right End Back Exit",
    "Only Pi has a batch that fails in part. The comparison ends before the run.",
  ),
  route(
    "V3-other",
    { ...catalog([tools(project)], [app, kit]), failure: lockHeld("Install", project) },
    ["X Space Down Space i", fails, "Back Left Left Enter Back Exit"],
    "Only Pi has a second process that installs one of the plugins.",
  ),
  route(
    "V6-more",
    {
      ...catalog([tools(project)], [withoutHooks(["ConfigChange"]), kit]),
      failure: lockHeld("Install", project),
    },
    ["X Space Down Space i Down Space End", fails, "Back Left Left Enter Back Exit"],
    "Only Pi reads a plugin again for Retry. The comparison ends before it.",
  ),
  route(
    "V7-hidden",
    { ...catalog([tools(project)], [app]), failure: lockHeld("Install", project) },
    ["X Enter Enter", fails, "Back Left Left Enter Back Exit"],
    "The pin holds one text for each source. The comparison ends before the change.",
  ),
  // The pin installs a batch at once, so no Cancel leaves its dependencies open.
  route(
    "V8-user",
    catalog([tools(user)], [remotely({ ...app, dependencies: ["lib"] }), lib]),
    "X Space Down Space i Up End Back Exit",
    "Only Pi can stop a batch. The comparison ends before it.",
  ),
  route(
    "V8-project",
    catalog([tools(user)], [remotely({ ...app, dependencies: ["lib"] }), lib]),
    "X Space Down Space i Home Left End Back Exit",
    "Only Pi can stop a batch. The comparison ends before it.",
  ),
  route(
    "V9-user",
    catalog([tools(user)], [remotely({ ...app, dependencies: ["lib"] }), lib]),
    "X Space Down Space i Up End Back Exit",
    "Only Pi can stop a batch. The comparison ends before it.",
  ),
  route(
    "V9-project",
    catalog([tools(user)], [remotely({ ...app, dependencies: ["lib"] }), lib]),
    "X Space Down Space i Home Left End Back Exit",
    "Only Pi can stop a batch. The comparison ends before it.",
  ),
  route(
    "V12-off",
    catalog([tools(user)], [remotely({ ...app, dependencies: ["lib"] }), lib]),
    "X Space Down Space i Up End Back Exit",
    "Only Pi can stop a batch. The comparison ends before it.",
  ),
  route(
    "V10-parts",
    catalog(
      [tools(user)],
      [
        { ...app, dependencies: ["far", "kit", "lib"] },
        remotely({ ...app, name: "far" }),
        kitInPart,
        { ...kitInPart, name: "lib" },
      ],
    ),
    "X Space Down Down Space Down Space i Left Down Down Space End Back Exit",
    "Only Pi can stop a batch. The comparison ends before it.",
  ),
  route(
    "V11-hooks",
    {
      ...catalog(
        [tools(project)],
        [withoutHooks(["ConfigChange"]), { ...withoutHooks(["ConfigChange"]), name: "kit" }],
      ),
      failure: lockHeld("Install", project),
    },
    ["X Space Down Space i Down Space End", fails, "Back Left Left Enter"],
    "D-PBT-10. Only Pi releases the lock and adds CwdChanged to kit before Retry.",
  ),
  route(
    "V13-version",
    {
      ...catalog([tools(project)], [withoutHooks(["ConfigChange"]), kit]),
      failure: lockHeld("Install", project),
    },
    ["X Space Down Space i Down Space End", fails, "Back Left Left Enter Back Exit"],
    "Only Pi reads a plugin again for Retry. The comparison ends before it.",
  ),
  route(
    "V17-needs",
    {
      ...catalog(
        [tools(project)],
        [withoutHooks(["ConfigChange"]), kitInPart, { ...kitInPart, name: "new" }],
      ),
      failure: lockHeld("Install", project),
    },
    ["X Space Down Space i Down Space End", fails, "Back Left Left Enter Back Exit"],
    "Only Pi reads a plugin again for Retry. The comparison ends before it.",
  ),
  route(
    "V18-newer",
    catalog(
      [tools(project)],
      [{ ...app, dependencies: ["far", "lib"] }, remotely({ ...app, name: "far" }), kitInPart, lib],
    ),
    "X Space Down Down Space Down Space i Down Space End Back Exit",
    "Only Pi can stop a batch. The comparison ends before it.",
  ),
  route(
    "V14-open",
    catalog(
      [tools(project)],
      [{ ...withoutHooks(["ConfigChange"]), dependencies: ["util"] }, util, zed],
    ),
    "X Space Down Down Space i Down Space End Back Exit",
    "The pin has no download that finds a part to leave out. The comparison ends before it.",
  ),
  route(
    "V15-others",
    catalog(
      [tools(project)],
      [
        { ...withoutHooks(["ConfigChange"]), dependencies: ["util"] },
        { ...kit, dependencies: ["util", "zed"] },
        util,
        zed,
      ],
    ),
    "X Space Down Space Down Down Space i Down Space End Back Exit",
    "The pin has no download that finds a part to leave out. The comparison ends before it.",
  ),
  route(
    "V16-declared",
    catalog([tools(project)], [remotely({ ...app, dependencies: ["lib"] }), lib]),
    "X Space Down Space i Up End Back Exit",
    "Only Pi can stop a batch. The comparison ends before it.",
  ),
  route(
    "V4-declared",
    { ...catalog([tools(project)], [app]), failure: lockHeld("Install", project) },
    [form, fails, "Back Left Left Enter Down Enter Exit"],
    "Only Pi has a plugin that a file declares and nothing installed.",
  ),
  route(
    "Y1-fetch",
    {
      ...catalog([gits(project)], [remotely(ghp)]),
      failure: { operation: "Fetch", ...ghpGone },
    },
    ["X Enter Down", fails, "Back Left Left Enter Down Enter Down Enter Back Exit"],
  ),
  route(
    "Y2-install",
    { ...catalog([tools(user)], [app, lib]), failure: lockHeld("Install", user) },
    [
      "X Enter Enter Home Down Right End",
      fails,
      "Back Left Left Enter Down Enter Down Enter Back Exit",
    ],
  ),
  // The pin has no other Pi that settles the second failure.
  route(
    "Y3-gone",
    {
      ...catalog([tools(project)], [app, lib], [held(project)]),
      failure: lockHeld("Disable", project),
    },
    ["X Right", failing("Space"), "Space Left Left Left Down Enter Back Exit"],
  ),
  route(
    "Y4-remove",
    {
      ...catalog([tools(project)], [app], [held(project)]),
      failure: lockHeld("Uninstall", project),
    },
    [
      "X Right Enter End Up Enter End Enter Right",
      fails,
      "Back Left Left Left Enter Down Enter Enter Enter Down Enter Right Enter Exit",
    ],
  ),
  route(
    "Y30-update",
    {
      ...catalog([tools(project)], [app], [{ ...held(project, true), ...newer }]),
      failure: lockHeld("Update", project),
    },
    [
      "X Right Enter Down Enter Up Up Space End",
      fails,
      "Back Left Left Left Enter Down Enter Down Enter Back Exit",
    ],
  ),
  route(
    "Y30-reinstall",
    {
      ...catalog([tools(project)], [app], [held(project)]),
      failure: lockHeld("Reinstall", project),
    },
    [
      openReinstall + "Space End",
      fails,
      "Back Left Left Left Enter Down Enter Down Enter Back Exit",
    ],
    "Only Pi has data on the disk.",
  ),
  route(
    "Y36-needs",
    catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
    "X Right Enter Down Enter End Enter Up Enter Back Back Back Exit",
    "Only Pi has a source that moves before Retry. The comparison refuses in the form.",
  ),
  route(
    "Y34-changed",
    {
      ...catalog([tools(project)], [lib], [{ ...held(project, false, lib), ...newerInPart }]),
      failure: lockHeld("Update", project),
    },
    ["X Right Enter Down Enter Space End", fails, "Back Left Left Left Enter Back Exit"],
    "Only Pi has a source that moves before Retry. The comparison ends with the message.",
  ),
  route(
    "Y31-rest",
    catalog(
      [tools(project), { ...more, scope: project }],
      [app, lib, tool],
      [outdated(app), outdated(lib), outdated(tool)],
    ),
    "X Right Ctrl+A Enter Down Enter Back Left Left Left Enter Back Exit",
    "The pin has one failure for a whole command, and its Retry repeats that command.",
  ),
  route(
    "Y31-closed",
    twoOutdated,
    "X Right Ctrl+A Enter Enter Interrupt",
    "The pin ends an operation at once, so nothing outlives its browser.",
  ),
  route(
    "X30-rows",
    longNames,
    "X Right Ctrl+A Enter Enter End Enter End Enter Back Left Left Left Enter Back Down Enter Back Exit",
  ),
  route("X31-message", overScopes, [
    "X Right Right Enter",
    ...click("Update plugins"),
    "Enter End Enter Back Left Ctrl+A Enter End Up Space Home Enter",
    "Back Left Left Left Enter Back Down Enter Back Exit",
  ]),
  route(
    "X33-half",
    {
      ...catalog([tools(project)], [app], [outdated(app)]),
      failure: {
        operation: "Update",
        reason: "rollback partial",
        causes: [
          'Plugin "app" failed during physical replace. Run /claude:plugin reinstall app@tools --keep-data to repair it.',
          "ENOTDIR: not a directory, rename 'app-extra' -> 'app-extra'",
          "[skills] (rollback failed)",
          "ENOTDIR: not a directory, rename 'app-extra' -> 'app-extra'",
        ],
        skill: "extra",
      },
    },
    [
      "X Right Enter Down Enter",
      fails,
      "Back Left Left Left Enter End Up Enter Down Enter Back Exit",
    ],
    "The pin has no file of the user in the way of a new skill.",
  ),
  route("Y35-prune", { ...unused, failure: lockHeld("Prune", user) }, [
    "X Right Ctrl+A End Enter End",
    fails,
    "Back Back Left Left Left Enter Enter Down Enter Back Exit",
  ]),
  route(
    "Y33-again",
    {
      ...needed([
        ["app", ["lib"]],
        ["lib", [], unasked],
        ["other", ["lib"]],
      ]),
      failure: lockHeld("Uninstall", project),
    },
    [
      "X Right Enter End Up Enter Space End Enter Right",
      fails,
      "Back Left Left Left Enter Down Enter Back Exit",
    ],
    "Another Pi removes other before Retry, so lib goes too.",
  ),
  // The pin fetches at once, so nothing can stop it there.
  route("Y5-canceled", catalog([gits(project)], remotes("one", "two", "three")), [
    "X Right Right Enter",
    ...click("Fetch plugins"),
    "Enter Back Left Left Left Left Enter Back Exit",
  ]),
  route(
    "Y6-market",
    {
      ...catalog([gits(project)], remotes("one", "two")),
      failure: {
        operation: "Fetch",
        reason: "source missing",
        causes: ["one@gits: source missing.", "two@gits: source missing."],
        repositories: ["one", "two"],
      },
    },
    [
      "X Right Right Enter",
      ...click("Fetch plugins"),
      fails,
      "Back Left Left Left Left Enter Down Enter Enter Back Exit",
    ],
  ),
  // The pin has no address with a credential, so this part shows the page of the plugin only.
  route(
    "Y7-secret",
    catalog([gits(project)], [remotely(ghp)]),
    "X Enter Down Down Enter Back Back Exit",
  ),
  // The pin cannot start with a dependency alone, so only the scenario has one that
  // nothing declares.
  route(
    "Y8-dependency",
    {
      ...catalog([tools(project)], [lib], [held(project, false, lib)]),
      failure: lockHeld("Disable", project),
    },
    ["X Right", failing("Space"), "Left Left Left Enter Down Enter Exit"],
  ),
  // The pin has no records of an earlier release, so its fetch works at once.
  route("Y9-refused", catalog([gits(project)], remotes("one", "two")), [
    "X Right Right Enter",
    ...click("Fetch plugins"),
    "Enter Back Left Left Left Left Enter Back Exit",
  ]),
  route("K1", half, form + " Home Right " + cancel),
  route("K2", half, "B Exit"),
  small(59, 20),
  small(60, 19),
  small(59, 19),
  small(59, 20, "Exit"),
  small(60, 19, "Interrupt"),
  route("K5", repository, form + " Release Secondary " + cancel),
  route("K6", repository, form + " Interrupt X Exit"),
  route(
    "K7",
    repository,
    form,
    "Interrupt during a real pending operation and verify once on return",
  ),
  route("K10-install", scopedCatalog, scopedDetail + " Enter Enter Back Back Back Exit"),
  route(
    "K10-fresh",
    catalog(scopedMarkets, scopedOffers, [held(project, false, lib), held(project)]),
    "X Right Right Down Enter Enter Back Back Exit",
  ),
  route(
    "K10-reopen",
    catalog(scopedMarkets, scopedOffers, [held(project, false, lib)]),
    scopedDetail + " Enter Enter Back Back Back Enter Enter Back Back Exit",
  ),
  route(
    "K10-remove",
    scopedInstalled,
    scopedDetail + " End Up Enter End Enter Right Enter Back Back Exit",
  ),
  {
    ...route(
      "K10-refuse",
      scopedCatalog,
      scopedDetail + " Enter",
      "Only Pi races a second install and reports refusal. Compare Back in a separately seeded pair.",
    ),
    restored: route("K10-refuse-restored", scopedInstalled, scopedDetail + " Back Back Back Exit"),
  },
  route("K8", repository, "X Exit B I Exit", "Host reload between browser instances"),
  route(
    "K9",
    catalog([tools(project)], [app, lib]),
    "X Enter Back Down Enter End Enter Back Back Exit",
    "Only Pi delays app until lib settles and waits for app before opening Info.",
  ),
  route(
    "M1",
    catalog(offers.markets, offers.plugins, [
      held(user, false, app, false),
      held(project, false, offers.plugins[0]),
    ]),
    "B I Enter Back Down Enter Back Exit",
  ),
  route("M2", twins, "X I Enter Enter Enter Back Exit"),
  route("M2-space", twins, "X I Space Space Exit"),
  route("M3", twins, removal + "End Enter Enter Back Back Exit"),
  route("M3-confirm", twins, removal + "End Enter Right Enter Exit"),
  { ...cancelRemoval("M3-plain-cancel", [keys.Right, keys.Left]), unstyled: true },
  {
    ...route("M3-plain-confirm", twins, removal + "End Enter Right Enter Exit"),
    unstyled: true,
  },
  route("M3-orphan", dependent, removal + "Down Space End Enter Enter Enter Right Enter Exit"),
  route(
    "N30-options",
    installedRepository,
    "X Right Enter End Up Enter Space Down Space End Enter Enter Back Back Exit",
  ),
  ...[
    ["N33-delete", ""],
    ["N33-keep", "Space "],
  ].map(([id, choice]) =>
    route(
      id,
      installedRepository,
      "X Right Enter End Up Enter " + choice + "End Enter Right Enter Exit",
      "Only Pi has data on the disk, and a dependency whose data goes or stays too.",
    ),
  ),
  route("N31-names", gone, removeFirst + "Right Enter Exit"),
  route(
    "N34-more",
    needed([
      ["app", ["lib"]],
      ["lib", [], unasked],
      ["other", ["lib"]],
    ]),
    removeFirst + "Right Enter Exit",
    "Another Pi removes other after the question, so lib would go too. Pi asks again.",
  ),
  route(
    "N34-fewer",
    needed([
      ["app", ["lib"]],
      ["lib", [], unasked],
    ]),
    removeFirst + "Right Enter Exit",
    "Another Pi installs other after the question, so lib stays.",
  ),
  route(
    "N38-one",
    needed([
      ["lib", [], unasked],
      ["top", ["lib"]],
    ]),
    "X Right Enter End Up Enter End Back Back Exit",
    "The pin offers to remove a dependency that the command refuses to remove.",
  ),
  route(
    "N35-needed",
    needed([
      ["lib", [], unasked],
      ["top", ["lib"]],
    ]),
    "X Right Enter End Up Enter End Back Back Exit",
    "The pin offers to remove a dependency that the command refuses to remove.",
  ),
  route(
    "N36-reload",
    needed([
      ["app", []],
      ["off", ["app"], { enabled: false }],
      ["top", ["app"]],
    ]),
    removeFirst + "Right Enter Exit",
    "Only Pi loads the plugins that stay, and refuses to enable off without app.",
  ),
  route(
    "N37-unreadable",
    catalog(
      [tools(project), { name: "spare", scope: project }],
      [app, { ...app, name: "other", market: "spare" }],
      [held(project), held(project, false, { name: "other", market: "spare" })],
    ),
    "X Right Enter End Up Enter End Back Back Exit",
    "The pin reads no catalog, so none can break.",
  ),
  cancelRemoval("M3-left", [{ ...keys.Left, unchanged: true }]),
  cancelRemoval("M3-arrows", [
    keys.Right,
    { ...keys.Right, unchanged: true },
    keys.Left,
    { ...keys.Left, unchanged: true },
  ]),
  cancelRemoval("M3-tab", [keys.Tab, keys.Tab]),
  cancelRemoval("M3-reverse", [keys["Shift+Tab"], keys["Shift+Tab"]]),
  cancelRemoval("M4-cancel", [{ ...keys.Left, unchanged: true }], layered, retain),
  route("M4-retain", layered, retain, race),
  route("M4-delete", removalFixture(["base"]), removal + "End Enter", race),
  route("M5-space-true", layeredApp(true), "X I Space Exit"),
  route("M5-space-false", layeredApp(false), "X I Space Exit"),
  route("M5-space-absent", layeredApp(), "X I Space Exit"),
  route("M5-form-true", layeredApp(true), toggleForm),
  route("M5-form-false", layeredApp(false), toggleForm),
  route("M5-form-absent", layeredApp(), toggleForm),
  route(
    "E32-base",
    layeredApp(true),
    "X I Enter Enter Space End Enter Up Space End Enter Back Left Left Left Down Enter Back Exit",
  ),
  route(
    "E33-needed",
    catalog(
      both,
      [
        { ...app, name: "core" },
        { ...app, name: "far", dependencies: ["lib"] },
        { ...lib, dependencies: ["core"] },
        { ...app, name: "old", dependencies: ["lib"] },
        needsLib,
      ],
      [
        held(project, false, needsLib),
        { ...held(project, false, lib), autoInstalled: true },
        { ...held(project, false, { ...app, name: "core" }), autoInstalled: true },
        held(project, false, { ...app, name: "old" }, false),
        held(user, false, { ...app, name: "far" }),
        { ...held(user, false, lib), autoInstalled: true },
        { ...held(user, false, { ...app, name: "core" }), autoInstalled: true },
      ],
    ),
    "X I Down Down Down Enter End Enter Back Back Down Enter End Enter Back Back Exit",
  ),
  route(
    "E34-needed",
    catalog(
      [tools(project)],
      [lib, needsLib],
      [held(project, false, needsLib), { ...held(project, false, lib), autoInstalled: true }],
    ),
    "X I Enter End Enter Back Back Exit",
    "The pin disables a plugin that another one needs.",
  ),
  route(
    "E37-part",
    catalog([tools(project)], [app], [held(project, false, app, false)]),
    "X I Enter Back Exit",
    "The result of the pin names nothing that stays out.",
  ),
  route(
    "E38-gone",
    catalog([tools(project)], [app], [held(project)]),
    "X Right Enter Down Back Exit",
    "Only Pi has another process that removes the marketplace. The comparison ends on the page.",
  ),
  route(
    "E35-back",
    catalog(
      [tools(project)],
      [{ ...app, dependencies: ["lib"] }, lib],
      [held(project, false, app, false), { ...held(project, false, lib), autoInstalled: true }],
    ),
    "X I Enter Back Exit",
    "The result of the pin names no dependency.",
  ),
  route(
    "E36-unreadable",
    catalog(
      [tools(project), { name: "spare", scope: project }],
      [lib, { ...app, name: "other", market: "spare" }],
      [held(project, false, lib), held(project, false, { name: "other", market: "spare" })],
    ),
    "X I Enter End Enter Back Back Exit",
    "The pin reads no catalog, so none can break.",
  ),
  route("M6-base", layeredApp(true), removal + confirmed),
  route("M6-local", layeredApp(true), removal + "Right " + confirmed),
  route("N13", numbered, "X Down Down Enter Enter Enter Back End Enter Enter Enter Back Exit"),
  route("N19", numbered, "X End IgnoreDown Exit"),
  route(
    "S1",
    ranked,
    ["X", typed('"code review"'), "Enter", typed("code review"), "Back Back Exit"],
    "Only Pi compares the rows with the typed search command.",
  ),
  route("S2", catalog([tools(project)], [app, formatter, lib, lintOffer], installedApp), [
    "X",
    typed("li"),
    "Enter Tab",
    typed("app"),
    "Enter Shift+Tab Tab Back Exit",
  ]),
  route(
    "S3",
    catalog(
      [
        { ...tools(project), stored: catalogSource(false) },
        { name: "extras", scope: user },
      ],
      [app, { ...lintOffer, market: "extras", version: "2.0.0" }],
    ),
    [
      "X Right Right",
      typed("example"),
      "Enter",
      typed("extr"),
      "Enter",
      typed("demo"),
      "Back Back Exit",
    ],
    privateSource,
  ),
  route("S4", searchable, [
    "X",
    typed("lint"),
    "Enter Right Right Enter Enter",
    ignored("Tab"),
    ignored("Shift+Tab"),
    typed("app"),
    "Enter Back Back Enter Back Back Left Left Back Exit",
  ]),
  route("S6", repository, ["X Right", { ...typed("app"), unchanged: true }, "Exit"]),
  route("S9", searchable, [
    "X",
    typed("app"),
    "Enter Up",
    ignored("Up"),
    "Down",
    slash,
    "Back Exit",
  ]),
  route(
    "S11",
    catalog([tools(project)], [{ ...app, description: "Runs before lint." }, lib, lintOffer]),
    ["X", typed("lint"), "Enter Enter Back Back Exit"],
    "Only Pi sends the text and both keys in one write.",
  ),
  route("S20", searchableInstalled, [
    "X",
    typed("zzz"),
    "Enter Ignore",
    ignored("Space"),
    "Right",
    typed("zzz"),
    "Enter",
    ignored("Space"),
    "Right",
    typed("zzz"),
    "Back Back Enter Enter",
    typed("zzz"),
    "Enter Ignore Back Back Back Exit",
  ]),
  route("S20-long", catalog([tools(project)], [app]), [
    "X Right Right Enter Enter",
    pasted(numberedWords(400)),
    "Enter Back Back Back Exit",
  ]),
  route(
    "S24",
    searchableInstalled,
    [
      "X Right",
      typed("app"),
      "Enter Enter End Up Enter End Enter Right Enter",
      "Left Down Enter Enter Enter Back Right Exit",
    ],
    "Only Pi checks the installation record.",
  ),
  route("N3", catalog([tools(project)], [app, lib, lintOffer], installedApp), [
    "X",
    slash,
    "Right",
    slash,
    "Left",
    slash,
    "Tab",
    slash,
    "Shift+Tab",
    typed("li"),
    "Left",
    ignored("Tab"),
    "Right Back Left Tab Shift+Tab Shift+Tab Shift+Tab Shift+Tab Exit",
  ]),
  route("N9", catalog([tools(project)], [app, formatter, lib, lintOffer]), [
    "X",
    typed("li"),
    "Back Back Exit X",
    typed("li"),
    "Enter Down Back Exit",
  ]),
  route("N14", searchable, [
    "X",
    typed("lint"),
    "Left",
    { name: "Compact browser", columns: 60, rows: 20 },
    { name: "Wide browser", columns: 120, rows: 40 },
    "Back Back Exit",
  ]),
  route("N18", searchable, ["X", ...[..."a? i1"].map(typed), "Back Back", typed("?"), "Back Exit"]),
  route("P8", longCatalog, [
    "X End",
    typed("lib-40"),
    "Back Back Right Right Enter Enter End",
    typed("lib-40"),
    "Back Back Back Back Exit",
  ]),
  route("P1", threeOffers, [
    "X",
    typed("li"),
    ...click("lint"),
    ...click("lint"),
    "Back Back Exit",
  ]),
  route(
    "P2",
    twins,
    [
      removal + "End Enter",
      pointer("press", "Uninstall", true),
      pointer("drag", "Cancel", true),
      pointer("release", "Uninstall", true),
      pointer("press", "Uninstall", true),
      pointer("wheel up", undefined, true),
      pointer("release", "Uninstall", true),
      pointer("press", "Uninstall", true),
      "Right",
      pointer("release", "Uninstall", true),
      pointer("press", "Uninstall", true),
      pointer("release", "Cancel", true),
      ...click("Cancel"),
      "Back Back Exit",
    ],
    "Only Pi compares both scopes' declarations and staged files, resizes with an open press, and removes the plugin.",
  ),
  route(
    "P5",
    catalog([{ name: "extras", scope: project }, tools(user)], [app, { ...lib, market: "extras" }]),
    [
      "X",
      ...click("( ) User"),
      pointer("press", "( ) Project", true),
      pointer("release", "( ) All", true),
      ...click("Filters ^F"),
      ...click("Unavailable"),
      ...click("Unavailable"),
      ...click("[x] Available"),
      pointer("press", "[x] Partial", true),
      pointer("release", "Partial", true),
      "Back Exit",
    ],
  ),
  route("P6", searchable, [
    "X",
    typed("lint"),
    "Enter",
    ...click("⌕ lint"),
    typed(" app"),
    "Ctrl+W",
    pointer("press", "⌕ lint", true),
    pointer("release", "⌕ lint", true),
    "Ctrl+W Ctrl+Y Back Back Exit",
  ]),
  route("P7", searchableInstalled, [
    "X",
    ...click(tabTo("Installed", "›")),
    ...click(tabTo("Browse", "‹")),
    ...click(tabTo("Installed", "›")),
    ...click(tabTo("Browse", "‹")),
    ...click("Filters ^F"),
    ...click("‹ Filters"),
    ...click("lint"),
    ...click("Info"),
    ...click("Info"),
    ...click("‹ Info"),
    "Home Enter",
    ...click("( ) Local"),
    ...click("‹ Install · lint"),
    "Back Right Enter End Up Enter End Enter",
    ...click("Cancel"),
    "Back Back Exit",
  ]),
  route(
    "P7-notice",
    searchable,
    [
      "X Enter Enter Enter",
      // The press clears the notice of one row, and no other row moves.
      pointer("press", "Uninstall"),
      pointer("release", "Uninstall"),
      "Back Exit",
    ],
    "The prototype has no companion probe, so only Pi shows a notice of two rows.",
  ),
  route("P9", longCatalog, [
    "X",
    ...scrollCatalog,
    "Right Right Enter Enter",
    ...scrollCatalog,
    "Back Back Exit",
  ]),
  route("P15", longCatalog, [
    "X PgDn PgDn PgUp PgUp End PgUp Home Right Right Enter Enter PgDn PgDn PgUp PgUp End PgUp Home Back Back Exit",
  ]),
  route(
    "P15-mixed",
    mixedCatalog,
    "X PgDn PgDn Home Right Right Enter Enter PgDn PgDn Home Back Back Exit",
    "The prototype skips plugins where the next page has room for fewer, so only Pi pages through such a list.",
  ),
  route("P18", described(numberedWords(500)), [
    "X Enter End Enter",
    pointer("wheel up", undefined, true),
    pointer("wheel down"),
    ...arrowCell("↓"),
    ...drag("end"),
    "PgUp PgDn Back Up Enter",
    pointer("wheel down"),
    "PgDn Back Back Exit",
  ]),
  route("T2", searchable, [
    "X Right Right Enter Enter",
    typed("code review app"),
    "Home Ctrl+Right End Ctrl+A Alt+F Ctrl+E Alt+B Ctrl+B Ctrl+F Delete",
    "Back Back Back Back Exit",
  ]),
  route("T6", searchable, [
    "X",
    typed("one two three"),
    "Ctrl+W Ctrl+W Ctrl+Y Home Alt+D Alt+D Ctrl+Y Ctrl+W Ctrl+S Ctrl+W Ctrl+Y Back Back Exit",
  ]),
  route(
    "T10",
    catalog(
      [tools(project)],
      [{ ...app, description: "Runs before lint." }, lintOffer],
      installedApp,
    ),
    ["X", typed("lint"), "Ctrl+U Tab", ignored("Ctrl+Y"), slash, "Ctrl+Y Back Back Exit"],
  ),
  route("T11", searchable, [
    "X",
    typed("lint"),
    "Ctrl+U",
    typed("app"),
    "Ctrl+U Ctrl+Y Alt+Y Alt+Y Left",
    ignored("Alt+Y"),
    "Back Back Exit",
  ]),
  route("T12", searchable, [
    "X",
    typed("lint"),
    "Ctrl+U Interrupt X",
    typed("app"),
    ignored("Ctrl+Y"),
    "Back Back Exit",
  ]),
  route(
    "T14",
    searchable,
    [
      "X",
      typed("li"),
      "Enter",
      ignoredPaste("\r\n"),
      pasted("app\r\n"),
      "Left",
      pasted("li\r\n"),
      ignoredPaste("\r\n"),
      "Back Back Exit",
    ],
    "Only Pi compares both scopes' declarations and staged files.",
  ),
  route(
    "T15",
    searchable,
    [
      "X",
      ignoredPaste("li\x07nt"),
      typed("app"),
      "Left",
      ignoredPaste("li\x07nt"),
      "Back Back Exit",
    ],
    "Only Pi compares both scopes' declarations and staged files.",
  ),
  route("T16", searchable, [
    "X",
    ...[..."東京e\u0301"].map(typed),
    "Left Backspace Delete Back Back Exit",
  ]),
  route("T17", searchable, [
    "X",
    typed("alpha bravo charlie delta echo foxtrot golf hotel india juliett kilo l"),
    "Home Back Back Exit",
  ]),
  route(
    "F1",
    catalog(scopedMarkets, [app, lintOffer, { ...lib, market: "extras" }], installedApp),
    "X Ctrl+S Right Right Left Left Ctrl+S Ctrl+S Exit",
  ),
  route(
    "N12",
    catalog(scopedMarkets, [
      { ...app, market: "extras" },
      formatter,
      { ...lib, market: "extras" },
      lintOffer,
    ]),
    "X End Ctrl+S Exit",
    "Only Pi keeps the place of a hidden plugin. The prototype goes to the first row.",
  ),
  route("F21", repository, [
    "X Ctrl+S Ctrl+S Right Right Ctrl+S Ctrl+S Ctrl+S Ctrl+S",
    typed("zzz"),
    "Back Back Exit",
  ]),
  route("F8", threeOffers, ["X End Ctrl+F Up Down Back", typed("li"), "Ctrl+F Back Back Exit"]),
  route("F9", everyStatus, "X Ctrl+F Space Down Down Space Back Exit"),
  route("F12", twoScopes, "X Down Down Ctrl+F End Space Back Exit"),
  route(
    "F15",
    catalog(
      [{ name: "extras", scope: project }, tools(project)],
      [app, { ...lib, market: "extras" }],
    ),
    [
      "X Ctrl+F",
      typed("tools"),
      "Enter Up Enter Down Back Up Up",
      typed("zzz"),
      "Enter Back Back Exit",
    ],
  ),
  route(
    "F19",
    threeOffers,
    ["X", typed("li"), "Enter Ctrl+F End Up Enter Back Ctrl+F End Up Enter Back Back Exit"],
    "Only Pi brings the marker back to a plugin that was not on the first row.",
  ),
  route("F20", catalog([tools(project)], [app], installedApp), "X Ctrl+F Space Back Exit"),
  route("N17", searchable, ["X", typed("li"), "Interrupt X Interrupt X Ctrl+F Interrupt X Exit"]),
  route(
    "N20",
    catalog(
      [{ name: "extras", scope: user }, tools(project)],
      [app, { ...lib, market: "extras" }, lintOffer],
    ),
    ["X", typed("li"), "Ctrl+S Enter Ctrl+F End Up Up Enter Back Interrupt X Exit"],
  ),
  // On the resize page the word stands where the Scope row has its Project option.
  route(
    "L6",
    catalog([tools(project)], [{ ...app, description: "Runs before lint." }, lib, lintOffer]),
    [
      "X",
      typed("lint"),
      "Left",
      { name: "59x20", columns: 59, rows: 20 },
      { name: "Ignore x", text: "x", unchanged: true },
      "Ignore",
      pointer("press", "closes", true),
      pointer("release", "closes", true),
      { name: "Recover search", columns: 60, rows: 20, restore: 2 },
      "Enter Down Back Exit",
    ],
  ),
  route(
    "PN1",
    pendingDisables(false),
    "X Ctrl+S Space Right Right Right Ctrl+S Left Left Left Right Right Right Exit",
  ),
  route("PN2", empty, "X Right Right Right Ignore Exit"),
  route(
    "PN3-project",
    pendingDisables(false),
    "X Right Right Right Ctrl+S Enter Ctrl+S Right Right Left Left Enter Exit",
  ),
  route(
    "PN3-fast",
    empty,
    "X Right Right",
    "Only Pi previews marketplace additions and handles keys sent before a redraw.",
  ),
  route("PN3-both", pendingDisables(false), "X Right Right Right Enter Exit"),
  route("PN3-user", pendingDisables(true), "X Right Right Right Enter Exit"),
  route(
    "PN4",
    pendingFixture([project], [{ scope: project, local: false, plugins: { lint: true } }]),
    [
      "X Right Right Right",
      pointer("press", "Install lint@tools", true),
      pointer("release", "Install lint@tools", true),
      "IgnoreSpace Exit",
    ],
  ),
  route("PN5", empty, [
    "X Right Right Right Right Right Enter Down Right Back Right",
    "Left Left Left Left Left Left Exit",
  ]),
  route("PN6", empty, [
    "X Tab Tab Tab Tab Tab Tab",
    "Shift+Tab Shift+Tab Shift+Tab Shift+Tab Shift+Tab Shift+Tab Interrupt",
  ]),
  route("PN7-wide", empty, [
    "X",
    { name: "Wide strip with logo", columns: 88, rows: 24 },
    ...click("Pending"),
    ...click("Settings"),
    pointer("press", "Help", true),
    { name: "Shrink during Help press", columns: 60, rows: 20 },
    pointer("release", "Help", true),
    pointer("press", "Reload now", true),
    { name: "Grow during Reload press", columns: 100, rows: 32 },
    pointer("release", "Reload now", true),
    ...click("Installed"),
    ...click("Messages"),
    ...click("Marketplaces"),
    ...click("Browse"),
    pointer("press", "Pending", true),
    pointer("release", "Messages", true),
    { name: "Wide strip without logo", columns: 80, rows: 24 },
    pointer("press", "Pending", true),
    { name: "Resize during press", columns: 100, rows: 32 },
    pointer("release", "Pending", true),
    "Exit",
  ]),
  route("PN7-compact", empty, [
    "X",
    { name: "Compact strip", columns: 60, rows: 20 },
    ...click(tabTo("Installed", "›")),
    ...click(tabTo("Marketplaces", "›")),
    ...click(tabTo("Pending", "›")),
    ...click(tabTo("Messages", "›")),
    ...click(tabTo("Settings", "›")),
    ...click(tabTo("Browse", "›")),
    ...click(tabTo("Settings", "‹")),
    pointer("press", tabTo("Browse", "›"), true),
    pointer("release", tabTo("Messages", "‹"), true),
    "Exit",
  ]),
  route("PN8-pending", empty, [
    "X Right Right Right",
    { name: "59x20", columns: 59, rows: 20 },
    "Ignore",
    ignored("Up"),
    { name: "Recover Pending", columns: 60, rows: 20, restore: 3 },
    "Exit",
  ]),
  route("PN8-autoapply", empty, [
    "X Left Enter Down Right",
    { name: "59x20", columns: 59, rows: 20 },
    "Ignore",
    ignored("Up"),
    { name: "Recover Autoapply", columns: 60, rows: 20, restore: 4 },
    "Back Exit",
  ]),
  route(
    "PN9-page",
    pendingFixture([project], [{ ...projectDisable, plugins: { lint: true, app: false } }]),
    [
      "X Right Right Right",
      { ...typed("x"), unchanged: true },
      "IgnoreSpace",
      pointer("wheel down", undefined, true),
      pointer("press", "Install lint@tools", true),
      pointer("release", "Install lint@tools", true),
    ],
  ),
  route(
    "PN9-scroll",
    pendingFixture(
      [project],
      [
        {
          scope: project,
          local: false,
          plugins: Object.fromEntries(
            longCatalog.plugins.slice(0, 24).map(({ name }) => [name, true]),
          ),
        },
      ],
      longCatalog.plugins,
      [longCatalog.plugins.at(-1)],
    ),
    [
      "X",
      { name: "Compact plan", columns: 60, rows: 20 },
      "Right Right Right Down",
      pointer("wheel down"),
      "PgDn",
      ...drag("start"),
      ...drag("end"),
      pointer("press", "Uninstall lib-40@tools", true),
      pointer("release", "Uninstall lib-40@tools", true),
      "PgUp Up",
      { name: "Whole plan", columns: 100, rows: 40 },
    ],
  ),
  route(
    "PN10-held",
    searchableInstalled,
    "X",
    "Only Pi resolves a dependency constraint and computes the held move.",
  ),
  route("PN10-base", searchableInstalled, "X", "Only Pi removes the Base file after installing."),
  route("PN10-invalid", searchableInstalled, "X", "Pi corrupts Local after entry."),
  route("PN10-record", searchableInstalled, "X", "Pi corrupts the record after entry."),
  route("PN10-retained", empty, "X", "Only Pi reads a retained workflow envelope."),
  route(
    "PN11-project",
    pendingFixture([project, user], [projectDisable]),
    "X",
    "Pi breaks the User file before applying Project.",
  ),
  route(
    "PN11-user",
    pendingFixture([project, user], [userDisable]),
    "X",
    "Pi breaks the Project file before applying User.",
  ),
  route("PN12-add", empty, "X Right Right", "Only Pi previews a marketplace addition."),
  route("PN12-remove", repository, "X Right Right", "Only Pi previews a marketplace removal."),
  route(
    "PN13-extra",
    changedPlan,
    "X Right Right Right",
    "Pi adds a second disable before approval.",
  ),
  route("PN13-swap", changedPlan, "X Right Right Right", "Pi swaps the disable before approval."),
  route(
    "PN13-scope",
    pendingFixture([project, user], [projectDisable, { ...userDisable, plugins: { app: true } }]),
    "X Right Right Right",
    "Pi adds User work after Project review.",
  ),
  route(
    "PN12-open",
    repository,
    "X Right Right",
    "Pi holds the removal while the marketplace page opens.",
  ),
  route(
    "PN12-configure",
    {
      ...catalog(
        both,
        [{ ...app, userConfig: { mode: {} } }],
        [held(user), held(project, false, app, false)],
      ),
      sharedCatalog: "tools",
    },
    "X Right Right",
    "Pi keeps Configure selected on User when Apply removes the disabled Project copy.",
  ),
  route(
    "PN13-layer",
    pendingFixture([project], [projectDisable], [app]),
    "X Right Right Right",
    "Pi changes the controlling layer after the Base preview.",
  ),
  route("PN13-holder", searchableInstalled, "X", "Pi adds a marketplace holder during review."),
  route("PN13-dependent", searchableInstalled, "X", "Pi installs a dependent during review."),
  route("PN14", bothDisables, "X Right Right Right", "Pi holds the User lock after review."),
  route(
    "PN15-version",
    searchableInstalled,
    "X",
    "Pi publishes a newer offer and checks the staged skill.",
  ),
  route(
    "PN15-config",
    pendingFixture(
      [project],
      [{ scope: project, local: false, plugins: { app: true, lint: true } }],
      pair,
      [lintOffer],
    ),
    "X Right Right Right",
    "Only Pi checks the missing required option after Apply.",
  ),
  route(
    "PN16",
    empty,
    "X Right Right",
    "Only Pi adds and removes a marketplace without activation.",
  ),
  route(
    "PN17-failure",
    bothDisables,
    "X Right Right Right",
    "Pi retries the failed scope after release.",
  ),
  route(
    "PN17-removal",
    bothDisables,
    "X Right Right Right",
    "Pi replaces a failed disable with removal.",
  ),
  route(
    "PN17-done",
    bothDisables,
    "X Right Right Right",
    "Pi settles the scope outside the picker.",
  ),
  route("PN18", oneDisable, "X Right Right Right", "Pi holds the configuration read across close."),
  route(
    "PN19-install",
    pendingFixture([user], [{ scope: user, local: false, plugins: { app: true } }], pair, []),
    "X Right Right Right Enter",
    "Pi reloads and calls a real MCP tool.",
  ),
  route(
    "PN19-busy",
    oneDisable,
    "X Right Right Right Enter",
    "Pi refuses reload while a tool runs.",
  ),
  route("AA3-ub", empty, [
    "X Left Enter Down Right",
    ...click("Autoapply User Base"),
    "Space Right",
    ...click("Autoapply User Base"),
    "Back Exit",
  ]),
  route("AA3-ul", empty, [
    "X Left Enter Down",
    ...click("Autoapply User Local"),
    "Space Left",
    ...click("Autoapply User Local"),
    "Back Exit",
  ]),
  route("AA3-pb", empty, [
    "X Left Enter Right",
    ...click("Autoapply Project Base"),
    "Space Right",
    ...click("Autoapply Project Base"),
    "Back Exit",
  ]),
  route("AA3-pl", empty, [
    "X Left Enter Right Left",
    ...click("Autoapply Project Local"),
    "Space Left",
    ...click("Autoapply Project Local"),
    "Back Exit",
  ]),
  route("AA4", empty, [
    "X Left Enter",
    pointer("press", "Autoapply User gutter", true),
    pointer("release", "Autoapply User gutter", true),
    pointer("press", "Scope       Base", true),
    pointer("release", "Scope       Base", true),
    pointer("press", "Autoapply User Base", true),
    pointer("release", "Autoapply User Local", true),
    "Back Exit",
  ]),
  route("AA5", { ...empty, projectTrusted: false }, "X Left Enter Down Right Space Back Exit"),
  route(
    "AA6",
    { ...empty, autoapply: { "user:true": true, "project:true": true } },
    "X Left Enter Right Space Space Back Exit",
    "D-PBT-03. Only Pi shows the typed Inherit command in Messages.",
  ),
  route(
    "AA7",
    repository,
    "X Left Enter Down Right Space Back Down Down Down Exit",
    "Only Pi applies the pending installation at reload.",
  ),
  route(
    "AA8-invalid",
    empty,
    "X Left Enter",
    "Only Pi reads a broken sibling after opening the matrix.",
  ),
  route("AA8-lock", empty, "X Left Enter Down Right", "Pi holds the Project lock until Retry."),
  route(
    "AA8-generation",
    repository,
    "X Left Enter Down",
    "Pi replaces the installation record after opening the matrix.",
  ),
  route("AA8-roots", empty, "X Left Enter", "Pi links the scope roots after opening the matrix."),
  route(
    "AA8-done",
    empty,
    "X Left Enter Down Right",
    "Pi resolves the refused save outside the browser.",
  ),
  route(
    "AA9-base",
    { ...empty, autoapply: { "project:false": false } },
    "X Left Enter Down",
    "Pi edits Base between the save and the guarded read.",
  ),
  route("AA9", empty, "X Left Enter Down Right", "Only Pi can delay the save across tab changes."),
  route("AA10", empty, "X Left Enter Down Right", "Only Pi can fail a read after the write."),
  route("AA1", repository, "X Left Enter Space Down Right Enter Space Space Back Exit"),
  route(
    "AA2",
    { ...repository, autoapply: { "project:true": false } },
    "X Left Enter Space Back Exit",
  ),
  route(
    "RS3-data",
    empty,
    "X Left Down Down Enter Down",
    "Pi alone can remove data with no recorded installation.",
  ),
  route(
    "RS4-owners",
    catalog([tools(user)], [app], [held(user)]),
    ["X Left Down Down Enter", ...click("[ ] Keep data"), ...click("User")],
    "Only Pi can verify retained owners.",
  ),
  route(
    "RS1",
    resetStores,
    "X Left Down Down Enter Back Enter",
    "Pi adds the actual file and data review.",
  ),
  route(
    "RS2-project-discard",
    resetStores,
    "X Left Down Down Enter Down",
    "Pi adds the actual file and data review.",
  ),
  route(
    "RS2-user-discard",
    resetStores,
    "X Left Down Down Enter Down Down",
    "Pi adds the actual file and data review.",
  ),
  route(
    "RS2-project-keep",
    resetStores,
    "X Left Down Down Enter End Space Up Up",
    "Pi adds the actual file and data review.",
  ),
  route(
    "RS2-user-keep",
    resetStores,
    "X Left Down Down Enter End Enter Up",
    "Pi adds the actual file and data review.",
  ),
  route("HP1", repository, "X Left End Enter Back Exit"),
  route("HP2", repository, ["X Space", typed("?"), "Down Enter Back Back Exit"]),
  ...helpCommands.map((command, index) =>
    route(
      "HP3-" + command.replaceAll(" ", "-"),
      repository,
      ["X", typed("?"), ...Array(index).fill("Down"), "Back Exit"],
      "The raw replay checks historical documents. Pi checks current syntax, flags, return focus and both stores.",
    ),
  ),
  route(
    "HP4-target",
    repository,
    ["X", typed("?"), "Down Down Down Down Down Down"],
    "Pi describes current Update targets and browser actions.",
  ),
  route("HP5-rewrap", repository, [
    "X",
    { name: "Narrow help", columns: 60, rows: 20 },
    typed("?"),
    "Ignore",
    { ...typed("?"), unchanged: true },
    pointer("wheel up", undefined, true),
    pointer("wheel down"),
    "PgDn PgUp Home",
    ...drag("end"),
    ...click("marketplace update"),
    pointer("press", "marketplace update", true),
    pointer("release", "marketplace list", true),
    pointer("press", "marketplace update", true),
    { name: "Resize during press", columns: 80, rows: 24 },
    pointer("release", "marketplace update", true),
    ...click("marketplace update"),
    { ...typed("?"), unchanged: true },
    { name: "Below minimum", columns: 59, rows: 20 },
    "Ignore",
    ignored("Up"),
    { name: "Restore reference", columns: 100, rows: 32 },
    "Back Up Enter",
    { name: "Narrow reference", columns: 60, rows: 20 },
    "Back Back Exit",
  ]),
  route("HP6-plugin", repository, ["X Enter", typed("?"), "Down Enter Back Back Interrupt"]),
  route("HP6-filters", repository, ["X Ctrl+F", typed("?"), "Down Enter Back Back Interrupt"]),
  route("HP6-markets", repository, ["X Right Right", typed("?"), "Down Enter Back Back Interrupt"]),
  route("HP6-market", repository, [
    "X Right Right Enter",
    typed("?"),
    "Down Enter Back Back Interrupt",
  ]),
  route("HP6-catalog", repository, [
    "X Right Right Enter Enter",
    typed("?"),
    "Down Enter Back Back Interrupt",
  ]),
  route("HP6-settings", repository, ["X Left Down", typed("?"), "Down Enter Back Back Interrupt"]),
  route("HP6-import", repository, [
    "X Left Down Enter Down",
    typed("?"),
    "Down Enter Back Back Interrupt",
  ]),
  route("HP6-reset", repository, [
    "X Left Down Down Enter",
    typed("?"),
    "Down Enter Back Back Interrupt",
  ]),
  route("HP7-installed", repository, ["X Right", typed("?"), "Back Exit"]),
  route("HP7-pending", repository, ["X Right Right Right", typed("?"), "Back Exit"]),
  route("HP7-messages", repository, ["X Left Left", typed("?"), "Back Exit"]),
  route(
    "HP8-edit",
    repository,
    [
      "X",
      typed("a?"),
      "Left",
      pasted("b?\r"),
      "Ctrl+K Back Back Ctrl+F",
      typed("t?"),
      pasted("o?\r"),
      "Ctrl+Y Back Back Back Right Right Ctrl+N",
      typed("local?"),
      pasted("path?\r"),
      "Back",
      typed("?"),
      { ...typed("\x04\x04"), unchanged: true },
      "Interrupt",
    ],
    "Pi checks the editor with a typed list command after closing.",
  ),
  route(
    "RS5-current-current",
    resetCatalog,
    "X Left Down Down",
    "Pi changes record generations and checks the actual target set.",
  ),
  route(
    "RS5-earlier-current",
    resetCatalog,
    "X Left Down Down",
    "Pi changes record generations and checks the actual target set.",
  ),
  route(
    "RS5-current-earlier",
    resetCatalog,
    "X Left Down Down",
    "Pi changes record generations and checks the actual target set.",
  ),
  route(
    "RS5-earlier-earlier",
    resetCatalog,
    "X Left Down Down",
    "Pi changes record generations and checks the actual target set.",
  ),
  route(
    "RS6-earlier-current-project",
    resetCatalog,
    "X Left Down Down",
    "Pi changes generations before choosing one scope.",
  ),
  route(
    "RS6-current-earlier-user",
    resetCatalog,
    "X Left Down Down",
    "Pi changes generations before choosing one scope.",
  ),
  route(
    "RS6-earlier-current-user",
    resetCatalog,
    "X Left Down Down",
    "Pi changes generations before choosing one scope.",
  ),
  route(
    "RS6-current-earlier-project",
    resetCatalog,
    "X Left Down Down",
    "Pi changes generations before choosing one scope.",
  ),
  route(
    "RS7-state",
    resetCatalog,
    "X Left Down Down",
    "Pi damages one file and checks the sibling result.",
  ),
  route(
    "RS7-local",
    resetCatalog,
    "X Left Down Down",
    "Pi damages one file and checks the sibling result.",
  ),
  route(
    "RS7-adapter",
    resetCatalog,
    "X Left Down Down",
    "Pi damages one file and checks the sibling result.",
  ),
  route(
    "RS7-builtin",
    resetCatalog,
    "X Left Down Down",
    "Pi damages one file and checks the sibling result.",
  ),
  route(
    "RS8-repair",
    resetInstalled,
    "X Left Down Down",
    "Pi replaces a target between review and consent.",
  ),
  route(
    "RS8-downgrade",
    resetInstalled,
    "X Left Down Down",
    "Pi replaces a target between review and consent.",
  ),
  route(
    "RS8-replace",
    resetInstalled,
    "X Left Down Down",
    "Pi replaces a target between review and consent.",
  ),
  route(
    "RS8-data",
    resetInstalled,
    "X Left Down Down",
    "Pi replaces a target between review and consent.",
  ),
  route(
    "RS8-config",
    resetInstalled,
    "X Left Down Down",
    "Pi replaces a target between review and consent.",
  ),
  route(
    "RS9-project-kept",
    resetCatalog,
    "X Left Down Down Enter End Space Home",
    "Pi holds a scope lock and checks the retry policy.",
  ),
  route(
    "RS9-user-kept",
    resetCatalog,
    "X Left Down Down Enter End Space Home",
    "Pi holds a scope lock and checks the retry policy.",
  ),
  route(
    "RS9-project-removed",
    resetCatalog,
    "X Left Down Down Enter",
    "Pi holds a scope lock and checks the retry policy.",
  ),
  route(
    "RS9-user-removed",
    resetCatalog,
    "X Left Down Down Enter",
    "Pi holds a scope lock and checks the retry policy.",
  ),
  route(
    "RS10-resolved",
    resetCatalog,
    "X Left Down Down",
    "Pi repairs a record before reopening the message.",
  ),
  route(
    "RS11-close",
    installedRepository,
    "X Left Down Down Enter Down",
    "Pi holds the rebuild across close.",
  ),
  route(
    "RS12-activate",
    catalog([tools(user)], [app], [held(user)]),
    "X Left Down Down Enter Down Down",
    "Pi checks the live skill and server after rebuilding.",
  ),
  route(
    "RS13-base",
    installedRepository,
    "X Left Enter Down",
    "Pi replaces the record and deletes Base before Autoapply.",
  ),
  route("RS14-old", resetInstalled, "X Left Down Down", "Pi makes User unreadable before preview."),
  route(
    "RS14-invalid",
    resetInstalled,
    "X Left Down Down",
    "Pi makes User unreadable before preview.",
  ),
  route("RS14-new", resetInstalled, "X Left Down Down", "Pi makes User unreadable before preview."),
  route("RS15-alias", personal, "X Left Down Down Enter", "Pi aliases the roots before preview."),
  route(
    "RS16-marked",
    personal,
    "X Left Down Down Enter Down",
    "Pi writes the legacy MCP file before preview.",
  ),
  route(
    "RS17-apply",
    installedRepository,
    "X Left Down Down Enter Down",
    "Pi damages a skill after preview.",
  ),
  route(
    "RS18-replaced",
    resetCatalog,
    "X Left Down Down Enter",
    "Pi changes the target after a failed sweep and retry.",
  ),
  route(
    "RS19-local",
    empty,
    "X Left Down Down Enter",
    "Pi reads the missing Local marketplace during preview and excludes Project.",
  ),
  route(
    "RS20-links",
    empty,
    "X Left Down Down Enter",
    "Pi previews and removes the two links to the same data file across scopes.",
  ),
  route("IM1", empty, "X Left Down Enter Down Back Enter Back"),
  route("IM2", empty, "X Left Down Enter", "Only Pi can read the two Claude settings files."),
  route(
    "IM3-project",
    catalog([{ name: "spare", scope: user }], []),
    "X Left Down Enter Down",
    "Pi imports Project and preserves User files.",
  ),
  route(
    "IM3-user",
    catalog([{ name: "spare", scope: project }], []),
    "X Left Down Enter Down Down",
    "Pi imports User and preserves Project files.",
  ),
  route(
    "IM3-up",
    catalog([{ name: "spare", scope: user }], []),
    "X Left Down Enter End Up",
    "Pi imports Project and preserves User files.",
  ),
  route(
    "IM4",
    empty,
    [
      "X Left Down Enter",
      pointer("press", "Project", true),
      pointer("drag", "User", true),
      pointer("release", "User", true),
      pointer("press", "User", true),
      { name: "Resize during User press", columns: 80, rows: 24 },
      pointer("release", "User", true),
      ...click("Project"),
    ],
    "Pi checks both stores before the second click imports Project.",
  ),
  route(
    "IM5",
    catalog(
      [tools(project)],
      [app, { ...app, name: "bad", partial: true }],
      [held(project, false, app, false)],
    ),
    "X Left Down Enter Down",
    "Pi imports Project settings and counts skipped and failed items separately.",
  ),
  route("IM6", empty, "X Left Down Enter", "Pi finds no Claude settings."),
  route("IM7", empty, "X Left Down Enter", "Pi imports a marketplace twice."),
  route("IM8", empty, "X Left Down Enter", "Pi redacts credentials from the actual errors."),
  route("IM9", empty, "X Left Down Enter", "Pi holds the User lock until Retry."),
  route("IM10", empty, "X Left Down Enter", "Pi resolves a failed import outside the browser."),
  route("IM11", empty, "X Left Down Enter", "Pi delays the settings read across two browsers."),
  route(
    "IM12",
    catalog([tools(user)], [lib], [held(user, false, lib)]),
    "X Left Down Enter",
    "Pi imports an app, updates its dependency and loads its skill and server.",
  ),
  route(
    "IM13-repair",
    installedRepository,
    "X Left Down Enter",
    "Pi fails a Project declaration write and retries only that scope.",
  ),
  ...[
    ["IM14-enable", "Pi blocks the Project declaration write and retries the pending enable."],
    ["IM15-before", "Pi hides Retry after a manual repair before Messages opens."],
    ["IM16-visible", "Pi checks for a manual repair when the user selects Retry."],
  ].map(([id, boundary]) =>
    route(
      id,
      catalog([tools(project)], [app], [held(project, false, app, false)]),
      "X Left Down Enter Down",
      boundary,
    ),
  ),
  // The pin only closes at Reload now, so the comparison stops before it.
  route("Z1-key", repository, "X Enter Enter Enter Back Exit"),
  route("Z2-click", installedRepository, "X Right Space Exit"),
  route("Z3-settings", installedRepository, [
    "X Left",
    ignored("Ctrl+R"),
    { ...typed("app"), unchanged: true },
    "Right Shift+Tab Down Down Down Exit",
  ]),
  route("Z4-busy", installedRepository, "X Right Enter Enter Back Exit"),
  route(
    "Z5-journey",
    catalog([gits(project)], [remotely(ghp)]),
    "X Enter Down Enter Up Enter Enter Back Left Left Exit",
  ),
  route(
    "V5-journey",
    catalog([tools(user), { name: "extras", scope: user, local: false }], [app, kitOfExtras]),
    ["X Space", typed("kit"), "Enter Space i Up Enter Back Down Enter Back Exit"],
  ),
  route(
    "V30-journey",
    catalog(
      [tools(project)],
      [app, { ...app, name: "kit", dependencies: ["lib@tools"] }, lib],
      [
        outdated(app),
        held(project, false, { ...app, name: "kit" }),
        { ...held(project, false, lib), ...unasked },
      ],
    ),
    "X Right Enter Down Enter Enter Down Enter Space End Enter Back Down Enter End Up Enter " +
      "End Enter Right Enter Ctrl+A End Enter End Enter Back Left Left Left Exit",
  ),
  route("G1-empty", repository, "X Left Left Exit"),
  route("G2-list", twoResults, [
    "X Right Enter End Up Enter End Enter Right Enter Back",
    "Down Space Left Left Left Down Up End Home Exit",
  ]),
  route("G3-scope", twoResults, [
    "X Right Down Space Left Left Left Ctrl+S Right Right Right",
    "Enter End Up Enter End Enter Right Enter Back Left Left Left Ctrl+S Ctrl+S Exit",
  ]),
  route("G4-page", twoResults, [
    "X Right Enter End Up Enter End Enter Right Enter Back",
    "Down Space Left Left Left Down Enter Down Up Enter Back Down Back Exit",
  ]),
  route("G5-gone", repository, "X Enter Enter Enter Back Left Left Enter Back Exit"),
  route("G6-dismiss", threeHeld, [
    "X Right Space Down Space Down Space Left Left Left",
    "Down Enter End Enter Enter End Enter Exit",
  ]),
  route("G7-many", catalog([tools(project)], [lib], [held(project, false, lib)]), [
    "X Right " + Array(101).fill("Space").join(" ") + " Left Left Left End Exit",
  ]),
  route("G8-reopen", repository, "X Enter Enter Enter Back Exit"),
  route("G9-cancel", twoHeld, [
    "X Right Space Down Space Left Left Left",
    "Ctrl+L Enter Ctrl+L Right Left Tab Back Exit",
  ]),
  route("G10-clear", repository, "X Enter Enter Enter Back Left Left Ctrl+L Right Enter Exit"),
  route("G11-error", twoResults, [
    "X Right Enter End Up Enter End Enter Right Enter",
    "Down Back Down Space Down Exit",
  ]),
  route(
    "G12-fade",
    twoOfUser,
    "X Right Down Space Down Exit",
    "Pi waits in a scenario until the result goes by itself.",
  ),
  // The catalog has a box for the remote plugin and none for the installed one. The page of
  // the marketplace behind it packs its rows on a small screen, as in Q1.
  route("G13-market", catalog([gits(project)], [inGits, ...remotes("one")]), [
    "X Right Right Enter",
    ...click("Fetch plugins"),
    "Enter Back Left Left Left Left Enter Enter Enter Enter Enter Enter Back",
  ]),
  // The pin ends each operation at once. These routes send the keys of the
  // scenarios, and the scenarios check what Pi shows while an operation runs.
  route("W1-move", siblingsOfProject, [
    "X Enter Enter Enter Back",
    typed("li"),
    "Enter Enter Down Enter Back Back Right Exit",
  ]),
  route(
    "W2-busy",
    catalog(resultMarkets, [app, lib, kitOfSpare], [held(user, false, kitOfSpare)]),
    "X Right Space Left Enter Enter Enter Back Enter Down Back Right Right Right Right Right Down Down Down Exit",
    "Only Pi can hold an installation open and refuse a second action on Pending and Settings.",
  ),
  route("W3-late", catalog([tools(project)], [app, lib, lintOffer]), [
    "X Enter Enter Enter Back",
    typed("li"),
    "Left Back Back Exit",
  ]),
  route("W4-closed", siblingsOfProject, "X Enter Enter Enter Back Exit"),
  route("W5-toggle", twoHeld, "X Right Down Space Exit"),
  route("W6-away", twoHeld, "X Right Space Down Right Left Exit"),
  route("W7-unread", twoHeld, "X Right Down Space Left Left Left Enter Back Exit"),
  route(
    "W8-gone",
    catalog(
      [tools(project), { name: "extras", scope: project }],
      [app, { ...lib, market: "extras" }],
      [held(project)],
    ),
    "X Right Space Right Enter Enter Enter Enter Back Back Back Back Exit",
  ),
  route("W9-reopen", siblingsOfProject, "X Enter Enter Enter Interrupt"),
  // The pin has one browser at a time. This is the failure of the lower one.
  route("W10-below", { ...siblingsOfProject, failure: lockHeld("Install", project) }, [
    "X Enter Enter",
    fails,
    "Back Exit",
  ]),
  {
    ...route("L5", searchable, ["X", typed("lint"), "Enter Enter Enter Home Back Back Back Exit"]),
    unstyled: true,
  },
);

const viewports = [
  [60, 20],
  [61, 21],
  [79, 24],
  [80, 24],
  [100, 32],
];
const appearances = [{ theme: "dark" }, { theme: "light" }, { theme: "dark", noColor: true }];

// These routes shrink the terminal themselves.
const shrinks = ({ id }) => id === "L6" || id.startsWith("K4-") || id.startsWith("PN8-");

function viewportEvents(scenario, columns, rows) {
  const events = shrinks(scenario)
    ? scenario.events.map((event) =>
        event.restore !== undefined ? { ...event, columns, rows } : event,
      )
    : scenario.events.filter(
        (event) =>
          !event.columns ||
          scenario.id === "PN7-wide" ||
          scenario.id === "IM4" ||
          (scenario.id === "HP5-rewrap" && (columns !== 60 || event.name !== "Narrow help")) ||
          (scenario.id === "PN9-scroll" && (event.columns !== columns || event.rows !== rows)),
      );
  if (scenario.id === "IM4" && columns === 80) {
    const resize = events.findIndex((event) => event.columns);
    events[resize] = { ...events[resize], columns: 100, rows: 32 };
  }

  // The command list starts below the fold on short terminals. Page through
  // the shortcuts to bootstrap before counting Down presses from it.
  if (/^HP(?:1$|2$|3-|4-|6-|7-)/u.test(scenario.id)) {
    const start = events.findIndex((step) => step.text === (scenario.id === "HP1" ? "\r" : "?"));
    const pages = { 60: 3, 61: 3, 79: 2, 80: 2, 100: 1 }[columns];
    events.splice(start + 1, 0, ...Array(pages).fill(keys.PgDn));
  }

  return events;
}

export function* journeys(scenario, all) {
  const size = shrinks(scenario) ? [60, 20] : [120, 40];
  if (!all || size[0] === 120) {
    yield { ...scenario, columns: size[0], rows: size[1], theme: "dark" };
  }

  if (!all) {
    return;
  }

  for (const appearance of appearances) {
    for (const [columns, rows] of viewports) {
      const events = viewportEvents(scenario, columns, rows);
      if (columns === 60 && !shrinks(scenario)) {
        events.splice(
          1,
          0,
          { name: "Below minimum width", columns: 59, rows: 20 },
          { name: "Ignore Right", text: installed.text, unchanged: true },
          { name: "Recover width", columns, rows, restore: 0 },
          { name: "Below minimum height", columns: 60, rows: 19 },
          { name: "Ignore Enter", text: "\r", unchanged: true },
          { name: "Recover height", columns, rows, restore: 0 },
        );
      }

      yield { ...scenario, ...appearance, columns, rows, events };
    }
  }
}

// Feature, exact title and examples. Each row identifies one production branch,
// all example values, its one-based outcome step and the isolated fault to inject.
const branches = [
  [
    "configure",
    "Configure keeps a question mark private",
    [["A8-configure", [], 16, "exposed secret"]],
  ],
  ["help", "Help opens from Settings and returns to Help", [["HP1", [], 10, "lost focus"]]],
  ["help", "Help opens a reference from the current page", [["HP2", [], 14, "wrong check"]]],
  [
    "help",
    "Help describes every plugin and marketplace command",
    [
      ["HP3-bootstrap", ["0", "bootstrap", "bootstrap", "none"], 12, "wrong command"],
      ["HP3-browse", ["1", "browse", "browse", "none"], 12, "wrong command"],
      [
        "HP3-list",
        [
          "2",
          "list",
          "list [<marketplace>]",
          "--installed --available --unavailable --partial --remote --scope user|project",
        ],
        12,
        "wrong command",
      ],
      [
        "HP3-info",
        ["3", "info", "info <plugin>@<marketplace>", "--fetch --scope user|project"],
        12,
        "wrong command",
      ],
      [
        "HP3-search",
        [
          "4",
          "search",
          "search <term>...",
          "--installed --available --unavailable --partial --remote --limit <n> --scope user|project",
        ],
        12,
        "wrong command",
      ],
      [
        "HP3-install",
        [
          "5",
          "install",
          "install <plugin>@<marketplace>",
          "--map-model --partial --local --config KEY=VALUE --scope user|project",
        ],
        12,
        "wrong command",
      ],
      [
        "HP3-update",
        [
          "6",
          "update",
          "update [<plugin>@<marketplace> | @<marketplace>]",
          "--map-model --partial --local --scope user|project",
        ],
        12,
        "wrong command",
      ],
      [
        "HP3-fetch",
        ["7", "fetch", "fetch [<plugin>@<marketplace> | @<marketplace>]", "--scope user|project"],
        12,
        "wrong command",
      ],
      [
        "HP3-reinstall",
        [
          "8",
          "reinstall",
          "reinstall [<plugin>@<marketplace> | @<marketplace>]",
          "--keep-data --local --scope user|project",
        ],
        12,
        "wrong command",
      ],
      [
        "HP3-enable",
        ["9", "enable", "enable <plugin>@<marketplace>", "--local --scope user|project"],
        12,
        "wrong command",
      ],
      [
        "HP3-disable",
        ["10", "disable", "disable <plugin>@<marketplace>", "--local --scope user|project"],
        12,
        "wrong command",
      ],
      [
        "HP3-uninstall",
        [
          "11",
          "uninstall",
          "uninstall <plugin>@<marketplace>",
          "--keep-data --prune --local --scope user|project",
        ],
        12,
        "wrong command",
      ],
      [
        "HP3-prune",
        ["12", "prune", "prune", "--dry-run --scope user|project"],
        12,
        "wrong command",
      ],
      ["HP3-pending", ["13", "pending", "pending", "--scope user|project"], 12, "wrong command"],
      ["HP3-apply", ["14", "apply", "apply", "--scope user|project"], 12, "wrong command"],
      [
        "HP3-reset",
        ["15", "reset", "reset", "--keep-data --scope user|project"],
        12,
        "wrong command",
      ],
      [
        "HP3-autoapply",
        ["16", "autoapply", "autoapply [on|off|inherit]", "--local --scope user|project"],
        12,
        "wrong command",
      ],
      ["HP3-import", ["17", "import", "import", "--scope user|project"], 12, "wrong command"],
      ["HP3-reload", ["18", "reload", "reload", "none"], 12, "wrong command"],
      [
        "HP3-marketplace-add",
        ["19", "marketplace add", "marketplace add <source>", "--local --scope user|project"],
        12,
        "wrong command",
      ],
      [
        "HP3-marketplace-remove",
        ["20", "marketplace remove", "marketplace remove <name>", "--local --scope user|project"],
        12,
        "wrong command",
      ],
      [
        "HP3-marketplace-info",
        ["21", "marketplace info", "marketplace info <name>", "--scope user|project"],
        12,
        "wrong command",
      ],
      [
        "HP3-marketplace-list",
        ["22", "marketplace list", "marketplace list", "--scope user|project"],
        12,
        "wrong command",
      ],
      [
        "HP3-marketplace-update",
        ["23", "marketplace update", "marketplace update [<name>]", "--scope user|project"],
        12,
        "wrong command",
      ],
      [
        "HP3-marketplace-autoupdate",
        [
          "24",
          "marketplace autoupdate",
          "marketplace autoupdate [<name>]",
          "--local --scope user|project",
        ],
        12,
        "wrong command",
      ],
      [
        "HP3-marketplace-noautoupdate",
        [
          "25",
          "marketplace noautoupdate",
          "marketplace noautoupdate [<name>]",
          "--local --scope user|project",
        ],
        12,
        "wrong command",
      ],
      [
        "HP3-configure",
        ["26", "configure", "configure [<plugin>@<marketplace> [KEY=VALUE ...]]", "none"],
        12,
        "wrong command",
      ],
      ["HP3-help", ["27", "help", "help [marketplace|search]", "none"], 12, "wrong command"],
      [
        "HP3-marketplace-help",
        ["28", "marketplace help", "marketplace help", "none"],
        12,
        "wrong command",
      ],
    ],
  ],
  [
    "help",
    "Help distinguishes flags from browser choices",
    [["HP4-target", [], 10, "wrong target"]],
  ],
  [
    "help",
    "Help keeps the same command after rewrap",
    [["HP5-rewrap", [], 24, "wrong marketplace default"]],
  ],
  [
    "help",
    "Help returns to the original action",
    [
      ["HP6-plugin", ["Enter", "Install"], 14, "lost focus"],
      ["HP6-filters", ["Ctrl+F", "[ ] Installed"], 14, "lost focus"],
      ["HP6-markets", ["Right Right", "tools [project]"], 14, "lost focus"],
      ["HP6-market", ["Right Right Enter", "Browse plugins (1)"], 14, "lost focus"],
      [
        "HP6-catalog",
        ["Right Right Enter Enter", "○ app (available)  [project]"],
        14,
        "lost focus",
      ],
      ["HP6-settings", ["Left Down", "Import"], 14, "lost focus"],
      ["HP6-import", ["Left Down Enter Down", "Project"], 14, "lost focus"],
      ["HP6-reset", ["Left Down Down Enter", "All"], 14, "lost focus"],
    ],
  ],
  [
    "help",
    "Help restores an empty tab",
    [
      [
        "HP7-installed",
        ["Right", "No plugins installed. Install one from Browse."],
        10,
        "lost row",
      ],
      [
        "HP7-pending",
        ["Right Right Right", "No pending changes. Configuration edits appear here."],
        10,
        "lost row",
      ],
      [
        "HP7-messages",
        ["Left Left", "No messages. Operation results appear here."],
        10,
        "lost row",
      ],
    ],
  ],
  [
    "help",
    "Help leaves a typed or pasted question mark in its field",
    [["HP8-edit", [], 21, "lost question mark"]],
  ],
  [
    "reset",
    "Reset reviews the incompatible scopes after Browse opens",
    [
      [
        "RS5-current-current",
        ["current", "current", "Project and User", "scopes", "deleted", "deleted"],
        17,
        "lost result",
      ],
      [
        "RS5-earlier-current",
        ["earlier", "current", "Project", "scope", "deleted", "kept"],
        17,
        "lost result",
      ],
      [
        "RS5-current-earlier",
        ["current", "earlier", "User", "scope", "kept", "deleted"],
        17,
        "lost result",
      ],
      [
        "RS5-earlier-earlier",
        ["earlier", "earlier", "User and Project", "scopes", "deleted", "deleted"],
        17,
        "lost result",
      ],
    ],
  ],
  [
    "reset",
    "Reset honors a single choice during recovery",
    [
      [
        "RS6-earlier-current-project",
        ["earlier", "current", "Project", "Down", "project", "user"],
        18,
        "changed project",
      ],
      [
        "RS6-current-earlier-user",
        ["current", "earlier", "User", "Down Down", "user", "project"],
        18,
        "changed project",
      ],
      [
        "RS6-earlier-current-user",
        ["earlier", "current", "User", "Down Down", "user", "project"],
        18,
        "changed project",
      ],
      [
        "RS6-current-earlier-project",
        ["current", "earlier", "Project", "Down", "project", "user"],
        18,
        "changed project",
      ],
    ],
  ],
  [
    "reset",
    "Reset refuses an unsafe recovery without losing the other result",
    [
      ["RS7-state", ["state.json"], 18, "lost sweep"],
      ["RS7-local", ["claude-plugins.local.json"], 18, "lost sweep"],
      ["RS7-adapter", ["mcp-adapter.json"], 18, "lost sweep"],
      ["RS7-builtin", ["mcp.json"], 18, "lost sweep"],
    ],
  ],
  [
    "reset",
    "Reset refuses a changed preview",
    [
      ["RS8-repair", ["earlier", "Project", "repairing the record"], 20, "write on cancel"],
      ["RS8-downgrade", ["earlier", "Project", "downgrading user"], 20, "write on cancel"],
      ["RS8-replace", ["current", "Project and User", "replacing a plugin"], 20, "write on cancel"],
      ["RS8-data", ["current", "Project and User", "adding data"], 20, "write on cancel"],
      [
        "RS8-config",
        ["current", "Project and User", "changing the declarations"],
        20,
        "write on cancel",
      ],
    ],
  ],
  [
    "reset",
    "Reset retries only the unfinished scope",
    [
      [
        "RS9-project-kept",
        [
          "project",
          "user",
          "Project",
          "User",
          "Enter End Space Home",
          "kept",
          "Keep saved plugin data.",
          "project --keep-data",
          "kept",
        ],
        26,
        "wrong retry",
      ],
      [
        "RS9-user-kept",
        [
          "user",
          "project",
          "User",
          "Project",
          "Enter End Space Home",
          "kept",
          "Keep saved plugin data.",
          "user --keep-data",
          "kept",
        ],
        26,
        "wrong retry",
      ],
      [
        "RS9-project-removed",
        [
          "project",
          "user",
          "Project",
          "User",
          "Enter",
          "removed",
          "Delete saved plugin data before rebuilding.",
          "project",
          "deleted",
        ],
        26,
        "wrong retry",
      ],
      [
        "RS9-user-removed",
        [
          "user",
          "project",
          "User",
          "Project",
          "Enter",
          "removed",
          "Delete saved plugin data before rebuilding.",
          "user",
          "deleted",
        ],
        26,
        "wrong retry",
      ],
    ],
  ],
  [
    "reset",
    "Reset retries only unresolved recovery work",
    [["RS10-resolved", [], 20, "stale retry"]],
  ],
  [
    "reset",
    "Reset keeps its result after closing during rebuild",
    [["RS11-close", [], 23, "lost result"]],
  ],
  [
    "reset",
    "Reset activates the rebuilt skill and server",
    [["RS12-activate", [], 14, "lost notice"]],
  ],
  [
    "reset",
    "Reset restores a missing base file after Autoapply refuses an old record",
    [["RS13-base", [], 21, "newer version"]],
  ],
  [
    "reset",
    "Reset leaves both scopes intact when an unreadable user record blocks Project",
    [
      [
        "RS14-old",
        ['as release "0.23.0" wrote it', "with a schema version this release does not read"],
        17,
        "write on cancel",
      ],
      [
        "RS14-invalid",
        [
          "with a nonnumeric schema version before the reset",
          "with a schema version this release does not read",
        ],
        17,
        "write on cancel",
      ],
      [
        "RS14-new",
        [
          "with a schema version this release does not read",
          "with a schema version this release does not read",
        ],
        17,
        "write on cancel",
      ],
    ],
  ],
  [
    "reset",
    "Reset refuses aliased roots before showing a destructive action",
    [["RS15-alias", [], 10, "lost result"]],
  ],
  [
    "reset",
    "Reset removes marked servers without a project installation folder",
    [["RS16-marked", [], 18, "lost server owner"]],
  ],
  [
    "reset",
    "Reset suggests Apply after a successful sweep and failed rebuild",
    [["RS17-apply", [], 15, "stale retry command"]],
  ],
  [
    "reset",
    "Reset rejects a changed target after opening a retry",
    [["RS18-replaced", [], 24, "write on cancel"]],
  ],
  [
    "update-marketplace",
    "A marketplace update names what happened to its plugins",
    [["MU5-moved", [], 13, "lost plugin line"]],
  ],
  [
    "update-marketplace",
    "A marketplace update keeps staging and MCP warnings in Messages",
    [["MU5-notices", [], 14, "lost staging warning"]],
  ],
  [
    "update-marketplace",
    "A marketplace update ends by itself after the browser closes",
    [["MU5-closed", [], 19, "lost notice"]],
  ],
  [
    "update-marketplace",
    "A marketplace update names the plugins that stayed behind",
    [["MU5-held", [], 17, "lost retry"]],
  ],
  [
    "update-marketplace",
    "An update that finds nothing new asks for no reload",
    [["MU6", [], 8, "lost result"]],
  ],
  [
    "update-marketplace",
    "Updating the marketplaces of both scopes",
    [["MU3-all", [], 16, "lost result"]],
  ],
  [
    "update-marketplace",
    "Updating the marketplaces of one scope leaves the other alone",
    [["MU3-user", [], 16, "lost result"]],
  ],
  [
    "update-marketplace",
    "One marketplace that cannot be reached does not stop the others",
    [["MU4", [], 14, "lost result"]],
  ],
  [
    "update-marketplace",
    "A kept download says that the marketplace was not updated",
    [["MU4-kept", [], 11, "lost retry"]],
  ],
  [
    "update-marketplace",
    "Retry of several marketplaces goes on after the browser closes",
    [["MU4-closed", [], 31, "wrong reason"]],
  ],
  [
    "update-marketplace",
    "A marketplace that another terminal removes during an update is named",
    [["MU7", [], 19, "wrong reason"]],
  ],
  [
    "marketplace",
    "One session fills an empty browser and empties it again",
    [["MJ1", [], 45, "lost row"]],
  ],
  [
    "marketplace",
    "A resize keeps the action under a marketplace form and safely leaves Info",
    [["MV4-hidden", [], 11, "lost focus"]],
  ],
  [
    "marketplace",
    "A resize keeps the marked action of a marketplace",
    [["MV4", [], 13, "lost focus"]],
  ],
  ["update-marketplace", "Updating a marketplace from its page", [["MU1", [], 9, "lost row"]]],
  [
    "update-marketplace",
    "A refreshed catalog renews the counts and the offers",
    [["MU2", [], 9, "lost row"]],
  ],
  ["add-marketplace", "A marketplace is added from its folder", [["AD1", [], 15, "lost focus"]]],
  [
    "add-marketplace",
    "Source and the search share what was cut",
    [["AD2-cut", [], 19, "lost cut"]],
  ],
  [
    "add-marketplace",
    "A long source keeps its caret in sight",
    [["AD2-long", [], 10, "wrong caret"]],
  ],
  [
    "add-marketplace",
    "Delete, Home and End keep their rules in Source",
    [["AD3", [], 12, "wrong caret"]],
  ],
  [
    "add-marketplace",
    "A paste into Source never submits",
    [["AD4-paste", [], 5, "submitted paste"]],
  ],
  [
    "add-marketplace",
    "Keys of the browser are text in Source",
    [["AD4-text", [], 6, "unwanted text"]],
  ],
  ["add-marketplace", "An empty source is asked for", [["AD5", [], 3, "lost result"]]],
  [
    "add-marketplace",
    "A refused source stays and can be corrected",
    [["AD6", [], 7, "wrong caret"]],
  ],
  [
    "add-marketplace",
    "Retry of a refused add keeps its source, scope and configuration",
    [["AD6-retry", [], 9, "lost retry"]],
  ],
  [
    "add-marketplace",
    "Adding a marketplace shows it although the scope hides it",
    [["AD7-scope", [], 11, "lost row"]],
  ],
  [
    "add-marketplace",
    "Adding a marketplace clears only a search that hides it",
    [["AD7-search", [], 17, "lost row"]],
  ],
  [
    "add-marketplace",
    "Adding the same source again says that it is there",
    [["AD8-same", [], 12, "lost result"]],
  ],
  [
    "add-marketplace",
    "Adding the same source to Local declares it there",
    [["AD8-local", [], 12, "lost result"]],
  ],
  [
    "add-marketplace",
    "Another source under a recorded name is refused with the recorded one",
    [["AD9", [], 12, "lost result"]],
  ],
  [
    "add-marketplace",
    "Adding a name that the other scope has keeps the choices about it",
    [["AD10", [], 8, "lost focus"]],
  ],
  [
    "add-marketplace",
    "A credential in a source stays in its field",
    [["AD11", [], 24, "leaked source"]],
  ],
  [
    "add-marketplace",
    "A malformed address keeps the password inside the source field",
    [["AD11-slash", [], 11, "leaked source"]],
  ],
  [
    "add-marketplace",
    "A source reaches the command as it was typed",
    [
      [
        "AD12-blank",
        [
          "\\u0020\\u0020../home/marketplaces/my tools\\u0020",
          "../home/marketplaces/my tools",
          '"../home/marketplaces/my tools"',
        ],
        8,
        "lost row",
      ],
      [
        "AD12-quote",
        [
          "../home/marketplaces/it's \\u0022tools\\u0022",
          '../home/marketplaces/it\'s "tools"',
          '"../home/marketplaces/it\'s "\'"\'"tools"\'"\'',
        ],
        8,
        "lost row",
      ],
      [
        "AD12-home",
        ["~/marketplaces/tools", "~/marketplaces/tools", "~/marketplaces/tools"],
        8,
        "lost row",
      ],
    ],
  ],
  [
    "add-marketplace",
    "A source that looks like an option is a source",
    [["AD12-dash", [], 7, "parsed option"]],
  ],
  [
    "add-marketplace",
    "Messages identifies an Add source that needs the form",
    [["AD12-message", [], 10, "option as source"]],
  ],
  [
    "add-marketplace",
    "Adding a marketplace installs the dependency that waited for it",
    [["AD12-needed", [], 13, "lost result"]],
  ],
  [
    "add-marketplace",
    "An add ends by itself after the browser closes",
    [["AD12-closed", [], 24, "lost notice"]],
  ],
  [
    "add-marketplace",
    "An add that ends late leaves the form that the user opened meanwhile",
    [["AD12-left", [], 18, "lost focus"]],
  ],
  [
    "bootstrap",
    "Bootstrap adds nothing when the marketplace has arrived",
    [["BS4-action", [], 10, "lost result"]],
  ],
  [
    "bootstrap",
    "Retry of Bootstrap adds nothing when the marketplace has arrived",
    [["BS4-retry", [], 13, "lost result"]],
  ],
  [
    "bootstrap",
    "Bootstrap leaves a marketplace added in User Local alone",
    [["BS4-local", [], 19, "skipped bootstrap command"]],
  ],
  [
    "bootstrap",
    "Bootstrap leaves a marketplace added in Project alone",
    [["BS4-project", [], 19, "skipped bootstrap command"]],
  ],
  [
    "bootstrap",
    "Retry of Bootstrap leaves a marketplace added in Project alone",
    [["BS4-retry-project", [], 18, "lost result"]],
  ],
  ["browse", "Both commands keep an empty browser open", [["E1", [], 11, "lost row"]]],
  [
    "bootstrap",
    "Bootstrap is the first control of an empty browser",
    [["BS1", [], 16, "unexpected request"]],
  ],
  [
    "bootstrap",
    "Bootstrap adds the official marketplace and shows its plugins",
    [["BS2-browse", [], 6, "lost result"]],
  ],
  [
    "bootstrap",
    "A failed Bootstrap can be tried again from its message",
    [["BS2-failed", [], 6, "wrong reason"]],
  ],
  [
    "bootstrap",
    "Bootstrap leads to the new marketplace on its tab",
    [["BS2-markets", [], 14, "lost focus"]],
  ],
  // This fault puts the marker of the field on the first row of the list.
  [
    "bootstrap",
    "A Bootstrap that ends late leaves the view of the user",
    [["BS2-left", [], 18, "submitted paste"]],
  ],
  [
    "bootstrap",
    "Bootstrap ends by itself after the browser closes",
    [["BS2-closed", [], 19, "lost result"]],
  ],
  [
    "bootstrap",
    "Bootstrap shows while no scope has the official marketplace",
    [["BS3", [], 18, "lost control"]],
  ],
  [
    "bootstrap",
    "Bootstrap does not show while Project has the official marketplace",
    [["BS3-project", [], 8, "needless control"]],
  ],
  [
    "marketplace-autoupdate",
    "Autoupdate of several marketplaces counts what would change",
    [["AU4-scope", [], 20, "lost result"]],
  ],
  [
    "marketplace-autoupdate",
    "Autoupdate of the Local configurations leaves Base alone",
    [["AU4-local", [], 16, "lost result"]],
  ],
  [
    "marketplace-autoupdate",
    "A switch of all marketplaces writes only what changes a value",
    [["AU5", [], 19, "lost result"]],
  ],
  [
    "marketplace-autoupdate",
    "A scope that fails is named beside the one that is done",
    [["AU6", [], 15, "lost result"]],
  ],
  [
    "marketplace-autoupdate",
    "A switch of autoupdate that ends late leaves the page of another marketplace alone",
    [["AU1-left", [], 16, "lost focus"]],
  ],
  [
    "marketplace-autoupdate",
    "Two configurations ask which one takes the value",
    [["AU2", [], 12, "lost result"]],
  ],
  [
    "marketplace-autoupdate",
    "A value that Local overrides is named in the result",
    [["AU3-now", [], 11, "lost result"]],
  ],
  [
    "marketplace-autoupdate",
    "A value that Base has already is still overridden by Local",
    [["AU3-already", [], 12, "lost result"]],
  ],
  [
    "marketplace",
    "A marketplace that cannot be read keeps its page",
    [["MV3", [], 8, "lost marketplace warning"]],
  ],
  [
    "marketplace",
    "A record that no configuration declares offers no autoupdate",
    [["MV1-none", [], 7, "lost marketplace warning"]],
  ],
  [
    "remove-marketplace",
    "Removal warns about data saved by a previous uninstall",
    [["RM1-data", [], 9, "missing saved data warning"]],
  ],
  [
    "remove-marketplace",
    "A removal asks again for a new declaration and an unapplied plugin",
    [["RM6-config", [], 19, "missing extra"]],
  ],
  [
    "update-marketplace",
    "Retry leaves a replacement marketplace alone",
    [["MU5-replaced", [], 15, "stale acceptance"]],
  ],
  [
    "update-marketplace",
    "A refused update of all marketplaces names the reset and the untouched record",
    [["MU5-refused", [], 9, "stale acceptance"]],
  ],
  [
    "marketplace-autoupdate",
    "Enable keeps a marketplace name with spaces together in Messages",
    [["AU1-quoted", [], 6, "stale acceptance"]],
  ],
  [
    "marketplace-autoupdate",
    "Retry leaves a replacement declaration alone when the record did not change",
    [["AU6-declaration", [], 13, "stale acceptance"]],
  ],
  [
    "marketplace-autoupdate",
    "Retry leaves autoupdate off for a replacement marketplace",
    [["AU6-replaced", [], 15, "stale acceptance"]],
  ],
  [
    "marketplace-autoupdate",
    "Local only succeeds without Retry when the last declaration disappears",
    [["AU5-empty", [], 8, "stale acceptance"]],
  ],
  [
    "marketplace-autoupdate",
    "A Local write failure names the marketplace already changed in Base",
    [["AU6-partial", [], 14, "stale acceptance"]],
  ],
  [
    "marketplace-autoupdate",
    "All configurations warn when an override hides another Base write",
    [["AU4-base", [], 10, "stale acceptance"]],
  ],
  [
    "marketplace-autoupdate",
    "A failed refresh after enabling Base leaves the Local value unknown",
    [["AU3-refresh", [], 9, "stale acceptance"]],
  ],
  [
    "remove-marketplace",
    "A plugin declared in neither configuration stays without a Local declaration",
    [["RM4-neither", [], 10, "stale acceptance"]],
  ],
  [
    "add-marketplace",
    "Retry recognizes a GitHub repository added under its short name",
    [["AD8-alias", [], 13, "stale acceptance"]],
  ],
  [
    "add-marketplace",
    "Retry adds a different folder with the same relative path",
    [["AD8-folder", [], 15, "stale acceptance"]],
  ],
  [
    "add-marketplace",
    "Retry repairs the missing checkout of a declared marketplace",
    [["AD8-repair", [], 15, "stale acceptance"]],
  ],
  [
    "remove-marketplace",
    "A removal takes the dependencies that nothing needs any more",
    [["RM3", [], 9, "missing unused dependency"]],
  ],
  [
    "remove-marketplace",
    "A dependency that another plugin needs keeps its marketplace",
    [["RM4", [], 13, "missing retention reason"]],
  ],
  [
    "marketplace",
    "An undeclared marketplace names the plugin that keeps it",
    [["RT1", [], 15, "missing retention after notice expires"]],
  ],
  [
    "remove-marketplace",
    "A retained marketplace refreshes its holders after another change",
    [["RT2", [], 17, "missing second holder"]],
  ],
  [
    "remove-marketplace",
    "A removal that cannot tell who needs what is not offered",
    [["RM7-refused", [], 9, "missing dependency error"]],
  ],
  [
    "remove-marketplace",
    "A marketplace whose catalog is broken can still go",
    [["RM7-goes", [], 14, "missing holder warning"]],
  ],
  [
    "remove-marketplace",
    "A removal that ends late closes the page of a plugin that went with it",
    [["RM8-left", [], 19, "lost focus"]],
  ],
  ["remove-marketplace", "Retry of a failed removal asks again", [["RM10", [], 10, "lost retry"]]],
  [
    "remove-marketplace",
    "A removal ends by itself after the browser closes",
    [["RM10-closed", [], 26, "lost notice"]],
  ],
  [
    "remove-marketplace",
    "A removal that stops halfway says what went",
    [["RM10-part", [], 13, "missing failed plugin"]],
  ],
  [
    "remove-marketplace",
    "The last record of a name takes its checks and its filter along",
    [["RM8", [], 18, "lost focus"]],
  ],
  [
    "remove-marketplace",
    "A name of the other scope keeps its checks and its filter",
    [["RM8-twin", [], 17, "lost focus"]],
  ],
  [
    "remove-marketplace",
    "Removing a marketplace asks again for a new dependent",
    [["RM5-warns", [], 18, "missing new dependent"]],
  ],
  [
    "remove-marketplace",
    "A declaration whose plugin is still needed cannot be removed",
    [["RM5-refused", [], 14, "missing refusal"]],
  ],
  [
    "remove-marketplace",
    "A plugin that another terminal installs meanwhile is not removed unasked",
    [["RM6", [], 12, "missing extra"]],
  ],
  [
    "remove-marketplace",
    "Two configurations ask which declaration goes",
    [["RM2", [], 13, "missing retained declaration"]],
  ],
  [
    "remove-marketplace",
    "A long removal question keeps Cancel in view",
    [["RM9", [], 32, "missing reload warning"]],
  ],
  [
    "remove-marketplace",
    "Removing a marketplace asks with Cancel selected and names what goes",
    [["RM1", [], 15, "lost row"]],
  ],
  [
    "marketplace-autoupdate",
    "Autoupdate turns on and off from the page of a marketplace",
    [["AU1", [], 8, "lost row"]],
  ],
  [
    "marketplace",
    "Each record of a marketplace has a page of its own",
    [["MV1", [], 11, "lost row"]],
  ],
  [
    "marketplace",
    "The page of a marketplace shows the autoupdate value that applies",
    [["MV1-value", [], 8, "wrong value"]],
  ],
  ["browse", "Both commands show the same local offers", [["E2", [], 14, "lost row"]]],
  ["browse", "An empty marketplace offers no install action", [["E3", [], 5, "lost row"]]],
  ["browse", "An unreadable catalog leaves the other offers usable", [["E4", [], 12, "lost row"]]],
  [
    "browse",
    "Browse separates addable plugins from installed and unavailable records",
    [["C1", [], 16, "order"]],
  ],
  [
    "browse",
    "A shared marketplace keeps each scope's installation and availability",
    [["C3", [], 21, "order"]],
  ],
  ["catalog-text", "Catalog text cannot forge an action", [["C5", [], 16, "forged success"]]],
  ["catalog-text", "Clipped names install the intended plugin", [["C6", [], 22, "missing skill"]]],
  [
    "catalog-text",
    "Catalog text fits the terminal cell boundary",
    [
      ["C7-empty", ["", "empty"], 13, "wrong description"],
      ["C7-controls", ["\\u0001\\u0085\\t\\u2066\\u2029", "empty"], 13, "wrong description"],
      ["C7-wide", ["東京 é 👩‍💻", "東京 é 👩‍💻"], 13, "wrong description"],
    ],
  ],
  [
    "catalog-text",
    "Marketplace source credentials stay private in the list and detail",
    [
      [
        "C8-short",
        [
          "url",
          "https://alice:demo@example.test/m?token=DEMO42",
          "https://***@example.test/m?token=***",
        ],
        12,
        "leaked source",
      ],
      [
        "C8-apostrophe",
        [
          "hosted",
          "https://example.test/org's/catalog.json?token=demo",
          "https://example.test/org's/catalog.json?token=***",
        ],
        12,
        "leaked token",
      ],
      [
        "C8-question",
        ["url", "https://example.test/m?token=demo?private", "https://example.test/m?token=***"],
        9,
        "partial query leak",
      ],
    ],
  ],
  [
    "catalog-text",
    "Source Info keeps credentials private on every wrapped line",
    [
      [
        "C8-long",
        [
          "end?token=DEMO42&key=HIDDEN71#ref=PRIVATE8",
          "anifest/catalog-23/regional/2026/manifest/end?token ┃",
          "=***&key=***#ref=***".padEnd(52) + "┃",
        ],
        23,
        "wrapped source leak",
      ],
      [
        "C8-apostrophe-info",
        [
          "org's/catalog.json?token=demo&token=HIDDEN71#ref=PRIVATE8",
          "anifest/catalog-23/regional/2026/manifest/org's/cat ┃",
          "alog.json?token=***&token=***#ref=***".padEnd(52) + "┃",
        ],
        23,
        "wrapped token leak",
      ],
      [
        "C8-question-info",
        [
          "m?token=demo?private&token=HIDDEN71#ref=PRIVATE8",
          "anifest/catalog-23/regional/2026/manifest/m?token=* ┃",
          "**&token=***#ref=***".padEnd(52) + "┃",
        ],
        23,
        "wrapped query leak",
      ],
    ],
  ],
  [
    "catalog-text",
    "A hidden source change invalidates the selected offer",
    [["C8-stale", [], 15, "stale acceptance"]],
  ],
  [
    "catalog-text",
    "Catalog descriptions stay outside action and result rows",
    [
      ["C9-start", ["❯ Install", "❯ Install", "│ ❯ Install"], 10, "forged action"],
      ["C9-wrap", [wrapped, "❯ Install", prefix.trimEnd() + "\n│ ❯ Install"], 10, "forged action"],
      ["C9-feedback", ["✓ Installed", "✓ Installed", "│ ✓ Installed"], 10, "forged result"],
      [
        "C9-join-start",
        ["\\u034f❯ Install", "❯ Install", "│ \\u034f❯ Install"],
        10,
        "forged action",
      ],
      [
        "C9-join-wrap",
        [prefix + "\\u034f❯ Install", "❯ Install", prefix.trimEnd() + "\n│ \\u034f❯ Install"],
        10,
        "forged action",
      ],
      [
        "C9-join-ok",
        ["\\u034f✓ Installed", "✓ Installed", "│ \\u034f✓ Installed"],
        10,
        "forged result",
      ],
      [
        "C9-join-stop",
        ["\\u034f⊘ Install failed", "⊘ Install failed", "│ \\u034f⊘ Install failed"],
        10,
        "forged result",
      ],
    ],
  ],
  [
    "catalog-text",
    "Long descriptions leave room for the component summary",
    [["C10", [], 9, "missing components"]],
  ],
  [
    "catalog-text",
    "A plugin name cannot forge a row below a failed installation",
    [["C11-forged", [], 8, "unquoted name"]],
  ],
  [
    "entry",
    "Browsing outside the terminal UI is refused with a pointer to list",
    [["A1", [], 8, "wrong message"]],
  ],
  [
    "entry",
    "The plugin command with no subcommand is refused as browse outside the terminal UI",
    [["A2", [], 8, "wrong message"]],
  ],
  ["entry", "Browse with an argument is rejected", [["A3", [], 8, "wrong message"]]],
  [
    "entry",
    "Browse hides an invalid project hosted source",
    [["A7-hosted", [], 6, "leaked token"]],
  ],
  ["entry", "Browse hides an invalid user url source", [["A7-url", [], 6, "partial query leak"]]],
  ["entry", "JSON mode directs both browser commands to list", [["A4", [], 15, "wrong message"]]],
  ["entry", "Print mode leaves both browser commands silent", [["A5", [], 13, "printed notice"]]],
  [
    "entry",
    "The terminal rejects browse arguments before opening the browser",
    [
      ["A6-terminal-extra", ["extra", "browse takes no arguments."], 8, "wrong usage"],
      ["A6-terminal-scope", ["--scope user", 'Unknown flag: "--scope".'], 8, "wrong usage"],
      ["A6-terminal-bogus", ["extra --bogus", 'Unknown flag: "--bogus".'], 8, "wrong usage"],
    ],
  ],
  [
    "entry",
    "Noninteractive browse rejects arguments before opening the browser",
    [
      ["A6-json-extra", ["json", "extra", "browse takes no arguments."], 8, "wrong message"],
      ["A6-json-bogus", ["json", "--bogus", 'Unknown flag: "--bogus".'], 8, "wrong message"],
      ["A6-print-extra", ["print", "extra", ""], 8, "printed notice"],
      ["A6-print-bogus", ["print", "--bogus", ""], 8, "printed notice"],
    ],
  ],
  [
    "install-configuration",
    "The browser installs a plugin in the chosen scope and configuration",
    [
      [
        "I2-user-base",
        [
          "user",
          "( ) Project (this repository)  (x) User (all projects)",
          "Enter",
          "claude-plugins.json",
        ],
        15,
        "wrong layer",
      ],
      [
        "I2-user-local",
        [
          "user",
          "( ) Project (this repository)  (x) User (all projects)",
          "Home Down Right End Enter",
          "claude-plugins.local.json",
        ],
        15,
        "wrong layer",
      ],
      [
        "I2-project-base",
        ["project", "Project (this repository)", "Enter", "claude-plugins.json"],
        15,
        "wrong layer",
      ],
      [
        "I2-project-local",
        [
          "project",
          "Project (this repository)",
          "Home Right End Enter",
          "claude-plugins.local.json",
        ],
        15,
        "wrong layer",
      ],
    ],
  ],
  [
    "install-configuration",
    "A scope change restores the preferred configuration",
    [["I6", [], 15, "wrong layer"]],
  ],
  [
    "install-configuration",
    "A user marketplace declared only in local fixes the configuration",
    [["I6-local", [], 11, "wrong layer"]],
  ],
  [
    "install-configuration",
    "A pending declaration survives installation in another configuration",
    [
      [
        "I8-user-base",
        [
          "user",
          "base",
          "Home Down Right End Enter",
          "claude-plugins.json",
          "claude-plugins.local.json",
          "false",
          '{"enabled":true}',
        ],
        11,
        "lost declaration",
      ],
      [
        "I8-user-local",
        [
          "user",
          "local",
          "Enter",
          "claude-plugins.local.json",
          "claude-plugins.json",
          "true",
          "{}",
        ],
        11,
        "lost declaration",
      ],
      [
        "I8-project-base",
        [
          "project",
          "base",
          "Home Right End Enter",
          "claude-plugins.json",
          "claude-plugins.local.json",
          "false",
          '{"enabled":true}',
        ],
        11,
        "lost declaration",
      ],
      [
        "I8-project-local",
        [
          "project",
          "local",
          "Enter",
          "claude-plugins.local.json",
          "claude-plugins.json",
          "true",
          "{}",
        ],
        11,
        "lost declaration",
      ],
    ],
  ],
  [
    "install-configuration",
    "An unreadable configuration prevents an install",
    [
      [
        "I9-user-base",
        ["user", "claude-plugins.json", "( ) Project (this repository)  (x) User (all projects)"],
        9,
        "missing diagnostic",
      ],
      [
        "I9-user-local",
        [
          "user",
          "claude-plugins.local.json",
          "( ) Project (this repository)  (x) User (all projects)",
        ],
        9,
        "missing diagnostic",
      ],
      [
        "I9-project-base",
        ["project", "claude-plugins.json", "Project (this repository)"],
        9,
        "missing diagnostic",
      ],
      [
        "I9-project-local",
        ["project", "claude-plugins.local.json", "Project (this repository)"],
        9,
        "missing diagnostic",
      ],
    ],
  ],
  [
    "install-configuration",
    "A declaration-only install preserves the existing installation",
    [["R5-local", [], 14, "lost adopted marketplace"]],
  ],
  [
    "install-configuration",
    "A declaration-only install preserves the existing installation when adding Base",
    [["R5-base", [], 15, "unexpected enabled field"]],
  ],
  [
    "install-results",
    "An install warning stays with the installed plugin",
    [["R2", [], 10, "lost result"]],
  ],
  [
    "install-results",
    "A dependency already installed is reported as skipped",
    [["R3", [], 11, "lost result"]],
  ],
  [
    "install-results",
    "A concurrent install in the same layer is refused without another write",
    [["R4", [], 9, "lost result"]],
  ],
  [
    "install-results",
    "A successful install reports its missing agent companion",
    [["R11-agent", [], 14, "lost result"]],
  ],
  [
    "uninstall",
    "Removing a required plugin names its dependents",
    [["R11-dependent", [], 14, "lost result"]],
  ],
  [
    "install-results",
    "A plugin that installs disabled stays disabled on another Enter",
    [["R12-disabled", [], 16, "unchanged enabled"]],
  ],
  [
    "install-results",
    "A long installation result keeps its last warning reachable",
    [["R13-overflow", [], 34, "lost final warning"]],
  ],
  [
    "install-results",
    "A delayed marketplace refresh shows the installation result",
    [["R14-control", [], 28, "lost final warning"]],
  ],
  [
    "install-results",
    "Down during a marketplace refresh preserves the short result",
    [["R14-short", [], 28, "lost final warning"]],
  ],
  [
    "install-results",
    "Down during a marketplace refresh preserves the last warning",
    [["R14-long", [], 52, "lost final warning"]],
  ],
  ["install-results", "A no-op never reports a new installation", [["R10", [], 10, "lost result"]]],
  [
    "install-results",
    "A changed generation blocks the confirmed install",
    [["R7", [], 9, "lost result"]],
  ],
  [
    "install-results",
    "An unavailable inspection replaces installation choices with Info",
    [["R9", [], 10, "lost result"]],
  ],
  [
    "install-results",
    "An install that finds the plugin unavailable shows the reason",
    [["J9-broken", [], 11, "wrong reason"]],
  ],
  ["install-results", "A failed install leaves the browser usable", [["R6", [], 8, "lost result"]]],
  [
    "install-results",
    "A failed refresh cannot erase the installation result",
    [["R8", [], 11, "lost result"]],
  ],
  [
    "install-scope",
    "A project installation uses a user marketplace only when the project lacks it",
    [["I3", [], 16, "disabled"]],
  ],
  [
    "install-scope",
    "A scope change replaces the offer before confirmation",
    [["I4", [], 13, "stale offer"]],
  ],
  [
    "install-scope",
    "A missing offer in an existing project marketplace prevents fallback",
    [["I5", [], 9, "wrong scope"]],
  ],
  [
    "install-scope",
    "A second install keeps the original scoped page",
    [
      [
        "I7-user-base",
        [
          "user",
          "",
          "user",
          "Project (this repository)",
          "Enter",
          "Project",
          "● app (installed)  @tools  [project]",
          "❯ ● app (installed)  @tools  [user]",
          "project",
          "claude-plugins.json",
        ],
        19,
        "wrong layer",
      ],
      [
        "I7-user-local",
        [
          "user",
          "--local",
          "user (Local)",
          "Project (this repository)",
          "Home Right End Enter",
          "Project",
          "● app (installed)  @tools  [project]",
          "❯ ● app (installed)  @tools  [user]",
          "project",
          "claude-plugins.local.json",
        ],
        19,
        "wrong layer",
      ],
      [
        "I7-project-base",
        [
          "project",
          "",
          "project",
          "User (all projects)",
          "Home Right End Enter",
          "User",
          "❯ ● app (installed)  @tools  [project]",
          "● app (installed)  @tools  [user]",
          "user",
          "claude-plugins.local.json",
        ],
        19,
        "wrong layer",
      ],
      [
        "I7-project-local",
        [
          "project",
          "--local",
          "project (Local)",
          "User (all projects)",
          "Enter",
          "User",
          "❯ ● app (installed)  @tools  [project]",
          "● app (installed)  @tools  [user]",
          "user",
          "claude-plugins.json",
        ],
        19,
        "wrong layer",
      ],
    ],
  ],
  [
    "install",
    "Add a local marketplace and install through a resized browser",
    [["I1", [], 28, "missing skill"]],
  ],
  ["install", "Repeated confirmation installs the plugin once", [["R1", [], 39, "double lock"]]],
  [
    "install",
    "Cancelling at the install form leaves both scopes unchanged",
    [["K1", [], 21, "write on cancel"]],
  ],
  [
    "install",
    "An installed server is available through the active MCP implementation",
    [["I10", [], 16, "absent server"]],
  ],
  [
    "install",
    "Closing during installation lets the real command finish once",
    [["K7", [], 18, "double lock"]],
  ],
  [
    "installed",
    "Installed keeps equal names from different marketplaces distinct",
    [["C2", [], 17, "stale offer"]],
  ],
  ["installed", "Installed keeps the same plugin in two scopes", [["C4", [], 16, "stale offer"]]],
  ["installed", "The installed detail keeps its scoped actions", [["M1", [], 12, "order"]]],
  [
    "installed",
    "Changing an installed plugin acts on its own record",
    [["M2", [], 13, "unchanged enabled"]],
  ],
  [
    "installed",
    "Space changes only the selected installation",
    [["M2-space", [], 12, "changed sibling"]],
  ],
  [
    "navigation",
    "Interrupting the browser returns control to Pi",
    [["K6", [], 8, "lingering overlay"]],
  ],
  [
    "navigation",
    "Reloading Pi after browser exit leaves one usable browser",
    [["K8", [], 11, "lingering overlay"]],
  ],
  [
    "navigation",
    "Returning before inspection finishes cannot replace a newer selection",
    [["K9", [], 12, "lost result"]],
  ],
  [
    "navigation",
    "Cancelling on the first screen leaves both scopes unchanged",
    [["K2", [], 18, "write on cancel"]],
  ],
  [
    "navigation",
    "Installing from a marketplace preserves every parent page",
    [["K10-install", [], 29, "lost focus"]],
  ],
  [
    "navigation",
    "A fresh browser lists installed plugins alphabetically after installing lib before app",
    [["K10-fresh", [], 15, "installation order"]],
  ],
  [
    "navigation",
    "Installing from a marketplace keeps the summary alphabetical after reopening",
    [["K10-reopen", [], 36, "installation order"]],
  ],
  [
    "navigation",
    "Removing from a marketplace returns to that catalog",
    [["K10-remove", [], 34, "lost focus"]],
  ],
  [
    "navigation",
    "A refused marketplace action keeps the scoped Back path",
    [["K10-refuse", [], 30, "lost focus"]],
  ],
  ["navigation", "Returning from Info preserves the selected row", [["K3", [], 14, "lost focus"]]],
  [
    "terminal",
    "The browser uses its requested width when reopened",
    [["E5", [], 12, "wrong width"]],
  ],
  [
    "terminal",
    "A small terminal cannot activate a hidden install",
    [
      ["K4-59x20", ["59", "20"], 15, "lost focus"],
      ["K4-60x19", ["60", "19"], 15, "lost focus"],
      ["K4-59x19", ["59", "19"], 15, "lost focus"],
    ],
  ],
  [
    "terminal",
    "A small terminal returns to the editor on Escape",
    [["K4-59x20-Exit", ["59", "20", "Escape"], 14, "lingering overlay"]],
  ],
  [
    "terminal",
    "A small terminal returns to the editor on Ctrl+C",
    [["K4-60x19-Interrupt", ["60", "19", "Ctrl+C"], 14, "lingering overlay"]],
  ],
  ["terminal", "A released key never confirms installation", [["K5", [], 13, "lost focus"]]],
  [
    "terminal",
    "A small terminal keeps the search until it grows again",
    [["L6", [], 19, "wrong caret"]],
  ],
  [
    "terminal",
    "A terminal without inverse styling marks the active field",
    [["L5", [], 11, "lost focus"]],
  ],
  [
    "uninstall",
    "Leaving the removal question preserves the installation",
    [["M3", [], 17, "write on cancel"]],
  ],
  [
    "uninstall",
    "Removing one installed plugin leaves its other scope intact",
    [["M3-confirm", [], 11, "lost sibling"]],
  ],
  [
    "uninstall",
    "Removing a plugin leaves its unused dependency installed as promised",
    [["M3-orphan", [], 16, "pruned dependency"]],
  ],
  [
    "uninstall",
    "Keep data and Prune are offered where a plugin really goes",
    [["N30-options", [], 15, "wrong check"]],
  ],
  [
    "uninstall",
    "Uninstall deletes or keeps the saved data as chosen",
    [
      [
        "N33-delete",
        ["End", "deleted", "✓ Uninstalled app. Pruned: lib@tools."],
        12,
        "lingering data",
      ],
      [
        "N33-keep",
        ["Space End", "kept", "✓ Uninstalled app. Pruned: lib@tools. Data kept."],
        12,
        "lost data",
      ],
    ],
  ],
  [
    "uninstall",
    "The question names every plugin that goes and every plugin that still needs it",
    [["N31-names", [], 12, "unnamed removal"]],
  ],
  [
    "uninstall",
    "A removal that would take more than the question named asks again",
    [["N34-more", [], 16, "write on cancel"]],
  ],
  [
    "uninstall",
    "A removal that takes less than the question named goes on",
    [["N34-fewer", [], 11, "pruned dependency"]],
  ],
  [
    "uninstall",
    "A dependency that another plugin needs cannot go on its own",
    [["N35-needed", [], 8, "offered removal"]],
  ],
  [
    "uninstall",
    "A plugin that needs a removed one still loads",
    [["N36-reload", [], 12, "wrong reason"]],
  ],
  [
    "uninstall",
    "The question says when nobody can tell which plugins need this one",
    [["N37-unreadable", [], 13, "offered removal"]],
  ],
  [
    "uninstall",
    "Without inverse styling Cancel stays visible before Enter",
    [["M3-plain-cancel", [], 35, "write on cancel"]],
  ],
  [
    "uninstall",
    "Without inverse styling Uninstall becomes visible before removal",
    [["M3-plain-confirm", [], 32, "lost sibling"]],
  ],
  [
    "uninstall",
    "Left keeps Cancel selected at the removal question",
    [["M3-left", [], 21, "write on cancel"]],
  ],
  [
    "uninstall",
    "Repeated arrows select a fixed removal choice",
    [["M3-arrows", [], 27, "write on cancel"]],
  ],
  [
    "uninstall",
    "Tab alternates between the removal choices",
    [["M3-tab", [], 23, "write on cancel"]],
  ],
  [
    "uninstall",
    "Shift Tab alternates between the removal choices",
    [["M3-reverse", [], 23, "write on cancel"]],
  ],
  [
    "uninstall",
    "Cancelling a layered removal keeps both declarations",
    [["M4-cancel", [], 27, "write on cancel"]],
  ],
  [
    "uninstall",
    "Uninstall stops when another session removes the retaining layer",
    [["M4-retain", [], 40, "write on cancel"]],
  ],
  [
    "uninstall",
    "Uninstall stops when another session adds a retaining layer",
    [["M4-delete", [], 38, "write on cancel"]],
  ],
  [
    "installed",
    "Space changes the configuration that controls the plugin",
    [
      [
        "M5-space-true",
        [
          "true",
          "enable",
          "true",
          "Disable",
          "Local",
          "false",
          "● app (installed)",
          "◍ app (disabled)",
        ],
        21,
        "wrong plugin key",
      ],
      [
        "M5-space-false",
        [
          "false",
          "disable",
          "false",
          "Enable",
          "Local",
          "true",
          "◍ app (disabled)",
          "● app (installed)",
        ],
        22,
        "disabled",
      ],
      [
        "M5-space-absent",
        ["", "enable", "true", "Disable", "Base", "false", "● app (installed)", "◍ app (disabled)"],
        21,
        "wrote other layer",
      ],
    ],
  ],
  [
    "installed",
    "The toggle form starts on the controlling configuration",
    [
      [
        "M5-form-true",
        [
          "true",
          "enable",
          "true",
          "Disable",
          "Local",
          "false",
          "( ) Base  (x) Local",
          "◍ disabled",
          "Enable",
          "Update now",
          "Local overrides Base",
        ],
        18,
        "wrong configuration",
      ],
      [
        "M5-form-false",
        [
          "false",
          "disable",
          "false",
          "Enable",
          "Local",
          "true",
          "( ) Base  (x) Local",
          "● installed",
          "Disable",
          "Update now\nReinstall",
          "Base, Local",
        ],
        23,
        "wrong plugin key",
      ],
      [
        "M5-form-absent",
        [
          "",
          "enable",
          "true",
          "Disable",
          "Base",
          "false",
          "(x) Base  ( ) Local",
          "◍ disabled",
          "Enable",
          "Update now",
          "Base, Local",
        ],
        18,
        "wrong configuration",
      ],
    ],
  ],
  [
    "installed",
    "Choosing the configuration that Local overrides changes nothing",
    [["E32-base", [], 15, "wrong reason"]],
  ],
  [
    "installed",
    "Disabling a plugin that an enabled plugin needs names that plugin",
    [["E34-needed", [], 7, "wrong reason"]],
  ],
  [
    "installed",
    "Enabling a plugin names the dependencies that came back with it",
    [["E35-back", [], 11, "wrong reason"]],
  ],
  [
    "uninstall",
    "Removing Base keeps the Local installation",
    [["M6-base", [], 25, "false no change"]],
  ],
  [
    "uninstall",
    "Removing Local keeps the Base installation",
    [["M6-local", [], 25, "missing retention warning"]],
  ],
  [
    "view-state",
    "An install keeps the list on the plugin that took its place",
    [["N13", [], 9, "wrong neighbor"]],
  ],
  ["view-state", "Moving down stops at the last plugin", [["N19", [], 8, "lost focus"]]],
  [
    "search",
    "A quoted search lists the same plugins in the same order as the search command",
    [["S1", [], 9, "ignored query"]],
  ],
  ["search", "Each tab keeps its own search", [["S2", [], 18, "ignored query"]]],
  [
    "search",
    "A marketplace search matches the name and the source it shows",
    [["S3", [], 20, "ignored query"]],
  ],
  ["search", "A marketplace catalog starts each visit without a search", [["S4", [], 17, "order"]]],
  ["search", "An empty tab has no search field", [["S6", [], 9, "unexpected field"]]],
  [
    "search",
    "A slash starts an empty search and Up returns to the current one",
    [["S9", [], 20, "wrong caret"]],
  ],
  ["search", "Typing and Enter in one write open the best match", [["S11", [], 6, "stale offer"]]],
  ["search", "A search without a match names what is empty", [["S20", [], 7, "ignored query"]]],
  [
    "search",
    "A long search without a match keeps the hints on the screen",
    [["S20-long", [], 9, "lost hints"]],
  ],
  [
    "search",
    "Uninstalling the last plugin clears the search of the installed list",
    [["S24", [], 11, "unexpected field"]],
  ],
  [
    "search",
    "An empty search field passes the tab keys to the tabs",
    [["N3", [], 10, "lost focus"]],
  ],
  ["search", "Escape clears the search before it closes the browser", [["N9", [], 19, "lost row"]]],
  ["search", "A resize keeps the search text and the caret", [["N14", [], 9, "wrong caret"]]],
  ["search", "A question mark on a list starts no search", [["N18", [], 6, "wrong caret"]]],
  [
    "search",
    "A long catalog shows a scrollbar and reaches its last plugin",
    [["P8", [], 14, "lost focus"]],
  ],
  ["pointer", "Page keys reach the first and the last plugin", [["P15", [], 12, "wrong range"]]],
  [
    "pointer",
    "Page keys leave out no plugin where only some have a description",
    [["P15-mixed", [], 10, "wrong range"]],
  ],
  [
    "pointer",
    "A click focuses a plugin and a second click opens it",
    [["P1", [], 12, "lost focus"]],
  ],
  ["pointer", "A canceled press never uninstalls", [["P2", [], 13, "write on cancel"]]],
  ["pointer", "A checkbox and its row are separate targets", [["P5", [], 20, "lost focus"]]],
  ["pointer", "A click on the search field starts typing at the end", [["P6", [], 17, "lost cut"]]],
  ["pointer", "Titles, menus, choices and buttons take clicks", [["P7", [], 38, "lost focus"]]],
  [
    "pointer",
    "A click works while an install notice of two rows shows",
    [["P7-notice", [], 12, "lost focus"]],
  ],
  ["pointer", "The scrollbar and the wheel move a long catalog", [["P9", [], 44, "wrong range"]]],
  ["pointer", "Long Info scrolls by wheel, scrollbar and keys", [["P18", [], 14, "wrong range"]]],
  ["text-editing", "A cut is restored in another search field", [["T10", [], 15, "lost cut"]]],
  ["text-editing", "Word cuts join in reading order", [["T6", [], 16, "lost cut"]]],
  ["text-editing", "Alt+Y steps through older cuts", [["T11", [], 13, "lost cut"]]],
  ["text-editing", "Home, End and word keys move the caret", [["T2", [], 10, "wrong caret"]]],
  [
    "text-editing",
    "Wide and combined characters stay whole in a search",
    [["T16", [], 8, "wrong caret"]],
  ],
  ["text-editing", "A long search keeps its caret in view", [["T17", [], 6, "wrong caret"]]],
  ["text-editing", "A pasted search never submits", [["T14", [], 12, "submitted paste"]]],
  [
    "text-editing",
    "A paste with a control character is ignored",
    [["T15", [], 12, "unwanted text"]],
  ],
  ["text-editing", "A reopened browser has no earlier cuts", [["T12", [], 13, "unwanted text"]]],
  ["filters", "Each tab keeps its own scope", [["F1", [], 13, "ignored scope"]]],
  ["filters", "A scope change keeps the cursor on its plugin", [["N12", [], 11, "lost focus"]]],
  ["filters", "An empty scope names the other scope", [["F21", [], 6, "ignored scope"]]],
  [
    "filters",
    "Filters opens from the list and from the search field",
    [["F8", [], 12, "lost focus"]],
  ],
  ["filters", "Status filters choose which plugins Browse shows", [["F9", [], 15, "wrong count"]]],
  ["filters", "A marketplace in both scopes has one checkbox", [["F12", [], 15, "wrong count"]]],
  [
    "filters",
    "Bulk choices act on every marketplace during a search",
    [["F15", [], 19, "lost focus"]],
  ],
  [
    "filters",
    "Clearing a zero-match filter restores the choices and the row",
    [["F19", [], 22, "lost focus"]],
  ],
  [
    "install-partial",
    "Force install names what it omits and installs the rest",
    [["H1-partial", [], 16, "lost omission"]],
  ],
  [
    "install-partial",
    "Leaving Force install without confirming starts no command",
    [["H1-refused", [], 13, "double lock"]],
  ],
  [
    "install-partial",
    "An install keeps the agent's model in its provenance",
    [["H3-model", [], 12, "lost model"]],
  ],
  [
    "install-partial",
    "Long compatibility text leaves the choices in place",
    [["H4-long", [], 12, "wrong range"]],
  ],
  [
    "install-partial",
    "An unset option needs no consent to a partial install",
    [["OC1", [], 10, "missing option"]],
  ],
  [
    "install-partial",
    "New omissions after the offer stop an ordinary install",
    [["J7-moved", [], 11, "lost omission"]],
  ],
  [
    "install",
    "Installing a remote plugin downloads it first",
    [["J1-remote", [], 18, "missing skill"]],
  ],
  [
    "install-partial",
    "A download that finds omissions asks for Force install",
    [["J2-omits", [], 9, "write on cancel"]],
  ],
  [
    "install",
    "A download that finds a broken plugin installs nothing",
    [["J3-unavailable", [], 8, "wrong reason"]],
  ],
  ["retry", "A failed download installs nothing", [["J4-fail", [], 12, "lost retry"]]],
  ["install", "Cancel stops an install while it downloads", [["J5-cancel", [], 10, "lost cancel"]]],
  [
    "install-partial",
    "A download requires explicit confirmation of unsupported components",
    [["J6-consent", [], 9, "write on cancel"]],
  ],
  [
    "install-partial",
    "The result names omissions that came after the consent",
    [["J8-named", [], 12, "lost omission"]],
  ],
  [
    "selection",
    "A box stands before each plugin that can be installed",
    [["Q1-box", [], 10, "wrong check"]],
  ],
  [
    "selection",
    "A click on the box checks a plugin and a click on its name marks it",
    [["Q2-click", [], 7, "wrong check"]],
  ],
  [
    "selection",
    "Checked plugins stay checked behind a search, a filter and another tab",
    [["Q3-keep", [], 10, "lost hidden count"]],
  ],
  [
    "selection",
    "A search without matches still offers the checked plugins",
    [["Q4-none", [], 12, "lost hidden count"]],
  ],
  [
    "selection",
    "The page of a marketplace installs only its own plugins",
    [["Q5-market", [], 12, "wrong selection count"]],
  ],
  [
    "selection",
    "A plugin that turns out unavailable is no longer checked",
    [["Q6-ends", [], 15, "wrong selection count"]],
  ],
  [
    "selection",
    "Plugins of a removed marketplace are no longer checked",
    [["Q7-removed", [], 21, "wrong selection count"]],
  ],
  [
    "selection",
    "A plugin installed into the other scope is no longer checked",
    [["Q8-scope", [], 14, "wrong check"]],
  ],
  [
    "install-many",
    "Two checked plugins install one after the other",
    [["U1-two", [], 17, "missing skill"]],
  ],
  [
    "install-many",
    "One checked plugin shows its offer and loses its check after the install",
    [["U2-one", [], 6, "wrong selection count"]],
  ],
  [
    "install-many",
    "The form of several plugins offers only a scope that fits all",
    [["U3-scope", [], 11, "wrong scope"]],
  ],
  [
    "install-many",
    "The form of several plugins leaves out a scope that lacks one of them",
    [["U22-lacks", [], 7, "wrong scope"]],
  ],
  [
    "install-many",
    "Quick keys install into the scope that they chose",
    [["U20-quick", [], 8, "lost sibling"]],
  ],
  [
    "install-many",
    "Selected plugins lists the plugins and opens their pages",
    [["U5-list", [], 6, "lost member"]],
  ],
  [
    "install-many",
    "Selected plugins shows what the scope of the form offers",
    [["U23-scoped", [], 10, "stale offer"]],
  ],
  [
    "install-many",
    "A plugin that the scope does not have is named and gets no Partial",
    [["U24-nofit", [], 11, "forged action"]],
  ],
  [
    "install-many",
    "The form follows what the user installs from its list",
    [["U6-follow", [], 11, "wrong selection count"]],
  ],
  [
    "install-many",
    "A batch installs what it can and names the rest",
    [["U7-mixed", [], 12, "lost names"]],
  ],
  [
    "install-many",
    "A batch of partially supported plugins offers only Force install",
    [["U8-partial", [], 10, "write on cancel"]],
  ],
  [
    "install-many",
    "A batch without an available plugin installs nothing",
    [["U9-none", [], 14, "wrong reason"]],
  ],
  [
    "install-many",
    "A long result names three plugins and counts the rest",
    [["U10-names", [], 12, "lost names"]],
  ],
  [
    "install-many",
    "The message of a batch lists the command of each plugin",
    [["U13-message", [], 7, "forged action"]],
  ],
  [
    "install-many",
    "A plugin that fails does not stop the others",
    [["U4-fail", [], 16, "wrong selection count"]],
  ],
  [
    "install-many",
    "One checked remote plugin is fetched before it is installed",
    [["U18-one", [], 11, "lost cancel"]],
  ],
  [
    "install-many",
    "The row above the hints counts the plugins that are done",
    [["U15-progress", [], 13, "lost progress"]],
  ],
  [
    "install-many",
    "Cancel stops a batch before the next plugin",
    [["U16-cancel", [], 20, "started member"]],
  ],
  [
    "install-many",
    "Cancel names a plugin that came in as a dependency",
    [["U21-joined", [], 14, "wrong reason"]],
  ],
  [
    "install-many",
    "A plugin that needs Partial and came in as a dependency is named as installed",
    [["U25-late", [], 12, "wrong reason"]],
  ],
  [
    "install-many",
    "A plugin that turns out to need Partial is not brought in by the next one",
    [["U26-held", [], 9, "lost names"]],
  ],
  [
    "install-many",
    "A plugin that itself needs Partial brings in no plugin that turns out to need it",
    [["U26-part", [], 10, "lost names"]],
  ],
  [
    "install-many",
    "Closing the browser lets the running plugin finish and starts no other",
    [["U17-closed", [], 21, "lost retry"]],
  ],
  [
    "retry",
    "A failed batch can be tried again from its message",
    [["V1-again", [], 9, "wrong check"]],
  ],
  [
    "retry",
    "Retry installs only the rest, with the choices of the first attempt",
    [["V2-rest", [], 19, "wrong layer"]],
  ],
  [
    "retry",
    "Retry leaves out what another Pi installed",
    [["V3-other", [], 14, "changed sibling"]],
  ],
  [
    "retry",
    "Retry asks again when Partial would leave out more",
    [["V6-more", [], 15, "lost omission"]],
  ],
  [
    "retry",
    "Retry asks again when only a hidden part of the source changed",
    [["V7-hidden", [], 12, "wrong reason"]],
  ],
  [
    "retry",
    "Retry asks nothing about a dependency that did not change",
    [
      ["V8-user", ["user", "Up End", "Installed app"], 17, "wrong reason"],
      [
        "V8-project",
        ["project", "Home Left End", "Installed app in Project scope"],
        17,
        "wrong reason",
      ],
    ],
  ],
  [
    "retry",
    "Retry keeps the version of a dependency whose source has a newer one",
    [
      ["V9-user", ["user", "Up End", "Installed app"], 21, "newer version"],
      [
        "V9-project",
        ["project", "Home Left End", "Installed app in Project scope"],
        21,
        "newer version",
      ],
    ],
  ],
  [
    "retry",
    "Retry asks about a changed dependency that is disabled in the scope that the user chose",
    [["V12-off", [], 19, "wrong scope"]],
  ],
  [
    "retry",
    "Retry keeps Partial for dependencies that leave out the same",
    [["V10-parts", [], 18, "wrong reason"]],
  ],
  [
    "retry",
    "Retry installs nothing in part when one plugin would lose more",
    [["V11-hooks", [], 14, "false success"]],
  ],
  [
    "retry",
    "A new version of one plugin takes the consent to Partial from the others",
    [["V13-version", [], 13, "lost names"]],
  ],
  [
    "retry",
    "A new dependency of a plugin that needs Partial takes the consent from every plugin",
    [["V17-needs", [], 15, "false success"]],
  ],
  [
    "retry",
    "A new version of an enabled dependency takes the consent to Partial from the others",
    [["V18-newer", [], 17, "lost names"]],
  ],
  [
    "retry",
    "Retry asks again while another plugin of the attempt still needs Partial",
    [["V14-open", [], 15, "wrong check"]],
  ],
  [
    "retry",
    "Retry brings in no plugin that still needs Partial",
    [["V15-others", [], 15, "lost names"]],
  ],
  [
    "retry",
    "A declared plugin that comes in as a dependency can still be made explicit",
    [["V16-declared", [], 18, "lost retry"]],
  ],
  [
    "retry",
    "A plugin that is declared but not installed can be tried again",
    [["V4-declared", [], 9, "lost retry"]],
  ],
  [
    "install-many",
    "Partial covers only the plugins whose content was known",
    [["U11-known", [], 14, "missing skill"]],
  ],
  [
    "install-many",
    "A dependency that is also checked becomes an explicit installation",
    [["U12-dependency", [], 13, "pruned dependency"]],
  ],
  [
    "install-many",
    "A dependency from another marketplace does not stop the plugins of that marketplace",
    [["U19-brought", [], 12, "kept dependency"]],
  ],
  [
    "install-results",
    "A result names the parts that a dependency loses",
    [["U14-omits", [], 13, "lost omission"]],
  ],
  [
    "install-scope",
    "A change of the scope keeps the options and the marker",
    [["H5-scope", [], 9, "lost focus"]],
  ],
  [
    "install-scope",
    "A second scope shows what the marketplace offers now",
    [["H6-second", [], 10, "stale offer"]],
  ],
  [
    "update",
    "Update installs the newer version and says so",
    [["U34-plain", [], 8, "lost versions"]],
  ],
  [
    "update",
    "The update form opens on Info when Pi would omit components",
    [["U31-form", [], 18, "wrong neighbor"]],
  ],
  [
    "update",
    "The form of an update opens without its source",
    [["U32-unknown", [], 15, "unexpected request"]],
  ],
  [
    "update",
    "Info names omissions while Update keeps the same declared version",
    [["U41-same", [], 12, "wrong reason"]],
  ],
  [
    "update",
    "Info names what an update of a plugin without a version leaves out",
    [["U41-none", [], 12, "lost omission"]],
  ],
  [
    "update",
    "Info of an update claims nothing about the installation of a disabled plugin",
    [["U42-off", [], 11, "wrong reason"]],
  ],
  [
    "update",
    "An update after the marketplace is gone names the plugin and the reason",
    [["U43-gone", [], 9, "wrong reason"]],
  ],
  [
    "bulk",
    "An error that ends an update names the plugins that moved",
    [["B10-thrown", [], 14, "wrong reason"]],
  ],
  [
    "bulk",
    "An error that ends a reinstall asks for a reload",
    [["B10-again", [], 14, "lost notice"]],
  ],
  [
    "bulk",
    "An option without a value is no content that a reinstall left out",
    [["B11-option", [], 10, "wrong reason"]],
  ],
  [
    "uninstall",
    "A question with one answer names no key that chooses",
    [["N38-one", [], 7, "needless hint"]],
  ],
  [
    "installed",
    "Enabling a plugin without all its parts names what stays out",
    [["E37-part", [], 9, "lost omission"]],
  ],
  [
    "retry",
    "Retry of the last plugin shows the offer that needs Partial now",
    [["Y36-needs", [], 14, "older offer"]],
  ],
  [
    "update",
    "Info announces no unsupported content for an update that changes nothing",
    [["U44-path", [], 8, "wrong reason"]],
  ],
  [
    "update",
    "Info of a current plugin names only what its installation does not name",
    [["U45-named", [], 9, "repeated omission"]],
  ],
  [
    "update",
    "Info shows the new option of an update without requiring Partial",
    [["U46-option", [], 9, "false loss"]],
  ],
  [
    "fetch",
    "A fetch after the marketplace is gone names the plugin and the reason",
    [["X16-gone", [], 9, "wrong reason"]],
  ],
  [
    "install-results",
    "An install after the marketplace is gone names the plugin and the reason",
    [["R15-gone", [], 8, "wrong reason"]],
  ],
  [
    "installed",
    "Disabling a plugin whose marketplace is gone names the plugin and the reason",
    [["E38-gone", [], 10, "wrong reason"]],
  ],
  [
    "update",
    "A description with the words of a lost part hides no lost part in Info",
    [["U47-words", [], 10, "hidden omission"]],
  ],
  [
    "update",
    "Info behind the form names what a refused update of the same version leaves out",
    [["U48-left", [], 17, "lost omission"]],
  ],
  [
    "install-results",
    "An install after the catalog lost the plugin names the plugin and the reason",
    [["R16-lost", [], 8, "wrong reason"]],
  ],
  ["update", "Info shows what an update brings", [["U33-info", [], 11, "lost omission"]]],
  [
    "update",
    "An update keeps the installed content when the declared version stays the same",
    [["U34-same", [], 12, "false reload"]],
  ],
  [
    "update",
    "Update of a plugin that is up to date changes nothing",
    [["U35-current", [], 10, "false reload"]],
  ],
  [
    "update",
    "An update that omits components offers only Force update",
    [["U36-partial", [], 12, "newer version"]],
  ],
  ["update", "Force update names what it leaves out", [["U37-omits", [], 10, "lost omission"]]],
  [
    "update",
    "An update asks again when it would leave out another part than its form showed",
    [["U38-moved", [], 17, "newer version"]],
  ],
  [
    "update",
    "An update asks again when it would leave out one more part than its form showed",
    [["U38-grown", [], 17, "newer version"]],
  ],
  [
    "update",
    "An update that leaves out less than its form showed goes on",
    [["U38-fewer", [], 14, "lost versions"]],
  ],
  [
    "update",
    "An update whose offer nobody could read asks before it leaves something out",
    [["U38-unknown", [], 15, "newer version"]],
  ],
  [
    "update",
    "A disabled plugin records no loss that its form did not show",
    [["U38-disabled", [], 19, "newer version"]],
  ],
  [
    "update",
    "Update of a disabled plugin records the version and installs nothing",
    [["U39-disabled", [], 11, "false reload"]],
  ],
  [
    "update",
    "An update that another plugin holds back says which one",
    [["U40-held", [], 10, "wrong reason"]],
  ],
  [
    "update",
    "An update that stopped halfway says how to repair it",
    [["X33-half", [], 12, "lost retry"]],
  ],
  [
    "update",
    "An update while another Pi works changes nothing",
    [["U40-locked", [], 12, "newer version"]],
  ],
  [
    "reinstall",
    "Reinstall deletes or keeps the saved data as chosen",
    [
      [
        "R32-delete",
        [
          "End",
          "deleted",
          "✓ Reinstalled app.",
          "/claude:plugin reinstall app@tools --scope project",
        ],
        12,
        "lingering data",
      ],
      [
        "R32-keep",
        [
          "Enter End",
          "kept",
          "✓ Reinstalled app. Data kept.",
          "/claude:plugin reinstall app@tools --scope project --keep-data",
        ],
        12,
        "lost data",
      ],
    ],
  ],
  [
    "reinstall",
    "The form of a reinstall opens on Keep data and says what happens without it",
    [["R31-form", [], 22, "lost omission"]],
  ],
  [
    "reinstall",
    "Reinstall names both versions and what it left out",
    [["R33-moves", [], 10, "lost versions"]],
  ],
  ["reinstall", "Reinstall needs no network", [["R34-offline", [], 12, "unexpected request"]]],
  [
    "reinstall",
    "A reinstall that fails keeps the saved data",
    [["R32-failed", [], 12, "lost data"]],
  ],
  ["install-scope", "Another scope shows its own offer", [["H7-offer", [], 10, "stale offer"]]],
  ["plugin-info", "Info shows which components Pi leaves out", [["D6", [], 12, "false support"]]],
  [
    "plugin-info",
    "Info names the reasons of an unavailable plugin",
    [["D7", [], 11, "missing fact"]],
  ],
  ["plugin-info", "Info names the options that are not set", [["D8", [], 10, "missing fact"]]],
  [
    "plugin-info",
    "Info marks a companion extension that is not loaded",
    [["D9", [], 7, "missing fact"]],
  ],
  [
    "plugin-info",
    "Info names the variables that a server does not get",
    [["D9-variables", [], 8, "missing fact"]],
  ],
  [
    "plugin-info",
    "Info names the state of an installed server (BLT-05)",
    [["D9-state", [], 9, "missing fact"]],
  ],
  [
    "plugin-info",
    "Disabling a plugin takes the state of its server out of Info (BLT-05)",
    [["D9-disable", [], 13, "stale state"]],
  ],
  ["plugin-info", "Info lists the declared dependencies", [["D10", [], 9, "missing fact"]]],
  [
    "plugin-info",
    "Info of an installed plugin names the plugins that need it",
    [["E33-needed", [], 11, "missing fact"]],
  ],
  [
    "plugin-info",
    "Info says when nobody can tell which plugins need this one",
    [["E36-unreadable", [], 12, "missing fact"]],
  ],
  [
    "plugin-info",
    "Info of a plugin that was not fetched says what is unknown",
    [["D11", [], 9, "false support"]],
  ],
  ["fetch", "Fetching a plugin shows what it contains", [["X1-fetch", [], 11, "lost result"]]],
  [
    "fetch",
    "A plugin with nothing to fetch offers no Fetch",
    [["X2-none", [], 9, "forged action"]],
  ],
  [
    "fetch",
    "Fetching for one of two scopes names the scope",
    [["X3-scope", [], 16, "wrong scope"]],
  ],
  ["fetch", "A fetch keeps the search and the filters", [["X4-keep", [], 19, "ignored query"]]],
  [
    "fetch",
    "A failed fetch keeps the version that was there",
    [["X5-fail", [], 12, "lost action"]],
  ],
  [
    "fetch",
    "A marker that the user moved stays there when the fetch ends",
    [["X13-mark", [], 14, "lost focus"]],
  ],
  [
    "fetch",
    "Info that opened during a fetch shows what the fetch got",
    [["X14-info", [], 13, "stale contents"]],
  ],
  [
    "fetch",
    "Closing a browser leaves the fetch of the one below it running",
    [["X15-below", [], 17, "lost cancel"]],
  ],
  [
    "fetch-many",
    "Fetching the plugins of a marketplace says how many",
    [["X6-market", [], 12, "wrong count"]],
  ],
  ["fetch-many", "A fetch of every plugin takes a scope", [["X7-all", [], 21, "wrong count"]]],
  [
    "fetch-many",
    "A scope with nothing to fetch cannot be chosen",
    [["X8-none", [], 12, "lost focus"]],
  ],
  [
    "fetch-many",
    "Canceling a fetch says what was fetched and what was not",
    [["X9-cancel", [], 12, "lost cancel"]],
  ],
  [
    "fetch-many",
    "A canceled fetch can start again at once",
    [["X10-again", [], 16, "lost result"]],
  ],
  [
    "fetch-many",
    "Closing the browser cancels the fetch that runs",
    [["X11-closed", [], 20, "lost result"]],
  ],
  ["fetch-many", "A held scope fails only its own plugins", [["X12-lock", [], 20, "wrong reason"]]],
  ["filters", "A catalog with nothing to install points to Filters", [["F20", [], 6, "lost row"]]],
  [
    "filters",
    "Interrupt closes the browser from a search and from Filters",
    [["N17", [], 17, "lingering overlay"]],
  ],
  ["filters", "A reopened browser starts with its first view", [["N20", [], 18, "lost row"]]],
  [
    "pending",
    "Pending ignores Browse marks and remembers its scope",
    [["PN1", [], 15, "lost row"]],
  ],
  ["pending", "Pending is empty without an Apply action", [["PN2", [], 3, "lost row"]]],
  [
    "pending",
    "Apply runs only the displayed scopes and refreshes the plan in sequence",
    [["PN3-project", [], 17, "disabled"]],
  ],
  [
    "pending",
    "Apply runs only the displayed scopes and refreshes the plan for both scopes",
    [["PN3-both", [], 16, "unchanged enabled"]],
  ],
  [
    "pending",
    "Apply runs only the displayed scopes and refreshes the plan for one scope",
    [["PN3-user", [], 16, "disabled"]],
  ],
  [
    "pending",
    "Apply waits until the browser displays the selected scope",
    [["PN3-fast", [], 8, "wrong scope"]],
  ],
  [
    "pending",
    "Apply closes an open marketplace when it removes the record",
    [["PN12-open", [], 10, "lost row"]],
  ],
  [
    "pending",
    "Apply keeps Configure selected on the remaining User installation",
    [["PN12-configure", [], 20, "lost focus"]],
  ],
  [
    "pending",
    "Apply stops when a disable moves from Base to Local",
    [["PN13-layer", [], 13, "disabled"]],
  ],
  ["pending", "Pending rows never select changes", [["PN4", [], 12, "write on cancel"]]],
  [
    "pending",
    "Pending scrolls a complete inert plan on one page",
    [["PN9-page", [], 14, "write on cancel"]],
  ],
  [
    "pending",
    "Pending scrolls a complete inert plan across pages",
    [["PN9-scroll", [], 10, "wrong range"]],
  ],
  [
    "pending",
    "Pending explains a blocked plan without Apply for a held move",
    [["PN10-held", [], 9, "lost row"]],
  ],
  [
    "pending",
    "Pending explains a blocked plan without Apply for a missing base file",
    [["PN10-base", [], 9, "lost row"]],
  ],
  [
    "pending",
    "Pending explains a blocked plan without Apply for an invalid layer",
    [["PN10-invalid", [], 9, "lost row"]],
  ],
  [
    "pending",
    "Pending explains a blocked plan without Apply for an unreadable record",
    [["PN10-record", [], 9, "lost row"]],
  ],
  [
    "pending",
    "Pending explains a blocked plan without Apply for a retained workflow",
    [["PN10-retained", [], 5, "lost row"]],
  ],
  [
    "pending",
    "Pending keeps diagnostics beside actionable work in Project",
    [["PN11-project", [], 16, "write on cancel"]],
  ],
  [
    "pending",
    "Pending keeps diagnostics beside actionable work in User",
    [["PN11-user", [], 16, "write on cancel"]],
  ],
  [
    "pending",
    "Pending includes marketplace changes without plugin rows for an addition",
    [["PN12-add", [], 6, "lost row"]],
  ],
  [
    "pending",
    "Pending includes marketplace changes without plugin rows for a removal",
    [["PN12-remove", [], 7, "lost row"]],
  ],
  [
    "pending",
    "Apply stops for a changed destructive plan after an extra disable",
    [["PN13-extra", [], 13, "disabled"]],
  ],
  [
    "pending",
    "Apply stops for a changed destructive plan after a swapped target",
    [["PN13-swap", [], 13, "disabled"]],
  ],
  [
    "pending",
    "Apply stops for a changed destructive plan in another scope",
    [["PN13-scope", [], 16, "disabled"]],
  ],
  [
    "pending",
    "Apply preserves a completed scope after a failure",
    [["PN14", [], 15, "unchanged enabled"]],
  ],
  [
    "pending",
    "Apply keeps a matching version and converges an eligible move",
    [["PN15-version", [], 13, "wider update"]],
  ],
  [
    "pending",
    "Apply changes no activation for a marketplace alone",
    [["PN16", [], 11, "false reload"]],
  ],
  [
    "pending",
    "Apply stops for a changed destructive plan with a new marketplace holder",
    [["PN13-holder", [], 22, "write on cancel"]],
  ],
  [
    "pending",
    "Apply stops for a changed destructive plan with a new dependent",
    [["PN13-dependent", [], 20, "write on cancel"]],
  ],
  [
    "pending",
    "Apply keeps a matching plugin and installs a required option without opening Configure",
    [["PN15-config", [], 13, "lost result"]],
  ],
  ["pending", "Closing during Apply keeps one result", [["PN18", [], 21, "duplicate result"]]],
  [
    "pending",
    "Pending reload activates the changes once for a new plugin",
    [["PN19-install", [], 18, "false reload"]],
  ],
  [
    "pending",
    "Pending reload activates the changes once after a busy session",
    [["PN19-busy", [], 18, "lost notice"]],
  ],
  [
    "pending",
    "Apply Retry returns to the unfinished scope for review after a failure",
    [["PN17-failure", [], 24, "unchanged enabled"]],
  ],
  [
    "pending",
    "Apply Retry returns to the unfinished scope for review with newly destructive work",
    [["PN17-removal", [], 21, "disabled"]],
  ],
  [
    "pending",
    "Apply Retry returns to the unfinished scope for review when the work is already done",
    [["PN17-done", [], 18, "lost focus"]],
  ],
  [
    "navigation",
    "Pending is the fourth tab and Back leaves Autoapply on Settings",
    [["PN5", [], 16, "lost focus"]],
  ],
  ["navigation", "Tab and Shift Tab reach every root in order", [["PN6", [], 16, "lost focus"]]],
  [
    "pointer",
    "Pointer reaches each tab and cancels a stale press on the wide strip",
    [["PN7-wide", [], 30, "lost row"]],
  ],
  [
    "pointer",
    "Pointer reaches each tab and cancels a stale press on the compact strip",
    [["PN7-compact", [], 19, "lost focus"]],
  ],
  [
    "terminal",
    "The active tab survives a shrink and restore on Pending",
    [["PN8-pending", [], 8, "lost row"]],
  ],
  [
    "terminal",
    "The active tab survives a shrink and restore on Autoapply",
    [["PN8-autoapply", [], 12, "lost focus"]],
  ],
  [
    "autoapply",
    "Autoapply shows the winning file after each change",
    [["AA1", [], 17, "lost row"]],
  ],
  [
    "autoapply",
    "Autoapply changes only the clicked cell",
    [
      [
        "AA3-ub",
        [
          "User",
          "Base",
          "Down Right",
          "User      ❯ On           Inherit",
          "Project     Inherit      Inherit",
          "user",
          "claude-plugins.json",
          "claude-plugins.local.json",
          "project",
          "Right",
        ],
        11,
        "wrong Autoapply layer",
      ],
      [
        "AA3-ul",
        [
          "User",
          "Local",
          "Down",
          "User        Inherit    ❯ On",
          "Project     Inherit      Inherit",
          "user",
          "claude-plugins.local.json",
          "claude-plugins.json",
          "project",
          "Left",
        ],
        11,
        "wrong Autoapply layer",
      ],
      [
        "AA3-pb",
        [
          "Project",
          "Base",
          "Right",
          "User        Inherit      Inherit",
          "Project   ❯ On           Inherit",
          "project",
          "claude-plugins.json",
          "claude-plugins.local.json",
          "user",
          "Right",
        ],
        11,
        "wrong Autoapply layer",
      ],
      [
        "AA3-pl",
        [
          "Project",
          "Local",
          "Right Left",
          "User        Inherit      Inherit",
          "Project     Inherit    ❯ On",
          "project",
          "claude-plugins.local.json",
          "claude-plugins.json",
          "user",
          "Left",
        ],
        11,
        "wrong Autoapply layer",
      ],
    ],
  ],
  ["autoapply", "Autoapply ignores a canceled or misplaced click", [["AA4", [], 12, "lost row"]]],
  ["autoapply", "Autoapply ignores Project until Pi trusts it", [["AA5", [], 4, "lost row"]]],
  ["autoapply", "Autoapply reports a shadowed save in Messages", [["AA6", [], 7, "lost row"]]],
  ["autoapply", "An Autoapply edit waits until the next load", [["AA7", [], 8, "lost result"]]],
  [
    "autoapply",
    "Autoapply preserves the files after a refusal for a malformed sibling",
    [["AA8-invalid", [], 7, "lost result"]],
  ],
  [
    "autoapply",
    "Autoapply preserves the files after a refusal for a locked target",
    [["AA8-lock", [], 14, "lost row"]],
  ],
  [
    "autoapply",
    "Autoapply preserves the files after a refusal for a changed generation",
    [["AA8-generation", [], 10, "lost result"]],
  ],
  [
    "autoapply",
    "Autoapply preserves the files after a refusal for shared roots",
    [["AA8-roots", [], 7, "lost result"]],
  ],
  [
    "autoapply",
    "A failed Autoapply message drops Retry when the file already matches",
    [["AA8-done", [], 12, "stale retry"]],
  ],
  [
    "autoapply",
    "Inherit preserves a Base edit made during the save",
    [["AA9-base", [], 7, "lost Base edit"]],
  ],
  ["autoapply", "Autoapply keeps a late save out of another page", [["AA9", [], 11, "lost row"]]],
  ["autoapply", "Autoapply recovers after a failed refresh", [["AA10", [], 11, "lost row"]]],
  ["autoapply", "Autoapply keeps the winning file under an override", [["AA2", [], 9, "lost row"]]],
  ["reset", "Reset reports a data-only sweep", [["RS3-data", [], 17, "lost row"]]],
  ["reset", "Reset retains saved options and other owners", [["RS4-owners", [], 30, "lost row"]]],
  [
    "reset",
    "Reset starts with Cancel and keeps both scopes unchanged",
    [["RS1", [], 14, "lost focus"]],
  ],
  [
    "reset",
    "Reset rebuilds only the chosen scope",
    [
      [
        "RS2-project-discard",
        [
          "project",
          "user",
          "Project",
          "Down",
          "Delete saved plugin data before rebuilding.",
          "Delete all other data, including entries without an installation.",
          "1 data entry",
          "deleted",
          "project",
          "Data removed.",
          "app@tools",
        ],
        26,
        "lost removals",
      ],
      [
        "RS2-user-discard",
        [
          "user",
          "project",
          "User",
          "Down Down",
          "Delete saved plugin data before rebuilding.",
          "Delete all other data, including entries without an installation.",
          "1 data entry",
          "deleted",
          "user",
          "Data removed.",
          "app@tools",
        ],
        26,
        "lost removals",
      ],
      [
        "RS2-project-keep",
        [
          "project",
          "user",
          "Project",
          "End Space Up Up",
          "Keep saved plugin data.",
          "Keep data for unrecorded installations too.",
          "data kept",
          "kept",
          "project --keep-data",
          "Data kept.",
          "app@tools (data kept)",
        ],
        26,
        "lost removals",
      ],
      [
        "RS2-user-keep",
        [
          "user",
          "project",
          "User",
          "End Enter Up",
          "Keep saved plugin data.",
          "Keep data for unrecorded installations too.",
          "data kept",
          "kept",
          "user --keep-data",
          "Data kept.",
          "app@tools (data kept)",
        ],
        26,
        "lost removals",
      ],
    ],
  ],
  [
    "import",
    "Import returns to Settings without changing either scope",
    [["IM1", [], 19, "lost focus"]],
  ],
  ["import", "Import keeps the scope of each Claude Code item", [["IM2", [], 20, "newer version"]]],
  [
    "import",
    "Import changes only the selected scope",
    [
      ["IM3-project", ["Down", "Project", "project", "user", "1.0.0"], 24, "disabled"],
      ["IM3-user", ["Down Down", "User", "user", "project", "2.0.0"], 24, "disabled"],
      ["IM3-up", ["End Up", "Project", "project", "user", "1.0.0"], 22, "lost row"],
    ],
  ],
  ["import", "Import ignores a canceled click", [["IM4", [], 20, "lost focus"]]],
  ["import", "Import counts skipped and failed items separately", [["IM5", [], 19, "lost retry"]]],
  ["import", "Import finds no settings", [["IM6", [], 14, "write on cancel"]]],
  ["import", "Import adds only a marketplace", [["IM7", [], 15, "lost row"]]],
  ["import", "Import keeps credentials out of results", [["IM8", [], 19, "unmasked marketplace"]]],
  [
    "import",
    "Import retries the failed scope after a lock is released",
    [["IM9", [], 19, "lost retry"]],
  ],
  ["import", "Import drops a resolved retry", [["IM10", [], 23, "stale retry"]]],
  [
    "import",
    "Import still reports a slow operation after close",
    [["IM11", [], 30, "duplicate result"]],
  ],
  ["import", "Import activates the installed skill and server", [["IM12", [], 19, "lost notice"]]],
  [
    "import",
    "Import retries only the scope whose declarations were not saved",
    [["IM13-repair", [], 19, "wrong import scope"]],
  ],
  [
    "reset",
    "Reset identifies the missing marketplace in Local",
    [["RS19-local", [], 7, "wrong recovery layer"]],
  ],
  [
    "reset",
    "Reset All removes reviewed hard links across scopes",
    [["RS20-links", [], 11, "retained user link"]],
  ],
  [
    "import",
    "Import retries a failed enable declaration",
    [["IM14-enable", [], 23, "unsaved enable"]],
  ],
  [
    "import",
    "Import retires Retry after a manual repair before opening Messages",
    [["IM15-before", [], 18, "stale retry"]],
  ],
  [
    "import",
    "Import retires Retry after a manual repair while Retry is visible",
    [["IM16-visible", [], 20, "stale retry"]],
  ],
  [
    "reload-now",
    "Reload now activates the plugin that the browser installed",
    [["Z1-key", [], 8, "lost notice"]],
  ],
  ["reload-now", "A click on the reload notice reloads Pi", [["Z2-click", [], 9, "lost notice"]]],
  [
    "reload-now",
    "Settings offers Reload now when nothing has changed",
    [["Z3-settings", [], 22, "lost focus"]],
  ],
  [
    "reload-now",
    "A refused reload keeps the notice and says what to do",
    [["Z4-busy", [], 12, "lost notice"]],
  ],
  [
    "reload-now",
    "A remote plugin works after Fetch, Install and Reload now",
    [["Z5-journey", [], 15, "lost result"]],
  ],
  [
    "reload-now",
    "Several plugins work after a search, an install and Reload now",
    [["V5-journey", [], 15, "lost hidden count"]],
  ],
  [
    "reload-now",
    "Four operations in one browser need one Reload now",
    [["V30-journey", [], 26, "lost result"]],
  ],
  [
    "retry",
    "Retry fetches the plugin that could not be fetched",
    [["Y1-fetch", [], 10, "lost retry"]],
  ],
  [
    "retry",
    "Retry installs in the scope and configuration of the first attempt",
    [["Y2-install", [], 14, "wrong scope"]],
  ],
  [
    "retry",
    "A failure that was settled offers no Retry",
    [["Y3-gone", [], 21, "stale acceptance"]],
  ],
  [
    "retry",
    "Retry of a removal keeps the choices and names what goes now",
    [["Y33-again", [], 18, "unnamed removal"]],
  ],
  [
    "retry",
    "Retry of an update repeats its scope, configuration and options",
    [["Y30-update", [], 14, "lost option"]],
  ],
  [
    "retry",
    "Retry of a reinstall keeps the choice about saved data",
    [["Y30-reinstall", [], 14, "lost data"]],
  ],
  [
    "retry",
    "Retry of an update asks again when it would leave out more",
    [["Y34-changed", [], 18, "newer version"]],
  ],
  [
    "retry",
    "Retry after several plugins runs only what is left",
    [["Y31-rest", [], 31, "lost option"]],
  ],
  [
    "retry",
    "Retry of several plugins goes on after the browser closes",
    [["Y31-closed", [], 26, "lost progress"]],
  ],
  ["retry", "Retry of a prune repeats it in the same scope", [["Y35-prune", [], 17, "lost retry"]]],
  ["retry", "Retry of a removal asks again", [["Y4-remove", [], 14, "lost focus"]]],
  [
    "retry",
    "Retry after a cancellation fetches only the rest",
    [["Y5-canceled", [], 16, "wrong count"]],
  ],
  ["retry", "Retry repeats the fetch of a marketplace", [["Y6-market", [], 12, "lost retry"]]],
  [
    "retry",
    "A failed fetch shows no credential of its source",
    [["Y7-secret", [], 14, "leaked source"]],
  ],
  [
    "retry",
    "Retry changes a dependency that no configuration declares",
    [["Y8-dependency", [], 11, "lost retry"]],
  ],
  [
    "retry",
    "Retry repeats a fetch that failed before it named a plugin",
    [["Y9-refused", [], 11, "lost result"]],
  ],
  ["messages", "Messages says that there are none yet", [["G1-empty", [], 8, "lost row"]]],
  [
    "messages",
    "Messages lists results with their scope and command",
    [["G2-list", [], 15, "wrong total"]],
  ],
  [
    "messages",
    "The scope of Messages narrows the list and not the count",
    [["G3-scope", [], 21, "wrong scope"]],
  ],
  ["messages", "A message opens the plugin it is about", [["G4-page", [], 16, "lost row"]]],
  [
    "messages",
    "A result that needs more than two rows names Messages first",
    [["X30-rows", [], 18, "late pointer"]],
  ],
  [
    "messages",
    "The message of several plugins lists each one",
    [["X31-message", [], 32, "lost plugin line"]],
  ],
  [
    "messages",
    "Open plugin is gone when the catalog lost the plugin",
    [["G5-gone", [], 15, "lost row"]],
  ],
  [
    "messages",
    "Dismissing a message removes that one alone",
    [["G6-dismiss", [], 13, "lost sibling"]],
  ],
  [
    "messages",
    "Messages keeps every result and counts more than a hundred as 100+",
    [["G7-many", [], 10, "wrong total"]],
  ],
  [
    "messages",
    "Messages survive closing the browser and end with a reload",
    [["G8-reopen", [], 11, "lost result"]],
  ],
  [
    "messages",
    "Clearing the messages asks first and starts on Cancel",
    [["G9-cancel", [], 14, "lost focus"]],
  ],
  [
    "messages",
    "Clear empties the history and leaves the plugins alone",
    [["G10-clear", [], 9, "wrong total"]],
  ],
  [
    "messages",
    "An error stays until its page changes, a success until the next key",
    [["G11-error", [], 18, "lingering result"]],
  ],
  [
    "messages",
    "The result of a finished action disappears after ten seconds",
    [["G12-fade", [], 8, "lost result"]],
  ],
  [
    "messages",
    "A change that a message led to stays on the page of the plugin",
    [["G13-market", [], 10, "lost focus"]],
  ],
  [
    "operations",
    "Users can move, search and read Info while an installation runs",
    [["W1-move", [], 21, "lost progress"]],
  ],
  [
    "operations",
    "A second action during an installation only says what still runs",
    [["W2-busy", [], 18, "lost progress"]],
  ],
  // This fault puts the marker of the field on the first row of the list.
  [
    "operations",
    "A result never takes the page of a user who went elsewhere",
    [["W3-late", [], 15, "submitted paste"]],
  ],
  [
    "operations",
    "A result after closing waits for the next browser",
    [["W4-closed", [], 15, "lost result"]],
  ],
  [
    "operations",
    "Space changes a plugin without leaving the list",
    [["W5-toggle", [], 12, "lost progress"]],
  ],
  ["operations", "A toggle lets the user go elsewhere", [["W6-away", [], 16, "lost focus"]]],
  [
    "operations",
    "A plugin that cannot be read keeps its row and its state",
    [["W7-unread", [], 11, "lost result"]],
  ],
  [
    "operations",
    "Install works on a page whose marketplace left the scope meanwhile",
    [["W8-gone", [], 22, "lost focus"]],
  ],
  [
    "operations",
    "A browser that opens during an installation says what still runs",
    [["W9-reopen", [], 24, "lost result"]],
  ],
  [
    "operations",
    "A browser below another one knows what the other one started",
    [["W10-below", [], 18, "lost progress"]],
  ],
  [
    "operations",
    "An update ends by itself after the browser closes",
    [["X32-closed", [], 27, "lost versions"]],
  ],
  [
    "bulk",
    "Installed has its actions once a plugin is installed",
    [["B1-actions", [], 11, "lost scope action"]],
  ],
  [
    "bulk",
    "Update plugins takes both scopes and names what it leaves out",
    [["B2-installed", [], 17, "wrong neighbor"]],
  ],
  [
    "bulk",
    "An update of several plugins says how far it is",
    [["B2-count", [], 17, "lost progress"]],
  ],
  [
    "bulk",
    "Update plugins of a marketplace opens on Configurations",
    [["B3-market", [], 15, "wrong neighbor"]],
  ],
  [
    "bulk",
    "Update plugins can take only the plugins of Local",
    [["B4-local", [], 15, "wider update"]],
  ],
  [
    "bulk",
    "The result of a bulk update names each plugin by its cause",
    [["B5-causes", [], 16, "lost group"]],
  ],
  [
    "bulk",
    "A bulk update that stops names what it did not start",
    [["B6-stopped", [], 20, "lost group"]],
  ],
  [
    "bulk",
    "Update plugins with nothing to do changes nothing",
    [["B7-none", [], 8, "false reload"]],
  ],
  [
    "bulk",
    "Reinstall plugins opens on Keep data and keeps what the user wants to keep",
    [["B8-installed", [], 19, "lost data"]],
  ],
  [
    "bulk",
    "Reinstall plugins of a marketplace touches no other marketplace",
    [["B8-market", [], 20, "lost data"]],
  ],
  [
    "bulk",
    "Reinstall skips partially supported plugins until the user chooses Force reinstall",
    [["B9-force", [], 10, "wider update"]],
  ],
  [
    "bulk",
    "Reinstall plugins leaves disabled plugins alone and names them",
    [["B9-disabled", [], 17, "lost group"]],
  ],
  [
    "prune",
    "The form of a prune starts on User without a dry run",
    [["P30-form", [], 16, "wrong scope"]],
  ],
  [
    "prune",
    "A dry run names what would go and changes nothing",
    [["P31-dry", [], 19, "write on cancel"]],
  ],
  [
    "prune",
    "A prune removes unused dependencies and names them",
    [["P32-prune", [], 23, "lingering data"]],
  ],
  ["prune", "A prune with nothing to remove says so", [["P32-none", [], 8, "false reload"]]],
  [
    "prune",
    "A prune keeps what the user installed and what a disabled plugin needs",
    [["P33-kept", [], 18, "lost data"]],
  ],
  [
    "prune",
    "A prune while another Pi works changes nothing",
    [["P34-locked", [], 14, "write on cancel"]],
  ],
  [
    "prune",
    "A prune that cannot read a plugin's dependencies removes nothing",
    [["P34-unreadable", [], 16, "wrong reason"]],
  ],
  [
    "prune",
    "Prune refuses a new orphan after a dry run",
    [["P34-changed", [], 16, "missing prune refusal"]],
  ],
  [
    "bulk",
    "Retry asks before reinstalling the remaining plugins",
    [["B10-confirm", [], 19, "missing reinstall question"]],
  ],
  [
    "configure",
    "A detail install asks for a missing required value",
    [["OC2", [], 9, "missing option"]],
  ],
  [
    "configure",
    "Optional-only detail install goes straight to Configure options",
    [["OC3", [], 8, "lost result"]],
  ],
  [
    "configure",
    "A detail install accepts a default for a required value",
    [["OC4", [], 8, "lost result"]],
  ],
  [
    "configure",
    "A detail install accepts a saved requirement while a sibling is unset",
    [["OC5", [], 9, "lost result"]],
  ],
  [
    "configure",
    "A detail install skips a requirement declared only by a dependency",
    [["OC6", [], 8, "lost result"]],
  ],
  ["configure", "Marked installation never opens Configure", [["OC7", [], 8, "lost result"]]],
  [
    "configure",
    "Marked installation of several plugins also skips Configure",
    [["OC8", [], 8, "lost result"]],
  ],
  [
    "configure",
    "Disabled details open Configure options for the selected scope",
    [["OC9", [], 19, "exposed secret"]],
  ],
  [
    "configure",
    "Explicit Enable asks even for an unset optional default",
    [["OC10", [], 14, "missing option"]],
  ],
  ["configure", "Space enables without a form", [["OC11", [], 11, "lost result"]]],
  ["configure", "A late result cannot replace another page", [["OC12", [], 14, "lost result"]]],
  [
    "install-configuration",
    "Install asks before it overrides a disabled setting",
    [
      ["AW1-local", ["true", "false", "Local", '{"enabled":true}'], 12, "missing Apply warning"],
      ["AW1-base", ["false", "", "Base", "{}"], 12, "missing Apply warning"],
      ["AW1-both", ["false", "false", "Local", '{"enabled":true}'], 12, "missing Apply warning"],
    ],
  ],
  [
    "install-many",
    "Space removes a plugin from Selected plugins",
    [["U5-uncheck", [], 13, "wrong selection"]],
  ],
  [
    "install-many",
    "A batch identifies the plugins it will turn on",
    [["AW3", [], 18, "missing Apply warning"]],
  ],
  [
    "marketplace-autoupdate",
    "Autoupdate Retry skips a successful scope that changed again",
    [
      [
        "AU7-enable-base",
        [
          "noautoupdate",
          "Down",
          "Enable",
          "Enabled",
          "true",
          "true",
          "scope",
          "autoupdate",
          "user",
        ],
        27,
        "changed project",
      ],
      [
        "AU7-enable-local",
        [
          "noautoupdate",
          "Enter Down",
          "Enable",
          "Enabled",
          "false",
          "true",
          "scope (Local)",
          "autoupdate",
          "user --local",
        ],
        27,
        "changed project",
      ],
      [
        "AU7-disable-base",
        [
          "autoupdate",
          "Down",
          "Disable",
          "Disabled",
          "false",
          "false",
          "scope",
          "noautoupdate",
          "user",
        ],
        27,
        "changed project",
      ],
      [
        "AU7-disable-local",
        [
          "autoupdate",
          "Enter Down",
          "Disable",
          "Disabled",
          "true",
          "false",
          "scope (Local)",
          "noautoupdate",
          "user --local",
        ],
        27,
        "changed project",
      ],
    ],
  ],
  [
    "operations",
    "Closing during a marketplace change leaves its result in Messages",
    [["W5-closed", [], 10, "lost result"]],
  ],
  [
    "prune",
    "Prune reports saved data it could not delete",
    [["D09-P", [], 21, "missing cleanup warning"]],
  ],
  [
    "reinstall",
    "Reinstall keeps the action visible while the user pages through omissions",
    [["R34-long", [], 17, "lost omission"]],
  ],
  [
    "reinstall",
    "Reinstall asks again when the offered plugin loses another component",
    [["R34-offer", [], 25, "lost omission"]],
  ],
  [
    "reinstall",
    "Reinstall reports a saved data cleanup failure",
    [["D09-R", [], 16, "missing cleanup warning"]],
  ],
  [
    "reinstall",
    "A bulk reinstall reports the plugin whose saved data may remain",
    [["D09-B", [], 15, "missing cleanup warning"]],
  ],
  [
    "remove-marketplace",
    "A removed marketplace reports undeleted saved data",
    [["D09-M", [], 20, "missing cleanup warning"]],
  ],
  [
    "remove-marketplace",
    "Removal keeps its confirmation when only dependent order changes",
    [["DC3", [], 20, "lost result"]],
  ],
  ["retry", "Autoupdate Retry keeps a scope that never started", [["AU8", [], 24, "lost result"]]],
  [
    "retry",
    "Retry asks before reinstalling without Keep data",
    [["Y36-confirm", [], 13, "missing reinstall question"]],
  ],
  [
    "retry",
    "Retry asks again when Local turns the plugin off",
    [["AW2", [], 14, "missing Apply warning"]],
  ],
  [
    "selection",
    "Removing the last selected plugin leaves no install action",
    [["U5-empty", [], 15, "wrong selection"]],
  ],
  [
    "text-editing",
    "Ctrl+A moves to the start before Actions can open",
    [["E-ctrl-a", [], 11, "wrong caret"]],
  ],
  [
    "uninstall",
    "Uninstall names every removed plugin whose saved data may remain",
    [["D09-U", [], 17, "missing cleanup warning"]],
  ],
  [
    "uninstall",
    "Uninstall asks again for a new dependent",
    [["DC1", [], 18, "missing new dependent"]],
  ],
  [
    "update-marketplace",
    "A successful automatic update warns about every omitted component",
    [["MU6-auto-omissions", [], 14, "lost result"]],
  ],
];

// The scenarios that name an MCP server run under both implementations.
const builtinToo = new Set([
  "RS7-adapter",
  "RS7-builtin",
  "RS12-activate",
  "RS16-marked",
  "IM12",
  "PN19-install",
  "R34-long",
  "MJ1",
  "MU5-notices",
  "R6",
  "I10",
  "D6",
  "D9-variables",
  "H1-partial",
  "J2-omits",
  "J3-unavailable",
  "J6-consent",
  "J7-moved",
  "J8-named",
  "J9-broken",
  "Q6-ends",
  "U4-fail",
  "U7-mixed",
  "U9-none",
  "U11-known",
  "U18-one",
  "U38-moved",
  "U47-words",
]);

function profilesOf(id) {
  if (["D9-state", "D9-disable"].includes(id)) {
    return ["builtin"];
  }

  return builtinToo.has(id) ? ["adapter", "builtin"] : ["adapter"];
}

export const productionCases = branches.flatMap(([file, name, examples]) =>
  examples.map(([id, example, step, fault]) => ({
    id,
    uri: "features/plugin/tui/" + file + ".feature",
    name,
    example,
    step,
    fault,
    profiles: profilesOf(id),
  })),
);

if (import.meta.main) {
  const { runAudit } = await import("./tui-case-audit.mjs");
  await runAudit(cases, productionCases, process.argv.slice(2));
}
