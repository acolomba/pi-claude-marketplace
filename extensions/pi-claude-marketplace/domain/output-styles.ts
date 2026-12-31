import path from "node:path";

import { parseFrontmatter } from "../platform/pi-api.ts";
import { stripBom } from "../shared/bom.ts";
import { displayText } from "../shared/display-text.ts";
import { frontmatterBlockEnd } from "../shared/frontmatter-repair.ts";
import { isPlainMarkdownFile, readDirEntriesTolerant } from "../shared/fs-utils.ts";
import { discoveryWarning, type DiscoveryWarning } from "../shared/staging-warnings.ts";

import { resolveContainedComponentPath } from "./component-paths.ts";

import type { StatKindReader } from "./resolver-types.ts";

/** One plugin style as it was installed, before any user selects it. */
export interface OutputStyle {
  readonly name: string;
  readonly description: string;
  readonly prompt: string;
  readonly keepCodingInstructions: boolean;
  readonly forceForPlugin: boolean;
}

async function styleFiles(root: string, raw: string, statKind: StatKindReader): Promise<string[]> {
  const target = await resolveContainedComponentPath(root, raw, "output style");
  if (!target.ok) {
    return [];
  }

  const file = target.absolutePath;
  const kind = await statKind(file);
  if (kind === "file" && file.endsWith(".md")) {
    return [file];
  }

  if (kind !== "dir") {
    return [];
  }

  const entries = await readDirEntriesTolerant(file);
  const files = await Promise.all(
    entries.map(async (entry) =>
      (await isPlainMarkdownFile(file, entry)) ? [path.join(file, entry.name)] : [],
    ),
  );
  return files.flat().sort((a, b) => a.localeCompare(b));
}

function label(value: unknown): string {
  return typeof value === "string" ? displayText(value) : "";
}

function parseStyle(content: string): ReturnType<typeof parseFrontmatter> {
  try {
    return parseFrontmatter(content);
  } catch {
    // Claude Code keeps the style under its file name when the YAML fails to parse.
    const lines = content.split(/\r\n?|\n/u);
    return { frontmatter: {}, body: lines.slice(frontmatterBlockEnd(lines) + 1).join("\n") };
  }
}

function styleFrom(file: string, prefix: string, content: string): OutputStyle | undefined {
  const { frontmatter, body } = parseStyle(stripBom(content));
  const prompt = body.trim();
  if (!prompt) {
    return undefined;
  }

  const name = label(frontmatter.name) || label(path.basename(file, ".md"));
  return {
    name: `${prefix}:${name}`,
    description: label(frontmatter.description),
    prompt,
    keepCodingInstructions: frontmatter["keep-coding-instructions"] === true,
    forceForPlugin: frontmatter["force-for-plugin"] === true,
  };
}

function declaredPaths(plugin: Readonly<Record<string, unknown>> | null): unknown {
  const experimental = plugin?.experimental;
  const nested =
    typeof experimental === "object" && experimental !== null && "outputStyles" in experimental
      ? experimental.outputStyles
      : undefined;
  return plugin?.outputStyles ?? nested;
}

/** A declaration replaces the default scan. Marketplace paths follow the plugin's own paths. */
export async function discoverOutputStyles(
  sources: readonly (Readonly<Record<string, unknown>> | null)[],
  prefix: string,
  root: string,
  statKind: StatKindReader,
  readText: (file: string) => Promise<string>,
): Promise<OutputStyle[]> {
  const declared = sources.map(declaredPaths).filter((value) => value !== undefined);
  const paths = declared.length === 0 ? ["output-styles"] : declared.flat();
  const files = await Promise.all(
    paths.filter((raw) => typeof raw === "string").map((raw) => styleFiles(root, raw, statKind)),
  );
  const styles = new Map<string, OutputStyle>();
  for (const file of files.flat()) {
    try {
      // eslint-disable-next-line no-await-in-loop -- the first declaration wins a name
      const style = styleFrom(file, prefix, await readText(file));
      if (style !== undefined && !styles.has(style.name)) {
        styles.set(style.name, style);
      }
    } catch {
      // An unreadable file affects only this style.
    }
  }

  return [...styles.values()];
}

/** Tells the user which style takes precedence while the plugin is enabled. */
export function forcedStyleWarnings(
  styles: readonly OutputStyle[] | undefined,
): DiscoveryWarning[] {
  const forced = styles?.find((style) => style.forceForPlugin);
  return forced === undefined
    ? []
    : [discoveryWarning(`This plugin forces output style ${forced.name} when enabled.`)];
}
