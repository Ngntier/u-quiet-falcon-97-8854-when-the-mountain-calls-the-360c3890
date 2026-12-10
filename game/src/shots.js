// Screenshot staging (?shot=cover|quest|return|end): each shot is the real
// game in a real state a player reaches — an encounter mid-choice, the quest
// in sight, the changed return, and the run's outcome — never a mock-up.

import { changeThePass } from "./world.js";

function place(state, regionIndex, x, y) {
  state.region = regionIndex;
  state.x = x;
  state.y = y;
  for (let i = 0; i <= regionIndex; i++) state.world.regions[i].visited = true;
}

function giveGear(state, ids) {
  for (const id of ids) state.gear[id] = true;
}

export function stageShot(name, api) {
  const state = api.state();
  const rng = api.rng();
  if (name === "cover") {
    // The White Shoulder: high ground, crampons on, a wolf telegraphing.
    place(state, 4, 19, 9);
    giveGear(state, ["rope", "crampons", "lantern"]);
    state.clueRead = true;
    state.turn = 41;
    state.hp = 16;
    state.rations = 2;
    const region = state.world.regions[4];
    region.tiles[9][19] = "^";
    region.tiles[8][18] = "T";
    region.tiles[10][20] = "T";
    const wolf = region.monsters[0];
    Object.assign(wolf, { glyph: "w", name: "snow wolf", x: 21, y: 9, hp: 6,
      maxHp: 7, nerve: 3, intent: "lunge", awake: true,
      flavour: "hunts the sound of breath" });
    api.say("Region 5 of 9 — The White Shoulder. Glacier glare, hard ice.");
    api.say("The wolf coils on the ice — its LUNGE tell is true. You hold high ground (^).", "bad");
  } else if (name === "quest") {
    // The Summit Door: the quest piece in sight, clue read, gear carried.
    place(state, 8, 30, 7);
    giveGear(state, ["rope", "crampons", "lantern", "spear", "bell"]);
    state.clueRead = true;
    state.turn = 96;
    state.hp = 14;
    state.defeated = 5;
    const region = state.world.regions[8];
    for (const m of region.monsters) {
      if (!m.beast) { m.x = 8; m.y = 15; }
      else { m.x = 35; m.y = 5; m.intent = "guard"; }
    }
    api.say("Region 9 of 9 — The Summit Door. The mountain, listening.");
    api.say("The quest is in sight (*). Settle it, and the pass changes behind you.", "good");
  } else if (name === "return") {
    // After the quest: avalanche, flood and wraiths on the way home.
    place(state, 4, 20, 10);
    giveGear(state, ["rope", "crampons", "lantern", "spear", "bell", "flare"]);
    state.clueRead = true;
    state.phase = "return";
    state.turn = 133;
    state.hp = 11;
    state.defeated = 7;
    state.rations = 1;
    for (const note of changeThePass(state.world, rng)) api.say(note, "bad");
    const region = state.world.regions[4];
    const wraith = region.monsters[region.monsters.length - 1];
    Object.assign(wraith, { x: 22, y: 10, intent: "throw", awake: true });
    api.say("THE RETURN — avalanche (A) buried your old path across the ice.", "bad");
  } else if (name === "end") {
    place(state, 0, 2, 10);
    giveGear(state, ["rope", "crampons", "lantern", "spear", "bell", "flare"]);
    state.clueRead = true;
    state.phase = "return";
    state.turn = 158;
    state.hp = 9;
    state.defeated = 8;
    for (const region of state.world.regions) region.visited = true;
    api.endRun(true,
      `Home through the changed pass: ${state.world.quest.title} settled, ` +
      `8 beasts answered, turn 158. The mountain called; you answered.`);
    return;
  }
  api.draw();
}
