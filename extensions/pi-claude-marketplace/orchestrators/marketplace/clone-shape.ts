// orchestrators/marketplace/clone-shape.ts
//
// D-SG-40: the one clone shape of a marketplace attempt. A marketplace whose
// `ref` is a full lower-case commit id is cloned as Claude Code clones it
// (upstream `bqo`): the whole history with no work tree, then every branch
// and tag fetched, a check that one of them holds the commit, HEAD detached
// at it, and its tree written (upstream `Bxn`). Any other marketplace takes
// the depth-1 clone of its ref, or of the default branch.
//
// The shape runs inside one transport attempt, so a GitHub clone that the
// transport loop retries runs the commit-pinned steps again over the other
// transport, as upstream's loop repeats `bqo`.
//
// A refusal becomes a `MarketplaceCommitRefusedError`. This module builds no
// message of its own and writes no debug line, so nothing here can show a
// credential.
//
// Gate placement. This module is listed in `eslint.config.js`'s
// `NETWORK_SEAMS`: it calls the injected `gitOps` clone and checkout itself.

import { acceptsBlobFilter, isCommitIdRef } from "../../domain/commit-pin.ts";
import { MarketplaceCommitRefusedError } from "../../shared/errors.ts";

import type { GitAuthBundle, GitOps } from "./shared.ts";

/** The inputs of one marketplace clone attempt. */
export interface MarketplaceCheckoutInput {
  readonly gitOps: GitOps;
  /** The staging directory the clone fills. */
  readonly dir: string;
  /** The URL this attempt clones from. */
  readonly url: string;
  /** The marketplace source's ref, or undefined for its default branch. */
  readonly ref?: string;
  /** The auth bundle of an HTTPS attempt. */
  readonly auth?: GitAuthBundle;
}

/**
 * D-SG-40: clone a marketplace into `dir` in the shape its `ref` asks for. A
 * commit-id ref clones with the commit-pin option, with `--filter=blob:none`
 * when the attempt URL's transport takes it, and checks the commit out. A
 * commit that no branch or tag holds is refused as `not-contained`, and an id
 * git would not point HEAD at as `not-a-commit`, with git's error as the
 * cause when there is one. Any other ref, or none, makes the depth-1 clone.
 */
export async function cloneMarketplaceCheckout(input: MarketplaceCheckoutInput): Promise<void> {
  const { gitOps, dir, url, ref, auth } = input;
  if (ref === undefined || !isCommitIdRef(ref)) {
    await gitOps.clone({
      dir,
      url,
      ...(ref !== undefined && { ref, singleBranch: true }),
      ...(auth !== undefined && { auth }),
    });
    return;
  }

  await gitOps.clone({
    dir,
    url,
    commitPin: { blobFilter: acceptsBlobFilter(url) },
    ...(auth !== undefined && { auth }),
  });
  const checkout = await gitOps.checkoutPinnedCommit({
    dir,
    sha: ref,
    ...(auth !== undefined && { auth }),
  });
  switch (checkout.kind) {
    case "checked-out":
      return;
    case "not-contained":
      throw new MarketplaceCommitRefusedError("not-contained", ref);
    case "head-refused":
      throw new MarketplaceCommitRefusedError(
        "not-a-commit",
        ref,
        checkout.cause === undefined ? undefined : { cause: checkout.cause },
      );
  }
}
