import { activeOutputStyle, readOutputStyles } from "../orchestrators/output-styles.ts";

import type { ExtensionAPI } from "../platform/pi-api.ts";

/** Applies the current style to each turn, including the first turn after a plugin change. */
export function registerOutputStyles(pi: ExtensionAPI): void {
  pi.on("before_agent_start", async (event, ctx) => {
    const { styles, selected } = await readOutputStyles(ctx.cwd, ctx.isProjectTrusted());
    const style = activeOutputStyle(styles, selected);
    if (style === undefined) {
      return undefined;
    }

    const { systemPrompt, systemPromptOptions } = event;
    if (systemPromptOptions.forceSystemPrompt !== undefined) {
      return { systemPrompt: [systemPrompt, style.prompt].join("\n\n") };
    }

    // Pi reserves the preamble. Its first named section follows the coding
    // role, so keep that section and all the rules and project context after it.
    const tools = systemPrompt.indexOf("\n\n<tools>\n");
    if (!style.keepCodingInstructions && !systemPromptOptions.customPrompt && tools > 0) {
      return { systemPrompt: style.prompt + systemPrompt.slice(tools) };
    }

    systemPromptOptions.appendSystemPrompt = [systemPromptOptions.appendSystemPrompt, style.prompt]
      .filter(Boolean)
      .join("\n\n");
    return undefined;
  });
}
