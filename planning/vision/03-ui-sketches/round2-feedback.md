# Round 2 feedback

Interview over the round 2 sketches (`sketches/layout.html`, `sketches/replications.html`, commit 64e4ec6f, change-id ttvyxpor). Changes were applied in the following commit.

**R2-A combined layout.** Works, with changes (all applied):
1. Filter chips: no filter is the default, drawn as all four on. The first click narrows to that one status, later clicks add to the union, and clearing the last returns to no filter. This replaces the confusing all-off state. The user also clarified that the four chips are the non-overlapping split as built (round 1's "protected (either)" was a slip).
2. Selecting in the map reveals the item in the tree: its folder chain opens, a file opens its type group, and the tree scrolls to it.
3. Tree highlighting: the share of parent moves to the size column. Current and selected state show on the name cell only.
4. Selection card order: replication status first (stable), then size, type, dataset and count, then the path last, because its length varies most. Type and protection details further down the panel changing with the selection is fine.

**R2-B ordering during a scan.** Always sorted by size, with the "not walked yet" block pinned to the small/right end so it doesn't swap places mid-scan. Applied in both orderings.

**R2-C files inside type groups.** Yes: the 40 largest files plus a tail banded by size decade answers T5.

Replications view: no comments beyond the round 1 follow-up (optional in-UI editor).
