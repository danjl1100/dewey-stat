This folder is the knowledge base focused on planning future work in the project, via subfolders specific to discrete tasks.

## Purpose and Roles

- **Focused-task work** all plan-specific information for the assigned task is in **one** self-contained plan subfolder. Of course, shared reference material outside the plan folder are permitted (avoid repeating globally-useful information in the plan, use a brief reference instead).
- **Task planners** may review old/completed documents in plan subfolders, only if needed for context on creating the next plans. Construct the plan folder with the focused-task worker in mind. Note, however, that high-level goals are likely much more useful for the worker. DO NOT provide explicit implementations, but rather provide touchstones and give the rationale for the requirements to be fulfilled.  The worker has almost the same resources as the task planner, the only limitation they have is decreased visibility on how the task fits in the larger picture of past and future plans.

NOTE: General concepts that are relevant for all future development belong in documentation outside of this task-oriented planning folder.

## Planning Folder Structure
This `planning` folder contains sub-folders for categories of task, then numbered folders for each task. Each folder's index.md describes that folder.

Example structure:
- `planning/`
    - `planning.md` (this file)
    - `meta/`
        - `meta.md`
        - `01-design-processes/`
            - `plan.md`
        - `02-refine-process-xyz-interactions/`
            - `plan.md`
    - `vision/`
        - `vision.md`
        - `01-define-requirements/`
            - `plan.md`
The structure can grow in breadth while maintaining targeted lookups into category subfolder's `<category>.md` summary and inner-most task `plan.md` details. Keep the upper-level category `<category>.md` files brief, instead referring to inner plans for details.

This is a living knowledge structure. If a closed plan had a fatal flaw in the reasoning, it's OK to add a brief reference to the task that fixes the issue, to leave a trail for future task planners to avoid similar issues. Don't opine, be direct and to the point.

## Items

The following plan subfolders are open for work. Removal from this list is the sole signal (within this planning folder) that a task is complete.

- <./meta/01-roles>
- <./vision/01-user-stories>
- <./vision/02-top-requirements>
