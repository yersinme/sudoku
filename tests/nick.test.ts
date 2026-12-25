import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanNick } from "../lib/account/nick.ts";

test("ник: хорошие принимаются, плохие нет", () => {
  assert.equal(cleanNick("  Әсел   77 "), "Әсел 77");
  assert.equal(cleanNick("Player_1"), "Player_1");
  for (const bad of ["", "a", "x".repeat(17), "<b>hi</b>", "_name", "a\u202Eb", "😀😀", null, 5]) {
    assert.equal(cleanNick(bad), null);
  }
});
