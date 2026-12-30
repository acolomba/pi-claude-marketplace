# Hook review corrections

Resolved in 90832d772 before the integrated commit.

- CR-01. The adapter decodes a rewrite against the original Pi tool and checks the resulting operation before changing input. The two scenarios in features/hook/rewrite-identity.feature preserve the original listing and read. Eight owner cases initially failed.
- CR-02. A renamed operation compares only its verified name. Staged reads and Edit retain their explicit aliases. The negative TaskStop expression and foreign Workflow unit cases now pass. The native subagent_stop hook recorded an extra message before the fix and none afterward.
- WR-01. The map and routing entry contracts now distinguish an absent condition from a condition that never fires.
- The first commit attempt failed lint and Fallow. The declarations now precede their uses, the exported signatures expose no private types, and Fallow reports no new issues.
