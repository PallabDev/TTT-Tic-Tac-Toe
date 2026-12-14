export const games = {
  uno: {
    slug: "uno",
    name: "UNO",
    min: 4,
    max: 10,
    rules:
      "House rules · Match color or symbol, or draw and pass. ↔ reverses, ⊘ skips, +2 draws and skips, and a star lets you choose a color. Call UNO before playing your second-to-last card or draw two. Empty your hand to win.",
  },
  ludo: {
    slug: "lodo",
    name: "Ludo",
    min: 2,
    max: 4,
    rules:
      "Roll a six to enter or roll again. Tap a highlighted pawn to move. Land on rivals to send them back, except on stars. Bring all four home with exact rolls.",
  },
  grid: {
    slug: "tic-tac-toe",
    name: "Tic Tac Toe",
    min: 2,
    max: 2,
    rules:
      "X starts. Take turns marking squares. Line up three marks across, down or diagonally to win.",
  },
  chess: {
    slug: "chess",
    name: "Chess",
    min: 2,
    max: 2,
    rules:
      "White starts. Select a piece, then a highlighted square. Checkmate the opposing king to win.",
  },
};
export const colors = ["Blue", "Yellow", "Green", "Red"];
// Ludo's physical corners, clockwise from the top-left in the first player's view.
export const ludoColors = ["Red", "Green", "Yellow", "Blue"];
// Physical corners run clockwise from top left. Blue always opens.
export const corner = (player, count) =>
  count === 2 ? [3, 1][player] : (player + 3) % 4;
export const outer = (seat, step) => (seat * 13 + step) % 52;
export const safe = (index) => [0, 8].includes(index % 13);
export const matches = (card, top) =>
  card[0] === top[0] || card[1] === top[1] || card[1] === "★";
