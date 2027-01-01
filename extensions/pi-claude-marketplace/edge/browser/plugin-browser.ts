/** @fileoverview Pi owns the viewport. Only the current page may accept a completed read. */
import assert from "node:assert/strict";
import { once } from "node:events";

import { isKeyRelease, parseKey, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";

import { type CatalogVerb, RESET_KEEP_DATA_FLAG } from "../flag-catalog.ts";
import { marketplaceDescription } from "../marketplace-counts.ts";

import {
  afterRun,
  approvedSteps,
  type BatchStep,
  batchPlace,
  batchScopes,
  batchText,
  checkConsent,
  firstProgress,
  installedBy,
  isLocalOnly,
  listOf,
  marketChangedText,
  needingBy,
  noteOffers,
  ownInstall,
  planBatch,
  promotionOf,
  repeatBatch,
  runBatch,
  runs,
  startScope,
  uncheckedBy,
  unfinishedBy,
} from "./batch.ts";
import {
  createBrowserList,
  emptyText,
  firstFilters,
  keepLast,
  keptNames,
  marketPage,
  nearestAction,
} from "./browser-list.ts";
import { caption, clean, cleanLine, cut, plain, proseRows, safeProse } from "./browser-text.ts";
import { bulkText, isStuck, unfinishedOf } from "./bulk-outcome.ts";
import { versionStep } from "./change-outcome.ts";
import { commandHelp, commands, helpRows } from "./command-help.ts";
import { emptyHints, installHint, pageHints, pluginHints, sourceHint } from "./footer-hints.ts";
import {
  componentSummary,
  infoRows,
  marks,
  omissionRows,
  optionStatus,
  pageNote,
  pluginId,
  shownOffer,
  statusWords,
} from "./info-rows.ts";
import {
  afterDownload,
  applyWarning,
  chosenOptions,
  isInstallable,
  needsPartial,
  openingItem,
  partialRequest,
  selectedLabel,
  selectedRows,
} from "./install-form.ts";
import { type InstallOutcome, unavailableText } from "./install-outcome.ts";
import { autoupdateText, flipLabel, flipPlace } from "./market-autoupdate.ts";
import {
  bootstrap,
  isMarketCommand,
  type MarketCommand,
  type MarketRemove,
} from "./market-command.ts";
import {
  addCommand,
  type AddForm,
  addFormOf,
  flipButtons,
  marketFormCommand,
  flipForm,
  type FlipForm,
  type MarketForm,
  newAddForm,
  scopeForm,
} from "./market-forms.ts";
import { marketRemovalQuestion } from "./market-removal-text.ts";
import { clearQuestion, messagePage, messageRows, messagesIn, perWidth } from "./message-rows.ts";
import { noticeRows } from "./notice-rows.ts";
import { renewInspection, renewPages, withMembers, withoutMarket } from "./open-pages.ts";
import {
  closeHint,
  fetchEnd,
  progressAfter,
  stillRow,
  unfinishedAfter,
  type Work,
  words,
  workRow,
} from "./operation.ts";
import { PointerTracker } from "./pointer.ts";
import {
  chosenRemoval,
  allDataWarning,
  dataWarning,
  pruneWarning,
  removalDefaults,
  removalLabels,
  removalQuestion,
  type RemovalOptions,
} from "./removal-text.ts";
import {
  canRepeat,
  confirmedOffer,
  installScopes,
  isAdded,
  isBatch,
  isDependencyIn,
  isInBoth,
  isPending,
  isSameOffer,
  offerIn,
  resetRetryScopes,
  retryExtent,
  retryNotice,
  retrySelection,
  same,
  unreadMarket,
} from "./retry.ts";
import {
  afterInstall,
  afterRefresh,
  hiddenCount,
  isAddable,
  isChecked,
  membersOf,
  toggleCheck,
} from "./selection.ts";
import { isTypable, shownCommands, shownSource, shownText } from "./shown-command.ts";
import { tabAfter, tabs, tabStrip } from "./tab-strip.ts";
import { CutRing, SearchEditor, typedText } from "./text-editor.ts";
import { omissionLine, versionLine } from "./update-form.ts";
import {
  offsetAt,
  pageMove,
  rangeText,
  scrollGlyph,
  sheetPage,
  sheetStep,
  sheetView,
  thumbOf,
  windowOf,
} from "./viewport.ts";

import type { MarketRemovalPreview } from "../../orchestrators/marketplace/removal-plan.ts";
import type {
  FetchControl,
  FetchedSource,
  FetchProgress,
} from "../../orchestrators/plugin/fetch.ts";
import type { InstalledDependents } from "../../orchestrators/plugin/removal-preview.ts";
import type { RemovalExpectation } from "../../orchestrators/plugin/uninstall.ts";
import type { PendingReview } from "../../orchestrators/reconcile/types.ts";
import type { ResetReview } from "../../orchestrators/reset/reset.ts";
import type { Theme } from "../../platform/pi-api.ts";
import type {
  AutoapplyConfigFile,
  AutoapplyStatusSurface,
  PluginInfoRow,
} from "../../shared/notification-types.ts";
import type { narrowProbeError } from "../../shared/probe-classifiers.ts";
import type { Scope } from "../../shared/types.ts";
import type {
  BrowserList,
  FilterRow,
  Filters,
  ListEntry,
  MarketPage,
  ScopeChoice,
} from "./browser-list.ts";
import type {
  BrowserSession,
  ConfirmedOffer,
  Message,
  Selection,
  UpdateConsent,
} from "./browser-session.ts";
import type { DocumentLine } from "./browser-text.ts";
import type { BulkReport } from "./bulk-outcome.ts";
import type { ChangeOutcome } from "./change-outcome.ts";
import type { InspectedPlugin } from "./info-rows.ts";
import type { MarketEnd } from "./market-outcome.ts";
import type { ChangeProgress, FetchEnd, FetchReport } from "./operation.ts";
import type { OptionForm } from "./option-form.ts";
import type { Button, HitTarget } from "./pointer.ts";
import type { Checked, PluginName } from "./selection.ts";
import type { Tab } from "./tab-strip.ts";
import type { ListWindow, ScrollState, Sheet, SheetPlace } from "./viewport.ts";
import type { TuiMouseEvent, TuiMouseEventResult } from "@earendil-works/pi-tui";

export type PickerAction =
  | "install"
  | "uninstall"
  | "info"
  | "enable"
  | "disable"
  | "update"
  | "reinstall"
  | "fetch"
  | "prune";
export interface PluginSelection {
  readonly action: Exclude<PickerAction, "prune">;
  readonly plugin: string;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly local?: boolean;
  /** Consent to an install without what Pi leaves out (PBL-03). */
  readonly partial?: boolean;
  /** Whether a removal or a reinstall leaves the saved data (D-RG17-17). */
  readonly keepData?: boolean;
  /** Whether a removal also takes the dependencies that nothing needs after it. */
  readonly prune?: boolean;
  readonly dryRun?: undefined;
  readonly expectedRemoval?: RemovalExpectation;
}

/** A fetch of every plugin of a marketplace, of a scope, or of both scopes (PBC-05). */
export interface BulkFetch {
  readonly action: "fetch";
  readonly plugin?: undefined;
  readonly marketplace?: string | undefined;
  /** Without one, the fetch covers both scopes. */
  readonly scope?: Scope | undefined;
  readonly local?: undefined;
  readonly partial?: undefined;
  readonly keepData?: undefined;
  readonly prune?: undefined;
  readonly dryRun?: undefined;
  /** The only sources to fetch. A retry leaves out what is done (PBO-05). */
  readonly only?: readonly FetchedSource[] | undefined;
}
/** A change of every plugin of a marketplace, of a scope, or of both scopes, by one typed command. */
export interface BulkChange {
  readonly action: "update" | "reinstall" | "prune";
  readonly plugin?: undefined;
  readonly marketplace?: string | undefined;
  /** Without one, the command covers both scopes. */
  readonly scope?: Scope | undefined;
  /** Whether only the plugins that Local declares change. */
  readonly local?: boolean;
  /** Consent for every plugin to lose what Pi leaves out of its offered version. */
  readonly partial?: boolean;
  /** Only Force reinstall accepts omissions across a batch. The typed command has no such flag. */
  readonly forceReinstall?: boolean;
  /** Whether a reinstall leaves the saved data of its plugins (D-RG17-17). */
  readonly keepData?: boolean;
  readonly prune?: undefined;
  /** Whether a prune only names what it would take (PBL-09). */
  readonly dryRun?: boolean;
  /** The qualified keys that the last dry run showed in this scope. */
  readonly expectedOrphans?: ReadonlySet<string>;
  /** One command for each plugin that a new attempt still has to change (PBO-05). */
  readonly only?: readonly PluginChange[];
}
/** The install of the checked plugins, one typed command after the other (PBL-05). */
export interface BulkInstall {
  readonly action: "install";
  readonly plugin?: undefined;
  readonly marketplace?: undefined;
  readonly scope: Scope;
  readonly partial?: undefined;
  /** The plugins in the order of the run. */
  readonly installs: readonly MemberInstall[];
}
/** The install of one of several plugins, with what the user saw of it at the press. */
export interface MemberInstall {
  readonly command: PluginChange;
  readonly seen: ConfirmedOffer;
}
/** An operation on one plugin, which can change something. */
export interface PluginChange extends PluginSelection {
  readonly action: Exclude<PluginSelection["action"], "info">;
}
export type PickerResult = PluginSelection | BulkFetch | BulkChange;

/** How long a success stays without input. */
const NOTICE_MS = 10_000;
/** How long the result of a stopped batch waits for a read. */
const STOPPED_MS = 2000;
const layerLabels = {
  none: "",
  base: "",
  local: " (Local)",
  both: " (Base, Local)",
  // Local turns the plugin on or off against Base (TUI-S68).
  override: " (Local overrides Base)",
};
export interface PluginEntry {
  readonly name: string;
  readonly displayName: string | undefined;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly layer: keyof typeof layerLabels;
  readonly toggleLocal: boolean;
  readonly version: string | undefined;
  readonly description: string | undefined;
  readonly status: keyof typeof marks;
  readonly reasons?: readonly string[] | undefined;
  readonly installed: boolean;
  readonly configurable?: boolean;
  /** Whether its scope has it only because another plugin needs it. */
  readonly isDependency: boolean;
  /** Whether a fetch can get something that is not here yet (PBC-05). */
  readonly fetchable: boolean;
}
export interface MarketplaceEntry {
  readonly name: string;
  readonly scope: Scope;
  readonly layer: Exclude<keyof typeof layerLabels, "override">;
  /** For the screen. It hides a credential, so two sources can have one text. */
  readonly source: string;
  /** Tells one source from another. Nothing shows it. */
  readonly sourceKey: string;
  /** A private check against the option store's canonical source at listing time. */
  readonly ownsOptions?: (plugin: string, key: string) => boolean;
  /** The recorded spelling when a path still resolves to this record from here. */
  readonly addPathKey?: string;
  /** Only an undeclared marketplace with dependency records needs a retention preview. */
  readonly retentionKey?: string;
  readonly retention?: readonly string[];
  readonly declarationKeys?: {
    readonly base: string | undefined;
    readonly local: string | undefined;
  };
  readonly missingDownload?: boolean;
  readonly pluginCount: number | undefined;
  readonly unreadable?: ReturnType<typeof narrowProbeError>;
  readonly installedCount: number;
  /** Installed names for the marketplace page when its catalog supplied no plugin list. */
  readonly installedNames?: readonly string[];
  readonly autoupdateIn?: {
    readonly base?: boolean | undefined;
    readonly local?: boolean | undefined;
  };
  readonly plugins: readonly PluginEntry[];
}
/** The declarations that decide which autoupdate setting applies. */
export type RecordSettings = Pick<MarketplaceEntry, "name" | "layer" | "autoupdateIn">;

export interface BrowserResult {
  /** The records a marketplace command read for its result, also used to renew the browser. */
  readonly refreshed?: readonly MarketplaceEntry[] | undefined;
  readonly text: string;
  readonly info: PluginInfoRow | undefined;
  /** The plugins that need the one that was read. */
  readonly dependents?: InstalledDependents | undefined;
  /** What the marketplace of an installed plugin offers, as far as this machine knows it. */
  readonly offer?: PluginInfoRow | undefined;
  readonly success: boolean;
  readonly reload: boolean;
  /** The command left out content from this plugin or one of its dependencies. */
  readonly hasOmissions?: boolean;
  readonly notes?: readonly string[];
  readonly declaration?: "added" | "removed";
  /** Whether there was nothing to do, which `text` says and which is no error. */
  readonly unchanged?: boolean;
  /** Why the command failed. The browser names the operation itself. */
  readonly failure?: { readonly reason: string; readonly causes: readonly string[] };
  /** Whether a stop ended the fetch of one plugin. */
  readonly canceled?: boolean;
  /** How an install ended, as far as its row says it. */
  readonly outcome?: InstallOutcome | undefined;
  /** How a change of an installed plugin ended, when that has words of its own. */
  readonly change?: ChangeOutcome;
  /** Why the target scope refused the plugin, before any command ran. */
  readonly problem?: "unreadable" | "installed" | "changed";
  /** How a fetch of several plugins ended. The browser finds the words. */
  readonly report?: FetchReport | undefined;
  /** How a change of several plugins ended. The browser finds the words. */
  readonly bulk?: BulkReport | undefined;
  /** How a command about marketplaces ended, in words. */
  readonly market?: MarketEnd | undefined;
  /** The command that ran, when it is not the one that the user submitted. */
  readonly ran?: PluginChange | BulkInstall | MarketCommand;
}

/** A declaration that turns a plugin off before a manual install. */
export interface ApplyConflict {
  readonly key: string;
  readonly layer: "Base" | "Local";
}

/** The source may belong to User even when Project owns the new installation. */
export interface OfferCheck {
  readonly disablingLayer?: ApplyConflict["layer"] | undefined;
  readonly kind?: undefined;
  readonly target: Scope;
  readonly source: MarketplaceEntry;
  readonly confirmed?: PluginInfoRow;
  /**
   * The enabled dependency of the target scope that the command makes explicit. That
   * changes no file, so the command must not run when the scope has no such dependency
   * any more. It would install an offer that nobody read.
   */
  readonly promoted?: PluginEntry;
  /** Whether the same batch already ran an install, which can have added or declared this source. */
  readonly isAdded?: boolean;
}
/**
 * PBL-07: a read of a plugin with it also reads the offer of the marketplace that an
 * installed plugin comes from, beside the facts of the record. That read uses no network
 * and refuses no record. An update has the offer that its form showed.
 */
export interface UpdateCheck {
  readonly kind: "update";
  readonly shownOffer?: UpdateConsent | undefined;
}

/** What a change of several plugins does while it runs. Nothing can stop it. */
export interface BulkCheck {
  readonly kind: "bulk";
  readonly onProgress: (event: ChangeProgress) => void;
}

type OptionPage = Pick<OptionForm, "render" | "handleInput" | "dispose" | "invalidate">;
type OptionTarget = Parameters<PluginBrowserOptions["configure"]>[0];
type OptionOrigin = Parameters<PluginBrowserOptions["configure"]>[1];

export interface AutoapplySettings extends AutoapplyStatusSurface {
  readonly trusted: boolean;
}

/** One read of a scope. Only actionable work carries permission to apply it. */
export interface PendingScope {
  readonly scope: Scope;
  readonly rows: readonly string[];
  readonly review: PendingReview | undefined;
}

/** A scoped operation can complete some work before reporting an error. */
export interface ScopedResult {
  readonly success?: string;
  readonly lines: readonly string[];
  readonly isError: boolean;
  readonly warning?: boolean;
  readonly failure?: string | undefined;
  readonly remaining?: readonly Scope[];
  readonly reload: boolean;
}

export interface PluginBrowserOptions {
  readonly resetHint: () => Promise<string>;
  readonly reviewReset: (args: string) => Promise<ResetReview | string>;
  readonly confirmReset: (args: string, review: ResetReview) => Promise<ScopedResult>;
  readonly reviewImport: (scopes: readonly Scope[]) => Promise<readonly Scope[] | undefined>;
  readonly importSettings: (scope: ScopeChoice, retry: boolean) => Promise<ScopedResult>;
  readonly readPending: () => Promise<readonly PendingScope[]>;
  readonly applyPending: (
    scopes: ReadonlyMap<Scope, PendingReview>,
    args: string,
  ) => Promise<ScopedResult>;
  readonly readAutoapply: () => Promise<AutoapplySettings | string>;
  readonly changeAutoapply: (args: string) => Promise<string | undefined>;
  /** Edits only the selected installation. Values stay inside the private form. */
  readonly configure: (
    target: Extract<Message["selection"], { action: "configure" }>,
    origin: "manual" | "install" | "enable",
    mount: (
      create: (
        tui: PluginBrowserOptions["tui"],
        theme: PluginBrowserOptions["theme"],
        close: () => void,
      ) => Pick<OptionForm, "render" | "handleInput" | "dispose" | "invalidate">,
    ) => Promise<void>,
    source: MarketplaceEntry,
  ) => Promise<{ text: string; reload: boolean; success: boolean } | undefined>;
  readonly tui: {
    readonly terminal: { readonly rows: number; readonly columns: number };
    requestRender(): void;
  };
  readonly theme: Pick<Theme, "fg" | "inverse" | "bold">;
  readonly marketplaces: readonly MarketplaceEntry[];
  readonly refresh: () => Promise<readonly MarketplaceEntry[]>;
  readonly previewInstall: (
    scope: Scope,
    commands: readonly PluginChange[],
  ) => Promise<readonly ApplyConflict[]>;
  readonly previewRemoval: (command: MarketRemove) => Promise<MarketRemovalPreview>;
  /** Runs a command. A fetch gets a control, which nothing else may have (PBO-03). */
  readonly perform: (
    selection: PickerResult | MarketCommand,
    check?: OfferCheck | UpdateCheck | BulkCheck,
    control?: FetchControl,
  ) => Promise<BrowserResult>;
  readonly session: BrowserSession;
  /** Closes the view. Its owner reloads Pi after the last operation ended. */
  readonly exit: (next?: "reload") => void;
}

/** What the browser submits for an operation. */
export type Command =
  (PickerResult & { readonly action: Exclude<PickerAction, "info"> }) | BulkInstall | MarketCommand;
/** An operation that the page of a plugin has. */
type Operation = Exclude<Command["action"], "prune" | MarketCommand["action"]>;
type TypedCommand = Exclude<Command, BulkInstall>;
type Subject = Pick<Work, "target" | "place" | "from">;
/** How an operation ended. */
export interface Outcome
  extends
    Omit<BrowserResult, "info" | "dependents" | "offer">,
    Partial<Pick<Message, "unfinished" | "needing" | "confirmed" | "shownOffer">> {
  /** What a failed read printed, for the page of the message. No command ran after it. */
  readonly details?: readonly string[];
  /** How an install of several plugins ended, in words. */
  readonly end?: FetchEnd;
  /** The plugins of an install of several ones that are no longer checked after it. */
  readonly unchecked?: readonly PluginName[];
  /** The plugins that an install of several ones installed. */
  readonly installed?: readonly PluginName[];
}
/** An operation that ended, for the browser that shows its result. */
export interface EndedOperation {
  /** Only a submission from a plugin detail can ask about its options. */
  readonly origin?:
    { readonly action: "install" | "enable"; readonly source: MarketplaceEntry } | undefined;
  readonly command: Command;
  readonly work: Work;
  readonly outcome: Outcome;
  readonly message: Message;
}
interface Detail extends InspectedPlugin {
  readonly kind: "detail";
}
interface Removal {
  readonly kind: "remove";
  readonly expectedRemoval: RemovalExpectation;
}
type Form = RemovalOptions & {
  readonly operation: Operation;
  readonly retryReinstall?: "single" | "bulk";
  readonly detail: Detail;
  readonly scopes: readonly Scope[];
  scope: Scope;
  local: boolean;
} & ({ readonly kind: "form" } | Removal);
/** The form of the checked plugins. The lists and the checks say which these are (TUI-S45). */
interface BatchForm {
  readonly kind: "batch";
  /** The marketplace whose page opened the form. Only its own plugins are in it. */
  readonly market: MarketplaceEntry | undefined;
  readonly scope: Scope;
  local: boolean;
  /** What the only checked plugin offers. */
  readonly offer?: Detail | undefined;
}
/** The list of the plugins that a form of the checked ones installs (PBL-05). */
interface MembersPage extends Pick<BatchForm, "market"> {
  readonly kind: "members";
  /** Its scope is the one that the list and its pages show. */
  readonly form: BatchForm;
}
/** A form that shows the offer of one plugin. */
type OfferForm =
  Extract<Form, { readonly kind: "form" }> | (BatchForm & { readonly offer: Detail });
/** What the form of an operation can choose. */
interface Choices {
  readonly scopes: readonly Scope[];
  readonly scope: Scope;
  /** The configuration that counts, and whether the user can choose the other one. */
  readonly local: boolean;
  readonly hasLayers: boolean;
}
/** Operations on several records and their scope menus. */
interface BulkPage {
  readonly kind: "actions" | "scopes" | "market-actions" | "market-scopes" | "import";
}
/** The form of a command on several plugins: those of a marketplace, or those of the scope that runs it. */
interface ChangePage {
  scope: (typeof scopeChoices)[number];
  readonly kind: "change";
  readonly operation: Exclude<BulkChange["action"], "prune">;
  readonly retry?: BulkChange;
  readonly market: MarketplaceEntry | undefined;
  local: boolean;
  keepData: boolean;
}
/** The form of a prune, which always works on one scope and on both of its configurations (PBL-09). */
interface PrunePage {
  readonly kind: "prune";
  scope: Scope;
  dryRun: boolean;
}
/** The page that adds the official marketplace. It holds no record, so no refresh ends it. */
interface BootstrapPage {
  readonly kind: "bootstrap";
}
/** The form that adds a marketplace. Its first item is the source, which is a field. */
interface AddPage extends AddForm {
  readonly kind: "add";
}
/** The Info of a plugin or a marketplace. Each frame takes its text from the record. */
interface InfoPage {
  readonly kind: "info";
  readonly of: Detail | MarketPage;
}
/** The question before Clear removes every message. */
interface Clearing {
  readonly kind: "clear";
}
interface RemoveQuestion {
  readonly kind: "market-remove";
  readonly command: MarketRemove;
  readonly preview: MarketRemovalPreview;
}
interface ResetMenu {
  readonly kind: "reset";
  keepData: boolean;
  hint?: string;
}

interface ResetQuestion {
  readonly kind: "reset-review";
  readonly review: ResetReview;
  readonly recovery?: true;
  readonly before: readonly Message[];
}

function resetScopeNames(review: ResetReview): string {
  return review.targets.map(({ scope }) => caption(scope)).join(" and ");
}

function resetArgs(scope: ScopeChoice, keepData: boolean): string {
  return [scope === "all" ? "" : "--scope " + scope, keepData ? RESET_KEEP_DATA_FLAG : ""]
    .filter(Boolean)
    .join(" ");
}

function resetLines(review: ResetReview): string[] {
  const { targets, keepData } = review;
  const lines = [
    (targets.length === 1 ? "Scope: " : "Scopes: ") + resetScopeNames(review),
    keepData ? "Keep saved plugin data." : "Delete saved plugin data before rebuilding.",
  ];
  lines.push(...resetTargets(targets));
  if (!targets.some((target) => target.summary)) {
    return lines;
  }

  lines.push(
    "Remove generated plugin state and rebuild from the existing configuration. Keep plugin and marketplace declarations.",
  );
  if (targets.some((target) => target.summary?.plugins.length)) {
    lines.push("Reload after recovery to activate the rebuilt artifacts.");
  }

  lines.push(
    "Keep saved options and shared data (_shared).",
    keepData
      ? "Keep data for unrecorded installations too."
      : "Delete all other data, including entries without an installation.",
  );
  for (const { scope, summary } of targets) {
    if (summary) {
      lines.push(...resetDetails(scope, summary, keepData));
    }
  }

  return lines;
}

function resetTargets(targets: ResetReview["targets"]): string[] {
  const lines: string[] = [];
  for (const { scope, summary, refusedFile } of targets) {
    if (!summary) {
      const file = refusedFile ?? "its configuration and state.json";
      lines.push(caption(scope) + " excluded. Check " + file + ".");
      continue;
    }

    for (const plugin of summary.plugins) {
      const disabled = plugin.enabled ? "" : " (disabled)";
      lines.push("  Rebuild " + shownText(plugin.id) + " [" + scope + "]" + disabled);
    }
  }

  return lines;
}

function resetDetails(
  scope: Scope,
  summary: NonNullable<ResetReview["targets"][number]["summary"]>,
  keepData: boolean,
): string[] {
  const entries = String(summary.data) + (summary.data === 1 ? " data entry" : " data entries");
  const markets = summary.marketplaces.map(shownText).join(", ") || "none";
  const lines = [
    caption(scope) +
      ": " +
      (keepData ? "data kept" : entries) +
      ". Rebuild marketplaces: " +
      markets +
      ".",
  ];
  if (summary.writesBase) {
    lines.push("Restore missing claude-plugins.json from installed records.");
  }

  if (summary.installed.length) {
    const installed = summary.installed.map(
      ({ id, version, enabled }) =>
        shownText(id) + (version ? " " + shownText(version) : "") + (enabled ? "" : " (disabled)"),
    );
    lines.push("Installed: " + installed.join(", ") + ".");
  }

  if (summary.agents || summary.workflows || summary.servers) {
    lines.push(
      `Remove owned agents: ${summary.agents}, workflows: ${summary.workflows}, MCP servers: ${summary.servers}.`,
    );
  }

  if (summary.keptWorkflows.length) {
    lines.push("Keep workflows: " + summary.keptWorkflows.map(shownText).join(", ") + ".");
  }

  return lines;
}

interface ApplyWarning {
  readonly kind: "apply-warning";
  readonly lines: readonly string[];
  readonly install: () => void;
}
interface AutoapplyPage {
  readonly kind: "autoapply";
  scope: Scope;
  local: boolean;
}

type Page =
  | ResetMenu
  | ResetQuestion
  | AutoapplyPage
  | ApplyWarning
  | RemoveQuestion
  | { kind: "root" }
  | { kind: "help"; previous?: Sheet }
  | { kind: "command-help"; verb: CatalogVerb }
  | { kind: "filters" }
  | MarketPage
  | MarketForm
  | FlipForm
  | { readonly kind: "catalog"; readonly market: MarketplaceEntry; query: string }
  | Detail
  | Form
  | BatchForm
  | MembersPage
  | { readonly kind: "message"; readonly message: Message }
  | Clearing
  | BulkPage
  | ChangePage
  | PrunePage
  | BootstrapPage
  | AddPage
  | InfoPage
  /** A text that stays as it was read. */
  | { kind: "document"; lines: DocumentLine[]; inspecting?: PluginEntry };
/** The pages that run a command from their items. None of these does anything while one runs. */
const formKinds = [
  "market-form",
  "market-remove",
  "market-flips",
  "change",
  "prune",
  "bootstrap",
  "add",
  "form",
  "batch",
  "remove",
] as const;
type FormPage = Extract<Page, { readonly kind: (typeof formKinds)[number] }>;
type ListRecord = PluginEntry | MarketPage | FilterRow | Message;
interface Position {
  page: Page;
  cursor: number;
  offset: number;
  /** The focused entry of a list, found again in `shown` when the list changes. */
  id: string | undefined;
  /** A focus change while loading another scope replaces the original action, even on a return to Info. */
  pendingAction?: string | undefined;
  shown: readonly ListEntry<ListRecord>[];
  /** Whether each entry of `shown` takes two rows. */
  tall: boolean;
}
interface Item {
  readonly label: string;
  /** Finds the item again when its label counts something. */
  readonly id?: string;
  /** Does what Enter does. With two options, it takes the other one. */
  readonly run: (choiceIndex?: number) => void;
  readonly options?: readonly { readonly name: string; readonly selected: boolean }[];
  /** Whether the box before the label has its mark. Without one, the item has no box. */
  readonly checked?: boolean;
  /** Says what the item does, on a row below it. */
  readonly note?: string;
  /** What Enter does, for the hint, when it does more than select. */
  readonly use?: string;
}
/** Whether another key than Enter changes an item. */
function takesKey({ options, checked }: Item, key: string, horizontal: boolean): boolean {
  return options ? horizontal || key === "space" : checked !== undefined && key === "space";
}

/** Names the keys of an item. */
function itemHint(
  { id, options, checked, use = "select" }: Item,
  arrows: string,
  scrolling: boolean,
  count: number,
): string {
  if (id === "apply") {
    if (scrolling) {
      return "↑ ↓ scroll · Enter apply";
    }

    return count === 1 ? "Enter apply" : "↑ ↓ navigate · Enter apply";
  }

  if (options) {
    return arrows + " · ← → choose · Space/Enter next";
  }

  return arrows + (checked === undefined ? " · Enter " + use : " · Space toggle");
}

/** A drawn row with its targets. Its place on the screen follows when the frame is complete. */
interface Row {
  readonly text: string;
  readonly targets?: readonly Omit<HitTarget, "y">[];
  /** Whether the row ends in a cell of the scrollbar. */
  readonly bar?: boolean;
}
type Line = string | Row;
/** A control above the list. Its key works on the list and in the search field (TUI-S32). */
interface Control {
  readonly pieces: readonly (string | Button)[];
  readonly key: string;
  readonly run: () => void;
}
const updateLabel = "Update now";
/** The actions on the page of a plugin that keep the marker after they succeeded. */
const resultLabels = new Map<Command["action"], string>([
  ["fetch", "Fetch"],
  ["update", updateLabel],
  ["reinstall", "Reinstall"],
]);
const scopeChoices = ["all", "project", "user"] as const;
const documentTitles = { document: "Info", info: "Info", "command-help": "Command help" };

function isDocument(page: Page): page is Extract<Page, { kind: keyof typeof documentTitles }> {
  return Object.hasOwn(documentTitles, page.kind);
}

const bulkTitles: Record<BulkPage["kind"] | FlipForm["kind"] | ResetMenu["kind"], string> = {
  reset: "Reset",
  import: "Import",
  "market-flips": "Autoupdate",
  actions: "Plugin actions",
  scopes: "Fetch plugins",
  "market-actions": "Marketplace actions",
  "market-scopes": "Update marketplaces",
};

function isBulkPage(page: Page): page is BulkPage | FlipForm | ResetMenu {
  return Object.hasOwn(bulkTitles, page.kind);
}

const pageSteps: Record<string, 1 | -1> = { pageDown: 1, pageUp: -1 };
const tabSteps: Record<string, 1 | -1> = { right: 1, tab: 1, left: -1, "shift+tab": -1 };
const sourceExamples = "owner/repo, Git URL, catalog URL or local path";
/** The question for a source. It is no result, so Messages does not get it. */
const sourceRequired = "Enter a marketplace source.";
const logo = ["⡏⠉⣉⣉⣉⣉⣉⢹", "⡇⠶⢿⡾⢷⡿⠉⢸", "⣇⣀⣘⣃⣘⣃⣀⣸"];
const scopeNames = { project: "Project (this repository)", user: "User (all projects)" };
const nouns: Record<Tab, string> = {
  Browse: "plugins",
  Installed: "installed plugins",
  Marketplaces: "marketplaces",
  Pending: "changes",
  Messages: "messages",
  Settings: "settings",
};

function autoapplyLayer({ file }: AutoapplyConfigFile): string {
  return file === "claude-plugins.local.json" ? "Local" : "Base";
}

function autoapplySummary({ enabled, source }: AutoapplySettings): string {
  const winner = source ? "[" + source.scope + "] " + autoapplyLayer(source) : "default";
  return "Effective: " + (enabled ? "On" : "Off") + " · " + winner;
}

function autoapplyValue(settings: AutoapplySettings, scope: Scope, local: boolean) {
  const file = local ? "claude-plugins.local.json" : "claude-plugins.json";
  const entry = settings.files.find((item) => item.scope === scope && item.file === file);
  assert.ok(entry);
  return entry.value;
}

type AutoapplyChange = Extract<Message["selection"], { action: "autoapply" }>;

function autoapplyNotice(
  { scope, local, value }: AutoapplyChange,
  { source, enabled, trusted }: AutoapplySettings,
): string {
  const where = caption(scope) + " scope (" + (local ? "Local" : "Base") + ").";
  if (value === "inherit") {
    return "Set Autoapply to Inherit in " + where;
  }

  const message = "Turned Autoapply " + value + " in " + where;
  if (scope === "project" && !trusted) {
    return message + " Pi ignores untrusted project settings.";
  }

  if (source && enabled !== (value === "on")) {
    const winner = source.scope === scope ? "" : caption(source.scope) + " scope ";
    return (
      message + " " + winner + autoapplyLayer(source) + " keeps it " + (enabled ? "on." : "off.")
    );
  }

  return message;
}

function at<T>(items: readonly T[], index: number): T {
  const item = items.at(index);
  assert.ok(item !== undefined, "expected a visible entry at index " + String(index));
  return item;
}

function keyFor<A extends PickerAction>(plugin: PluginEntry, action: A) {
  return { action, plugin: plugin.name, marketplace: plugin.marketplace, scope: plugin.scope };
}

const updateCheck: UpdateCheck = { kind: "update" };
/** The states of an installed plugin whose offer can have something else to say. */
const movable = new Set<PluginEntry["status"]>([
  "upgradable",
  "partially-upgradable",
  "partially-installed",
]);

/** What a read of a plugin asks for beside its own facts. */
function updateCheckOf({ status }: PluginEntry): UpdateCheck | undefined {
  return movable.has(status) ? updateCheck : undefined;
}

function isForm(page: Page): page is FormPage {
  return (formKinds as readonly string[]).includes(page.kind);
}

function isMoveForm(page: Page): page is Form & { readonly operation: "update" | "reinstall" } {
  return page.kind === "form" && isMove(page.operation);
}

/** Whether an operation takes the offered version of an installed plugin. */
function isMove(operation: Operation): boolean {
  return operation === "update" || operation === "reinstall";
}

function initialLocal(plugin: PluginEntry, operation: Operation): boolean {
  if (operation === "enable" || operation === "disable") {
    return plugin.toggleLocal;
  }

  return (operation === "uninstall" || isMove(operation)) && plugin.layer === "local";
}

/** Ends when a stopped batch waits no longer for a read. */
function stopLimit(): Promise<undefined> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(undefined);
    }, STOPPED_MS).unref();
  });
}

