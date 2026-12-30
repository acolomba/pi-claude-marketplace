---
phase: "19"
slug: plugin-options
status: verified
threats_open: 0
asvs_level: 1
created: 2026-12-30
---

# Plugin options security checks

| Threat | Control | Evidence |
| --- | --- | --- |
| Disclosure in the terminal | The form receives no saved secret text. Sensitive fields mask input, including pasted text. | option-edit.test.ts, option-form.test.ts, option-form.feature |
| Plugin-controlled labels | Display text removes control sequences. The sensitive marker comes before the title. | option-form.test.ts |
| Disclosure in shared config | The existing save path uses the user secret store and enforces the union of sensitive labels. | option-save.test.ts, option-form.feature, secrets.feature |
| Saving for another source or after schema changes | Recheck the owner and declarations before writing and refuse stale drafts. | option-save.test.ts |
| Unintended writes | Escape discards every edit. Shared-scope reads cannot edit. | edit-options.test.ts, option-form.feature |
| Reading the wrong staged hooks | Only an enabled record that owns a staged hook file can use the fallback. The path must stay inside the hooks folder. | option-edit.test.ts and stagedHooksPath |
| Command-line disclosure | Pair refusals do not repeat typed text. Use the form to avoid command history. Piped JSON can become a prompt. | configure.feature and 19-RESEARCH.md |

Trust still follows D-PO-07. An option with no sensitive mark is plain even if its title requests a token. Storage is the existing user-only file, not an OS keychain. No new network or filesystem destination was introduced.
