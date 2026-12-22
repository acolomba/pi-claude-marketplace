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

/** Read a complete JSON value or the first bare or JSON code fence. */
export function readHookVerdict(
  text: string,
):
  | { readonly kind: "parsed"; readonly value: unknown }
  | { readonly kind: "no-verdict"; readonly cause: "invalid-json" } {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?[ \t]*\r?\n([\s\S]*?)^```[ \t]*\r?$/im.exec(trimmed);
  try {
    return { kind: "parsed", value: JSON.parse(fenced?.[1] ?? trimmed) as unknown };
  } catch {
    return { kind: "no-verdict", cause: "invalid-json" };
  }
}
