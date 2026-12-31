---
phase: 18-marketplace-sources-and-plugin-folders
plan: "01"
subsystem: marketplace
tags: [git, import, headers, settings]
requires: [17-plugin-sources]
provides:
  - Custom and sparse marketplace checkout
  - Local file and inline catalog import
  - Authenticated hosted catalogs
affects: [20-plugin-lifecycle]
plan_head_before: 84f02bac5acb104d8296b3d88ca5d3207ecd0317
plan_head_after: 3543a38a010bad50b2a1699a82aeed435427c4cc
requirements-completed: [PSRK-04, PSRK-05]
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/import/headers.ts
    - features/marketplace/sparse-checkout.feature
  modified:
    - extensions/pi-claude-marketplace/domain/source.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/hosted-catalog.ts
    - extensions/pi-claude-marketplace/persistence/secrets-io.ts
key-decisions:
  - D-CPL18-01 keeps the existing scope and storage model.
  - D-CPL18-02 stores imported headers in user secrets.
  - D-CPL18-03 allows configured headers for catalogs and same-origin archives.
  - D-CPL18-04 skips submodules for sparse checkouts.
  - D-CPL18-05 replaces marketplace entries as a whole across configuration layers.
---

# Marketplace sources and plugin folders

Commit 3ac71b9cc implements the marketplace fields, import, checkout, recovery, decisions and parity evidence. Commit 3543a38a0 corrects the sparse refresh fixture so that the catalog itself changes. Both passed the commit hook. See 18-VALIDATION.md for final checks and 18-REVIEW-DISPOSITION.md for the review resolutions.

## Threat Flags

A catalog helper can run during a background fetch with user permissions. Pi trust gates project helpers. Imported headers stay in user secrets and a hop off origin drops them. The maintainer approved sending catalog credentials to archives on the same origin. Entry headers take precedence and entry helpers still require separate approval.

## Decisions for review

The maintainer declined cache relocation, read-only seed directories, session directories, mod watching and the session folder and URL flags. Inline catalogs reuse the hosted staging code with a reserved .invalid address as identity. Missing owner defaults to the marketplace name. A project must import its own credentials to use a protected catalog. See D-CPL18-01 through D-CPL18-05.
