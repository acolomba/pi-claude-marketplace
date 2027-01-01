---
status: resolved
trigger: "listing installed plugins alphabetically is correct. where did you get it that we'd preserve installation order. alphabetica throughout"
---

## Current Focus

next_action: none

## Symptoms

expected: Plugin names are alphabetical throughout the browser.
actual: On refresh a marketplace summary appends new names to the previous summary.
errors: CR-20 incorrectly marked the alphabetical initial summary as a failure.
reproduction: Install app after lib, then return to the marketplace and compare with a fresh browser.
started: The prototype used insertion order. The production refresh and reentry logic followed that example.

## Evidence

The pin sorts the Installed tab, but its marketplace summary joins the
installation map directly. The maintainer specified alphabetical order in
all browser lists. A fresh Pi browser already showed app before lib.
Five scenarios reproduced grouping by scope, wrong focus or insertion
order after refresh on the merged tree.

## Resolution

root_cause: The browser grouped available offers by marketplace and retained old names ahead of new installations in the summary.
fix: Use the shared name comparator across Browse, Installed, marketplaces and catalogs. Build the summary from the sorted catalog. Keep stored records unchanged.
verification: Commit 3e580eccc passed all 1,787 paired runs, 127 production proofs and npm run check. The 96 summary differences from the pin are covered by D-PBT-07.
