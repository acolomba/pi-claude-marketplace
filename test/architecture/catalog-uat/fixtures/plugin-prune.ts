import { optionDeleteLines } from "../../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.messaging.ts";
import { piWithBothLoaded } from "../mock-pi.ts";

import type { FixtureMap } from "../fixture-types.ts";

/** Independent structured inputs for the standalone prune catalog bytes. */
export const PLUGIN_PRUNE_FIXTURES: FixtureMap = {
  "/claude:plugin prune": {
    "actual-one-orphan": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "uninstalled",
                name: "shared-lib",
                version: "2.0.0",
                reasons: ["dependency pruned"],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
        cardinality: "single",
      },
    },
    // D-PO4-06: the options of a pruned dependency go too.
    "actual-options-deleted": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "project",
            plugins: [
              {
                status: "uninstalled",
                name: "shared-lib",
                version: "2.0.0",
                reasons: ["dependency pruned"],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
        cardinality: "single",
        advisories: optionDeleteLines({ scope: "project", deleted: ["shared-lib@official"] }),
      },
    },
    "committed-warning": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        kind: "prune-committed-warning",
        scope: "user",
        cause: new Error("lock release failed after save"),
      },
    },
    "second-member-cleanup-warning": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "uninstalled",
                name: "a",
                version: "1.0.0",
                reasons: ["dependency pruned"],
                severity: "info",
                needsReload: true,
              },
            ],
          },
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "uninstalled",
                name: "b",
                version: "1.0.0",
                reasons: ["dependency pruned"],
                cause: new Error("second cleanup failed"),
                severity: "warning",
                needsReload: true,
              },
            ],
          },
        ],
        cardinality: "single",
      },
    },
    "actual-interleaved-chain": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "uninstalled",
                name: "helper",
                version: "1.0.0",
                reasons: ["dependency pruned"],
                severity: "info",
                needsReload: true,
              },
            ],
          },
          {
            name: "community",
            scope: "user",
            plugins: [
              {
                status: "uninstalled",
                name: "tooling",
                version: "3.0.0",
                reasons: ["dependency pruned"],
                severity: "info",
                needsReload: true,
              },
            ],
          },
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "uninstalled",
                name: "shared-lib",
                version: "2.0.0",
                reasons: ["dependency pruned"],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
        cardinality: "single",
      },
    },
    "pending-one-orphan": {
      pi: piWithBothLoaded(),
      message: {
        kind: "cascade",
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "will uninstall",
                name: "shared-lib",
                version: "2.0.0",
                reasons: ["dependency pruned"],
                severity: "info",
                needsReload: false,
              },
            ],
          },
        ],
        cardinality: "single",
      },
    },
    "pending-interleaved-chain": {
      pi: piWithBothLoaded(),
      message: {
        kind: "cascade",
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "will uninstall",
                name: "helper",
                version: "1.0.0",
                reasons: ["dependency pruned"],
                severity: "info",
                needsReload: false,
              },
            ],
          },
          {
            name: "community",
            scope: "user",
            plugins: [
              {
                status: "will uninstall",
                name: "tooling",
                version: "3.0.0",
                reasons: ["dependency pruned"],
                severity: "info",
                needsReload: false,
              },
            ],
          },
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "will uninstall",
                name: "shared-lib",
                version: "2.0.0",
                reasons: ["dependency pruned"],
                severity: "info",
                needsReload: false,
              },
            ],
          },
        ],
        cardinality: "single",
      },
    },
    "empty-user-scope": {
      pi: piWithBothLoaded(),
      message: { kind: "prune-empty", scope: "user" },
    },
    "member-failure-independent-success": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "helper",
                version: "1.0.0",
                reasons: ["source mismatch"],
                cause: new Error("Agents unstage refused: foreign content"),
                severity: "warning",
                needsReload: false,
              },
            ],
          },
          {
            name: "community",
            scope: "user",
            plugins: [
              {
                status: "uninstalled",
                name: "tooling",
                version: "3.0.0",
                reasons: ["dependency pruned"],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
        cardinality: "single",
      },
    },
    "unreadable-declarer": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "other",
                reasons: ["unreadable"],
                cause: new Error(
                  "cannot read the dependencies of other@official: not declared by its marketplace, and its installed copy cannot be read",
                ),
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
        cardinality: "single",
      },
    },
    "malformed-state": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "(prune)",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "(prune)",
                reasons: ["unreadable"],
                cause: new Error(
                  "state.json at state.json is not valid JSON: Expected property name or '}' in JSON at position 1 (line 1 column 2)",
                  {
                    cause: new SyntaxError(
                      "Expected property name or '}' in JSON at position 1 (line 1 column 2)",
                    ),
                  },
                ),
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
        cardinality: "single",
      },
    },
    "lock-held": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "(prune)",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "(prune)",
                reasons: ["lock held"],
                cause: new Error(
                  "Another pi-claude-marketplace operation is in progress for user scope (~/.pi/agent/pi-claude-marketplace/.state-lock). Retry after it completes.",
                  { cause: new Error("Lock file is already being held") },
                ),
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
        cardinality: "single",
      },
    },
    "rollback-partial": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "(prune)",
            scope: "project",
            plugins: [
              {
                status: "failed",
                name: "(prune)",
                reasons: ["rollback partial"],
                cause: new Error(
                  "Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying.",
                  {
                    cause: new Error("state save failed"),
                  },
                ),
                rollbackPartial: [
                  {
                    phase: "skills",
                    cause: new Error(
                      "Prune rollback found an occupied artifact at mp-orphan-skill.",
                    ),
                  },
                ],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
        cardinality: "single",
      },
    },
    "rollback-mcp-changed": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "(prune)",
            scope: "project",
            plugins: [
              {
                status: "failed",
                name: "(prune)",
                reasons: ["rollback partial"],
                cause: new Error(
                  "Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying.",
                  { cause: new Error("state save failed") },
                ),
                rollbackPartial: [
                  {
                    phase: "mcp adapter",
                    cause: new Error(
                      "Prune rollback found an occupied metadata path at mcp-adapter.json.",
                    ),
                  },
                ],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
        cardinality: "single",
      },
    },
    "rollback-partial-release-failed": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "(prune)",
            scope: "project",
            plugins: [
              {
                status: "failed",
                name: "(prune)",
                reasons: ["rollback partial"],
                cause: new Error(
                  "Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying. (lock release also failed: lock release failed)",
                  {
                    cause: new Error(
                      "Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying.",
                      { cause: new Error("state save failed") },
                    ),
                  },
                ),
                rollbackPartial: [
                  {
                    phase: "mcp adapter",
                    cause: new Error(
                      "Prune rollback found an occupied metadata path at mcp-adapter.json.",
                    ),
                  },
                ],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
        cardinality: "single",
      },
    },
  },
};
