# Planning

This folder is the knowledge base for planning future work, organized as one self-contained folder per discrete task.

This file is project-generic process, and can be copied to other projects unchanged. Project-specific state lives in [[todo]] and the category folders.

General concepts relevant to all future development belong in project documentation outside this folder.

## Roles

- **Planner** (human or agent): creates task folders and lists them in [[todo]]. Provide goals, touchstones, and the rationale behind requirements. DO NOT provide explicit implementations. Review closed plans only as needed for context. The executor has the same resources as the planner, except less visibility into how the task fits among past and future plans, so put that context in the plan.
- **Executor** (agent, with user input): works exactly one task. All task-specific information is in that task's folder. Shared reference material outside the folder is fine; reference it briefly rather than repeating it.

The executor's read set is: this file, [[todo]], the task's `<category>.md`, its `plan.md`, and whatever those link to.

Either role, on finding a plan that doesn't conform to this process (missing sections, broken links), fixes the form without changing the intent.

## Structure

- `planning/`
    - `planning.md`: process (this file, project-generic)
    - `todo.md`: ordered list of open tasks (project-specific)
    - `check.py`: conformance check for this folder (project-generic)
    - `<category>/`
        - `<category>.md`: purpose, where outputs go, category-wide constraints
        - `<NN>-<short-name>/`
            - `plan.md`
            - other files (optional): planning-only material (reference notes, mockups, scripts), linked from `plan.md`. Project outputs go where `<category>.md` says.

- `<category>.md` is named after its folder. Keep it brief. No file listing; the directory and [[todo]] serve that purpose.
- `<NN>` is a permanent ID within its category: increasing, never reused or renumbered. It is not a priority.
- Create a new category only when a task fits no existing category's purpose and outputs.
- Links use wikilinks with the path relative to `planning/`, without `.md`: `[[vision/01-user-stories/plan]]`.

## `plan.md` Anatomy

| Section | Written by | When | Content |
|---|---|---|---|
| `Depends on:` line | planner | creation, optional | links to tasks that must close first |
| `## Objective` | planner | creation | what, and why |
| `## Scope` | planner | creation | boundaries, what not to do |
| `## Done when` | planner | creation, optional | touchstones for completion |
| `## Brainstorming` | planner | creation, optional | unordered thoughts, open questions |
| `## Decisions` | executor | during work | questions resolved with the user, choices made, with brief rationale |
| `## Outcome` | executor | at close | actions taken, follow-ups, process friction |

Sections are only appended, never rewritten. The planner sections preserve the original intent.

Template for new plans:

```markdown
Depends on: [[<category>/<NN>-<short-name>/plan]]

## Objective

## Scope

## Done when

## Brainstorming
```

Template for `## Outcome` (all terse):

```markdown
## Outcome
- <action taken>

Follow-ups:
- <work discovered but not done here; the planner decides whether it becomes a task>

Process friction:
- <what in this process got in the way, or "none">
```

## Lifecycle

1. **Plan**: create the task folder and `plan.md`, then add a link to [[todo]] at its priority position.
2. **Execute**: take the first item in [[todo]] whose dependencies are closed. Commit work in logical commits. Stay within Scope; record Decisions as they are made. Discovered work goes to Follow-ups, not into scope.
3. **Close**: in one final commit with message `close: <category>/<NN>-<short-name>`, add `## Outcome` and remove the item from [[todo]]. Keep this commit separate from the work commits, so a reviewer can drop it to reopen the task.
4. **Revisit**: if a closed plan's reasoning later proves flawed, add one line at its top, `Superseded by: [[<link>]]` (or `Partially superseded by:`). Be direct; don't opine. Closed plans are otherwise not edited.

A task is open if and only if it is listed in [[todo]]. A listed task with an Outcome, or an unlisted task without one, is inconsistent; fix it when found.
`python3 planning/check.py` reports these, unresolved wikilinks, and missing or empty required sections.

When Process friction notes accumulate across closed plans, the planner schedules a `meta` task to review them.
