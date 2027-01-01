/**
 * @fileoverview Pi-subagents supplies the instruction files, and gives a
 * file-backed agent its notes. A runtime agent has no memory field, so a
 * fork reads the same agent's notes here (D-CPL14-01, D-CPL14-02).
 */

import { constants } from "node:fs";
import { open, realpath } from "node:fs/promises";
import path from "node:path";

import { CLAUDE_EXPLORE, CLAUDE_PLAN, cutAtCodePoint } from "../domain/fork-agent.ts";
import { agentMemoryFolder } from "../domain/name.ts";
import { getAgentDir } from "../platform/pi-api.ts";

import { nearestGitRoot, projectRoots } from "./agent-models/scope-settings.ts";
import { gitStatus } from "./marketplace/shared.ts";

const MAX_STATUS_LENGTH = 2000;
const MAX_MEMORY_BYTES = 16 * 1024;
const MAX_MEMORY_LINES = 200;

async function projectStatus(cwd: string): Promise<string> {
  try {
    const root = nearestGitRoot(cwd);
    if (!root) {
      return "";
    }

    const { branch, mainBranch, files, recent } = await gitStatus(root);
    const sections = [
      "Git status at startup:",
      "Current branch: " + branch,
      "Main branch (you will usually use this for PRs): " + mainBranch,
      "Status:\n" + (files || "(clean)"),
    ];
    if (recent) {
      sections.push("Recent commits:\n" + recent);
    }

    return cutAtCodePoint(sections.join("\n\n"), MAX_STATUS_LENGTH);
  } catch {
    // A project can be outside Git or have no git executable.
    return "";
  }
}

// Reject links in the path, including a link to another agent's notes.
// A nonblocking open also lets us refuse a pipe without waiting for a writer.
async function readNotes(file: string): Promise<string> {
  if ((await realpath(file)) !== file) {
    return "";
  }

  const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.nlink !== 1) {
      return "";
    }

    const { buffer, bytesRead } = await handle.read(Buffer.alloc(MAX_MEMORY_BYTES));
    const notes = buffer.toString("utf8", 0, bytesRead).split("\n", MAX_MEMORY_LINES).join("\n");
    return `Agent memory (${file}):\n${notes}`;
  } finally {
    await handle.close();
  }
}

async function forkMemory(cwd: string, generatedName: string, memory: unknown): Promise<string> {
  if (
    typeof memory !== "object" ||
    memory === null ||
    !("scope" in memory) ||
    !("path" in memory)
  ) {
    return "";
  }

  // A colon can belong to the plugin itself, so the declared name is ambiguous.
  const stem = /^pi-claude-marketplace-(.+)$/u.exec(generatedName)?.[1];
  if (!stem || memory.path !== agentMemoryFolder(stem)) {
    return "";
  }

  if (memory.scope !== "user" && memory.scope !== "project") {
    return "";
  }

  try {
    let root: string;
    if (memory.scope === "user") {
      root = await realpath(getAgentDir());
    } else {
      const project = projectRoots(await realpath(cwd))[0];
      if (!project) {
        return "";
      }

      root = path.join(project, ".pi");
    }

    return await readNotes(path.join(root, "agent-memory", memory.path, "MEMORY.md"));
  } catch {
    // Missing or unsafe notes leave the agent's own instructions intact.
    return "";
  }
}

/** Returns the extra system prompt text for this child only. */
export async function agentContext(
  cwd: string,
  frontmatter: Readonly<Record<string, unknown>>,
  isFork: boolean,
  agentName: string,
  generatedName?: string,
): Promise<string> {
  if (agentName === CLAUDE_EXPLORE || agentName === CLAUDE_PLAN) {
    return "";
  }

  const status = await projectStatus(cwd);
  const notes =
    isFork && generatedName ? await forkMemory(cwd, generatedName, frontmatter.memory) : "";
  return [status, notes].filter(Boolean).join("\n\n");
}
