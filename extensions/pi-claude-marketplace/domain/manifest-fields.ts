import { displayText } from "../shared/display-text.ts";

import { isOfficialMarketplaceName } from "./official-marketplaces.ts";
import { honoredSettings } from "./plugin-settings.ts";

// D-CPL5-10: leave new fields visible until we use them, explain them
// elsewhere or confirm that Claude Code silently accepts them.
const SILENT_FIELDS: ReadonlySet<string> = new Set([
  // Plugin metadata and components read here.
  "name",
  "version",
  "description",
  "defaultEnabled",
  "dependencies",
  "userConfig",
  "skills",
  "commands",
  "agents",
  "workflows",
  "hooks",
  "mcpServers",
  "displayName",
  "author",
  "homepage",
  "repository",
  "license",
  "keywords",
  "optionalDependencies",
  // Pi runs plugins independently of the Claude Code version.
  "engines",
  // Unsupported components explained by the row.
  "lspServers",
  "monitors",
  "themes",
  "outputStyles",
  "syntaxHighlighting",
  "channels",
  "experimental",
  // Fields Claude Code recognizes without a warning.
  "$schema",
  "metadata",
  "network",
  "types",
  // Plugin directory listings.
  "icon",
  "documentationUrl",
  "supportUrl",
  "privacyPolicyUrl",
  "termsOfServiceUrl",
  // Undocumented fields accepted silently by claude plugin validate.
  "bugs",
  "docs",
  "privacyPolicy",
  "screenshots",
  "support",
]);

function hasNoEffect(name: string, field: unknown, marketplaceName: string): boolean {
  if (name === "settings") {
    // A malformed settings field already has a refusal reason.
    return (
      typeof field === "object" &&
      field !== null &&
      !Array.isArray(field) &&
      honoredSettings(field) === undefined
    );
  }

  if (name === "binaries") {
    return !isOfficialMarketplaceName(marketplaceName);
  }

  return !SILENT_FIELDS.has(name);
}

/** The last info note, in manifest order, with bounded names and output. */
export function noEffectFieldsNote(
  manifest: Readonly<Record<string, unknown>>,
  marketplaceName: string,
): string | undefined {
  const names: string[] = [];
  let more = 0;
  for (const name of Object.keys(manifest)) {
    if (!hasNoEffect(name, manifest[name], marketplaceName)) {
      continue;
    }

    const shown = displayText(name, 40);
    if (shown === "") {
      continue;
    }

    if (names.length < 10) {
      names.push(shown);
    } else {
      more++;
    }
  }

  if (names.length === 0) {
    return undefined;
  }

  if (names.length === 1) {
    return `plugin.json has a field that has no effect here: ${names[0]}`;
  }

  const suffix = more === 0 ? "" : `, and ${more} more`;
  return `plugin.json has fields that have no effect here: ${names.join(", ")}${suffix}`;
}
