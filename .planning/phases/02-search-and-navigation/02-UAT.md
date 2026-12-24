---
status: testing
phase: 02-search-and-navigation
source: [02-VERIFICATION.md]
started: 2026-12-24T15:58:14.000Z
updated: 2026-12-24T20:03:24.000Z
---

## Independent review

The verifier read the code and ran the named cases. In its view all 16 rules
hold. It is not a person, so each result stays pending until the maintainer
accepts it. "Judgment Prohibitions" in [02-VERIFICATION.md](02-VERIFICATION.md)
gives the reason for each verdict.

## Current Test

number: 1
name: PBN-04. Review case N13 and the unit tests titled PBN-04.
expected: |
  No action or focus follows from the name alone.
awaiting: user response

## Tests

### 1. PBN-04. Review case N13 and the unit tests titled PBN-04.
expected: No action or focus follows from the name alone.
result: [pending]

### 2. PBC-02. Review case S3 and the tests titled TUI-S101.
expected: A search never confirms text that the browser hides.
result: [pending]

### 3. PBC-02. Review browser-list.ts and cases T14, T15, F9 and D11.
expected: A search uses no network, writes no file and changes no installation state.
result: [pending]

### 4. PBN-08. Review the comparison rules of scripts/tui-compare.mjs, with nameCompanion, and the rule of scripts/tui-reference.mjs for a disabled plugin (case D9-disable).
expected: No rule takes an expected cell from the output of Pi.
result: [pending]

### 5. PBN-07. Review CutRing and case T12.
expected: No cut or search text reaches the clipboard, a file or a later browser.
result: [pending]

### 6. PBN-07. Review cases T14 and T15.
expected: A paste never runs an action.
result: [pending]

### 7. PBC-03. Review cases S20, S20-long and F19 to F21. In Project scope, paste a very long search that finds nothing.
expected: The screen still shows that a search, a filter or a scope emptied the list. The cut sentence loses its scope words, and the Scope control shows the choice.
result: [pending]

### 8. PBN-05. Review cases F1, F12 and N12.
expected: A scope or a filter changes no record and runs no action in another scope.
result: [pending]

### 9. PBN-06. Review the tests titled TUI-S83.
expected: Every pointer action has a key.
result: [pending]

### 10. PBN-06. Review case P2 and the tests titled TUI-S81 and TUI-S88.
expected: A canceled press changes no installation, configuration or choice.
result: [pending]

### 11. PBC-04. Review cases D6 and D11.
expected: An unknown or unsupported fact never reads as supported.
result: [pending]

### 12. PBC-04. Review case D11.
expected: Info starts no download.
result: [pending]

### 13. PBC-04. Open Info of a server that reads a variable that has a value and one that has none.
expected: Info shows names only, never a value.
result: [pending]

### 14. PBC-04. Read the three forms of the Runtime line in the install form (case D9-variables).
expected: No Runtime line says that the plugin cannot be installed, and Install stays offered.
result: [pending]

### 15. PBN-08. Review cases K4 and L6.
expected: A terminal below the minimum acts on no hidden control.
result: [pending]

### 16. PBN-08. Review cases L5 and M3-plain.
expected: Focus is never shown by color alone.
result: [pending]

## Summary

total: 16
passed: 0
issues: 0
pending: 16
skipped: 0
blocked: 0

## Gaps
