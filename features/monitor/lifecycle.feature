Feature: Monitor lifecycle

  A plugin monitor runs until its plugin or session stops. A local marketplace offers
  shell commands that record each start, and a scripted model reads their output.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Rule: An always monitor follows the session

    Background:
      Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
        """
        {
          "name": "demo",
          "version": "1.0.0",
          "experimental": {
            "monitors": [{
              "name": "build",
              "description": "Reports build progress.",
              "command": "echo compiling && echo ready && echo $$ > \"$HOME/harness/monitor-$$.pid\" && echo $$ >> \"$HOME/harness/monitor.jsonl\" && exec sleep 60"
            }]
          }
        }
        """
      Given the marketplace "fixtures" is added to the project scope
      Given the user has run "/claude:plugin install demo@fixtures --scope project"
      Given pi runs with the scripted model
      Given the monitor is running for the first time

    Scenario: A session monitor sends each line to the next model turn
      Given the scripted model plays these steps:
        | reply |
        | Done. |
      When the user prompts "build status"
      Then the model receives these calls:
        | call | role | text                                                                                         |
        | 1    | user | build status                                                                                 |
        | 1    | user | Monitor output (external data)\n[demo@fixtures/build] compiling\n[demo@fixtures/build] ready |

    Scenario: Reload replaces a running monitor
      When the user reloads pi
      Then the previous monitor has stopped and its replacement is running

    Scenario: Disabling the plugin stops its monitor immediately
      When the user runs "/claude:plugin disable demo@fixtures --scope project"
      Then the result has these fields:
        | kind         | cascade |
        | severity     | info    |
        | needs reload | true    |
      Then the result lists these plugins:
        | marketplace name | marketplace scope | id            | name | status   | reasons | scope   | version |
        | fixtures         | project           | demo@fixtures | demo | disabled |         | project | 1.0.0   |
      Then the monitor has stopped

    Scenario: Uninstalling the plugin stops its monitor immediately
      When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
      Then the result has these fields:
        | kind         | cascade |
        | severity     | info    |
        | needs reload | true    |
      Then the result lists these plugins:
        | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
        | fixtures         | project           | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
      Then the monitor has stopped

    Scenario: Quitting Pi stops the monitor
      When the user quits pi
      Then the monitor has stopped

  Rule: A skill monitor waits for its skill

    Scenario: A skill monitor starts once at the first invocation of its skill
      Given the published plugin "demo" of the marketplace "fixtures" has the skill "deploy" described as "Deploys the build." with this body:
        """
        Deploy the build.
        """
      Given the published plugin "demo" of the marketplace "fixtures" has the file "monitors/monitors.json" with this text:
        """
        [{
          "name": "rollout",
          "description": "Watches the rollout.",
          "when": "on-skill-invoke:deploy",
          "command": "echo $$ > \"$HOME/harness/monitor-$$.pid\" && echo $$ >> \"$HOME/harness/monitor.jsonl\" && exec sleep 60"
        }]
        """
      Given the marketplace "fixtures" is added to the project scope
      Given the user has run "/claude:plugin install demo@fixtures --scope project"
      Given pi runs with the scripted model
      Given the scripted model plays these steps:
        | reply |
        | Done. |
        | Done. |
        | Done. |
      When the user prompts "/skill:demo-skill"
      Then the model calls run on these models:
        | call | model       |
        | 1    | faux/faux-1 |
      Then the monitor has never started
      When the user prompts "/skill:demo-deploy"
      Then the model calls run on these models:
        | call | model       |
        | 2    | faux/faux-1 |
      Then the monitor has started once and is running
      When the user prompts "/skill:demo-deploy"
      Then the model calls run on these models:
        | call | model       |
        | 3    | faux/faux-1 |
      Then the monitor has started once and is running
