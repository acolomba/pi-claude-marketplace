# Partial implementation review

The reviewer found two issues in direct MCP limits. An exact rule could miss a second split at a double underscore. A short name could also take precedence over a known different server. The revised checks use alternate splits, keep nested wildcard semantics and defer to known server identities. The added owner cases cover both spellings, long names, known proxy identities and unrelated servers. The proxy path keeps its separate handling of unknown server keys.

No runtime regression was identified in FK-05 or FM-07. The linked-path review required reverse matching for anchored directory links, now covered on Linux and macOS. Pi controls the eventual file open. The complete phase review remains outstanding.
