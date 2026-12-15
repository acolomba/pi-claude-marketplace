import type { NotificationPresentation } from "../../../extensions/pi-claude-marketplace/shared/notification-present.ts";
import type { ResolvedRawSurface } from "../../../extensions/pi-claude-marketplace/shared/notification-resolve.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { NotificationMessage } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { MockCtx, MockPi } from "./mock-pi.ts";

/** The input and expectations every catalog fixture states. */
interface FixtureBase {
  readonly pi: MockPi;
}

/** A fixture whose bytes are formatted from a structured `NotificationMessage`. */
interface CatalogFixtureBase extends FixtureBase {
  readonly message: NotificationMessage;
  readonly expectedSeverity?: "warning" | "error";
}

/**
 * A fixture whose public bytes belong to an orchestrator seam rather than the
 * notification dispatcher, such as bulk update's never-silent no-op. It must
 * state the presentation those bytes come from, so the JSON strategy converts
 * the same value the text bytes were formatted from.
 */
interface SeamFixture extends CatalogFixtureBase {
  /** Emits the state through the orchestrator seam. */
  readonly emit: (ctx: MockCtx, run: NotificationRun) => void;
  /** Presents the same message through the presenter and row policies `emit` uses. */
  readonly present: (run: NotificationRun) => NotificationPresentation;
}

/** A fixture the dispatcher presents and formats from `message` alone. */
interface DispatchFixture extends CatalogFixtureBase {
  readonly emit?: never;
  readonly present?: never;
}

/**
 * A raw surface that is not a `NotificationMessage`. It always passes its
 * severity (D-15, PMOD-01), so the fixture states it.
 */
interface RawSurfaceFixture extends FixtureBase {
  readonly message?: never;
  readonly expectedSeverity: "info" | "warning" | "error";
  /** Emits the surface through its public dispatch helper. */
  readonly emit: (ctx: MockCtx, run: NotificationRun) => void;
  /** Resolves the same surface, so the JSON strategy converts the value the text came from. */
  readonly present: (run: NotificationRun) => ResolvedRawSurface;
}

/**
 * One programmatic input paired with an independent catalog output block. An
 * `emit` closure without its `present` hook does not type-check. A raw-surface
 * fixture carries no `NotificationMessage`: it covers a raw surface that the
 * catalog shows, such as the state-generation warning and refusal (GEN-02,
 * GEN-03) and the usage errors and help of `search`.
 */
export type CatalogFixture = SeamFixture | DispatchFixture | RawSurfaceFixture;

/** Catalog fixtures indexed by exact section and state names. */
export type FixtureMap = Readonly<Record<string, Readonly<Record<string, CatalogFixture>>>>;
