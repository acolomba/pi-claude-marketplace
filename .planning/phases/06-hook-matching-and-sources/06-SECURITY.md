---
phase: 06-hook-matching-and-sources
status: verified
asvs_level: 1
threshold: high
threats_total: 9
threats_secured: 9
threats_open: 0
verified: 2026-12-30
commit: 04492436b
---

# Security verification

The first audit secured seven controls and identified two ways to bypass hook selection. The second audit verified both fixes and the time limit on event regex evaluation. All nine controls are secured. Paths below are relative to `extensions/pi-claude-marketplace/`.

| Threat | Severity | Verified control | Evidence |
| --- | --- | --- | --- |
| T-06-0101 | High | A malformed or blank predicate cannot act like an omitted predicate. Both matcher and condition must pass. | domain/components/hooks.ts 487–503, bridges/hooks/if-field/index.ts 162–236 and 424–482, bridges/hooks/dispatch.ts 319–330 |
| T-06-0102 | High | Tool and path limits retain independent deny semantics. | orchestrators/run-settings/limit-rules.ts 242–288, bridges/hooks/if-field/index.ts 167–170 and 228–265, index.ts 463, 558 and 900, edge/run-settings.ts 129–132 and 197–204 |
| T-06-0201 | High | Provider, operation and staged skill path identify eligible calls. Workflow schedules have no Cron mapping. | bridges/hooks/equivalent-tool.ts 20–145, bridges/hooks/mcp-tool-view.ts 260–280 and 336–338, orchestrators/skill-invocation.ts 150–171 and 392–423 |
| T-06-0202 | High | CR-01 validates translated inputs and rejects changes to the verified hook identity before mutation. A staged read retains its path. | bridges/hooks/tool-input-equivalent.ts 32–117 and 139–201, bridges/hooks/event-adapters.ts 371–410, bridges/hooks/equivalent-tool.ts 153–175 |
| T-06-0203 | High | CR-02 uses the verified name before and after execution. A staged read matches only Skill for literal, regex and conditional checks. | bridges/hooks/dispatch.ts 199–246, 2137–2166 and 2482–2506, bridges/hooks/if-field/index.ts 452–468 |
| T-06-0301 | High | Only a trusted, distinct project contributes project settings. Disabled hooks leave routing buckets empty. | persistence/config-io.ts 74–82 and 177–187, persistence/config-merge.ts 210–229, bridges/hooks/event-router.ts 2209–2239 and 687–709, bridges/hooks/runtime.ts 742–752 |
| T-06-0401 | Medium | A fixed script receives regex data with a 500 ms timeout per pattern. Invalid patterns and timeouts select nothing. | domain/components/hook-events.ts 395–425, domain/components/hooks/partition.ts 80, bridges/hooks/dispatch.ts 268 |
| T-06-0402 | Medium | Unknown plugin events and exact Cron-only matchers require partial consent. Supported alternatives stay active. Unknown skill events drop separately. | domain/skill-hooks.ts 62–92, domain/components/hooks/matcher.ts 56–72 and 110–140, domain/components/hooks/partition.ts 57–67 and 175–187, domain/hooks-resolution.ts 112–135, orchestrators/plugin/install-outcome.ts 979–989 |
| T-06-0403 | High | Form and schema checks precede composition. Structural failures still block partial installs. Path checks continue through staging and hydration. | domain/components/hooks.ts 276–348, domain/hooks-composition.ts 233–246 and 394–416, domain/component-paths.ts 24–36, domain/plugin-resolver.ts 1050–1055 and 1156–1169, bridges/hooks/stage.ts 278–284, bridges/hooks/event-router.ts 1457–1503 |

The standard-file link disclosure remains covered by the existing Phase 5 acceptance R-02-0205. The audit found no new unregistered threats after the fixes. See 06-REVIEW-FIX.md for the regression cases.

## Security Audit 2026-12-31

| Metric | Count |
|---|---|
| Threats found | 9 |
| Closed | 9 |
| Open | 0 |
