Feature: Plugin reset upgrade

  A user who upgrades from release 0.23.0, the last release with migration
  code, runs one reset and gets the scope that a fresh install of the same
  declarations gives, with every leftover of earlier releases gone and the
  user's own files kept (RST-05, RST-06). Records in that release's shape stand
  in for the upgrade, and a local marketplace for a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source

  Scenario: Reset writes claude-plugins.json from a record that release 0.23.0 wrote and leaves out the plugin installed as a dependency
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 1.0.0   |              |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install app@fixtures --scope project"
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
    Given the user has deleted the config files of the project scope
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 4                         |
    Then the results list these marketplaces and plugins:
      | marketplace name    | marketplace scope | marketplace status | id           | name | status    | reasons              | scope   | version |
      | claude-plugins.json | project           | added              |              |      |           |                      |         |         |
      | fixtures            | project           | added              | app@fixtures | app  | installed |                      | project | 1.0.0   |
      | fixtures            | project           | added              | lib@fixtures | lib  | installed | dependency installed | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | app@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@fixtures | 1.0.0   | true    |
      | lib@fixtures | 1.0.0   | true    |

  Scenario: Reset removes the workflow files that an earlier release saved in the former directory and keeps the user's file there
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the former saved workflows directory of the project holds the workflows the installation record names, and the user's file "theirs.json" with the text "Their own workflow.", before the reset
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | added              | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the reset has left only the user's file "theirs.json" with the text "Their own workflow." in the former saved workflows directory of the project
