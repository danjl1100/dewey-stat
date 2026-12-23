//! Scans generated trees in a temporary folder, and checks the index.
//!
//! The generator returns the expected totals along with the tree, so tests
//! don't compute them with the code under test.

#[test]
#[ignore = "needs scan"]
fn totals_match_generated_tree() {
    todo!("sizes, counts and extensions, with caches, excludes and hardlinks (SC2 to SC5)")
}

#[test]
#[ignore = "needs scan"]
fn skipped_caches_are_listed_without_size() {
    todo!("SC9")
}

#[test]
#[ignore = "needs scan"]
fn scanned_files_are_unchanged() {
    todo!("G1")
}

#[test]
#[ignore = "needs scan"]
fn unreadable_folders_are_counted() {
    todo!("G5")
}

#[test]
#[ignore = "needs scan"]
fn interrupted_scan_leaves_readable_partial_index() {
    todo!("SC6")
}

#[test]
#[ignore = "needs rescan"]
fn rescan_updates_totals_above() {
    todo!("SC7")
}
