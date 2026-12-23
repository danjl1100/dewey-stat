Depends on: [[vision/02-top-requirements/plan]], [[vision/03-ui-sketches/plan]], [[vision/05-scan-spike/plan]]

## Objective
Design the high level architecture of the application solving the requirements.


## Scope
Create skeleton Rust project with terse structural comments laying out the architecture for the implementation and test strategy, for future implementation tasks to naturally follow without strictly adhering to a separate architectural document (can get out of date if not inline in the code modules itself). `cargo xtask checks` runs all linting and tests, as the single entry point (there is no hosted CI yet).

Base decisions on the requirements and first slice (`Slice` column) in [[vision/docs/requirements]] and the measurements from [[vision/05-scan-spike/plan]]. Where the design goes against a spike result, say why in `## Decisions`.

The requirements already include the updates from [[vision/03-ui-sketches/recommendations]] and [[vision/05-scan-spike/plan]]. Update them further only where a design decision changes one.

Move the requirements into the crate docs (e.g. a docs-only `requirements` module), keeping the IDs, so the code docs can be read alone and module comments can cite IDs. Leave a one-line pointer in the old file, and update the link in `README.md`.

Settled with the user:
- Language: Rust. 05's parallel walker supports the choice.
- One binary with `scan` and `serve` subcommands. `serve` can start from a stored index and rescan one subfolder on request, updating that index. Rescan is unavailable when the index came from another host.
- The server sends the browser a pruned subtree, with items too small to draw grouped. The whole index is never sent.
- Nix is the primary deploy path, but the packaging is minimal and easy to separate. Build and development must work without it (cargo from rustup, node/deno if the UI needs it).

Before writing the skeleton, agree with the user on:
- how a running `scan` and `serve` share an index that is still being written (SC6), and how a rescan updates a stored one (SC7)
- index format
- UI stack, including how web assets get into the binary for both cargo and nix builds
- license (GPL or AGPL; they differ when someone hosts a modified version for others)

## Done when
- barebones code project created with modules for key sections of the implementation and test
- required dependencies added if there are any that are absolutely certain to meet the requirements
- `cargo xtask checks` runs with at least one test running the do-nothing executable (to prove it's existence). either ignore the todo tests, or leave tests actually do-nothing to pass
- `cargo xtask checks` also runs the planning check script from [[meta/02-check-script/plan]].
- A license is chosen and added: GPL or similar
- The requirements live in the crate docs, and `cargo doc` renders them without warnings.
- The project builds both with plain cargo and with nix.
- The next implementation tasks are listed as Follow-ups, in order, matching the first slice. Include the treemap rendering spike from [[vision/03-ui-sketches/plan]]'s Follow-ups.

## Brainstorming
- test organization could separate between test capabilities/types. maybe filesystem (snapshot events generation), pure (event collecting, ui presentation), and then end to end (filesystem to the user view)
- the split between scanner and viewer, and the portable index between them, is probably the main boundary. The index format is worth a doc comment of its own.
- the path → protection model from 02 is the core domain logic and should be pure and testable without a filesystem.
- likely in later slice, add ability to combine offline scans from multiple hosts (e.g. for comparison against kopia snapshot list --all, which shows snapshots from several hosts)
	- no change to scope as far expected sizes though: users combining several large hosts will reasonably expect render slowdowns and ballooning index sizes as downsides
- the HTML/CSS/JS for 03-ui-sketches was a quick sketch. Need to consider ideas for how to structure the UI code so it is also human maintainable from the first slice.  Weighing something organized like svelte against the extra dependencies it may require

## Decisions
Agreed with the user:
- Sharing (SC6, SC7): the index file is the only channel. `scan` appends about once a second and `serve` follows the file. A rescan appends records that replace one folder. One writer at a time, by file lock. Rejected: `serve` owning the scan (a separate `scan` couldn't be watched), and a socket (two data paths to keep consistent).
- Index format: a custom append-only log of compressed, checksummed blocks. Rejected: SQLite (probably larger, side files make copying mid-scan awkward) and whole-file snapshots (every publish rewrites everything).
- UI: Svelte, TypeScript and Vite. The treemap is plain TypeScript on a canvas. Built assets are not in git: `cargo xtask web` or a nix derivation builds them, and `build.rs` embeds them. Without node, debug builds get a placeholder and release builds fail.
- License: GPL-3.0-or-later, as in soundbox-iii. AGPL's hosting clause matters little for a localhost tool.

Made by the executor, open to review:
- A full scan writes `<index>.partial` and renames it when done. An interrupted rescan changes nothing. So neither can damage a good index.
- Hardlinks are deduplicated when the index is loaded, not during the walk, so a rescan can't lose the only counted link.
- The server prunes by map size in pixels, and the browser does the rectangle layout.
- One TOML file holds both `[scan]` and `[[replication]]`. Only its types and parsing are implemented.
- `serve` rejects foreign `Host` headers, because any website could otherwise reach the index through DNS rebinding.
- One library crate plus `xtask`. Splitting the pure modules into crates can wait until build times or misuse call for it.
- Dependencies are limited to `clap`, `eyre`, `serde` and `toml`. The HTTP server, compression, checksum and file watching libraries are left to the tasks that need them.
- TypeScript 6, because svelte-check's support for 7 is experimental.
- The requirements in the crate docs carry one-line story summaries, because code docs don't cite `planning/`.

From the user's review:
- Skipping caches during a scan is a first-slice option, off by default (new SC9). It goes in now because the index format needs a flag for it. UI5 now also shows the size of hidden caches and how much is unprotected, and G5's estimate says it includes folders left out on purpose.
- Requirement IDs in module docs stay plain text. Links would need a definition line per ID in every file, and rustdoc doesn't check the anchors.
- The two cache settings are named by who acts: `scan_caches` in `[scan]` is what this tool does (default true), and `includes_caches` in `[[replication]]` is what the backup or mirror does. The second is required, because a wrong default would show caches as protected when they aren't.
