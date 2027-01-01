---
phase: "16"
status: fixed
fixed: 3
skipped: 0
---

# Phase 16 review fixes

### CR-01: Main-agent MCP grants can include another server and exclude the intended one

Fixed in `8d7b67df4`. Check the namespace and original tool identity at selection and dispatch. Require an unambiguous name for eager tools without metadata. Gateway denials also check nested server names in `06ab4de39`.

### CR-02: The main agent keeps skills excluded by its tool list

Fixed in `8d7b67df4`. Omit inherited skills from the prompt and apply the same restriction when judging calls.

### CR-03: Typed model overrides use the previous model's skill budget

Fixed in `8d7b67df4`. Use the pending model when projecting the prompt. A real Pi session dropped descriptions for the smaller model and restored them on return. A later model switch failure remains unpredictable when building the prompt.
