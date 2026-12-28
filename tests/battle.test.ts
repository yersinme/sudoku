import assert from "node:assert/strict";
import { test } from "node:test";
import { newerRoom } from "../lib/rooms/merge.ts";
import type { BattleState, RoomInside } from "../lib/rooms/types.ts";
import { isTicketValid, makeTicket } from "../lib/sudoku/ticket.ts";

const room = (battle: Partial<BattleState>) =>
  ({ member: true, battle: { id: "b1", puzzle: "1", done: 0, mistakes: 0, result: null, ...battle } }) as RoomInside;

test("опоздавший ответ не откатывает батл", () => {
  const now = room({ done: 3 });
  assert.equal((newerRoom(now, room({ done: 2 })) as RoomInside).battle?.done, 3);
  assert.equal((newerRoom(now, room({ done: 4 })) as RoomInside).battle?.done, 4);
  assert.equal((newerRoom(now, room({ id: "b2" })) as RoomInside).battle?.done, 0);
  assert.equal((newerRoom(room({ result: "win" }), room({})) as RoomInside).battle?.result, "win");
  assert.equal(newerRoom(now, null), null);
});

test("метка подходит только к своему полю", () => {
  const ticket = makeTicket("123", "secret");
  assert.ok(isTicketValid(ticket, "123", "secret"));
  assert.ok(!isTicketValid(ticket, "124", "secret"));
  assert.ok(!isTicketValid(ticket, "123", "other"));
  assert.ok(!isTicketValid(undefined, "123", "secret"));
  assert.ok(!isTicketValid(ticket, "123", "secret", "free"));
  assert.ok(isTicketValid(makeTicket("123", "secret", "free"), "123", "secret", "free"));
});
