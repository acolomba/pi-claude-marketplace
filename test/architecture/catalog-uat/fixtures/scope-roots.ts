import {
  notifyScopeRootsRefused,
  notifyScopeRootsShared,
} from "../../../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { resolveRawSurface } from "../../../../extensions/pi-claude-marketplace/shared/notification-resolve.ts";
import { piWithBothLoaded } from "../mock-pi.ts";

import type {
  ScopeRootsRefusedSurface,
  ScopeRootsSharedSurface,
} from "../../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { CatalogFixture, FixtureMap } from "../fixture-types.ts";

/**
 * One scope-roots raw surface as a catalog fixture. `emit` sends its relation
 * through the public helper that a read-only command or the load (ISO-01), or
 * the edge gate (ISO-03), calls, and `present` resolves the same surface. The
 * warning has severity `warning` and the refusal `error` (D-15, PMOD-01).
 */
function scopeRootsFixture(
  surface: ScopeRootsSharedSurface | ScopeRootsRefusedSurface,
): CatalogFixture {
  const notifyRelation =
    surface.kind === "scope-roots-shared" ? notifyScopeRootsShared : notifyScopeRootsRefused;
  return {
    pi: piWithBothLoaded(),
    expectedSeverity: surface.kind === "scope-roots-shared" ? "warning" : "error",
    emit: (ctx, run): void => {
      notifyRelation(ctx, run, surface.relation);
    },
    present: () => resolveRawSurface(surface),
  };
}

/** Catalog fixtures for the shared-store warning and the command refusal. */
export const SCOPE_ROOTS_FIXTURES: FixtureMap = {
  "scope-roots-shared": {
    shared: scopeRootsFixture({ kind: "scope-roots-shared", relation: "shared" }),
    uncertain: scopeRootsFixture({ kind: "scope-roots-shared", relation: "uncertain" }),
  },
  "scope-roots-refused": {
    shared: scopeRootsFixture({ kind: "scope-roots-refused", relation: "shared" }),
    uncertain: scopeRootsFixture({ kind: "scope-roots-refused", relation: "uncertain" }),
  },
};
