// fallow-ignore-file unused-file -- a person runs this from the command line to measure a session
/**
 * @fileoverview Prints what a Claude Code session and each of its subagents
 * cost: tokens, the context each one starts with, the instruction files and
 * hook output injected into it, the files read more than once, and every npm
 * check with its duration.
 *
 * node scripts/sdlc/session-cost.mjs [<session.jsonl>] [--since <ISO time>]
 *
 * With no file, it reads the newest session of the current folder. It reads
 * local transcripts only and prints paths, commands, and counts, never
 * message text.
 */
import { readdir, readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

const CHECK_COMMAND =
  /\bnpm (?:run(?: --silent| -s)? )?(?:check|test|lint|typecheck|fallow|format:check)[\w:-]*|\bgit commit\b|\bpre-commit run\b/g;
const TOP_ROWS = 12;

async function newestSession() {
  const folder = path.join(homedir(), ".claude/projects", process.cwd().replaceAll(/\W/g, "-"));
  const names = (await readdir(folder)).filter((name) => name.endsWith(".jsonl"));
  const files = await Promise.all(
    names.map(async (name) => {
      const file = path.join(folder, name);
      return { file, modified: (await stat(file)).mtimeMs };
    }),
  );
  return files.sort((a, b) => b.modified - a.modified)[0]?.file;
}

async function agentTranscripts(session) {
  const folder = path.join(session.slice(0, -".jsonl".length), "subagents");
  const names = await readdir(folder).catch(() => []);
  return names.filter((name) => name.endsWith(".jsonl")).map((name) => path.join(folder, name));
}

async function agentLabel(file) {
  const meta = await readFile(file.replace(/\.jsonl$/, ".meta.json"), "utf8").catch(() => "{}");
  const { agentType = "agent", description = "" } = JSON.parse(meta);
  return `${agentType} ${description}`.trim();
}

function newSummary(label) {
  return {
    label,
    start: undefined,
    end: undefined,
    requests: new Map(),
    injected: new Map(),
    reads: [],
    checks: [],
    compactions: [],
    toolSeconds: 0,
  };
}

function addInjected(summary, name, characters) {
  summary.injected.set(name, (summary.injected.get(name) ?? 0) + characters);
}

function noteAttachment(summary, attachment) {
  if (attachment.type === "instructions") {
    for (const file of attachment.files) {
      addInjected(summary, path.relative(process.cwd(), file.path), file.content.length);
    }
  } else if (attachment.type === "hook_success") {
    addInjected(summary, `hook ${attachment.hookName}`, (attachment.content ?? "").length);
  } else if (attachment.type === "skill_listing") {
    addInjected(summary, "skill listing", (attachment.content ?? "").length);
  }
}

function noteToolUse(summary, calls, block, time) {
  const { name, input } = block;
  calls.set(block.id, { name, input, time });
}

function noteToolResult(summary, calls, block, time) {
  const call = calls.get(block.tool_use_id);
  if (call === undefined) {
    return;
  }

  const seconds = (time - call.time) / 1000;
  summary.toolSeconds += seconds;
  if (call.name === "Read") {
    const characters = JSON.stringify(block.content ?? "").length;
    summary.reads.push({ file: call.input.file_path, characters });
  }

  const commands = call.name === "Bash" ? call.input.command.match(CHECK_COMMAND) : null;
  if (commands !== null) {
    summary.checks.push({ command: [...new Set(commands)].join(" + "), seconds });
  }
}

function noteContent(summary, calls, content, time) {
  for (const block of Array.isArray(content) ? content : []) {
    if (block.type === "tool_use") {
      noteToolUse(summary, calls, block, time);
    } else if (block.type === "tool_result") {
      noteToolResult(summary, calls, block, time);
    }
  }
}

function summarize(label, text, since) {
  const summary = newSummary(label);
  const calls = new Map();
  for (const line of text.split("\n")) {
    const entry = line === "" ? {} : JSON.parse(line);
    const time = Date.parse(entry.timestamp);
    if (Number.isNaN(time) || time < since) {
      continue;
    }

    summary.start ??= time;
    summary.end = time;
    if (entry.attachment !== undefined) {
      noteAttachment(summary, entry.attachment);
    }

    if (entry.subtype === "compact_boundary") {
      summary.compactions.push(entry.compactMetadata);
    }

    // One request spans several transcript lines, and the last line holds its final usage.
    if (entry.type === "assistant" && entry.message.usage !== undefined) {
      summary.requests.set(entry.requestId, entry.message.usage);
    }

    noteContent(summary, calls, entry.message?.content, time);
  }

  return summary;
}

function inputOf(usage) {
  return usage.input_tokens + usage.cache_creation_input_tokens + usage.cache_read_input_tokens;
}

function thousands(value) {
  return `${(value / 1000).toFixed(1)}K`;
}

function agentLines(summary) {
  const usages = [...summary.requests.values()];
  const total = (pick) => usages.reduce((sum, usage) => sum + pick(usage), 0);
  const lines = [
    `${summary.label}: ${((summary.end - summary.start) / 60_000).toFixed(1)} min, ` +
      `${(summary.toolSeconds / 60).toFixed(1)} min in tools, ${String(usages.length)} requests`,
    `  tokens: ${thousands(usages.length === 0 ? 0 : inputOf(usages[0]))} in the first request, ` +
      `${thousands(total((usage) => usage.input_tokens + usage.cache_creation_input_tokens))} new input, ` +
      `${thousands(total((usage) => usage.cache_read_input_tokens))} cached input, ` +
      `${thousands(total((usage) => usage.output_tokens))} output`,
  ];
  for (const { preTokens, durationMs } of summary.compactions) {
    lines.push(
      `  compacted at ${thousands(preTokens)} tokens in ${(durationMs / 1000).toFixed(0)} s, ` +
        "which injects the files below again",
    );
  }

  for (const [name, characters] of summary.injected) {
    lines.push(`  injected ${name}: ${thousands(characters)} characters`);
  }

  for (const { command, seconds } of summary.checks) {
    lines.push(`  check ${command}: ${seconds.toFixed(0)} s`);
  }

  return lines;
}

/** Drops a worktree prefix, so one file read in two checkouts counts as one file. */
function repositoryPath(file) {
  const relative = path.relative(process.cwd(), file);
  return relative.replace(/^(?:\.\.\/)*(?:.*\/)?worktrees\/[^/]+\//, "");
}

function repeatedReadLines(summaries) {
  const injected = new Set(summaries.flatMap((summary) => [...summary.injected.keys()]));
  const files = new Map();
  for (const { file, characters } of summaries.flatMap((summary) => summary.reads)) {
    const name = repositoryPath(file);
    const row = files.get(name) ?? { name, reads: 0, characters: 0 };
    row.reads += 1;
    row.characters += characters;
    files.set(name, row);
  }

  const repeated = [...files.values()].filter((row) => row.reads > 1 || injected.has(row.name));
  return repeated
    .sort((a, b) => b.characters - a.characters)
    .slice(0, TOP_ROWS)
    .map((row) => {
      const note = injected.has(row.name) ? ", already injected" : "";
      return `  ${row.name}: ${String(row.reads)} reads, ${thousands(row.characters)} characters${note}`;
    });
}

const { values: options, positionals } = parseArgs({
  options: { since: { type: "string" } },
  allowPositionals: true,
});
const since = options.since === undefined ? 0 : Date.parse(options.since);
const session = positionals[0] ?? (await newestSession());
if (session === undefined) {
  process.stderr.write("No session transcript found for this folder.\n");
  process.exitCode = 1;
} else {
  const summaries = [summarize("main session", await readFile(session, "utf8"), since)];
  for (const file of await agentTranscripts(session)) {
    summaries.push(summarize(await agentLabel(file), await readFile(file, "utf8"), since));
  }

  const active = summaries.filter((summary) => summary.start !== undefined);
  active.sort((a, b) => a.start - b.start);
  process.stdout.write(`${active.flatMap(agentLines).join("\n")}\n\nFiles read more than once:\n`);
  process.stdout.write(`${repeatedReadLines(active).join("\n")}\n`);
}
