/** Structural minimum shared by every per-scope list row. */
export interface Sortable {
  readonly name: string;
  readonly scope: "user" | "project";
}

// Built once: `localeCompare` with options builds the same collator on every
// call, which costs about 70 times more over a sort of a large catalog.
const NAME_COLLATOR = new Intl.Collator(undefined, { sensitivity: "base" });

/** The name step of the shared order: names compared without letter case. */
export function compareNames(a: string, b: string): number {
  return NAME_COLLATOR.compare(a, b);
}

/**
 * Canonical name-first ordering: case-insensitive name, then project before
 * user. Exact ties return zero so stable sort preserves caller order.
 */
export function compareByNameThenScope(a: Sortable, b: Sortable): number {
  const byName = compareNames(a.name, b.name);
  if (byName !== 0) {
    return byName;
  }

  if (a.scope === b.scope) {
    return 0;
  }

  return a.scope === "project" ? -1 : 1;
}
