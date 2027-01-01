import { toUSVString } from "node:util";

import { isMarketplaceOptions, parsePluginSource } from "../../domain/source.ts";

import { extractEnabledPluginRefs } from "./refs.ts";

import type { Scope } from "../../shared/types.ts";
import type {
  ClaudeImportPlan,
  EnabledPluginRef,
  ImportDiagnostic,
  MarketplaceSourcePlanResult,
  PlannedMarketplaceSource,
  PlannedPluginImport,
  ScopedClaudeImportPlan,
  ScopedClaudeImportPlanInput,
  SkippedPluginImport,
} from "./types.ts";

const OFFICIAL_CLAUDE_MARKETPLACE = "claude-plugins-official";
const OFFICIAL_CLAUDE_MARKETPLACE_SOURCE = "anthropics/claude-plugins-official";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unmappableMarketplaceDiagnostic(scope: Scope, marketplace: string): ImportDiagnostic {
  return {
    severity: "warning",
    scope,
    code: "unmappable-marketplace-source",
    marketplace,
    message: `Skipping Claude marketplace ${JSON.stringify(marketplace)} because its source is missing, invalid, or unsupported.`,
  };
}

type ImportSource = Pick<PlannedMarketplaceSource, "source" | "options">;

function remoteSource(source: string, src: Record<string, unknown>): ImportSource | undefined {
  const fields = src.source === "url" ? ["headers", "headersHelper"] : ["path", "sparsePaths"];
  const options = Object.fromEntries(
    fields.filter((key) => Object.hasOwn(src, key)).map((key) => [key, src[key]]),
  );
  if (Object.keys(options).length === 0) {
    return { source };
  }

  if (src.source === "url" && parsePluginSource(source).kind !== "hosted") {
    return undefined;
  }

  return isMarketplaceOptions(options) ? { source, options } : undefined;
}

function settingsSource(
  marketplace: string,
  src: Record<string, unknown>,
): ImportSource | undefined {
  const { name, owner, plugins } = src;
  const options = { settings: { name, ...(owner !== undefined && { owner }), plugins } };
  if (name !== marketplace || !isMarketplaceOptions(options)) {
    return undefined;
  }

  return {
    source: `https://settings.invalid/${encodeURIComponent(toUSVString(marketplace))}.json`,
    options,
  };
}

function catalogFile(path: unknown): ImportSource | undefined {
  if (typeof path !== "string" || !path) {
    return undefined;
  }

  // A relative file such as team/catalog.json must never trigger a GitHub clone.
  return { source: parsePluginSource(path).kind === "path" ? path : `./${path}` };
}

function nestedMarketplaceSource(
  marketplace: string,
  src: Record<string, unknown>,
): ImportSource | undefined {
  switch (src.source) {
    case "url":
    case "git": {
      if (typeof src.url !== "string") {
        return undefined;
      }

      const refSuffix = typeof src.ref === "string" ? `#${src.ref}` : "";
      return remoteSource(src.url + refSuffix, src);
    }

    case "github": {
      if (typeof src.repo !== "string") {
        return undefined;
      }

      const refSuffix = typeof src.ref === "string" ? `@${src.ref}` : "";
      return remoteSource(src.repo + refSuffix, src);
    }

    case "settings":
      return settingsSource(marketplace, src);

    case "file":
      return catalogFile(src.path);

    case "directory":
      return typeof src.path === "string" ? { source: src.path } : undefined;

    default:
      return undefined;
  }
}

/**
 * MURL-07 / D-76-13: read BOTH the flat legacy shape (`{directory}`,
 * `{github:{repo}}`) AND the upstream nested `{source:{...}}` shape. Reading
 * both is the no-regression path: the current code and its tests exercise
 * the flat shape, while the official docs document only
 * the nested shape.
 */
