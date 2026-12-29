Feature: Plugin optional dependencies

  A plugin's own manifest can list plugins that are installed with it and that
  the user can turn off or remove alone. The scenarios run the real extension in
  a headless Pi and use local marketplaces and a local git host in place of
  published ones.

  Background:
    Given the marketplace "tools" is published as a dir source

  Scenario: Installing a plugin installs its optional dependencies after it
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons | scope   | version |
      | tools            | project           | app@tools    | app          | installed |         | project | 1.0.0   |
      | tools            | project           | helper@tools | helper@tools | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | helper@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    When the user reloads pi
    Then the session offers these skills:
      | command             | description              |
      | /skill:app-skill    | A skill of app 1.0.0.    |
      | /skill:helper-skill | A skill of helper 1.0.0. |
