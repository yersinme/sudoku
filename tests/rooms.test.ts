import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanCode, cleanRoomName, isRoomId } from "../lib/rooms/input.ts";

test("название, код и номер комнаты", () => {
  assert.equal(cleanRoomName("  Кто  быстрее? "), "Кто быстрее?");
  for (const bad of ["", "я", "<script>", "x".repeat(25), null]) assert.equal(cleanRoomName(bad), null);
  assert.equal(cleanCode(" k7q-x2m "), "K7QX2M");
  for (const bad of ["K7QX2", "K7QX210", "K7QX01", 5]) assert.equal(cleanCode(bad), null);
  assert.ok(isRoomId("0f8fad5b-d9cb-469f-a165-70867728950e"));
  assert.ok(!isRoomId("../../etc"));
});
