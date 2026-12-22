import assert from "node:assert/strict";
import { test } from "node:test";
import { formatBytes } from "./format.ts";

test("formats bytes with a binary unit", () => {
  assert.deepEqual(
    [0, 999, 1024, 1536 * 1024, 20 * 1024 ** 4].map(formatBytes),
    ["0 B", "999 B", "1.00 KiB", "1.50 MiB", "20.0 TiB"],
  );
});
