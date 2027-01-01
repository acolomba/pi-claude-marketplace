import { stripBom } from "./bom.ts";
import { showHiddenCharacters } from "./hidden-characters.ts";

/** Checks the source YAML before parsing. Neither fence nor the body counts. */
export function frontmatterSizeWarning(source: string, file: string): string | undefined {
  const text = stripBom(source);
  if (!text.startsWith("---")) {
    return undefined;
  }

  // Claude Code's fence occupies its own line. Pi also reads a header
  // with a noncanonical fence, so bound that header when it stands alone.
  const canonical = text.search(/(?:\r\n?|\n)---[ \t]*(?:\r|\n|$)/);
  const end = canonical === -1 ? text.search(/\r\n?---|\n---/) : canonical;
  const start = /^---[ \t]*(?:\r\n?|\n)/.exec(text)?.[0].length ?? 4;
  if (end < start || Buffer.byteLength(text.slice(start, end)) <= 64 * 1024) {
    return undefined;
  }

  return `Skipped "${showHiddenCharacters(file)}" because its frontmatter exceeds 64 KB.`;
}
