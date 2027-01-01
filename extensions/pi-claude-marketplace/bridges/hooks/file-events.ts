import path from "node:path";

import { matcherFiresOnCommandName } from "../../domain/components/hooks/matcher.ts";
import { createHookWatcher, localFile } from "../../platform/hook-watcher.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import {
  collectBucketOutcomes,
  matcherFiresOnClosedSetValue,
  showHookNotices,
  watchOwnerActive,
} from "./dispatch.ts";

import type { HookFileChange, HookWatcher } from "../../platform/hook-watcher.ts";
import type { ExtensionAPI, ExtensionContext } from "../../platform/pi-api.ts";
import type { HookExecutor } from "./dispatch.ts";
import type { HookExecResult } from "./exec-result.ts";
import type { FileChangedEvent } from "./payloads/file-changed.ts";
import type { InstructionsLoadedEvent } from "./payloads/instructions-loaded.ts";
import type { HooksRuntime } from "./runtime.ts";

export interface Dependencies {
  readonly runtime: HooksRuntime;
  readonly ctx: ExtensionContext;
  readonly pi: ExtensionAPI;
  readonly agentDir: string;
  readonly executor: HookExecutor;
  readonly watch?: typeof createHookWatcher;
}

/** Owns the selected instructions and watch targets for one Pi session. */
export interface FileEvents {
  readonly refresh: () => Promise<void>;
  readonly update: (paths: readonly string[]) => Promise<void>;
  readonly instructions: (files: readonly { readonly path: string }[]) => void;
  readonly compact: () => void;
  readonly close: () => void;
}

function fileNotices(result: HookExecResult, interactive: boolean): string[] {
  if (result.kind === "block" && result.fromStderr && result.reason) {
    return [result.reason];
  }

  return interactive && result.systemMessage ? [result.systemMessage] : [];
}

function localPath(name: string): boolean {
  return name.length > 0 && !name.includes("\0") && !/^[\\/]{2}/.test(name);
}

/** Dispatches file observations without granting hooks control over the session. */
export function createFileEvents({
  runtime,
  ctx,
  pi,
  executor,
  agentDir,
  watch = createHookWatcher,
}: Dependencies): FileEvents {
  let closed = false;
  let selected: Set<string> | undefined;
  let pending = 0;
  let dynamic: readonly string[] = [];
  let active = new Map<string, symbol>();
  const watcher: HookWatcher = watch((file, event) => {
    changed(file, event).catch(() => {
      hookDebugLog("FileChanged hook failed");
    });
  });

  function guard(current: () => boolean): HookExecutor {
    return (entry, event, context, api, owner) => {
      const isCurrentFileEvent = () =>
        !closed && current() && watchOwnerActive(owner, context, entry);
      return executor({ ...entry, isCurrentFileEvent }, event, context, api, owner);
    };
  }

  function trustedEntries(event: "FileChanged" | "InstructionsLoaded") {
    return runtime
      .getRoutingBucket(event)
      .filter((entry) => entry.scope === "user" || ctx.isProjectTrusted());
  }

  function targets(): Set<string> {
    const entries = trustedEntries("FileChanged");
    const files = new Set<string>();
    for (const entry of entries) {
      for (const part of entry.rawMatcher.split("|")) {
        const name = part.trim();
        if (localPath(name)) {
          files.add(path.resolve(ctx.cwd, name));
        }
      }
    }

    return entries.length ? new Set([...files, ...dynamic]) : files;
  }

  async function refresh(): Promise<void> {
    if (closed) {
      return;
    }

    const next = targets();
    if (next.size === active.size && [...next].every((file) => active.has(file))) {
      return;
    }

    active = new Map([...next].map((file) => [file, active.get(file) ?? Symbol()]));
    await watcher.replace([...next]);
  }

  async function update(paths: readonly string[]): Promise<void> {
    const valid = paths
      .filter(localPath)
      .map((file) => path.normalize(file))
      .filter(localFile);
    if (valid.length) {
      dynamic = valid;
    }

    await refresh();
  }

  async function changed(file: string, event: HookFileChange): Promise<void> {
    const subscribed = active.get(file);
    if (!subscribed || !targets().has(file)) {
      return;
    }

    const input: FileChangedEvent = { file_path: file, event };
    const outcomes = await collectBucketOutcomes(
      runtime,
      trustedEntries("FileChanged"),
      input,
      ctx,
      pi,
      (entry) => matcherFiresOnCommandName(entry.matcher, path.basename(file)),
      guard(() => subscribed === active.get(file)),
    );
    if (subscribed !== active.get(file)) {
      return;
    }

    const live = outcomes.filter(({ entry }) => watchOwnerActive(runtime, ctx, entry));
    // Subscribe before publishing completion to the user.
    const ready = update(live.flatMap(({ result }) => result.watchPaths ?? []));
    showHookNotices(
      runtime,
      ctx,
      pi,
      live.flatMap(({ result }) => fileNotices(result, ctx.mode === "tui")),
    );
    await ready;
  }

  function reportFiles(paths: Set<string>, reason: InstructionsLoadedEvent["load_reason"]): void {
    const entries = trustedEntries("InstructionsLoaded");
    for (const file of paths) {
      const input: InstructionsLoadedEvent = {
        file_path: file,
        load_reason: reason,
        memory_type: path.dirname(file) === agentDir ? "User" : "Project",
      };
      collectBucketOutcomes(
        runtime,
        entries,
        input,
        ctx,
        pi,
        (entry) => matcherFiresOnClosedSetValue(entry, reason),
        guard(() => selected?.has(file) === true),
      ).catch(() => {
        hookDebugLog("InstructionsLoaded hook failed");
      });
    }
  }

  return {
    refresh,
    update,
    instructions(files = []) {
      if (selected || closed) {
        return;
      }

      selected = new Set(files.map((file) => file.path).filter((file) => path.isAbsolute(file)));
      reportFiles(selected, "session_start");
      for (let i = 0; i < pending; i++) {
        reportFiles(selected, "compact");
      }
    },
    compact() {
      if (closed) {
        return;
      }

      if (selected) {
        reportFiles(selected, "compact");
      } else {
        pending++;
      }
    },
    close() {
      closed = true;
      active.clear();
      watcher.close();
    },
  };
}
