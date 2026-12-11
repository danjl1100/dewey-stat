Depends on: [[vision/01-user-stories/plan]]

## Objective

Define requirements the project must meet to best solve the [[vision/01-user-stories/plan]].

## Scope
Do not create any code implementations.
Creating comments for future tests modules is acceptable, as long as it doesn't constrain the possible designs to meet these requirements (for now, don't even commit to a specific programming language, yet).
Think - high-level test plan (OK), specific test cases assuming specific endpoints or interfaces (NO).

## Brainstorming
- update the project-level documentation to make it clear to potential users (From a glance) what the project will do to solve their needs
- limit complexity in these areas to keep the tool nimble:
	- the user inputs the kind of backup for backed up folders, but the tool likely shouldn't have a list of "backup tools it knows about". rather, the user should configure backup type and the verify process as freeform text. output would be to supply user provided shell script snippets for copy/paste, but out of scope for tool to run those scripts itself (the whole point is for the user to exercise their checks)
	- one idea for the verification scheduling is to use obsidian task plugin style - the tool uses markdown as the state of the tasks to run. user marks completions in obsidian, which adds repeat entries automatically. then the tool reconciles any changes between the new-export and old-user-updated markdown to keep the user's external task list up to date
- visualization of files/folder sizes by a coherent snapshot of colored (light shine gradient?) rectangles is desirable, with the area conveying the size and individual color showing the file extension
- for a specific folder scope zoom level (or even globally) may want to identify the contribution of file types in aggregate (e.g. mp3 total size and count, vs .mp4 total size and count)
