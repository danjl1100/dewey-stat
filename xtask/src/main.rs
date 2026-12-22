//! Development tasks: `cargo xtask <task>`.

use eyre::{Context as _, bail, ensure};
use std::path::{Path, PathBuf};
use std::process::Command;

const USAGE: &str = "\
Usage: cargo xtask <task>

  checks   run all linters and tests
  web      build the web UI into web/dist (needs node)";

fn main() -> eyre::Result<()> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match args.iter().map(String::as_str).collect::<Vec<_>>()[..] {
        ["checks"] => checks(),
        ["web"] => web_build(),
        ["help" | "--help" | "-h"] => {
            println!("{USAGE}");
            Ok(())
        }
        _ => bail!("unknown arguments\n{USAGE}"),
    }
}

/// Runs every check, stopping at the first failure. Tools that cargo doesn't
/// provide are optional, and listed at the end if they were missing.
fn checks() -> eyre::Result<()> {
    let mut skipped = vec![];

    if has("python3") {
        run("python3", &["planning/check.py"])?;
    } else {
        skipped.push("planning/check.py (needs python3)");
    }
    if has("alejandra") {
        run(
            "alejandra",
            &["--check", "--quiet", "default.nix", "flake.nix"],
        )?;
    } else {
        skipped.push("nix formatting (needs alejandra)");
    }

    // before cargo, which embeds the built UI
    if has("npm") {
        web_build()?;
        npm(&["run", "check"])?;
        npm(&["test"])?;
    } else {
        skipped.push("web UI (needs node)");
    }

    run("cargo", &["fmt", "--all", "--check"])?;
    run(
        "cargo",
        &[
            "clippy",
            "--workspace",
            "--all-targets",
            "--",
            "-D",
            "warnings",
        ],
    )?;
    run("cargo", &["test", "--workspace"])?;
    run_command(
        command("cargo", &["doc", "--workspace", "--no-deps"]).env("RUSTDOCFLAGS", "-D warnings"),
    )?;

    for check in &skipped {
        println!("SKIPPED: {check}");
    }
    println!("checks passed");
    Ok(())
}

/// Builds the web UI, installing its dependencies if the lock file changed.
fn web_build() -> eyre::Result<()> {
    let modified = |path: &str| root().join(path).metadata().and_then(|m| m.modified()).ok();
    let installed = modified("web/node_modules/.package-lock.json");
    if installed.is_none() || installed < modified("web/package-lock.json") {
        npm(&["ci"])?;
    }
    npm(&["run", "build"])
}

fn npm(args: &[&str]) -> eyre::Result<()> {
    run_command(command("npm", args).current_dir(root().join("web")))
}

/// Whether a program can be started.
fn has(program: &str) -> bool {
    Command::new(program).arg("--version").output().is_ok()
}

fn run(program: &str, args: &[&str]) -> eyre::Result<()> {
    run_command(&mut command(program, args))
}

/// A command that runs in the repository root.
fn command(program: &str, args: &[&str]) -> Command {
    let mut command = Command::new(program);
    command.args(args).current_dir(root());
    command
}

fn run_command(command: &mut Command) -> eyre::Result<()> {
    println!("> {command:?}");
    let status = command
        .status()
        .wrap_err_with(|| format!("could not start {command:?}"))?;
    ensure!(status.success(), "{command:?} failed: {status}");
    Ok(())
}

fn root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("..")
}
