---
phase: quick-270101-cqk
plan: "01"
type: execute
wave: 1
depends_on: []
files_modified: [LICENSE, COPYING, README.md, README.es.md, CHANGELOG.md]
autonomous: true
requirements: []
---

<objective>
Extend Alessandro Colomba's four copyright notices through 2027. Keep the first publication year and license terms intact.
</objective>

<tasks>
<task type="auto">
  <name>Review tracked year references and update the notices</name>
  <action>Check tracked blobs, Git LFS content and paths. Preserve dated records, examples, fixtures and numeric constants. Add an unreleased changelog entry.</action>
  <verify>Run git diff --check and pre-commit. Inspect the npm tarball and compare the four notices with the originals.</verify>
  <done>Both license files and both READMEs agree. No runtime or historical records change.</done>
</task>
</tasks>
