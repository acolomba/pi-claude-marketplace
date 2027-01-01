# Phase 11 — Skill and Command Discovery

Autonomous scope on features/gaps8, 2026-12-30. Phase 5 supplied component names. Reviewed by the maintainer on 2026-12-31.

- D-CPL11-01. Amend SK-5, CM-4 and D-14 for the four component types here. Follow contained links using the manifest boundary. Keep direct traversal and absolute path refusals. Use the plugin root skill only without a skills declaration or directory. Include dot-prefixed command paths.
- D-CPL11-02. Amend D-RG8-04 and D-ALM-01. Hide non-user-invocable skills and commands through Pi autocomplete. Preserve typed refusal, model access and unrelated results, including longer completions at an exact hidden name.
- D-CPL11-03. Keep YAML alias values across name rewriting. Enforce the 64 KiB header limit for skills, commands and agents. Accept Claude Code's boolean words.

## Evidence

The 13 rows of parity/{skills,agents,skill-and-command-fields,hook-running}.json for PSKL-01, PSKL-06, PSKL-09 and PHRN-05 record Claude Code 2.1.358. Reviewed 2026-12-30. See 11-RESEARCH.md. No change to workflow links, MCP files, network access or write roots.
