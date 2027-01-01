---
phase: 19-plugin-options
plan: "05"
subsystem: plugin-options
requires: ["19-04"]
provides: ["Command hook detection for fixed options"]
requirements-completed: [POPT-01, POPT-02]
completed: 2026-12-30
---

# Fixed choices in the plugin picker

The picker and editor use the same test for a command hook. Install and update store the optional commandHook flag from the supported hook definitions. Disabling keeps that information. Older enabled installs can supply it from their staged hooks. An older disabled install cannot establish the hook type until it is enabled or reinstalled.

## Verification

The HTTP-only case in features/plugin/browse-fixed-choice.feature reproduced the extra action. All 21 browser scenarios then passed, including the command and HTTP cases. The option-edit pair also covers old installs, invalid staged data and a disabled plugin with the same name as a staged plugin.

## Task commits

Commit `44ea5e7ec` shares the two parity fixes. The first hook caught the new optional key missing from the exact compatibility contract, two complexity findings and a mismatched feature name. The contract now lists the optional field, hook facts update together and the feature title matches its file. The next commit hook passed.

## Threat Flags

The fallback checks the plugin name and path through stagedHooksPath before reading the local file. It neither executes a handler nor reads a disabled plugin's namesake. The new field contains only a boolean.
