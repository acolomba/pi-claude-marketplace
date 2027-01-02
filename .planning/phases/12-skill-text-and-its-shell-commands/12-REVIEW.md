# Independent change review

The review covers the independent changes and the integration after Phase 10. See 12-DISCUSSION-LOG.md for the six maintainer decisions.

| Finding | Resolution and regression check |
| --- | --- |
| A suspended hook can outlive its invocation. | Propagate cancellation and recheck the session generation before launch. |
| A malformed matcher can bypass the prompt and agent restriction. | Keep the restriction on the malformed matcher path. |
| A vetoed script can contain a second inline match. | Reject overlap before preflight. Test the blocked script and its allowed neighbor under D-CPL12-06. |
| The process default permissions can expose saved shell output. | The atomic write sets mode 0600. The test checks the saved mode. |
| A linked data folder can redirect saved output and cleanup. | Both checks start at the scope root. The test verifies that the outside folder stays empty and the preview omits the error. |
| The project trust decision can change after discovery. | Pass the invocation's current trust through both typed paths. Test both states for the same directory. |
| Redirections and escaped quotes can change exit classification. | The shell-specific scan handles redirection, quoting and escapes. Test a miss with redirected errors and a compound failure. |
| A literal copy can capture a replacement. | Keep matched positions and assemble output in source order. Check a disabled command beside its literal lookalike. |
| Message rows show image counts but hide order. | Compare both distinct PNG payloads and MIME types in the model log. |
| Escaping a preview tag can exceed the display limit. | Apply the shell preview limit after escaping and test a tag at the start. |
