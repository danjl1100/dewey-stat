# Agents

Work in this repository is planned in `planning/`. Before planning or executing a task, read `planning/planning.md` (process) and `planning/todo.md` (open tasks).

## Git Workflow

All work happens on the `agent` branch. `upstream` holds reviewed work and is moved only by the user. Review may rewrite commits (new hashes) or drop a task's `close:` commit to reopen it.

1. Before starting work: `git merge --ff-only upstream`.
2. If that fails, `upstream` is authoritative. Show the user `git log --oneline upstream..agent` and confirm before running `git reset --hard upstream`. If a `close:` commit was dropped, address the review feedback, then `git cherry-pick` that commit back on top (the reflog still holds it).
3. Work in several logical commits. A task's last commit is its `close:` commit (see `planning/planning.md`).
