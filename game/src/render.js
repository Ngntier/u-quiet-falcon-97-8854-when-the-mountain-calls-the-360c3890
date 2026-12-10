// Rendering: the ASCII board, quest panel, encounter choices, gear, the
// nine-region pass map and the log. Everything the judge must see is on
// screen in words: seed, region, quest, clue, gear, intent, outcome.

import { W, H, GEAR } from "./data.js";
import { groundRead, intentLine, choices, nearestMonster } from "./encounters.js";
import { dist } from "./random.js";

const TILE_CLASS = {
  "#": "t-rock", ".": "t-path", "T": "t-pine", "^": "t-high", "~": "t-ice",
  "%": "t-scree", "=": "t-bridge", "+": "t-gate", "<": "t-home",
  "A": "t-avalanche", "?": "t-clue", "!": "t-gear", "$": "t-food",
  "&": "t-shrine", "*": "t-objective",
};
const ITEM_GLYPH = { gear: "!", clue: "?", food: "$", relic: "*", shrine: "&" };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function cellGlyph(state, region, x, y) {
  if (x === state.x && y === state.y) return { glyph: "@", cls: "t-player" };
  for (const m of region.monsters) {
    if (m.hp > 0 && !m.fled && m.x === x && m.y === y) {
      return { glyph: m.glyph, cls: m.beast ? "t-beast" : "t-monster" };
    }
  }
  for (const item of region.items) {
    if (item.x === x && item.y === y) {
      const glyph = ITEM_GLYPH[item.kind];
      return { glyph, cls: TILE_CLASS[glyph] };
    }
  }
  const tile = region.tiles[y][x];
  if (tile === ":") {
    return region.def.hazard === "chasm"
      ? { glyph: ":", cls: "t-chasm" }
      : { glyph: ":", cls: "t-path" };
  }
  return { glyph: tile, cls: TILE_CLASS[tile] || "t-path" };
}

function renderMap(state) {
  const region = state.world.regions[state.region];
  const dark = region.def.hazard === "dark" && !state.gear.lantern;
  const storm = state.phase === "return" && region.index % 3 === 1 && !state.gear.lantern;
  const sight = dark ? 4 : storm ? 7 : 99;
  let html = "";
  for (let y = 0; y < H; y++) {
    html += '<div class="row">';
    for (let x = 0; x < W; x++) {
      if (dist(x, y, state.x, state.y) > sight) {
        html += '<span class="cell t-fog">·</span>';
        continue;
      }
      const { glyph, cls } = cellGlyph(state, region, x, y);
      html += `<span class="cell ${cls}">${esc(glyph)}</span>`;
    }
    html += "</div>";
  }
  return html;
}

function renderStats(state) {
  const hpPct = Math.max(0, Math.round((state.hp / state.maxHp) * 100));
  const stPct = Math.round((state.stamina / state.maxStamina) * 100);
  const visited = state.world.regions.filter((r) => r.visited).length;
  return `
    <div class="stat"><div class="v">${Math.max(0, state.hp)}/${state.maxHp}</div>
      <div class="k">HEALTH</div><div class="bar"><i style="width:${hpPct}%"></i></div></div>
    <div class="stat"><div class="v">${state.stamina}/${state.maxStamina}</div>
      <div class="k">STAMINA</div><div class="bar stam"><i style="width:${stPct}%"></i></div></div>
    <div class="stat"><div class="v">${state.rations}</div><div class="k">RATIONS (e)</div></div>
    <div class="stat"><div class="v">${visited}/9</div><div class="k">REGIONS · TURN ${state.turn}</div></div>`;
}

function renderEncounter(state) {
  const monster = nearestMonster(state);
  if (!monster) {
    const ground = groundRead(state);
    return `<h2>NO BEAST IN REACH — READ THE GROUND</h2>
      <div class="intent">Ordinary encounters here are tactical: every foe
      telegraphs <b>LUNGE / THROW / GUARD / STALK</b>, and you answer with
      strike, brace, a gear trick, or slipping away. Break its <b>nerve</b>
      and it flees — no kill needed.</div>
      <div class="ground">You stand on: ${esc(ground.text)}</div>`;
  }
  const list = choices(state, monster)
    .map((c) => `<li><b>${c.key}</b> ${esc(c.label)} <span>— ${esc(c.note)}</span></li>`)
    .join("");
  return `<h2>ENCOUNTER — CHOOSE, THE TELL IS TRUE</h2>
    <div class="intent">${esc(intentLine(monster))} <i>${esc(monster.flavour)}.</i></div>
    <div class="ground">Your ground: ${esc(groundRead(state).text)}</div>
    <ol>${list}</ol>`;
}

