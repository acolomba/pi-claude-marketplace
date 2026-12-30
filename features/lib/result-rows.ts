/**
 * @fileoverview Projects the results of a command, a new session, or a reload
 * into the records the field and row steps compare.
 *
 * A result's row arrays, `marketplaces`, `blocks`, and `plugins`, have row
 * steps of their own. Every other field is an envelope field, which the field
 * steps state. A result with marketplace blocks is a `cascade` or a
 * `reconcile-applied-cascade`, and the row steps read both alike. The blocks
 * of an info fan-out are rows too: a `marketplace-info-cascade`'s are
 * marketplace rows, and a `plugin-info-cascade`'s are plugin rows. So are the
 * `plugins` of a `background-update`, one row per updated plugin, and the
 * `plugins` of a `plugin-search`, one row per match. The `plugins` of a
 * `plugin-options` result hold one row per plugin with options. A search's
 * `marketplaces` are the catalogs it could not read. The `plugins` of a
 * `workflow-folder-shared` are plain plugin ids, so they are an envelope
 * field, one cell of the results table.
 */

import assert from "node:assert/strict";

import { fieldRecord, flatten, recordTable } from "./field-rows.ts";

import type { NotificationPayload } from "./pi-commands.ts";
import type { RunTokens } from "./run-tokens.ts";

// The row arrays of a result: the marketplace rows of `marketplaces`, an
// info fan-out's `blocks`, and a background update's `plugins`. They have
// steps of their own, and a passing scenario fails when one of them is not
// empty and no row step read it.
const ROW_FIELDS: ReadonlySet<string> = new Set(["marketplaces", "blocks", "plugins"]);

// Whether the field `key` of `result` is one of its row arrays. The plugins a
// `workflow-folder-shared` names are ids, not rows.
function isRowField(result: NotificationPayload, key: string): boolean {
  return ROW_FIELDS.has(key) && result.kind !== "workflow-folder-shared";
}

// Fields no scenario states: `schemaVersion` is fixed by the schema the
// driver checks, and `origin` carries per-run ids. Every table states `kind`,
// as the wire writes it, hyphens included.
const UNSTATED_FIELDS: ReadonlySet<string> = new Set(["schemaVersion", "origin"]);

type MarketplaceBlocksResult = Extract<
  NotificationPayload,
  { kind: "cascade" | "reconcile-applied-cascade" }
>;

function hasMarketplaceBlocks(result: NotificationPayload): result is MarketplaceBlocksResult {
  return result.kind === "cascade" || result.kind === "reconcile-applied-cascade";
}

// A row step reads marketplace blocks or the blocks of the info fan-out
// `infoKind`; any other result fails.
function requireMarketplaceBlocks(
  result: NotificationPayload,
  infoKind: string,
): asserts result is MarketplaceBlocksResult {
  if (!hasMarketplaceBlocks(result)) {
    assert.fail(
      `expected a cascade, reconcile-applied-cascade, or ${infoKind} result, got ${JSON.stringify(result)}`,
    );
  }
}

// One record per block of an info fan-out.
function infoBlockRecords(
  blocks: readonly object[],
  tokens: RunTokens,
): Array<Map<string, string>> {
  return blocks.map((block) => fieldRecord(flatten(block, tokens)));
}

// One record per plugin row, carrying its marketplace's fields. A marketplace
// with no plugin rows still yields one record, so no block goes unseen.
function pluginRecords(
  result: MarketplaceBlocksResult,
  tokens: RunTokens,
): Array<Map<string, string>> {
  return result.marketplaces.flatMap(({ plugins, ...block }) => {
    const blockFields = flatten({ marketplace: block }, tokens);
    if (plugins.length === 0) {
      return [fieldRecord(blockFields)];
    }

    return plugins.map((row) => fieldRecord([...blockFields, ...flatten(row, tokens)]));
  });
}

/** Returns the non-empty row arrays of `results`, as `<kind> <field>`. */
export function rowArrays(results: readonly NotificationPayload[]): string[] {
  return results.flatMap((result) =>
    Object.entries(result)
      .filter(([key, value]) => isRowField(result, key) && Array.isArray(value) && value.length > 0)
      .map(([key]) => `${result.kind} ${key}`),
  );
}

