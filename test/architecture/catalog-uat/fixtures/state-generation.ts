import {
  notifyStateGenerationRefused,
  notifyStateGenerationSkipped,
} from "../../../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { resolveRawSurface } from "../../../../extensions/pi-claude-marketplace/shared/notification-resolve.ts";
import { piWithBothLoaded } from "../mock-pi.ts";

import type {
  StateGenerationRefusedSurface,
  StateGenerationSkippedSurface,
} from "../../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { CatalogFixture, FixtureMap } from "../fixture-types.ts";

/**
 * One state-generation raw surface as a catalog fixture. `emit` sends its
 * finding through the public helper the load (GEN-02) or the generation gate
 * (GEN-03) calls, and `present` resolves the same surface. The skipped
 * warning has severity `warning` and the refusal `error` (D-15, PMOD-01).
 */
function generationFixture(
  surface: StateGenerationSkippedSurface | StateGenerationRefusedSurface,
): CatalogFixture {
  const { kind, ...finding } = surface;
  return {
    pi: piWithBothLoaded(),
    expectedSeverity: kind === "state-generation-skipped" ? "warning" : "error",
    emit: (ctx, run): void => {
      if (kind === "state-generation-skipped") {
        notifyStateGenerationSkipped(ctx, run, finding);
      } else {
        notifyStateGenerationRefused(ctx, run, finding);
      }
    },
    present: () => resolveRawSurface(surface),
  };
}

/** Catalog fixtures for the state-generation load warning and command refusal. */
export const STATE_GENERATION_FIXTURES: FixtureMap = {
  "state-generation-skipped": {
    earlier: generationFixture({ kind: "state-generation-skipped", scope: "user", found: "3" }),
    "newer-or-unknown": generationFixture({
      kind: "state-generation-skipped",
      scope: "user",
      found: "5",
    }),
    "both-scopes": generationFixture({
      kind: "state-generation-skipped",
      scope: "project",
      found: "3",
      bothScopes: true,
    }),
  },
  "state-generation-refused": {
    earlier: generationFixture({ kind: "state-generation-refused", scope: "user", found: "none" }),
    "newer-or-unknown": generationFixture({
      kind: "state-generation-refused",
      scope: "project",
      found: "unknown",
    }),
    "both-scopes": generationFixture({
      kind: "state-generation-refused",
      scope: "project",
      found: "3",
      bothScopes: true,
    }),
  },
};
