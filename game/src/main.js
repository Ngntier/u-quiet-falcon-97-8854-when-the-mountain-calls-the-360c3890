// When the Mountain Calls — one @, nine seeded regions, one quest, and a
// pass that changes behind you. This file owns the run: turns, movement,
// gear gates, the quest, the return, and how it ends.

import { W, H, GEAR, RETURN_CHANGES } from "./data.js";
import { buildWorld, changeThePass, gateTile } from "./world.js";
import { nearestMonster, resolveChoice } from "./encounters.js";
import { render } from "./render.js";
import { bindKeys } from "./input.js";
import { stageShot } from "./shots.js";
import { makeRng, clamp, dist } from "./random.js";

const els = {};
for (const id of ["phase", "regionName", "weather", "map", "log", "overlay",
  "questText", "clueText", "seedLine", "stats", "encounter", "gearList",
  "minimap", "legend", "status"]) {
  els[id] = document.getElementById(id);
}

const params = new URLSearchParams(location.search);
let seedText = params.get("seed") || "first-light";
let state = null;
let rng = null;

function newRun(seed) {
  seedText = seed;
  rng = makeRng("run:" + seed);
  const world = buildWorld(seed);
  world.regions[0].visited = true;
  state = {
    world, region: 0, x: 3, y: gateTile("west").y,
    hp: 20, maxHp: 20, stamina: 10, maxStamina: 10, rations: 2,
    gear: {}, turn: 0, phase: "climb", clueRead: false, defeated: 0,
    bracing: false, pendingSlip: null, over: null, outcome: "",
    log: [
      { text: `Seed "${seed}": ${world.quest.title}. Nine regions east and up.` },
      { text: "Gear (!) gates the danger ahead. Read every beast's tell." },
    ],
  };
  draw();
}

const say = (text, cls = "") => state.log.push({ text, cls });
const region = () => state.world.regions[state.region];
const tileAt = (x, y) => region().tiles[y]?.[x];

function draw() { render(state, els); }

function endRun(won, outcome) {
  state.over = won ? "won" : "dead";
  state.outcome = outcome;
  say(outcome, won ? "good" : "bad");
  draw();
}

function settleQuest(how) {
  state.phase = "return";
  say(state.world.quest.done, "good");
  say(how, "good");
  for (const note of changeThePass(state.world, rng)) say(note, "bad");
  say(RETURN_CHANGES[0], "bad");
}

function checkDeath() {
  if (state.hp <= 0 && !state.over) {
    endRun(false, `Death ends the run in ${region().def.name}, turn ${state.turn}. ` +
      `The ${state.world.quest.title.toLowerCase()} goes unsettled — seed "${seedText}" keeps its secret.`);
    return true;
  }
  return false;
}

// Monsters hunt by sound and sight; adjacent ones strike after your turn
// unless an encounter choice already settled the exchange.
function monsterTurn(exceptId = null) {
  for (const m of region().monsters) {
    if (m.hp <= 0 || m.fled || m.id === exceptId) continue;
    const d = dist(state.x, state.y, m.x, m.y);
    if (d <= 7) m.awake = true;
    if (!m.awake) continue;
    if (d === 1) {
      const dmg = state.bracing ? Math.ceil(m.dmg / 2) : m.dmg;
      state.hp -= dmg;
      say(`The ${m.name} mauls you for ${dmg}.`, "bad");
    } else if (d <= 7) {
      const stepX = Math.sign(state.x - m.x), stepY = Math.sign(state.y - m.y);
      const tries = Math.abs(state.x - m.x) > Math.abs(state.y - m.y)
        ? [[stepX, 0], [0, stepY]] : [[0, stepY], [stepX, 0]];
      for (const [dx, dy] of tries) {
        const nx = m.x + dx, ny = m.y + dy;
        const t = tileAt(nx, ny);
        if (t && t !== "#" && t !== "A" && !(nx === state.x && ny === state.y) &&
            !region().monsters.some((o) => o !== m && o.hp > 0 && !o.fled && o.x === nx && o.y === ny)) {
          m.x = nx; m.y = ny;
          break;
        }
      }
    }
  }
  state.bracing = false;
}

function afterTurn(exceptId = null) {
  state.turn++;
  if (state.turn % 6 === 0) state.stamina = clamp(state.stamina + 1, 0, state.maxStamina);
  monsterTurn(exceptId);
  checkDeath();
  draw();
}

function enterRegion(index, fromDir) {
  state.region = index;
  const opposite = { west: "east", east: "west", north: "south", south: "north" }[fromDir];
  const gate = gateTile(opposite);
  state.x = clamp(gate.x + (opposite === "west" ? 1 : opposite === "east" ? -1 : 0), 1, W - 2);
  state.y = clamp(gate.y + (opposite === "north" ? 1 : opposite === "south" ? -1 : 0), 1, H - 2);
  const here = region();
  const first = !here.visited;
  here.visited = true;
  say(`Region ${index + 1} of 9 — ${here.def.name}. ${here.def.weather}.` +
    (first && here.def.hazard ? ` Danger here: ${here.def.hazard}.` : ""));
}

function blocked(x, y, quiet = false) {
  const t = tileAt(x, y);
  if (t === undefined || t === "#") { if (!quiet) say("Rock. The mountain says no."); return true; }
  if (t === "A") { if (!quiet) say("Avalanche snow (A) — buried solid. Find another way.", "bad"); return true; }
  if (t === ":" && region().def.hazard === "chasm") {
    if (!state.gear.rope) {
      if (!quiet) say("The chasm (:) drops forever. You need the climbing rope (!) first.", "bad");
      return true;
    }
    region().tiles[y][x] = "=";
    say("You rig the rope and cross on a swaying bridge (=).", "good");
    return false;
  }
  return false;
}

