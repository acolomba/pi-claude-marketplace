# Monitors and channels

The maintainer approved plugin monitors on vanilla Pi and adapter-only incoming channels. See 23-RESEARCH.md for the binary, documentation and live trials. Keep native server tools and configuration usable without the adapter. Do not start another bot, change Pi or work on PMCP-03. Hold integration for Phase 21.

Monitor lines are external data for the next prompt. Only a channel with explicit consent may start a turn. Use Pi's native session and skill dispatch. Exclude one-shot modes and child sessions. Keep activation policy separate from the monitor work.

The user approved persistent consent with `plugins["name@marketplace"].allowChannels` in the user config. No project may authorize remote turns. Honor native plugin enablement separately. Keep plugin pairing and sender authorization in the server.
