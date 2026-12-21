Feature: Hook HTTP

  A plugin can declare an HTTP hook on an event that never sends it a request.
  A local server records every request from the scripted Pi session.

  Scenario: An HTTP hook on SessionStart installs with a mismatch and sends nothing
    Given the http hook server denies tool calls at "/check" with "Blocked by the hook"
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event        | matcher | type | url                      |
      | check | SessionStart | *       | http | {http hook server}/check |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons            | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | hook type mismatch | project | 1.0.0   |
    When the user starts a new pi session with the hooks recording
    Then the hooks record no runs
    Then the http hook server has received these requests:
      | method | path and query | headers | body |
