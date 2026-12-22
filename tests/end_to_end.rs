//! Runs the binary, from files on disk to API responses.

use std::process::Command;

#[test]
fn binary_runs() -> std::io::Result<()> {
    let output = Command::new(env!("CARGO_BIN_EXE_dewey-stat"))
        .arg("--version")
        .output()?;
    let expected = concat!("dewey-stat ", env!("CARGO_PKG_VERSION"), "\n");
    assert_eq!(String::from_utf8_lossy(&output.stdout), expected);
    assert!(output.status.success());
    Ok(())
}

#[test]
#[ignore = "needs scan and serve"]
fn copied_index_shows_same_totals() {
    todo!("scan, move the index, serve with and without the config (IX1, IX4)")
}

#[test]
#[ignore = "needs serve"]
fn foreign_host_header_is_rejected() {
    todo!("UI10")
}
