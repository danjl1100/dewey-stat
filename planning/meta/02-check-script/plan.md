
## Objective
Create a project-agnostic script (that lives in `planning`) to check the planning files for conformance to the [[planning]] procedure:
- wikilinks resolve
- tasks listed in [[todo]] listed tasks have no Outcome
- unlisted tasks have Outcome
- mandatory sections from the template are present and non-empty (contain at least some non-whitespace lines before the next heading)

## Scope
No edits to other plans.  Add a terse mention of the script in [[planning]], but it will actually be enforced by the project's checks (once the project checks are established)

## Done when
- Script is created in the `planning` folder
- Tested as reporting this plan.md as failing when temporarily put in invalid states (malformed wikilink, outcome added while still in [[todo]], removed from [[todo]] with no outcome)
- Tested as passing with the final task complete state

## Brainstorming
- Use commonly available / minimal setup scripting language. My top choices would be nushell or python, so python3 probably wins.
- Keep the script as simple as possible (as it will have no external testing infrastructure, keeping lean as a planning asset)