/** The plugin that the install of one put into its scope. */
function takenByOne(command: Command, { success }: Outcome): readonly PluginName[] {
  const { action, plugin, marketplace } = command;
  return action === "install" && success && plugin !== undefined
    ? [{ name: plugin, marketplace }]
    : [];
}

/** Whether an install found that nobody can install the plugin. */
function isBarred({ outcome }: Outcome): boolean {
  return outcome?.kind === "unavailable";
}

/** Whether an install would leave something out that the user did not consent to. */
function lacksConsent({ outcome }: Outcome): boolean {
  return outcome?.kind === "needs-partial";
}

/** Whether a removal stopped because more would go than its question named (PBL-08). */
function isOutdated({ change }: Outcome): boolean {
  return change?.kind === "changed";
}

/** Whether Local decides against the change of Base that the form asked for. */
function isOverridden({ change }: Outcome): boolean {
  return change?.kind === "overridden";
}

/** Whether an update or reinstall stopped because the form left out an omission. */
function isUnshown({ change }: Outcome): boolean {
  return change?.kind === "offer-changed";
}

/** Whether an update stopped for a consent that its form did not get (PBL-07). */
function isUnagreed(outcome: Outcome): boolean {
  return isUnshown(outcome) || outcome.change?.kind === "needs-partial";
}

/** Whether the same form can still make the change, with another choice or a new offer. */
function asksForChoice(outcome: Outcome): boolean {
  return isOverridden(outcome) || isUnagreed(outcome);
}

/** The first line of a result. */
function summaryOf({ action, partial }: Command, target: string, outcome: Outcome): string {
  const { success, failure, canceled, text, change } = outcome;
  if (lacksConsent(outcome)) {
    return partialRequest(target, partial === true);
  }

  if (isBarred(outcome)) {
    return text;
  }

  if (success) {
    const isMoved = change?.kind === "updated" || change?.kind === "reinstalled";
    const step = isMoved ? versionStep(change) : "";
    return words[action].done + " " + target + step + ".";
  }

  if (canceled) {
    return caption(action) + " canceled for " + target + ".";
  }

  return failure ? caption(action) + " failed for " + target + ": " + failure.reason + "." : text;
}

/** How an operation ended, before its texts are safe to show. */
function endOf(command: Command, target: string, outcome: Outcome): FetchEnd {
  const { report, bulk, success, declaration, unchanged, failure, details } = outcome;
  const { end = outcome.market } = outcome;
  if (end) {
    return end;
  }

  const market = command.marketplace === undefined ? "" : target;
  if (report) {
    return fetchEnd(report, market);
  }

  if (bulk && isBulkChange(command)) {
    if (
      command.action === "prune" &&
      bulk.members.some(({ reasons }) => reasons.includes("concurrently updated"))
    ) {
      return {
        text: "More dependencies are unused. Run Dry run again.",
        causes: [],
        isError: true,
      };
    }

    return bulkText(bulk, command, market);
  }

  return {
    text: summaryOf(command, target, outcome),
    causes: details ?? failure?.causes ?? [],
    isError: !success && declaration !== "added" && unchanged !== true,
  };
}

function countOf({ length }: readonly unknown[]): string {
  return String(length) + (length === 1 ? " plugin" : " plugins");
}

/** A normal bulk action must skip even an upgrade that repeats a previous omission. */
export function bulkConsent(selection: BulkChange): UpdateConsent {
  return selection.partial || selection.forceReinstall ? "any" : {};
}

function isBulkChange(command: Message["selection"]): command is BulkChange {
  const { action, plugin } = command;
  return (
    plugin === undefined && (action === "update" || action === "reinstall" || action === "prune")
  );
}

/** What a retry needs of a command. The preview of a removal is not part of it. */
function selectionOf(command: Command, market?: MarketEnd): Selection {
  if (market?.retry) {
    return { action: "marketplace update", only: market.retry };
  }

  if (command.plugin === undefined) {
    return market?.retryFlip ?? command;
  }

  const { action, plugin, marketplace, scope, local = false } = command;
  const { partial = false, keepData = false, prune = false } = command;
  const chosen = {
    ...chosenOptions({ partial }),
    ...chosenRemoval({ keepData, prune, retainedBy: null }),
  };
  return { action, plugin, marketplace, scope, local, ...chosen };
}

/** The scopes that an operation can change. */
function scopesOf(command: Command): readonly Scope[] {
  if (command.scope) {
    return [command.scope];
  }

  const both = ["project", "user"] as const;
  const only =
    isBulkChange(command) || command.action === "marketplace update" ? command.only : undefined;
  return only ? both.filter((scope) => only.some((change) => change.scope === scope)) : both;
}

/** Whether the same command can still do what it failed to do (PBO-05). */
function isRepeatable(command: Command, outcome: Outcome): boolean {
  if (outcome.market) {
    return outcome.market.mayRetry;
  }

  return (
    !isBarred(outcome) &&
    !lacksConsent(outcome) &&
    canRepeat(outcome.change) &&
    outcome.declaration !== "removed" &&
    (!outcome.end || !!outcome.unfinished?.length) &&
    isTypable(command)
  );
}

/** The scopes that have a source to fetch (PBC-05). */
function sourceScopes(markets: readonly MarketplaceEntry[]): readonly Scope[] {
  return (["project", "user"] as const).filter((scope) =>
    markets.some((m) => m.scope === scope && m.plugins.some((p) => p.fetchable)),
  );
}

function removalPreview({ detail, scope, local, ...options }: Form): RemovalExpectation {
  const { name, marketplace, layer } = detail.plugin;
  const other = local ? "base" : "local";
  const isKept = isInBoth(detail.plugin);
  const prune = !isKept && options.prune;
  const { dependents } = detail;
  const known = dependents?.kind === "known" && !isKept ? dependents : undefined;
  const pruned = prune && known ? known.pruned : [];
  const remaining = known?.plugins.filter(({ key }) => !pruned.includes(key));
  return {
    plugin: name,
    marketplace,
    scope,
    local,
    declared: layer !== "none",
    retainedBy: isKept ? other : null,
    keepData: isKept || options.keepData,
    prune,
    pruned,
    ...(remaining?.length && { dependents: remaining }),
  };
}

/** The question before a removal, with what it would do now. */
function removalPage(form: Form): Page {
  return { ...form, kind: "remove", expectedRemoval: removalPreview(form) };
}

function boxOf(checked: boolean): string {
  return checked ? "[x] " : "[ ] ";
}

/** Gives the box of a row a target of its own, which needs no second click (TUI-S35). */
function boxed({ text, targets = [] }: Row, part: string, run: () => void): Row {
  return { text, targets: [{ x: 4, width: 3, part, run }, ...targets] };
}

/** An item with a box for each option that the user can turn on and off. */
function boxItems<Name extends string>(
  names: readonly Name[],
  labels: Readonly<Record<Name, string>>,
  options: Record<Name, boolean>,
): Item[] {
  return names.map((name) => ({
    label: labels[name],
    checked: options[name],
    run: () => {
      options[name] = !options[name];
    },
  }));
}

/** How the marker finds an item again after the lists changed. */
function idOf(item: Item | undefined): string | undefined {
  return item?.id ?? item?.label;
}

function hasOffer(page: Page): page is OfferForm {
  return page.kind === "form" || (page.kind === "batch" && page.offer !== undefined);
}

function offerOf(form: OfferForm): Detail {
  return form.kind === "form" ? form.detail : form.offer;
}

function withOffer(form: OfferForm | BatchForm, detail: Detail): OfferForm {
  return form.kind === "form" ? { ...form, detail } : { ...form, offer: detail };
}

function choice(name: string, selected: boolean): string {
  return (selected ? "(x) " : "( ) ") + name;
}

function textOf(line: Line): string {
  return typeof line === "string" ? line : line.text;
}

/** Joins the pieces of a row. A button takes the cells of its own text. */
function rowOf(...pieces: readonly (string | Button)[]): Row {
  const targets: Omit<HitTarget, "y">[] = [];
  let text = "";
  for (const piece of pieces) {
    if (typeof piece === "string") {
      text += piece;
    } else {
      targets.push({
        x: visibleWidth(text),
        width: visibleWidth(piece.text),
        run: piece.run,
      });
      text += piece.text;
    }
  }

  return { text, targets };
}

/** `box` stands before the mark of the plugin. A row without a box keeps its columns free. */
function labelFor(p: PluginEntry, width: number, box: string, showMarket: boolean) {
  const head = box + marks[p.status] + " ";
  const room = width - 9;
  const scope = "  [" + p.scope + "]";
  const raw = clean(p.displayName ?? p.name);
  const market = clean(p.marketplace);
  const space = room - visibleWidth(head + raw + "  @" + scope);
  const limit = room - visibleWidth(head + scope + "  @") - 4;
  const marketWidth = space >= 8 ? space : limit;
  const tail = showMarket ? "  @" + cut(market, marketWidth) + scope : scope;
  const word = " (" + p.status + ")";
  const show = width >= 80 && visibleWidth(head + raw + word + tail) <= room;
  return {
    head,
    name: cut(raw, room - visibleWidth(head + tail)),
    suffix: (show ? word : "") + tail,
  };
}

function marketFormLabel(action: MarketForm["action"]): string {
  return action === "marketplace remove" ? "Remove marketplace" : flipLabel(action);
}

function marketTitle({ name, scope, layer }: MarketplaceEntry): string {
  return clean(name) + " [" + scope + "]" + layerLabels[layer];
}

function retentionLines(preview: MarketRemovalPreview, market: MarketplaceEntry): string[] {
  if (preview.kind === "blocked") {
    return [
      preview.declarer
        ? "Cannot read the dependencies of " + clean(preview.declarer) + "."
        : "Cannot read the records for this marketplace.",
    ];
  }

  if (!preview.undeclared || preview.sourceKey !== market.retentionKey) {
    return ["The marketplace changed. Reopen the browser."];
  }

  return preview.kept.flatMap(({ key, neededBy }) =>
    neededBy.map((holder) => "Kept because " + clean(holder) + " needs " + clean(key) + "."),
  );
}

function longRetention({ retention = [] }: MarketplaceEntry, width: number): boolean {
  return retention.some((line) => visibleWidth(line) > width - 5);
}

function marketWarnings(market: MarketplaceEntry, width = Infinity, room = Infinity): string[] {
  const { layer, unreadable, retention = [] } = market;
  const lines = unreadable ? ["⊘ Catalog cannot be read: " + unreadable + "."] : [];
  if (layer !== "none") {
    return lines;
  }

  if (longRetention(market, width) || lines.length + retention.length + 1 > room) {
    lines.push("Undeclared. See Info for dependencies.");
  } else {
    lines.push("No configuration declares this marketplace.", ...retention);
  }

  return lines;
}

function infoLines({ of }: InfoPage): DocumentLine[] {
  return of.kind === "detail"
    ? infoRows(of, "info")
    : [
        marketTitle(of.market),
        "Source: " + of.market.source,
        "Autoupdate:  " + autoupdateText(of.market),
        ...marketWarnings(of.market),
      ];
}

/** The keys of a question. One answer alone leaves nothing to choose. */
function questionKeys(answers: number): string[] {
  return answers > 1 ? ["Tab/←→ choose", "Enter select"] : ["Enter select"];
}

type Question = Extract<Page, Removal | Clearing | RemoveQuestion | ApplyWarning | ResetQuestion>;

/** Whether a page asks for confirmation. Its first button is Cancel (TUI-S44). */
function isQuestion(page: Page): page is Question {
  return (
    page.kind === "remove" ||
    page.kind === "clear" ||
    page.kind === "market-remove" ||
    page.kind === "reset-review" ||
    page.kind === "apply-warning"
  );
}

function questionTitle(page: Question): string {
  switch (page.kind) {
    case "reset-review":
      return "Reset " + resetScopeNames(page.review) + "?";
    case "apply-warning":
      return "Install anyway?";
    case "remove":
      return "Uninstall " + clean(page.detail.plugin.name) + "?";
    case "market-remove":
      return "Remove marketplace " + clean(page.command.marketplace) + "?";
    case "clear":
      return "Clear all messages?";
  }
}

function newPosition(page: Page, cursor = 0): Position {
  return { page, cursor, offset: 0, id: undefined, shown: [], tall: false };
}

/**
 * TUI-S46: where the marker goes in a changed list. It follows its entry, or the
 * next one that stayed, or the last one before it. A new search has no entry.
 */
function successorOf(
  { id, cursor, shown }: Position,
  entries: readonly ListEntry<ListRecord>[],
): number {
  const indexes = new Map(entries.map((entry, index) => [entry.id, index]));
  const index = id === undefined ? undefined : indexes.get(id);
  if (id === undefined || index !== undefined) {
    return index ?? cursor;
  }

  const later = shown.slice(cursor);
  const earlier = shown.slice(0, cursor).reverse();
  const stayed = [...later, ...earlier].find((entry) => indexes.has(entry.id));
  return (stayed && indexes.get(stayed.id)) ?? cursor;
}

/** What the marker stands on. A list can shift below it, so an entry counts by its id. */
function markOf({ id, cursor }: Position): string | number {
  return id ?? cursor;
}

/** The checked plugins as the scope of their form offers them. An id names no scope. */
function memberEntries(
  markets: readonly MarketplaceEntry[],
  members: readonly PluginEntry[],
  scope: Scope,
): readonly ListEntry<PluginEntry>[] {
  return members.map((member) => ({
    id: JSON.stringify([member.marketplace, member.name]),
    record: offerIn(markets, member, scope) ?? member,
    tall: false,
  }));
}

/** The marketplace whose plugins a list shows, or nothing for a list of all. */
function marketOf(page: Page): MarketplaceEntry | undefined {
  return page.kind === "catalog" ? page.market : undefined;
}

function isMarket(record: ListRecord): record is MarketPage {
  return "kind" in record && record.kind === "market";
}

function isFilter(record: ListRecord): record is FilterRow {
  return "kind" in record && record.kind === "filter";
}

function isPlugin(record: ListRecord): record is PluginEntry {
  return "toggleLocal" in record;
}

function isMessage(record: ListRecord): record is Message {
  return "commands" in record;
}

/** The control callbacks hold raw scoped records, never labels recovered from cells. */
export class PluginBrowser {
  readonly capturesViewportInput = true;
  private readonly options: PluginBrowserOptions;
  private markets: readonly MarketplaceEntry[];
  private lists: BrowserList;
  private position = newPosition({ kind: "root" });
  private readonly stack: Position[] = [];
  private tab: Tab = "Browse";
  /** The search of each tab. */
  private readonly queries: Record<Tab, string> = {
    Browse: "",
    Installed: "",
    Marketplaces: "",
    Pending: "",
    Messages: "",
    Settings: "",
  };
  private readonly scopes: Record<Tab, ScopeChoice> = {
    Browse: "all",
    Installed: "all",
    Marketplaces: "all",
    Pending: "all",
    Messages: "all",
    Settings: "all",
  };
  private filters: Filters = firstFilters;
  /** What the user checked in this browser. It ends with the browser (TUI-S45). */
  private checked: Checked = new Set();
  private readonly membersOf = keepLast(membersOf);
  private readonly memberEntries = keepLast(memberEntries);
  private readonly selectedRows = perWidth((plugin: PluginEntry, width) =>
    selectedRows(
      marks[plugin.status] + " " + pluginId(plugin),
      clean(plugin.description ?? ""),
      width,
    ),
  );
  private readonly sourceScopes = keepLast(sourceScopes);
  private readonly messagesIn = keepLast(messagesIn);
  private readonly messageRows = perWidth(messageRows);
  private readonly messagePage = perWidth(messagePage);
  private readonly retrySelection = keepLast(retrySelection);
  /** The search of the marketplaces in Filters. */
  private checklistQuery = "";
  private readonly ring = new CutRing();
  private readonly editor = new SearchEditor(this.ring, "search");
  private editing = false;
  /** The source on the form that adds a marketplace. */
  private readonly source = new SearchEditor(this.ring, "source");
  private width = 0;
  private height = 0;
  private closed = false;
  private epoch = 0;
  /** How many plugins this browser began to read. A read keeps its number. */
  private reads = 0;
  private reading: boolean | "configuration" | "reset" = false;
  private plans: readonly PendingScope[] | undefined;
  private retryScopes: readonly Scope[] = [];
  private autoapply: AutoapplySettings | string | undefined;
  /** Whether the last input chose something that waits for the end of the operation. */
  private isRefused = false;
  private pending: Promise<void> | undefined;
  private optionPage: { page: OptionPage; close: () => void } | undefined;
  /** The operation that this browser started, or whose result it shows. */
  private own: Work | undefined;
  /** The browser that was open before this one. Pi shows it again when this one closes. */
  private readonly below: PluginBrowser | undefined;
  private notice:
    | {
        readonly text: string;
        readonly isError: boolean;
        readonly hasOmissions?: boolean;
        /** Whether the message of the result offers a new attempt. */
        readonly pointer: boolean;
        /** Whether other rows stand under the marker, so that input waits for a frame. */
        readonly waits: boolean;
        presented: boolean;
      }
    | undefined;
  private noticeTimer: NodeJS.Timeout | undefined;
  /** The rows that the last frame gave to the notice. */
  private noticeRows = 0;
  // The rows of a page that is not a list.
  private items: Item[] = [];
  /** The text and actions of Help or a message in the last frame. */
  private sheet: Sheet | undefined;
  private range = "";
  /** What the last frame can scroll: a list, a text or the Info of the install form. */
  private scroller: ScrollState | undefined;
  private readonly pointer = new PointerTracker();
  private hits: HitTarget[] = [];
  private barTop: number | undefined;
  /** The terminal's columns at the last frame, or 0 when that frame no longer holds. */
  private columns = 0;

