Depends on: [[vision/02-top-requirements/plan]], [[vision/05-scan-spike/plan]]

## Objective
Design the high level architecture of the application solving the requirements.


## Scope
Create skeleton project with terse structural comments laying out the architecture for the implementation and test strategy, for future implementation tasks to naturally follow without strictly adhering to a separate architectural document (can get out of date if not inline in the code modules itself). Basic ci (if rust, xtask) hook to run all linting and tests.

Base decisions on the requirements and first slice from [[vision/02-top-requirements/plan]] and the measurements from [[vision/05-scan-spike/plan]]. Where the design goes against a spike result, say why in `## Decisions`.

Also update any requirements from the updates in [[vision/03-ui-sketches/recommendations]]

## Done when
- barebones code project created with modules for key sections of the implementation and test
- required dependencies added if there are any that are absolutely certain to meet the requirements
- ci hook runs with at least one test running the do-nothing executable (to prove it's existence). either ignore the todo tests, or leave tests actually do-nothing to pass
- `checks.sh` (or the CI hook) also runs the planning check script from [[meta/02-check-script/plan]].
- A license is chosen and added: GPL or similar
- The next implementation tasks are listed as Follow-ups, in order, matching the first slice from 02.

## Brainstorming
- assess whether Rust is suitable for the solution. It's my default, but if something is possibly a better fit then let's discuss.
- test organization could separate between test capabilities/types. maybe filesystem (snapshot events generation), pure (event collecting, ui presentation), and then end to end (filesystem to the user view)
- if A1 holds, the split between scanner and viewer, and the portable index between them, is probably the main boundary. The index format is worth a doc comment of its own.
- the path → protection model from 02 is the core domain logic and should be pure and testable without a filesystem.
- likely in later slice, add ability to combine offline scans from multiple hosts (e.g. for comparison against kopia snapshot list --all, which shows snapshots from several hosts)
	- no change to scope as far expected sizes though: users combining several large hosts will reasonably expect render slowdowns and ballooning index sizes as downsides
- the HTML/CSS/JS for 03-ui-sketches was a quick sketch. Need to consider ideas for how to structure the UI code so it is also human maintainable from the first slice.  Weighing something organized like svelte against the extra dependencies it may require
