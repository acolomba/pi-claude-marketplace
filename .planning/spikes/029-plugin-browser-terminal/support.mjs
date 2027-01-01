/** Synthetic compatibility examples for the interactive prototype, not a resolver. */
const component = (kind, state = "supported", reason) => ({ kind, state, reason });
const skills = () => component("Skills");
const lsp = () => component("lspServers", "unsupported", "Pi has no language-server bridge.");
const sse = () =>
  component(
    "MCP server: events",
    "unsupported",
    "SSE is unsupported by built-in MCP; requires pi-mcp-adapter.",
  );

export function supportFixture(index) {
  const clean = {
    components: [skills(), component("Commands")],
    reasons: [],
    runtimeRequirements: [],
    runtimeWarnings: [],
    optionsUnset: [],
  };
  const cases = {
    0: {
      partial: true,
      components: [skills(), component("Agents"), lsp()],
      runtimeRequirements: ["pi-subagents"],
    },
    1: { installed: true },
    2: {
      remote: true,
      components: [],
      fetchedSupport: {
        partial: false,
        blocked: false,
        components: [skills(), component("Commands")],
      },
    },
    3: {
      blocked: true,
      components: [lsp()],
      reasons: ["No supported components remain: this plugin declares only lspServers."],
    },
    4: {
      blocked: true,
      components: [],
      reasons: [
        "Invalid hooks.json: PreToolUse command handler is missing its required command field.",
      ],
    },
    5: {
      partial: true,
      optionsUnset: ["workspace", "apiToken"],
      components: [skills(), component("MCP server: workspace")],
    },
    6: {
      components: [component("Agents"), component("Workflows")],
      runtimeRequirements: ["pi-subagents", "@quintinshaw/pi-dynamic-workflows"],
    },
    7: {
      partial: true,
      mcpImplementation: "builtin",
      components: [skills(), sse()],
      runtimeRequirements: ["pi-mcp-adapter"],
    },
    8: {
      mcpImplementation: "adapter",
      components: [skills(), component("MCP server: events (SSE)")],
      runtimeWarnings: ["MCP server events is supported but disconnected."],
    },
    9: {
      mcpImplementation: "neither",
      components: [skills(), component("MCP server: tools (stdio)")],
      runtimeRequirements: ["pi-mcp-adapter or builtin mcp"],
      runtimeWarnings: ["No MCP implementation is active; server data can still be installed."],
    },
    10: { installed: true, updateAvailable: true, version: "1.0.0", candidateVersion: "1.1.0" },
    11: {
      installed: true,
      partial: false,
      updateAvailable: true,
      candidatePartial: true,
      version: "1.0.0",
      candidateVersion: "2.0.0",
      candidateComponents: [skills(), lsp()],
    },
    12: { installed: true, enabled: false },
    13: { installed: true, partial: true, components: [skills(), lsp()], acceptedPartial: true },
    14: {
      partial: true,
      components: [
        skills(),
        component("Hook: PreToolUse command"),
        component(
          "Hook: SessionStart prompt",
          "unsupported",
          "Prompt handlers cannot map to Pi; this handler is dropped.",
        ),
      ],
    },
    15: {
      partial: true,
      components: [
        skills(),
        component(
          "MCP server: bundle",
          "unsupported",
          "The .mcpb bundle cannot be unpacked or translated by this bridge.",
        ),
      ],
    },
    16: {
      components: [skills(), component("Workflows")],
      runtimeRequirements: ["@quintinshaw/pi-dynamic-workflows"],
      runtimeWarnings: [
        "Workflow publish.ts was skipped by the workflow engine's per-file validation.",
      ],
    },
    17: {
      mcpImplementation: "builtin",
      components: [skills(), component("MCP server: project-tools (stdio)")],
      runtimeWarnings: ["Project MCP server project-tools is awaiting project trust."],
    },
    18: {
      remote: true,
      sourceType: "git",
      components: [],
      fetchedSupport: {
        partial: true,
        blocked: false,
        components: [
          skills(),
          component(
            "MCP server: research",
            "unsupported",
            "WebSocket transport is unsupported by both MCP implementations.",
          ),
        ],
      },
    },
    19: {
      remote: true,
      sourceType: "git",
      components: [],
      fetchedSupport: {
        partial: false,
        blocked: true,
        components: [],
        reasons: ["Invalid plugin.json: the manifest name must be a non-empty string."],
      },
    },
  };
  return { ...clean, ...structuredClone(cases[index] || {}) };
}

export function supportStatus(plugin) {
  if (plugin.installed) {
    if (plugin.enabled === false) return "disabled";
    if (plugin.partial) return "partially installed";
    if (plugin.updateAvailable)
      return plugin.candidatePartial ? "partially upgradable" : "upgradable";
    return "installed";
  }
  if (plugin.remote) return "remote";
  if (plugin.blocked) return "unavailable";
  return plugin.partial ? "partially available" : "available";
}

const componentLines = (components = []) =>
  components.map(
    ({ kind, state, reason }) =>
      `${state === "unsupported" ? "⊖ " : ""}${kind} · ${state}${reason ? ` — ${reason}` : ""}`,
  );

export function supportInfo(plugin) {
  if (plugin.remote) return ["Compatibility unknown until the source is fetched."];
  return [
    ...componentLines(plugin.components),
    ...(plugin.reasons || []).map((reason) => `⊘ ${reason}`),
    ...(plugin.optionsUnset?.length
      ? [
          `{options not set} ${plugin.optionsUnset.join(", ")}. Partial installation leaves these options unset.`,
        ]
      : []),
    ...(plugin.mcpImplementation
      ? [
          `MCP implementation: ${plugin.mcpImplementation === "neither" ? "none active" : plugin.mcpImplementation}`,
        ]
      : []),
    ...(plugin.runtimeRequirements || []).map(
      (requirement) => `{requires ${requirement}} Runtime requirement; installation can proceed.`,
    ),
    ...(plugin.runtimeWarnings || []).map((warning) => `Runtime: ${warning}`),
    ...(plugin.updateAvailable
      ? [
          `Update available: ${plugin.version || "1.0.0"} → ${plugin.candidateVersion || "new cached version"}`,
        ]
      : []),
    ...(plugin.candidatePartial && !plugin.partial
      ? [
          "The current installation is supported. Updating introduces unsupported content:",
          ...componentLines(plugin.candidateComponents),
        ]
      : []),
    ...(plugin.blocked ? ["Partial cannot override this unavailable result."] : []),
  ];
}

export function inspectFixture(plugin) {
  if (!plugin.remote) return {};
  return {
    remote: false,
    ...(plugin.fetchedSupport
      ? structuredClone(plugin.fetchedSupport)
      : { components: [skills(), component("Commands")], partial: false, blocked: false }),
  };
}