function stepOn() {
  const t = tileAt(state.x, state.y);
  if (t === "~" && !state.gear.crampons && region().def.hazard === "ice") {
    state.hp -= 1;
    say("Bare ice (~): you slide and crack a knee (-1). Crampons (!) would bite.", "bad");
  }
  if (t === "~" && state.phase === "return" && region().index % 2 === 1) {
    state.stamina = clamp(state.stamina - 1, 0, state.maxStamina);
    say("Meltwater (~) drags at your boots — the return is wetter than the climb.");
  }
  const item = region().items.find((it) => it.x === state.x && it.y === state.y);
  if (item) takeItem(item);
}

function takeItem(item) {
  const remove = () => { region().items = region().items.filter((it) => it !== item); };
  if (item.kind === "gear") {
    state.gear[item.gear] = true;
    say(`Gear found: ${GEAR[item.gear].label} — ${GEAR[item.gear].opens}.`, "good");
    remove();
  } else if (item.kind === "clue") {
    state.clueRead = true;
    say("The clue-stone (?) is carved true: " + state.world.quest.clue, "good");
    if (state.world.questKind === "curse") {
      say(`The curse's true name is ${state.world.curseName}.`, "good");
    }
    remove();
  } else if (item.kind === "food") {
    state.rations++;
    say("A cached ration ($). Press e to eat when the climb bites.", "good");
    remove();
  } else if (item.kind === "relic") {
    remove();
    settleQuest("The Sun Relic (*) is warm in your pack. Home is west, through a changed pass.");
  } else if (item.kind === "shrine") {
    if (state.world.questKind !== "curse") {
      say("A salt shrine (&). Bells, offerings, somebody else's curse.");
    } else if (!state.clueRead) {
      say("The shrine (&) wants a name you have not read. The clue (?) is in region 3.", "bad");
    } else if (!state.gear.bell) {
      say("You know the name, but the rite needs the salt bell (!) from Lantern Dark.", "bad");
    } else if (state.phase === "climb") {
      settleQuest(`You ring the salt bell and speak "${state.world.curseName}" — the curse unthreads.`);
    }
  }
}

const api = {
  move(dx, dy) {
    if (state.over) return;
    const nx = state.x + dx, ny = state.y + dy;
    const foe = region().monsters.find((m) => m.hp > 0 && !m.fled && m.x === nx && m.y === ny);
    if (foe) { api.choose("1"); return; } // bump = strike, through the same rules
    const gateDir = Object.entries(region().gates)
      .find(([, g]) => g.x === nx && g.y === ny)?.[0];
    if (gateDir) {
      enterRegion(region().gates[gateDir].to, gateDir);
      afterTurn();
      return;
    }
    if (nx === 0 && ny === gateTile("west").y && state.region === 0) {
      if (state.phase === "return") {
        endRun(true, `Home through the changed pass: ${state.world.quest.title} settled, ` +
          `${state.defeated} beasts answered, turn ${state.turn}. The mountain called; you answered.`);
      } else {
        say("Home (<) is right there — but the quest is not settled. The mountain is watching.", "bad");
      }
      draw();
      return;
    }
    if (blocked(nx, ny)) { draw(); return; }
    state.x = nx; state.y = ny;
    stepOn();
    if (!checkDeath()) afterTurn();
  },
  clickTile(x, y) {
    const dx = Math.sign(x - state.x), dy = Math.sign(y - state.y);
    if (dx || dy) api.move(dx, dy);
  },
  choose(choice) {
    if (state.over) return;
    const monster = nearestMonster(state);
    if (!monster) { say("No beast in reach — that choice needs an encounter."); draw(); return; }
    for (const line of resolveChoice(state, monster, choice, rng)) say(line.text, line.cls);
    if (state.pendingSlip) {
      const { dx, dy } = state.pendingSlip;
      state.pendingSlip = null;
      const nx = clamp(state.x + dx, 1, W - 2), ny = clamp(state.y + dy, 1, H - 2);
      if (!blocked(nx, ny, true)) { state.x = nx; state.y = ny; stepOn(); }
    }
    if (monster.beast && (monster.hp <= 0 || monster.fled) && state.phase === "climb") {
      settleQuest("The Pass Beast is driven from the Summit Door. Home, through the changed pass.");
    }
    if (!checkDeath()) afterTurn(monster.id);
  },
  wait() {
    if (state.over) return;
    state.stamina = clamp(state.stamina + 2, 0, state.maxStamina);
    say("You breathe, watch the tells, and let stamina return (+2).");
    afterTurn();
  },
  take() {
    if (state.over) return;
    const item = region().items.find((it) => dist(it.x, it.y, state.x, state.y) <= 1);
    if (item) { takeItem(item); afterTurn(); }
    else { say("Nothing to take here. Gear (!) and clues (?) glow on the map."); draw(); }
  },
  eat() {
    if (state.over) return;
    if (state.rations <= 0) { say("No rations left. Caches ($) hide in regions 1, 3, 5, 7.", "bad"); draw(); return; }
    state.rations--;
    state.hp = clamp(state.hp + 6, 0, state.maxHp);
    state.stamina = state.maxStamina;
    say("Hot ration, cold hands. +6 health, stamina full.", "good");
    afterTurn();
  },
  newSeed() {
    const next = "seed-" + Math.floor(performance.now() % 100000);
    history.replaceState(null, "", "?seed=" + encodeURIComponent(next));
    newRun(next);
  },
};

bindKeys(api);
newRun(seedText);
const shot = params.get("shot");
if (shot) stageShot(shot, { state: () => state, say, draw, settleQuest, endRun, rng: () => rng });