  constructor(options: PluginBrowserOptions) {
    this.options = options;
    this.markets = options.marketplaces;
    this.lists = createBrowserList(this.markets);
    this.below = options.session.view;
    options.session.view = this;
  }
  invalidate(): void {
    this.optionPage?.page.invalidate();
  }
  dispose(): void {
    // The command of a browser can end after the next browser opened.
    if (this.closed) {
      return;
    }

    const { session } = this.options;
    this.endNotice();
    this.closed = true;
    this.optionPage?.close();
    this.epoch++;
    // PBO-03: only the user of this browser asked for its operation. That of a
    // browser below it goes on.
    if (session.work === this.own) {
      this.cancelWork();
    }

    this.release();
    if (session.view === this) {
      session.view = this.openBelow();
    }
  }
  private openBelow(): PluginBrowser | undefined {
    const { below } = this;
    return below?.isOpen() === false ? below.openBelow() : below;
  }
  /**
   * Lets the next operation start, unless the command of this one still runs. A
   * toggle that was still reading its plugin does not run its command after the
   * browser closed, and a result that shows waits for nothing.
   */
  private release(): void {
    const { session } = this.options;
    if (session.work === this.own && !session.work?.isRunning) {
      session.work = undefined;
    }
  }
  async settle(): Promise<void> {
    this.dispose();
    await this.pending;
  }
  private get work(): Work | undefined {
    return this.options.session.work;
  }
  private isOpen(): boolean {
    return !this.closed;
  }
  private close(next?: "reload"): void {
    this.dispose();
    this.options.exit(next);
  }
  private reloadNow(): void {
    if (!this.refuses()) {
      this.close("reload");
    }
  }
  private get page() {
    return this.position.page;
  }
  /** Forgets what the last frame could run. The next frame says what stands where. */
  private dropFrame(): void {
    this.items = [];
    this.hits = [];
    this.scroller = undefined;
    this.sheet = undefined;
    this.columns = 0;
    this.pointer.cancel();
  }
  private push(page: Page, cursor = 0): void {
    this.leaveNotice();
    this.dropFrame();
    this.stack.push(this.position);
    this.position = newPosition(page, cursor);
  }
  private back(): void {
    this.epoch++;
    this.reading = false;
    this.leaveNotice();
    this.dropFrame();
    const previous = this.stack.pop();
    if (previous === undefined) {
      this.close();
    } else {
      this.position = previous;
      if (this.readingSettings) {
        void this.loadAutoapply();
      }

      this.readMissing();
    }
  }
  private inspect(
    plugin: PluginEntry,
    open: (detail: Detail) => void,
    check: OfferCheck | UpdateCheck | undefined = updateCheckOf(plugin),
    fail = (line: string) => {
      this.position = newPosition({ kind: "document", lines: [line] });
    },
  ): Promise<void> {
    const epoch = ++this.epoch;
    const order = ++this.reads;
    const { markets } = this;
    this.reading = true;
    this.dropFrame();
    return this.options
      .perform(keyFor(plugin, "info"), check)
      .then(({ info, dependents, offer, text }) => {
        if (epoch !== this.epoch) {
          return;
        }

        if (info?.name !== plugin.name || info.status === "failed") {
          fail(text);
        } else {
          // A result can have renewed the lists during the read.
          const current = this.find(plugin, plugin.scope) ?? plugin;
          open({ kind: "detail", plugin: current, info, dependents, offer, order });
          this.uncheckBarred(plugin, info);
          if (this.markets !== markets) {
            void this.inspectOpen();
          }
        }
      })
      .catch(() => {
        if (epoch === this.epoch) {
          fail("⊘ Cannot inspect this plugin.");
        }
      })
      .finally(() => {
        if (epoch === this.epoch) {
          // Pi can deliver another key before repainting the new scope.
          this.dropFrame();
          this.reading = false;
          this.options.tui.requestRender();
        }
      });
  }
  /**
   * PBC-05: reads the plugin of the open pages again after an operation. The user
   * goes on meanwhile, and a failed read changes nothing. The form of an installation
   * reads its own offer, so this is for the page behind it and for the form of an update or a reinstall. A
   * read that began before such a form opened can lack its offer, and then reads again.
   * PBL-07: after a refused update it reads the offer whatever the status of the plugin is,
   * because the content can change under the same version.
   */
  private async inspectOpen(isRefused = false): Promise<void> {
    const { markets } = this;
    const order = ++this.reads;
    const known = this.openDetail();
    const plugin = known && this.find(known.plugin, known.plugin.scope);
    if (!plugin) {
      return;
    }

    const isAsked = () =>
      this.positions().some(({ page: open }) => open.kind === "form" && isMove(open.operation));
    const check = isRefused || isAsked() ? updateCheck : updateCheckOf(plugin);
    const read = await this.options.perform(keyFor(plugin, "info"), check).catch(() => undefined);
    const info = read?.info;
    // A later operation reads the plugin again itself.
    if (
      read &&
      info?.name === plugin.name &&
      info.status !== "failed" &&
      this.markets === markets
    ) {
      if (check === undefined && isAsked()) {
        await this.inspectOpen();
        return;
      }

      const shown = this.page;
      const { dependents, offer } = read;
      renewInspection(this.positions(), { plugin, info, dependents, offer, order });
      this.uncheckBarred(plugin, info);
      // A page that stays the same keeps its frame, so no key is lost before the next one.
      if (this.page !== shown) {
        this.redraw();
      }
    }
  }
  /** The page of a plugin that is open, also behind its form or its Info. */
  private openDetail(): Detail | undefined {
    return this.positions()
      .map(({ page }) => page)
      .find((page) => page.kind === "detail");
  }
  /** Every open page, with the one that shows at the end. */
  private positions(): Position[] {
    return [...this.stack, this.position];
  }
  /** The entries that the current state asks for, even before the next frame. */
  private entries(): readonly ListEntry<ListRecord>[] {
    const pos = this.position;
    const { page } = pos;
    let entries: readonly ListEntry<ListRecord>[];
    if (page.kind === "catalog") {
      entries = this.lists.catalog(page, page.query);
    } else if (page.kind === "filters") {
      entries = this.lists.checklist(this.query, this.filters);
    } else if (page.kind === "members") {
      const { scope } = this.choicesOf(page.form);
      entries = this.memberEntries(this.markets, this.membersIn(page), scope);
    } else if (page.kind !== "root" || this.tab === "Settings" || this.tab === "Pending") {
      return [];
    } else if (this.tab === "Messages") {
      entries = this.messagesIn(this.options.session.messages, this.scope);
    } else if (this.tab === "Marketplaces") {
      entries = this.lists.marketplaces(this.query, this.scope);
    } else {
      entries = this.lists.plugins({ installed: this.tab === "Installed", ...this.view });
    }

    // TUI-S46: focus follows the item. Its neighbor takes the place of one that is gone.
    if (entries !== pos.shown) {
      const index = successorOf(pos, entries);
      // The last frame shows another list, so its room and its rows say nothing here.
      this.columns = 0;
      pos.shown = entries;
      pos.tall = entries.every(({ tall }) => tall);
      this.focus(index);
    }

    return entries;
  }
  // Either the page is a list and has no items, or it has items and no entries.
  private count(): number {
    return this.items.length + this.position.shown.length;
  }
  private focus(index: number, delta = 0): void {
    const pos = this.position;
    const last = this.count() - 1;
    // An emptied list keeps its place for the time when its entries come back (PBC-03).
    if (last < 0) {
      return;
    }

    const next = Math.max(0, Math.min(last, index));
    const from = Math.min(last, pos.cursor);
    pos.cursor =
      pos.page.kind === "filters"
        ? nearestAction(this.lists.checklist(this.query, this.filters), next, from, delta)
        : next;
    pos.id = pos.shown[pos.cursor]?.id;
    if (pos.pendingAction !== undefined && pos.cursor !== from) {
      pos.pendingAction = idOf(this.items[pos.cursor]);
    }
  }
  private hasRecords(tab: Tab): boolean {
    if (tab === "Settings") {
      return false;
    }

    if (tab === "Pending") {
      return this.options.session.reloadDue || !!this.plans?.some((plan) => plan.rows.length > 0);
    }

    if (tab === "Messages") {
      return this.options.session.messages.length > 0;
    }

    return tab === "Marketplaces"
      ? this.markets.length > 0
      : this.markets.some(({ plugins }) => plugins.some((p) => tab === "Browse" || p.installed));
  }
  /** TUI-S113: a list has a search field only while it has a record. */
  private hasField(): boolean {
    const { page, tab } = this;
    if (page.kind === "root") {
      return tab !== "Messages" && tab !== "Pending" && (this.editing || this.hasRecords(tab));
    }

    const isCatalog = page.kind === "catalog" && (this.editing || page.market.plugins.length > 0);
    return page.kind === "filters" || isCatalog;
  }
  /** Whether the marker is on the source of the form that adds a marketplace. */
  private isOnSource(): boolean {
    return this.page.kind === "add" && this.position.cursor === 0;
  }
  /** The source, while it has the keyboard. The form of a running command keeps its text. */
  private get sourceField(): SearchEditor | undefined {
    const isRunning = this.work?.start === this.position;
    return this.isOnSource() && !isRunning ? this.source : undefined;
  }
  /** The field that has the keyboard. */
  private get activeField(): SearchEditor | undefined {
    return this.editing ? this.editor : this.sourceField;
  }
  /** The search of the current list, or an empty text on every other page. */
  private get query(): string {
    const { page } = this;
    if (page.kind === "catalog") {
      return page.query;
    }

    if (page.kind === "filters") {
      return this.checklistQuery;
    }

    return page.kind === "root" ? this.queries[this.tab] : "";
  }
  private get scope(): ScopeChoice {
    return this.scopes[this.tab];
  }
  private get view() {
    return { query: this.query, scope: this.scope, filters: this.filters };
  }
  private search(query: string): void {
    const { page } = this;
    if (page.kind === "catalog") {
      page.query = query;
    } else if (page.kind === "filters") {
      this.checklistQuery = query;
    } else {
      this.queries[this.tab] = query;
    }

    this.position.offset = 0;
  }
  /** Shows what the field holds, from the first match on. */
  private searchTyped(): void {
    this.search(this.editor.text);
    this.position.cursor = 0;
    this.position.id = undefined;
  }
  /**
   * Whether the page has no list because there is no marketplace. Then the first control
   * has the marker.
   */
  private isBlank(): boolean {
    return (
      this.page.kind === "root" &&
      !this.editing &&
      !this.markets.length &&
      (this.tab === "Browse" || this.tab === "Marketplaces")
    );
  }
  private controls(): Control[] {
    if (this.page.kind !== "root") {
      return [];
    }

    const { tab } = this;
    const controls = this.hasRecords(tab) ? this.recordControls() : [];
    if (tab === "Marketplaces") {
      controls.push(
        this.control("Add marketplace", "n", () => {
          this.openAdd();
        }),
      );
      if (this.markets.length) {
        controls.push(
          this.control("Actions", "a", () => {
            this.editing = false;
            this.push({ kind: "market-actions" });
          }),
        );
      }
    }

    if ((tab === "Browse" || tab === "Marketplaces") && !isAdded(this.markets, bootstrap)) {
      controls.push(
        this.control("Bootstrap", "b", () => {
          this.openBootstrap();
        }),
      );
    }

    return controls;
  }
  private openBootstrap(): void {
    this.editing = false;
    this.push({ kind: "bootstrap" });
  }
  private openAdd(source = "", form = newAddForm()): void {
    this.editing = false;
    this.source.open(source);
    this.push({ kind: "add", ...form });
  }
  /** TUI-S40: a tab without a record has nothing to narrow, so it has none of these. */
  private recordControls(): Control[] {
    const { scope } = this;
    // The label is no target. Each option is one (TUI-S83).
    const options = scopeChoices.flatMap((name, index) => [
      index ? "  " : "  Scope " + this.muted("^S") + ": ",
      {
        text: choice(caption(name), name === scope),
        run: () => {
          this.chooseScope(name);
        },
      },
    ]);
    const controls: Control[] = [
      {
        pieces: options,
        key: "ctrl+s",
        run: () => {
          this.chooseScope(at(scopeChoices, (scopeChoices.indexOf(scope) + 1) % 3));
        },
      },
    ];
    if (this.tab === "Browse") {
      const active = this.lists.activeFilters(this.filters);
      const run = () => {
        this.editing = false;
        this.push({ kind: "filters" });
      };

      const label = "Filters" + (active ? " (" + String(active) + ")" : "");
      controls.push(this.control(label, "f", run));
    } else if (this.tab === "Installed") {
      const run = () => {
        this.editing = false;
        this.push({ kind: "actions" });
      };

      controls.push(this.control("Actions", "a", run));
    } else if (this.tab === "Messages") {
      const run = () => {
        this.push({ kind: "clear" });
      };

      controls.push(this.control("Clear messages", "l", run));
    }

    return controls;
  }
  /** A control that opens a page, by a click on its text or by Ctrl and its letter. */
  private control(label: string, letter: string, run: () => void): Control {
    const name = label + " " + this.muted("^" + letter.toUpperCase());
    // Without a list, the first control has the marker.
    const text =
      this.isBlank() && label === this.rootItems()[0]?.label
        ? this.accent("❯ ") + this.options.theme.inverse(name)
        : "  " + name;
    return { pieces: [{ text, run }], key: "ctrl+" + letter, run };
  }
  private chooseScope(scope: ScopeChoice): void {
    const current = this.items[this.position.cursor];
    this.scopes[this.tab] = scope;
    if (this.tab === "Pending") {
      this.markAction(this.position, idOf(current));
      this.dropFrame();
    }

    this.position.offset = 0;
    if (this.editing) {
      this.searchTyped();
    }
  }
  private open(record: PluginEntry | MarketPage | Message): void {
    if (isMessage(record)) {
      this.push({ kind: "message", message: record });
      // An operation reads the lists again at its end.
      if (record.mayRetry && record.selection.action === "reset") {
        void this.retryReset(record.id, record.selection, false);
      } else if (record.mayRetry && record.selection.action === "import") {
        void this.reviewImport(record, record.selection.remaining, false);
      } else if (record.mayRetry && record.selection.action === "apply") {
        void this.reviewApply(record.id, false);
      } else if (record.mayRetry && record.selection.action === "autoapply") {
        void this.reviewAutoapply(record.id, record.selection, false);
      } else if (record.mayRetry && !this.work) {
        void this.reread().then(() => {
          this.redraw();
        });
      }

      return;
    }

    if (isMarket(record)) {
      this.push(record);
      this.readMissing();
      return;
    }

    this.push({ kind: "document", lines: [], inspecting: record });
    void this.inspect(record, (detail) => {
      this.position = newPosition(detail);
    });
  }
  private marketItems(page: MarketPage): Item[] {
    const { market } = page;
    const items: Item[] = [
      {
        label:
          market.pluginCount === undefined
            ? "Browse plugins"
            : "Browse plugins (" + String(market.pluginCount) + ")",
        run: () => {
          this.push({ kind: "catalog", market, query: "" });
        },
      },
    ];
    if (
      visibleWidth(clean(market.source)) > this.width - 16 ||
      visibleWidth(marketTitle(market)) > this.width - 5 ||
      (market.retention?.length ?? 0) > 1 ||
      longRetention(market, this.width)
    ) {
      items.push({
        label: "Info",
        run: () => {
          this.push({ kind: "info", of: page });
        },
      });
    }

    items.push({
      label: "Update marketplace",
      run: () => {
        this.runMarket({
          action: "marketplace update",
          marketplace: market.name,
          sourceKey: market.sourceKey,
          scope: market.scope,
        });
      },
    });

    const hasInstalled = page.installed.length > 0;
    if (hasInstalled) {
      items.push(this.changeItem("update", market));
    }

    if (market.plugins.some((p) => p.fetchable)) {
      items.push({
        label: "Fetch plugins",
        run: () => {
          this.fetchSeveral({ marketplace: market.name, scope: market.scope });
        },
      });
    }

    if (hasInstalled) {
      items.push(this.changeItem("reinstall", market));
    }

    if (market.layer !== "none") {
      const form = flipForm(market);
      items.push({
        id: "autoupdate",
        label: marketFormLabel(form.action),
        run: () => {
          if (market.layer === "both") {
            this.push(form);
          } else {
            this.submitMarketForm(form);
          }
        },
      });
    }

    items.push({
      label: "Remove marketplace",
      run: () => {
        const form: MarketForm = {
          kind: "market-form",
          market,
          action: "marketplace remove",
          local: market.layer === "local",
        };
        if (market.layer === "both") {
          this.push(form);
        } else {
          this.submitMarketForm(form);
        }
      },
    });
    return items;
  }
  private submitMarketForm(form: MarketForm): void {
    const command = marketFormCommand(form);
    if (command.action !== "marketplace remove") {
      this.runMarket(command);
    } else if (!this.refuses()) {
      void this.askMarket(command);
    }
  }
  /** Reads without a lock. Leaving the page invalidates the answer. */
  private async askMarket(command: MarketRemove): Promise<void> {
    const epoch = ++this.epoch;
    this.reading = true;
    this.dropFrame();
    const preview = await this.options.previewRemoval(command);
    if (epoch === this.epoch) {
      this.reading = false;
      const expected =
        preview.kind === "known"
          ? {
              layerOnly: preview.layerOnly,
              removed: preview.removed,
              ...(preview.needers && { needers: preview.needers }),
              kept: preview.kept,
              sourceKey: preview.sourceKey,
              declarations: preview.declarations,
            }
          : undefined;
      const page: RemoveQuestion = {
        kind: "market-remove",
        command: {
          action: command.action,
          marketplace: command.marketplace,
          scope: command.scope,
          local: command.local,
          ...(expected && { expected }),
          ...(preview.kind === "known" && preview.undeclared && { undeclared: true }),
        },
        preview,
      };
      if (this.page.kind === "market-remove") {
        this.position = newPosition(page);
      } else {
        this.push(page);
      }

      this.redraw();
    }
  }
  /** Fetches a marketplace, or every plugin of a scope or of both. */
  private fetchSeveral(target: Omit<BulkFetch, "action">): void {
    const command = { action: "fetch", ...target } as const;
    this.begin(command, this.severalSubject(target), (work) => this.execute(command, work));
  }
  /** What the result of a command on several plugins calls them. */
  private severalSubject({
    marketplace,
    scope,
  }: Pick<BulkFetch, "marketplace" | "scope">): Subject {
    const isTwice = this.markets.some((m) => m.name === marketplace && m.scope !== scope);
    return {
      target: marketplace === undefined ? "plugins" : clean(marketplace),
      place: scope && isTwice ? " in " + caption(scope) + " scope" : "",
      from: undefined,
    };
  }
  private find(plugin: PluginName, scope: Scope): PluginEntry | undefined {
    return this.findMarket(plugin.marketplace, scope)?.plugins.find((p) => same(plugin, p));
  }
  private findMarket(name: string, scope: Scope): MarketplaceEntry | undefined {
    return this.markets.find((m) => m.name === name && m.scope === scope);
  }
  /** The scopes whose own entry of a plugin has a source to fetch (PBC-05). */
  private fetchScopes(plugin: PluginEntry): Scope[] {
    return (["project", "user"] as const).filter((scope) => this.find(plugin, scope)?.fetchable);
  }
  private detailItems(detail: Detail): Item[] {
    const { plugin: p } = detail;
    const items: Item[] = [];
    if (p.installed) {
      const action = p.status === "disabled" ? "enable" : "disable";
      items.push(
        this.operation(detail, action, caption(action) + " plugin", [p.scope]),
        this.operation(detail, "update", updateLabel, [p.scope]),
        // A reinstall leaves a disabled plugin as it is, so its page does not offer one.
        ...(p.status === "disabled"
          ? []
          : [this.operation(detail, "reinstall", "Reinstall", [p.scope])]),
        this.operation(detail, "uninstall", "Uninstall", [p.scope]),
      );
      if (detail.info.options?.length && p.configurable !== false) {
        items.push({
          label: "Configure options",
          run: () => {
            if (!this.refuses()) {
              this.configure(p, "manual", this.offerCheck(p, p.scope).source);
            }
          },
        });
      }
    }

    const targets = installScopes(this.markets, p);
    if (targets.length && (p.installed || isInstallable(p.status))) {
      const label = p.installed ? "Install in " + caption(at(targets, 0)) + " scope" : "Install";
      items.push(this.operation(detail, "install", label, targets));
    }

    const sources = this.fetchScopes(p);
    if (sources.includes(p.scope)) {
      items.push(this.operation(detail, "fetch", "Fetch", sources));
    }

    items.push(this.infoItem(detail));
    return items;
  }
  private configure(
    { name, marketplace, scope }: PluginEntry,
    origin: OptionOrigin,
    source: MarketplaceEntry,
  ): void {
    const target: OptionTarget = { action: "configure", plugin: name, marketplace, scope };
    const work: Work = {
      target: clean(name),
      place: "",
      from: scope,
      verb: "Configuring",
      start: this.position,
      mark: markOf(this.position),
      isRunning: true,
    };
    this.track(work, () => this.editOptions(target, origin, work, source));
  }
  private async editOptions(
    target: OptionTarget,
    origin: OptionOrigin,
    work: Work,
    source: MarketplaceEntry,
  ): Promise<void> {
    const { session, tui, theme } = this.options;
    const epoch = this.epoch;
    const result = await this.options
      .configure(
        target,
        origin,
        async (create) => {
          if (
            session.view !== this ||
            this.epoch !== epoch ||
            this.position !== work.start ||
            markOf(this.position) !== work.mark
          ) {
            return;
          }

          await new Promise<void>((resolve) => {
            const close = () => {
              this.optionPage?.page.dispose();
              this.optionPage = undefined;
              this.redraw();
              resolve();
            };

            this.optionPage = { page: create(tui, theme, close), close };
            this.redraw();
          });
        },
        source,
      )
      .catch(() => ({
        text: "Could not configure plugin options.",
        reload: false,
        success: false,
      }));
    if (!result) {
      return;
    }

    if (result.reload) {
      session.changed();
    }

    let text = shownText(result.text);
    if (result.success && (await session.view?.reread()) === false) {
      text += " Could not refresh the browser. Close it and try again.";
    }

    session.add({
      lines: [text],
      commands: [],
      selection: target,
      scopes: [target.scope],
      from: target.scope,
      mayRetry: false,
      unfinished: undefined,
      isError: !result.success,
    });
    const { view } = session;
    if (view) {
      view.say(text, !result.success);
      await view.inspectOpen();
    }
  }
  private infoItem(detail: Detail): Item {
    return {
      label: "Info",
      run: () => {
        this.push({ kind: "info", of: detail });
      },
    };
  }
  private operation(detail: Detail, operation: Operation, label: string, scopes: Scope[]): Item {
    return {
      label,
      run: () => {
        // PBO-02: a refused action must not read the plugin either.
        if (this.refuses()) {
          return;
        }

        // Only an install starts in the scope that most users want.
        const scope = operation === "install" ? at(scopes, -1) : detail.plugin.scope;
        const form: Form = {
          ...removalDefaults,
          kind: "form",
          scope,
          scopes,
          operation,
          detail,
          local: initialLocal(detail.plugin, operation),
        };
        if (operation === "install") {
          this.push({ kind: "document", lines: [] });
          this.readOffer({ ...form, kind: "form" }, detail.plugin);
        } else if (isMove(operation)) {
          this.push({ kind: "document", lines: [] });
          void this.openMove(form);
        } else if (
          operation !== "uninstall" &&
          scopes.length === 1 &&
          !this.choicesOf(form).hasLayers
        ) {
          this.submit(form);
        } else {
          this.push(form);
        }
      },
    };
  }
  /** Reads what the plugin of a form offers and opens the form with it. */
  private readOffer(form: OfferForm | BatchForm, plugin: PluginName): void {
    void this.inspectOffer(form.scope, plugin, (detail) => {
      this.openForm(withOffer(form, detail));
    });
  }
  /**
   * PBL-07: reads what the marketplace offers now and opens the form of an update or a
   * reinstall. A failed read opens it too, because the command reads the marketplace again
   * anyway. The form of a reinstall opens on the choice about the saved data, so that nobody
   * deletes the data with two presses of Enter (D-RG17-17). A form that is open already can
   * keep its marker with `kept`.
   */
  private openMove(form: Form, kept?: string, run?: () => void): Promise<void> {
    const open = (detail: Detail) => {
      const isPartial = detail.offer !== undefined && needsPartial(detail.offer.status);
      const mark = isPartial ? "Info" : caption(form.operation);
      const usual = form.operation === "reinstall" ? removalLabels.keepData : mark;
      this.position = newPosition({ ...form, detail });
      this.markAction(this.position, kept ?? usual);
      run?.();
    };

    const { detail } = form;
    return this.inspect(detail.plugin, open, updateCheck, () => {
      open({ ...detail, offer: undefined });
    });
  }
  /** Opens the form of an installation. */
  private openForm(form: OfferForm): void {
    const { length } = this.actions(form);
    this.position = newPosition(form, openingItem(offerOf(form).info.status, length));
  }
  /** Reads the offer of an open form again. The choices and the marker stay. */
  private renewForm(form: OfferForm | BatchForm, plugin: PluginName): Promise<void> {
    const mark = idOf(this.actions(this.page)[this.position.cursor]);
    return this.inspectOffer(this.choicesOf(form).scope, plugin, (detail) => {
      // Escape can show the page before its own read ends. An installed copy has its own facts.
      if (!detail.plugin.installed) {
        renewInspection(this.stack, detail);
      }

      this.position = newPosition(withOffer(form, detail));
      this.markAction(this.position, mark);
    });
  }
  /**
   * The only plugin of a form whose offer the form does not have yet, or has from
   * a source that its scope does not use now.
   */
  private missingOffer(form: OfferForm | BatchForm): PluginEntry | undefined {
    const [only, ...others] = this.pluginsOf(form);
    const source =
      only && !others.length ? this.sourceOf(only, this.choicesOf(form).scope) : undefined;
    const offer = hasOffer(form) ? offerOf(form).plugin : undefined;
    const isRead = source && offer && same(source, offer) && source.scope === offer.scope;
    return isRead ? undefined : source;
  }
  /** Reads current holders when the marketplace outlives its last declaration. */
  private async readRetention(page: MarketPage): Promise<void> {
    const { market } = page;
    const epoch = ++this.epoch;
    this.reading = true;
    this.dropFrame();
    const preview = await this.options.previewRemoval({
      action: "marketplace remove",
      marketplace: market.name,
      scope: market.scope,
      local: false,
    });
    if (epoch !== this.epoch) {
      return;
    }

    this.reading = false;
    if (this.page !== page) {
      this.redraw();
      return;
    }

    const mark = idOf(this.actions(page)[this.position.cursor]);
    const retention = retentionLines(preview, market);
    this.position.page = { ...page, market: { ...market, retention } };
    this.markAction(this.position, mark);
    this.redraw();
  }
  /** Reads the facts that the open page needs after its plugins or their sources changed. */
  private readMissing(): void {
    const { page } = this;
    if (page.kind === "market" && page.market.retentionKey) {
      void this.readRetention(page);
    }

    if (page.kind === "batch" || (page.kind === "form" && page.operation === "install")) {
      const plugin = this.missingOffer(page);
      if (plugin) {
        void this.renewForm(page, plugin);
      }
    }
  }
  /** Whether a form shows an offer. That of checked plugins needs exactly one of them. */
  private showsOffer(page: Page): page is OfferForm {
    return (
      hasOffer(page) &&
      (page.kind === "form" ||
        (this.membersIn(page).length === 1 && this.missingOffer(page) === undefined))
    );
  }
  private sourceOf(plugin: PluginName, scope: Scope): PluginEntry | undefined {
    return this.find(plugin, scope) ?? this.find(plugin, "user");
  }
  /**
   * Reads what a scope can install. `use` gets it, unless the plugin cannot go
   * there. Project takes the plugin of User when it has none of its own, also
   * for a page whose record is gone.
   */
  private inspectOffer(scope: Scope, p: PluginName, use: (detail: Detail) => void): Promise<void> {
    const source = this.sourceOf(p, scope);
    assert.ok(source);
    return this.inspect(
      source,
      (detail) => {
        const { info } = detail;
        const { status } = info;
        assert.ok(status !== "failed");
        if (!isInstallable(status)) {
          this.showSupport(source, info);
          return;
        }

        const plugin = { ...source, status, version: info.version ?? source.version };
        use({ ...detail, plugin });
      },
      this.offerCheck(source, scope),
    );
  }
  /** Puts Info in the place of a form whose plugin cannot be installed. */
  private showSupport(source: PluginEntry, info: PluginInfoRow): void {
    assert.ok(info.status !== "failed");
    const plugin = {
      ...source,
      status: info.status,
      scope: info.scope ?? source.scope,
      version: info.version,
      description: info.description,
    };
    this.position = newPosition({ kind: "document", lines: infoRows({ plugin, info }, "info") });
  }
  private offerCheck(plugin: PluginEntry, target: Scope): OfferCheck {
    const source = this.findMarket(plugin.marketplace, plugin.scope);
    assert.ok(source);
    return { target, source };
  }
  /** What a form can choose now. The lists can change while it is open. */
  private choicesOf(form: Form | BatchForm): Choices {
    const { local } = form;
    if (form.kind !== "batch" && form.operation !== "install") {
      // A fetch writes no declaration.
      const hasLayers =
        !form.retryReinstall && form.operation !== "fetch" && isInBoth(form.detail.plugin);
      return { scopes: form.scopes, scope: form.scope, local, hasLayers };
    }

    const plugins = this.pluginsOf(form);
    // Only a new attempt has a form for a disabled dependency in the scope that has it.
    // An installation of its own is possible there alone.
    const isHeld =
      form.kind === "form" && isDependencyIn(this.markets, form.detail.plugin, form.scope);
    const permitted = isHeld ? [form.scope] : batchScopes(this.markets, plugins);
    // TUI-S66: the choice of the user counts again when its scope is permitted again.
    const [first = form.scope] = permitted;
    const scope = permitted.includes(form.scope) ? form.scope : first;
    const scopes = permitted.length ? permitted : [scope];
    const isLocal = isLocalOnly(this.markets, plugins, scope);
    return { scopes, scope, local: local || isLocal, hasLayers: !isLocal };
  }
  /** The plugins that a form is about. */
  private pluginsOf(form: Form | BatchForm): readonly PluginEntry[] {
    return form.kind === "batch" ? this.membersIn(form) : [form.detail.plugin];
  }
  private formItems(form: Form): Item[] {
    const { operation } = form;
    const changeScope = (scope: Scope) => {
      if (operation === "install") {
        void this.renewForm({ ...form, kind: "form", scope }, form.detail.plugin);
      } else {
        form.scope = scope;
      }
    };

    return [
      ...this.choiceItems(form, changeScope),
      ...this.optionItems(form),
      ...(operation === "update" ? [this.infoItem(form.detail)] : []),
      {
        label: this.needsForce(form) ? "Force " + operation : caption(operation),
        id: caption(operation),
        run: () => {
          if (operation === "uninstall") {
            this.push({ kind: "document", lines: [] });
            void this.ask(form);
          } else {
            this.submit(form);
          }
        },
      },
    ];
  }
  /** The scope and the configuration of a form, as far as the user can choose them. */
  private choiceItems(form: Form | BatchForm, changeScope: (scope: Scope) => void): Item[] {
    const { scopes, scope, hasLayers } = this.choicesOf(form);
    const items: Item[] = [];
    if (scopes.length === 2) {
      items.push(this.scopeItem(scope, changeScope));
    }

    if (hasLayers) {
      items.push(this.layerItem(form));
    }

    return items;
  }
  private layerItem(form: { local: boolean }): Item {
    return {
      label: "Configuration",
      options: [
        { name: "Base", selected: !form.local },
        { name: "Local", selected: form.local },
      ],
      run: () => {
        form.local = !form.local;
      },
    };
  }
  private scopeItem(scope: Scope, changeScope: (scope: Scope) => void): Item {
    return {
      label: "Scope",
      options: (["project", "user"] as const).map((s) => ({
        name: scopeNames[s],
        selected: s === scope,
      })),
      run: () => {
        changeScope(scope === "user" ? "project" : "user");
        // Another key can come before the next frame. It finds the choices as this one
        // left them, unless the form now waits for an offer, which drops the frame.
        if (this.items.length) {
          this.items = this.actions(this.page);
        }
      },
    };
  }
  /** The plugins that a form of the checked ones installs, in the order of the run. */
  private membersIn({ market }: Pick<BatchForm, "market">): readonly PluginEntry[] {
    return this.membersOf(this.markets, this.checked, market?.name);
  }
  /** The checked plugins that `i` installs from here. Only a list with boxes has any. */
  private members(): readonly PluginEntry[] {
    const { page } = this;
    return this.hasBoxes() ? this.membersIn({ market: marketOf(page) }) : [];
  }
  private hasBoxes(): boolean {
    const { page, tab } = this;
    return page.kind === "catalog" || (page.kind === "root" && tab === "Browse");
  }
  /** TUI-S25: checks a plugin for the next install, or takes the check away. */
  private check(plugin: PluginEntry): void {
    this.checked = toggleCheck(this.checked, plugin);
  }
  /** Ends the checks of installed plugins in every open browser. */
  private uncheck(plugins: readonly PluginName[]): void {
    this.checked = afterInstall(this.checked, plugins);
    this.followChecks();
    if (this.below) {
      this.below.uncheck(plugins);
      this.below.readMissing();
    }
  }
  /** TUI-S84: ends the check of a plugin that a read just found unavailable. */
  private uncheckBarred(plugin: PluginName, { status }: PluginInfoRow): void {
    if (status === "unavailable") {
      this.uncheck([plugin]);
    }
  }
  /** Leaves the pages of a batch that has no plugin any more, wherever they are open. */
  private followChecks(positions: readonly Position[] = this.positions()): void {
    const { position, work } = this;
    const kept = withMembers(positions, (market) => this.membersIn({ market }).length);
    this.stack.splice(0, this.stack.length, ...kept.slice(0, -1));
    this.position = at(kept, -1);
    if (this.position === position) {
      return;
    }

    // Nobody waits for the offer of a form that is gone.
    this.epoch++;
    this.reading = false;
    this.redraw();
    if (work?.start === position) {
      work.start = this.position;
      work.mark = markOf(this.position);
    }
  }
  /** Opens the form of the checked plugins. That of one plugin shows its offer. */
  private installChecked(): void {
    const members = this.members();
    const market = marketOf(this.page);
    if (this.refuses()) {
      return;
    }

    const scope = startScope(this.markets, members, market?.scope);
    const form: BatchForm = { kind: "batch", market, scope, local: false };
    const items = this.batchItems(form);
    this.push(form, this.partialMembers(form).length ? 0 : items.length - 1);
    const [only, ...others] = members;
    if (only && !others.length) {
      this.readOffer(form, only);
    }
  }
  private batchItems(form: BatchForm): Item[] {
    const changeScope = (scope: Scope) => {
      if (this.showsOffer(form)) {
        void this.renewForm({ ...form, scope }, form.offer.plugin);
      } else {
        this.position.page = { ...form, scope };
      }
    };

    const count = this.membersIn(form).length;
    const partial = this.partialMembers(form);
    const install = {
      label: partial.length
        ? "Install supported plugins"
        : "Install " + countOf(this.membersIn(form)),
      id: "install",
      run: () => {
        this.submitBatch(form, false);
      },
    };
    const force = {
      label: "Force install " + countOf(this.membersIn(form)),
      id: "Force install",
      run: () => {
        this.submitBatch(form, true);
      },
    };
    return [
      ...this.choiceItems(form, changeScope),
      {
        label: selectedLabel(this.membersIn(form).length),
        id: "selected",
        run: () => {
          this.push({ kind: "members", market: form.market, form });
        },
      },
      ...(partial.length < count ? [install] : []),
      ...(partial.length ? [force] : []),
    ];
  }
  private submitBatch(form: BatchForm, partial: boolean): void {
    const members = this.membersIn(form);
    const { scope, local } = this.choicesOf(form);
    const place = batchPlace(this.markets, members, scope, form.market?.scope);
    const choice = { scope, local, partial };
    if (this.showsOffer(form)) {
      const { offer } = form;
      const subject = { target: clean(offer.plugin.name), place, from: offer.plugin.scope };
      this.submitInstall(choice, offer, subject);
      return;
    }

    const planned = planBatch(this.markets, members, choice);
    this.beginBatch(planned, scope, place, async () =>
      noteOffers(planned, await this.readOffers(planned)),
    );
  }
  private beginBatch(
    planned: readonly BatchStep[],
    scope: Scope,
    place: string,
    prepare?: () => Promise<readonly BatchStep[]>,
  ): void {
    const commands = planned.filter(runs).map(({ command }) => command);
    void this.reviewInstall(scope, commands, (conflicts) => {
      this.runInstalls(planned, scope, place, conflicts, prepare);
    });
  }
  /** Installs several plugins, each with its own command. `prepare` runs before the first one. */
  private runInstalls(
    planned: readonly BatchStep[],
    scope: Scope,
    place: string,
    conflicts: readonly ApplyConflict[],
    prepare?: () => Promise<readonly BatchStep[]>,
  ): void {
    const commandOf = (steps: readonly BatchStep[]): BulkInstall => {
      const installs = steps.map(({ command: change, seen }) => ({ command: change, seen }));
      return { action: "install", scope, installs };
    };

    const command = commandOf(planned);
    const subject = { target: countOf(planned), place, from: undefined };
    this.begin(command, subject, async (work) => {
      const control = new AbortController();
      work.isRunning = true;
      let steps = planned;
      const progress = firstProgress(planned);
      if (prepare && progress) {
        work.preparingInstall = true;
        work.cancel = control;
        work.progress = progress;
        // A read can hang. One that ends soon after a stop still keeps the consent for a Retry.
        const stop = once(control.signal, "abort").then(async () => {
          await stopLimit();
          return planned;
        });
        steps = await Promise.race([prepare(), stop]);
      }

      const { ends: ran, steps: taken } = await runBatch(approvedSteps(steps, conflicts), {
        // The signal is for the run alone. A command with a control is a fetch.
        perform: (change, check) => this.options.perform(change, check),
        signal: control.signal,
        onStart: (progress) => {
          // While the last plugin installs, nothing is left to stop.
          work.preparingInstall = false;
          work.cancel = progress.done + 1 < progress.total ? control : undefined;
          work.progress = progress;
          this.renderOpen();
        },
      });
      const ends = await afterRun(ran, () => this.listsNow(), scope);
      const { view } = this.options.session;
      const end = batchText(ends, scope, place, (p) => !!view && isChecked(view.checked, p));
      const reload = ends.some((member) => member.reload);
      return {
        ...end,
        end,
        ran: commandOf(taken),
        success: !end.isError,
        reload,
        unchecked: uncheckedBy(ends),
        installed: installedBy(ends),
        unfinished: unfinishedBy(ends, scope),
        needing: needingBy(ends),
      };
    });
  }
  /** Reads what each plugin of a batch offers now. One that cannot be read gives nothing. */
  private readOffers(steps: readonly BatchStep[]): Promise<readonly (PluginInfoRow | undefined)[]> {
    return Promise.all(
      steps.map(async ({ command: { plugin, marketplace }, check }) => {
        const { scope } = check.source;
        const read = await this.options
          .perform({ action: "info", plugin, marketplace, scope }, check)
          .catch(() => undefined);
        return read?.info?.status === "failed" ? undefined : read?.info;
      }),
    );
  }
  /**
   * Reads the lists for a result that nobody has yet, also after the browser closed.
   * So a read that fails or hangs gives none, and the result goes on without them.
   */
  private async listsNow(): Promise<readonly MarketplaceEntry[]> {
    try {
      return (await Promise.race([this.options.refresh(), stopLimit()])) ?? [];
    } catch {
      return [];
    }
  }
  /** Use the offer for the chosen scope, even when an installed copy has different support. */
  private needsForce(form: Form): boolean {
    if (form.operation === "install") {
      return needsPartial(form.detail.info.status);
    }

    return isMoveForm(form) && shownOffer(form.detail).row !== undefined;
  }
  /** A download that discovers omissions needs a new confirmation. */
  private partialMembers(form: BatchForm): readonly PluginEntry[] {
    if (this.showsOffer(form)) {
      return needsPartial(form.offer.info.status) ? [form.offer.plugin] : [];
    }

    const { scope } = this.choicesOf(form);
    return this.membersIn(form).filter((plugin) => {
      const source = this.sourceOf(plugin, scope);
      return source && needsPartial(source.status);
    });
  }
  private optionItems(form: Form): Item[] {
    if (form.operation === "reinstall") {
      return boxItems(["keepData"], removalLabels, form);
    }

    return form.operation === "uninstall" && !this.choicesOf(form).hasLayers
      ? boxItems(["keepData", "prune"], removalLabels, form)
      : [];
  }
  /** The plugin of a message in the scope of its operation, else in the one the user started from. */
  private subjectOf({ selection, from, installed }: Message): PluginEntry | undefined {
    const { plugin: name, marketplace, scope } = selection;
    const key = name === undefined ? installed : { name, marketplace };
    if (!key || !scope) {
      return undefined;
    }

    return this.find(key, scope) ?? (from && this.find(key, from));
  }
  /** Opens what a message is about, while the lists still have it. */
  private subjectItems(message: Message): Item[] {
    const plugin = this.subjectOf(message);
    if (plugin) {
      const run = () => {
        this.open(plugin);
      };

      return [{ label: "Open plugin", run }];
    }

    const { marketplace, scope, ...selection } = message.selection;
    // A failed Bootstrap added nothing, so a marketplace that is there now is not of it.
    const isApart =
      message.isError &&
      isMarketCommand(message.selection) &&
      selection.action !== "marketplace remove";
    const market =
      selection.plugin === undefined &&
      !isApart &&
      this.markets.find((m) => m.name === marketplace && m.scope === scope);
    if (!market) {
      return [];
    }

    const run = () => {
      this.open(marketPage(market));
    };

    return [{ label: "Open marketplace", run }];
  }
  /** A message as the session has it now, because a failed refresh adds a line to it. */
  private current(message: Message): Message {
    return this.options.session.messages.find(({ id }) => id === message.id) ?? message;
  }
  private messageItems(message: Message): Item[] {
    const dismiss = {
      label: "Dismiss message",
      run: () => {
        this.options.session.dismiss(message.id);
        this.back();
      },
    };
    const retry = {
      label: "Retry",
      run: () => {
        void this.retry(message);
      },
    };
    if (
      message.selection.action === "apply" ||
      message.selection.action === "import" ||
      message.selection.action === "reset"
    ) {
      return message.mayRetry && this.retryScopes.length ? [retry, dismiss] : [dismiss];
    }

    const canRetry =
      message.selection.action === "autoapply"
        ? message.mayRetry
        : this.retrySelection(message, this.markets) !== undefined;
    return [...this.subjectItems(message), ...(canRetry ? [retry] : []), dismiss];
  }
  /**
   * Reads the lists again for the open page, whose text stays. Returns whether
   * they are new, or nothing when the user left the page before.
   */
  private async reread(): Promise<boolean | undefined> {
    const epoch = ++this.epoch;
    this.reading = true;
    this.dropFrame();
    const markets = await this.options.refresh().catch(() => undefined);
    if (epoch !== this.epoch) {
      return undefined;
    }

    this.reading = false;
    if (markets) {
      this.renew(markets);
    }

    return markets !== undefined;
  }
  /**
   * PBO-05: does again what the operation of a message left undone. The lists
   * are read anew, because another Pi can have settled or changed it since. The
   * stored selection decides what runs, and never the shown command.
   */
  private async retry(message: Message): Promise<void> {
    if (this.refuses()) {
      return;
    }

    if (message.selection.action === "reset") {
      return this.retryReset(message.id, message.selection, true);
    }

    if (message.selection.action === "import") {
      const { remaining } = message.selection;
      return this.reviewImport(
        message,
        this.retryScopes.filter((scope) => remaining.includes(scope)),
        true,
      );
    }

    if (message.selection.action === "apply") {
      return this.reviewApply(message.id, true);
    }

    if (message.selection.action === "autoapply") {
      return this.reviewAutoapply(message.id, message.selection, true);
    }

    const isFresh = await this.reread();
    if (isFresh === undefined) {
      return;
    }

    this.back();
    const unread = unreadMarket(message, this.markets);
    const selection = this.retrySelection(message, this.markets);
    if (!isFresh) {
      this.say("Could not refresh the browser. Close it and try again.", true);
    } else if (unread) {
      this.say("Cannot read " + clean(unread.name) + " [" + unread.scope + "].", true);
    } else if (selection) {
      this.startAgain(selection, message);
    } else {
      this.say(retryNotice(message.selection, this.markets), false);
    }

    this.redraw();
  }
  /** Shows a result that belongs to no operation, so Messages does not get it. */
  private say(text: string, isError: boolean): void {
    this.endNotice();
    this.notice = { text, isError, pointer: false, waits: false, presented: false };
  }
  /** Starts an operation from the list of messages, on the plugin that the lists have now. */
  private startAgain(selection: Selection, message: Message): void {
    const { confirmed, shownOffer, needing = [] } = message;
    if (selection.action === "marketplace remove") {
      void this.askMarket(selection);
      return;
    }

    if (isMarketCommand(selection)) {
      // A failure stays on the form, as it does for the first attempt.
      if (selection.action === "bootstrap") {
        this.openBootstrap();
      } else if (selection.action === "marketplace add") {
        this.openAdd(selection.source, addFormOf(selection));
      }

      this.runMarket(selection);
      return;
    }

    if (isBatch(selection)) {
      void this.installRest(selection, needing);
      return;
    }

    if (selection.plugin === undefined) {
      if (selection.action === "fetch") {
        this.fetchSeveral(selection);
      } else if (selection.action === "reinstall" && !selection.keepData) {
        this.push({
          scope: "all",
          kind: "change",
          operation: "reinstall",
          market: undefined,
          retry: selection,
          local: !!selection.local,
          keepData: false,
        });
      } else {
        this.runSeveral(selection);
      }

      return;
    }

    const { action, plugin: name, marketplace, scope } = selection;
    if (action === "install") {
      this.installAgain(selection, confirmed);
      return;
    }

    const plugin = this.find({ name, marketplace }, scope);
    assert.ok(plugin);
    const change = () => {
      this.change(selection, plugin);
    };

    // A bulk form covers the last plugin even when Retry runs it alone.
    const check: UpdateCheck = {
      kind: "update",
      shownOffer: isBulkChange(message.selection) ? bulkConsent(message.selection) : shownOffer,
    };
    // Each action has its own way, and one without a way does not compile.
    const ways: Readonly<Record<Exclude<PluginChange["action"], "install">, () => void>> = {
      enable: change,
      disable: change,
      uninstall: () => {
        this.askAgain(selection, plugin);
      },
      fetch: () => {
        this.begin(selection, this.subject(selection, plugin), (work) =>
          this.execute(selection, work),
        );
      },
      update: () => {
        this.moveAgain(selection, "update", plugin, check);
      },
      reinstall: () => {
        this.moveAgain(selection, "reinstall", plugin, check);
      },
    };
    ways[action]();
  }
  /**
   * PBL-07: repeats an update or a reinstall from its form, which has the choices of the first
   * attempt. The form is where the user answers when the command asks again. Until the command
   * starts, only the plugin is read, so leaving the browser starts nothing. A reinstall
   * that would delete saved data always waits for a new choice, even if the read fails.
   */
  private moveAgain(
    selection: PluginChange,
    operation: "update" | "reinstall",
    plugin: PluginEntry,
    check: UpdateCheck,
  ): void {
    const { scope, local = false, keepData = false } = selection;
    const run = () => {
      this.begin(selection, this.subject(selection, plugin), (work) =>
        this.execute(selection, work, check),
      );
    };

    this.push({ kind: "document", lines: [] });
    const info: PluginInfoRow = { name: plugin.name, status: "failed", componentsResolved: false };
    const form: Form = {
      ...removalDefaults,
      kind: "form",
      operation,
      keepData,
      scope,
      scopes: [scope],
      local,
      detail: { kind: "detail", plugin, info },
    };
    if (operation === "reinstall" && !keepData) {
      const retryReinstall = check.shownOffer === "any" ? "bulk" : "single";
      void this.openMove({ ...form, retryReinstall });
    } else {
      void this.openMove(form, caption(operation), run);
    }
  }
  /**
   * Installs what is left of several plugins. The last one installs as a single plugin
   * does. `needing` has the plugins that need Partial. While the scope does not have one
   * of them, no other plugin may bring it in, so none gets Partial (PBL-03).
   */
  private async installRest(selection: BulkInstall, needing: readonly PluginName[]): Promise<void> {
    const { scope, installs } = selection;
    const isWaiting = needing.some((plugin) => !this.find(plugin, scope)?.installed);
    const [only, ...others] = installs;
    if (only && !others.length) {
      const { partial, ...command } = only.command;
      // The choice that a kept offer has could bring Partial back.
      const hasChoice = isWaiting && only.seen.wantsPartial;
      const seen = hasChoice ? { ...only.seen, wantsPartial: false } : only.seen;
      this.installAgain({ ...command, ...(partial && !isWaiting && { partial }) }, seen);
      return;
    }

    const repeated = repeatBatch(this.markets, selection);
    this.push({ kind: "document", lines: [] });
    const epoch = ++this.epoch;
    this.reading = true;
    const steps = checkConsent(repeated, await this.readOffers(repeated), isWaiting);
    if (epoch !== this.epoch) {
      return;
    }

    this.back();
    // A disabled dependency has no box, so only its form can ask for the consent again.
    // One at a time. An enabled one always runs.
    const stuck = steps.some(runs)
      ? undefined
      : steps.find(({ command: { plugin: name, marketplace } }) =>
          isDependencyIn(this.markets, { name, marketplace }, scope),
        );
    if (stuck) {
      this.installAgain(stuck.command, stuck.seen);
    } else {
      const members = installs.map(({ command: { plugin: name, marketplace } }) => ({
        name,
        marketplace,
      }));
      this.beginBatch(steps, scope, batchPlace(this.markets, members, scope, undefined));
    }

    this.redraw();
  }
  /**
   * Repeats an installation of the offer that the user confirmed, in its scope.
   * Another offer opens the form, and so does one that still needs a consent. An enabled
   * dependency becomes explicit, whatever its source offers now.
   */
  private installAgain(selection: PluginChange, seen: ConfirmedOffer | undefined): void {
    const promotion = promotionOf(this.markets, selection, seen);
    if (promotion?.check.promoted) {
      const { command, check, seen: confirmed } = promotion;
      const subject = this.subject(command, promotion.check.promoted);
      void this.reviewInstall(command.scope, [command], ([conflict]) => {
        this.begin(command, subject, async (work) => ({
          ...(await this.execute(command, work, { ...check, disablingLayer: conflict?.layer })),
          confirmed,
        }));
      });
      return;
    }

    const own = seen && ownInstall({ command: selection, seen });
    const { partial = false, ...plain } = own?.command ?? selection;
    const { plugin: name, marketplace, scope, local = false } = plain;
    const key = { name, marketplace };
    this.push({ kind: "document", lines: [] });
    const scopes = installScopes(this.markets, key);
    void this.inspectOffer(scope, key, (detail) => {
      const { plugin, info } = detail;
      const { source } = this.offerCheck(plugin, scope);
      const isSame = !!own && isSameOffer(own.seen, confirmedOffer(info, source), scope);
      if (isSame && (partial || !needsPartial(info.status))) {
        // A Partial from before a download covers nothing, as in the first attempt.
        const isDownloaded = own.seen.info?.status !== info.status;
        this.back();
        this.start(isDownloaded ? plain : selection, detail, this.subject(selection, plugin));
        this.redraw();
      } else {
        const choice = { ...removalDefaults, scope, scopes, local };
        this.openForm({ ...choice, kind: "form", operation: "install", detail });
        const request = partialRequest(clean(name), false);
        this.say(isSame ? request : "The offer changed. Check it again.", true);
      }
    });
  }
  /**
   * PBL-08: reads what a removal affects now, and only then asks. A failed read leaves
   * a question that nobody can confirm.
   */
  private async ask(form: Form): Promise<void> {
    const epoch = ++this.epoch;
    this.reading = true;
    this.dropFrame();
    const { detail } = form;
    const { dependents } = await this.options
      .perform(keyFor(detail.plugin, "info"))
      .catch(() => ({ dependents: { kind: "unknown" } as const }));
    if (epoch === this.epoch) {
      this.reading = false;
      this.position = newPosition(removalPage({ ...form, detail: { ...detail, dependents } }));
      this.redraw();
    }
  }
  /** Asks the question of a removal again, with a preview of what the lists say now. */
  private askAgain(
    { scope, local = false, keepData = false, prune = false }: PluginChange,
    plugin: PluginEntry,
  ): void {
    this.push({ kind: "document", lines: [] });
    void this.inspect(plugin, (detail) => {
      const form = { operation: "uninstall", scope, scopes: [scope], local, detail } as const;
      const choice = { ...form, keepData, prune };
      this.position = newPosition(removalPage({ ...choice, kind: "form" }));
    });
  }
  private actions(page: Page): Item[] {
    if (isForm(page)) {
      return this.heldItems(this.formActions(page));
    }

    if (isBulkPage(page)) {
      return this.bulkActions(page);
    }

    switch (page.kind) {
      case "help":
        return commands.map((verb) => ({
          id: "help-action:" + verb,
          label: verb,
          run: () => {
            this.push({ kind: "command-help", verb });
          },
        }));
      case "command-help":
        return [];
      case "apply-warning":
        return this.heldItems(this.confirmation("Install", page.install));
      case "message":
        return this.messageItems(this.current(page.message));
      case "market":
        return this.marketItems(page);
      case "root":
        return this.rootItems();
      case "filters":
      case "catalog":
      case "members":
      case "autoapply":
      case "document":
      case "info":
        return [];
      case "reset-review": {
        const buttons = this.confirmation("Reset", () => {
          if (this.isBlind()) {
            this.position.cursor = 0;
            this.dropFrame();
            return;
          }

          this.back();
          if (this.options.session.messages !== page.before || this.options.session.view !== this) {
            this.say("Reset changed. Select a scope again.", true);
            return;
          }

          this.back();
          this.runReset(page.review, page.recovery);
        });
        return this.heldItems(
          page.review.targets.some((target) => target.summary) ? buttons : buttons.slice(0, 1),
        );
      }

      case "detail":
        return this.detailItems(page);
      case "clear":
        return this.confirmation("Clear", () => {
          this.options.session.clear();
          this.back();
        });
    }
  }
  private bulkActions(page: BulkPage | ResetMenu): Item[] {
    switch (page.kind) {
      case "market-actions":
        return [
          {
            label: "Update marketplaces",
            run: () => {
              this.push({ kind: "market-scopes" });
            },
          },
          {
            label: "Autoupdate",
            run: () => {
              this.push({ kind: "market-flips", scope: "all", local: false });
            },
          },
        ];
      case "reset":
        return this.resetItems(page);
      case "import":
        return this.heldItems(
          scopeChoices.map((scope) => ({
            label: caption(scope),
            use: "import",
            ...(scope === "all" && { note: "Keep each item in its Claude Code scope" }),
            run: () => {
              this.back();
              this.runScoped(scope);
            },
          })),
        );
      case "market-scopes":
        return this.heldItems(
          scopeChoices.map((scope) => ({
            label: caption(scope),
            use: "update",
            run: () => {
              this.runMarket(scopeForm(scope));
            },
          })),
        );
      case "actions":
        return this.bulkItems();
      case "scopes":
        return this.scopeItems();
    }
  }
  private formActions(page: FormPage): Item[] {
    switch (page.kind) {
      case "change":
        return this.changeItems(page);
      case "prune":
        return this.pruneItems(page);
      case "bootstrap": {
        const run = () => {
          this.runMarket(bootstrap);
        };

        return [{ label: "Bootstrap", run }];
      }

      case "market-flips":
        return this.flipItems(page);
      case "market-form":
        return [
          this.layerItem(page),
          {
            label: marketFormLabel(page.action),
            run: () => {
              this.submitMarketForm(page);
            },
          },
        ];
      case "add":
        return this.addItems(page);
      case "form":
        return this.formItems(page);
      case "batch":
        return this.batchItems(page);
      case "market-remove": {
        const { command, preview } = page;
        const items = this.confirmation("Remove", () => {
          this.runMarket(command);
        });
        return marketRemovalQuestion(preview, command).canRun ? items : items.slice(0, 1);
      }

      case "remove": {
        const submit = () => {
          this.submit(page);
        };

        const items = this.confirmation("Uninstall", submit);
        const { canRun } = removalQuestion(page.expectedRemoval, page.detail.dependents);
        return canRun ? items : items.slice(0, 1);
      }
    }
  }
  private rootItems(): Item[] {
    const run = () => {
      this.openBootstrap();
    };

    if (this.isBlank()) {
      const add = () => {
        this.openAdd();
      };

      const isMarkets = this.tab === "Marketplaces";
      return [isMarkets ? { label: "Add marketplace", run: add } : { label: "Bootstrap", run }];
    }

    if (this.tab === "Pending") {
      return this.pendingItems();
    }

    if (this.tab !== "Settings") {
      return [];
    }

    const note =
      typeof this.autoapply === "object"
        ? autoapplySummary(this.autoapply)
        : cut(this.autoapply ?? "Reading settings…", this.width - 8);
    const open = () => {
      if (!this.refuses()) {
        this.push({ kind: "autoapply", scope: "user", local: false });
        void this.loadAutoapply();
      }
    };

    return [
      { label: "Autoapply", note, run: open },
      {
        label: "Import",
        note: "Add marketplaces and plugins from Claude Code",
        run: () => {
          this.push({ kind: "import" });
        },
      },
      {
        label: "Reset",
        note: "Preview a rebuild from the existing configuration",
        run: () => {
          if (!this.refuses()) {
            const page: ResetMenu = { kind: "reset", keepData: false };
            this.push(page);
            void this.readReset(page);
          }
        },
      },
      this.reloadItem(),
      {
        label: "Help",
        note: "Keys, plugin states and the command reference",
        run: () => {
          this.push({ kind: "help" });
        },
      },
    ];
  }

