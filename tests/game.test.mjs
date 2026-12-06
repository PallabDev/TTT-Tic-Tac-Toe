import { test } from "node:test";
import assert from "node:assert/strict";
import { WIN_PATTERNS, getWinningLine, getWinner } from "../src/lib/game.ts";

for (const symbol of ["X", "O"]) {
  for (const pattern of WIN_PATTERNS) {
    test(`${symbol} wins across cells ${pattern.join(", ")}`, () => {
      const board = Array(9).fill("");
      for (const index of pattern) board[index] = symbol;
      assert.equal(getWinner(board), symbol);
      assert.deepEqual(getWinningLine(board), pattern);
    });
  }
}

test("an empty or unfinished board has no winner or strike-through", () => {
  assert.equal(getWinner(Array(9).fill("")), null);
  assert.equal(getWinningLine(["X", "O", "", "", "X", "", "", "", ""]), null);
  assert.equal(getWinner(["X", "O", "", "", "X", "", "", "", ""]), null);
});

test("a full board without a winning three is a draw", () => {
  const board = ["X", "O", "X", "X", "O", "O", "O", "X", "X"];
  assert.equal(getWinner(board), "DRAW");
  assert.equal(getWinningLine(board), null);
});

test("a winning final move takes precedence over a draw", () => {
  assert.equal(getWinner(["X", "O", "X", "O", "X", "O", "X", "X", "O"]), "X");
});
