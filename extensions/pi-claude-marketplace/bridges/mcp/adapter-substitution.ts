// bridges/mcp/adapter-substitution.ts
//
// How the entries of one plugin are filled for pi-mcp-adapter. The stage of an
// install and of an update makes its entries with it.
//
// The CLAUDE_PROJECT_DIR arm is decided here, once (MENV-03): project scope
// resolves `${CLAUDE_PROJECT_DIR}` to the project root `cwd` (NOT scopeRoot);
// user scope carries `undefined`, so the reference stays in the entry for Pi's
// process to supply at runtime (AVAR-01). `env` is the caller's environment,
// which Claude's rule reads to decide which variables are set (AVAR-02,
// D-08-06).
//
// D-PG10-11 / D-PG10-23: each option that a server names becomes a reference to
// its owned process variable, also an option with no value, whose server is held
// back until the option gets one (D-PO1-05). `env` gets the variable of each
// option that has a value, with the escaped text that Pi's process gets for it,
// and no other option variable. So the `caFile` origin rule and the OAuth
// decision read an option as the adapter will. The name comes from the function
// that names the process variables, so a restage of an unchanged plugin writes
// the same reference.
//
// D-PO5-02: a value of `env` or `headers` that names a secret becomes one
// command, which says where the secret stands and what stands around it. The
// user's files are those of the user scope, for both scopes (D-PO1-01).

import { serverOptionKeys } from "../../domain/claude-mcp-variables.ts";
import { OWNED_VARIABLE_PREFIX, ownedOptionVariableName } from "../../domain/user-config.ts";
import { locationsFor } from "../../persistence/locations.ts";

import { withCurrentOptionVariables } from "./adapter-escape.ts";
import { secretFieldCommand } from "./secret-command.ts";
import { adapterFieldEncoder } from "./substitute.ts";

import type { ClaudeEnv, SecretSegment, Segment } from "../../domain/claude-mcp-variables.ts";
import type { SecretFieldPart } from "../../domain/secret-field.ts";
import type { OwnedOptions } from "../../domain/user-config.ts";
import type { Scope } from "../../shared/types.ts";
import type { McpFieldEncoder, McpSubstitutionContext, SecretFieldWriter } from "./substitute.ts";

/** One plugin in one scope, and what its entries are filled with. */
export interface AdapterSubstitutionInput {
  readonly scope: Scope;
  readonly marketplace: string;
  readonly plugin: string;
  readonly pluginRoot: string;
  readonly pluginData: string;
  readonly cwd: string;
  readonly env: ClaudeEnv;
  /** From `withAdapterOptionValues`, or `undefined` for a plugin with no `userConfig`. */
  readonly options: OwnedOptions | undefined;
  /** The raw configs of the servers, whose option keys get a variable name. */
  readonly servers: readonly unknown[];
}

// The plugin's own text never gives a reference to the variable of an option
// (`segmentFor` in `domain/claude-mcp-variables.ts`), so the name tells it apart.
function partOf(segment: Segment | SecretSegment): SecretFieldPart {
  if (segment.kind !== "ref") {
    return segment;
  }

  const { name, fallback } = segment;
  return name.startsWith(OWNED_VARIABLE_PREFIX)
    ? { kind: "option", name }
    : { kind: "variable", name, ...(fallback !== undefined && { fallback }) };
}

/** Writes the command of each value that names a secret of the entry `savedKey` (D-PO-06). */
function secretFieldWriter(savedKey: string, cwd: string): SecretFieldWriter {
  const { secretsJsonPath, baseConfigJsonPath } = locationsFor("user", cwd);
  return (segments, fieldClass) =>
    secretFieldCommand({
      plugin: savedKey,
      secretsFile: secretsJsonPath,
      configFile: baseConfigJsonPath,
      fieldClass,
      parts: segments.map(partOf),
    });
}

/** The substitution and the encoder of one plugin's adapter entries. */
export function adapterSubstitution(input: AdapterSubstitutionInput): {
  readonly substitution: McpSubstitutionContext;
  readonly encoder: McpFieldEncoder;
} {
  const { scope, marketplace, plugin, pluginRoot, pluginData, cwd, options } = input;
  const address = { scope, marketplace, plugin };
  const named = input.servers.flatMap((server) => serverOptionKeys(server));
  const names = new Map(
    named.map((key) => [key, ownedOptionVariableName({ ...address, key })] as const),
  );
  const mcpValues = options?.mcpValues ?? new Map<string, string>();
  return {
    substitution: {
      pluginRoot,
      pluginData,
      projectDir: scope === "project" ? cwd : undefined,
      env: withCurrentOptionVariables(input.env, address, mcpValues),
      options,
    },
    // Without options no value names a secret, so nothing calls the writer.
    encoder: adapterFieldEncoder(names, secretFieldWriter(options?.savedKey ?? "", cwd)),
  };
}
