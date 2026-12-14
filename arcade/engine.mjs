import { randomInt } from "node:crypto";
import { Chess } from "chess.js";
import { matches, outer, safe, corner } from "./catalog.mjs";

function shuffle(cards) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function start(kind, count) {
  const round = { kind, count, turn: 0, winner: null, note: "" };
  if (kind === "chess") round.chess = new Chess();
  if (kind === "grid") round.cells = Array(9).fill("");
  if (kind === "ludo")
    round.pawns = Array.from({ length: count }, () => [-1, -1, -1, -1]);
  if (kind === "uno") {
    const symbols = [..."01234567890123456789↔↔⊘⊘++★★"];
    round.deck = shuffle(
      symbols.flatMap((symbol) => [0, 1, 2, 3].map((color) => color + symbol)),
    );
    round.hands = Array.from({ length: count }, () => round.deck.splice(0, 7));
    round.top = round.deck.splice(
      round.deck.findIndex((c) => /\d/.test(c[1])),
      1,
    )[0];
    round.used = [];
    round.direction = 1;
    round.called = false;
  }
  return round;
}

export function view(round, index) {
  const { hands, chess, ...rest } = round;
  if (hands)
    return {
      turn: round.turn,
      winner: round.winner,
      note: round.note,
      top: round.top,
      called: round.called,
      direction: round.direction,
      hand: hands[index],
      counts: hands.map((h) => h.length),
      lastAction: round.lastAction,
    };
  if (chess)
    return {
      ...rest,
      board: chess
        .board()
        .flat()
        .map((p) => (p ? p.color + p.type : "")),
      moves: chess.moves({ verbose: true }).map((m) => m.lan),
      check: chess.inCheck(),
    };
  return rest;
}

function canMove(step, roll) {
  return step === -1 ? roll === 6 : step + roll <= 56;
}
export function ludoMoves(round) {
  if (!round.roll) return [];
  return round.pawns[round.turn].flatMap((step, index) =>
    canMove(step, round.roll) ? [index] : [],
  );
}

function draw(r, seat, count) {
  for (let i = 0; i < count; i++) {
    if (!r.deck.length) r.deck = shuffle(r.used.splice(0));
    if (!r.deck.length) return;
    r.hands[seat].push(r.deck.pop());
  }
}

export function move(r, player, action) {
  if (player !== r.turn || r.winner !== null) return false;
  let advance = 1;
  let note = "";
  if (r.kind === "grid") {
    if (!Number.isInteger(action) || r.cells[action] !== "") return false;
    r.cells[action] = "XO"[player];
    r.line = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ].find((line) => line.every((i) => r.cells[i] === r.cells[action]));
    if (r.line) r.winner = player;
    else if (!r.cells.includes("")) r.winner = -1;
  } else if (r.kind === "chess") {
    if (
      typeof action !== "string" ||
      !r.chess.moves({ verbose: true }).some((m) => m.lan === action)
    )
      return false;
    note = r.chess.move({
      from: action.slice(0, 2),
      to: action.slice(2, 4),
      promotion: action[4],
    }).san;
    if (r.chess.isCheckmate()) r.winner = player;
    else if (r.chess.isDraw()) r.winner = -1;
  } else if (r.kind === "ludo") {
    const pieces = r.pawns[player];
    if (!r.roll) {
      if (action !== "roll") return false;
      const die = randomInt(1, 7);
      r.die = { value: die, player };
      if (pieces.some((p) => canMove(p, die))) {
        r.roll = die;
        advance = 0;
      } else note = "No move";
    } else {
      if (
        !Number.isInteger(action) ||
        action < 0 ||
        action > 3 ||
        !canMove(pieces[action], r.roll)
      )
        return false;
      const to = pieces[action] === -1 ? 0 : pieces[action] + r.roll;
      pieces[action] = to;
      const square = outer(corner(player, r.count), to);
      if (to < 51 && !safe(square)) {
        r.pawns.forEach((team, i) =>
          team.forEach((step, j) => {
            if (
              i !== player &&
              step >= 0 &&
              step < 51 &&
              outer(corner(i, r.count), step) === square
            ) {
              team[j] = -1;
              note = "Capture!";
            }
          }),
        );
      }
      if (pieces.every((p) => p === 56)) r.winner = player;
      if (r.roll === 6) advance = 0;
      r.roll = null;
    }
  } else {
    const hand = r.hands[player];
    if (action === "uno") {
      if (hand.length !== 2 || r.called || !hand.some((c) => matches(c, r.top)))
        return false;
      r.called = true;
      r.note = "UNO!";
      return true;
    }
    if (action === "draw") {
      if (
        !r.deck.length &&
        !r.used.length &&
        !r.hands.some((h) => h.some((c) => matches(c, r.top)))
      )
        r.winner = -1;
      draw(r, player, 1);
      note = "Drew a card";
    } else {
      const index = Number.isInteger(action) ? action : action?.index;
      if (
        !Number.isInteger(index) ||
        !hand[index] ||
        !matches(hand[index], r.top)
      )
        return false;
      const symbol = hand[index][1];
      const color = action?.color;
      if (
        symbol === "★" &&
        (!Number.isInteger(color) || color < 0 || color > 3)
      )
        return false;
      r.used.push(r.top);
      r.top = hand.splice(index, 1)[0];
      if (symbol === "★") r.top = String(color) + symbol;
      if (symbol === "↔") {
        r.direction *= -1;
        note = "Direction reversed";
      }
      if (symbol === "⊘" || symbol === "+") {
        advance = 2;
        note = "Skipped a turn";
        if (symbol === "+") {
          draw(r, (player + r.direction + r.count) % r.count, 2);
          note = "Draw two · skipped";
        }
      }
      if (hand.length === 1) {
        if (!r.called) {
          draw(r, player, 2);
          note = "Missed UNO · drew two";
        } else note = "UNO!";
      }
      if (!hand.length) r.winner = player;
    }
    r.called = false;
    advance *= r.direction;
  }
  r.note = note;
  r.turn = (player + advance + r.count) % r.count;
  return true;
}

export function botMove(r) {
  const pick = (list) => list[randomInt(list.length)];
  if (r.chess) return pick(r.chess.moves({ verbose: true })).lan;
  if (r.cells) return pick(r.cells.map((_, i) => i).filter((i) => !r.cells[i]));
  if (r.pawns)
    return r.roll
      ? pick(ludoMoves(r))
      : "roll";
  const index = r.hands[r.turn].findIndex((c) => matches(c, r.top));
  if (index === -1) return "draw";
  const hand = r.hands[r.turn];
  if (hand.length === 2 && !r.called) return "uno";
  return hand[index][1] === "★" ? { index, color: randomInt(4) } : index;
}
