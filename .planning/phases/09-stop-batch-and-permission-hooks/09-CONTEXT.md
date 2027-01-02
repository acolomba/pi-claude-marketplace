# Stop, batch, and permission hooks

<decisions>
Use the existing hook dispatcher and Pi's public events. Preserve the host's approval and session model. Ask before introducing behavior beyond the plugin contract. Do not replay tools from a transcript. Trial abort before adding dependent events.
</decisions>

The [Claude Code hook reference](https://code.claude.com/docs/en/hooks) and parity ledger define the event payloads and decisions. The ledger targets 2.1.358. Defer ranks below denial and above ask. An interactive terminal keeps its usual permission flow. Batch hooks run once after the last result. Interrupt runs in the main conversation only.