function marketplaceSourceFromExtra(marketplace: string, entry: unknown): ImportSource | undefined {
  if (!isPlainObject(entry)) {
    return undefined;
  }

  if (typeof entry.directory === "string") {
    return { source: entry.directory };
  }

  const github = entry.github;
  if (isPlainObject(github) && typeof github.repo === "string") {
    return { source: github.repo };
  }

  const source = entry.source;
  if (isPlainObject(source)) {
    return nestedMarketplaceSource(marketplace, source);
  }

  return undefined;
}

/**
 * D-PL6-01: plans every marketplace Claude Code registers for the scope -- the
 * enabled plugins' marketplaces first, in settings order, then every other
 * `extraKnownMarketplaces` entry in settings order. D-PL6-08: the official
 * marketplace is planned only when an enabled plugin names it.
 */
function planMarketplaceSources(
  scope: Scope,
  refs: readonly EnabledPluginRef[],
  extraKnownMarketplaces: Record<string, unknown>,
): MarketplaceSourcePlanResult {
  const marketplacesToEnsure: PlannedMarketplaceSource[] = [];
  const diagnostics: ImportDiagnostic[] = [];
  const unmappableMarketplaces: string[] = [];
  const seen = new Set<string>();
  function planOne(marketplace: string): void {
    const fallback = marketplace === OFFICIAL_CLAUDE_MARKETPLACE;
    const source = fallback
      ? { source: OFFICIAL_CLAUDE_MARKETPLACE_SOURCE }
      : marketplaceSourceFromExtra(marketplace, extraKnownMarketplaces[marketplace]);
    seen.add(marketplace);
    if (source === undefined) {
      unmappableMarketplaces.push(marketplace);
      diagnostics.push(unmappableMarketplaceDiagnostic(scope, marketplace));
      return;
    }

    marketplacesToEnsure.push({
      scope,
      marketplace,
      ...source,
      ...(fallback && { sourceIsFallback: true }),
    });
  }

  for (const ref of refs) {
    if (seen.has(ref.marketplace)) {
      continue;
    }

    planOne(ref.marketplace);
  }

  for (const marketplace of Object.keys(extraKnownMarketplaces)) {
    if (!seen.has(marketplace) && marketplace !== OFFICIAL_CLAUDE_MARKETPLACE) {
      planOne(marketplace);
    }
  }

  return { marketplacesToEnsure, diagnostics, unmappableMarketplaces };
}

function scopedPlan(input: ScopedClaudeImportPlanInput): ScopedClaudeImportPlan {
  const extracted = extractEnabledPluginRefs(input.scope, input.settings);
  const marketplacePlan = planMarketplaceSources(
    input.scope,
    extracted.refs,
    input.settings.extraKnownMarketplaces,
  );
  const unmappable = new Set(marketplacePlan.unmappableMarketplaces);
  const pluginsToInstall: PlannedPluginImport[] = [];
  const skippedPlugins: SkippedPluginImport[] = [];

  for (const ref of extracted.refs) {
    if (unmappable.has(ref.marketplace)) {
      skippedPlugins.push({ scope: input.scope, ref, reason: "unmappable-marketplace-source" });
    } else {
      pluginsToInstall.push({ scope: input.scope, ref });
    }
  }

  return {
    scope: input.scope,
    marketplacesToEnsure: marketplacePlan.marketplacesToEnsure,
    pluginsToInstall,
    skippedPlugins,
    ...(extracted.turnedOff !== undefined && { pluginsTurnedOff: extracted.turnedOff }),
    diagnostics: [...extracted.diagnostics, ...marketplacePlan.diagnostics],
  };
}

/**
 * Builds the per-scope import plan for every input scope's Claude settings:
 * the marketplaces to ensure, the plugins to install under them, the plugins
 * skipped for an unmappable marketplace source, and the diagnostics raised
 * along the way.
 */
export function buildClaudeImportPlan(
  inputs: readonly ScopedClaudeImportPlanInput[],
): ClaudeImportPlan {
  const scopes = inputs.map(scopedPlan);
  return {
    scopes,
    diagnostics: scopes.flatMap((scopePlan) => scopePlan.diagnostics),
  };
}
