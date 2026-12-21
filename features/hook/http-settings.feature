Feature: Hook HTTP settings

  A config file can list the URLs and header variables that HTTP hooks can use.
  These scenarios use local config files and send no hook requests.

  Scenario Outline: A wrong HTTP list type makes the config invalid
    Given a config in scope project and layer local, with this text:
      """
      { "<key>": <value> }
      """
    When the user runs "/claude:plugin autoapply on --scope project --local"
    Then the result has these fields:
      | kind           | cascade                      |
      | severity       | error                        |
      | needs reload   | false                        |
      | summary        | Some operations have failed. |
      | tally label    | Reconcile pending            |
      | tally failures | 2                            |
      | tally warnings | 0                            |
    Then the result lists these plugins:
      | marketplace name          | marketplace scope | marketplace status | marketplace reasons | id                                                  | name                      | status | reasons          | scope   | cause chain                        | cause truncated | leaks | rollback partial |
      | claude-plugins.local.json | project           | failed             | invalid manifest    | claude-plugins.local.json@claude-plugins.local.json | claude-plugins.local.json | failed | invalid manifest | project | schema validation failed: <detail> | false           |       |                  |
    Then the "claude-plugins.local.json" file of the project scope holds this text:
      """
      { "<key>": <value> }
      """

    Examples:
      | key                    | value        | detail                                 |
      | allowedHttpHookUrls    | null         | /allowedHttpHookUrls: must be array    |
      | httpHookAllowedEnvVars | "TOKEN"      | /httpHookAllowedEnvVars: must be array |
      | httpHookAllowedEnvVars | ["TOKEN", 1] | 1: must be string                      |
