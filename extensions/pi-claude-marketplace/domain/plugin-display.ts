/** Raw author text. The presenter cleans it before display. */
export interface PluginDisplay {
  readonly displayName?: string;
  readonly description?: string;
  readonly license?: string;
  readonly homepage?: string;
  readonly repository?: string;
  readonly category?: string;
  readonly author?: { readonly name: string; readonly email?: string; readonly url?: string };
  readonly keywords?: readonly string[];
  readonly tags?: readonly string[];
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

function list(value: unknown): string[] | undefined {
  if (!Array.isArray(value) || !value.every((item): item is string => typeof item === "string")) {
    return undefined;
  }

  const items = value.filter((item) => item.trim() !== "");
  return items.length === 0 ? undefined : items;
}

function author(value: unknown): PluginDisplay["author"] {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }

  const { name, email, url } = value as Record<string, unknown>;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    (email !== undefined && typeof email !== "string") ||
    (url !== undefined && typeof url !== "string")
  ) {
    return undefined;
  }

  return { name, ...(email?.trim() && { email }), ...(url?.trim() && { url }) };
}

const READERS = {
  displayName: text,
  description: text,
  license: text,
  homepage: text,
  repository: text,
  author,
  keywords: list,
  category: text,
  tags: list,
} satisfies Record<keyof PluginDisplay, (value: unknown) => unknown>;

/** D-CPL5-05: each field takes the entry first. Only the entry supplies category and tags. */
export function pluginDisplay(
  entry: Readonly<Record<string, unknown>> | undefined,
  manifest: Readonly<Record<string, unknown>> | undefined,
): PluginDisplay {
  const fields: Record<string, unknown> = {};
  for (const [key, read] of Object.entries(READERS)) {
    const value =
      read(entry?.[key]) ??
      (key === "category" || key === "tags" ? undefined : read(manifest?.[key]));
    if (value !== undefined) {
      fields[key] = value;
    }
  }

  return fields;
}
