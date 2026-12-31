import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { mock, when } from "strong-mock";

import {
  addEnd,
  bootstrapEnd,
  flipEnd,
  removeEnd,
  updateEnd,
} from "../../../extensions/pi-claude-marketplace/edge/browser/market-outcome.ts";
import { notifyAddFailure } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { HostedManifestHttpError } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import {
  captureTuiPresentations,
  notify,
  notifyDiagnostic,
  notifyMcpConfigNotices,
  notifyScopeRootsRefused,
  notifyStateGenerationRefused,
  notifyUsageError,
} from "../../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

import type { NotificationContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type {
  ContentReason,
  MarketplaceNotificationMessage,
} from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

const official = {
  name: "claude-plugins-official",
  scope: "user",
  severity: "info",
  plugins: [],
} as const;
const added: MarketplaceNotificationMessage = { ...official, status: "added" };
const skipped: MarketplaceNotificationMessage = {
  ...official,
  status: "skipped",
  reasons: ["already added"],
};
const failed: MarketplaceNotificationMessage = {
  ...official,
  status: "failed",
  severity: "error",
};
/** The shape of a failed add whose cause the user has to read. */
function failedWith(
  reasons: readonly ContentReason[],
  cause: Error,
): MarketplaceNotificationMessage {
  return {
    ...failed,
    plugins: [
      {
        status: "failed",
        name: "anthropics/claude-plugins-official",
        reasons,
        cause,
        marketplaceSubject: true,
        severity: "error",
        needsReload: false,
      },
    ],
  };
}

/** What the browser gets from a handler that says these rows and can then throw. */
function saying(rows: readonly MarketplaceNotificationMessage[], error?: Error) {
  return captured((ctx, run) => {
    if (rows.length) {
      notify(ctx, run, { marketplaces: rows });
    }

    if (error) {
      throw error;
    }
  });
}

function captured(say: (ctx: NotificationContext, run: NotificationRun) => void) {
  const ctx = mock<NotificationContext>({ exactParams: true, name: "notification context" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .anyTimes();
  return captureTuiPresentations(ctx, runWithNothingLoaded(), async (run) => {
    await Promise.resolve();
    say(ctx, run);
  });
}

for (const status of ["added", "updated", "removed"] as const) {
  test("keeps staging and MCP notices in order after a marketplace was " + status, async () => {
    // arrange
    const source = "https://example.test/catalog.json?token=secret";
    const items = await captured((ctx, run) => {
      notify(ctx, run, { marketplaces: [{ ...official, status }] });
      notifyDiagnostic(ctx, run, "Staging warning.", ["From " + source]);
      notifyMcpConfigNotices(ctx, run, [
        { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
      ]);
    });
    const records = [{ ...official, sourceKey: "catalog" }];
    const target = { scope: official.scope, marketplace: official.name };

    // act
    let result;
    if (status === "added") {
      result = addEnd(items, { ...target, source, local: false }, []);
    } else if (status === "updated") {
      result = updateEnd(items, { action: "marketplace update", ...target }, records, records);
    } else {
      result = removeEnd(
        items,
        { action: "marketplace remove", ...target, local: false },
        records,
        {
          layerOnly: false,
          removed: [],
          kept: [],
        },
      );
    }

    // assert
    assert.equal(result.isError, false);
    assert.equal(result.mayRetry, false);
    assert.deepStrictEqual(result.causes, [
      "Staging warning.",
      "From https://example.test/catalog.json?token=***",
      "MCP config comments removed.",
      "The project-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
    ]);
  });
}

describe("PBM-03: the end of a Bootstrap", () => {
  const addedText = "Added marketplace claude-plugins-official.";
  const unexpected = "Command failed unexpectedly.";
  for (const { title, items, expected } of [
    {
      title: "that added the marketplace",
      items: () => saying([added]),
      expected: {
        text: addedText,
        causes: [],
        isError: false,
        mayRetry: false,
        added: official.name,
      },
    },
    {
      title: "that found the marketplace says that it was there before",
      items: () => saying([skipped]),
      expected: {
        text: "Marketplace claude-plugins-official is already added.",
        skippedBootstrap: true,
        causes: [],
        isError: false,
        mayRetry: false,
        added: official.name,
      },
    },
    {
      title: "that failed for a reason of its own row",
      items: () => saying([{ ...failed, reasons: ["source missing"] as const }]),
      expected: {
        text: "Bootstrap failed: source missing.",
        causes: [],
        isError: true,
        mayRetry: true,
      },
    },
    {
      title: "that failed for the reasons of the row below",
      items: () =>
        saying([
          failedWith(
            ["lock held", "unreadable"],
            new Error("Retry after it completes", { cause: new Error("Lock held") }),
          ),
        ]),
      expected: {
        text: "Bootstrap failed: lock held, unreadable.",
        causes: ["Retry after it completes", "Lock held"],
        isError: true,
        mayRetry: true,
      },
    },
    {
      title: "that failed without a reason",
      items: () => saying([failed]),
      expected: { text: "Bootstrap failed.", causes: [], isError: true, mayRetry: true },
    },
    {
      title: "whose handler threw",
      items: () => saying([], new Error("broken", { cause: new Error("disk full") })),
      expected: {
        text: unexpected,
        causes: ["broken", "disk full"],
        isError: true,
        mayRetry: true,
      },
    },
    {
      title: "whose handler threw after it had added the marketplace",
      items: () => saying([added], new Error("broken")),
      expected: {
        text: addedText + " " + unexpected,
        causes: ["broken"],
        isError: true,
        mayRetry: false,
        added: official.name,
      },
    },
    {
      title: "that has no row says the first line and keeps the rest",
      items: () =>
        captured((ctx, run) => {
          notifyUsageError(ctx, run, {
            message: "Refused.",
            usage: "Usage: /claude:plugin bootstrap",
          });
        }),
      expected: {
        text: "Refused.",
        causes: ["Usage: /claude:plugin bootstrap"],
        isError: true,
        mayRetry: true,
      },
    },
    {
      title: "that said nothing",
      items: () => Promise.resolve([]),
      expected: {
        text: "The command reported no outcome.",
        causes: [],
        isError: true,
        mayRetry: true,
      },
    },
    {
      title: "that only had something without a text",
      items: () => Promise.resolve(captured(() => undefined)),
      expected: {
        text: "The command reported no outcome.",
        causes: [],
        isError: true,
        mayRetry: true,
      },
    },
  ]) {
    test(title, async () => {
      // arrange
      const given = await items();

      // act
      const result = bootstrapEnd(given);

      // assert
      assert.deepStrictEqual(result, expected);
    });
  }

  test("marks a Bootstrap that found an existing record under the lock", async () => {
    // arrange
    const items = await saying([skipped]);

    // act
    const end = bootstrapEnd(items, { name: official.name, kind: "unchanged" });

    // assert
    assert.deepStrictEqual(end, {
      text: "Marketplace claude-plugins-official is already added.",
      skippedBootstrap: true,
      causes: [],
      isError: false,
      mayRetry: false,
      added: official.name,
    });
  });

  test("shows no credential, no path and no control character of a cause", async () => {
    // arrange
    const cause = new Error(
      "git printed: https://alice:hunter2@github.com/x \u001b[31mdenied\u202e in /home/alice/secret",
    );
    const items = await saying([failedWith(["network unreachable"], cause)]);

    // act
    const result = bootstrapEnd(items);

    // assert
    assert.equal(result.text, "Bootstrap failed: network unreachable.");
    assert.equal(result.causes.length, 1);
    assert.match(result.causes[0] ?? "", /^git printed: https:\/\/.*github\.com\/x .*denied/u);
    assert.doesNotMatch(result.causes.join(" "), /alice|hunter2|\/home|[\p{Cc}\p{Bidi_Control}]/u);
  });
});

describe("PBM-01: the end of an Add", () => {
  const command = { local: false, source: "../m/tools", scope: "user" } as const;
  const tools = { ...official, name: "tools" } as const;
  const elsewhere = { source: "../other/tools", name: "tools", scope: "project" } as const;

  for (const { title, markets, block, text } of [
    {
      title: "that added the marketplace",
      markets: [{ ...elsewhere, name: "beta" }],
      block: { ...tools, status: "added" },
      text: "Added marketplace tools.",
    },
    {
      title: "that added a marketplace which the other scope has too",
      markets: [elsewhere],
      block: { ...tools, status: "added" },
      text: "Added marketplace tools in User scope.",
    },
    {
      title: "that found the marketplace in its scope",
      markets: [{ ...elsewhere, scope: "user" }],
      block: { ...tools, status: "skipped", reasons: ["already added"] },
      text: "Marketplace tools is already added in User scope.",
    },
  ] as const) {
    test(title, async () => {
      // arrange
      const items = await saying([block]);

      // act
      const result = addEnd(items, command, markets);

      // assert
      assert.deepStrictEqual(result, {
        text,
        causes: [],
        isError: false,
        mayRetry: false,
        added: "tools",
      });
    });
  }

  test("reports a declaration even though the command prints added", async () => {
    // arrange
    const items = await saying([{ ...tools, status: "added" }]);

    // act
    const result = addEnd(items, { ...command, local: true }, [], {
      kind: "declared",
      name: "tools",
    });

    // assert
    assert.deepStrictEqual(result, {
      text: "Declared marketplace tools in Local.",
      causes: [],
      isError: false,
      mayRetry: false,
      added: "tools",
    });
  });
  for (const { markets, text } of [
    { markets: [elsewhere], text: "Another marketplace named tools is declared in User scope." },
    {
      markets: [{ ...elsewhere, scope: "user", source: "https://a:secret@example.test/tools" }],
      text: "Another marketplace named tools is added in User scope, from https://***@example.test/tools.",
    },
  ] as const) {
    test("names only the recorded source when " + text, async () => {
      // arrange
      const items = await saying([
        { ...failed, name: "tools", reasons: ["duplicate name"] as const },
      ]);

      // act
      const result = addEnd(items, command, markets);

      // assert
      assert.deepStrictEqual(result, { text, causes: [], isError: true, mayRetry: false });
    });
  }

  for (const { kind, text } of [
    { kind: "declared", text: "Declared marketplace tools in Base of User scope." },
    { kind: "repaired", text: "Marketplace tools was already added. Downloaded it again." },
  ] as const) {
    test("distinguishes " + kind + " from a new marketplace", async () => {
      // arrange
      const items = await saying([{ ...tools, status: "added" }]);

      // act
      const result = addEnd(items, command, [elsewhere], { kind, name: "tools" });

      // assert
      assert.deepStrictEqual(result, {
        text,
        causes: [],
        isError: false,
        mayRetry: false,
        added: "tools",
      });
    });
  }

  for (const { reason, mayRetry } of [
    { reason: "duplicate name", mayRetry: false },
    { reason: "unsupported source", mayRetry: false },
    { reason: "source missing", mayRetry: true },
    { reason: "lock held", mayRetry: true },
  ] as const) {
    test("that failed because of " + reason + " leaves the marketplace out", async () => {
      // arrange
      const items = await saying([failedWith([reason], new Error("Because."))]);

      // act
      const result = addEnd(items, command, []);

      // assert
      assert.deepStrictEqual(result, {
        text: "Add marketplace failed: " + reason + ".",
        causes: ["Because."],
        isError: true,
        mayRetry,
      });
    });
  }

  test("shows no control character of a name in a catalog", async () => {
    // arrange
    const items = await saying([{ ...tools, name: "to\u001b[2J\u202eols", status: "added" }]);

    // act
    const result = addEnd(items, command, []);

    // assert
    assert.equal(result.text, "Added marketplace to [2J ols.");
    assert.equal(result.added, "to\u001b[2J\u202eols");
  });

  for (const path of ["catalog.json", "path'o/catalog.json"]) {
    test("masks the complete token in both lines of a hosted HTTP failure at " + path, async () => {
      // arrange
      const url = "https://example.test/" + path + "?token=demo?private";
      const source = url + "#section";
      const items = await captured((ctx, run) => {
        notifyAddFailure(
          {
            ctx,
            run,
            rawSource: source,
            cwd: "/work",
            scope: command.scope,
            completionCache: createCompletionCache(),
          },
          new HostedManifestHttpError(url, 503),
        );
      });

      // act
      const result = addEnd(items, { ...command, source }, []);

      // assert
      assert.deepStrictEqual(result, {
        text: "Add marketplace failed: network error.",
        causes: [
          "503 on https://example.test/" + path + "?token=***",
          "HTTP 503 error while downloading marketplace from https://example.test/" +
            path +
            "?token=***" +
            (path.includes("'") ? ". " : " ") +
            "The marketplace file may not exist at this URL.",
        ],
        isError: true,
        mayRetry: true,
      });
    });
  }

  for (const source of [
    "https://alice:hunter2@example.test/m",
    "https://alice:hun@ter2@example.test/m",
    "https://alice:hunter2/x@example.test/m",
    "alice:hunter2@example.test/m",
    "https://example.test/m.json?token=hunter2",
  ]) {
    test("shows no credential of " + source, async () => {
      // arrange
      const cause = new Error('Cannot add marketplace from "' + source + '": it is gone');
      const failing = await saying([failedWith(["source missing"], cause)]);
      const throwing = await saying([], cause);
      const duplicate = await saying([
        { ...failed, name: "tools", reasons: ["duplicate name"] as const },
      ]);

      // act
      const results = [failing, throwing].map((items) => addEnd(items, { ...command, source }, []));

      // assert
      assert.match(results[0]?.causes.join("\n") ?? "", /^Cannot add marketplace from /u);
      assert.doesNotMatch(JSON.stringify(results), /alice|hunter2|hun@ter2/u);
      assert.doesNotMatch(
        addEnd(duplicate, command, [{ name: "tools", scope: "user", source }]).text,
        /alice|hunter2|hun@ter2/u,
      );
    });
  }
});

describe("dependencies of an added marketplace", () => {
  const lib = {
    status: "installed",
    name: "lib@tools",
    dependencies: [],
    reasons: ["dependency installed"],
    severity: "info",
    needsReload: true,
    scope: "user",
    version: "1.0.0",
  } as const;

  test("names the dependency installed by the add", async () => {
    // arrange
    const items = await saying([{ ...added, name: "tools", plugins: [lib] }]);

    // act
    const done = addEnd(items, { local: false, scope: "user", source: "../tools" }, []);

    // assert
    assert.equal(done.text, "Added marketplace tools. Also installed: lib@tools.");
  });

  for (const [names, expected] of [
    [["a", "b", "c"], "a@tools, b@tools, c@tools."],
    [["a", "b", "c", "d"], "a@tools, b@tools, c@tools and 1 more."],
  ] as const) {
    test("names up to three dependencies of Bootstrap for " + names.join(", "), async () => {
      // arrange
      const plugins = names.map((name) => ({ ...lib, name: name + "@tools" }));
      const items = await saying([{ ...added, plugins }]);

      // act
      const done = bootstrapEnd(items);

      // assert
      assert.equal(
        done.text,
        "Added marketplace claude-plugins-official. Also installed: " + expected,
      );
    });
  }

  test("keeps a failed dependency and omitted parts beside the success", async () => {
    // arrange
    const items = await saying([
      {
        ...added,
        name: "tools",
        plugins: [
          {
            ...lib,
            status: "partially-installed",
            reasons: ["unsupported hooks"] as const,
          },
          {
            name: "bad@tools",
            status: "failed",
            severity: "error",
            needsReload: false,
            reasons: ["dependency failed"] as const,
            cause: new Error("Missing core@tools."),
          },
        ],
      },
    ]);

    // act
    const done = addEnd(items, { local: false, scope: "user", source: "../tools" }, []);

    // assert
    assert.deepStrictEqual(done, {
      text: "Added marketplace tools. Also installed: lib@tools. lib@tools: Omitted: unsupported hooks. Could not install: bad@tools.",
      causes: ["Missing core@tools."],
      added: "tools",
      isError: true,
      mayRetry: false,
    });
  });
});

describe("PBM-04: a named marketplace update", () => {
  const record = { name: "tools", scope: "user", sourceKey: "folder" } as const;
  const command = { action: "marketplace update", marketplace: "tools", scope: "user" } as const;
  const updated = { ...official, name: "tools", status: "updated" } as const;
  test("reports the marketplaces of both scopes", async () => {
    // arrange
    const project = { ...record, scope: "project" } as const;
    const stale = { ...record, name: "beta" };
    const records = [project, record, stale];
    const items = await saying([
      { ...updated, scope: "project" },
      updated,
      { ...skipped, name: "beta", reasons: ["up-to-date"] as const },
    ]);

    // act
    const result = updateEnd(items, { action: "marketplace update" }, records, records);

    // assert
    assert.equal(
      result.text,
      "Updated 2 marketplaces: tools [project], tools [user]. Already up to date: beta.",
    );
    assert.deepStrictEqual(result.causes, ["tools [project]: updated.", "tools [user]: updated."]);
  });

  for (const scope of ["user", "project"] as const) {
    const other = scope === "user" ? "project" : "user";
    test("names the scope when updating the twin in " + scope, async () => {
      // arrange
      const records = [
        { ...record, scope: "user" },
        { ...record, scope: "project" },
      ] as const;
      const items = await saying([{ ...updated, scope }]);

      // act
      const result = updateEnd(items, { ...command, scope }, records, records);

      // assert
      assert.equal(
        result.text,
        "Updated marketplace tools in " + (other === "project" ? "User" : "Project") + " scope.",
      );
    });
  }

  for (const {
    title,
    items,
    text,
    causes = [],
    isError = false,
    mayRetry = false,
    after = [record],
  } of [
    { title: "updated", items: () => saying([updated]), text: "Updated marketplace tools." },
    {
      title: "up-to-date",
      items: () => saying([{ ...skipped, reasons: ["up-to-date"] as const }]),
      text: "Marketplace tools is already up to date.",
    },
    {
      title: "a failed refresh",
      items: () => saying([failedWith(["lock held"], new Error("Busy."))]),
      text: "Update marketplace failed for tools: lock held.",
      causes: ["Busy."],
      isError: true,
      mayRetry: true,
    },
    {
      title: "a retained checkout",
      items: () => saying([{ ...skipped, reasons: ["network unreachable"] as const }]),
      text: "Marketplace tools was not updated: network unreachable.",
      isError: true,
      mayRetry: true,
    },
    {
      title: "a failure without detail",
      items: () => saying([failed]),
      text: "Update marketplace failed for tools.",
      isError: true,
      mayRetry: true,
    },
    {
      title: "a thrown error",
      items: () => saying([], new Error("Busy.")),
      text: "Command failed unexpectedly.",
      causes: ["Busy."],
      isError: true,
      mayRetry: true,
    },
    {
      title: "a silent command",
      items: () => saying([]),
      text: "Marketplace tools is no longer added.",
      isError: true,
    },
    {
      title: "a removal",
      items: () => saying([updated]),
      after: [],
      text: "Marketplace tools is no longer added.",
      isError: true,
    },
    {
      title: "a replacement",
      items: () => saying([updated]),
      after: [{ ...record, sourceKey: "replacement" }],
      text: "Marketplace tools is no longer added.",
      isError: true,
    },
    {
      title: "a missing marketplace",
      items: () =>
        captured((ctx, run) => {
          notify(ctx, run, { kind: "marketplace-not-added", name: "tools", scope: "user" });
        }),
      text: "Marketplace tools is no longer added.",
      isError: true,
    },
  ]) {
    test("reports " + title, async () => {
      // act
      const result = updateEnd(await items(), command, [record], after);

      // assert
      assert.deepStrictEqual(result, { text, causes, isError, mayRetry });
    });
  }

  test("names the plugins that moved with a marketplace", async () => {
    // arrange
    const plugins = [
      {
        name: "app",
        status: "updated",
        from: "1.0.0",
        to: "2.0.0",
        dependencies: [],
        severity: "info",
        needsReload: true,
      },
    ] as const;
    const items = await saying([{ ...updated, plugins }]);
    const partial = await saying([{ ...updated, plugins }], new Error("Missing dependency."));

    // act
    const result = updateEnd(items, command, [record], [record]);

    // assert
    assert.strictEqual(
      result.text,
      "Updated marketplace tools. Plugins updated: app 1.0.0 → 2.0.0.",
    );
    assert.deepStrictEqual(result.causes, ["app@tools [user]: 1.0.0 → 2.0.0."]);
    assert.deepEqual(updateEnd(partial, command, [record], [record]), {
      text: result.text + " Command failed unexpectedly.",
      causes: [...result.causes, "Missing dependency."],
      isError: true,
      mayRetry: true,
    });
  });

  test("warns before the list of automatic updates without retrying a successful plugin", async () => {
    // arrange
    const plugins = [
      {
        name: "app",
        status: "partially-installed",
        from: "1.0.0",
        version: "2.0.0",
        reasons: ["unsupported hooks", "unsupported component"],
        severity: "warning",
        needsReload: true,
      },
    ] as const;
    const items = await saying([{ ...updated, plugins }]);

    // act
    const result = updateEnd(items, command, [record], [record]);

    // assert
    assert.deepEqual(result, {
      text: "⚠ Content left out: app. Updated marketplace tools. Plugins updated: app 1.0.0 → 2.0.0.",
      causes: [
        "app@tools [user]: 1.0.0 → 2.0.0. Content left out (unsupported component, unsupported hooks).",
      ],
      isError: false,
      mayRetry: false,
    });
  });

  test("shortens a list of names but keeps a line for every plugin", async () => {
    // arrange
    const plugins = ["a", "b", "c", "d"].map(
      (name) =>
        ({
          name,
          status: "partially-installed",
          reasons: ["lsp"],
          severity: "warning",
          needsReload: true,
        }) as const,
    );
    const items = await saying([{ ...updated, plugins }]);

    // act
    const result = updateEnd(items, command, [record], [record]);

    // assert
    assert.equal(
      result.text,
      "⚠ Content left out: a, b, c and 1 more. Updated marketplace tools. Plugins updated: a, b, c and 1 more.",
    );
    assert.equal(result.causes.length, 4);
  });

  test("keeps Retry for a failure beside a partial success and a full success", async () => {
    // arrange
    const plugins = [
      {
        name: "opt",
        status: "updated",
        from: "1.0.0",
        to: "2.0.0",
        dependencies: [],
        severity: "info",
        needsReload: true,
      },
      {
        name: "lib",
        status: "partially-installed",
        reasons: ["unsupported mcp"],
        severity: "warning",
        needsReload: true,
      },
      {
        name: "broken",
        status: "failed",
        reasons: ["source missing"],
        severity: "error",
        needsReload: false,
      },
    ] as const;
    const items = await saying([{ ...updated, plugins }]);

    // act
    const result = updateEnd(items, command, [record], [record]);

    // assert
    assert.deepEqual(result, {
      text: "⚠ Content left out: lib. Updated marketplace tools. Plugins updated: opt 1.0.0 → 2.0.0, lib. Plugins failed: broken.",
      causes: [
        "opt@tools [user]: 1.0.0 → 2.0.0.",
        "lib@tools [user]: updated. Content left out (unsupported mcp).",
        "broken@tools [user]: source missing.",
      ],
      isError: true,
      mayRetry: true,
    });
  });

  test("a held plugin needs attention but cannot be retried", async () => {
    // arrange
    const plugins = [
      {
        name: "app",
        status: "skipped",
        reasons: ["dependents constrain"],
        severity: "warning",
        needsReload: false,
      },
    ] as const;
    const items = await saying([{ ...updated, plugins }]);

    // act
    const result = updateEnd(items, command, [record], [record]);

    // assert
    assert.deepStrictEqual(result, {
      text: "Updated marketplace tools. Plugins held: app.",
      causes: ["app@tools [user]: stays installed."],
      isError: true,
      mayRetry: false,
    });
  });
});

describe("PBM-04: updating a set of marketplaces", () => {
  const record = { name: "tools", scope: "user", sourceKey: "folder" } as const;
  const target = { marketplace: record.name, scope: record.scope, sourceKey: record.sourceKey };
  const action = "marketplace update";
  const changed = { ...official, name: "tools", status: "updated" } as const;
  const current = { ...skipped, name: "tools", reasons: ["up-to-date"] as const };

  for (const { title, rows, text, scope } of [
    { title: "none left", rows: [], text: "Nothing to update: no marketplaces.", scope: undefined },
    {
      title: "no record in Project",
      rows: [],
      text: "Nothing to update: no marketplaces in Project scope.",
      scope: "project",
    },
    {
      title: "all current",
      rows: [current],
      text: "The marketplaces of both scopes are already up to date.",
      scope: undefined,
    },
    {
      title: "one kept checkout",
      rows: [{ ...skipped, name: "tools", reasons: ["network unreachable"] as const }],
      text: "Nothing updated. Not updated: tools.",
      scope: "user",
    },
    {
      title: "a failed command without a reason",
      rows: [{ ...failed, name: "tools" }],
      text: "Update marketplaces failed: tools (update failed).",
      scope: "user",
    },
    {
      title: "all failed",
      rows: [{ ...failedWith(["lock held"], new Error("busy")), name: "tools" }],
      text: "Update marketplaces failed: tools (lock held).",
      scope: "user",
    },
  ] as const) {
    test("reports " + title, async () => {
      // arrange
      const records = rows.length ? [record] : [];
      const items = await saying(rows);

      // act
      const end = updateEnd(items, { action, ...(scope && { scope }) }, records, records);

      // assert
      assert.equal(end.text, text);
    });
  }

  for (const gate of ["roots", "generation"] as const) {
    test("shows the refusal and recovery when the " + gate + " gate stops dispatch", async () => {
      // arrange
      const items = await captured((ctx, run) => {
        if (gate === "roots") {
          notifyScopeRootsRefused(ctx, run, "shared");
        } else {
          notifyStateGenerationRefused(ctx, run, { scope: "user", found: "3" });
        }
      });

      // act
      const end = updateEnd(items, { action }, [record], [record]);

      // assert
      assert.equal(end.isError, true);
      assert.equal(end.text, items[0]?.text);
      assert.deepEqual(end.causes, ["tools [user]: not started."]);
      assert.deepEqual(end.retry, [target]);
    });
  }

  for (const several of [true, false]) {
    test(
      "an initial bulk update retries the interrupted dependency and pending work with several = " +
        String(several),
      async () => {
        // arrange
        const earlier = { ...record, name: "first" };
        const later = { ...record, name: "last" };
        const records = several ? [earlier, record, later] : [record];
        const rows = several ? [{ ...changed, name: "first" }, current] : [changed];
        const capturedItems = await saying(rows, new Error("Dependency failed."));
        const items = capturedItems.map((item) =>
          item.presentation.kind === "internal-error" ? { ...item, target } : item,
        );

        // act
        const end = updateEnd(items, { action }, records, records);

        // assert
        assert.deepEqual(
          end.retry,
          several ? [target, { ...target, marketplace: "last" }] : [target],
        );
        assert.equal(end.mayRetry, true);
        assert.match(end.text, /Command failed unexpectedly for tools/u);
        assert.ok(end.causes.includes("Dependency failed."));
      },
    );
  }

  test("a refused replacement explains why it did not run and cannot be retried", async () => {
    // arrange
    const items = await saying([{ ...failed, name: "tools" }]);

    // act
    const result = updateEnd(
      items,
      { action, only: [target] },
      [record],
      [{ ...record, sourceKey: "new" }],
    );

    // assert
    assert.equal(result.text, "Update marketplaces failed: tools (source changed).");
    assert.deepStrictEqual(result.causes, [
      "tools [user]: source changed. Select the new source to update it.",
    ]);
    assert.equal(result.isError, true);
    assert.equal(result.mayRetry, false);
  });

  test("a stopped batch separates completed work from a pending update and a removal", async () => {
    // arrange
    const pending = { ...record, name: "later" };
    const gone = { ...record, name: "gone" };
    const items = await saying([changed], new Error("Stopped."));

    // act
    const end = updateEnd(items, { action }, [record, pending, gone], [record, pending]);

    // assert
    assert.deepEqual(end.causes, [
      "tools [user]: updated.",
      "later [user]: not started.",
      "gone [user]: no longer added.",
      "Stopped.",
    ]);
    assert.deepEqual(end.retry, [{ ...target, marketplace: "later" }]);
    assert.equal(end.text, "Command failed unexpectedly. Already updated: tools.");
  });

  for (const row of [changed, current]) {
    test(
      "a dependency error after " + row.status + " survives named and tagged updates",
      async () => {
        // arrange
        const items = await saying([row], new Error("Dependency failed."));

        // act
        const named = updateEnd(items, { action, ...target }, [record], [record]);
        const tagged = updateEnd(
          items.map((item) => ({ ...item, target })),
          { action, only: [target] },
          [record],
          [record],
        );

        // assert
        const completed =
          row.status === "updated"
            ? "Updated marketplace tools."
            : "Marketplace tools is already up to date.";
        assert.deepEqual(named, {
          text: completed + " Command failed unexpectedly.",
          causes: ["Dependency failed."],
          isError: true,
          mayRetry: true,
        });
        assert.equal(tagged.isError, true);
        assert.equal(tagged.mayRetry, true);
        assert.deepEqual(tagged.retry, [target]);
        assert.match(tagged.text, /Command failed unexpectedly for tools\./u);
        assert.deepEqual(tagged.causes.slice(-2), [
          "Command failed unexpectedly.",
          "Dependency failed.",
        ]);
      },
    );
  }

  test("a marketplace that disappears leaves no retry", async () => {
    // arrange
    const items = await saying([changed]);
    const old = { ...record, name: "old" };

    // act
    const result = updateEnd(items, { action }, [old], [record]);

    // assert
    assert.equal(result.text, "Updated 1 marketplace: tools. No longer added: old.");
    assert.equal(result.isError, false);
    assert.equal(result.mayRetry, false);
  });

  test("a retry masks a secret in the cause and names a thrown error", async () => {
    // arrange
    const items = (await saying([], new Error("https://alice:secret@example.org/m"))).map(
      (item) => ({ ...item, target }),
    );
    const other = { ...record, name: "beta" };
    const records = [record, other];

    // act
    const result = updateEnd(items, { action, only: [target] }, records, records);

    // assert
    assert.equal(result.text, "Update marketplaces failed: tools (Command failed unexpectedly).");
    assert.doesNotMatch(result.causes.join(" "), /secret/u);
    assert.deepStrictEqual(result.retry, [target]);
  });

  for (const moved of [false, true]) {
    test(
      "reports a thrown error " + (moved ? "after an update" : "before any update"),
      async () => {
        // arrange
        const items = await saying(moved ? [changed] : [], new Error("error"));

        // act
        const result = updateEnd(items, { action }, [record], [record]);

        // assert
        assert.equal(
          result.text,
          "Command failed unexpectedly." + (moved ? " Already updated: tools." : ""),
        );
        assert.equal(result.isError, true);
      },
    );
  }

  test("a failed plugin retries only its own marketplace and names the scope of each twin", async () => {
    // arrange
    const first = { ...record, scope: "project" } as const;
    const plugins = [
      {
        name: "app",
        status: "updated",
        from: "1.0.0",
        to: "2.0.0",
        dependencies: [],
        severity: "info",
        needsReload: true,
      },
    ] as const;
    const missed = {
      name: "lib",
      status: "failed",
      severity: "error",
      needsReload: false,
      reasons: ["source missing"],
    } as const;
    const items = await saying([
      { ...changed, scope: "project", plugins },
      { ...changed, plugins: [...plugins, missed] },
    ]);
    const records = [first, record];

    // act
    const result = updateEnd(items, { action }, records, records);

    // assert
    assert.equal(
      result.text,
      "Updated 2 marketplaces: tools [project], tools [user]. Plugins updated: app [project], app [user]. Plugins failed: lib.",
    );
    assert.deepStrictEqual(result.retry, [target]);
  });
});

describe("PBM-05: changing one marketplace", () => {
  const record = { name: "tools", scope: "user", layer: "base" } as const;
  const command = {
    action: "marketplace autoupdate",
    marketplace: "tools",
    scope: "user",
  } as const;

  for (const { action, status, result, already } of [
    {
      action: "marketplace autoupdate",
      status: "autoupdate enabled",
      result: "Enabled autoupdate for tools",
      already: "Autoupdate for tools is already on",
    },
    {
      action: "marketplace noautoupdate",
      status: "autoupdate disabled",
      result: "Disabled autoupdate for tools",
      already: "Autoupdate for tools is already off",
    },
  ] as const) {
    test("explains when Local overrides " + action, async () => {
      // arrange
      const items = await saying([{ ...official, ...record, status }]);
      const same = await saying([{ ...skipped, ...record }]);
      const selection = { ...command, action };
      const local = action === "marketplace noautoupdate";
      const pair = { ...record, layer: "both", autoupdateIn: { local } } as const;
      const override = local ? " Local keeps it on." : " Local keeps it off.";

      // act
      const changed = flipEnd(items, selection, [pair]);
      const unchanged = flipEnd(same, selection, [pair]);
      const applied = flipEnd(items, { ...selection, local: true }, [pair]);
      const stale = flipEnd(items, selection, [pair], false);
      const inherited = flipEnd(items, selection, [{ ...pair, autoupdateIn: { base: local } }]);
      const effective = flipEnd(items, selection, [{ ...pair, autoupdateIn: { base: !local } }]);

      // assert
      assert.equal(changed.text, result + " in Base." + override);
      assert.equal(unchanged.text, already + " in Base." + override);
      assert.equal(applied.text, result + " in Local.");
      assert.equal(effective.text, result + " in Base.");
      assert.equal(stale.text, result + " in Base.");
      assert.equal(inherited.text, result + " in Base.");
    });

    test("reports the scope of a twin for " + action, async () => {
      // arrange
      const items = await saying([{ ...official, ...record, status }]);
      const same = await saying([{ ...skipped, ...record }]);
      const selection = { ...command, action };

      // act
      const changed = flipEnd(items, selection, [record, { ...record, scope: "project" }]);
      const unchanged = flipEnd(same, selection, [record]);

      // assert
      const success = { causes: [], isError: false, mayRetry: false };
      assert.deepStrictEqual(changed, { ...success, text: result + " in User scope." });
      assert.deepStrictEqual(unchanged, { ...success, text: already + "." });
    });
  }

  for (const [local, reason, layer] of [
    [true, "marketplace in base layer only", "Local"],
    [false, "marketplace in local layer only", "Base"],
  ] as const) {
    test("a missing " + layer + " declaration offers no new attempt", async () => {
      // arrange
      const items = await saying([{ ...failedWith([reason], new Error("Gone.")), ...record }]);

      // act
      const result = flipEnd(items, { ...command, local }, [record]);

      // assert
      assert.deepStrictEqual(result, {
        text: layer + " no longer declares tools.",
        isError: true,
        mayRetry: false,
        causes: [],
      });
    });
  }

  test("a missing marketplace offers no new attempt", async () => {
    // arrange
    const items = await captured((ctx, run) => {
      notify(ctx, run, { kind: "marketplace-not-added", ...record });
    });

    // act
    const result = flipEnd(items, command, []);

    // assert
    assert.deepStrictEqual(result, {
      text: "Marketplace tools is no longer added.",
      isError: true,
      mayRetry: false,
      causes: [],
    });
  });

  test("names the record and any cause of a failure", async () => {
    // arrange
    const items = await saying([{ ...failedWith(["lock held"], new Error("Busy.")), ...record }]);
    const unknown = await saying([{ ...failed, ...record }]);

    // act
    const locked = flipEnd(items, command, [record]);
    const error = flipEnd(unknown, command, [record]);
    const missing = flipEnd([], command, [record]);

    // assert
    const failure = { causes: [], isError: true, mayRetry: true };
    assert.deepStrictEqual(locked, {
      ...failure,
      causes: ["Busy."],
      text: "Enable autoupdate failed for tools: lock held.",
    });
    assert.deepStrictEqual(error, { ...failure, text: "Enable autoupdate failed for tools." });
    assert.deepStrictEqual(missing, { ...failure, text: "The command reported no outcome." });
  });
});

describe("PBM-05: changing all marketplaces", () => {
  const command = { action: "marketplace autoupdate" } as const;
  const project = { ...official, scope: "project", status: "autoupdate enabled" } as const;
  const busy = { ...failedWith(["lock held"], new Error("Busy.")), name: "(unknown)" };

  test("an explicit empty bulk cascade is a success but a missing response is an error", async () => {
    // arrange
    const items = await captured((ctx, run) => {
      notify(ctx, run, { marketplaces: [] });
    });

    // act
    const empty = flipEnd(items, { ...command, local: true }, []);
    const silent = flipEnd([], command, []);

    // assert
    assert.deepEqual(empty, {
      text: "No marketplace declarations to change in both scopes (Local).",
      causes: [],
      isError: false,
      mayRetry: false,
    });
    assert.deepEqual(silent, {
      text: "The command reported no outcome.",
      causes: [],
      isError: true,
      mayRetry: true,
    });
  });

  test("preserves a gate error before the first marketplace row", async () => {
    // arrange
    const error = await saying([], new Error("Blocked."));

    // act
    const result = flipEnd(error, command, []);

    // assert
    assert.equal(result.isError, true);
    assert.equal(result.text, "Command failed unexpectedly.");
  });

  test("reports earlier layer writes even when a later save fails for the same name", async () => {
    // arrange
    const items = await saying([{ ...busy, scope: "project" }]);
    const base = [{ name: "tools", local: false }];
    const off = { action: "marketplace noautoupdate" } as const;

    // act
    const enabled = flipEnd(items, command, [], false, base);
    const disabled = flipEnd(items, off, [], true, base);
    const local = flipEnd(items, off, [], true, [{ name: "tools", local: true }]);

    // assert
    assert.equal(
      enabled.text,
      "Base enabled autoupdate for tools. Local still keeps it off. Failed in Project scope: lock held. Not started: User scope.",
    );
    assert.equal(
      disabled.text,
      "Base disabled autoupdate for tools. Local still keeps it on. Failed in Project scope: lock held. Not started: User scope.",
    );
    assert.equal(
      local.text,
      "Local disabled autoupdate for tools. Base did not change. Failed in Project scope: lock held. Not started: User scope.",
    );
  });

  test("reports completed, failed and untouched scopes by scope alone", async () => {
    // arrange
    const first = await saying([{ ...busy, scope: "project" }]);
    const second = await saying([project, busy]);
    const user = await saying([busy]);
    const partial = await saying([{ ...project, scope: "user" }, failed]);
    const interrupted = await saying([
      { ...project, name: "first" },
      { ...busy, scope: "project" },
    ]);

    // act
    const stopped = flipEnd(first, command, []);
    const done = flipEnd(second, command, []);
    const one = flipEnd(user, { ...command, scope: "user" }, []);
    const unknown = flipEnd(partial, command, []);

    // assert
    assert.deepStrictEqual(stopped, {
      text: "Enable autoupdate failed in Project scope: lock held. Not started: User scope.",
      causes: ["Busy."],
      isError: true,
      mayRetry: true,
    });
    assert.deepStrictEqual(done, {
      text: "Enabled autoupdate in Project scope. Failed in User scope: lock held.",
      causes: ["Busy."],
      isError: true,
      mayRetry: true,
      retryFlip: { ...command, scope: "user" },
    });
    assert.equal(one.text, "Enable autoupdate failed in User scope: lock held.");
    assert.equal(
      unknown.text,
      "Enabled autoupdate in User scope: claude-plugins-official. Failed in User scope.",
    );
    assert.deepStrictEqual(flipEnd(interrupted, command, []), {
      text: "Enabled autoupdate in Project scope: first. Failed in Project scope: lock held. Not started: User scope.",
      causes: ["Busy."],
      isError: true,
      mayRetry: true,
    });
  });

  for (const [action, status, past, value] of [
    ["marketplace autoupdate", "autoupdate enabled", "Enabled", "on"],
    ["marketplace noautoupdate", "autoupdate disabled", "Disabled", "off"],
  ] as const) {
    test("reports a change or an idempotent " + action, async () => {
      // arrange
      const changed = await saying([skipped, { ...official, status }]);
      const unchanged = await saying([skipped]);

      // act
      const done = flipEnd(changed, { action, local: true }, []);
      const same = flipEnd(unchanged, { action }, []);

      // assert
      assert.equal(done.text, past + " autoupdate in both scopes (Local).");
      assert.deepStrictEqual(same, {
        text: "Autoupdate is already " + value + " in both scopes.",
        causes: [],
        isError: false,
        mayRetry: false,
      });
    });
  }
});

describe("removeEnd", () => {
  const command = {
    action: "marketplace remove",
    marketplace: "tools",
    scope: "project",
    local: false,
  } as const;
  const removed = { ...official, name: "tools", status: "removed" } as const;
  const done = { layerOnly: false, removed: [], kept: [] };
  test("the saved dependency keeps the marketplace listed", () => {
    // arrange
    const kept = [{ key: "lib@tools", neededBy: ["top@spare"] }];

    // act
    const end = removeEnd([], command, [], { ...done, kept, removed: ["app@tools"] });

    // assert
    assert.equal(
      end.text,
      "Removed the declaration of tools and uninstalled app. It stays listed while top@spare needs lib@tools.",
    );
  });

  test("new dependencies in the saved result count even without an uninstall", () => {
    // arrange
    const kept = ["a", "b", "c", "d"].map((name) => ({
      key: name + "@tools",
      neededBy: [name + "@spare"],
    }));

    // act
    const end = removeEnd([], command, [], { ...done, kept });

    // assert
    assert.equal(
      end.text,
      "Removed the declaration of tools. It stays listed while a@spare, b@spare, c@spare and 1 more need a@tools, b@tools, c@tools and 1 more.",
    );
  });

  test("only the saved full removal ends the marketplace page", () => {
    // arrange
    const whole = { ...done, removed: ["app@tools"] };
    const retained = { ...whole, kept: [{ key: "lib@tools", neededBy: ["one@spare"] }] };

    // act & assert
    assert.equal(removeEnd([], command, [], whole).removedRecord, true);
    assert.equal(
      removeEnd([], command, [], { ...whole, layerOnly: true }).removedRecord,
      undefined,
    );
    assert.equal(removeEnd([], command, [], retained).removedRecord, undefined);
  });
  test("a gone record and a completed empty removal have different messages", async () => {
    const items = await saying([removed]);
    assert.equal(removeEnd(items, command, []).text, "Marketplace tools is no longer added.");
    assert.equal(removeEnd(items, command, [], done).text, "Removed marketplace tools.");
  });
  test("a saved data warning keeps the removed record out of Retry", async () => {
    // arrange
    const items = await captured((ctx, run) => {
      notify(ctx, run, {
        marketplaces: [{ ...removed, severity: "warning" }],
        advisories: ["Saved data may remain for tools [project]."],
      });
    });

    // act
    const end = removeEnd(items, command, [], done);

    // assert
    assert.deepStrictEqual(end, {
      text: "Removed marketplace tools. Saved data may remain for tools [project].",
      removedRecord: true,
      causes: [],
      mayRetry: false,
      isError: false,
    });
  });
  test("the twin names the scope and the message lists every uninstalled plugin", async () => {
    const app = {
      name: "app",
      status: "uninstalled",
      severity: "info",
      needsReload: true,
    } as const;
    const items = await saying([
      { ...removed, plugins: [app, { ...app, name: "lib", reasons: ["workflow kept"] }] },
    ]);
    const fact = { ...done, removed: ["app@tools", "lib@tools"] };
    assert.deepEqual(removeEnd(items, command, [{ name: "tools", scope: "user" }], fact), {
      text: "Removed marketplace tools from Project scope and uninstalled 2 plugins.",
      removedRecord: true,
      causes: ["Uninstalled app@tools.", "Uninstalled lib@tools (workflow kept)."],
      mayRetry: false,
      isError: false,
    });
  });
  for (const local of [true, false]) {
    test("the other declaration stays for local = " + String(local), () => {
      const fact = { ...done, layerOnly: true, removed: ["app@tools"] };
      const result = removeEnd([], { ...command, local }, [], fact);
      assert.equal(
        result.text,
        local
          ? "Removed marketplace tools from Local and uninstalled app. Base still declares it."
          : "Removed marketplace tools from Base and uninstalled app. Local still declares it.",
      );
    });
  }

  test("a dependency read that fails under the lock reopens the question", async () => {
    // arrange
    const items = await saying([failedWith(["unreadable"], new Error("bad catalog"))]);

    // act & assert
    assert.deepStrictEqual(removeEnd(items, command, []), {
      text: "Remove marketplace failed for tools: unreadable.",
      causes: ["bad catalog"],
      isError: true,
      mayRetry: true,
      changedPreview: true,
    });
  });

  test("a dependent found under the lock blocks the removal and reopens the question", async () => {
    // arrange
    const items = await saying([
      {
        ...failed,
        plugins: [
          {
            name: "lib",
            status: "failed",
            reasons: ["dependents remain"],
            cause: new Error("app needs lib"),
            severity: "error",
            needsReload: false,
          },
        ],
      },
    ]);

    // act & assert
    assert.deepStrictEqual(removeEnd(items, command, []), {
      text: "Remove marketplace failed for tools: dependents remain.",
      causes: ["lib: dependents remain.", "app needs lib"],
      isError: true,
      mayRetry: true,
      changedPreview: true,
    });
  });

  for (const count of [1, 5]) {
    test("a removal keeps every reason and cause for " + String(count) + " failures", async () => {
      // arrange
      const names = ["lib", "two", "three", "four", "five"].slice(0, count);
      const errors = names.map(
        (name) =>
          ({
            name,
            status: "failed",
            reasons: ["source mismatch"],
            cause: new Error("changed\u0007file"),
            severity: "error",
            needsReload: false,
          }) as const,
      );
      const gone = {
        name: "app",
        status: "uninstalled",
        severity: "info",
        needsReload: true,
      } as const;
      const partial = await saying([{ ...failed, plugins: [gone, ...errors] }]);
      const none = await saying([{ ...failed, plugins: errors }]);
      const causes = names.flatMap((name) => [name + ": source mismatch.", "changed file"]);
      const text = "Remove marketplace failed for tools.";
      const tail = count === 1 ? " Failed: lib." : " Failed: lib, two, three and 2 more.";

      // act & assert
      assert.deepStrictEqual(removeEnd(none, command, []), {
        text: text + tail,
        isError: true,
        mayRetry: true,
        causes,
      });
      assert.deepStrictEqual(removeEnd(partial, command, []), {
        text: text + " Uninstalled: app." + tail,
        isError: true,
        mayRetry: true,
        causes: [
          ...causes,
          "The configuration still declares the marketplace. The next /claude:plugin apply installs again what is gone.",
        ],
      });
      assert.deepStrictEqual(
        removeEnd(partial, { ...command, undeclared: true }, []).causes,
        causes,
      );
    });
  }

  test("a changed preview reports the uninstall that finished before the last layer read", async () => {
    // arrange
    const row = failedWith(["concurrently updated"], new Error("changed"));
    const items = await saying([
      {
        ...row,
        plugins: [
          { status: "uninstalled", name: "app", severity: "info", needsReload: true },
          ...row.plugins,
        ],
      },
    ]);

    // act
    const result = removeEnd(items, command, []);

    // assert
    assert.deepStrictEqual(result, {
      isError: true,
      mayRetry: true,
      text: "Removal preview changed. Review it again. Uninstalled: app.",
      changedPreview: true,
      causes: ["changed"],
    });
  });

  test("a changed preview must be read again before another removal", async () => {
    // arrange
    const items = await saying([failedWith(["concurrently updated"], new Error("changed"))]);
    // act
    const result = removeEnd(items, command, []);
    // assert
    assert.deepStrictEqual(result, {
      isError: true,
      mayRetry: true,
      text: "Removal preview changed. Review it again.",
      changedPreview: true,
      causes: ["changed"],
    });
  });
  test("a removal names enabled holders or explains a failed read", () => {
    // arrange
    const fact = { ...done, removed: ["lib@tools"] };
    const needers = [
      { key: "off@spare", enabled: false },
      { key: "one@spare", enabled: true },
    ];

    // act & assert
    assert.equal(
      removeEnd([], command, [], fact, { kind: "known", needers }).text,
      "Removed marketplace tools and uninstalled lib. Still needed by one@spare.",
    );
    assert.deepStrictEqual(
      removeEnd([], command, [], fact, { kind: "unknown", declarer: "one@spare" }).causes,
      [
        "Cannot find out whether other plugins need them: the dependencies of one@spare cannot be read.",
      ],
    );
    assert.deepStrictEqual(removeEnd([], command, [], fact, { kind: "unknown" }).causes, [
      "Cannot find out whether other plugins need them.",
    ]);
  });
  test("a failed header with and without a cause and a missing result", async () => {
    const items = await saying([failedWith(["lock held"], new Error("busy"))]);
    assert.equal(
      removeEnd(items, command, []).text,
      "Remove marketplace failed for tools: lock held.",
    );
    assert.equal(
      removeEnd(await saying([failed]), command, []).text,
      "Remove marketplace failed for tools.",
    );
    assert.equal(removeEnd([], command, []).text, "The command reported no outcome.");
    assert.equal(removeEnd(await saying([], new Error("broken")), command, []).isError, true);
  });
});
