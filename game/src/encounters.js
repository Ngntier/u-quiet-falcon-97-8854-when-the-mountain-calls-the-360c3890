// Ordinary encounters are the game: every monster telegraphs an intent, the
// ground you stand on changes the odds, and four answers trade damage, nerve,
// stamina and position against each other. No choice is always right.

import { INTENTS } from "./data.js";
import { clamp, dist } from "./random.js";

// What the tile under your boots is worth right now.
export function groundRead(state) {
  const region = state.world.regions[state.region];
  const tile = region.tiles[state.y][state.x];
  const reads = {
    "^": "HIGH GROUND ^ — +2 strike, lunges slide off you",
    "T": "PINE COVER T — thrown stones break on branches",
    "~": state.gear.crampons
      ? "ICE ~ — crampons bite; you hold your line"
      : "BARE ICE ~ — no crampons: you may slide and strike weak",
    "%": "SCREE % — loose footing: slipping away costs stamina",
    "=": "ROPE BRIDGE = — narrow: no slipping past, lunges are deadly",
    ".": "OPEN PATH . — no help from the ground; make your own",
    ":": "DARK FLOOR : — fight by sound unless the lantern burns",
  };
  return { tile, text: reads[tile] || reads["."] };
}

export function nearestMonster(state) {
  const region = state.world.regions[state.region];
  let best = null, bestD = 99;
  for (const m of region.monsters) {
    if (m.hp <= 0 || m.fled) continue;
    const d = dist(state.x, state.y, m.x, m.y);
    if (d < bestD) { bestD = d; best = m; }
  }
  return bestD <= 2 ? best : null;
}

export function intentLine(monster) {
  const intent = INTENTS[monster.intent];
  return `${monster.name} (${monster.glyph}) — HP ${monster.hp}/${monster.maxHp}, ` +
    `nerve ${monster.nerve}. It ${intent.tell}.`;
}

// The four answers, priced honestly so the player can plan.
export function choices(state, monster) {
  const ground = groundRead(state);
  const strike = 3 + (state.gear.spear ? 2 : 0) + (ground.tile === "^" ? 2 : 0);
  const trick = state.gear.flare ? "burn a flare, nerve -4"
    : state.gear.bell ? "ring the salt bell, nerve -3"
    : state.gear.rope ? "rope loop tangles it, nerve -2"
    : "scree in its eyes, nerve -2";
  return [
    { key: "1", label: `Strike for ${strike}`,
      note: monster.intent === "guard" && !state.gear.spear
        ? "GUARDING: halved — brace, trick or move instead"
        : "ends it sooner; its intent still lands" },
    { key: "2", label: "Brace and read it",
      note: "halve its intent, +2 stamina, nerve -1" },
    { key: "3", label: `Gear trick: ${trick}`,
      note: "break nerve, no blows traded — fled = won" },
    { key: "4", label: "Slip past / break away",
      note: ground.tile === "="
        ? "nowhere to slip on the bridge — will fail"
        : "trade position for safety; lunges may catch you" },
  ];
}

// Resolve one chosen answer. Returns log lines; mutates state and monster.
export function resolveChoice(state, monster, choice, rng) {
  const lines = [];
  const ground = groundRead(state);
  const hurt = (amount, why) => {
    const dealt = Math.max(0, amount);
    state.hp -= dealt;
    lines.push({ text: `${why} — you take ${dealt} (HP ${Math.max(0, state.hp)}/${state.maxHp}).`,
      cls: dealt ? "bad" : "good" });
  };
  const breakNerve = (amount, why) => {
    monster.nerve -= amount;
    lines.push({ text: `${why} Its nerve cracks (${Math.max(0, monster.nerve)} left).`, cls: "good" });
  };

  if (choice === "1") {
    let dmg = 3 + (state.gear.spear ? 2 : 0) + (ground.tile === "^" ? 2 : 0);
    if (ground.tile === "~" && !state.gear.crampons) dmg = Math.max(1, dmg - 2);
    if (monster.intent === "guard" && !state.gear.spear) dmg = Math.ceil(dmg / 2);
    monster.hp -= dmg;
    state.stamina = clamp(state.stamina - 1, 0, state.maxStamina);
    lines.push({ text: `You strike the ${monster.name} for ${dmg}` +
      (ground.tile === "^" ? " from the high ground." : "."), cls: "good" });
  } else if (choice === "2") {
    state.bracing = true;
    state.stamina = clamp(state.stamina + 2, 0, state.maxStamina);
    breakNerve(1, "You brace, shield up, and stare it down.");
  } else if (choice === "3") {
    if (state.gear.flare) breakNerve(4, "The flare blooms white — fire in its face.");
    else if (state.gear.bell) breakNerve(monster.glyph === "s" ? 5 : 3, "The salt bell tolls once.");
    else if (state.gear.rope) {
      breakNerve(2, "Your rope loop snags a leg; it thrashes free, rattled.");
      monster.intent = "stalk";
    } else {
      state.stamina = clamp(state.stamina - 2, 0, state.maxStamina);
      breakNerve(2, "Scree in its eyes buys you a breath.");
    }
  } else if (choice === "4") {
    if (ground.tile === "=") {
      lines.push({ text: "Nowhere to slip on the bridge — you stay in reach.", cls: "bad" });
    } else {
      const dx = Math.sign(state.x - monster.x) || (rng.chance(0.5) ? 1 : -1);
      const dy = Math.sign(state.y - monster.y);
      state.pendingSlip = { dx, dy };
      state.stamina = clamp(state.stamina - (ground.tile === "%" ? 2 : 1), 0, state.maxStamina);
      lines.push({ text: "You break away, trading ground for air.", cls: "good" });
      if (monster.intent !== "lunge") {
        monster.intent = rng.pick(["stalk", "throw"]);
        return finish(state, monster, lines, rng, true);
      }
    }
  }

  if (monster.hp <= 0) {
    lines.push({ text: `The ${monster.name} goes down. The pass is quieter.`, cls: "good" });
    state.defeated++;
    return finish(state, monster, lines, rng, true);
  }
  if (monster.nerve <= 0) {
    monster.fled = true;
    lines.push({ text: `Nerve broken — the ${monster.name} flees the pass!`, cls: "good" });
    state.defeated++;
    return finish(state, monster, lines, rng, true);
  }

  // Its telegraphed intent lands, answered or not.
  const braced = state.bracing;
  if (monster.intent === "lunge") {
    let dmg = monster.dmg + 1;
    if (ground.tile === "^") dmg -= 2;
    if (ground.tile === "=") dmg += 2;
    if (braced) dmg = Math.ceil(dmg / 2);
    hurt(dmg, `It lunges down its line`);
  } else if (monster.intent === "throw") {
    if (ground.tile === "T") lines.push({ text: "Its stone shatters on pine branches — cover holds.", cls: "good" });
    else hurt(braced ? 1 : monster.dmg - 1, "A thrown stone cracks home");
  } else if (monster.intent === "guard") {
    lines.push({ text: "It holds its guard, waiting for your mistake.", cls: "" });
  } else if (monster.intent === "stalk") {
    if (braced) lines.push({ text: "You turn with it; no blind side offered.", cls: "good" });
    else hurt(2, "It circles and rakes your flank");
  }
  return finish(state, monster, lines, rng, false);
}

function finish(state, monster, lines, rng, settled) {
  state.bracing = false;
  if (!settled && monster.hp > 0 && !monster.fled) {
    if (--monster.intentTurns <= 0) {
      monster.intent = rng.pick(["lunge", "throw", "guard", "stalk"]);
      monster.intentTurns = rng.int(1, 2);
    }
  }
  return lines;
}