/**
 * Returns the fields of `result` that a scenario states, flattened: every
 * field except the per-run ones and the row arrays.
 */
export function envelopeFields(
  result: NotificationPayload,
  tokens: RunTokens,
): Map<string, string> {
  return fieldRecord(
    flatten(
      Object.fromEntries(
        Object.entries(result).filter(
          ([key]) => !UNSTATED_FIELDS.has(key) && !isRowField(result, key),
        ),
      ),
      tokens,
    ),
  );
}

/**
 * Returns one record per plugin row of `result`: the blocks of a plugin info
 * fan-out, named as the fields of a single plugin-info result are, the
 * plugins a background update moved, the matches of a search, the plugins
 * with options, or the plugin rows of a result with marketplace blocks.
 */
export function pluginRowRecords(
  result: NotificationPayload,
  tokens: RunTokens,
): Array<Map<string, string>> {
  if (result.kind === "plugin-info-cascade") {
    return infoBlockRecords(result.blocks, tokens);
  }

  if (
    result.kind === "background-update" ||
    result.kind === "plugin-search" ||
    (result.kind === "plugin-options" && "plugins" in result)
  ) {
    return result.plugins.map((row) => fieldRecord(flatten(row, tokens)));
  }

  requireMarketplaceBlocks(result, "plugin-info-cascade");
  return pluginRecords(result, tokens);
}

/**
 * Returns one record per marketplace row: the blocks of an info fan-out, or
 * the marketplace blocks of a result that has them. A marketplace block with
 * plugin rows fails, so no plugin row goes unseen.
 */
export function marketplaceRowRecords(
  result: NotificationPayload,
  tokens: RunTokens,
): Array<Map<string, string>> {
  if (result.kind === "marketplace-info-cascade") {
    return infoBlockRecords(result.blocks, tokens);
  }

  if (result.kind !== "plugin-search") {
    requireMarketplaceBlocks(result, "marketplace-info-cascade");
  }

  return result.marketplaces.map(({ plugins, ...block }) => {
    if (plugins.length > 0) {
      assert.fail(
        `marketplace ${block.name} has plugin rows; compare them with "the result lists these plugins:"`,
      );
    }

    return fieldRecord(flatten(block, tokens));
  });
}

/**
 * Returns the plugin row records of every result, in order. An MCP config
 * notice has no rows: its notices are envelope fields. A result with no row
 * array at all, such as an `internal-error` after a cascade, has no row to
 * miss either. A search lists its matches and configure lists plugins with
 * options. Any other result without marketplace blocks fails, so no row goes unseen.
 */
export function resultsRowRecords(
  results: readonly NotificationPayload[],
  tokens: RunTokens,
): Array<Map<string, string>> {
  return results.flatMap((result) => {
    if (result.kind === "mcp-config-notices") {
      return [];
    }

    // A search's plugins are its matches. A search that could not read a
    // catalog has a marketplace row too, which fails below, so none goes unseen.
    if (
      (result.kind === "plugin-search" && result.marketplaces.length === 0) ||
      (result.kind === "plugin-options" && "plugins" in result)
    ) {
      return pluginRowRecords(result, tokens);
    }

    if (
      !hasMarketplaceBlocks(result) &&
      !Object.keys(result).some((key) => isRowField(result, key))
    ) {
      return [];
    }

    if (!hasMarketplaceBlocks(result)) {
      assert.fail(
        `expected every result to have marketplace blocks or to be an MCP config notice, got ${result.kind}: ${JSON.stringify(result)}`,
      );
    }

    return pluginRecords(result, tokens);
  });
}

/**
 * Returns the table of `results` with one row of envelope fields per result,
 * in order, the way a scenario states it with the `stated` columns.
 */
export function resultsTable(
  stated: readonly string[],
  results: readonly NotificationPayload[],
  tokens: RunTokens,
): string[][] {
  return recordTable(
    stated,
    results.map((result) => envelopeFields(result, tokens)),
  );
}
