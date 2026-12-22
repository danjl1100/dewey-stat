Tasks to develop the high-level goals for the project.

Outputs include:
- top-level project documentation (project README.md)
- high-level design in doc comments within code modules
    - keep doc comments terse and focused on bare-minimum context for future development
    - expanded explanation of reasoning why can live within the `planning/` structure, only used for archaeology during later planning
- before code is created, docs live in `planning/vision/docs` shared folder for initial vision plans (moved into the relevant code doc comments once code exists, leaving a one-line pointer to the new location so links from closed plans still resolve)
- after that, the code docs are the source of truth and stand alone. Markdown docs are supplemental and high level, and code doesn't cite them
