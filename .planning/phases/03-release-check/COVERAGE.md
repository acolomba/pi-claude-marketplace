# API Coverage -- the npm registry, the Agent SDK types, and the Claude Code documentation

> Full coverage by default. Opt-outs are explicit, reasoned decisions.

| capability | decision | reason |
| --- | --- | --- |
| npm registry: newest version of a package | INTEGRATE | |
| npm registry: record of one version with its checksum | INTEGRATE | |
| npm registry: archive of one version | INTEGRATE | |
| Agent SDK: Claude Code version in package.json | INTEGRATE | |
| Agent SDK types: hook events, inputs, outputs, handlers, and groups | INTEGRATE | |
| Agent SDK types: settings and marketplace sources | INTEGRATE | |
| Documentation: the reference tables of 11 pages | INTEGRATE | |
| Changelog: entries that name a part of a plugin | INTEGRATE | |
| npm registry: search, owners, download counts, and publishing | OPT-OUT | The check reads two packages that it knows by name |
| Agent SDK types: AgentDefinition | OPT-OUT | It is the API of the SDK and not the frontmatter of a plugin agent (D-CPL3-04) |
| Agent SDK: its functions and messages | OPT-OUT | They are no part of a plugin, and nothing of the package runs (D-CPL3-08) |
| Claude Code binary | OPT-OUT | It has no stable names (D-CPL3-03) |
| claude plugin validate | OPT-OUT | It would run downloaded code (D-CPL3-03) |
| schemastore: the schemas of plugin.json and of a marketplace | OPT-OUT | They are from April 2026 and lack newer fields (D-CPL3-03) |
| Documentation: the other pages | OPT-OUT | They hold no list of names, or a compared page holds the same names |
