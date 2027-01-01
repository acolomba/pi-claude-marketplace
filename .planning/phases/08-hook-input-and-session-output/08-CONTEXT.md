# Hook Input and Session Output

<decisions>
Follow Claude Code 2.1.358 throughout the seven phase requirements. Reuse the hook dispatch path, preserve atomic writes and containment, and verify Pi capability limits with trials. Leave PHIO-05 and PHIO-08 to their own phases. Keep terminal and non-plugin identity choices gated on review.
</decisions>

On 2026-12-31 the [hooks reference](https://code.claude.com/docs/en/hooks) and installed 2.1.358 executable agreed on OSC 0/1/2/9/99/777 and BEL. The executable further disallows digit-led OSC 9 except progress. High confidence. Pi's TUI exposes a terminal writer, so IL-2 need not change. The reference identifies configured servers by origin. D-PG6-07 omits non-plugin servers. A name alone cannot establish origin. The row sources in parity/hook*.json identify the contract for the remaining fields. See 08-RESEARCH.md for Pi evidence.
