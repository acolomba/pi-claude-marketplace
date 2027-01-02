# Partial implementation review

The reviewer found two issues in direct MCP limits. An exact rule could miss a second split at a double underscore. A short name could also take precedence over a known different server. The revised checks use alternate splits, keep nested wildcard semantics and defer to known server identities. The added owner cases cover both spellings, long names, known proxy identities and unrelated servers. The proxy path keeps its separate handling of unknown server keys.

No runtime regression was identified in FK-05 or FM-07. The linked-path review required reverse matching for anchored directory links, now covered on Linux and macOS. Pi controls the eventual file open. The complete phase review remains outstanding.

## Follow-up

The direct MCP fixes passed review. The reviewer identified one additional case where the namespace itself contains a double underscore. A real adapter scenario confirmed the denial arrived only at the nested check. The adapter's namespace description now provides evidence for an additional early refusal on adapter-owned tools. If that description changes, the ordinary direct and nested checks remain. The scenario now passes for both namespace shapes.

The reviewer also identified two Bash cases. Node's path.resolve collapses parent segments before following links. Checking the absolute spelling and the normalized path covers physical traversal. GNU tee treats a dash as a file. The parser preserves this operand while omitting standard input markers for cat, head and tail.

## Discovery and named runs

Review found that Pi can start a turn with a custom notification, and expands skill bodies before the model sees the prompt. Capture the user's mention before expansion. Keep guidance in a structured section so later extensions can add their own sections. Retain the existing override when an earlier extension supplied an opaque prompt.

The companion suggests a short UUID on completion. Its native tool-call IDs must also stay usable. Label resolution trims the same whitespace as the peer, reserves native identifiers and tracks prefix resumes only when unique among observed runs. Ambiguous labels stop resolving. No cross-session registry was added.
