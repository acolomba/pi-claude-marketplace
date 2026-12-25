Feature: Slash command typed refusal

  Protects Claude Code's refusal of a command whose frontmatter says the user may not type it,
  under every name the user can type. A local marketplace and a scripted model stand in for
  published and real ones.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario Outline: Typing <typed line> for a command that the user may not type is refused under the name <typed name>
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "hidden" with this command file:
      """
      ---
      name: hush
      description: Runs the hidden check.
      user-invocable: false
      ---

      Run the hidden check.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user prompts "<typed line>"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /<typed name>

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "<typed name>" skill for you.
      """

    Examples:
      | typed line     | typed name  |
      | /demo:hidden x | demo:hidden |
      | /demo:hush     | demo:hush   |
      | /hush          | hush        |
