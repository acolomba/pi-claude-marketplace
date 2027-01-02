import { createChannels } from "../orchestrators/channels.ts";
import { createMonitors } from "../orchestrators/monitors.ts";
import { sessionPlugins } from "../orchestrators/session-plugins.ts";
import { watchChannels } from "../platform/channel-protocol.ts";
import { startMonitorProcess } from "../platform/monitor-process.ts";

import type { RuntimeServers } from "../orchestrators/mcp/runtime-servers.ts";
import type { ExtensionAPI, ExtensionContext } from "../platform/pi-api.ts";

/** Owns plugin event sources for the parent session only. */
export function registerSessionEvents(
  pi: ExtensionAPI,
  child: boolean,
  runtime: RuntimeServers,
): {
  readonly skillStarted: (file: string) => void;
  readonly followAfter: <Args extends readonly unknown[]>(
    run: (...args: Args) => Promise<void>,
  ) => (...args: Args) => Promise<void>;
} {
  const channels = createChannels(pi, runtime, watchChannels);
  const monitors = createMonitors(startMonitorProcess);
  let session: ExtensionContext | undefined;

  if (!child) {
    // The adapter can initialize after this extension during session_start.
    pi.on("resources_discover", async (_event, ctx) => {
      session = ctx;
      const plugins = await sessionPlugins(ctx);
      await monitors.start(plugins);
      await channels.start(plugins, ctx);
    });
    pi.on("before_agent_start", monitors.beforeStart);
    pi.on("session_shutdown", async () => {
      session = undefined;
      channels.stop();
      await monitors.stopOthers([]);
    });
  }

  return {
    skillStarted: monitors.skillStarted,
    followAfter<Args extends readonly unknown[]>(run: (...args: Args) => Promise<void>) {
      return async (...args: Args) => {
        try {
          await run(...args);
        } finally {
          if (session !== undefined) {
            const plugins = await sessionPlugins(session);
            channels.stopOthers(plugins);
            await monitors.stopOthers(plugins);
          }
        }
      };
    },
  };
}
