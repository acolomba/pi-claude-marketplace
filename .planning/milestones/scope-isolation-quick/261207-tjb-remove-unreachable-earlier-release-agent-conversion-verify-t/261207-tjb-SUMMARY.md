---
quick_id: 261207-tjb
status: dropped
audit_acknowledged:
  milestone: new-backwards-compatibility
  at: 2026-12-08
  status: dropped
---

# 261207-tjb: dropped, nothing executed

The planner checked the update and reinstall paths that rewrite agent frontmatter
(quoted-name rename, dropping `async: false`). They are the ordinary regeneration of
an agent file, which a current-generation scope reaches on every update and
reinstall. They are not a conversion of files from an earlier release. The task's
precondition failed, so the user dropped it. No code changed.

## Threat Flags

None -- no code changed.
