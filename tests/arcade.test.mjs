import test from "node:test";
import assert from "node:assert/strict";
import { start, move, view, botMove, ludoMoves } from "../arcade/engine.mjs";
import { games } from "../arcade/catalog.mjs";

test("hands stay private for a ten-player deal and only the active seat can play", () => {
  const round = start("uno", 10);
  const own = view(round, 1);
  assert.equal(own.hand.length, 7);
  assert.equal(own.counts.length, 10);
  for (const key of ["hands", "deck", "used"]) assert.ok(!(key in own));
  assert.equal(move(round, 1, "draw"), false);
  assert.equal(move(round, 0, -1), false);
  round.top = "11";
  round.hands[0] = ["21", "22", "3★"];
  assert.equal(move(round, 0, 1), false);
  assert.equal(move(round, 0, { index: 2, color: 3 }), true);
  assert.equal(round.top, "3★");
});
test("UNO house rules apply directions, penalties and calls on the server", () => {
  const r = start("uno", 4);
  r.top = "12";
  r.hands[0] = ["1↔", "0+", "0⊘"];
  assert.ok(move(r, 0, 0));
  assert.equal(r.turn, 3);
  r.hands[3] = ["1+", "20"];
  assert.ok(move(r, 3, "uno"));
  assert.ok(move(r, 3, 0));
  assert.equal(r.hands[3].length, 1);
  assert.equal(r.hands[2].length, 9);
  assert.equal(r.turn, 1);
  r.hands[1] = ["1⊘", "20"];
  assert.ok(move(r, 1, 0));
  assert.equal(r.hands[1].length, 3);
  assert.equal(r.turn, 3);
});
test("a Ludo capture sends an opponent to base and exact rolls finish", () => {
  const r = start("ludo", 2);
  r.pawns = [
    [25, 56, 56, 56],
    [1, -1, -1, -1],
  ];
  r.roll = 2;
  assert.ok(move(r, 0, 0));
  assert.equal(r.pawns[1][0], -1);
  r.turn = 0;
  r.pawns[0][0] = 54;
  r.roll = 3;
  assert.equal(move(r, 0, 0), false);
  r.roll = 2;
  assert.ok(move(r, 0, 0));
  assert.equal(r.winner, 0);
});
test("Ludo identifies a forced move and respects exact rolls", () => {
  const r = start("ludo", 2);
  r.pawns[0] = [20, -1, 55, 56];
  r.roll = 2;
  assert.deepEqual(ludoMoves(r), [0]);
  r.roll = 1;
  assert.deepEqual(ludoMoves(r), [0, 2]);
  r.roll = 6;
  assert.deepEqual(ludoMoves(r), [0, 1]);
});
test("chess rejects illegal moves and detects checkmate", () => {
  const r = start("chess", 2);
  assert.equal(move(r, 0, "e2e5"), false);
  for (const m of ["f2f3", "e7e5", "g2g4", "d8h4"])
    assert.ok(move(r, r.turn, m));
  assert.equal(r.winner, 1);
  assert.equal(move(r, 0, "a2a3"), false);
});
for (const kind of Object.keys(games))
  test(kind + " bot moves respect server rules", () => {
    const r = start(kind, games[kind].max);
    for (let i = 0; i < 40 && r.winner === null; i++)
      assert.ok(move(r, r.turn, botMove(r)));
  });
