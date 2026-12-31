/** @fileoverview Selects a plugin and mounts its private editor in the current terminal. */
import assert from "node:assert/strict";

import { isKeyRelease, parseKey } from "@earendil-works/pi-tui";

import { configurePlugin } from "../../../orchestrators/plugin/configure.ts";
import {
  listPluginOptions,
  type OptionEntry,
  type OptionSelection,
} from "../../../orchestrators/plugin/option-list.ts";
import { clean, cut } from "../../browser/browser-text.ts";
import { OptionForm, type FormOptions } from "../../browser/option-form.ts";
import { windowOf, rangeText } from "../../browser/viewport.ts";

import { runThroughGates } from "./browse-market.ts";

import type { TypedOption } from "../../../orchestrators/plugin/option-save.ts";
import type { ExtensionCommandContext } from "../../../platform/pi-api.ts";
import type { NotificationRun } from "../../../shared/notification-run.ts";
import type { Scope } from "../../../shared/types.ts";
import type { PluginMarketplaceRef } from "./shared.ts";

/** The browser supplies its own page host. A typed command opens a Pi overlay. */
export interface OptionSession {
  readonly ctx: ExtensionCommandContext;
  readonly run: NotificationRun;
  readonly origin: "manual" | "install" | "enable";
  readonly target?: PluginMarketplaceRef & { readonly scope?: Scope };
  readonly ownsOptions?: (plugin: string, key: string) => boolean;
  readonly mount?: (
    create: (
      tui: FormOptions["tui"],
      theme: FormOptions["theme"],
      close: () => void,
    ) => Pick<OptionForm, "render" | "handleInput" | "dispose" | "invalidate">,
  ) => Promise<void>;
}

type Mount = NonNullable<OptionSession["mount"]>;
type Outcome = Awaited<ReturnType<typeof runOptionSession>>;

function standalone(ctx: ExtensionCommandContext): Mount {
  return async (create) => {
    await ctx.ui.custom<null>(
      (tui, theme, _kb, done) =>
        create(tui, theme, () => {
          done(null);
        }),
      {
        overlay: true,
        overlayOptions: { width: "100%", maxHeight: "100%", anchor: "top-left" },
      },
    );
  };
}

function overviewLines(entry: OptionEntry, width: number): string[] {
  const rows: string[] = [];
  for (const field of entry.options) {
    const required = field.required ? "required" : "optional";
    const secret = field.sensitive ? "sensitive, " : "";
    const state = field.state === "not-set" ? "unset" : "set";
    const invalid = field.state === "not-usable" ? " {invalid}" : "";
    const status = " · " + required + ", " + secret + state + invalid;
    rows.push(
      cut("      " + field.key + " · " + clean(field.title), width - status.length) + status,
    );
    if ("reason" in field) {
      rows.push(cut("        " + clean(field.reason), width));
    }
  }

  return rows;
}

async function choose(
  entries: readonly OptionEntry[],
  mount: Mount,
  previous: OptionEntry | undefined,
): Promise<OptionEntry | undefined> {
  let selected: OptionEntry | undefined;
  let cursor = Math.max(
    0,
    entries.findIndex(
      (entry) =>
        entry.plugin === previous?.plugin &&
        entry.marketplace === previous.marketplace &&
        entry.scopes[0] === previous.scopes[0],
    ),
  );
  let offset = 0;
  let scroll = 0;
  let last = 0;
  let visible = false;
  let closed = false;
  await mount((tui, theme, close) => ({
    render(width) {
      const { rows, columns } = tui.terminal;
      visible = width >= 60 && columns >= 60 && rows >= 20;
      if (!visible) {
        return [cut("Resize to at least 60 columns × 20 rows. Escape closes.", width)];
      }

      const room = rows - 6;
      const groups = entries.map((entry) => overviewLines(entry, width));
      const window = windowOf({
        length: entries.length,
        room,
        cursor,
        offset,
        heightAt: (index) => {
          const group = groups[index];
          assert.ok(group);
          return group.length + 2;
        },
      });
      offset = window.offset;
      let market: string | undefined;
      const lines = ["", theme.fg("accent", "  Configure plugin options"), ""];
      last = 0;
      for (const [index, entry] of entries.slice(offset, window.end).entries()) {
        if (market !== entry.marketplace) {
          market = entry.marketplace;
          lines.push(theme.fg("accent", cut("  " + clean(market), width)));
        }

        const focused = index + offset === cursor;
        const scopes = " [" + entry.scopes.join(", ") + "]";
        lines.push(
          cut((focused ? "  ❯ " : "    ") + clean(entry.plugin), width - scopes.length) + scopes,
        );
        const details = groups[index + offset];
        assert.ok(details);
        last = Math.max(0, details.length - (room - 2));
        scroll = Math.min(scroll, last);
        lines.push(...details.slice(scroll, scroll + room - 2));
      }

      const range =
        window.end - offset < entries.length ? rangeText(offset, window.end, entries.length) : "";
      lines.push(
        "",
        last ? "  PgUp/PgDn Options" : range,
        theme.fg("muted", "  ↑↓ Move · Enter Configure · Esc Close"),
      );
      return lines.concat(new Array<string>(rows - lines.length).fill(""));
    },
    handleInput(data) {
      if (closed || isKeyRelease(data)) {
        return;
      }

      const key = parseKey(data);
      if (key !== "escape" && !visible) {
        return;
      }

      if (key === "escape" || key === "enter") {
        selected = key === "enter" ? entries[cursor] : undefined;
        closed = true;
        close();
        return;
      }

      const direction = key === "up" || key === "pageUp" ? -1 : 1;
      if (key === "up" || key === "down") {
        cursor = Math.min(entries.length - 1, Math.max(0, cursor + direction));
        scroll = 0;
      } else if (key === "pageUp" || key === "pageDown") {
        scroll = Math.min(last, Math.max(0, scroll + direction * (tui.terminal.rows - 8)));
      }

      tui.requestRender();
    },
    invalidate() {
      visible = false;
    },
    dispose() {
      closed = true;
    },
  }));
  return selected;
}

