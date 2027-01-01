import { readTranscriptBranch } from "./hook-transcript.ts";

type Fields = Readonly<Record<string, unknown>>;

function fields(value: unknown): Fields {
  return typeof value === "object" && value !== null ? (value as Fields) : {};
}

// pi-subagents totals the whole run. Claude Code reports just the final request.
function requestTokens(usage: Fields) {
  const { input, output, cacheWrite, cacheRead } = usage;
  if (
    typeof input !== "number" ||
    typeof output !== "number" ||
    typeof cacheWrite !== "number" ||
    typeof cacheRead !== "number"
  ) {
    return {};
  }

  return {
    totalTokens: input + output + cacheWrite + cacheRead,
    usage: {
      input_tokens: input,
      output_tokens: output,
      cache_creation_input_tokens: cacheWrite,
      cache_read_input_tokens: cacheRead,
    },
  };
}

/** A child's model switches and the token counts of its last request. */
export async function agentMetrics(
  file: string,
): Promise<{ hookAgentMetrics?: Readonly<Record<string, unknown>> }> {
  const modelsUsed: string[] = [];
  let last: Fields = {};
  for (const entry of await readTranscriptBranch(file)) {
    const message = fields(entry.message);
    if (entry.type !== "message" || message.role !== "assistant") {
      continue;
    }

    const { model, provider } = message;
    if (typeof model === "string" && typeof provider === "string") {
      const name = provider + "/" + model;
      if (modelsUsed.at(-1) !== name) {
        modelsUsed.push(name);
      }
    }

    last = fields(message.usage);
  }

  const metrics = { ...requestTokens(last), ...(modelsUsed.length > 1 ? { modelsUsed } : {}) };
  return Object.keys(metrics).length === 0 ? {} : { hookAgentMetrics: metrics };
}
