// domain/components/hooks/mcp-tool-input.ts
//
// The `input` that an MCP tool hook sends to its server (D-RG14-02,
// D-RG14-05). A text in it can name values of the hook's own payload.

const MAX_LEVELS = 256;

// Claude Code's exact form of a reference. Any other text stays as written.
const REFERENCE = /\$\{([A-Za-z_][\w.]*)\}/gu;

/**
 * D-RG14-05: whether `input` is nested more than 256 levels deep, the limit of
 * Claude Code. `input` is level 1, and a list counts like an object. The walk
 * keeps its own stack, so no depth overflows it.
 */
export function isMcpInputTooDeep(input: unknown): boolean {
  const pending = [{ node: input, level: 1 }];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    const { node, level } = next;
    if (typeof node !== "object" || node === null) {
      continue;
    }

    if (level > MAX_LEVELS) {
      return true;
    }

    for (const child of Object.values(node)) {
      pending.push({ node: child, level: level + 1 });
    }
  }

  return false;
}

// Own properties only: upstream also reads inherited ones, so `${constructor}`
// gives a function's text there and an empty string here (D-RG14-02).
function referredText(payload: unknown, path: string): string {
  let found = payload;
  for (const name of path.split(".")) {
    if (typeof found !== "object" || found === null || !Object.hasOwn(found, name)) {
      return "";
    }

    found = (found as Readonly<Record<string, unknown>>)[name];
  }

  if (found === undefined || found === null) {
    return "";
  }

  return typeof found === "string" ? found : JSON.stringify(found);
}

/**
 * D-RG14-02: a copy of `input` with each reference `${name.name}` in a text
 * filled from `payload`, in one pass. An object or a list fills in as JSON
 * text, and a missing or `null` value as an empty string. Keys and values of
 * other types stay. Only for an input that `isMcpInputTooDeep` lets pass.
 */
export function fillMcpToolInput(input: unknown, payload: unknown): unknown {
  if (typeof input === "string") {
    return input.replace(REFERENCE, (_reference, path: string) => referredText(payload, path));
  }

  if (Array.isArray(input)) {
    return input.map((item) => fillMcpToolInput(item, payload));
  }

  if (typeof input !== "object" || input === null) {
    return input;
  }

  // `fromEntries` defines each key, so a key `__proto__` stays plain data.
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, fillMcpToolInput(value, payload)]),
  );
}

/**
 * D-RG14-05: the part of a hook's identity that its `input` gives. Every input
 * that is too deep has one key, because its JSON text can overflow the stack.
 */
export function mcpToolInputKey(input: unknown): string {
  return isMcpInputTooDeep(input) ? "too deep" : JSON.stringify(input ?? {});
}