  private resetItems(page: ResetMenu): Item[] {
    const choices = scopeChoices.map((scope): Item => ({
      label: caption(scope),
      use: "preview",
      ...(scope === "all" && page.hint && { note: page.hint }),
      run: () => {
        void this.readReset(page, scope);
      },
    }));
    return this.heldItems([
      ...choices,
      {
        label: "Keep data",
        checked: page.keepData,
        run: () => {
          page.keepData = !page.keepData;
        },
      },
    ]);
  }

  private async retryReset(
    id: number,
    selection: Extract<Message["selection"], { action: "reset" }>,
    confirm: boolean,
  ): Promise<void> {
    const remaining = confirm ? this.retryScopes : selection.remaining;
    const scope = remaining.length === 1 ? at(remaining, 0) : "all";
    this.retryScopes = [];
    const { session } = this.options;
    const before = session.messages;
    const epoch = ++this.epoch;
    this.reading = "reset";
    this.dropFrame();
    const review = await this.options.reviewReset(resetArgs(scope, selection.keepData));
    const current =
      selection.recovery && scope !== "all"
        ? await this.options.reviewReset(resetArgs("all", selection.keepData))
        : review;
    if (epoch !== this.epoch) {
      return;
    }

    this.reading = false;
    if (session.view !== this || this.work || before !== session.messages) {
      this.say("Reset changed. Open the message again.", true);
      this.redraw();
      return;
    }

    if (typeof review === "string" || typeof current === "string") {
      this.say("Cannot preview Reset. Open the message again.", true);
      this.redraw();
      return;
    }

    this.retryScopes = resetRetryScopes(
      remaining,
      review,
      selection.recovery ? current : undefined,
    );
    if (!this.retryScopes.length) {
      session.retireRetry(id);
      if (confirm) {
        this.say("Nothing left to retry.", false);
      }
    } else if (confirm) {
      this.push({
        kind: "reset-review",
        review,
        before,
        ...(selection.recovery && { recovery: true }),
      });
    }

    this.redraw();
  }

