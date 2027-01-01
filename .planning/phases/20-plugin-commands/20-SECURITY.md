---
phase: "20"
slug: plugin-commands
status: verified
---

# Plugin command security

| Boundary | Control | Evidence |
| --- | --- | --- |
| A shared project can influence user plugins | Only trusted projects can mask user resources. The project lock protects changes to the overlay. User records stay intact. | project-disables, enable-disable, discovery and hook tests |
| A deadline can interrupt a write | Existing autoapply consent still applies. Transfers receive an abort signal. The load awaits cleanup and a later explicit apply can retry. | reconcile/load, reconcile/apply and hosted-manifest-fetch tests |

A project override cannot isolate agents, workflows or persistent MCP registrations that another extension reads from shared files. No author command has permission here to write outside the existing roots.
