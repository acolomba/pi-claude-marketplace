---
name: readme
description: How to change README.md and its localized copies (README.*.md) in this project -- the writing pass every passage gets and the rule that keeps translations in sync. Use when adding or changing text in README.md or any README.*.md.
---

# README changes

## Before you write

Apply the `simple-english` skill in Plain mode and the `humanizer` skill to every passage you add or change.

## What stays out

The README says what the extension does now and how to use it. Before you add a detail, ask whether a refactor or a new release of a dependency makes the sentence wrong while the behavior stays the same. If it does, state the behavior and leave the detail out. The code, `CHANGELOG.md`, or git history already holds it.

- No versions, except the minimum versions in the Requirements section and a version inside a command or an example.
- No paths or line numbers of this repository's source files. Link to a page under `docs/` when the user needs more.
- No counts, dates, or measurements, and no account of how a fact was checked.
- No account of what an earlier release did. `CHANGELOG.md` holds that. Keep an upgrade step only while a user on a supported version still needs it.

## Localized versions

Every `README.*.md` file (for example `README.es.md`) is a translation of `README.md`. The files must never drift.

- When you change `README.md`, apply the same change to every localized README in the same commit.
- When you change a localized README, apply the same change to `README.md` and the other localized READMEs in the same commit.
- Translate prose, table headers, and image alt text. Keep code blocks, command names, file paths, links, and table values identical to `README.md` unless the value itself is prose.
- If you cannot produce a faithful translation, say so and leave a TODO in the conversation, not in the file.
