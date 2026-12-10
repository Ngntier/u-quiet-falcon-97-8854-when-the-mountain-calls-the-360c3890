// The mountain's cast and kit: nine named regions, the gear that gates them,
// the beasts that hunt the pass, and the three quests a seed can set.

export const W = 40;
export const H = 20;

// Regions sit on a 3x3 pass. Index = row * 3 + col; gates join neighbours.
export const REGIONS = [
  { name: "Trailhead Pines", glyph: "T", weather: "thin sun through pine", hazard: null },
  { name: "Marmot Scree", glyph: "%", weather: "stones ticking downhill", hazard: "scree" },
  { name: "Clue-Stone Hollow", glyph: "?", weather: "old carvings, older wind", hazard: null },
  { name: "Ropewalk Chasm", glyph: "=", weather: "a drop that hums", hazard: "chasm" },
  { name: "The White Shoulder", glyph: "~", weather: "glacier glare, hard ice", hazard: "ice" },
  { name: "Lantern Dark", glyph: ":", weather: "no sky in here at all", hazard: "dark" },
  { name: "Avalanche Bowl", glyph: "^", weather: "the slope holds its breath", hazard: "scree" },
  { name: "Shrine of Salt", glyph: "&", weather: "bells that ring themselves", hazard: "curse" },
  { name: "The Summit Door", glyph: "*", weather: "the mountain, listening", hazard: "ice" },
];

export const GEAR = {
  crampons: { glyph: "!", label: "crampons", opens: "ice ~, no sliding" },
  rope: { glyph: "!", label: "climbing rope", opens: "chasm bridge =" },
  lantern: { glyph: "!", label: "storm lantern", opens: "see in the Dark" },
  bell: { glyph: "!", label: "salt bell", opens: "curse & shrine &" },
  flare: { glyph: "!", label: "signal flares", opens: "beasts fear fire" },
  spear: { glyph: "!", label: "ash spear", opens: "+2 strike, past guard" },
};

// Where each cache waits: always before the danger it answers.
export const GEAR_CACHE_REGION = {
  rope: 1, crampons: 2, lantern: 3, spear: 4, bell: 5, flare: 6,
};

export const MONSTERS = [
  { glyph: "m", name: "scree marmot", hp: 5, dmg: 2, nerve: 3,
    flavour: "all teeth and opinions" },
  { glyph: "r", name: "pass raider", hp: 8, dmg: 3, nerve: 5,
    flavour: "collects tolls in fingers" },
  { glyph: "w", name: "snow wolf", hp: 7, dmg: 3, nerve: 4,
    flavour: "hunts the sound of breath" },
  { glyph: "g", name: "gale imp", hp: 6, dmg: 2, nerve: 6,
    flavour: "throws stones, then insults" },
  { glyph: "s", name: "shrine wraith", hp: 9, dmg: 4, nerve: 7,
    flavour: "a prayer that curdled" },
  { glyph: "k", name: "kestrel brute", hp: 10, dmg: 4, nerve: 6,
    flavour: "drops on you from the sun" },
];

// Intents are telegraphed: the choice is reading the tell, then answering it.
export const INTENTS = {
  lunge: { verb: "LUNGE", tell: "coils low — a lunge is coming down its line" },
  throw: { verb: "THROW", tell: "hefts a stone — cover (T) or distance answers it" },
  guard: { verb: "GUARD", tell: "sets its feet — plain strikes will glance off" },
  stalk: { verb: "STALK", tell: "circles for your blind side — move or be flanked" },
};

export const QUESTS = {
  relic: {
    title: "Recover the Sun Relic",
    verb: "Take the relic (*) from the Summit Door, then bring it home west.",
    clue: "True clue: the relic hums warmer the nearer you stand — follow the hum east and up.",
    done: "The Sun Relic is in your pack. Now the pass changes behind you.",
  },
  curse: {
    title: "Break the Salt Curse",
    verb: "Ring the salt bell at the shrine (&) and speak the curse's true name.",
    clue: "True clue: the curse answers only to its name, carved on the clue-stone (?) — read it first.",
    done: "The curse breaks like ice on a lake. Now the pass changes behind you.",
  },
  beast: {
    title: "Drive Out the Pass Beast",
    verb: "Break the great beast's (B) nerve and drive it from the Summit Door.",
    clue: "True clue: the beast fears fire and high ground — flares (^) and a spear settle it.",
    done: "The beast flees over the ridge. Now the pass changes behind you.",
  },
};

export const CURSE_NAMES = [
  "VESSKAR", "OLD MOTHER HUNGER", "THE NINTH BELL", "KARRATH", "SISTER SALT",
];

export const RETURN_CHANGES = [
  "An avalanche has buried the old path — new snow (A) blocks the way you came.",
  "Meltwater floods the low ground (~) where you walked dry this morning.",
  "Storm-wraiths ride the return wind; the pass hunts you now.",
  "The gates still stand, but nothing else is where you left it.",
];