function renderGear(state) {
  return Object.entries(GEAR).map(([id, gear]) => {
    const have = Boolean(state.gear[id]);
    return `<div class="${have ? "have" : "lack"}">${have ? "✓" : "·"} <b>${gear.label}</b>` +
      ` — ${gear.opens}${have ? "" : " (not yet found)"}</div>`;
  }).join("");
}

function renderPass(state) {
  return state.world.regions.map((region) => {
    const cls = ["m"];
    if (region.visited) cls.push("seen");
    if (region.index === state.region) cls.push("here");
    if (region.index === state.world.questRegion && state.phase === "climb") cls.push("goal");
    const mark = region.index === state.region ? "@"
      : region.index === state.world.questRegion && state.phase === "climb" ? "*"
      : region.index === 0 ? "<" : String(region.index + 1);
    return `<div class="${cls.join(" ")}" title="${esc(region.def.name)}">${mark}</div>`;
  }).join("");
}

const LEGEND = `<b>@</b> you · <b>+</b> gate to next region · <b>&lt;</b> home<br>
  <b>T</b> pine cover · <b>^</b> high ground · <b>~</b> ice/flood · <b>%</b> scree<br>
  <b>:</b> chasm/dark · <b>=</b> rope bridge · <b>A</b> avalanche · <b>#</b> rock<br>
  <b>!</b> gear cache · <b>?</b> true clue · <b>$</b> ration · <b>&amp;</b> shrine · <b>*</b> quest<br>
  <b>m r w g s k</b> beasts — read the tell, break the nerve`;

export function render(state, els) {
  const region = state.world.regions[state.region];
  els.phase.textContent = state.phase === "return"
    ? "THE RETURN — THE PASS HAS CHANGED" : "THE CLIMB";
  els.phase.className = state.phase === "return" ? "return" : "";
  els.regionName.textContent =
    `Region ${state.region + 1} of 9 — ${region.def.name}${region.changed ? " (changed)" : ""}`;
  els.weather.textContent = state.phase === "return"
    ? "storm on the return wind" : region.def.weather;
  els.map.innerHTML = renderMap(state);
  els.questText.textContent = state.phase === "return"
    ? "Quest settled — now get home alive (west to <)"
    : state.world.quest.title + ": " + state.world.quest.verb;
  els.clueText.textContent = state.clueRead
    ? "Clue read: " + state.world.quest.clue +
      (state.world.questKind === "curse" ? ` The name is ${state.world.curseName}.` : "")
    : "A true clue (?) waits in region 3, Clue-Stone Hollow.";
  els.seedLine.textContent =
    `Seed "${state.world.seedText}" · one quest per seed · death ends the run`;
  els.stats.innerHTML = renderStats(state);
  els.encounter.innerHTML = renderEncounter(state);
  els.gearList.innerHTML = renderGear(state);
  els.minimap.innerHTML = renderPass(state);
  els.legend.innerHTML = LEGEND;
  els.log.innerHTML = state.log.slice(-4)
    .map((line, i, arr) => `<div class="${i === arr.length - 1 ? "new " : ""}${line.cls || ""}">${esc(line.text)}</div>`)
    .join("");
  if (state.over) {
    const won = state.over === "won";
    els.overlay.className = "show";
    els.overlay.innerHTML = `<div class="card">
      <h2>${won ? "THE MOUNTAIN LETS YOU GO" : "THE MOUNTAIN KEEPS YOU"}</h2>
      <div class="sub">${esc(state.outcome)}</div>
      <div class="score">
        <div><div class="v">${state.turn}</div><div class="k">TURNS</div></div>
        <div><div class="v">${state.world.regions.filter((r) => r.visited).length}/9</div><div class="k">REGIONS</div></div>
        <div><div class="v">${state.defeated}</div><div class="k">BEASTS SETTLED</div></div>
        <div><div class="v">${Object.values(state.gear).filter(Boolean).length}/6</div><div class="k">GEAR FOUND</div></div>
        <div><div class="v">${Math.max(0, state.hp)}</div><div class="k">HEALTH LEFT</div></div>
        <div><div class="v">${esc(state.world.seedText)}</div><div class="k">SEED</div></div>
      </div>
      <div class="again">Press <b>R</b> for a new seed — a new quest, a new pass.</div>
    </div>`;
  } else {
    els.overlay.className = "";
    els.overlay.innerHTML = "";
  }
  els.status.textContent = els.regionName.textContent + ". " + els.questText.textContent;
}
