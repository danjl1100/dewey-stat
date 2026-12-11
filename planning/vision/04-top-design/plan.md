Depends on: [[vision/02-top-requirements/plan]]

## Objective
Design the high level architecture of the application solving the requirements.


## Scope
Create skeleton project with terse structural comments laying out the architecture for the implementation and test strategy, for future implementation tasks to naturally follow without strictly adhering to a separate architectural document (can get out of date if not inline in the code modules itself). Basic ci (if rust, xtask) hook to run all linting and tests.

## Done when
- barebones code project created with modules for key sections of the implementation and test
- required dependencies added if there are any that are absolutely certain to meet the requirements
- ci hook runs with at least one test running the do-nothing executable (to prove it's existence). either ignore the todo tests, or leave tests actually do-nothing to pass
## Brainstorming
- assess whether Rust is suitable for the solution. It's my default, but if something is possibly a better fit then let's discuss.
- test organization could separate between test capabilities/types. maybe filesystem (snapshot events generation), pure (event collecting, ui presentation), and then end to end (filesystem to the user view)