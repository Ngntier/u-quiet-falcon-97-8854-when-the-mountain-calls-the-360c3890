// Keyboard turns: arrows, WASD and vi-keys all walk the pass; number keys
// answer an encounter's telegraphed intent; the rest is campcraft.

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};

export function bindKeys(api) {
  window.addEventListener("keydown", (event) => {
    const key = event.key;
    if (key === "R") { api.newSeed(); return; }
    if (["1", "2", "3", "4"].includes(key)) { api.choose(key); return; }
    if (key === "." || key === " ") { event.preventDefault(); api.wait(); return; }
    if (key === "g" || key === "G") { api.take(); return; }
    if (key === "e" || key === "E") { api.eat(); return; }
    const move = MOVES[key] || MOVES[key.toLowerCase()];
    if (move) {
      event.preventDefault();
      api.move(move[0], move[1]);
    }
  });
  // Clicking a neighbouring tile walks there, for mouse players.
  document.getElementById("map").addEventListener("click", (event) => {
    const cell = event.target.closest(".cell");
    if (!cell) return;
    const row = cell.parentElement;
    const x = [...row.children].indexOf(cell);
    const y = [...row.parentElement.children].indexOf(row);
    api.clickTile(x, y);
  });
}
