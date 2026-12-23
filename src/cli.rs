//! Command line arguments. Only parses and dispatches.

use clap::Parser as _;
use std::path::PathBuf;

#[derive(Debug, clap::Parser)]
#[command(version, about)]
struct Args {
    #[command(subcommand)]
    command: Command,
}

#[derive(Debug, clap::Subcommand)]
enum Command {
    /// Walk the configured roots and write an index
    Scan {
        /// TOML config with the roots to scan
        #[arg(long)]
        config: PathBuf,
        /// Index file to write
        #[arg(long)]
        index: PathBuf,
        /// Rescan only this folder, updating the existing index
        #[arg(long)]
        only: Option<PathBuf>,
    },
    /// Serve the web UI for an index, on localhost
    Serve {
        /// TOML config with the replications. Without it, protection status is unknown
        #[arg(long)]
        config: Option<PathBuf>,
        /// Index file to show. A scan may still be writing it
        #[arg(long)]
        index: PathBuf,
    },
}

/// Parses the process arguments and runs the chosen subcommand.
///
/// # Errors
/// Returns any error from the subcommand.
pub fn run() -> eyre::Result<()> {
    match Args::parse().command {
        Command::Scan { .. } => eyre::bail!("scan is not implemented yet"),
        Command::Serve { .. } => eyre::bail!("serve is not implemented yet"),
    }
}
