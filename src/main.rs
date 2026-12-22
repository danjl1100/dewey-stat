//! Entry point. Everything is in the library, see [`dewey_stat::cli`].

fn main() -> eyre::Result<()> {
    dewey_stat::cli::run()
}
