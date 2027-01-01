Feature: Plugin errors

  The errors command reports the last load in this session.
  The session runs in a headless Pi with a project config on disk.

  Scenario: Errors reports the invalid config from the last load
    Given a config in scope project and layer base, with this text:
      """
      { "autoapply": "yes" }
      """
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | summary                      | tally label       | tally failures | tally warnings |
      | cascade | error    | false        | Some operations have failed. | Reconcile pending | 2              | 0              |
    Then the results list these marketplaces and plugins:
      | marketplace name    | marketplace scope | marketplace status | marketplace reasons | id                                      | name                | status | reasons          | scope   | cause chain                                           | cause truncated | leaks | rollback partial |
      | claude-plugins.json | project           | failed             | invalid manifest    | claude-plugins.json@claude-plugins.json | claude-plugins.json | failed | invalid manifest | project | schema validation failed: /autoapply: must be boolean | false           |       |                  |
    When the user runs "/claude:plugin errors"
    Then the result has these fields:
      | kind         | usage-info |
      | severity     | info       |
      | needs reload | false      |
      | usage        | Some operations have failed.\n\n⊘ claude-plugins.json [project] (failed) {invalid manifest}\n  ⊘ claude-plugins.json (failed) {invalid manifest}\n    cause: schema validation failed: /autoapply: must be boolean\n\nReconcile pending: 2 failures |
