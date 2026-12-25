---
phase: 02
review: 02-REVIEW.md
titles: json
findings:
  - id: R1-WR-01
    severity: warning
    disposition: fixed
    title: "The entry path or array form shows no note when the plugin has nothing else to install"
  - id: R1-WR-02
    severity: warning
    disposition: fixed
    title: "The refusal of an inline source names `hooks.json` and gives no element index"
  - id: R1-WR-03
    severity: warning
    disposition: fixed
    title: "The no-`plugin.json` scenario cannot tell HSRC-04 from HSRC-03"
  - id: R1-WR-04
    severity: warning
    disposition: fixed
    title: "Comments describe the single-file reader that this phase removed"
  - id: R1-IN-01
    severity: info
    disposition: fixed
    title: "The resolve-time containment check and the read of a named file are separate steps"
  - id: R1-IN-02
    severity: info
    disposition: deferred
    title: "A duplicate file is detected by exact path text, so a case-insensitive filesystem loads one file twice"
  - id: R1-IN-03
    severity: info
    disposition: fixed
    title: "An author-written absolute hooks path reaches a row's cause text unredacted"
  - id: R1-IN-04
    severity: info
    disposition: fixed
    title: "`unavailable()` receives the whole mutable accumulator as its options bag"
  - id: R1-IN-05
    severity: info
    disposition: fixed
    title: "The containment check runs before the D-CF5-27 skip, so naming the standard file can refuse a plugin"
  - id: R2-WR-01
    severity: warning
    disposition: fixed
    title: "A named hooks file that fails the schema or is not JSON still gets a reason that does not name it"
  - id: R2-WR-02
    severity: warning
    disposition: fixed
    title: "The IN-03 skip rests on a false claim: the `enable` row shows the resolver's reasons with no path removed"
  - id: R2-WR-03
    severity: warning
    disposition: fixed
    title: "The hooks refusal reaches `info` with raw control characters, now including text from `hooks/hooks.json`"
  - id: R2-IN-01
    severity: info
    disposition: fixed
    title: "The dotted location keeps JSON Pointer escapes"
  - id: R2-IN-02
    severity: info
    disposition: fixed
    title: "No test covers the entry-form note on the warm git stand-in"
---

# Phase 02: code review dispositions

Two review passes and two fix passes ran. `02-REVIEW.md` holds the second
pass, and commit `da475565` holds the first. `02-REVIEW-FIX.md` holds both fix
passes. The two passes reuse finding numbers, so each ID here has the prefix
`R1-` or `R2-`.

| Finding  | Disposition | Where                                                              |
| -------- | ----------- | ------------------------------------------------------------------ |
| R1-WR-01 | fixed       | `052c6a9c` (a new catalog state for the note on an unavailable row) |
| R1-WR-02 | fixed       | `10f17e80`, completed for named files by `a086b8bd`                |
| R1-WR-03 | fixed       | `ddc8af09`                                                         |
| R1-WR-04 | fixed       | `7b41ce25`                                                         |
| R1-IN-01 | fixed       | `078197ca` (a comment; the residual race is AR-02-05)              |
| R1-IN-02 | deferred    | BACKLOG `HOOKSRCCASE-01`                                           |
| R1-IN-03 | fixed       | `5c09a7dc` (skipped in the first pass; R2-WR-02 proved it real)    |
| R1-IN-04 | fixed       | `052c6a9c`                                                         |
| R1-IN-05 | fixed       | `6e0092fd`                                                         |
| R2-WR-01 | fixed       | `a086b8bd`                                                         |
| R2-WR-02 | fixed       | `5c09a7dc`                                                         |
| R2-WR-03 | fixed       | `fb9c8502`, and `3ced13a3` for event names and matchers            |
| R2-IN-01 | fixed       | `a086b8bd`                                                         |
| R2-IN-02 | fixed       | `778aa621`                                                         |

The second reviewer also noted, outside the diff, that a hook event key with a
line break skipped the schema check. The second fix pass found that such a key
could make the composer throw and reached `info` unescaped, and fixed both in
`3ced13a3`.

No third review pass ran. The security audit read the same code after the
second fix pass (`02-SECURITY.md`), and the full `npm run check` ran on the
tree after it. The audit's three findings outside this review are BACKLOG
`HOOKSTDLINKNOTE-01`, `DISABLECAUSEPATH-01`, and `FORMESSAGESEP-01`.
