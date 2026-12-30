// bridges/agents/grant-forms.ts
//
// MGRT-01: the grant form of each MCP implementation for one generated agent.
// The stage writes the active implementation's form and records both forms on
// the agent's index row, even when they are the same, so a load after a switch
// can swap the file's frontmatter block without converting the agent again,
// and reads the row alone (RMV-05).
//
//   1. Each form maps the declared servers its implementation's profile
//      supports, in declaration order. For the adapter form these are the
//      servers the mcp phase writes (ANAME-02).
//   2. A grant of any other server is dropped from that form with the
//      converter's usual warning.
//   3. A denied tool of a server whose text names an option is excluded from
//      the adapter form under each name that the tool can have (D-PO5-04).
//   4. Both forms keep empty lists. If every tool is unknown in one form,
//      that form names them so the launch can say why it refused the agent.
//   5. D-PO5-04: a file that takes the adapter form of an agent that grants a
//      server without an entry holds the memory form in its place. That form
//      comes from the stored adapter form (`memory-grants.ts`), and the row
//      records it beside the two forms.

import { directOptionKeys } from "../../domain/claude-mcp-variables.ts";
import { profileFor } from "../../domain/mcp-implementation.ts";
import { storedGrantForms } from "../../persistence/agents-index-io.ts";

import { convertAgent } from "./convert.ts";
import { memoryGrantForm } from "./memory-grants.ts";
import { stagedOptionBody } from "./option-body.ts";

import type { McpImplementationId } from "../../domain/mcp-implementation.ts";
import type {
  AgentGrantForm,
  AgentMemoryForm,
  StoredGrantForms,
} from "../../persistence/agents-index-io.ts";
import type { ConvertAgentInput } from "./convert.ts";
import type { ConvertedAgent, StageAgentsInput } from "./types.ts";

/** The conversion input both forms share; each form adds its implementation and servers. */
export type GrantFormInput = Omit<
  ConvertAgentInput,
  "mcpServerNames" | "optionServerNames" | "mcpImplementation"
>;

/**
 * MGRT-01 / ANAME-02: converts one agent for the stage. Each form
 * maps the declared servers its implementation's profile supports; the
 * adapter form's servers are the ones the mcp phase writes. The file gets the
 * built-in form when the active implementation is built-in and the adapter
 * form otherwise (`none` included). `recorded` always holds the row's
 * `mcpImplementation` and `mcpForms`: the file's form, and the other form
 * even when its block is the same (RMV-05). `memoryForm`
 * is there when the file holds that form in place of the adapter form
 * (D-PO5-04).
 */
export function convertAgentGrantForms(
  input: GrantFormInput,
  grantForms: StageAgentsInput["mcpGrantForms"],
): {
  readonly agent: ConvertedAgent;
  readonly recorded: StoredGrantForms;
  readonly memoryForm?: AgentMemoryForm;
} {
  // MGRT-01: with no active implementation the file gets the adapter form.
  const fileForm: McpImplementationId =
    grantForms.active === "none" ? "adapter" : grantForms.active;
  const otherForm: McpImplementationId = fileForm === "builtin" ? "adapter" : "builtin";
  const agent = convertAgent(formInput(input, fileForm, grantForms.declaredMcpServers));
  const other = convertAgent(formInput(input, otherForm, grantForms.declaredMcpServers));
  const held = storedForm(agent);
  const memoryForm =
    fileForm === "adapter" ? memoryGrantForm(held, grantForms.memoryServers) : undefined;
  return {
    agent: bindChildSettings(agent, other, input),
    recorded: storedGrantForms(fileForm, held, storedForm(other)),
    ...(memoryForm !== undefined && { memoryForm }),
  };
}

// The companion sends the selected prompt to both kinds of child, but no
// file path or agentScope. A grant switch replaces only the frontmatter,
// so the same body must identify the file for either implementation.
function bindChildSettings(
  agent: ConvertedAgent,
  other: ConvertedAgent,
  input: GrantFormInput,
): ConvertedAgent {
  const fields =
    /^(?:maxTurns|autoCompactWindow|cacheTtl|numericEffort|qualifiedSkills|deniedMcpServers|memory):/mu;
  if (!fields.test(agent.frontmatter) && !fields.test(other.frontmatter)) {
    return agent;
  }

  const scope = input.projectDir === undefined ? "user" : "project";
  const marker = `<!-- pi-claude-marketplace:${scope}:${encodeURIComponent(agent.generatedName)} -->`;
  const template = agent.optionBody?.template ?? agent.fileContent.slice(agent.frontmatter.length);
  const marked = stagedOptionBody(`\n${marker}\n${template.slice(1)}`, input.options);
  return {
    ...agent,
    fileContent: agent.frontmatter + marked.body,
    ...(marked.stored !== undefined && { optionBody: marked.stored }),
  };
}

/**
 * ANAME-02 / MGRT-01: the declared servers `implementation` can run, in
 * declaration order. `Object.entries` reads own keys only, so a server named
 * `__proto__` stays a server.
 */
function serverNamesFor(
  implementation: McpImplementationId,
  declaredMcpServers: Readonly<Record<string, unknown>>,
): string[] {
  const profile = profileFor(implementation);
  return Object.entries(declaredMcpServers)
    .filter(([, config]) => profile.classify(config).kind === "supported")
    .map(([name]) => name);
}

/**
 * D-PO5-04: the declared servers whose command, arguments, or address name an
 * option. Only such a server can lose its entry, so only its denied tools need
 * the names that they have in memory.
 */
function optionServerNamesOf(
  declaredMcpServers: Readonly<Record<string, unknown>>,
): ReadonlySet<string> {
  return new Set(
    Object.entries(declaredMcpServers)
      .filter(([, config]) => directOptionKeys(config).length > 0)
      .map(([name]) => name),
  );
}

/** The conversion input of `implementation`'s form, over the servers it runs. */
function formInput(
  input: GrantFormInput,
  implementation: McpImplementationId,
  declaredMcpServers: Readonly<Record<string, unknown>>,
): ConvertAgentInput {
  return {
    ...input,
    mcpImplementation: implementation,
    mcpServerNames: serverNamesFor(implementation, declaredMcpServers),
    optionServerNames: optionServerNamesOf(declaredMcpServers),
  };
}

/** A form as the row stores it: copies, so the row shares no array with the agent. */
function storedForm(agent: ConvertedAgent): AgentGrantForm {
  return {
    frontmatter: agent.frontmatter,
    warnings: [...agent.warnings],
    droppedTools: [...agent.droppedTools],
  };
}
