// orchestrators/marketplace/clone-shape.ts
//
// D-SG-40: the one clone shape of a marketplace attempt. A marketplace whose
// `ref` is a full lower-case commit id is cloned as Claude Code clones it
// (upstream `bqo`): the whole history with no work tree, then every branch
// and tag fetched, a check that one of them holds the commit, HEAD detached
// at it, and its tree written (upstream `Bxn`). Any other marketplace takes
// the depth-1 clone of its ref, or of the default branch.
//
// D-SG-39: after either shape, the submodule step fetches the submodules that
// hold the marketplace's plugin files and checks their commits
// (`runMarketplaceSubmoduleStep`, upstream `H1o`), with the attempt's auth
// bundle, as upstream's `bqo` runs it after the commit-pinned steps.
//
// The shape runs inside one transport attempt, so a GitHub clone that the
// transport loop retries runs the commit-pinned steps and the submodule step
// again over the other transport, as upstream's loop repeats `bqo`. Every
// add, update, autoupdate pass, PUP-2 sync, and apply or import add reaches
// this shape, so the selection runs again on every re-clone.
//
// A refusal becomes a `MarketplaceCommitRefusedError`. This module builds no
// message of its own and writes no debug line, so nothing here can show a
// credential.
//
// Gate placement. This module is listed in `eslint.config.js`'s
// `NETWORK_SEAMS`: it calls the injected `gitOps` clone and checkout itself.

import path from "node:path";

import { acceptsBlobFilter, isCommitIdRef } from "../../domain/commit-pin.ts";
import { MarketplaceCommitRefusedError } from "../../shared/errors.ts";
import { assertPathInside } from "../../shared/path-safety.ts";

import {
  runMarketplaceSubmoduleStep,
  type MarketplaceSubmoduleStepInput,
} from "./submodule-step.ts";

import type { GitOps } from "./shared.ts";

/** The inputs of one marketplace clone attempt. */
export interface MarketplaceCheckoutInput extends MarketplaceSubmoduleStepInput {
  readonly gitOps: GitOps;
  /** The URL this attempt clones from. */
  readonly url: string;
  /** The marketplace source's ref, or undefined for its default branch. */
  readonly ref?: string;
}

/**
 * D-SG-40: clone a marketplace into `dir` in the shape its `ref` asks for. A
 * commit-id ref clones with the commit-pin option, with `--filter=blob:none`
 * when the attempt URL's transport takes it, and checks the commit out. A
 * commit that no branch or tag holds is refused as `not-contained`, and an id
 * git would not point HEAD at as `not-a-commit`, with git's error as the
 * cause when there is one. Any other ref, or none, makes the depth-1 clone.
 *
 * D-SG-39: either shape is followed by the submodule step, with the attempt's
 * auth bundle, so a failed submodule fill or commit check fails the attempt.
 */
export async function cloneMarketplaceCheckout(input: MarketplaceCheckoutInput): Promise<void> {
  const { gitOps, dir, ref } = input;
  await (ref === undefined || !isCommitIdRef(ref) ? clonePlain(input) : clonePinned(input, ref));
  if (input.source?.path !== undefined) {
    await assertPathInside(dir, path.join(dir, input.source.path), "marketplace catalog");
  }

  await runMarketplaceSubmoduleStep(gitOps, input);
}

/** The depth-1 clone of the source's ref, or of the default branch. */
async function clonePlain(input: MarketplaceCheckoutInput): Promise<void> {
  const { gitOps, dir, url, ref, auth } = input;
  await gitOps.clone({
    dir,
    url,
    ...(ref !== undefined && { ref, singleBranch: true }),
    ...(input.source?.sparsePaths !== undefined && { sparsePaths: input.source.sparsePaths }),
    ...(auth !== undefined && { auth }),
  });
}

/** D-SG-40: the commit-pinned clone of the commit id `sha`, refused as upstream refuses it. */
async function clonePinned(input: MarketplaceCheckoutInput, sha: string): Promise<void> {
  const { gitOps, dir, url, auth } = input;
  await gitOps.clone({
    dir,
    url,
    commitPin: { blobFilter: acceptsBlobFilter(url) },
    ...(input.source?.sparsePaths !== undefined && { sparsePaths: input.source.sparsePaths }),
    ...(auth !== undefined && { auth }),
  });
  const checkout = await gitOps.checkoutPinnedCommit({
    dir,
    sha,
    ...(auth !== undefined && { auth }),
  });
  switch (checkout.kind) {
    case "checked-out":
      return;
    case "not-contained":
      throw new MarketplaceCommitRefusedError("not-contained", sha);
    case "head-refused":
      throw new MarketplaceCommitRefusedError(
        "not-a-commit",
        sha,
        checkout.cause === undefined ? undefined : { cause: checkout.cause },
      );
  }
}
