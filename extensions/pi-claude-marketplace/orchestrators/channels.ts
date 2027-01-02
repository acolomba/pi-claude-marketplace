import { ADAPTER_SERVER_KEYS, readMcpConfigDoc } from "../bridges/mcp/adapter-doc.ts";
import { projectServerKeys } from "../bridges/mcp/collision-slots.ts";
import { isOwnedBy } from "../bridges/mcp/marker.ts";
import { readChannels } from "../domain/channels.ts";
import { generatedMcpServerKey } from "../domain/name.ts";
import { loadConfig } from "../persistence/config-io.ts";
import { locationsFor } from "../persistence/locations.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { notifyDiagnostic } from "../shared/notification-dispatch.ts";
import { openNotificationRun } from "../shared/notification-run.ts";
import { ownValue } from "../shared/own-key.ts";

import type { watchChannels } from "../platform/channel-protocol.ts";
import type { ExtensionAPI, ExtensionContext } from "../platform/pi-api.ts";
import type { RuntimeServers } from "./mcp/runtime-servers.ts";
import type { SessionPlugin } from "./session-plugins.ts";

interface Channel {
  readonly owner: SessionPlugin;
  readonly name: string;
  readonly key: string;
}

async function allowed(plugins: readonly SessionPlugin[]): Promise<Channel[]> {
  const candidates = plugins.filter(
    ({ locations, record }) => locations.scope === "user" && record.mcpServerConfigs.length > 0,
  );
  const first = candidates[0];
  if (first === undefined) {
    return [];
  }

  const { baseConfigJsonPath, localConfigJsonPath } = first.locations;
  const [base, local] = await Promise.all([
    loadConfig(baseConfigJsonPath),
    loadConfig(localConfigJsonPath),
  ]);
  if (base.status === "invalid" || local.status === "invalid") {
    return [];
  }

  const approved = candidates.filter(({ id }) => {
    const override =
      local.status === "valid" ? ownValue(local.config.plugins, id)?.allowChannels : undefined;
    return (
      override ??
      (base.status === "valid" && ownValue(base.config.plugins, id)?.allowChannels === true)
    );
  });
  const groups = await Promise.all(
    approved.map(async (owner) => {
      const names = await readChannels(owner.boundary);
      return names
        .filter((name) => owner.record.mcpServerConfigs.some((server) => server.name === name))
        .map((name) => ({ owner, name, key: generatedMcpServerKey(owner.prefix, name) }));
    }),
  );
  return groups.flat();
}

async function ownedChannels(
  channels: readonly Channel[],
  ctx: ExtensionContext,
  runtime: Pick<RuntimeServers, "userOwnerOf">,
): Promise<Map<string, Channel>> {
  const file = await readMcpConfigDoc(
    locationsFor("user", ctx.cwd).mcpAdapterJsonPath,
    ADAPTER_SERVER_KEYS,
  );
  const user = file.serverMaps.get(file.serverKey);
  const project = ctx.isProjectTrusted() ? await projectServerKeys(ctx.cwd) : new Set<string>();
  const owned = new Map<string, Channel>();
  for (const channel of channels) {
    const { owner, key } = channel;
    // A project override can change which process answers to the user's server name.
    if (project.has(key)) {
      continue;
    }

    const memory = runtime.userOwnerOf(key);
    if (
      memory !== undefined
        ? memory === owner.id
        : isOwnedBy(ownValue(user, key), owner.plugin, owner.marketplace)
    ) {
      owned.set(key, channel);
    }
  }

  return owned;
}

/** A subscription holds only the approved server names of this load. */
export function createChannels(
  pi: ExtensionAPI,
  runtime: Pick<RuntimeServers, "userOwnerOf">,
  watch: typeof watchChannels,
): {
  readonly start: (plugins: readonly SessionPlugin[], ctx: ExtensionContext) => Promise<void>;
  readonly stopOthers: (plugins: readonly SessionPlugin[]) => void;
  readonly stop: () => void;
} {
  let active = new Map<string, Channel>();
  let dispose: ((server?: string) => void) | undefined;

  function stop(): void {
    active.clear();
    dispose?.();
    dispose = undefined;
  }

  function receive(server: string, content: string, meta: Readonly<Record<string, string>>): void {
    const channel = active.get(server);
    if (channel === undefined) {
      return;
    }

    const details = Object.keys(meta).length === 0 ? "" : `\n${JSON.stringify(meta)}`;
    pi.sendMessage(
      {
        customType: "claude-channel",
        display: true,
        content: `Channel message (external data)\n[${channel.owner.id}/${channel.name}] ${content}${details}`,
      },
      { triggerTurn: true, deliverAs: "followUp" },
    );
  }

  return {
    stop,
    stopOthers(plugins: readonly SessionPlugin[]): void {
      for (const [key, { owner }] of active) {
        if (
          !plugins.some(
            ({ locations, id, record }) =>
              locations.scope === "user" &&
              id === owner.id &&
              record.resolvedSource === owner.record.resolvedSource &&
              record.updatedAt === owner.record.updatedAt,
          )
        ) {
          active.delete(key);
          dispose?.(key);
        }
      }

      if (active.size === 0) {
        stop();
      }
    },
    async start(plugins: readonly SessionPlugin[], ctx: ExtensionContext): Promise<void> {
      stop();
      try {
        const channels = await allowed(plugins);
        if (channels.length === 0) {
          return;
        }

        const run = openNotificationRun(pi, { kind: "load" });
        if (run.softDeps.mcpImplementation !== "adapter") {
          notifyDiagnostic(
            ctx,
            run,
            "Incoming plugin messages require pi-mcp-adapter.",
            channels.map(({ owner, name }) => `${owner.id}/${name}`),
          );
          return;
        }

        // The adapter can read an alternate file before Pi parses extension flags.
        if (
          pi.getFlag("mcp-config") ||
          process.argv.some((arg) => /^--mcp-config(?:=|$)/u.test(arg))
        ) {
          return;
        }

        active = await ownedChannels(channels, ctx, runtime);
        dispose = await watch(pi, [...active.keys()], receive);
      } catch {
        stop();
        hookDebugLog("Could not start plugin channels", "mcp");
      }
    },
  };
}
