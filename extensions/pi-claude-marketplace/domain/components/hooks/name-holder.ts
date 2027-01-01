import type { Scope } from "../../../shared/types.ts";

/** An enabled plugin with hooks in its own files. */
export interface HookNameClaim {
  readonly scope: Scope;
  readonly prefix: string;
  readonly installedAt: string;
  readonly key: string;
}

function precedes(a: HookNameClaim, b: HookNameClaim): boolean {
  if (a.scope !== b.scope) {
    return a.scope === "user";
  }

  if (a.installedAt !== b.installedAt) {
    return a.installedAt < b.installedAt;
  }

  return a.key < b.key;
}

/** Selects one plugin per name across both scopes, independently of load order. */
export function hookNameHolders<T extends HookNameClaim>(
  claims: readonly T[],
): ReadonlyMap<string, T> {
  const holders = new Map<string, T>();
  for (const claim of claims) {
    const holder = holders.get(claim.prefix);
    if (holder === undefined || precedes(claim, holder)) {
      holders.set(claim.prefix, claim);
    }
  }

  return holders;
}