  private async readReset(page: ResetMenu, scope?: ScopeChoice): Promise<void> {
    const epoch = ++this.epoch;
    const { session } = this.options;
    const before = session.messages;
    this.reading = "reset";
    this.dropFrame();
    const result =
      scope === undefined
        ? await this.options.resetHint()
        : await this.options.reviewReset(resetArgs(scope, page.keepData));
    if (epoch !== this.epoch || this.page !== page) {
      return;
    }

    this.reading = false;
    if (session.view !== this || this.work || before !== session.messages) {
      this.say("Reset changed. Select a scope again.", true);
    } else if (typeof result !== "string") {
      this.push({ kind: "reset-review", review: result, before });
    } else if (scope === undefined) {
      page.hint = result;
    } else {
      this.say(result, true);
    }

    this.redraw();
  }

  /** Any change can finish while the user is reviewing Pending. */
  private refreshPending(): Promise<void> | undefined {
    return this.tab === "Pending" ? this.loadPending() : undefined;
  }
  private async loadPending(): Promise<void> {
    const epoch = ++this.epoch;
    const current = () => epoch === this.epoch && this.tab === "Pending";
    this.plans = undefined;
    // Passing through this tab in a burst of keys needs no file reads.
    await Promise.resolve();
    if (!current()) {
      return;
    }

    const plans = await this.options.readPending().catch(() => []);
    if (current()) {
      this.plans = plans;
      this.redraw();
    }
  }
  private async reviewImport(
    message: Message,
    remaining: readonly Scope[],
    retry: boolean,
  ): Promise<void> {
    const { session } = this.options;
    const before = session.messages;
    const epoch = ++this.epoch;
    this.reading = true;
    this.retryScopes = [];
    this.dropFrame();
    const scopes = await this.options.reviewImport(remaining);
    if (epoch !== this.epoch) {
      return;
    }

    this.reading = false;
    if (
      session.view !== this ||
      this.work ||
      session.messages !== before ||
      !before.includes(message)
    ) {
      this.say("Import changed. Open the message again.", true);
    } else if (!scopes) {
      this.say("Cannot check Import. Close the browser and try again.", true);
    } else if (!scopes.length) {
      session.retireRetry(message.id);
      if (retry) {
        this.say("Nothing left to retry.", false);
      }
    } else if (retry) {
      this.back();
      this.runScoped(scopes.length === 1 ? at(scopes, 0) : "all", true);
    } else {
      this.retryScopes = scopes;
    }

    this.redraw();
  }
  private async reviewApply(id: number, showPlan: boolean): Promise<void> {
    const epoch = ++this.epoch;
    this.reading = true;
    this.retryScopes = [];
    this.dropFrame();
    const plans = await this.options.readPending().catch(() => []);
    if (epoch !== this.epoch) {
      return;
    }

    this.reading = false;
    const message = this.options.session.messages.find((entry) => entry.id === id);
    const selection = message?.selection;
    if (selection?.action === "apply" && selection.remaining) {
      this.retryScopes = selection.remaining.filter((scope) =>
        plans.some((plan) => plan.scope === scope && plan.review),
      );
    }

    if (!plans.length) {
      this.say("Cannot read pending changes.", true);
    } else if (showPlan) {
      this.showApplyReview(plans);
    }

    this.redraw();
  }
  private showApplyReview(plans: readonly PendingScope[]): void {
    const scopes = this.retryScopes;
    if (!scopes.length) {
      this.say("Nothing left to retry.", false);
      return;
    }

    this.scopes.Pending = scopes.length === 1 ? at(scopes, 0) : "all";
    this.openTab("Pending", plans);
  }
  private pendingItems(): Item[] {
    if (!this.plans) {
      return [];
    }

    const items: Item[] = [];
    const scopes = new Map<Scope, PendingReview>();
    for (const { scope, review } of this.plans) {
      if (review && (this.scope === "all" || this.scope === scope)) {
        scopes.set(scope, review);
      }
    }

    if (scopes.size) {
      const target = scopes.size === 1 ? caption(at([...scopes.keys()], 0)) : "all pending";
      items.push({
        id: "apply",
        label: "Apply " + target + " changes",
        run: () => {
          this.runScoped(scopes);
        },
      });
    }

    if (this.options.session.reloadDue) {
      items.push({ ...this.reloadItem(), note: "Activate applied changes in Pi" });
    }

    return items;
  }

  private runReset(review: ResetReview, recovery?: true): void {
    const { scope, keepData } = review;
    const selected = review.targets.map((target) => target.scope);
    const args = resetArgs(scope ?? "all", keepData);
    const where = resetScopeNames(review) + (selected.length === 1 ? " scope" : " scopes");
    this.submitScoped({
      selection: {
        action: "reset",
        scope,
        keepData,
        ...((recovery ?? review.targets.some((target) => target.generation !== undefined)) && {
          recovery: true,
        }),
      },
      selected,
      args,
      verb: "Resetting",
      target: where,
      success: "Reset " + where + ".",
      run: () => this.options.confirmReset(args, review),
    });
  }

  /** All three commands can change several lists before a later scope fails. */
  private runScoped(request: ReadonlyMap<Scope, PendingReview> | ScopeChoice, retry = false): void {
    if (this.refuses()) {
      return;
    }

    const importing = typeof request === "string";
    const action = importing ? "import" : "apply";
    let selected: Scope[];
    if (importing) {
      selected = request === "all" ? ["project", "user"] : [request];
    } else {
      selected = [...request.keys()];
    }

    const scope = selected.length === 1 ? selected[0] : undefined;
    const args = scope ? "--scope " + scope : "";
    const where = scope ? caption(scope) + " scope" : "both scopes";
    const success =
      (importing ? "Imported from Claude Code into " : "Applied the changes of ") + where + ".";
    this.submitScoped({
      selection: { action, scope },
      selected,
      args,
      verb: importing ? "Importing" : "Applying",
      target: importing ? "from Claude Code" : "pending changes",
      success,
      run: () =>
        importing
          ? this.options.importSettings(request, retry)
          : this.options.applyPending(request, args),
    });
  }

  private submitScoped({
    selection,
    selected,
    args,
    verb,
    target,
    success,
    run,
  }: {
    selection:
      | { action: "import" | "apply"; scope: Scope | undefined }
      | { action: "reset"; scope: Scope | undefined; keepData: boolean; recovery?: true };
    selected: Scope[];
    args: string;
    verb: Work["verb"];
    target: string;
    success: string;
    run: () => Promise<ScopedResult>;
  }): void {
    const { action, scope } = selection;
    const work: Work = {
      verb,
      target,
      place: "",
      from: scope,
      start: this.position,
      mark: markOf(this.position),
      isRunning: true,
    };
    this.endNotice();
    this.track(work, async () => {
      const { session } = this.options;
      const outcome = await run();
      if (outcome.reload) {
        session.changed();
      }

      let text = outcome.success ?? success;
      if (outcome.isError || outcome.warning) {
        text =
          (outcome.failure ?? outcome.lines[0] ?? caption(action) + " failed.") + " See Messages.";
      }

      if (outcome.reload) {
        text += " Reload to activate.";
      }

      const remaining = outcome.remaining ?? (outcome.isError ? selected : []);
      const id = session.add({
        lines: [text, ...outcome.lines],
        commands: [("/claude:plugin " + action + " " + args).trimEnd()],
        selection: { ...selection, remaining },
        scopes: selected,
        from: scope,
        mayRetry: remaining.length > 0,
        unfinished: undefined,
        isError: outcome.isError,
      });
      const markets = await session.view?.options.refresh().catch(() => undefined);
      const { view } = session;
      if (!view) {
        return;
      }

      if (markets) {
        await view.renewAfterApply(markets);
      } else {
        text += " Could not refresh the browser. Close it and try again.";
        session.amend(id, [text, ...outcome.lines]);
      }

      await view.refreshPending();
      if (view.position !== work.start) {
        return;
      }

      if (view.tab !== "Messages") {
        view.say(text, outcome.isError);
      } else if (markOf(view.position) === work.mark) {
        view.position = newPosition(view.page);
      }
    });
  }

  private get readingSettings(): boolean {
    return this.tab === "Settings" && this.autoapply === undefined;
  }
  private async loadAutoapply(): Promise<void> {
    const epoch = ++this.epoch;
    this.autoapply = undefined;
    const result = await this.options.readAutoapply();
    if (epoch === this.epoch && this.tab === "Settings") {
      this.autoapply = result;
      // Only the summary changes. Keep the controls live until Pi draws the next frame.
      this.renderOpen();
    }
  }

  private cycleAutoapply({ scope, local }: AutoapplyPage): void {
    if (this.refuses() || typeof this.autoapply !== "object") {
      return;
    }

    const current = autoapplyValue(this.autoapply, scope, local);
    const next = current ? "off" : "inherit";
    const value = current === undefined ? "on" : next;
    this.saveAutoapply({ action: "autoapply", scope, local, value });
  }

  private async reviewAutoapply(
    id: number,
    selection: AutoapplyChange,
    retry: boolean,
  ): Promise<void> {
    const epoch = ++this.epoch;
    this.reading = true;
    this.dropFrame();
    const status = await this.options.readAutoapply();
    if (epoch !== this.epoch) {
      return;
    }

    this.reading = false;
    const { scope, local, value } = selection;
    const desired = value === "inherit" ? undefined : value === "on";
    const { session } = this.options;
    if (typeof status !== "string" && autoapplyValue(status, scope, local) === desired) {
      session.retireRetry(id);
    }

    if (retry) {
      this.back();
      if (typeof status === "string") {
        this.say(status, true);
      } else if (!session.messages.some((message) => message.id === id && message.mayRetry)) {
        this.say("Nothing left to retry.", false);
      } else if (!this.refuses()) {
        this.saveAutoapply(selection);
      }
    }

    this.redraw();
  }

  private saveAutoapply(selection: AutoapplyChange): void {
    const { scope, local, value } = selection;
    const args = value + " --scope " + scope + (local ? " --local" : "");
    const work: Work = {
      target: "Autoapply",
      place: "",
      from: scope,
      verb: "Saving",
      start: this.position,
      mark: markOf(this.position),
      isRunning: true,
    };
    this.endNotice();
    this.track(work, async () => {
      const failure = await this.options.changeAutoapply(args);
      const result = await this.options.readAutoapply();
      const isError = failure !== undefined || typeof result === "string";
      const text = shownText(
        failure ??
          (typeof result === "string"
            ? "Saved Autoapply. " + result
            : autoapplyNotice(selection, result)),
      );
      this.options.session.add({
        lines: [text],
        commands: ["/claude:plugin autoapply " + args],
        selection,
        scopes: [scope],
        from: scope,
        mayRetry: failure !== undefined,
        unfinished: undefined,
        isError,
      });
      const { view } = this.options.session;
      if (!view) {
        return;
      }

      if (view.position === work.start) {
        view.autoapply = result;
        view.say(text, isError);
      } else if (view.tab === "Settings") {
        // This browser could have read Settings before the write completed.
        await view.loadAutoapply();
      }
    });
  }
  /** The items of the form that adds a marketplace. Enter on the source runs the command too. */
  private addItems(form: AddPage): Item[] {
    const run = () => {
      const command = addCommand(form, this.source.text);
      if (command) {
        this.runMarket(command);
      } else {
        this.openField();
        this.say(sourceRequired, true);
      }
    };

    return [
      { label: "Source", run },
      this.scopeItem(form.scope, (scope) => {
        form.scope = scope;
      }),
      this.layerItem(form),
      { label: "Add marketplace", run },
    ];
  }
  private bulkItems(): Item[] {
    const run = () => {
      if (!this.refuses()) {
        this.push({ kind: "scopes" });
      }
    };

    return [
      this.changeItem("update", undefined),
      ...(this.sourceScopes(this.markets).length ? [{ label: "Fetch plugins", run }] : []),
      this.changeItem("reinstall", undefined),
      {
        label: removalLabels.prune,
        run: () => {
          if (!this.refuses()) {
            this.push({ kind: "prune", scope: this.busyScope(), dryRun: false });
          }
        },
      },
    ];
  }
  /** User, or Project when only Project holds an installation. */
  private busyScope(): Scope {
    const has = (scope: Scope) => this.markets.some((m) => m.scope === scope && m.installedCount);
    return has("project") && !has("user") ? "project" : "user";
  }
  private pruneItems(page: PrunePage): Item[] {
    return [
      this.scopeItem(page.scope, (scope) => {
        page.scope = scope;
      }),
      ...boxItems(["dryRun"], { dryRun: "Dry run" }, page),
      {
        label: caption("prune"),
        run: () => {
          const { scope, dryRun } = page;
          this.runSeveral({ action: "prune", scope, ...(dryRun && { dryRun }) });
        },
      },
    ];
  }
  /**
   * Opens the form of a command on several plugins. Each one starts with every choice off. A
   * reinstall opens on `Keep data`, so a key that repeats cannot start it (D-RG17-17).
   */
  private changeItem(
    operation: ChangePage["operation"],
    market: MarketplaceEntry | undefined,
  ): Item {
    return {
      label: caption(operation) + " plugins",
      run: () => {
        if (!this.refuses()) {
          const page: ChangePage = {
            scope: "all",
            kind: "change",
            operation,
            market,
            local: false,
            keepData: false,
          };
          const box = this.changeItems(page).findIndex(
            ({ label }) => label === removalLabels.keepData,
          );
          const initial = market ? 0 : 2;
          this.push(page, box >= 0 ? box : initial);
        }
      },
    };
  }
  /** Normal changes skip partial offers. Force applies to all eligible plugins. */
  private changeItems(page: ChangePage): Item[] {
    const { market, operation, retry } = page;
    if (retry) {
      return [
        ...boxItems(["keepData"], removalLabels, page),
        {
          label: retry.forceReinstall ? "Force reinstall" : "Reinstall",
          run: () => void this.confirmReinstall(retry, page.keepData),
        },
      ];
    }

    return [
      ...(market ? [] : [this.scopeChoice(page)]),
      this.configurations(page),
      ...(operation === "reinstall" ? boxItems(["keepData"], removalLabels, page) : []),
      {
        label: caption(operation),
        run: () => {
          this.changeSeveral(page, false);
        },
      },
      {
        label: "Force " + operation,
        run: () => {
          this.changeSeveral(page, true);
        },
      },
    ];
  }
  private configurations(page: ChangePage | FlipForm): Item {
    return {
      label: "Configurations",
      options: [
        { name: "All", selected: !page.local },
        { name: "Local only", selected: page.local },
      ],
      run: () => {
        page.local = !page.local;
        if (page.kind === "market-flips") {
          this.dropFrame();
          this.items = this.actions(page);
        }
      },
    };
  }
  private scopeChoice(page: FlipForm | ChangePage): Item {
    return {
      label: "Scope",
      options: scopeChoices.map((name) => ({ name: caption(name), selected: page.scope === name })),
      run: (index) => {
        page.scope = at(
          scopeChoices,
          index ?? (scopeChoices.indexOf(page.scope) + 1) % scopeChoices.length,
        );
        this.dropFrame();
        this.items = this.actions(page);
      },
    };
  }
  private flipItems(page: FlipForm): Item[] {
    const directions = flipButtons(this.markets, page).buttons.map(({ command, label, note }) => ({
      id: command.action,
      label,
      note,
      run: () => {
        this.runMarket(command);
      },
    }));
    return [this.scopeChoice(page), this.configurations(page), ...directions];
  }
  private changeSeveral(
    { operation: action, market, local, keepData, scope: choice }: ChangePage,
    force: boolean,
  ): void {
    const scope = market?.scope ?? (choice === "all" ? undefined : choice);
    this.runSeveral({
      action,
      ...(market && { marketplace: market.name }),
      ...(scope && { scope }),
      ...(local && { local }),
      ...(force && (action === "update" ? { partial: true } : { forceReinstall: true })),
      ...(keepData && { keepData }),
    });
  }
  /** Checks only the commands that the form showed, in the same scope and configuration. */
  private async confirmReinstall(
    retry: BulkChange | PluginChange,
    keepData: boolean,
    check?: UpdateCheck,
  ): Promise<void> {
    const fresh = await this.reread();
    if (fresh === undefined) {
      return;
    }

    const choice = keepData ? { keepData: true } : {};
    if (!fresh) {
      this.back();
      this.say("Could not refresh the browser. Close it and try again.", true);
    } else if (retry.plugin !== undefined) {
      if (isPending(this.markets, retry)) {
        const plugin = this.find(
          { name: retry.plugin, marketplace: retry.marketplace },
          retry.scope,
        );
        assert.ok(plugin);
        const command = { ...retry, ...choice };
        assert.ok(check);
        this.begin(command, this.subject(command, plugin), (work) =>
          this.execute(command, work, check),
        );
      } else {
        this.back();
        this.say("Nothing left to retry.", false);
      }
    } else {
      this.back();
      const only = retry.only
        ?.filter((command) => isPending(this.markets, command))
        .map((command) => ({ ...command, ...choice }));
      if (only?.length === 0) {
        this.say("Nothing left to retry.", false);
      } else {
        this.runSeveral({ ...retry, ...choice, ...(only && { only }) });
      }
    }

    this.redraw();
  }
  /** A retry must respect both its own preview and any newer one. */
  private boundPrune(command: BulkChange): BulkChange {
    if (command.action !== "prune" || command.dryRun) {
      return command;
    }

    assert.ok(command.scope);
    const preview = this.options.session.prunePreviews.get(command.scope);
    if (!preview) {
      return command;
    }

    const expectedOrphans = command.expectedOrphans
      ? new Set([...command.expectedOrphans].filter((key) => preview.has(key)))
      : preview;
    return { ...command, expectedOrphans };
  }
  /** Runs a change of several plugins, as its form asks for it or once more. */
  private runSeveral(selection: BulkChange): void {
    const command = this.boundPrune(selection);
    const target = "unused dependencies" + (command.dryRun ? " (dry run)" : "");
    const subject =
      command.action === "prune"
        ? { target, place: "", from: undefined }
        : this.severalSubject(command);
    this.begin(command, subject, (work) => this.execute(command, work));
  }
  private runMarket(command: MarketCommand): void {
    const prefix =
      command.action === "marketplace update" || command.action === "marketplace remove"
        ? "marketplace "
        : "";
    const name = command.marketplace ? prefix + command.marketplace : "marketplaces";
    const target = command.action === "marketplace add" ? shownSource(command.source) : name;
    const isFlip =
      command.action === "marketplace autoupdate" || command.action === "marketplace noautoupdate";
    const place = isFlip && !command.marketplace ? "in " + flipPlace(command) : "for " + name;
    const subject = {
      target: isFlip ? "autoupdate " + place : target,
      place: "",
      from: undefined,
    };
    this.begin(command, subject, (work) => this.execute(command, work));
  }
  /** The scopes to choose from. One without a source is no item, so the marker passes it. */
  private scopeItems(): Item[] {
    const sources = this.sourceScopes(this.markets);
    return scopeChoices
      .map((name) => (name === "all" ? undefined : name))
      .filter((scope) => scope === undefined || sources.includes(scope))
      .map((scope) => ({
        label: caption(scope ?? "all"),
        use: "fetch",
        run: () => {
          this.fetchSeveral({ scope });
        },
      }));
  }
  /**
   * The items of a form or of its question. They keep what was submitted until
   * the operation ends. Cancel is one of them, because it cannot stop anything.
   */
  private heldItems(items: readonly Item[]): Item[] {
    return items.map((item) => ({
      ...item,
      run: (index) => {
        if (!this.refuses()) {
          item.run(index);
        }
      },
    }));
  }
  /** The two buttons of a question. */
  private confirmation(label: string, run: () => void): Item[] {
    const cancel = () => {
      this.back();
    };

    return [
      { label: "Cancel", run: cancel },
      { label, run },
    ];
  }

