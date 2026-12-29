// orchestrators/plugin/engine-release-search.ts
//
// D-CPL5-06: the search for an earlier release of a plugin whose newest one
// needs another Claude Code release.

import { lt, prerelease } from "semver";

import { belowRelease } from "../../domain/dependency-range.ts";
import { parsePluginSource } from "../../domain/source.ts";
import { isPluginDirectoryMarketplace } from "../../domain/version.ts";
import { EngineRangeError, PluginShapeError } from "../../shared/errors.ts";

import type { PassedOverRelease } from "../../domain/engine-range.ts";
import type { ParsedSource } from "../../domain/source.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";

/**
 * Whether the operation of `run` may look for an earlier release. The
 * background update may not: it passes over a release that does not fit.
 */
export function searchesReleases(run: Pick<NotificationRun, "origin">): boolean {
  return run.origin.kind !== "load" || run.origin.background !== true;
}

/** The releases one search looks at, as Claude Code does. */
export const MAX_RELEASE_TRIES = 5;

/** A release a tag names: its commit, and the version of the tag. */
export interface ReleasePin {
  readonly oid: string;
  readonly version: string;
}

/** An earlier release that fits, and the newer one it stands in for. */
export interface EarlierRelease<T> {
  readonly pin: ReleasePin;
  readonly value: T;
  readonly passedOver: PassedOverRelease;
}

/**
 * Whether the releases of a plugin may be searched: those of a git source that
 * names no ref and no commit, or of a relative path in a git marketplace that
 * was added without a ref. Claude Code's plugin directory picks no release tag.
 */
export function offersEarlierReleases(
  marketplace: string,
  offered: { readonly source: ParsedSource; readonly marketplaceSource?: unknown },
): boolean {
  const repository =
    offered.source.kind === "path" ? parsePluginSource(offered.marketplaceSource) : offered.source;
  return (
    !isPluginDirectoryMarketplace(marketplace) &&
    (repository.kind === "github" ||
      repository.kind === "url" ||
      repository.kind === "git-subdir") &&
    repository.ref === undefined &&
    repository.sha === undefined
  );
}

/**
 * The highest release below the one that does not fit that `take` accepts, and
 * the tries that are left. `pick` answers the highest release tag below a
 * bound, and `take` answers `undefined`, or throws a misfit or a shape error,
 * for a release that cannot be used. Only stable releases count as tries. Any other error of
 * `take`, such as a git failure, ends the search without a release, so a host
 * that is down is asked once.
 */
export async function findEarlierRelease<T>(search: {
  readonly newest: EngineRangeError;
  readonly tries: number;
  readonly pick: (below: string | undefined) => Promise<ReleasePin | undefined>;
  readonly take: (pin: ReleasePin) => Promise<T | undefined>;
}): Promise<{ readonly found?: EarlierRelease<T>; readonly triesLeft: number }> {
  const { version, misfit } = search.newest;
  let below = version === undefined ? undefined : belowRelease(version);
  let triesLeft = search.tries;
  while (triesLeft > 0) {
    // eslint-disable-next-line no-await-in-loop -- each release is tried only after the one above it
    const pin = await search.pick(below).catch(() => undefined);
    if (pin === undefined) {
      break;
    }

    const next = belowRelease(pin.version);
    if (next === undefined || (below !== undefined && !lt(next.slice(1), below.slice(1)))) {
      break;
    }

    below = next;
    if (prerelease(pin.version) !== null) {
      continue;
    }

    triesLeft -= 1;
    // eslint-disable-next-line no-await-in-loop -- each release is tried only after the one above it
    const tried = await tryRelease(pin, search.take);
    if (tried.kind === "ended") {
      break;
    }

    if (tried.value !== undefined) {
      return { found: { pin, value: tried.value, passedOver: { version, misfit } }, triesLeft };
    }
  }

  return { triesLeft };
}

async function tryRelease<T>(
  pin: ReleasePin,
  take: (pin: ReleasePin) => Promise<T | undefined>,
): Promise<{ readonly kind: "tried"; readonly value: T | undefined } | { readonly kind: "ended" }> {
  try {
    return { kind: "tried", value: await take(pin) };
  } catch (err) {
    return err instanceof EngineRangeError || err instanceof PluginShapeError
      ? { kind: "tried", value: undefined }
      : { kind: "ended" };
  }
}
