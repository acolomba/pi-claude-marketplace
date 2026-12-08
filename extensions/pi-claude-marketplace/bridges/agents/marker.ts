// bridges/agents/marker.ts
//
// AG-5 two-part marker check + user-contract constants.
//
// The marker bytes are a user contract. Owner and architectural tests check
// recognition of independently written files; any drift would silently break
// existing users' previously staged agent files.
//
// The bridge recognizes the current marker only: GENERATED_AGENT_MARKER, which
// frontmatter.ts emits as the `provenance.generatedBy` frontmatter line. A file
// that carries only the HTML comment that releases before 0.10 wrote is foreign
// content (AG-5), and only reset's `isPreTenAgentFile` claims it (RST-05,
// RMV-05).
//
// T-03-25 mitigation: a foreign file claiming the basename without the marker
// fails the body check; a foreign file with the marker but the wrong basename
// fails the basename check. Both gates must pass.

import { readFile } from "node:fs/promises";
import path from "node:path";

/** AG-5 user contract: basename prefix every staged agent file MUST start with. */
export const GENERATED_AGENT_PREFIX = "pi-claude-marketplace-";

/**
 * AG-5 user contract: substring every current-format staged agent MUST
 * contain. This is exactly the emitted `provenance.generatedBy` line, so
 * frontmatter.ts builds that line as `  ${GENERATED_AGENT_MARKER}`.
 * DO NOT EDIT -- value is asserted by markers-snapshot test.
 */
export const GENERATED_AGENT_MARKER = "generatedBy: pi-claude-marketplace";

export type SafetyResult = { ok: true } | { ok: false; reason: string };

/**
 * AG-5 two-part marker check: basename starts with `pi-claude-marketplace-`
 * AND body contains the current `generatedBy: ...` marker. Either check
 * failing means the file is foreign content -- refuse to touch. A file that
 * carries only the pre-0.10 HTML comment is foreign content here (RMV-05).
 *
 * Missing file (ENOENT) -> ok:true (nothing to refuse). Caller decides
 * whether the absence is a problem in its own context.
 *
 * Other I/O errors (EACCES, EISDIR) propagate to caller.
 */
export async function isOwnedAgentFile(targetPath: string): Promise<SafetyResult> {
  const base = path.basename(targetPath);
  if (!base.startsWith(GENERATED_AGENT_PREFIX)) {
    return {
      ok: false,
      reason: `target filename "${base}" does not start with "${GENERATED_AGENT_PREFIX}"`,
    };
  }

  let contents: string;
  try {
    contents = await readFile(targetPath, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return { ok: true };
    }

    throw err;
  }

  if (!contents.includes(GENERATED_AGENT_MARKER)) {
    return {
      ok: false,
      reason: `target ${targetPath} is missing the generated marker`,
    };
  }

  return { ok: true };
}