  private submit(form: Form): void {
    const { operation, detail } = form;
    const { scope, local } = this.choicesOf(form);
    if (form.retryReinstall) {
      void this.confirmReinstall(
        { ...keyFor(detail.plugin, operation), scope, local },
        form.keepData,
        { kind: "update", shownOffer: form.retryReinstall === "bulk" ? "any" : shownOffer(detail) },
      );
      return;
    }

    const subject = this.subject(
      { ...keyFor(detail.plugin, operation), scope, local },
      detail.plugin,
    );
    if (operation === "install") {
      this.submitInstall({ scope, local }, detail, subject);
      return;
    }

    const command: PluginChange = {
      ...keyFor(detail.plugin, operation),
      ...(form.kind === "remove" && {
        expectedRemoval: form.expectedRemoval,
        ...chosenRemoval(form.expectedRemoval),
      }),
      scope,
      local,
      ...(operation === "update" && chosenOptions({ partial: this.needsForce(form) })),
      ...(operation === "reinstall" && form.keepData && { keepData: true }),
    };
    this.start(command, detail, subject);
  }
  private submitInstall(
    { scope, local }: Pick<Form, "scope" | "local">,
    detail: Detail,
    subject: Subject,
  ): void {
    const command: PluginChange = {
      ...keyFor(detail.plugin, "install"),
      scope,
      local,
      ...chosenOptions({ partial: needsPartial(detail.info.status) }),
    };
    this.start(command, detail, subject);
  }
  /** Reads the target configuration before starting an install. Escape cancels the read. */
  private async reviewInstall(
    scope: Scope,
    commands: readonly PluginChange[],
    start: (conflicts: readonly ApplyConflict[]) => void,
    approved: readonly ApplyConflict[] = [],
  ): Promise<void> {
    const epoch = ++this.epoch;
    this.reading = "configuration";
    this.dropFrame();
    const conflicts = await this.options.previewInstall(scope, commands).catch(() => undefined);
    if (epoch !== this.epoch) {
      return;
    }

    this.reading = false;
    if (!conflicts) {
      this.say("Cannot read " + scope + " configuration.", true);
      this.redraw();
      return;
    }

    const lines = applyWarning(scope, conflicts, approved);
    if (lines.length) {
      this.push({
        kind: "apply-warning",
        lines,
        install: () => {
          this.back();
          void this.reviewInstall(scope, commands, start, conflicts);
        },
      });
    } else {
      start(conflicts);
    }

    this.redraw();
  }
  /** Starts an operation on a plugin whose page or offer the browser just read. */
  private start(command: PluginChange, detail: Detail, subject: Subject): void {
    const { plugin, info } = detail;
    if (command.action === "update" || command.action === "reinstall") {
      const check: UpdateCheck = { kind: "update", shownOffer: shownOffer(detail) };
      this.begin(command, subject, (work) => this.execute(command, work, check));
      return;
    }

    if (command.action !== "install") {
      this.begin(command, subject, (work) => this.execute(command, work));
      return;
    }

    if (!this.findMarket(plugin.marketplace, plugin.scope)) {
      this.say(marketChangedText, true);
      return;
    }

    void this.reviewInstall(command.scope, [command], ([conflict]) => {
      const check = {
        ...this.offerCheck(plugin, command.scope),
        confirmed: info,
        disablingLayer: conflict?.layer,
      };
      this.begin(command, subject, (work) =>
        info.status === "remote" && plugin.fetchable
          ? this.installRemote(command, work, check)
          : this.execute(command, work, check),
      );
    });
  }
  /**
   * Installs a plugin whose source is not here yet (PBL-01). The typed fetch gets
   * the source and the browser reads it. The install runs only when that leaves
   * nothing out, so it never has Partial (PBL-03). Only the download can be
   * stopped (PBO-03). A stop, a closed browser and a failure end it before the
   * install begins.
   */
  private async installRemote(
    { partial: _, ...command }: PluginChange,
    work: Work,
    {
      target,
      source,
      confirmed: seen,
      disablingLayer,
    }: OfferCheck & { readonly confirmed: PluginInfoRow },
  ): Promise<Outcome> {
    const ended = {
      text: "Command failed unexpectedly.",
      success: false,
      reload: false,
      confirmed: confirmedOffer(seen, source),
    };
    const control = new AbortController();
    const isStopped = () => control.signal.aborted || this.closed;
    const { plugin, marketplace } = command;
    const key = { plugin, marketplace, scope: source.scope };
    work.verb = words.fetch.now;
    work.cancel = control;
    const download = await this.execute({ ...key, action: "fetch" }, work);
    work.cancel = undefined;
    if (isStopped()) {
      return { ...ended, canceled: true };
    }

    // There is nothing to fetch when another Pi just got the source.
    if (!download.success && !download.unchanged) {
      return { ...ended, ...download, confirmed: ended.confirmed };
    }

    work.verb = words.install.now;
    work.preparingInstall = true;
    this.options.session.view?.renderOpen();
    const read = await this.options
      .perform({ ...key, action: "info" }, { target, source })
      .catch(() => undefined);
    if (isStopped()) {
      return { ...ended, canceled: true };
    }

    const offer = read?.info;
    if (!offer || offer.status === "failed") {
      return { ...ended, text: read?.text ?? ended.text };
    }

    const kind = afterDownload(offer.status);
    if (kind === "unavailable") {
      const failure = { reason: "", causes: offer.reasons ?? [] };
      return { ...ended, text: unavailableText, outcome: { kind }, failure };
    }

    if (kind) {
      return { ...ended, outcome: { kind } };
    }

    work.preparingInstall = false;
    this.options.session.view?.renderOpen();
    const installed = await this.execute(command, work, {
      target,
      source,
      confirmed: offer,
      disablingLayer,
    });
    return { ...installed, ran: command };
  }
  private subject(command: PluginSelection, plugin: PluginEntry): Subject {
    const place = this.placeOf(command, plugin);
    return { target: clean(plugin.name), place, from: plugin.scope };
  }
  /** PBO-02: says once more what runs when something has to wait for its end. */
  private refuses(): boolean {
    this.isRefused = this.work !== undefined;
    return this.isRefused;
  }
  /**
   * PBO-02: every operation starts here, and none starts while another one runs.
   * `run` ends without an outcome when the browser closed before the command.
   */
  private begin(
    command: Command,
    subject: Subject,
    run: (work: Work) => Promise<Outcome | undefined>,
  ): void {
    if (this.refuses()) {
      return;
    }

    const work: Work = {
      ...subject,
      verb: words[command.action].now,
      start: this.position,
      mark: markOf(this.position),
      // PBO-03: a fetch writes only to a cache, so it alone can stop at any time.
      // The install of a remote plugin starts with one and brings its own control.
      cancel: command.action === "fetch" ? new AbortController() : undefined,
    };
    this.endNotice();
    this.track(work, () => this.finish(command, work, run));
  }
  private track(work: Work, run: () => Promise<void>): void {
    this.dropFrame();
    const { session } = this.options;
    session.work = work;
    this.own = work;
    this.pending = run().finally(() => {
      if (session.work === work) {
        session.work = undefined;
        session.view?.redraw();
      }
    });
  }
  /** Draws again after a change that did not come from input. */
  redraw(): void {
    this.dropFrame();
    this.renderOpen();
  }
  private renderOpen(): void {
    if (this.isOpen()) {
      this.options.tui.requestRender();
    }
  }
  /** Stops a running fetch or batch. Returns whether there was one that nobody had stopped yet. */
  private cancelWork(): boolean {
    const { work } = this;
    if (!work?.cancel) {
      return false;
    }

    work.cancel.abort();
    work.cancel = undefined;
    work.isCanceling = true;
    return true;
  }
  /** The work of a change outlives its browser, so its row draws in the one that is open. */
  private followerOf(work: Work): BulkCheck {
    return {
      kind: "bulk",
      onProgress: (event) => {
        work.progress = progressAfter(work.progress, event);
        this.options.session.view?.renderOpen();
      },
    };
  }
  private async execute(
    command: TypedCommand,
    work: Work,
    check?: OfferCheck | UpdateCheck,
  ): Promise<Outcome> {
    work.isRunning = true;
    const several =
      command.action === "fetch" && command.plugin === undefined ? command : undefined;
    const bulk = isBulkChange(command) ? command : undefined;
    const group = several ?? bulk;
    // Until the command names its plugins, only a retry knows what is left.
    let unfinished: readonly FetchedSource[] | undefined = group ? group.only : [];
    const control = work.cancel && {
      signal: work.cancel.signal,
      ...(several && { only: several.only }),
      onProgress: (event: FetchProgress) => {
        // The row of one plugin already says all.
        if (several) {
          unfinished = unfinishedAfter(unfinished, event);
          work.progress = progressAfter(work.progress, event);
          this.renderOpen();
        }
      },
    };
    // Each consent belongs to the one operation that had it.
    const seen =
      check?.kind === "update"
        ? { shownOffer: check.shownOffer }
        : { confirmed: check?.confirmed && confirmedOffer(check.confirmed, check.source) };
    try {
      const follower = bulk ? this.followerOf(work) : check;
      const outcome = await this.options.perform(command, follower, control);
      const left = outcome.bulk ? unfinishedOf(outcome.bulk) : unfinished;
      return { ...outcome, unfinished: left, ...seen };
    } catch {
      const text = "Command failed unexpectedly.";
      return { text, success: false, reload: false, unfinished, ...seen };
    }
  }
  /** The end of the text of a success. It tells the installation or its layer from another one. */
  private placeOf({ action, scope, local }: PluginSelection, plugin: PluginEntry): string {
    if (isInBoth(plugin) && (action === "disable" || action === "enable")) {
      return local ? " in Local" : " in Base";
    }

    const other = scope === "project" ? "user" : "project";
    const isApart =
      this.find(plugin, other)?.installed === true ||
      (action === "install" && this.listScope() === other);
    const preposition = action === "uninstall" ? " from " : " in ";
    return isApart ? preposition + caption(scope) + " scope" : "";
  }
  /** The scope of the list that led here. A Browse tab without a filter has none (TUI-S78). */
  private listScope(): ScopeChoice | undefined {
    const catalog = this.positions().find(({ page }) => page.kind === "catalog");
    const shown = this.tab === "Browse" ? this.scope : undefined;
    return catalog ? marketOf(catalog.page)?.scope : shown;
  }
  /** Only the page that submitted a command knows whether it came from a detail action. */
  private optionOrigin({ action }: Command): EndedOperation["origin"] {
    const { page } = this;
    if (page.kind === "form" && (action === "install" || action === "enable")) {
      return { action, source: this.offerCheck(page.detail.plugin, page.scope).source };
    }

    if (page.kind === "detail" && action === "enable") {
      return { action, source: this.offerCheck(page.plugin, page.plugin.scope).source };
    }

    return undefined;
  }
  /**
   * Runs an operation and shows its result. The session has the message before
   * the lists are read again, so that closing the browser cannot lose it.
   */
  private async finish(
    submitted: Command,
    work: Work,
    run: (work: Work) => Promise<Outcome | undefined>,
  ): Promise<void> {
    const origin = this.optionOrigin(submitted);
    const outcome = await run(work);
    work.cancel = undefined;
    if (!outcome) {
      return;
    }

    const command = outcome.ran ?? submitted;
    // The checks end also when nobody can read the lists again.
    this.options.session.view?.uncheck(outcome.unchecked ?? takenByOne(command, outcome));
    const message = this.report(command, work, outcome);
    const ask =
      origin?.action === command.action &&
      (outcome.success || outcome.outcome?.kind === "already installed");
    await this.present({ command, work, outcome, message, origin: ask ? origin : undefined });
  }
  /** Shows a result in the browser that is open now, or in the next one if that closes meanwhile. */
  private async present(ended: EndedOperation): Promise<void> {
    const { view } = this.options.session;
    if (view && !(await view.show(ended))) {
      await this.present(ended);
    }
  }
  /** A marketplace command already read both scopes for its result. Other commands read them here. */
  private async afterCommand(outcome: Outcome): Promise<readonly MarketplaceEntry[] | undefined> {
    return outcome.refreshed ?? (await this.options.refresh().catch(() => undefined));
  }
  /**
   * Shows the result of an operation, also of one that an earlier browser started.
   * Only a user who still stands where the operation started gets the page of the
   * result. Returns false when this browser closed before the lists were read.
   */
  async show({ command, work, outcome, message, origin }: EndedOperation): Promise<boolean> {
    const [result = "", ...causes] = message.lines;
    this.redraw();
    const { details } = outcome;
    const markets = details ? this.markets : await this.afterCommand(outcome);
    if (!this.isOpen()) {
      return false;
    }

    let text = result;
    const { page } = this;
    const isThere = this.position === work.start;
    const hasMoved = markOf(this.position) !== work.mark;
    let waits = isThere;
    if (markets) {
      waits = this.renew(markets, { command, outcome }) || isThere;
    } else {
      text += " Could not refresh the browser. Close it and try again.";
      this.options.session.amend(message.id, [text, ...causes]);
    }

    await this.refreshPending();
    this.endNotice();
    // Only the message of a command on several plugins has the reasons.
    const hasReasons = message.isError && isBulkChange(command);
    text += hasReasons ? " See Messages." : "";
    const pointer = !hasReasons && this.retrySelection(message, this.markets) !== undefined;
    this.notice = {
      text,
      isError: message.isError,
      hasOmissions: outcome.hasOmissions === true,
      pointer,
      waits,
      presented: false,
    };
    work.isRunning = false;
    this.own = work;
    const form = isThere ? this.formToAskAgain(page, outcome) : undefined;
    if (isThere && !form && !this.keepsForm(outcome)) {
      await this.showResult(command, outcome, {
        isFresh: markets !== undefined,
        hasMoved,
        origin,
      });
      return true;
    }

    const isRefused = isUnagreed(outcome);
    if (isRefused) {
      this.forgetOffer(command);
    }

    if (await this.askForUpdate(outcome)) {
      return true;
    }

    await this.readOpenForm(form, isThere);
    if (markets || isRefused) {
      void this.inspectOpen(isRefused);
    }

    return true;
  }
  /** PBL-07: takes a refused offer off the open pages. It is old, whatever the next read finds. */
  private forgetOffer({ plugin, marketplace, scope }: Command): void {
    const known = this.openDetail();
    const isShown = (of: PluginEntry) =>
      of.name === plugin && of.marketplace === marketplace && of.scope === scope;
    if (known && isShown(known.plugin)) {
      renewInspection(this.positions(), { ...known, offer: undefined });
    }
  }
  /** Reads what the page that stays open asks about. */
  private async readOpenForm(form: OfferForm | undefined, isThere: boolean): Promise<void> {
    if (form) {
      if (this.page.kind !== form.kind) {
        this.push({ kind: "document", lines: [] });
      }

      await this.renewForm(form, offerOf(form).plugin);
    } else if (isThere && this.page.kind === "remove") {
      await this.ask(this.page);
    } else if (isThere && this.page.kind === "market-remove") {
      await this.askMarket(this.page.command);
    } else if (isThere && this.page.kind === "add") {
      // The user corrects the source next.
      this.openField();
    } else {
      this.readMissing();
    }
  }
  /**
   * PBL-07: the form of an update or reinstall that would omit more than it showed, or has no
   * consent, reads the new offer and asks again. A consent for the old offer ends. The other
   * choices stay. The page behind gets the same read, so nothing has to draw the form again.
   * It reads the offer itself when the user left the form meanwhile. Returns false when no
   * such form asks.
   */
  private async askForUpdate(outcome: Outcome): Promise<boolean> {
    const form = this.page;
    if (!isUnagreed(outcome) || !isMoveForm(form)) {
      return false;
    }

    const mark = idOf(this.actions(form)[this.position.cursor]);
    await this.openMove(form, isUnshown(outcome) ? undefined : mark);
    const { page } = this;
    if (isMoveForm(page)) {
      renewInspection(this.stack, page.detail);
    } else {
      void this.inspectOpen(true);
    }

    return true;
  }
  /**
   * PBL-03: the form to stay on, when its source got something that Pi leaves out
   * after the user read the offer. A form whose source is gone has nothing to ask.
   * Info of an unavailable plugin takes the place of the form of a checked one. The
   * new lists ended that form, so `before` is the page that it was.
   */
  private formToAskAgain(before: Page, outcome: Outcome): OfferForm | undefined {
    const isEnded = before.kind === "batch" && isBarred(outcome);
    const page = isEnded ? before : this.page;
    const isAsked =
      hasOffer(page) &&
      (isEnded || lacksConsent(outcome)) &&
      this.sourceOf(offerOf(page).plugin, this.choicesOf(page).scope) !== undefined;
    return isAsked ? page : undefined;
  }
  /**
   * Whether the form stays for another attempt: that of a batch that installed nothing
   * and left plugins on it, one whose other choice can make the change, that of a
   * Bootstrap or an Add that did not add the marketplace, and that of
   * several plugins of which none moved and one failed or was not started. The question
   * of a removal stays when it has to name more.
   */
  private keepsForm(outcome: Outcome): boolean {
    const { page } = this;
    if (!isForm(page)) {
      return false;
    }

    switch (page.kind) {
      case "market-remove":
        return outcome.market?.changedPreview === true;
      case "market-form":
      case "market-flips":
        return !outcome.success;
      case "batch":
        return outcome.installed?.length === 0;
      case "form":
        return asksForChoice(outcome);
      case "bootstrap":
      case "add":
        return outcome.market?.added === undefined;
      case "change":
      case "prune":
        return outcome.bulk !== undefined && isStuck(outcome.bulk);
      case "remove":
        return isOutdated(outcome) && this.find(page.detail.plugin, page.scope)?.installed === true;
    }
  }
  /** Returns from the operation's form or refreshes the marketplace that ran it directly. */
  private leaveForm(): void {
    if (this.page.kind === "market") {
      this.readMissing();
      return;
    }

    while (isForm(this.page) || this.page.kind === "scopes" || this.page.kind === "market-scopes") {
      this.back();
    }
  }
  /**
   * PBO-04: the session gets one message for each operation and the reload that
   * it needs, also when the browser closed before the result came.
   */
  private report(command: Command, { target, place, from }: Subject, outcome: Outcome): Message {
    const { session } = this.options;
    if (outcome.reload) {
      session.changed();
    }

    const { isError, ...end } = endOf(command, target + place, outcome);
    if (command.action === "prune" && !isError && outcome.bulk) {
      const { scope } = command;
      assert.ok(scope);
      if (command.dryRun) {
        session.prunePreviews.set(scope, new Set(outcome.bulk.members.map(({ name }) => name)));
      } else {
        session.prunePreviews.delete(scope);
      }
    }

    const { plugin: name, marketplace } = command;
    const isStillDependency =
      command.action === "install" &&
      name !== undefined &&
      !outcome.success &&
      isDependencyIn(this.markets, { name, marketplace }, command.scope);
    const notes = [
      ...(outcome.notes ?? []),
      // The row alone would read as if the plugin were not there.
      ...(isStillDependency ? ["It is installed as a dependency."] : []),
    ].flatMap((note) => note.split("\n"));
    const text = [end.text, ...notes].map(shownText).filter(Boolean).join(" ");
    const causes = end.causes.map(shownText).filter(Boolean);
    const [only, ...others] = outcome.installed ?? [];
    const message: Omit<Message, "id"> = {
      lines: [text, ...causes],
      isError,
      scopes: scopesOf(command),
      commands: shownCommands(command, outcome.market),
      selection: selectionOf(command, outcome.market),
      from,
      mayRetry: isError && isRepeatable(command, outcome),
      unfinished: outcome.unfinished,
      needing: outcome.needing,
      confirmed: outcome.confirmed,
      // PBL-07: after an end that asks again, only a new answer is a consent.
      ...(outcome.shownOffer && canRepeat(outcome.change) && { shownOffer: outcome.shownOffer }),
      ...(only && !others.length && { installed: only }),
    };
    return { ...message, id: session.add(message) };
  }
  private restoreList(root: Position, catalog: Position | undefined): boolean {
    if (catalog?.page.kind !== "catalog") {
      return true;
    }

    const entry = this.lists.marketplaces(this.query, this.scope).find(({ id }) => id === root.id);
    if (!entry) {
      return false;
    }

    const { market } = entry.record;
    const query = market.plugins.length ? catalog.page.query : "";
    this.push(entry.record);
    this.push({ kind: "catalog", market, query }, catalog.cursor);
    this.position.offset = catalog.offset;
    this.position.id = catalog.id;
    this.entries();
    return this.position.id === catalog.id;
  }
  /**
   * Takes lists that were just read. Every open page keeps its place, its search
   * and its marked item. Returns whether another record has the marker.
   */
  private renew(
    markets: readonly MarketplaceEntry[],
    ended?: Pick<EndedOperation, "command" | "outcome"> | "apply",
  ): boolean {
    const positions = this.positions();
    const marks = positions.map(({ page, cursor }) => idOf(this.actions(page)[cursor]));
    const { id } = this.position;
    this.dropFrame();
    this.checked = afterRefresh(this.checked, this.markets, markets);
    this.filters = { ...this.filters, off: keptNames(this.filters.off, markets) };
    this.markets = markets;
    this.lists = createBrowserList(markets);
    // A field that is open keeps its text, also over a list that is empty now.
    for (const tab of tabs.filter((name) => !this.editing || name !== this.tab)) {
      if (!this.hasRecords(tab)) {
        this.queries[tab] = "";
      }
    }

    const records = {
      market: (name: string, scope: Scope) => this.findMarket(name, scope),
      plugin: (plugin: PluginEntry) => this.find(plugin, plugin.scope),
    };
    renewPages(positions, records);
    for (const [index, mark] of marks.entries()) {
      if (mark !== undefined) {
        this.markAction(at(positions, index), mark);
      }
    }

    if (
      this.page.kind === "market-remove" &&
      !this.findMarket(this.page.command.marketplace, this.page.command.scope)
    ) {
      this.back();
    }

    if (this.page.kind === "market-form") {
      const { name, scope } = this.page.market;
      if (this.findMarket(name, scope)?.layer !== "both") {
        this.back();
      }
    }

    if (ended === "apply") {
      this.followChecks(withoutMarket(this.positions(), "apply", records));
    } else if (
      ended?.outcome.market?.removedRecord &&
      ended.command.action === "marketplace remove"
    ) {
      this.followChecks(withoutMarket(this.positions(), ended.command, records));
    } else {
      this.followChecks();
    }

    this.entries();
    return this.position.id !== id;
  }
  /** A surviving copy in another scope needs its own options and components. */
  private async renewAfterApply(markets: readonly MarketplaceEntry[]): Promise<void> {
    const position = this.positions().find(({ page }) => page.kind === "detail");
    const scope = position?.page.kind === "detail" ? position.page.plugin.scope : undefined;
    const mark = position && idOf(this.actions(position.page)[position.cursor]);
    this.renew(markets, "apply");
    if (position?.page.kind !== "detail" || position.page.plugin.scope === scope) {
      return;
    }

    // Until the new copy answers, an action it might lack gives way to Info.
    this.markAction(position, mark);
    position.pendingAction = mark;
    await this.inspectOpen();
    this.markAction(position, position.pendingAction);
    delete position.pendingAction;
  }
  /** Finds a marked action again. On the page of a plugin, Info takes the place of one that is gone. */
  private markAction(position: Position, mark: string | undefined): void {
    const { page, cursor } = position;
    const items = this.actions(page);
    const last = items.length - 1;
    const index = items.findIndex((item) => idOf(item) === mark);
    const neighbor = page.kind === "market-flips" ? cursor - 1 : cursor;
    const fallback = page.kind === "market" ? 0 : Math.max(0, Math.min(neighbor, last));
    const nearest = page.kind === "detail" ? last : fallback;
    position.cursor = index < 0 ? nearest : index;
  }
  /** TUI-S104: marks a new marketplace in the list. Only a search or a scope that hides it goes. */
  private markMarket(command: Command, outcome: Outcome): void {
    if (this.tab !== "Marketplaces" || !isMarketCommand(command)) {
      return;
    }

    const { marketplace, scope } = command;
    const added = this.markets.find((m) => m.name === marketplace && m.scope === scope);
    if (command.action !== "bootstrap" && command.action !== "marketplace add") {
      if ((!added || outcome.market?.removedRecord) && this.page.kind === "market") {
        this.back();
      }

      return;
    }

    if (!added) {
      return;
    }

    const indexIn = (query: string, choice: ScopeChoice) =>
      this.lists.marketplaces(query, choice).findIndex(({ record }) => record.market === added);
    if (indexIn(this.query, "all") < 0) {
      this.search("");
    }

    if (indexIn("", this.scope) < 0) {
      this.chooseScope("all");
    }

    this.entries();
    this.focus(indexIn(this.query, this.scope));
  }
  /** Goes to the page that led to the one of a plugin. Returns false when it lost the plugin. */
  private goAbove(route: readonly Position[]): boolean {
    this.stack.length = 0;
    if (this.tab === "Messages" || route.some(({ page }) => page.kind === "members")) {
      const above = route.slice(
        0,
        route.findIndex(({ page }) => page.kind === "detail"),
      );
      this.stack.push(...above.slice(0, -1));
      this.position = at(above, -1);
      return true;
    }

    this.position = at(route, 0);
    return this.restoreList(
      this.position,
      route.find(({ page }) => page.kind === "catalog"),
    );
  }
  /**
   * Shows where an operation that ended leads to (TUI-S71). A marker that the user
   * moved on the same page or list stays where it is (PBO-02).
   */
  private async showResult(
    command: Command,
    outcome: Outcome,
    {
      isFresh,
      hasMoved,
      origin,
    }: {
      readonly isFresh: boolean;
      readonly hasMoved: boolean;
      readonly origin: EndedOperation["origin"];
    },
  ): Promise<void> {
    const { page } = this;
    if (hasMoved && page.kind === "root") {
      return;
    }

    const marked =
      page.kind === "detail" && hasMoved
        ? idOf(this.actions(page)[this.position.cursor])
        : undefined;
    const route = this.positions();
    const previous = route.find((position) => position.page.kind === "detail");
    if (this.tab === "Messages" && !previous) {
      // A retry leads to its own message, which is the newest.
      this.stack.length = 0;
      this.position = newPosition(at(route, 0).page);
      return;
    }

    if (!isFresh || command.plugin === undefined || !previous) {
      this.leaveForm();
      this.markMarket(command, outcome);
      return;
    }

    if (!this.goAbove(route) || previous.page.kind !== "detail") {
      return;
    }

    const p = previous.page.plugin;
    const current = this.find(p, p.installed || !outcome.success ? p.scope : command.scope);
    if (!current || (command.action === "uninstall" && !current.installed)) {
      return;
    }

    const info = this.actions(previous.page).length - 1;
    this.push({ kind: "document", lines: [] });
    this.redraw();
    await this.inspect(current, (detail) => {
      // What failed leaves the marker on its action. The marker is on Info when that is gone.
      const isOpen = !outcome.success && !outcome.declaration && previous.cursor < info;
      const cursor = isOpen || outcome.declaration === "removed" ? previous.cursor : 0;
      const focus =
        outcome.success && command.action === "install"
          ? this.detailItems(detail).length - 1
          : cursor;
      this.position = newPosition(detail, focus);
      // Install can stand above Fetch now, and Fetch can be gone.
      const label = marked ?? resultLabels.get(command.action);
      if (label !== undefined) {
        this.markAction(this.position, label);
      }

      if (isBarred(outcome)) {
        this.stack.push(this.position);
        this.showSupport(detail.plugin, detail.info);
      } else {
        this.configureAfter(command, detail, origin, hasMoved);
      }
    });
  }
  private configureAfter(
    { plugin: name, marketplace, scope }: PluginSelection,
    detail: Detail,
    origin: EndedOperation["origin"],
    hasMoved: boolean,
  ): void {
    if (
      !origin ||
      hasMoved ||
      this.findMarket(marketplace, scope)?.sourceKey !== origin.source.sourceKey
    ) {
      return;
    }

    // Installing a second copy keeps the first detail open. The form belongs to the new copy.
    const target = this.find({ name, marketplace }, scope);
    if (target?.installed && (scope !== detail.plugin.scope || detail.info.options?.length)) {
      this.configure(target, origin.action, origin.source);
    }
  }
  private undersized(): boolean {
    const { terminal } = this.options.tui;
    return this.width < 60 || this.height < 20 || terminal.columns < 60 || terminal.rows < 20;
  }
  handleInput(data: string): void {
    if (this.closed || isKeyRelease(data)) {
      return;
    }

    if (this.optionPage) {
      this.optionPage.page.handleInput(data);
      return;
    }

    this.pointer.cancel();
    const key = parseKey(data);
    if (key === "ctrl+c" || (this.undersized() && key === "escape")) {
      this.close();
      return;
    }

    if (this.undersized()) {
      return;
    }

    if (key === "ctrl+x" && this.cancelWork()) {
      this.options.tui.requestRender();
      return;
    }

    if (key !== "escape" && this.isWaiting()) {
      return;
    }

    // Wide characters, combining marks and pastes have no key name. A field also
    // knows forms of Home and End that have none.
    if (!this.activeField && key === undefined && typedText(data) === undefined) {
      return;
    }

    this.hits = [];
    this.act(data, key);
    if (this.isOpen()) {
      this.options.tui.requestRender();
    }
  }
  /** Takes the mouse events that Pi sends in its fullscreen mode. */
  handleMouse(event: TuiMouseEvent): TuiMouseEventResult {
    const { type, button } = event;
    // Pi adds a click event after a release that did not move (TUI-S88).
    const isOther =
      type === "move" || type === "click" || button === "middle" || button === "right";
    if (this.closed || this.optionPage || isOther) {
      return { handled: true };
    }

    if (this.isBlind()) {
      this.pointer.cancel();
      return { handled: true };
    }

    this.point(event);
    if (type !== "press") {
      this.hits = [];
    }

    if (this.isOpen()) {
      this.options.tui.requestRender();
    }

    return { handled: true, capture: this.pointer.capturing, focus: true, render: true };
  }
  /** Whether the user points at a frame that no longer holds. */
  private isBlind(): boolean {
    const { terminal } = this.options.tui;
    const isResized = terminal.columns !== this.columns || terminal.rows !== this.height;
    return isResized || this.undersized();
  }
  /**
   * Whether a page is being read, or a result put other rows under the marker
   * that no frame has shown yet. An open field takes text and runs nothing.
   */
  private isWaiting(): boolean {
    const { notice } = this;
    return this.reading !== false || (!this.editing && notice?.waits === true && !notice.presented);
  }
  private point({ type, x, y, wheelDelta = 0 }: TuiMouseEvent): void {
    const { scroller } = this;
    const row = y - (this.barTop ?? Infinity);
    if (type === "press") {
      this.settleNotice();
      this.pointer.press(x, y, this.hits);
      if (scroller && x === this.width - 4 && row >= 0 && row < scroller.room) {
        this.pressScrollbar(row, scroller);
      }
    } else if (type === "release") {
      this.pointer.release(x, y, this.hits)?.();
    } else if (type === "drag" && scroller && this.pointer.grab !== undefined) {
      this.scrollTo(offsetAt(row, this.pointer.grab, scroller));
    } else {
      this.pointer.cancel();
      if (wheelDelta) {
        this.settleNotice();
        this.scrollTo(this.position.offset + Math.sign(wheelDelta));
      }
    }
  }
  /** TUI-S18: the scrollbar acts on the press, and it changes only the view. */
  private pressScrollbar(row: number, scroller: ScrollState): void {
    const { offset } = this.position;
    if (row === 0 || row === scroller.room - 1) {
      this.scrollTo(offset + (row ? 1 : -1));
      return;
    }

    let thumb = thumbOf({ ...scroller, offset });
    if (row < thumb.start || row >= thumb.start + thumb.size) {
      const jump = offsetAt(row, 0, scroller);
      this.showFrom(jump, jump);
      thumb = thumbOf({ ...scroller, offset: jump });
    }

    this.pointer.hold(Math.min(thumb.size - 1, Math.max(0, row - thumb.start)));
  }
  /** The current list and its place in a room of so many rows. */
  private windowIn(room: number): ListWindow {
    const { shown, cursor, offset } = this.position;
    const heightAt = (index: number) => this.heightOf(at(shown, index));
    return { length: shown.length, heightAt, room, cursor, offset };
  }
  /** Moves the view. The cursor moves only to stay in it (TUI-S18). */
  private scrollTo(to: number): void {
    const { scroller, position: pos } = this;
    if (!scroller) {
      return;
    }

    const offset = Math.min(scroller.lastOffset, Math.max(0, to));
    if (this.isText()) {
      pos.offset = offset;
      return;
    }

    const { end } = windowOf({ ...this.windowIn(scroller.room), cursor: offset, offset });
    if (pos.cursor < offset) {
      this.showFrom(offset, offset);
    } else if (pos.cursor >= end) {
      this.showFrom(offset, end - 1);
    } else {
      pos.offset = offset;
    }
  }
  /** Shows a list or a text from an offset on, with the cursor of a list near an index in view. */
  private showFrom(offset: number, index: number): void {
    const pos = this.position;
    pos.offset = offset;
    if (!this.isText()) {
      // A heading takes no cursor. At the top of the view only a later row is in view.
      const delta = index === offset ? 1 : 0;
      pos.cursor = index - delta;
      this.focus(index, delta);
    }
  }
  /** Whether scrolling moves a text, and no cursor with it. */
  private isText(): boolean {
    const { kind } = this.page;
    return (
      (kind === "root" && this.tab === "Pending") ||
      isDocument(this.page) ||
      kind === "message" ||
      kind === "help" ||
      isQuestion(this.page) ||
      ((kind === "form" || kind === "batch") && this.scroller !== undefined)
    );
  }
  private endNotice(): void {
    clearTimeout(this.noticeTimer);
    this.notice = undefined;
  }
  /** Any input ends a success that the user could read. An error stays (TUI-S61). */
  private settleNotice(): void {
    this.isRefused = false;
    if (!this.notice?.isError) {
      this.leaveNotice();
    }
  }
  /** Another page ends every result that the user could read. */
  private leaveNotice(): void {
    if (this.notice?.presented) {
      this.endNotice();
    }
  }
  /** A success goes by itself, counted from its first frame. */
  private startNoticeTimer(): void {
    this.noticeTimer = setTimeout(() => {
      this.endNotice();
      this.dropFrame();
      this.options.tui.requestRender();
    }, NOTICE_MS).unref();
  }
  private offersHelp(): boolean {
    return (
      !this.activeField &&
      !this.isWaiting() &&
      !(this.tab === "Pending" && !this.plans) &&
      this.page.kind !== "help" &&
      this.page.kind !== "command-help"
    );
  }
  private act(data: string, key: string | undefined): void {
    this.settleNotice();
    const control = this.controls().find((c) => c.key === key);
    if (key === "escape") {
      this.escape();
    } else if (key === "ctrl+r" && this.options.session.reloadDue) {
      this.reloadNow();
    } else if (control && !(this.editing && key === "ctrl+a")) {
      this.editor.endChain();
      control.run();
    } else if (this.sourceField) {
      this.editSource(data, key);
    } else if (this.editing) {
      this.edit(data, key);
    } else if (typedText(data) === "?" && this.offersHelp()) {
      this.push({ kind: "help" });
    } else if (key === "i" && this.members().length) {
      this.installChecked();
    } else if (!this.startSearch(data) && key !== undefined) {
      this.navigate(key);
    }
  }
  /** TUI-S23: the text of the field goes first, then the field, the search and the page. */
  private escape(): void {
    if (this.editing) {
      this.editing = this.editor.text !== "";
      this.editor.clear();
      this.searchTyped();
    } else if (this.query) {
      this.search("");
    } else {
      // The operation is over, and only the page of its result was still being read.
      // An older result can also show while a browser above this one started another.
      if (this.notice) {
        this.release();
      }

      this.back();
    }
  }
  private edit(data: string, key: string | undefined): void {
    const step = tabSteps[key ?? ""];
    if (key === "enter" || key === "down") {
      this.editing = false;
      if (this.page.kind === "filters") {
        this.moveTo(this.firstMatch());
      }
    } else if (step !== undefined && this.page.kind === "root" && !this.editor.text) {
      this.openTab(tabAfter(this.tab, step));
    } else if (this.editor.handle(data)) {
      this.searchTyped();
    }
  }
  /** TUI-S89: in the source, Enter runs the command and Down goes to the choices. */
  private editSource(data: string, key: string | undefined): void {
    if (key === "enter" || key === "down") {
      this.select(key, false);
    } else {
      this.source.handle(data);
      if (this.source.text.trim() && this.notice?.text === sourceRequired) {
        this.endNotice();
      }
    }
  }
  /** The first marketplace that the search of Filters found, or no index. */
  private firstMatch(): number {
    const rows = this.entries();
    return this.query ? rows.findIndex(({ record }) => isFilter(record) && !!record.scopes) : -1;
  }
  /** TUI-S34: text typed on a list starts a new search, and a slash starts an empty one. */
  private startSearch(data: string): boolean {
    const text = typedText(data);
    if (text === undefined || text === " " || text === "?" || !this.hasField()) {
      return false;
    }

    this.editor.open(text === "/" ? "" : text);
    this.editing = true;
    this.searchTyped();
    return true;
  }
  /** Shows a tab. A click on one also leaves the pages above it. */
  private openTab(tab: Tab, plans?: readonly PendingScope[]): void {
    this.leaveNotice();
    this.dropFrame();
    this.editing = false;
    this.stack.length = 0;
    this.tab = tab;
    this.position = newPosition({ kind: "root" });
    if (plans) {
      this.plans = plans;
    } else if (tab === "Pending") {
      void this.loadPending();
    } else if (tab === "Settings") {
      void this.loadAutoapply();
    }
  }
  /** Gives the keyboard to the field of the page, with the caret after its text (TUI-S86). */
  private openField(): void {
    if (this.page.kind === "add") {
      this.position.cursor = 0;
      this.source.moveToEnd();
    } else if (this.editing) {
      this.editor.moveToEnd();
    } else {
      this.editor.open(this.query);
      this.editing = true;
    }
  }
  private navigateAutoapply(page: AutoapplyPage, key: string): void {
    if (key === "right" || key === "left") {
      page.local = key === "right";
    } else if (key === "up" || key === "down") {
      page.scope = key === "up" ? "user" : "project";
    } else if (key === "space" || key === "enter") {
      this.cycleAutoapply(page);
    }
  }
  private navigate(key: string): void {
    const pos = this.position;
    const horizontal = key === "right" || key === "left";
    const step = tabSteps[key];

    if (step !== undefined && pos.page.kind === "root") {
      this.openTab(tabAfter(this.tab, step));
    } else if (pos.page.kind === "autoapply") {
      this.navigateAutoapply(pos.page, key);
    } else if (isQuestion(pos.page) && horizontal) {
      pos.cursor = key === "left" ? 0 : 1;
    } else if (isQuestion(pos.page) && step !== undefined) {
      pos.cursor = 1 - pos.cursor;
    } else if (key === "up" && this.isAtTop() && this.hasField()) {
      this.openField();
    } else {
      this.select(key, horizontal);
    }
  }
  /** Whether the first row shows, and no row above the cursor can take it. */
  private isAtTop(): boolean {
    return !this.entries().length || (this.isOnFirst() && this.position.offset === 0);
  }
  /** Whether the cursor is on the first row that takes it. In Filters a heading stands on top. */
  private isOnFirst(): boolean {
    const { cursor, page } = this.position;
    return cursor === (page.kind === "filters" ? 1 : 0);
  }
  private select(key: string, horizontal: boolean): void {
    const pos = this.position;
    const record = this.entries()[pos.cursor]?.record;
    const item = this.markedItem();
    if (record && isFilter(record)) {
      this.selectFilter(record, key);
    } else if (record && key === "enter") {
      this.open(record);
    } else if (key === "enter" || (item && takesKey(item, key, horizontal))) {
      item?.run();
    } else if (key === "space" && record && isPlugin(record)) {
      this.pressSpace(record);
    } else {
      this.move(key);
    }
  }
  private selectFilter(row: FilterRow, key: string): void {
    const used = key === "enter" || (key === "space" && row.checked !== undefined);
    const filters = used ? row.use?.() : undefined;
    if (filters) {
      this.filters = filters;
    } else {
      this.move(key);
    }
  }
  /** What Space does with a plugin. On a list with boxes, only a box takes it. */
  private pressSpace(p: PluginEntry): void {
    if (this.page.kind === "root" && this.tab === "Installed") {
      this.toggle(p);
    } else if (this.page.kind === "members") {
      this.check(p);
      // Removing a plugin can give the form another scope choice above this row.
      this.markAction(at(this.stack, -1), "selected");
      this.dropFrame();
      this.followChecks();
    } else if (this.hasBoxes() && isAddable(p)) {
      this.check(p);
    }
  }
  /** TUI-S31: the change runs from the list. The plugin must be readable first. */
  private toggle(p: PluginEntry): void {
    const action = p.status === "disabled" ? "enable" : "disable";
    this.change({ ...keyFor(p, action), local: p.toggleLocal }, p);
  }
  private change(command: PluginChange, p: PluginEntry): void {
    this.begin(command, this.subject(command, p), async (work) => {
      const details = await this.unreadable(p);
      if (this.closed) {
        return undefined;
      }

      const lead = caption(command.action) + " failed for " + p.name + " [" + p.scope + "]. ";
      const text = lead + "Cannot inspect this plugin.";
      return details
        ? { text, success: false, reload: false, details, unfinished: [] }
        : this.execute(command, work);
    });
  }
  /** Reads a plugin. Returns what a failed read printed, else nothing. */
  private async unreadable(p: PluginEntry): Promise<readonly string[] | undefined> {
    try {
      const { info, text } = await this.options.perform(keyFor(p, "info"));
      const isRead = info?.name === p.name && info.status !== "failed";
      return isRead ? undefined : text.split("\n");
    } catch {
      return [];
    }
  }
  /** The item with the marker. On the page of a message, only an action in view has it. */
  private markedItem(): Item | undefined {
    const { position: pos, sheet } = this;
    if (this.tab === "Pending" && pos.offset && this.items[pos.cursor]?.id === "apply") {
      return undefined;
    }

    const { cursor, isMarked } = sheet ? sheetView(pos, sheet) : { ...pos, isMarked: true };
    return isMarked ? this.items[cursor] : undefined;
  }
  /** Takes a new place on the page of a message and keeps it inside the page. */
  private place(next: SheetPlace, sheet: Sheet): void {
    const { cursor, offset } = sheetView(next, sheet);
    this.position.cursor = cursor;
    this.position.offset = offset;
  }
  private move(key: string): void {
    const { sheet, position: pos } = this;
    const { cursor, offset, page } = pos;
    const deltas: Record<string, number> = { down: 1, up: -1, home: -Infinity, end: Infinity };
    const delta = deltas[key] ?? 0;
    const direction = pageSteps[key];
    if (sheet) {
      const next = direction ? sheetPage(pos, sheet, direction) : sheetStep(pos, sheet, delta);
      this.place(next, sheet);
    } else if (direction) {
      this.turnPage(direction);
    } else if (
      this.tab === "Pending" &&
      this.scroller &&
      delta &&
      ((delta > 0 && offset < this.scroller.lastOffset) || (delta < 0 && offset > 0))
    ) {
      this.scrollTo(offset + delta);
    } else if (isDocument(page) || isQuestion(page)) {
      this.scrollTo(offset + delta);
    } else {
      this.moveTo(cursor + delta, delta);
    }

    if (this.isOnSource()) {
      this.openField();
    }
  }
  private turnPage(direction: 1 | -1): void {
    // The height of a page is unknown until the next frame.
    if (!this.columns) {
      return;
    }

    const { scroller } = this;
    if (this.isText()) {
      this.scrollTo(this.position.offset + direction * (scroller?.room ?? 0));
    } else if (scroller) {
      const next = pageMove(this.windowIn(scroller.room), direction);
      this.showFrom(next.offset, next.cursor);
    } else {
      this.moveTo(direction * Infinity);
    }
  }
  private moveTo(index: number, delta = 0): void {
    this.focus(index, delta);
    // The heading above the first box of Filters shows with that box. The offset
    // of a form belongs to its Info, which only a page key and the wheel move.
    if (this.isOnFirst() && !this.isText()) {
      this.position.offset = 0;
    }
  }

