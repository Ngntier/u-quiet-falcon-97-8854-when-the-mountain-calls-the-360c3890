// World generation: nine connected regions on a 3x3 pass. Each region is a
// 40x20 ASCII board with rock borders, gates to its neighbours, carved paths
// so it is always crossable, terrain that matters in a fight, and the caches,
// clue and quest pieces the seed placed there.

import { W, H, REGIONS, GEAR_CACHE_REGION, MONSTERS, QUESTS, CURSE_NAMES } from "./data.js";
import { makeRng, key } from "./random.js";

export const neighbours = (i) => {
  const col = i % 3, row = Math.floor(i / 3), out = {};
  if (col > 0) out.west = i - 1;
  if (col < 2) out.east = i + 1;
  if (row > 0) out.north = i - 3;
  if (row < 2) out.south = i + 3;
  return out;
};

const GATE_AT = {
  west: { x: 0, y: Math.floor(H / 2) },
  east: { x: W - 1, y: Math.floor(H / 2) },
  north: { x: Math.floor(W / 2), y: 0 },
  south: { x: Math.floor(W / 2), y: H - 1 },
};
export const gateTile = (dir) => GATE_AT[dir];

function carve(tiles, rng, ax, ay, bx, by, glyph = ".") {
  let x = ax, y = ay, guard = 0;
  while ((x !== bx || y !== by) && guard++ < 400) {
    if (tiles[y][x] === "#") tiles[y][x] = glyph;
    if (x !== bx && (y === by || rng.chance(0.62))) x += Math.sign(bx - x);
    else if (y !== by) y += Math.sign(by - y);
  }
  if (tiles[by][bx] === "#") tiles[by][bx] = glyph;
}

function scatter(tiles, rng, glyph, count, keepOff) {
  let placed = 0, tries = 0;
  while (placed < count && tries++ < count * 30) {
    const x = rng.int(1, W - 2), y = rng.int(1, H - 2);
    if (tiles[y][x] !== "." || keepOff.has(key(x, y))) continue;
    tiles[y][x] = glyph;
    placed++;
  }
}

function buildRegion(index, rng, questKind) {
  const def = REGIONS[index];
  const tiles = Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) =>
      x === 0 || y === 0 || x === W - 1 || y === H - 1 ? "#" : "."));
  // Rock ribs and pine stands give the map its shape and its cover.
  for (let i = 0; i < 7; i++) {
    const x = rng.int(2, W - 4), y = rng.int(2, H - 3), len = rng.int(2, 6);
    const horiz = rng.chance(0.5);
    for (let j = 0; j < len; j++) {
      const px = horiz ? x + j : x, py = horiz ? y : y + j;
      if (px > 0 && py > 0 && px < W - 1 && py < H - 1) tiles[py][px] = "#";
    }
  }
  const gates = {};
  for (const dir of Object.keys(neighbours(index))) {
    const g = GATE_AT[dir];
    tiles[g.y][g.x] = "+";
    gates[dir] = { ...g, to: neighbours(index)[dir] };
  }
  if (index === 0) tiles[GATE_AT.west.y][0] = "<"; // the way home
  const centre = { x: Math.floor(W / 2), y: Math.floor(H / 2) };
  for (const dir of Object.keys(gates)) {
    const g = gates[dir];
    carve(tiles, rng, g.x, g.y, centre.x, centre.y);
  }
  if (index === 0) carve(tiles, rng, 0, GATE_AT.west.y, centre.x, centre.y);
  const keepOff = new Set([key(centre.x, centre.y)]);
  for (const g of Object.values(gates)) keepOff.add(key(g.x, g.y));
  // Terrain with a job: cover, high ground, and each region's hazard.
  scatter(tiles, rng, "T", index === 0 ? 46 : 26, keepOff);
  scatter(tiles, rng, "^", 16, keepOff);
  scatter(tiles, rng, "%", def.hazard === "scree" ? 42 : 12, keepOff);
  if (def.hazard === "ice") scatter(tiles, rng, "~", 64, keepOff);
  if (def.hazard === "dark") scatter(tiles, rng, ":", 30, keepOff);
  if (index === 3) {
    // The chasm cuts the region in two; only a rope bridge crosses it.
    for (let y = 1; y < H - 1; y++)
      for (let x = 18; x <= 21; x++) tiles[y][x] = ":";
    tiles[GATE_AT.west.y][18] = tiles[GATE_AT.west.y][19] = ":";
    tiles[GATE_AT.west.y][20] = tiles[GATE_AT.west.y][21] = ":";
  }
  return { index, def, tiles, gates, centre, monsters: [], items: [], visited: false };
}

