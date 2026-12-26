import { typedOptionValue } from "../../../../extensions/pi-claude-marketplace/domain/option-values.ts";
import {
  CONFIGURE_CONTEXT,
  configuredRow,
  configureFailedRow,
  undeclaredKeysSentence,
  unsyncedRow,
  type ConfigureMsg,
} from "../../../../extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts";
import {
  CauseListError,
  StateLockHeldError,
} from "../../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { notifyUsageError } from "../../../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { resolveRawSurface } from "../../../../extensions/pi-claude-marketplace/shared/notification-resolve.ts";
import { redactAbsolutePaths } from "../../../../extensions/pi-claude-marketplace/shared/redact-absolute-paths.ts";
import { piWithBothLoaded } from "../mock-pi.ts";

import type { OptionRule } from "../../../../extensions/pi-claude-marketplace/domain/option-values.ts";
import type { Scope } from "../../../../extensions/pi-claude-marketplace/shared/types.ts";
import type { CatalogFixture, FixtureMap } from "../fixture-types.ts";

const COUNT_RULE: OptionRule = { type: "number", min: 1, max: 5 };
const LOUD_RULE: OptionRule = { type: "boolean" };

const MISSING_PAIR = {
  message: "At least one KEY=VALUE pair is required.",
  usage: "Usage: /claude:plugin configure <plugin>@<marketplace> KEY=VALUE [KEY=VALUE ...]",
};

/** The sentence of a typed text that does not fit its option. */
function refusal(key: string, option: OptionRule, text: string): string {
  const typed = typedOptionValue(key, option, text);
  if (typed.ok) {
    throw new Error(`the option ${key} takes the text of the fixture`);
  }

  return typed.reason;
}

function block(scope: Scope, row: ConfigureMsg) {
  return { name: "tools", scope, plugins: [row] };
}

function rowFixture(
  blocks: readonly ReturnType<typeof block>[],
  expectedSeverity?: "error" | "warning",
): CatalogFixture {
  return {
    pi: piWithBothLoaded(),
    ...(expectedSeverity !== undefined && { expectedSeverity }),
    message: {
      label: CONFIGURE_CONTEXT.Messaging.label,
      cardinality: "single",
      marketplaces: blocks,
    },
  };
}

/** Catalog fixtures for plugin configure (D-PO1-07). */
export const PLUGIN_CONFIGURE_FIXTURES: FixtureMap = {
  "/claude:plugin configure <plugin>@<marketplace> KEY=VALUE [KEY=VALUE ...]": {
    "configure-saved": rowFixture([block("user", configuredRow("demo", "user", "1.0.0"))]),
    "configure-saved-both-scopes": rowFixture([
      block("project", configuredRow("demo", "project", "1.0.0")),
      block("user", configuredRow("demo", "user", "1.1.0")),
    ]),
    // D-PO1-08: a disabled plugin loads nothing, so its row asks for no reload.
    "configure-saved-disabled": rowFixture([
      block("user", { ...configuredRow("demo", "user", "1.0.0"), needsReload: false }),
    ]),
    // D-PO1-07: the values stand, so only the scope whose file failed gets a warning.
    "configure-saved-unsynced": rowFixture(
      [
        block(
          "project",
          unsyncedRow(
            configuredRow("demo", "project", "1.0.0"),
            "project",
            "permission denied",
            new Error(
              redactAbsolutePaths(
                "EACCES: permission denied, open '/work/.pi/mcp-adapter.json.1234567890'",
              ),
            ),
          ),
        ),
        block("user", configuredRow("demo", "user", "1.1.0")),
      ],
      "warning",
    ),
    "configure-refused-value": rowFixture(
      [
        block(
          "user",
          configureFailedRow(
            "demo",
            "user",
            "invalid options",
            new CauseListError([refusal("count", COUNT_RULE, "9")]),
          ),
        ),
      ],
      "error",
    ),
    "configure-refused-list": rowFixture(
      [
        block(
          "user",
          configureFailedRow(
            "demo",
            "user",
            "invalid options",
            new CauseListError([
              undeclaredKeysSentence(["nokey", "other"], ["mode", "count", "loud"]),
              refusal("count", COUNT_RULE, "9"),
              refusal("loud", LOUD_RULE, "maybe"),
            ]),
          ),
        ),
      ],
      "error",
    ),
    "configure-not-installed": rowFixture(
      [block("user", configureFailedRow("demo", "user", "not installed"))],
      "error",
    ),
    "configure-store-unreadable": rowFixture(
      [
        block(
          "user",
          configureFailedRow(
            "demo",
            "user",
            "unreadable",
            new Error('"pluginConfigs" in claude-plugins.json is not an object'),
          ),
        ),
      ],
      "error",
    ),
    "configure-lock-held": rowFixture(
      [
        block(
          "user",
          configureFailedRow(
            "demo",
            "user",
            "lock held",
            new Error(
              redactAbsolutePaths(
                new StateLockHeldError("user", "/agent/pi-claude-marketplace/.state-lock").message,
              ),
            ),
          ),
        ),
      ],
      "error",
    ),
    "configure-missing-pair": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      emit: (ctx, run): void => {
        notifyUsageError(ctx, run, MISSING_PAIR);
      },
      present: () => resolveRawSurface({ kind: "usage-error", ...MISSING_PAIR }),
    },
  },
};