  private accent(value: string): string {
    return this.options.theme.fg("accent", value);
  }
  private muted(value: string): string {
    return this.options.theme.fg("muted", value);
  }
  private header(): Row[] {
    const { tab, width } = this;
    const { theme } = this.options;
    const open = (name: Tab) => {
      this.openTab(name);
    };

    const strip = rowOf(
      "  " + theme.bold("Plugins") + " ",
      ...tabStrip({ tab, width, messages: this.options.session.messages.length, theme, open }),
    );
    const rows: Row[] = [{ text: "" }, strip, { text: "" }];
    if (width >= 80 && width < 88) {
      return rows;
    }

    return rows.map(({ text, targets = [] }, i) => ({
      text: text + " ".repeat(width - 9 - visibleWidth(text)) + this.accent(at(logo, i)),
      targets,
    }));
  }
  /** A title or the field, which takes a click over the whole width. */
  private wideRow(text: string, run: () => void): Row {
    return { text, targets: [{ x: 2, width: this.width - 3, run }] };
  }
  /** A row of a list. It leaves out the column of the scrollbar. */
  private listRow(text: string, part: string, run: () => void): Row {
    return { text, targets: [{ x: 2, width: this.width - 6, part, run }] };
  }
  private detailTitle(plugin: PluginEntry): string {
    const status = optionStatus(plugin);
    const name = clean(plugin.displayName ?? plugin.name);
    return status ? cut(name, this.width - 6 - visibleWidth(status)) + " " + status : name;
  }
  private title(page: Exclude<Page, { kind: "root" }>): string {
    if (isQuestion(page)) {
      return questionTitle(page);
    }

    if (isBulkPage(page)) {
      return bulkTitles[page.kind];
    }

    if (isDocument(page)) {
      return documentTitles[page.kind];
    }

    switch (page.kind) {
      case "filters":
        return "Filters";
      case "change": {
        const name = page.market ? " · " + clean(page.market.name) : "";
        return caption(page.operation) + " plugins" + name;
      }

      case "prune":
      case "bootstrap":
      case "autoapply":
      case "help":
        return caption(page.kind);
      case "market-form":
        return marketFormLabel(page.action) + " · " + clean(page.market.name);
      case "add":
        return "Add marketplace";
      case "message":
        return "Message";
      case "detail":
        return this.detailTitle(page.plugin);
      case "market":
      case "catalog":
        return marketTitle(page.market);
      case "form":
        return caption(page.operation) + " · " + clean(page.detail.plugin.name);
      case "batch":
        return "Install · " + countOf(this.membersIn(page));
      case "members":
        return "Selected plugins";
    }
  }
  private fields(rows: [string, string][]): string[] {
    const lead = Math.max(...rows.map(([name]) => name.length)) + 3;
    return rows.map(
      ([name, value]) =>
        "  " +
        this.options.theme.bold(name + ":") +
        " ".repeat(lead - name.length - 1) +
        clean(value),
    );
  }
  private packed(fields: [string, string][], ...indexes: number[]): string {
    return (
      "  " +
      indexes
        .map((index) => {
          const [name, value] = at(fields, index);
          return this.options.theme.bold(name + ":") + " " + clean(value);
        })
        .join(" · ")
    );
  }
  private details(detail: Detail, space: number): string[] {
    const { plugin: p, info } = detail;
    const fields: [string, string][] = [
      ["Status", marks[p.status] + " " + statusWords(p)],
      ["Marketplace", p.marketplace],
    ];
    if (p.installed) {
      fields.push(["Scope", p.scope + layerLabels[p.layer]]);
    }

    fields.push(["Version", p.version ?? "unknown"]);
    const description = clean(info.description ?? p.description ?? "");
    const summary = componentSummary(detail.info);
    const note = pageNote(detail);
    const width = this.width - 3;
    const body = description ? proseRows(description, width) : [];
    const room = space - this.items.length - 1;
    const least = Number(!!note) + Number(!!description) + Number(!!summary);
    const packed = p.installed && room < fields.length + least;
    const head = packed
      ? [this.packed(fields, 0, 3), this.packed(fields, 1, 2)]
      : this.fields(fields);
    let free = packed ? 0 : room - head.length - least;
    const gap = (wanted: boolean) => (wanted && free-- > 0 ? [""] : []);
    const above = gap(least > 0);
    const aboveSummary = gap(!!summary && least > 1);
    const belowNote = gap(!!note && !!description);
    const row = (text: string) => (text ? ["  " + cut(text, width)] : []);
    const start = [...head, ...above, ...row(note), ...belowNote];
    const end = [...aboveSummary, ...row(summary)];
    const limit = room - start.length - end.length;
    if (body.length > limit) {
      const remainder = body.splice(limit - 1);
      body.push(cut(remainder.join(" "), width));
    }

    // A short screen has no free row to part the actions from the fields.
    const below = least || this.height >= 24 ? [""] : [];
    return [...start, ...body.map((line) => "  " + line), ...end, ...below];
  }
  /** Cuts out the visible part of a text and keeps its range and what can scroll. */
  private rowWindow<T>(rows: readonly T[], room: number): T[] {
    const offset = this.windowOffset(rows.length, room);
    return rows.slice(offset, offset + room);
  }
  private windowOffset(total: number, room: number): number {
    const lastOffset = Math.max(0, total - room);
    const offset = Math.min(this.position.offset, lastOffset);
    this.position.offset = offset;
    if (lastOffset) {
      this.scroller = { room, shown: room, total, offset, lastOffset };
      this.range = rangeText(offset, offset + room, total);
    }

    return offset;
  }
  private textWindow(rows: readonly string[], room: number): string[] {
    return this.rowWindow(rows, room).map((line) => "    " + line);
  }
  private installInfo(rows: string[], room: number): string[] {
    const visible = this.textWindow(rows, room);
    if (this.range) {
      this.range = "Info " + this.range;
    }

    return visible;
  }
  private form(form: Form | BatchForm, room: number): Line[] {
    const rows = this.choiceRows(form);
    if (isMoveForm(form)) {
      return this.moveRows(form, rows, room);
    }

    if (form.kind !== "batch" && form.operation !== "install") {
      return rows;
    }

    const trust = [
      "    " + this.options.theme.bold("⚠ Plugins can run code on your computer."),
      "      Install only plugins that you trust.",
      // The form of checked plugins needs this row for its own choices.
      ...(form.kind === "batch" ? [] : [""]),
    ];
    if (!this.showsOffer(form)) {
      return [...trust, ...rows];
    }

    const space = room - trust.length - rows.length;
    const details = infoRows(offerOf(form), "install").flatMap((line) =>
      proseRows(cleanLine(line), this.width - 7),
    );
    const lines = this.installInfo(details, space);
    if (lines.length < space) {
      lines.push("");
    }

    return [...lines, ...trust, ...rows];
  }
  private moveRows(form: Form, rows: Line[], room: number): Line[] {
    const { info, offer } = form.detail;
    const { row } = shownOffer(form.detail);
    if (form.operation === "reinstall" && !row) {
      return rows;
    }

    const line = versionLine(info.version, offer?.version);
    const versions = line ? proseRows(line, this.width - 7) : [];
    const omissions = row
      ? [omissionLine(row), ...omissionRows(row)].flatMap((text) =>
          text ? proseRows(text, this.width - 9) : [],
        )
      : [];
    const space = room - rows.length;
    // Keep short lists next to the data warning. Longer lists scroll with the version.
    if (versions.length + omissions.length <= space) {
      rows.splice(-1, 0, ...omissions.map((text) => "    " + text));
      return [...versions.map((text) => "    " + text), ...rows];
    }

    return [...this.installInfo([...versions, ...omissions], space), ...rows];
  }
  /** The choices and the action of a form. A choice with one possible value is a text at its place. */
  private choiceRows(form: Form | BatchForm): Line[] {
    const { scopes, scope, local, hasLayers } = this.choicesOf(form);
    const rows: Line[][] = this.items.map((item, index) => this.itemRows(item, index));
    if (scopes.length === 1) {
      rows.unshift(["    Scope: " + scopeNames[scope]]);
    }

    const isFetch = form.kind === "form" && form.operation === "fetch";
    if (!isFetch && !hasLayers) {
      rows.splice(1, 0, ["    Configuration: " + (local ? "Local" : "Base")]);
    }

    if (form.kind === "batch") {
      const affected = this.partialMembers(form);
      if (affected.length) {
        const warning = this.showsOffer(form)
          ? "⚠ Pi will omit unsupported components."
          : "⚠ Force omits parts of " + listOf(affected) + ".";
        rows.splice(-1, 0, ["    " + cut(warning, this.width - 6)]);
      }
    } else if (this.needsForce(form)) {
      rows.splice(-1, 0, ["    ⚠ Pi will omit unsupported components."]);
    }

    if (form.kind === "form" && form.operation === "reinstall") {
      const notes = proseRows(dataWarning, this.width - 9);
      rows.splice(
        -1,
        0,
        notes.map((line) => "    " + line),
      );
    }

    return rows.flat();
  }
  /** PBO-06: a reload also takes up what another program changed, so it needs no change here. */
  private reloadItem(): Item {
    return {
      label: "Reload now",
      note: "Reload Pi even when no plugin changes are pending",
      run: () => {
        this.reloadNow();
      },
    };
  }

