# Phase 19 – Plugin Options

## Phase Boundary

Close POPT-01 and POPT-02 on features/gaps6. Stay on phase 19 even though the shared state points at 6. Leave channel and bundle options to their owners.

## Implementation Decisions

- D-PO-01, D-PO-05 to D-PO-07 and D-PO4-01 already settle storage, ownership, retention and sensitivity. Keep both stores, source checks, and the existing save path.
- Resume OPTFORM-01 deferred by D-PO-08. Use the terminal for masked input. Pi RPC cannot host a custom component. Preserve pair input and mode-selected output under D-PO1-07 and D8.
- Keep bare configure as the D-PO7-01 overview. Named configure edits all fields. Install prompts for missing required values without defaults. Enable prompts for any unset value. Escape discards the draft and leaves the completed operation intact.

## Existing Code Insights

Reuse option-state, option-save, configurePlugin and the plugin picker. Keep the interaction outside locks. No saved secret enters the renderer.

## Deferred Ideas

OPTKEYCHAIN-01 remains separate. Do not change the adapter override.
