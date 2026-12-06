## Objective

Critically review the working structure in `planning.md`, to catch any pitfalls in the mechanisms for repeated agent use in both the task-planner and task-executor roles.


## Scope
As with all tasks in the `meta` category, this only touches `planning/` and not the actual project (currently empty).

## Brainstorming

I listed scattered thoughts here, we can walk through them and discuss to better clarify the intent. I don't know the answers here, and am trying to anticipate potential snags.

- if the information is too verbose for task-executors, parts could be extracted to role-specific files (role-planner.md, role-executor.md) in the planning/ folder.
    - likely executor and planner need to understand the anatomy of the `plan.md` files to some extent, to know how to hand off (mark as done, etc) which I guess is currently common
    - specific details for types of files needed, for the planner?
        - <category>.md should not have a file listing, that's what the directory listing and `planning.md` "todo" list is for
    - barebones template for `plan.md` and `<category>.md`?
- any improvements to layout for better discovery while keeping context lean (especially if using leaner AI models for task execution)
- the top-level `planning/` files may be reused in different projects (clearing out project-specific details in the "current open tasks" listing).  what tweaks could help separate out the process from the project specific info?
- overconstrained - are any instructions overly restrictive to the point they could actually get in the way of future planning and execution?
- create another meta task for reviewing the planning and execution history to identify issues in the process.  how to know when to revisit, keep a "meta counter" in the main planning.md root for reviewing the process? how to balance feature workload vs improving the process?
    - is another role needed to fetch out the next task to work? or is that needlessly complex?
- inconsistent state - how to avoid planning.md referencing a nonexistent file, etc.  if somehow the process is not cleanly followed.   Do `plan.md` files need a work log, or capture that all in the executor role info?
- are notes in the current `vision/vision.md` and `meta/meta.md` files scoped to the wrong place?

- looking back at any particular `plan.md`, it should be clear at a high level what actions were taken (not just what was planned to be done).  the executor should probably provide a (very brief, very terse) list of actions done

## Decisions
- Planners are a mix of human and agents, so the process is documented for agents, including fixing nonconforming drafts.
- Executors only append to `plan.md`; planner sections preserve original intent.
- The executor closes the task in a separate final `close:` commit, which a reviewer can drop to reopen.
- Git workflow is a single `agent` branch for work in progress, with the user-moved `upstream` as authoritative. It is repo-specific, so it lives in `AGENTS.md`, not `planning.md`.
- Execution is serial, so there is no in-progress or claimed marker.
- Reuse is by copying the folder: `planning.md` is project-generic, and the open list moved to `todo.md`.
- Entry point is `AGENTS.md` alone; the harness reads it natively when no `CLAUDE.md` exists.
- Links are wikilinks with paths relative to `planning/`: written once, clickable in Obsidian.
- `<category>.md` naming is kept (works as an Obsidian folder note); task folder `<NN>` is a permanent ID, not a priority.
- Role-specific files are deferred until `planning.md` grows past ~100 lines.

## Outcome
- Rewrote `planning.md` as generic process: roles, executor read set, structure rules, `plan.md` anatomy and templates, lifecycle, consistency rule.
- Moved the open task list to `todo.md`.
- Added root `AGENTS.md`: entry point plus git workflow.
- Fixed typos in `vision/vision.md`; converted the link in `vision/02-top-requirements/plan.md` and added its `Depends on:` line.

Follow-ups:
- Script to check consistency (wikilinks resolve, listed tasks have no Outcome, unlisted tasks have one), e.g. in `checks.sh` once the project exists.
- Meta task to review Process friction after the first few vision tasks close.

Process friction:
- none