  /** The items of the page. */
  private buttons(): Row[] {
    return this.items.flatMap((item, index) => this.itemRows(item, index));
  }
  /**
   * The source as the first item of its form. Without the keyboard it shows its start. A
   * text never wraps, but the hint does.
   */
  private sourceRows(): Row[] {
    const { theme } = this.options;
    const { text } = this.source;
    const label = "Source: ";
    const room = this.width - 9 - label.length;
    const paint = (row: string) => (this.isOnSource() ? this.accent(row) : row);
    const shown =
      this.sourceField?.render(room, theme, sourceExamples) ??
      (text ? cut(plain(text), room) : sourceExamples);
    const lead = "  " + paint(this.isOnSource() ? "❯ " : "  ");
    return wrapTextWithAnsi(label + shown, this.width - 9).map((row, index) =>
      this.listRow((index ? "    " : lead) + paint(row), label, () => {
        this.openField();
      }),
    );
  }
  /** The rows of an item. Each option of a choice is a target of its own (TUI-S83). */
  private itemRows({ label, options, checked, note, run }: Item, index: number): Row[] {
    const pos = this.position;
    const paint = (text: string) => (index === pos.cursor ? this.accent(text) : text);
    const lead = "  " + paint(index === pos.cursor ? "❯ " : "  ");
    if (!options) {
      const click = () => {
        if (pos.cursor === index) {
          run();
        } else {
          this.focus(index);
        }
      };

      if (checked !== undefined) {
        const row = this.listRow(lead + paint(boxOf(checked) + label), label, click);
        return [
          boxed(row, label, () => {
            pos.cursor = index;
            run();
          }),
        ];
      }

      const rows = [lead + paint(label), ...(note ? ["      " + this.muted(note)] : [])];
      return rows.map((text) => this.listRow(text, label, click));
    }

    const buttons = options.map(({ name, selected }, option) => ({
      text: choice(name, selected),
      run: () => {
        pos.cursor = index;
        if (!selected) {
          run(option);
        }
      },
    }));
    const title = label + ": ";
    const width = visibleWidth(title + buttons.map(({ text }) => text).join("  "));
    if (width > this.width - 9) {
      return buttons.map((button, i) =>
        i === 0
          ? rowOf(lead + paint(title), { ...button, text: paint(button.text) })
          : rowOf("    " + " ".repeat(title.length), button),
      );
    }

    const pieces = buttons.flatMap((button) => [
      paint("  "),
      { ...button, text: paint(button.text) },
    ]);
    return [rowOf(lead + paint(title), ...pieces.slice(1))];
  }
  /** The scopes of a fetch. One without a source says why it cannot be chosen (PBC-05). */
  private scopeRows(): Line[] {
    const { bold } = this.options.theme;
    const buttons = this.buttons();
    return [
      "    " + bold("Scope"),
      ...scopeChoices.flatMap<Line>((name) => {
        const label = caption(name);
        const button = buttons[this.items.findIndex((item) => item.label === label)];
        const reason = "      No sources need fetching in this scope";
        return button ? [button] : ["    " + bold(label), reason];
      }),
    ];
  }
  /** The form of a command on several plugins. A row without text ends the scopes. */
  private changeRows({ market, operation, retry }: ChangePage, space: number): Line[] {
    const rows: Line[][] = this.items.map((item, index) => this.itemRows(item, index));
    if (retry) {
      const commands = shownCommands(retry);
      const lines = [
        ...(retry.only ? [] : ["Retry covers every plugin in this command."]),
        ...commands,
        ...(retry.forceReinstall ? ["Force reinstall omits unsupported components."] : []),
      ];
      return [
        ...this.document(lines, space - 3),
        ...rows.slice(0, -1).flat(),
        "    " + allDataWarning,
        ...rows.slice(-1).flat(),
      ];
    }

    if (operation === "reinstall") {
      rows.splice(-2, 0, ["    " + allDataWarning]);
    }

    rows.splice(-2, 0, [
      "    " + caption(operation) + " skips partially supported plugins.",
      "    Force " + operation + " omits unsupported components.",
    ]);
    return [...(market ? ["    Scope: " + scopeNames[market.scope]] : []), ...rows.flat()];
  }
  /** Text and two buttons. Without inverse styling a marker shows the selected one (D-PBT-06). */
  private question(lines: readonly DocumentLine[], space: number): Line[] {
    const buttons = this.items.flatMap(({ label, run }, index) => {
      const text = " " + label + " ";
      const isSelected = index === this.position.cursor;
      const styled = isSelected ? this.options.theme.inverse(text) : text;
      const isPlain = isSelected && styled === text;
      return [(index ? " " : "  ") + (isPlain ? "❯" : " "), { text: styled, run }];
    });
    return [...this.document(lines, space - 2), "", rowOf(...buttons)];
  }
  private document(lines: readonly DocumentLine[], room: number): Line[] {
    const rows = lines.flatMap((line) => proseRows(line, this.width - 9));
    const visible = this.textWindow(rows, room);
    return this.scroller ? this.withScrollbar(visible, this.scroller) : visible;
  }
  private scopedExtent(
    selection: Extract<Message["selection"], { action: "apply" | "import" | "reset" }>,
  ): string {
    const [first, second] = this.retryScopes;
    if (!first) {
      return "";
    }

    if (selection.action === "import") {
      return retryExtent({ ...selection, remaining: this.retryScopes }, undefined);
    }

    const where = second ? "both scopes" : caption(first) + " scope";
    return selection.action === "reset"
      ? "Retry reviews a new Reset of " + where + "."
      : "Retry reviews all remaining changes in " + where + ".";
  }
  private message(message: Message, room: number): Line[] {
    const page = this.messagePage(message, this.width - 9);
    const selection = this.retrySelection(message, this.markets);
    const extent =
      (message.selection.action === "apply" ||
        message.selection.action === "import" ||
        message.selection.action === "reset") &&
      message.mayRetry
        ? this.scopedExtent(message.selection)
        : selection && retryExtent(selection, message.unfinished);
    const text = extent ? [...page, ...proseRows(extent, this.width - 9)] : page;
    return this.sheetRows(text, room);
  }
  private sheetRows(text: readonly string[], room: number): Line[] {
    const sheet = { text: text.length, actions: this.items.length, room };
    const { page, position } = this;
    if (page.kind === "help") {
      const prior = page.previous;
      if (
        prior &&
        (prior.text !== sheet.text || prior.room !== room) &&
        sheetView(position, prior).isMarked
      ) {
        // Keep the same command in view after a resize, even while reading its flags.
        const row = sheet.text + position.cursor;
        position.offset = Math.min(row, Math.max(position.offset, row - room + 1));
      }

      page.previous = sheet;
    }

    this.sheet = sheet;
    this.place(this.position, sheet);
    const rows = [...text.map((line) => "    " + line), ...this.buttons()];
    const visible = this.rowWindow(rows, room);
    return this.scroller ? this.withScrollbar(visible, this.scroller) : visible;
  }
  private withScrollbar(rows: readonly Line[], state: ScrollState): Row[] {
    const thumb = thumbOf(state);
    return Array.from({ length: state.room }, (_, index) => {
      const line = rows[index] ?? "";
      const text = textOf(line);
      const glyph = scrollGlyph(index, state.room, thumb);
      const bar = glyph === "┃" ? glyph : this.options.theme.fg("dim", glyph);
      return {
        ...(typeof line !== "string" && line),
        text: text + " ".repeat(this.width - 4 - visibleWidth(text)) + bar,
        bar: true,
      };
    });
  }
  private marketRows({ market, installed }: MarketPage, space: number): Line[] {
    const count = market.pluginCount;
    const noun = count === 1 ? " plugin" : " plugins";
    const fields: [string, string][] = [
      ["Source", market.source],
      ["Available", count === undefined ? "unknown" : String(count) + noun],
      ["Installed", installed.join(", ") || "none"],
      ["Autoupdate", autoupdateText(market)],
    ];
    const warnings = marketWarnings(market, this.width, space - this.items.length - 2).map(
      (line) => "    " + line,
    );
    const tall = space - this.items.length - warnings.length - 1 >= fields.length;
    const rows = tall
      ? this.fields(fields)
      : [this.packed(fields, 0), this.packed(fields, 1, 2, 3)];
    return [...rows, ...warnings, ...(tall || this.height >= 24 ? [""] : []), ...this.buttons()];
  }
  private pendingRows(space: number): Line[] {
    if (!this.plans) {
      return [];
    }

    if (!this.plans.length) {
      return ["    Cannot read pending changes.", ...this.buttons()];
    }

    const top: Line[] = this.controlRows();
    if (top.length && this.height >= 24) {
      top.push("");
    }

    const buttons = this.buttons();
    const apply = this.items[0]?.id === "apply" ? buttons.shift() : undefined;
    const plans = this.plans.filter(({ scope }) => this.scope === "all" || scope === this.scope);
    const count = plans.reduce((total, plan) => total + plan.rows.length, 0);
    const room = space - top.length - buttons.length;
    const offset = this.windowOffset(count + Number(!!apply), room);
    const lines: Line[] = apply && !offset ? [apply] : [];
    let start = Math.max(0, offset - Number(!!apply));
    for (const { scope, rows } of plans) {
      const suffix = " [" + scope + "]";
      for (const row of rows.slice(start, start + room - lines.length)) {
        lines.push("    " + safeProse(cut(clean(row), this.width - 10 - suffix.length)) + suffix);
      }

      start = Math.max(0, start - rows.length);
    }

    if (!count) {
      lines.push(...this.emptyPending());
    }

    return [
      ...top,
      ...(this.scroller ? this.withScrollbar(lines, this.scroller) : lines),
      ...buttons,
    ];
  }
  private emptyPending(): string[] {
    const where =
      this.scope !== "all" && this.hasRecords("Pending")
        ? " in " + caption(this.scope) + " scope"
        : "";
    const note = this.options.session.reloadDue ? "" : " Configuration edits appear here.";
    return proseRows("No pending changes" + where + "." + note, this.width - 9).map((line) =>
      this.options.session.reloadDue ? "    " + line : "  " + this.muted("  " + line),
    );
  }
  private autoapplyRows(page: AutoapplyPage): Line[] {
    const settings = this.autoapply;
    if (!settings) {
      return [];
    }

    if (typeof settings === "string") {
      return this.notice ? [] : proseRows(settings, this.width - 8).map((line) => "    " + line);
    }

    const row = (scope: Scope) => {
      const cell = (local: boolean) => {
        const value = autoapplyValue(settings, scope, local);
        const own = value ? "On" : "Off";
        const text = value === undefined ? "Inherit" : own;
        const marked = scope === page.scope && local === page.local;
        const label = marked ? this.accent("❯ " + text) : "  " + text;
        return {
          text: label + " ".repeat(7 - text.length),
          run: () => {
            page.scope = scope;
            page.local = local;
            this.cycleAutoapply(page);
          },
        };
      };

      return rowOf("    " + caption(scope).padEnd(10), cell(false), "    ", cell(true));
    };

    return [
      "    " + this.options.theme.bold("Scope       Base         Local"),
      row("user"),
      row("project"),
      "",
      "    " + this.options.theme.bold(autoapplySummary(settings)),
      "",
      "    Apply configuration when Pi starts or reloads.",
      "    Inherit leaves the setting unset in this file.",
      settings.trusted
        ? "    Project overrides User. Local overrides Base."
        : "    Pi ignores Project settings until you trust it.",
    ];
  }
  private body(page: Page, space: number): Line[] {
    if (isForm(page)) {
      return this.formBody(page, space);
    }

    if (isBulkPage(page)) {
      return this.bulkRows(page);
    }

    switch (page.kind) {
      case "root":
        if (this.tab === "Pending") {
          return this.pendingRows(space);
        }

        return this.tab === "Settings" ? this.buttons() : this.list(space);
      case "reset-review":
        return this.question(resetLines(page.review), space);
      case "autoapply":
        return this.autoapplyRows(page);
      case "filters":
      case "catalog":
      case "members":
        return this.list(space);
      case "message":
        return this.message(this.current(page.message), space);
      case "help":
        return this.sheetRows(
          helpRows(this.width).map((line) =>
            line.startsWith(" ") ? line : this.options.theme.bold(line),
          ),
          space,
        );
      case "command-help":
        return this.document(commandHelp(page.verb), space);
      case "document":
        return this.document(page.lines.map(cleanLine), space);
      case "info":
        return this.document(infoLines(page).map(cleanLine), space);
      case "detail":
        return [...this.details(page, space), ...this.buttons()];
      case "market":
        return this.marketRows(page, space);
      case "apply-warning":
        return this.question(page.lines, space);
      case "clear":
        return this.question(clearQuestion(this.options.session.messages.length), space);
    }
  }
  private bulkRows(page: BulkPage | ResetMenu): Line[] {
    if (page.kind === "reset") {
      const choices: Line[][] = this.items.map((item, index) => this.itemRows(item, index));
      choices.splice(scopeChoices.length, 0, [""]);
      return ["    " + this.options.theme.bold("Scope"), ...choices.flat()];
    }

    if (page.kind === "import") {
      return ["    " + this.options.theme.bold("Scope"), ...this.buttons()];
    }

    return page.kind === "market-scopes" || page.kind === "scopes"
      ? this.scopeRows()
      : this.buttons();
  }
  private formBody(page: FormPage, space: number): Line[] {
    switch (page.kind) {
      case "change":
        return this.changeRows(page, space);
      case "prune": {
        const buttons = this.buttons();
        return [...buttons.slice(0, -1), "    " + pruneWarning, ...buttons.slice(-1)];
      }

      case "bootstrap":
        return [
          "    " + this.options.theme.bold("Add the official marketplace in User scope"),
          "      Download the official catalog.",
          ...this.buttons(),
        ];
      case "market-flips": {
        const rows: Line[] = this.buttons();
        if (rows.length === 2) {
          rows.push("    " + flipButtons(this.markets, page).empty);
        }

        return rows;
      }

      case "market-form":
        return ["    Scope: " + scopeNames[page.market.scope], ...this.buttons()];
      case "add":
        return [...this.sourceRows(), ...this.buttons().slice(1)];
      case "form":
      case "batch":
        return this.form(page, space);
      case "market-remove":
        return this.question(marketRemovalQuestion(page.preview, page.command).lines, space);
      case "remove":
        return this.question(
          removalQuestion(page.expectedRemoval, page.detail.dependents).lines,
          space,
        );
    }
  }

  private empty(): string {
    const { query, scope } = this;
    if (this.page.kind === "catalog") {
      return emptyText({ place: "catalog", query });
    }

    if (this.tab === "Messages") {
      return emptyText({
        place: "messages",
        query,
        scope: this.hasRecords(this.tab) ? scope : "all",
      });
    }

    if (this.tab === "Installed") {
      return emptyText({ place: "installed", query, scope });
    }

    if (!this.markets.length) {
      const place = this.tab === "Browse" ? "browse" : "marketplaces";
      return emptyText({ place, query, blank: true });
    }

    const unrecorded = scope !== "all" && !this.markets.some((m) => m.scope === scope);
    if (this.tab === "Marketplaces") {
      return emptyText({ place: "marketplaces", query, scope, unrecorded });
    }

    return this.hasField()
      ? emptyText({ place: "browse", query, scope, unrecorded, filtered: this.isFiltered() })
      : "No plugins in your marketplaces. Add a marketplace, or update the ones you have.";
  }
  /** Whether the filters hide every plugin of Browse, also without the search. */
  private isFiltered(): boolean {
    return this.lists.filtersHideAll(this.view);
  }
  /** Draws the controls. One that does not fit starts the next row, whole. */
  private controlRows(): Row[] {
    const rows: (string | Button)[][] = [];
    for (const { pieces } of this.controls()) {
      const joined = [...(rows.at(-1) ?? []), " ", ...pieces];
      if (rows.length && visibleWidth(rowOf(...joined).text) <= this.width - 1) {
        rows[rows.length - 1] = joined;
      } else {
        rows.push(["  ", ...pieces]);
      }
    }

    return rows.map((pieces) => rowOf(...pieces));
  }
  private field(): Row[] {
    if (!this.hasField()) {
      return [];
    }

    const { theme } = this.options;
    const place = this.page.kind === "filters" ? "Marketplaces" : this.tab;
    const hint = "Search " + (this.page.kind === "catalog" ? "plugins" : nouns[place]) + "…";
    const text = this.editing
      ? "  " + this.accent("❯ ⌕ ") + this.editor.render(this.width - 7, theme, hint)
      : "    " + this.muted("⌕ ") + (plain(this.query) || this.muted(hint));
    return [
      this.wideRow(text, () => {
        this.openField();
      }),
    ];
  }
  private filterLines(row: FilterRow, selected: boolean): string[] {
    const { label, checked, scopes } = row;
    if (row.heading) {
      return ["    " + this.options.theme.bold(label)];
    }

    if (!row.use) {
      return proseRows(label, this.width - 9).map((line) => "    " + this.muted(line));
    }

    const box = checked === undefined ? "" : boxOf(checked);
    const tail = scopes ? " [" + scopes.join(", ") + "]" : "";
    const text = box + cut(clean(label), this.width - 9 - visibleWidth(box + tail)) + tail;
    return [selected ? "  " + this.accent("❯ " + text) : "    " + text];
  }
  /** Only the mark of an error has the danger color, also with the marker. */
  private messageLines(message: Message, selected: boolean): string[] {
    const { result, command } = this.messageRows(message, this.width - 9);
    const paint = (text: string) => (selected ? this.accent(text) : text);
    const lines = result.map((row, index) => {
      if (index > 0) {
        return "    " + row;
      }

      const lead = selected ? "  " + this.accent("❯ ") : "    ";
      return message.isError
        ? lead + this.options.theme.fg("error", row.slice(0, 1)) + paint(row.slice(1))
        : lead + paint(row);
    });
    return [...lines, ...command.map((row) => "      " + this.muted(row))];
  }
  private entryLines({ record, tall }: ListEntry<ListRecord>, selected: boolean): string[] {
    if (isFilter(record)) {
      return this.filterLines(record, selected);
    }

    if (isMessage(record)) {
      return this.messageLines(record, selected);
    }

    if (this.page.kind === "members" && isPlugin(record)) {
      const { first, more } = this.selectedRows(record, this.width);
      const lead = selected ? "  " + this.accent("❯ " + first) : "    " + first;
      return [lead, ...more.map((row) => "      " + this.muted(row))];
    }

    const prefix = selected ? "  " + this.accent("❯ ") : "    ";
    const focus = (text: string) => (selected ? this.accent(text) : text);
    const lines: string[] = [];
    let description: string;
    let indent = "";
    if (isMarket(record)) {
      const { market } = record;
      const label = clean(market.name) + " [" + market.scope + "]";
      lines.push(prefix + focus(cut(label, this.width - 9)));
      description = marketplaceDescription(market);
    } else {
      const box = this.boxFor(record);
      const { head, name, suffix } = labelFor(record, this.width, box, this.page.kind === "root");
      indent = " ".repeat(box.length);
      lines.push(prefix + head + focus(name) + this.muted(suffix));
      description = (record.description ?? "").replace(/ {2,}/gu, " ");
      const status = optionStatus(record);
      if (status) {
        description = status + " " + description;
      }
    }

    if (tall) {
      const room = this.width - 11 - indent.length;
      lines.push("      " + indent + this.muted(cut(safeProse(clean(description)), room)));
    }

    return lines;
  }
  /** What stands before the mark of a plugin, or nothing on a list without boxes (TUI-S25). */
  private boxFor(plugin: PluginEntry): string {
    if (!this.hasBoxes()) {
      return "";
    }

    return isAddable(plugin) ? boxOf(isChecked(this.checked, plugin)) : "    ";
  }
  /** What Enter does with a row of a list. A heading has nothing to do. */
  private useOf(record: ListRecord): (() => void) | undefined {
    if (!isFilter(record)) {
      return () => {
        this.open(record);
      };
    }

    const { use } = record;
    return (
      use &&
      (() => {
        this.filters = use();
      })
    );
  }
  private entryRows(entry: ListEntry<ListRecord>, index: number): Row[] {
    const pos = this.position;
    const { record, id } = entry;
    const lines = this.entryLines(entry, !this.editing && index === pos.cursor);
    const use = this.useOf(record);
    if (!use) {
      return lines.map((text) => ({ text }));
    }

    // TUI-S35: the first click only marks the row. It also ends typing (TUI-S42).
    const click = () => {
      const isMarked = !this.editing && index === pos.cursor;
      this.editing = false;
      this.focus(index);
      if (isMarked) {
        use();
      }
    };

    const rows = lines.map((text) => this.listRow(text, id, click));
    const change = this.boxUse(record);
    if (change) {
      // The first row of an entry has its box.
      rows[0] = boxed(at(rows, 0), id, () => {
        this.editing = false;
        this.focus(index);
        change();
      });
    }

    return rows;
  }
  /** What a click on the box of a row does, if the row has one. */
  private boxUse(record: ListRecord): (() => void) | undefined {
    if (isFilter(record)) {
      return record.checked === undefined ? undefined : this.useOf(record);
    }

    return isPlugin(record) && this.hasBoxes() && isAddable(record)
      ? () => {
          this.check(record);
        }
      : undefined;
  }
  private list(space: number): Line[] {
    const entries = this.entries();
    const lines: Line[] = [...this.controlRows(), ...this.field()];
    if (lines.length && this.height >= 24) {
      lines.push("");
    }

    const free = space - lines.length;
    if (!entries.length) {
      const text = proseRows(this.empty(), this.width - 9).slice(0, free);
      return [...lines, ...text.map((line) => "  " + this.muted("  " + line))];
    }

    const pos = this.position;
    const room = free - (free % this.unitOf(free));
    const { offset, end, lastOffset } = windowOf(this.windowIn(room));
    pos.offset = offset;
    const shown = end - offset;
    const total = entries.length;
    // Filters holds choices and no data, so its range shows only when the page scrolls.
    if (this.page.kind !== "filters" || shown < total) {
      this.range = rangeText(offset, end, total);
    }

    const rows = entries
      .slice(offset, end)
      .flatMap((entry, index) => this.entryRows(entry, offset + index))
      // One message can be taller than the list. Its page has the rest.
      .slice(0, room);
    if (shown === total) {
      return [...lines, ...rows];
    }

    this.scroller = { room, shown, total, offset, lastOffset };
    return [...lines, ...this.withScrollbar(rows, this.scroller)];
  }
  /**
   * The rows that every entry takes, or 1 when they differ. A row beyond the last
   * whole entry would hold only the scrollbar. Of the messages it looks at the
   * shown ones alone (PBC-07).
   */
  private unitOf(room: number): number {
    const { shown, tall } = this.position;
    if (this.page.kind === "members") {
      const [unit = 1, ...others] = new Set(shown.map((entry) => this.heightOf(entry)));
      return others.length || unit > room ? 1 : unit;
    }

    if (this.page.kind !== "root" || this.tab !== "Messages") {
      return 1 + Number(tall);
    }

    const { offset, end } = windowOf(this.windowIn(room));
    return 1 + Number(shown.slice(offset, end).every((entry) => this.heightOf(entry) === 2));
  }
  /** The rows of an entry. A message, a checked plugin and the sentence of Filters can take more. */
  private heightOf({ record, tall }: ListEntry<ListRecord>): number {
    if (this.page.kind === "members" && isPlugin(record)) {
      return 1 + this.selectedRows(record, this.width).more.length;
    }

    if (isMessage(record)) {
      const { result, command } = this.messageRows(record, this.width - 9);
      return result.length + command.length;
    }

    return isFilter(record) ? this.filterLines(record, false).length : 1 + Number(tall);
  }
  private toggleHint(record: PluginEntry | MarketPage): string {
    if (this.tab !== "Installed" || isMarket(record)) {
      return "";
    }

    return " · Space " + (record.status === "disabled" ? "enable" : "disable");
  }
  private fieldHint(tabHint: string): string {
    const hints = ["Type to search"];
    if (this.editor.text) {
      hints.push("← → caret");
    } else if (this.page.kind === "root") {
      hints.push(tabHint);
    }

    if (this.page.kind === "filters" && this.firstMatch() < 0) {
      hints.push("↓ / Enter filters");
    } else if (this.position.shown.length) {
      hints.push("↓ / Enter results");
    }

    return hints.join(" · ");
  }
  /** Names the key that can bring rows back to an empty list. */
  private emptyHint(install?: string): string {
    if (!this.hasField()) {
      return emptyHints(undefined, install);
    }

    const filters = this.page.kind === "root" && this.tab === "Browse";
    const isFiltered = filters && (!this.query || this.isFiltered());
    return emptyHints(isFiltered ? "filters" : "search", install);
  }
  private recordHint(record: ListRecord, wide: boolean): string {
    if (this.page.kind === "members") {
      return " · Space deselect · Enter details";
    }

    const search = " · type to search";
    if (isFilter(record)) {
      const use = record.checked === undefined ? "Enter select" : "Space toggle";
      return " · " + use + search + (wide ? " marketplaces" : "");
    }

    const enter = " · Enter " + (wide ? "details" : "open");
    return isMessage(record) ? enter : this.toggleHint(record) + enter + search;
  }
  /** The hints of a list with boxes. Without a row, `i` still installs what is checked. */
  private boxHint(record: PluginEntry | undefined): string {
    const members = this.members();
    const rows = this.position.shown.map((entry) => entry.record).filter(isPlugin);
    const install = installHint(members.length, hiddenCount(members, rows));
    if (!record) {
      return this.emptyHint(install);
    }

    const checked = isAddable(record) ? isChecked(this.checked, record) : undefined;
    return pluginHints(this.width, checked, install);
  }
  private hint(): string {
    if (this.page.kind !== "autoapply") {
      return this.navigationHint();
    }

    return typeof this.autoapply === "object" ? "↑ ↓ scope · ← → column · Space/Enter change" : "";
  }
  private navigationHint(): string {
    const wide = this.width >= 70;
    if (this.sourceField) {
      return sourceHint;
    }

    if (this.editing) {
      return this.fieldHint(wide ? "← → tabs" : "←→ tabs");
    }

    if (this.isBlank()) {
      return "Enter select";
    }

    const arrows = wide ? "↑ ↓ navigate" : "↑↓ move";
    const pos = this.position;
    const record = pos.shown[pos.cursor]?.record;
    if (this.hasBoxes()) {
      return this.boxHint(record && isPlugin(record) ? record : undefined);
    }

    if (record) {
      return arrows + this.recordHint(record, wide);
    }

    const current = this.markedItem();
    if (!current || isQuestion(this.page)) {
      return this.scroller ? this.scrollHint(wide) : this.emptyHint();
    }

    return itemHint(current, arrows, !!this.scroller, this.items.length);
  }
  private scrollHint(wide: boolean): string {
    if (this.sheet || (this.tab === "Pending" && this.items.length)) {
      return wide ? "↑ ↓ scroll · Home/End bounds" : "↑↓ scroll · Home/End";
    }

    return wide ? "↑ ↓ scroll · PgUp/PgDn page · Home/End" : "↑↓ scroll · PgUp/Dn page · Home/End";
  }
  private escapeHint(wide: boolean): string {
    if (this.editing && !this.editor.text) {
      return this.position.shown.length ? "results" : "back";
    }

    if (this.query) {
      return this.editing || !wide ? "clear" : "clear search";
    }

    return this.page.kind === "root" ? "close" : "back";
  }
  /** The range of the page, and beside it the notice of a due reload (PBO-06). */
  private rangeRow(): Row {
    const range = "  " + this.muted(this.range);
    if (!this.options.session.reloadDue) {
      return { text: range };
    }

    const text = this.accent("Changes applied. Reload now ^R");
    const run = () => {
      this.reloadNow();
    };

    return rowOf(range, this.range ? "   " : "", { text, run });
  }

  private navigationKeys(wide: boolean): string[] {
    const help: string[] = [];
    if (this.scroller && this.showsOffer(this.page)) {
      help.push("PgUp/PgDn info");
    }

    // Only a list that does not fit has more than one page (TUI-S41).
    const entries = this.tab === "Pending" ? this.items : this.position.shown;
    if (this.scroller && (this.sheet ?? entries.length) && !this.editing) {
      help.push(wide ? "PgUp/PgDn page" : "PgUp/Dn");
    }

    if (this.page.kind === "root" && !this.editing) {
      help.push(wide ? "← → tabs" : "←→ tabs");
    }

    return help;
  }

  private footer(): Line[] {
    const wide = this.width >= 70;
    const help = this.navigationKeys(wide);
    if (isQuestion(this.page)) {
      help.push(...questionKeys(this.items.length));
    }

    if (this.activeField && this.ring.latest() !== undefined) {
      help.push("Ctrl+Y paste deleted text");
    }

    help.push("Esc " + this.escapeHint(wide));

    return [
      this.rangeRow(),
      "  " + this.muted(this.hint()),
      "  " + this.muted(pageHints(help, this.offersHelp())),
    ];
  }
  /** Names the running operation. PBO-03: Cancel stands behind a fetch until its command ends. */
  private workLine(work: Work): Row {
    const row = this.isRefused ? stillRow : workRow;
    const room = this.width - 3;
    if (!work.cancel) {
      return { text: "  " + row(work, room) };
    }

    const gap = "   ";
    const text = "Cancel " + this.muted("^X");
    const run = () => {
      this.cancelWork();
    };

    return rowOf("  " + row(work, room - visibleWidth(gap + text)) + gap, { text, run });
  }
  /** What stands above the range, in at most so many rows. */
  private feedback(most: number): Line[] {
    if (this.work?.verb === "Configuring") {
      return ["  Working…"];
    }

    if (this.work) {
      const hint = closeHint(this.work, this.work === this.own);
      return ["  " + this.muted(hint), this.workLine(this.work)];
    }

    if (this.reading || (this.tab === "Pending" && !this.plans) || this.readingSettings) {
      return [this.reading === "configuration" ? "  Checking configuration…" : "  Working…"];
    }

    if (this.notice) {
      const { text, isError, pointer, presented } = this.notice;
      if (!presented && !isError) {
        this.startNoticeTimer();
      }

      this.notice.presented = true;
      const rows = noticeRows({
        text,
        isError,
        hasOmissions: this.notice.hasOmissions === true,
        pointer,
        width: this.width,
        rows: Math.min(2, most),
      });
      return rows.map((row) => "  " + this.options.theme.fg(isError ? "error" : "accent", row));
    }

    return this.marketplaceFeedback();
  }

  private marketplaceFeedback(): Line[] {
    if (this.page.kind === "root" && ["Browse", "Installed"].includes(this.tab)) {
      const broken = this.markets.find((m) => m.pluginCount === undefined);
      if (broken) {
        const text = "⊘ Cannot read " + clean(broken.name) + " [" + broken.scope + "].";
        const rows = proseRows({ inspection: text }, this.width - 4);
        return rows.map((row) => "  " + this.options.theme.fg("error", row));
      }
    }

    return [""];
  }
  /** The source may gain or lose its Info row when the width changes. */
  private resize(width: number, height: number): void {
    if (width !== this.width || height !== this.height) {
      this.pointer.cancel();
      if (this.reading === "reset") {
        this.epoch++;
        this.reading = false;
      }

      if (this.page.kind === "reset-review") {
        this.position.cursor = 0;
      }
    }

    // A frame below the minimum size remaps the cursor but draws no items.
    const markets =
      width === this.width ? [] : this.positions().filter(({ page }) => page.kind === "market");
    const marks = markets.map(({ page, cursor }) => idOf(this.actions(page)[cursor]));
    this.width = width;
    for (const [index, mark] of marks.entries()) {
      this.markAction(at(markets, index), mark);
    }

    this.height = height;
  }
  render(width: number): string[] {
    if (this.closed) {
      return [];
    }

    if (this.optionPage) {
      return this.optionPage.page.render(width);
    }

    const { columns, rows: height } = this.options.tui.terminal;
    this.resize(width, height);
    this.hits = [];
    this.barTop = undefined;
    if (this.undersized()) {
      return [
        "",
        "  " + this.accent("Plugin browser"),
        "  Resize to at least 60 columns × 20 rows.",
        "  Current: " + String(width) + " × " + String(height) + ". Escape closes.",
      ]
        .slice(height > 3 ? 0 : 1, height > 3 ? 4 : 1 + height)
        .map((line) => cut(line, width));
    }

    const most = Math.min(6, height - 17);
    const notices = this.feedback(most).slice(0, most);
    // A press clears the notice. Its rows stay free until the release, so that the
    // release finds the same target (TUI-S81).
    while (this.pointer.capturing && notices.length < this.noticeRows) {
      notices.push("");
    }

    this.noticeRows = notices.length;
    const page = this.page;
    const lines: Line[] = this.header();
    if (page.kind !== "root") {
      lines.push(
        this.wideRow("  " + this.accent("‹ " + this.title(page)), () => {
          this.escape();
        }),
      );
      if (height >= 24) {
        lines.push("");
      }
    }

    this.range = "";
    this.scroller = undefined;
    this.sheet = undefined;
    this.items = this.actions(page);
    this.entries();
    this.focus(this.position.cursor);
    const bottom = height - notices.length - 3;
    lines.push(...this.body(page, bottom - lines.length));
    while (lines.length < bottom) {
      lines.push("");
    }

    lines.push(...notices, ...this.footer());
    this.placeTargets(lines, bottom + (this.work ? 1 : 0));
    this.columns = columns;
    return lines.map((line) => cut(textOf(line), width - 1));
  }
  /** While another page is read, only the row of a fetch acts, with its Cancel. */
  private placeTargets(lines: readonly Line[], workRow: number): void {
    const isWaiting = this.isWaiting();
    if (isWaiting) {
      this.scroller = undefined;
    }

    for (const [y, line] of lines.entries()) {
      if (typeof line !== "string" && (!isWaiting || y === workRow)) {
        this.hits.push(...(line.targets ?? []).map((target) => ({ ...target, y })));
        this.barTop ??= line.bar ? y : undefined;
      }
    }
  }
}