function freeTile(region, rng, avoid) {
  for (let tries = 0; tries < 500; tries++) {
    const x = rng.int(2, W - 3), y = rng.int(2, H - 3);
    const t = region.tiles[y][x];
    if ((t === "." || t === "^" || t === "%") && !avoid.has(key(x, y))) {
      avoid.add(key(x, y));
      return { x, y };
    }
  }
  return { ...region.centre };
}

export function buildWorld(seedText) {
  const rng = makeRng("mountain:" + seedText);
  const questKind = ["relic", "curse", "beast"][Math.abs(rng.int(0, 2))];
  const regions = REGIONS.map((_, i) => buildRegion(i, makeRng(seedText + ":r" + i), questKind));
  const curseName = rng.pick(CURSE_NAMES);
  // Gear caches, each before the danger it answers.
  for (const [gear, regionIndex] of Object.entries(GEAR_CACHE_REGION)) {
    const region = regions[regionIndex];
    const spot = freeTile(region, rng, new Set());
    region.items.push({ kind: "gear", gear, ...spot });
  }
  // The true clue waits in the hollow; rations soften the climb.
  const clueSpot = freeTile(regions[2], rng, new Set());
  regions[2].items.push({ kind: "clue", ...clueSpot });
  for (const i of [0, 2, 4, 6]) {
    const spot = freeTile(regions[i], rng, new Set());
    regions[i].items.push({ kind: "food", ...spot });
  }
  // The quest piece at the far end of the pass.
  const summit = regions[8];
  const questSpot = { x: W - 6, y: 4 };
  carve(summit.tiles, rng, summit.centre.x, summit.centre.y, questSpot.x, questSpot.y);
  if (questKind === "relic") summit.items.push({ kind: "relic", ...questSpot });
  if (questKind === "curse") summit.items.push({ kind: "shrine", ...questSpot });
  if (questKind === "beast") {
    summit.monsters.push(makeMonster(rng, questSpot, {
      glyph: "B", name: "the Pass Beast", hp: 18, dmg: 4, nerve: 12,
      flavour: "older than the trail, twice as rude", beast: true,
    }));
  }
  const shrineSpot = freeTile(regions[7], rng, new Set());
  regions[7].items.push({ kind: "shrine", ...shrineSpot });
  // Ordinary encounters everywhere but the trailhead, tougher further in.
  for (const region of regions) {
    if (region.index === 0) continue;
    const count = 2 + Math.floor(region.index / 3);
    const avoid = new Set(region.items.map((it) => key(it.x, it.y)));
    for (let i = 0; i < count; i++) {
      const base = MONSTERS[Math.min(MONSTERS.length - 1,
        rng.int(0, 2) + Math.floor(region.index / 3))];
      region.monsters.push(makeMonster(rng, freeTile(region, rng, avoid), base, region.index));
    }
  }
  return {
    seedText, questKind, quest: QUESTS[questKind], curseName, regions,
    questRegion: 8, clueRegion: 2,
  };
}

let monsterSeq = 0;
export function makeMonster(rng, spot, base, depth = 0) {
  return {
    id: ++monsterSeq, x: spot.x, y: spot.y, glyph: base.glyph, name: base.name,
    hp: base.hp + Math.floor(depth / 3), maxHp: base.hp + Math.floor(depth / 3),
    dmg: base.dmg, nerve: base.nerve, flavour: base.flavour,
    beast: Boolean(base.beast), intent: rng.pick(["lunge", "throw", "guard", "stalk"]),
    intentTurns: rng.int(1, 2), awake: false, fled: false, bracedAgainst: false,
  };
}

// The way back is not the way you came: avalanche, flood and storm-wraiths.
export function changeThePass(world, rng) {
  const notes = [];
  for (const region of world.regions) {
    const keep = new Set();
    for (const g of Object.values(region.gates)) keep.add(key(g.x, g.y));
    keep.add(key(region.centre.x, region.centre.y));
    if (region.index % 2 === 0) scatter(region.tiles, rng, "A", 22, keep);
    else scatter(region.tiles, rng, "~", 26, keep);
    region.changed = true;
    if (region.index > 0 && region.index < 8) {
      const spot = freeTile(region, rng, keep);
      const wraith = makeMonster(rng, spot,
        { glyph: "s", name: "storm-wraith", hp: 9, dmg: 4, nerve: 7,
          flavour: "the return wind, with teeth" }, region.index);
      wraith.awake = true;
      region.monsters.push(wraith);
    }
  }
  notes.push("AVALANCHE (A) and meltwater (~) have remade every region.");
  notes.push("Storm-wraiths hunt the return. Get home west — Trailhead, then <.");
  return notes;
}
