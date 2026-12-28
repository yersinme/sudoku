import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanQuery, digitOf, isPublicId, relationTo } from "../lib/friends/logic.ts";
import type { FriendsState } from "../lib/friends/types.ts";

test("поиск принимает ник или ID и ничего лишнего", () => {
  assert.equal(cleanQuery("  Тимур  К "), "Тимур К");
  assert.equal(cleanQuery("k7qx2m"), "k7qx2m");
  for (const bad of ["", "т", "%%", "<b>", "x".repeat(17), 7, null]) assert.equal(cleanQuery(bad), null);
  assert.ok(isPublicId("K7QX2M"));
  for (const bad of ["k7qx2m", "K7QX2", "K7QX01", null]) assert.ok(!isPublicId(bad));
});

test("отношение к игроку и его цифра", () => {
  const p = (publicId: string) => ({ publicId, nick: publicId });
  const state: FriendsState = {
    friends: [{ ...p("AAAAAA"), online: true, busy: false }],
    incoming: [p("BBBBBB")],
    outgoing: [p("CCCCCC")],
    invites: [],
  };
  const seen = ["AAAAAA", "BBBBBB", "CCCCCC", "DDDDDD"].map((id) => relationTo(id, state));
  assert.deepEqual(seen, ["friend", "received", "sent", "none"]);
  for (const id of ["AAAAAA", "K7QX2M", "999999"]) assert.ok(digitOf(id) >= 1 && digitOf(id) <= 9);
});
