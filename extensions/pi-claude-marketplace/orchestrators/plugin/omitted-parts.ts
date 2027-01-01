// orchestrators/plugin/omitted-parts.ts
//
// The parts that Pi leaves out of a plugin version. Info names them on its
// rows, and an update compares a new version with such a row (PBL-07). Both
// take the hooks from here, so a version is never declined for a part that
// its own row does not name.

import { BUCKET_A_EVENTS } from "../../domain/components/hook-events.ts";
import { isClaudeHookEvent } from "../../domain/components/hooks/claude-hook-events.ts";
import { mcpServerDisplayName } from "../../domain/name.ts";
import { forMessage } from "../../domain/workflow-script.ts";
import { narrowUnsupportedKinds } from "../../shared/probe-classifiers.ts";

import type { MaterializablePlugin } from "../../domain/resolver-types.ts";
import type { HookSummaryEntry } from "../../shared/concerns/hooks.ts";
import type { ContentReason, PluginInfoRow } from "../../shared/notification-types.ts";

const BUCKET_A_EVENTS_SET: ReadonlySet<string> = new Set<string>(BUCKET_A_EVENTS);

/** The hook fields of a resolved plugin, or of an info stand-in for one. */
export interface HookFields {
  /** HSRC-05: carried by the materializable arms only. */
  readonly hooksValue?: MaterializablePlugin["hooksValue"];
  /** HSRC-05: carried by every arm whose composed hooks stage nothing. */
  readonly hooksDeclaredEvents?: readonly string[];
  readonly droppedHooks?: MaterializablePlugin["droppedHooks"];
}

/** INFO-05: one lenient line per event, flagged by its bucket-A membership. */
export function lenientHookEntries(events: readonly string[]): readonly HookSummaryEntry[] {
  return events.map((event) => ({
    kind: "lenient",
    event,
    supported: BUCKET_A_EVENTS_SET.has(event),
  }));
}

/**
 * PHOOK-05 / D-71-05: project the partition's `dropped` enumeration to
 * lenient `HookSummaryEntry` rows so a partially-available plugin enumerates
 * the handlers the install path WILL drop. A `kind:"event"` drop (a whole
 * non-bucket-A event, P1) renders bare `<event> (unsupported)`; a
 * `kind:"group"` (P2-P5) or `kind:"handler"` (P6) drop renders at
 * matcher-group granularity `<event>(<matcher>) (unsupported)`. Multiple
 * handler drops sharing one matcher group collapse to a single line
 * (matcher-group granularity), so the dropped block mirrors the supported
 * block's one-line-per-group convention (FSTAT-07 dropped-component detail).
 */
function droppedHookEntries(
  dropped: NonNullable<MaterializablePlugin["droppedHooks"]>,
): readonly HookSummaryEntry[] {
  const entries: HookSummaryEntry[] = [];
  const seen = new Set<string>();
  for (const drop of dropped) {
    const matcher = drop.kind === "event" ? undefined : drop.matcher;
    // The separator is U+0000 because it cannot occur in an event name or a
    // matcher, so no `(event, matcher)` pair can collide with another. Written
    // as an ESCAPE rather than a literal control character: a raw NUL byte in
    // the source makes `grep` and other line tools classify this whole file as
    // binary and refuse to print matches.
    const key = `${drop.event}\u0000${matcher ?? ""}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    entries.push({
      kind: "lenient",
      event: drop.event,
      supported: false,
      ...(matcher !== undefined && { matcher }),
    });
  }

  return entries;
}

/**
 * HSRC-05: the hooks of a resolved plugin that the install path does not
 * stage. A plugin that stages some names each dropped one. A plugin that
 * stages none has one line per declared event. D-RG10-05: a skill can drop
 * hooks even then, so their events follow.
 */
export function omittedHookEntries(resolved: HookFields): readonly HookSummaryEntry[] {
  const dropped = droppedHookEntries(resolved.droppedHooks ?? []);
  if (resolved.hooksValue !== undefined) {
    return dropped;
  }

  const events = resolved.hooksDeclaredEvents ?? [];
  return [
    ...lenientHookEntries(events),
    ...dropped.filter((hook) => isClaudeHookEvent(hook.event) && !events.includes(hook.event)),
  ];
}

/**
 * D-RG2-02: the hooks line as info shows it. The plugin writes each event name
 * and matcher, so every control and format character in them is escaped, as
 * in a refusal note, and a line break cannot start a line of its own.
 */
export function shownHookEntries(
  entries: readonly HookSummaryEntry[],
): readonly HookSummaryEntry[] {
  return entries.map((entry) => {
    if ("kind" in entry) {
      return {
        ...entry,
        event: forMessage(entry.event),
        ...(entry.matcher !== undefined && { matcher: forMessage(entry.matcher) }),
      };
    }

    return "matcher" in entry ? { ...entry, matcher: forMessage(entry.matcher) } : entry;
  });
}

/** PBL-07: the offer that a form showed. It has no row when nobody could read the offer. */
export interface ShownOffer {
  readonly row?: PluginInfoRow;
}

/** One key for each omitted part, as an info row names it. */
function partKeys(
  reasons: readonly ContentReason[],
  hooks: readonly HookSummaryEntry[],
  servers: readonly (readonly [string, string])[],
): ReadonlySet<string> {
  return new Set([
    ...reasons.map((reason) => JSON.stringify(["reason", reason])),
    ...hooks.flatMap((hook) =>
      "kind" in hook ? [JSON.stringify(["hook", hook.event, hook.matcher])] : [],
    ),
    ...servers.map((server) => JSON.stringify(["mcp", ...server])),
  ]);
}

function shownParts(shown: PluginInfoRow | undefined): ReadonlySet<string> {
  if (shown?.componentsResolved !== true) {
    return new Set();
  }

  const { hooks = [], mcp = [] } = shown.components;
  return partKeys(
    shown.reasons ?? [],
    hooks,
    mcp.flatMap(({ name, unsupportedFeature }) =>
      unsupportedFeature === undefined ? [] : [[name, unsupportedFeature]],
    ),
  );
}

/**
 * PBL-07: whether Pi would leave out a part of `candidate` that the row
 * `shown` does not name. `candidate` is the view of the active MCP
 * implementation. With no row, or with one whose components nobody read,
 * nothing was shown, so every omission counts. Fewer omissions never count.
 *
 * It compares what a row names: a hook by event and matcher, an MCP server by
 * name and feature, and everything else by its reason. So it does not notice
 * a second handler under a hook that the row names, nor another LSP server,
 * output style, or unset option under a reason that the row has.
 */
export function omitsMore(
  candidate: HookFields & {
    readonly name: string;
    readonly unsupported: readonly string[];
    readonly droppedMcpServers?: MaterializablePlugin["droppedMcpServers"];
  },
  shown: PluginInfoRow | undefined,
): boolean {
  const named = shownParts(shown);
  const omitted = partKeys(
    narrowUnsupportedKinds(candidate.unsupported),
    candidate.droppedHooks === undefined ? [] : shownHookEntries(omittedHookEntries(candidate)),
    (candidate.droppedMcpServers ?? []).map(({ server, feature }) => [
      mcpServerDisplayName(candidate.name, server),
      feature,
    ]),
  );
  return [...omitted].some((part) => !named.has(part));
}
