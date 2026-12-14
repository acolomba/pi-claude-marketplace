/**
 * @fileoverview Classifies a marketplace canary run against upstream `main`:
 * a pass, an upstream change that the snapshot diff shows, or a regression.
 */

export type CanaryClassification = "pass" | "upstream-change" | "regression";

export function classifyCanaryFailure(args: {
  readonly failed: boolean;
  readonly snapshotDiff: string;
}): CanaryClassification {
  if (!args.failed) {
    return "pass";
  }

  return args.snapshotDiff.trim().length > 0 ? "upstream-change" : "regression";
}
