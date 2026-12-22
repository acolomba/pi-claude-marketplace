/** A judge can decide only with a well-formed verdict. */
export type HookVerdict =
  | {
      readonly kind: "verdict";
      readonly ok: boolean;
      readonly reason: string | undefined;
      readonly impossible: boolean;
    }
  | { readonly kind: "no-verdict"; readonly cause: "invalid-json" | "invalid-fields" };

/** D-RG12-04: keep only the three fields that can affect hook behavior. */
export function verdictOf(value: unknown): HookVerdict {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    !("ok" in value) ||
    typeof value.ok !== "boolean"
  ) {
    return { kind: "no-verdict", cause: "invalid-fields" };
  }

  const reason = "reason" in value ? value.reason : undefined;
  const impossible = "impossible" in value ? value.impossible : false;
  if ((reason !== undefined && typeof reason !== "string") || typeof impossible !== "boolean") {
    return { kind: "no-verdict", cause: "invalid-fields" };
  }

  return { kind: "verdict", ok: value.ok, reason, impossible };
}

function parseJson(text: string): ReturnType<typeof readHookVerdict> {
  try {
    return { kind: "parsed", value: JSON.parse(text) as unknown };
  } catch {
    return { kind: "no-verdict", cause: "invalid-json" };
  }
}

/** Reads a complete JSON value or the first bare or JSON code block. */
export function readHookVerdict(
  text: string,
):
  | { readonly kind: "parsed"; readonly value: unknown }
  | { readonly kind: "no-verdict"; readonly cause: "invalid-json" } {
  const trimmed = text.trim();
  const whole = parseJson(trimmed);
  if (whole.kind === "parsed") {
    return whole;
  }

  let opening: RegExpExecArray | undefined;
  for (const fence of trimmed.matchAll(/^```[^\r\n]*/gm)) {
    if (opening === undefined) {
      opening = fence;
    } else if (/^```[ \t]*$/.test(fence[0])) {
      if (/^```(?:json)?[ \t]*$/i.test(opening[0])) {
        return parseJson(trimmed.slice(opening.index + opening[0].length, fence.index));
      }

      opening = undefined;
    }
  }

  return whole;
}
