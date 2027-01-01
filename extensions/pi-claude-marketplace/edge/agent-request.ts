/** @fileoverview Apply the agent's cache lifetime and integer effort to Anthropic Messages requests. */

type Fields = Record<string, unknown>;

function record(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Visit cache breakpoints only at the request, tool, system and message block
// levels. A tool's input schema and its arguments may also contain cache_control.
function setLifetime(block: unknown, ttl: string): void {
  if (!record(block)) {
    return;
  }

  const control = block.cache_control;
  if (record(control) && control.type === "ephemeral") {
    if (ttl === "1h") {
      control.ttl = ttl;
    } else {
      delete control.ttl;
    }
  }
}

function setBlockLifetimes(blocks: unknown, ttl: string): void {
  if (Array.isArray(blocks)) {
    for (const block of blocks) {
      setLifetime(block, ttl);
    }
  }
}

function setCacheLifetime(payload: Fields, ttl: string): void {
  setLifetime(payload, ttl);
  setBlockLifetimes(payload.system, ttl);
  setBlockLifetimes(payload.tools, ttl);
  if (Array.isArray(payload.messages)) {
    for (const message of payload.messages) {
      if (record(message)) {
        setBlockLifetimes(message.content, ttl);
      }
    }
  }
}

// pi-ai emits empty system messages for per-turn effort on newer models.
function effortMarker(message: unknown): boolean {
  return (
    record(message) &&
    message.role === "system" &&
    Array.isArray(message.content) &&
    message.content.length === 0 &&
    record(message.output_config) &&
    "effort" in message.output_config
  );
}

/** Claude Code sends no named effort for an integer. Preserve unrelated output settings. */
export function applyAgentRequest(
  payload: unknown,
  fields: Readonly<Record<string, unknown>>,
): void {
  if (!record(payload)) {
    return;
  }

  const ttl = fields.cacheTtl;
  if (ttl === "1h" || ttl === "5m") {
    setCacheLifetime(payload, ttl);
  }

  if (fields.numericEffort === true) {
    if (record(payload.output_config)) {
      delete payload.output_config.effort;
      if (Object.keys(payload.output_config).length === 0) {
        delete payload.output_config;
      }
    }

    if (Array.isArray(payload.messages)) {
      payload.messages = payload.messages.filter((message: unknown) => !effortMarker(message));
    }
  }
}
