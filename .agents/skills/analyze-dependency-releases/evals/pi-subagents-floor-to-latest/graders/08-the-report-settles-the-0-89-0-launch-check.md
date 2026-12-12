---
type: llm
focus: trace
weight: 1
---

The report settles the 0.89.0 change that stops a child whose required tools are registered but inactive (#3294) by reading the code: it either classifies it as a break for our MCP-granted agents or explains from the code why those agents pass, and it does not leave it as an unverified item to watch