async function save(
  session: OptionSession,
  entry: OptionEntry,
  scope: Scope,
  expected: string,
  pairs: readonly TypedOption[],
): Promise<Outcome> {
  const { ctx, run } = session;
  let outcome: Outcome = "refused";
  await runThroughGates(
    {
      commandId: "plugin configure",
      args: "",
      writeIntent: true,
      async handler() {
        outcome = await configurePlugin({
          ctx,
          run,
          cwd: ctx.cwd,
          plugin: entry.plugin,
          marketplace: entry.marketplace,
          scope,
          expectedFingerprint: expected,
          pairs,
          projectTrusted: ctx.isProjectTrusted(),
        });
      },
    },
    ctx,
    run,
  );
  return outcome;
}

function launchedFields({ fields }: OptionSelection, origin: OptionSession["origin"]) {
  if (origin === "manual") {
    return fields;
  }

  const unset = fields.filter((field) => field.state === "not-set");
  return origin === "enable" || unset.some((field) => field.required && !field.usableDefault)
    ? unset
    : [];
}

async function edit(
  session: OptionSession,
  entry: OptionEntry,
  scope: Scope,
  selection: OptionSelection,
  mount: Mount,
): Promise<Outcome> {
  const fields = launchedFields(selection, session.origin);
  if (!fields.length) {
    return "skipped";
  }

  let pairs: readonly TypedOption[] = [];
  await mount((tui, theme, close) => {
    const form = new OptionForm({
      plugin: entry.plugin,
      marketplace: entry.marketplace,
      scope,
      tui,
      theme,
      compact: session.mount === undefined,
      selection: { ...selection, fields },
      finish(changes) {
        pairs = changes;
        close();
      },
    });
    return {
      render: (width) => form.render(width),
      handleInput: (key) => {
        form.handleInput(key);
      },
      invalidate: () => {
        form.invalidate();
      },
      dispose: () => {
        form.dispose();
      },
    };
  });
  return pairs.length
    ? save(session, entry, scope, selection.expectedFingerprint, pairs)
    : "cancelled";
}

/** Reads both scopes for protection, then opens only the selected installation. */
export async function runOptionSession(
  session: OptionSession,
): Promise<Awaited<ReturnType<typeof configurePlugin>> | "skipped" | "cancelled"> {
  const { ctx, run, target, origin } = session;
  const mount = session.mount ?? standalone(ctx);
  const request = { ctx, run, target, cwd: ctx.cwd, scopes: ["project", "user"] as const };
  let previous: OptionEntry | undefined;
  let outcome: Outcome = "skipped";
  async function visit(): Promise<boolean> {
    let again = false;
    await listPluginOptions({
      ...request,
      async interactive(entries, unread) {
        if (!entries.length || unread.length) {
          if (origin === "manual") {
            await listPluginOptions(request);
          }

          return;
        }

        const fixed = target?.scope;
        const browse = !fixed && (!target || entries.length > 1 || previous !== undefined);
        const entry = browse
          ? await choose(entries, mount, previous)
          : entries.find((candidate) => !fixed || candidate.scopes.includes(fixed));
        if (!entry) {
          return;
        }

        const scope = fixed ?? entry.scopes[0];
        assert.ok(scope);
        const selection = await entry.open(scope, session.ownsOptions, session.origin);
        if (!selection) {
          return;
        }

        if (selection.unread.length || !selection.fields.length) {
          if (origin === "manual") {
            await listPluginOptions(request);
          }

          return;
        }

        outcome = await edit(session, entry, scope, selection, mount);
        previous = entry;
        again = browse;
      },
    });
    return again;
  }

  let again = true;
  while (again) {
    // eslint-disable-next-line no-await-in-loop -- each edit must finish before the overview can reread its state
    again = await visit();
  }

  return outcome;
}
