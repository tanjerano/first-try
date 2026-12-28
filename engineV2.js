'use strict';
// Rules and story. All dice, HP, items and XP are decided here, never by the AI.
(function (root) {
const mod = s => Math.floor((s - 10) / 2);
let rng = Math.random;
const d = n => 1 + Math.floor(rng() * n);
const roll = (count, sides) => { let t = 0; for (let i = 0; i < count; i++) t += d(sides); return t; };
const pick = arr => arr[Math.floor(rng() * arr.length)];

const CLASSES = {
  Fighter: { stats: {STR:15,DEX:13,CON:14,INT:8,WIS:12,CHA:10}, hp: 10, ac: 17, atk: 'STR', dmg: [1,8], weapon: 'longsword', skills: ['STR','CON'] },
  Rogue:   { stats: {STR:8,DEX:15,CON:14,INT:12,WIS:13,CHA:10}, hp: 8, ac: 15, atk: 'DEX', dmg: [1,6], weapon: 'shortsword', skills: ['DEX','WIS'] },
  Wizard:  { stats: {STR:8,DEX:14,CON:13,INT:15,WIS:12,CHA:10}, hp: 8, ac: 15, atk: 'INT', dmg: [1,10], weapon: 'fire bolt', skills: ['INT','WIS'] }
};

const AFFINITY = {
  Fighter: { melee: 3, ranged: 0, magic: -3, physical: 2, social: 0 },
  Rogue:   { melee: 1, ranged: 3, magic: -2, physical: 1, social: 1 },
  Wizard:  { melee: -3, ranged: 1, magic: 3, physical: -2, social: 1 }
};

const FOES = {
  wolf:         { name:'Grey Wolf',        hp:11, ac:12, atk:3, dmg:[1,6,1], xp:50,  dt:'piercing' },
  goblin:       { name:'Goblin Raider',    hp:9,  ac:13, atk:3, dmg:[1,6,1], xp:50,  dt:'slashing' },
  skeleton:     { name:'Skeleton Guard',   hp:13, ac:13, atk:3, dmg:[1,6,1], xp:75,  dt:'slashing', resistant:['piercing'] },
  warden:       { name:'The Barrow Warden',hp:22, ac:13, atk:4, dmg:[1,8,1], xp:200, dt:'necrotic', resistant:['piercing'], vulnerable:['force'] },
  ghoul:        { name:'Ghoul',            hp:16, ac:12, atk:4, dmg:[1,8,1], xp:90,  dt:'necrotic' },
  cave_spider:  { name:'Cave Spider',      hp:14, ac:13, atk:4, dmg:[1,6,2], xp:85,  dt:'piercing' },
  warren_chief: { name:'Warren Chief',     hp:28, ac:14, atk:5, dmg:[2,6,1], xp:180, dt:'slashing' },
  warren_lord:  { name:'The Warren Lord',  hp:40, ac:15, atk:6, dmg:[2,8,2], xp:320, dt:'slashing', resistant:['piercing'] }
};

const SKILL_LIBRARY = {
  power_strike:  { name:'Power Strike',  family:'melee',  type:'physical', dmg:[2,6], dt:'slashing',    desc:'A heavy swing.' },
  cleave:        { name:'Cleave',        family:'melee',  type:'physical', dmg:[2,8], dt:'slashing',    desc:'A wide arc that cleaves armor.' },
  shield_bash:   { name:'Shield Bash',   family:'melee',  type:'physical', dmg:[1,4], dt:'bludgeoning', desc:'Stagger the foe.' },
  precise_shot:  { name:'Precise Shot',  family:'ranged', type:'physical', dmg:[2,6], dt:'piercing',    desc:'Aim for a weak point.' },
  twin_daggers:  { name:'Twin Daggers',  family:'melee',  type:'physical', dmg:[1,6], dt:'piercing',    desc:'Two quick cuts.' },
  fire_bolt:     { name:'Fire Bolt',     family:'ranged', type:'magic',    dmg:[2,6], dt:'fire',        desc:'A dart of flame.' },
  magic_missile: { name:'Magic Missile', family:'ranged', type:'magic',    dmg:[3,4], dt:'force',       desc:'Three unerring darts.' },
  frost_nova:    { name:'Frost Nova',    family:'ranged', type:'magic',    dmg:[2,8], dt:'cold',        desc:'A burst of freezing air.' },
  arcane_ward:   { name:'Arcane Ward',   family:'melee',  type:'magic',    dmg:[1,4], dt:'force',       desc:'A warding blow of force.' },
  flame_lash:    { name:'Flame Lash',    family:'melee',  type:'magic',    dmg:[2,6], dt:'fire',        desc:'A whip of fire.' },
  cinder_veil:   { name:'Cinder Veil',   family:'ranged', type:'magic',    dmg:[1,6], dt:'fire',        desc:'A smoke of embers.' },
  ice_shard:     { name:'Ice Shard',     family:'ranged', type:'magic',    dmg:[2,6], dt:'cold',        desc:'A splinter of ice.' },
  glacial_step:  { name:'Glacial Step',  family:'melee',  type:'magic',    dmg:[1,6], dt:'cold',        desc:'A freezing stride.' },
  stone_skin:    { name:'Stone Skin',    family:'melee',  type:'physical', dmg:[1,6], dt:'bludgeoning', desc:'A skin of grit.' },
  shadow_step:   { name:'Shadow Step',   family:'melee',  type:'physical', dmg:[2,6], dt:'piercing',    desc:'Strike from the dark.' },
  sacred_smite:  { name:'Sacred Smite',  family:'melee',  type:'magic',    dmg:[2,8], dt:'radiant',     desc:'A blow of light.' },
  radiant_bolt:  { name:'Radiant Bolt',  family:'ranged', type:'magic',    dmg:[2,6], dt:'radiant',     desc:'A spear of dawn.' },
  warding_light: { name:'Warding Light', family:'ranged', type:'magic',    dmg:[1,8], dt:'radiant',     desc:'A flash that stings the undead.' }
};
const CLASS_START_SKILL = { Fighter:'power_strike', Rogue:'precise_shot', Wizard:'fire_bolt' };

const AURA_LIBRARY = {
  ember:   { name:'Ember Aura',   desc:'A low heat hums beneath your skin.', bonus:'+1 fire dmg die',   derives:['fire_bolt','flame_lash','cinder_veil'] },
  frost:   { name:'Frost Aura',   desc:'Cold gathers at your fingertips.',   bonus:'+1 cold dmg die',   derives:['frost_nova','ice_shard','glacial_step'] },
  stone:   { name:'Stone Aura',   desc:'Your bones feel older and steadier.',bonus:'+1 physical dmg die',derives:['power_strike','shield_bash','stone_skin'] },
  shadow:  { name:'Shadow Aura',  desc:'Shadows lean toward you.',           bonus:'+1 stealth',        derives:['precise_shot','twin_daggers','shadow_step'] },
  radiant: { name:'Radiant Aura', desc:'A warm light clings to your gear.',  bonus:'+1 vs undead',      derives:['sacred_smite','radiant_bolt','warding_light'] }
};

const EFFECT_ALLOWLIST = {
  maxHp:   { lifetimeCap: 15, perSuccessMax: 3, minDC: 14 },
  atk:     { lifetimeCap: 6,  perSuccessMax: 2, minDC: 14 },
  ac_temp: { turns: 5,        max: 2,          minDC: 13 },
  heal:    { perSuccessMax: 8,                 minDC: 11 },
  gold:    { perSuccessMax: 10,                minDC: 14 }
};

const SKILL_NAME_INDEX = {};
Object.keys(SKILL_LIBRARY).forEach(k => {
  SKILL_NAME_INDEX[SKILL_LIBRARY[k].name.toLowerCase()] = k;
});
function findSkillByName(name) {
  if (!name) return null;
  return SKILL_NAME_INDEX[String(name).trim().toLowerCase()] || null;
}

const SCENES = {
  village: { title:'Hollowmere', hub:true,
    text:'Lanterns hang dark over Hollowmere. Smoke curls from the inn; a smith hammers at dawn. Elder Maren waits by the well, asking you to recover the Dawn Ember from the Barrow Warden.',
    choices:[
      { id:'inn',      label:'Enter the inn',            hub:'inn' },
      { id:'smith',    label:'Visit the blacksmith',     hub:'smith' },
      { id:'alch',     label:'Visit the alchemist',      hub:'alch' },
      { id:'maren',    label:'Speak with Maren',         once:'asked', check:{ab:'CHA',dc:11},
        pass:{text:'Maren presses a healing potion and 20 gold into your hand.', potion:1, gold:20},
        fail:{text:'Maren has nothing to spare.'} },
      { id:'road',     label:'Take the forest road',     go:'forest' },
      { id:'to_warren',label:'Descend into the Sunken Warren', go:'warren_mouth' },
      { id:'wander_v', label:'Wander the village outskirts', wander:true }
    ] },
  inn: { title:'The Gilded Stag', hub:true,
    text:'Warm firelight, sour ale, and quiet talk. A few travelers eye your gear.',
    choices:[
      { id:'rest_inn', label:'Rest by the fire (5g)', cost:5, rest:true, once:'inn_rested' },
      { id:'buy_pot',  label:'Buy a potion (15g)',    cost:15, potion:1 },
      { id:'rumor',    label:'Listen for rumors',     once:'rumor', check:{ab:'WIS',dc:10},
        pass:{text:'A traveler whispers of a secret in the library mural.', flag:'rumor_mural'},
        fail:{text:'The talk is only of weather and wolves.'} },
      { id:'back_v',   label:'Back to the village',   go:'village' }
    ] },
  smith: { title:'The Forge', hub:true,
    text:'Heat rolls off the coals. The smith looks up from a half-made blade.',
    choices:[
      { id:'buy_leather', label:'Leather armor (25g, AC 12)', cost:25, armor:{name:'Leather', ac:12} },
      { id:'buy_chain',   label:'Chain shirt (60g, AC 14)',  cost:60, armor:{name:'Chain shirt', ac:14} },
      { id:'buy_shield',  label:'Shield (30g, +2 AC)',       cost:30, shield:true },
      { id:'back_v',      label:'Back to the village',       go:'village' }
    ] },
  alch: { title:'The Alchemist', hub:true,
    text:'Bottles glow faintly on every shelf. The alchemist sniffs you.',
    choices:[
      { id:'buy_potion', label:'Potion (12g)', cost:12, potion:1 },
      { id:'buy_elixir', label:'Elixir of Might (40g, +1 attack)', cost:40, atkBoost:1 },
      { id:'back_v',     label:'Back to the village', go:'village' }
    ] },
  forest: { title:'The Forest Road',
    text:'Pines close overhead. A grey wolf steps onto the path, hackles raised.',
    choices:[
      { id:'sneak', label:'Slip past quietly', check:{ab:'DEX',dc:13},
        pass:{text:'You circle downwind and reach the barrow.', go:'gate', xp:50},
        fail:{text:'A twig snaps. The wolf lunges!', fight:'wolf', then:'gate'} },
      { id:'fightwolf', label:'Fight the wolf', fight:'wolf', then:'gate' },
      { id:'wander_f',  label:'Wander the forest', wander:true }
    ] },
  gate: { title:'The Barrow Gate',
    text:'A stone door stands ajar. Fine wire glints across the threshold.',
    choices:[
      { id:'search', label:'Study the wire', check:{ab:'WIS',dc:12},
        pass:{text:'You spot the trigger and step safely over it.', go:'hall', xp:50},
        fail:{text:'A dart flies from the wall.', hurt:[1,6], status:'bleeding', go:'hall'} },
      { id:'force', label:'Charge through', check:{ab:'CON',dc:13},
        pass:{text:'Darts clatter off you as you barrel inside.', go:'hall'},
        fail:{text:'Darts find their mark.', hurt:[2,4], status:'bleeding', go:'hall'} }
    ] },
  hall: { title:'The Feast Hall',
    text:'A goblin raider picks through old silver by torchlight. It has not seen you yet.',
    choices:[
      { id:'bluff', label:'Bluff: "The Warden wants you"', check:{ab:'CHA',dc:13},
        pass:{text:'The goblin pales and flees, dropping a potion and a few coins.', potion:1, gold:15, xp:50, go:'kitchen'},
        fail:{text:'The goblin sneers and draws its blade.', fight:'goblin', then:'kitchen'} },
      { id:'attack', label:'Attack', fight:'goblin', then:'kitchen' },
      { id:'inspect_hall', label:'Inspect the tables', once:'insp_hall', check:{ab:'INT',dc:10},
        pass:{text:'You find a silver pendant (10g).', gold:10}, fail:{text:'Only broken plates.'} }
    ] },
  kitchen: { title:'The Scullery',
    text:'A low room smells of grease and rot. A rusted cleaver hangs over a sink. Something rattles behind a door.',
    choices:[
      { id:'search_kitchen', label:'Search the scullery', once:'insp_kitchen', check:{ab:'WIS',dc:12},
        pass:{text:'You find a healing potion hidden in a flour bin.', potion:1},
        fail:{text:'Nothing but a broken spoon.'} },
      { id:'kick_door', label:'Kick the rattling door', check:{ab:'STR',dc:13},
        pass:{text:'It bursts open to a narrow corridor.', go:'corridor'},
        fail:{text:'It holds. You hurt your shoulder.', hurt:[1,4], go:'corridor'} },
      { id:'go_corr', label:'Take the corridor', go:'corridor' }
    ] },
  corridor: { title:'The Dark Corridor',
    text:'Torches gutter along a stone hall. A faded mural shows a silver bell driving back a shadowed figure.',
    choices:[
      { id:'read', label:'Decipher the mural', once:'bell', check:{ab:'INT',dc:12},
        pass:{text:'You learn the secret and find the silver bell behind a loose stone.', bell:true, xp:50},
        fail:{text:'The runes mean nothing to you.'} },
      { id:'to_library', label:'Open the library door', go:'library' },
      { id:'to_study',   label:'Open the study door',   go:'study' }
    ] },
  library: { title:'The Silent Library',
    text:'Rotting books line the walls. Dust hangs in slanted light. A faint hum comes from a locked shelf.',
    choices:[
      { id:'rest', label:'Take a short rest', once:'rested', rest:true },
      { id:'search_lib', label:'Search the shelves', once:'insp_lib', check:{ab:'INT',dc:13},
        pass:{text:'A brittle scroll crumbles, then a small charm drops free (10g).', gold:10},
        fail:{text:'Just mold and dust.'} },
      { id:'to_study2', label:'Through to the study', go:'study' }
    ] },
  study: { title:'The Warden\'s Study',
    text:'A desk is strewn with notes. A cold draft seeps from a door behind the shelves.',
    choices:[
      { id:'read_notes', label:'Read the Warden\'s notes', once:'notes', check:{ab:'INT',dc:12},
        pass:{text:'The notes name the Warden\'s weakness: silver bells and force.', flag:'warden_weakness'},
        fail:{text:'The handwriting is a blur.'} },
      { id:'to_stairs', label:'Descend the narrow stair', go:'stairs' }
    ] },
  stairs: { title:'The Deep Stair',
    text:'A skeleton in rusted mail rises to block the way down.',
    choices:[ { id:'skel', label:'Fight', fight:'skeleton', then:'antechamber' } ] },
  antechamber: { title:'The Antechamber',
    text:'Two stone braziers burn with pale fire. Beyond them, the crypt door breathes cold.',
    choices:[
      { id:'rest2', label:'Take a short rest', once:'rested2', rest:true },
      { id:'pray', label:'Touch the braziers', once:'brazier', check:{ab:'WIS',dc:12},
        pass:{text:'Warmth floods your limbs. You feel fortified.', status:'fortified'},
        fail:{text:'The flames are cold and dead.'} },
      { id:'to_crypt', label:'Enter the crypt', go:'crypt' }
    ] },
  crypt: { title:'The Ember Crypt',
    text:'The Dawn Ember glows in the grip of the Barrow Warden. Its hollow eyes turn to you.',
    choices:[ { id:'boss', label:'Face the Warden', fight:'warden', then:'victory' } ] },
  victory: { title:'Dawn Returns',
    text:'You carry the Dawn Ember home. One by one, the lanterns of Hollowmere wake. You have won.', choices:[] },
  dead: { title:'Fallen', text:'Darkness takes you. Hollowmere waits for another hero.', choices:[] },

  warren_mouth: { title:'The Sunken Warren — Mouth',
    text:'A collapsed drain opens into wet stone. Cold air pushes up from below. Rats scatter at your lantern\'s edge.',
    choices:[
      { id:'w_tunnel',  label:'Descend to the tunnel', go:'warren_tunnel' },
      { id:'w_wander1', label:'Hunt the warren mouth', wander:true },
      { id:'w_leave',   label:'Climb back to Hollowmere', go:'village' }
    ] },
  warren_tunnel: { title:'The Sunken Warren — Tunnel',
    text:'Water drips through roots that hang like veins. Something skitters in the dark ahead.',
    choices:[
      { id:'w_hall',    label:'Press into the hall', go:'warren_hall' },
      { id:'w_wander2', label:'Hunt the tunnel', wander:true },
      { id:'w_back1',   label:'Return to the mouth', go:'warren_mouth' }
    ] },
  warren_hall: { title:'The Sunken Warren — Hall',
    text:'A low vaulted chamber lit by fungus. Old bones line the walls. A hulking shape shifts in the shadows.',
    choices:[
      { id:'w_deep',    label:'Enter the deep chamber', go:'warren_deep' },
      { id:'w_wander3', label:'Hunt the hall', wander:true },
      { id:'w_back2',   label:'Return to the tunnel', go:'warren_tunnel' }
    ] },
  warren_deep: { title:'The Sunken Warren — Deep',
    text:'Black water laps at your boots. The air is heavy, old, and watching.',
    choices:[
      { id:'w_wander4', label:'Hunt the deep', wander:true },
      { id:'w_back3',   label:'Return to the hall', go:'warren_hall' }
    ] }
};

const WANDER_TABLES = {
  village:       ['wolf','goblin'],
  forest:        ['wolf','wolf','goblin'],
  warren_mouth:  ['ghoul','cave_spider','cave_spider'],
  warren_tunnel: ['ghoul','ghoul','cave_spider','warren_chief'],
  warren_hall:   ['ghoul','cave_spider','warren_chief','warren_chief'],
  warren_deep:   ['warren_chief','warren_chief','warren_lord','ghoul']
};
const WANDER_SCENES = new Set(Object.keys(WANDER_TABLES));

function newGame(name, cls) {
  const c = CLASSES[cls];
  const maxHp = c.hp + mod(c.stats.CON);
  const startSkill = CLASS_START_SKILL[cls];
  return {
    name, cls, level:1, xp:0, hp:maxHp, maxHp,
    potions:2, gold:30, bell:false, flags:{},
    scene:'inn',
    prevScene:'village',
    combat:null, log:[],
    armor:null, shield:false,
    statuses:[],
    skills:[ { ...SKILL_LIBRARY[startSkill], id:startSkill, cd:0 } ],
    auras:[],
    skillAwakenings:0,
    skillAwakeningsThisLevel:0,
    boosts:{ hp:0, atk:0 },
    wanderCd:0
  };
}

const prof = (s, ab) => CLASSES[s.cls].skills.includes(ab) ? 2 : 0;
const bonus = (s, ab) => mod(CLASSES[s.cls].stats[ab]) + prof(s, ab);
const sign = n => (n < 0 ? '' : '+') + n;

function effectiveAc(s) {
  let ac = s.armor ? s.armor.ac : CLASSES[s.cls].ac;
  if (s.shield) ac += 2;
  for (const st of s.statuses) if (st.ac) ac += st.ac;
  return ac;
}
function effectiveAtkBonus(s) {
  return mod(CLASSES[s.cls].stats[CLASSES[s.cls].atk]) + 2 + s.boosts.atk;
}

function statusTick(s, out) {
  if (s.scene === 'dead') return;
  const next = [];
  for (const st of s.statuses) {
    if (st.id === 'bleeding') { s.hp = Math.max(0, s.hp - 1); out.push(`Bleeding: -1 HP (${s.hp}/${s.maxHp}).`); }
    st.turns--;
    if (st.turns > 0) next.push(st); else out.push(`${st.name} fades.`);
  }
  s.statuses = next;
  if (s.hp === 0) { s.combat = null; s.scene = 'dead'; }
}
function addStatus(s, id, out) {
  const defs = {
    fortified: { name:'Fortified', turns:5, ac:2 },
    bleeding:  { name:'Bleeding',  turns:4 },
    inspired:  { name:'Inspired',  turns:3 },
    slowed:    { name:'Slowed',    turns:3, atk:-1 }
  };
  const def = defs[id]; if (!def) return;
  const existing = s.statuses.find(x => x.id === id);
  if (existing) existing.turns = def.turns;
  else s.statuses.push({ id, ...def });
  out.push(`Status: ${def.name} (${def.turns} turns).`);
}

function check(s, ab, dc, kind) {
  const aff = kind ? (AFFINITY[s.cls][kind] || 0) : 0;
  const die = d(20), total = die + bonus(s, ab) + aff;
  const ok = total >= dc;
  const affTxt = aff ? ` (${sign(aff)} ${kind})` : '';
  return { ok, die, total, margin: total - dc,
    line: `🎲 ${ab} check${affTxt}: ${die} ${sign(bonus(s, ab))} = ${total} vs DC ${dc} (${ok ? 'success' : 'failure'})` };
}

function gainXp(s, n, out) {
  s.xp += n;
  while (s.level < 5) {
    const need = s.level === 1 ? 150 : s.level * 250;
    if (s.xp < need) break;
    s.level++;
    const up = Math.floor(CLASSES[s.cls].hp / 2) + 1 + mod(CLASSES[s.cls].stats.CON);
    s.maxHp += up; s.hp = s.maxHp;
    s.skillAwakeningsThisLevel = 0;
    out.push(`⭐ Level ${s.level}! Max HP is now ${s.maxHp}, and you feel restored.`);
    out.push(`   You may awaken up to 3 new skills this level.`);
  }
}

function hurt(s, n, out) {
  s.hp = Math.max(0, s.hp - n);
  out.push(`You take ${n} damage (${s.hp}/${s.maxHp} HP).`);
  if (s.hp === 0) { s.combat = null; s.scene = 'dead'; }
}

function foeTurn(s, out) {
  const f = FOES[s.combat.foe];
  const die = d(20), total = die + f.atk, ac = effectiveAc(s);
  if (die === 1 || (die !== 20 && total < ac)) { out.push(`${f.name} attacks (${total} vs AC ${ac}) and misses.`); return; }
  const [n, sides, flat] = f.dmg;
  out.push(`${f.name} attacks (${total} vs AC ${ac}) and hits.`);
  hurt(s, roll(die === 20 ? n * 2 : n, sides) + flat, out);
}

function startFight(s, foe, then, out) {
  if (!s.prevScene || s.prevScene === 'dead' || s.prevScene === 'victory') s.prevScene = 'village';
  s.combat = { foe, hp: FOES[foe].hp, then, edge:false, surge:true, phase:1 };
  const mine = d(20) + mod(CLASSES[s.cls].stats.DEX), theirs = d(20) + 1;
  out.push(`⚔️ ${FOES[foe].name} fights you! Initiative: you ${mine}, foe ${theirs}.`);
  if (theirs > mine) foeTurn(s, out);
}

function attack(s, out, skill) {
  const c = CLASSES[s.cls], f = FOES[s.combat.foe];
  let die = d(20);
  if (s.combat.edge) { die = Math.max(die, d(20)); s.combat.edge = false; out.push('You attack with advantage.'); }

  const kind = skill ? skill.family : (c.atk === 'DEX' ? 'ranged' : 'melee');
  const aff = AFFINITY[s.cls][kind] || 0;
  const atkBonus = effectiveAtkBonus(s) + aff;
  const total = die + atkBonus;
  const targetAc = f.ac + (s.combat.foe === 'warden' && s.combat.phase === 2 ? 2 : 0);

  if (die === 1 || (die !== 20 && total < targetAc)) {
    out.push(`${skill ? skill.name : 'Your ' + c.weapon} misses (${total} vs AC ${targetAc}).`);
    return;
  }
  const crit = die === 20;
  let [cnt, sides] = skill ? skill.dmg : c.dmg;
  let dmg = roll(crit ? cnt * 2 : cnt, sides) + mod(CLASSES[s.cls].stats[c.atk]);
  if (s.cls === 'Rogue' && !skill) dmg += roll(crit ? 2 : 1, 6);

  const dt = skill ? skill.dt : 'slashing';
  if (f.resistant && f.resistant.includes(dt)) { dmg = Math.floor(dmg / 2); out.push(`(${dt} resisted)`); }
  if (f.vulnerable && f.vulnerable.includes(dt)) { dmg *= 2; out.push(`(${dt} vulnerability!)`); }
  dmg = Math.max(1, dmg);

  s.combat.hp = Math.max(0, s.combat.hp - dmg);
  out.push(`${crit ? 'Critical hit! ' : ''}${skill ? skill.name : 'Your ' + c.weapon} hits (${total} vs AC ${targetAc}) for ${dmg}${dt ? ' ' + dt : ''}. ${f.name}: ${s.combat.hp} HP.`);

  if (s.combat.foe === 'warden' && s.combat.phase === 1 && s.combat.hp <= FOES.warden.hp / 2) {
    s.combat.phase = 2;
    out.push('The Warden shrieks and its armor hardens (+2 AC).');
  }
}

const FOE_KEYS = Object.keys(FOES);
function endIfWon(s, out) {
  if (!s.combat || s.combat.hp > 0) return false;
  const f = FOES[s.combat.foe], then = s.combat.then;
  s.combat = null;
  out.push(`${f.name} falls.`);
  gainXp(s, f.xp, out);
  const droppedKey = FOE_KEYS.find(k => FOES[k].name === f.name) || '';
  const goldDrop = ({ wolf:5, goblin:15, skeleton:20, warden:80, ghoul:8, cave_spider:8, warren_chief:25, warren_lord:40 })[droppedKey];
  if (goldDrop) { s.gold += goldDrop; out.push(`You find ${goldDrop} gold.`); }
  s.prevScene = s.scene;
  s.scene = then;
  return true;
}

function actions(s) {
  if (s.scene === 'dead' || s.scene === 'victory') return [];
  const list = [];
  if (s.combat) {
    // Note: No flee button — escaping is free-command only!
    list.push({ id:'atk', label:'Attack' });
    if (s.combat.surge) list.push({ id:'special', label: s.cls === 'Wizard' ? 'Magic missile' : s.cls === 'Fighter' ? 'Action surge' : 'Feint' });
    for (const sk of s.skills) {
      if (sk.cd > 0) continue;
      list.push({ id:'skill_' + sk.id, label:`✦ ${sk.name}`, skill:sk });
    }
    if (s.combat.foe === 'warden' && s.bell && !s.flags.rang) list.push({ id:'bell', label:'Ring the silver bell' });
  } else {
    const sc = SCENES[s.scene];
    sc.choices.filter(c => {
      if (c.once && s.flags[c.once]) return false;
      if (c.wander && (s.wanderCd > 0 || !WANDER_SCENES.has(s.scene))) return false;
      return true;
    }).forEach(c => list.push({ id:c.id, label:c.label }));
  }
  if (s.potions > 0 && s.hp < s.maxHp) list.push({ id:'potion', label:`Drink potion (${s.potions})` });

  if (!s.combat && s.skills.length >= 2) list.push({ id:'merge_menu', label:'⚗ Merge skills' });
  if (!s.combat && s.boosts.hp < 15) list.push({ id:'feat_hp', label:'Channel mana to fortify the body (HP)' });
  if (!s.combat && s.boosts.atk < 6)  list.push({ id:'feat_atk', label:'Train body to sharpen attacks (ATK)' });
  if (!s.combat && s.skills.length < 18 && s.skillAwakeningsThisLevel < 3)
    list.push({ id:'awaken', label:'Meditate to awaken a new skill' });
  if (!s.combat && s.auras.length < 3)
    list.push({ id:'awaken_aura', label:'Meditate to awaken an aura' });
  if (!s.combat && s.skills.length < 18 && s.skillAwakeningsThisLevel < 3) {
    for (const au of s.auras) {
      if ((au.derived?.length || 0) < 2)
        list.push({ id:'derive_' + au.id, label:`Derive skill from ${au.name}` });
    }
  }
  return list;
}

function apply(s, r, out) {
  if (r.text) out.push(r.text);
  if (r.potion) s.potions += r.potion;
  if (r.gold) { s.gold += r.gold; }
  if (r.bell) s.bell = true;
  if (r.flag) s.flags[r.flag] = true;
  if (r.status) addStatus(s, r.status, out);
  if (r.armor) { s.armor = r.armor; out.push(`Equipped ${r.armor.name} (AC ${r.armor.ac}).`); }
  if (r.shield) { s.shield = true; out.push('You strap on a shield (+2 AC).'); }
  if (r.atkBoost) { s.boosts.atk = Math.min(6, s.boosts.atk + r.atkBoost); out.push(`Attack bonus rises (+${s.boosts.atk} total).`); }
  if (r.hurt) hurt(s, roll(r.hurt[0], r.hurt[1]), out);
  if (s.scene === 'dead') return;
  if (r.xp) gainXp(s, r.xp, out);
  if (r.fight) startFight(s, r.fight, r.then, out);
  else if (r.go) { s.prevScene = s.scene; s.scene = r.go; }
}

function doWander(s, out) {
  if (s.wanderCd > 0) { out.push('The area is quiet for now. Rest or press on.'); return; }
  const table = WANDER_TABLES[s.scene];
  if (!table) { out.push('Nothing stirs here.'); return; }
  const foe = pick(table);
  s.wanderCd = 3;
  out.push('You range the area and find trouble.');
  startFight(s, foe, s.scene, out);
}

function act(s, id) {
  const out = [], before = s.scene;
  if (!actions(s).some(a => a.id === id)) return out;

  if (id === 'potion') {
    const heal = Math.min(s.maxHp - s.hp, roll(2, 4) + 2);
    s.hp += heal; s.potions--; out.push(`You heal ${heal} HP.`);
    if (s.combat) foeTurn(s, out);
    if (!s.combat) { statusTick(s, out); if (s.wanderCd > 0) s.wanderCd--; if (s.flags._freeformCd > 0) s.flags._freeformCd--; }
    return out;
  }

  if (s.combat) {
    if (id === 'atk') attack(s, out);
    else if (id === 'special') {
      s.combat.surge = false;
      if (s.cls === 'Wizard') { const n = roll(3, 4) + 3; s.combat.hp = Math.max(0, s.combat.hp - n); out.push(`Three darts of force deal ${n} damage. Foe: ${s.combat.hp} HP.`); }
      else if (s.cls === 'Fighter') { attack(s, out); if (s.combat.hp > 0) attack(s, out); }
      else { s.combat.edge = true; attack(s, out); }
    } else if (id === 'bell') {
      s.flags.rang = true;
      s.combat.hp = Math.max(1, s.combat.hp - 10);
      s.combat.edge = true;
      out.push(`The bell rings clear. The Warden reels (${s.combat.hp} HP) and drops its guard.`);
    } else if (id.startsWith('skill_')) {
      const sk = s.skills.find(x => 'skill_' + x.id === id);
      if (sk && sk.cd === 0) { attack(s, out, sk); sk.cd = sk.cooldown || 1; }
    }
    for (const sk of s.skills) if (sk.cd > 0 && id !== 'skill_' + sk.id) sk.cd--;
    if (!endIfWon(s, out)) { if (s.combat) foeTurn(s, out); }
    statusTick(s, out);
    return out;
  }

  if (id === 'feat_hp') {
    const dc = ({ Fighter:13, Rogue:15, Wizard:17 })[s.cls];
    const r = check(s, 'CON', dc, 'physical');
    out.push(r.line);
    if (r.ok) {
      const gain = Math.min(15 - s.boosts.hp, Math.max(1, Math.floor(r.margin / 5) + roll(1, 4)));
      s.boosts.hp += gain; s.maxHp += gain; s.hp += gain;
      out.push(`You channel mana inward. Max HP rises by ${gain} (+${s.boosts.hp} lifetime).`);
    } else out.push('The mana dissipates harmlessly.');
    if (s.wanderCd > 0) s.wanderCd--;
    if (s.flags._freeformCd > 0) s.flags._freeformCd--;
    return out;
  }
  if (id === 'feat_atk') {
    const dc = ({ Fighter:13, Rogue:15, Wizard:17 })[s.cls];
    const r = check(s, s.cls === 'Wizard' ? 'INT' : 'STR', dc, 'physical');
    out.push(r.line);
    if (r.ok) {
      const gain = Math.min(6 - s.boosts.atk, Math.max(1, Math.floor(r.margin / 5)));
      s.boosts.atk += gain;
      out.push(`Your form sharpens. Attack bonus +${gain} (+${s.boosts.atk} lifetime).`);
    } else out.push('Your muscles ache, but nothing changes.');
    if (s.wanderCd > 0) s.wanderCd--;
    if (s.flags._freeformCd > 0) s.flags._freeformCd--;
    return out;
  }
  if (id === 'awaken') {
    const pool = Object.keys(SKILL_LIBRARY).filter(k => !s.skills.some(x => x.id === k));
    if (!pool.length) { out.push('No new skill comes to mind.'); return out; }
    const candidates = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      const idx = Math.floor(rng() * pool.length);
      const key = pool.splice(idx, 1)[0];
      candidates.push({ id:key, ...SKILL_LIBRARY[key] });
    }
    candidates.sort((a, b) => (AFFINITY[s.cls][b.family] + AFFINITY[s.cls][b.type]) - (AFFINITY[s.cls][a.family] + AFFINITY[s.cls][a.type]));
    s.flags._awakenCandidates = candidates.map(c => c.id);
    out.push(`You meditate. Three skills surface — pick one:`);
    candidates.forEach((c, i) => out.push(`   [${i + 1}] ${c.name} (${c.family}/${c.type}) — ${c.desc}`));
    if (s.wanderCd > 0) s.wanderCd--;
    if (s.flags._freeformCd > 0) s.flags._freeformCd--;
    return out;
  }
  if (id === 'awaken_aura') {
    const dc = 12 + s.auras.length * 3;
    const r = check(s, 'WIS', dc);
    out.push(r.line);
    if (r.ok) {
      const pool = Object.keys(AURA_LIBRARY).filter(k => !s.auras.some(a => a.id === k));
      if (!pool.length) { out.push('No new aura stirs within you.'); return out; }
      const key = pool[Math.floor(rng() * pool.length)];
      s.auras.push({ id:key, ...AURA_LIBRARY[key], derived:[] });
      out.push(`🌟 Aura awakened: ${AURA_LIBRARY[key].name}. ${AURA_LIBRARY[key].desc} (${AURA_LIBRARY[key].bonus})`);
    } else out.push('You reach inward, but nothing answers.');
    if (s.wanderCd > 0) s.wanderCd--;
    if (s.flags._freeformCd > 0) s.flags._freeformCd--;
    return out;
  }
  if (id.startsWith('derive_')) {
    const auraId = id.slice(7);
    const au = s.auras.find(a => a.id === auraId);
    if (!au) return ['You have no such aura.'];
    if ((au.derived?.length || 0) >= 2) return ['That aura has no more to teach you.'];
    if (s.skills.length >= 18) return ['Your mind can hold no more skills.'];
    if (s.skillAwakeningsThisLevel >= 3) return ['You have awakened enough skills this level.'];
    const opts = (au.derives || []).filter(k => SKILL_LIBRARY[k] && !s.skills.some(x => x.id === k) && !au.derived.includes(k));
    if (!opts.length) return ['Nothing new to draw from that aura.'];
    s.flags._deriveAura = auraId;
    s.flags._deriveCandidates = opts.slice(0, 3);
    out.push(`You reach into ${au.name}. Choose a skill to draw forth (the aura remains):`);
    s.flags._deriveCandidates.forEach((k, i) => out.push(`   [${i + 1}] ${SKILL_LIBRARY[k].name} (${SKILL_LIBRARY[k].family}/${SKILL_LIBRARY[k].type}) — ${SKILL_LIBRARY[k].desc}`));
    if (s.wanderCd > 0) s.wanderCd--;
    if (s.flags._freeformCd > 0) s.flags._freeformCd--;
    return out;
  }

  const sc = SCENES[s.scene];
  const c = sc.choices.find(x => x.id === id);
  if (c) {
    if (c.wander) { doWander(s, out); return out; }
    if (c.cost) {
      if (s.gold < c.cost) { out.push(`You cannot afford that (${c.cost}g). You have ${s.gold}g.`); return out; }
      s.gold -= c.cost; out.push(`You pay ${c.cost} gold.`);
    }
    if (c.once) s.flags[c.once] = true;
    if (c.hub) { s.prevScene = s.scene; s.scene = c.hub; out.push(SCENES[c.hub].text); if (s.wanderCd > 0) s.wanderCd--; if (s.flags._freeformCd > 0) s.flags._freeformCd--; return out; }
    if (c.rest) {
      const n = Math.min(s.maxHp - s.hp, roll(1, CLASSES[s.cls].hp) + mod(CLASSES[s.cls].stats.CON) + 2);
      s.hp += n; s.statuses = s.statuses.filter(x => x.id === 'fortified');
      out.push(`You rest and recover ${n} HP.`);
    } else if (c.check) {
      const r = check(s, c.check.ab, c.check.dc);
      out.push(r.line);
      apply(s, r.ok ? c.pass : c.fail, out);
    } else apply(s, c, out);
  }
  if (s.scene !== before) {
    out.push(SCENES[s.scene].text);
    if (s.scene === 'warren_mouth' && s.level < 2) out.push('(These tunnels are above your pay grade — tread carefully.)');
  }
  if (!s.combat && s.wanderCd > 0) s.wanderCd--;
  if (s.flags._freeformCd > 0) s.flags._freeformCd--;
  return out;
}

function actAwakenPick(s, idx) {
  const out = [];
  const key = (s.flags._awakenCandidates || [])[idx];
  if (!key || s.skillAwakeningsThisLevel >= 3 || s.skills.length >= 18) return ['You cannot awaken now.'];
  s.skills.push({ id:key, ...SKILL_LIBRARY[key], cd:0 });
  s.skillAwakeningsThisLevel++; s.skillAwakenings++;
  delete s.flags._awakenCandidates;
  out.push(`✦ You awaken ${SKILL_LIBRARY[key].name} (${SKILL_LIBRARY[key].family}/${SKILL_LIBRARY[key].type}).`);
  return out;
}
function actDerivePick(s, idx) {
  const out = [];
  const key = (s.flags._deriveCandidates || [])[idx];
  const au = s.auras.find(a => a.id === s.flags._deriveAura);
  if (!key || !au) return ['Nothing to draw.'];
  if (s.skills.length >= 18 || s.skillAwakeningsThisLevel >= 3) return ['You cannot awaken now.'];
  const def = SKILL_LIBRARY[key];
  s.skills.push({ id:key, ...def, cd:0, fromAura:au.id, dmg:[def.dmg[0] + 1, def.dmg[1]] });
  au.derived = au.derived || []; au.derived.push(key);
  s.skillAwakeningsThisLevel++; s.skillAwakenings++;
  delete s.flags._deriveCandidates; delete s.flags._deriveAura;
  out.push(`✦ Derived ${def.name} from ${au.name} (aura retained).`);
  return out;
}
function tryAuraDerive(s, auraId, skillId) {
  const au = s.auras.find(a => a.id === auraId);
  if (!au) return null;
  if ((au.derived?.length || 0) >= 2) return null;
  if (s.skills.length >= 18 || s.skillAwakeningsThisLevel >= 3) return null;
  if (!(au.derives || []).includes(skillId)) return null;
  if (s.skills.some(x => x.id === skillId)) return null;
  const def = SKILL_LIBRARY[skillId];
  s.skills.push({ id:skillId, ...def, cd:0, fromAura:auraId, dmg:[def.dmg[0] + 1, def.dmg[1]] });
  au.derived = au.derived || []; au.derived.push(skillId);
  s.skillAwakeningsThisLevel++; s.skillAwakenings++;
  return `✦ You draw ${def.name} from ${au.name} (aura retained).`;
}

function mergeCompat(a, b) {
  let score = 0;
  if (a.family === b.family) score++;
  if (a.type === b.type) score++;
  if (a.type !== b.type) score--;
  if (a.family !== b.family) score--;
  return score;
}
function mergeSkills(s, idA, idB) {
  const out = [];
  const a = s.skills.find(x => x.id === idA), b = s.skills.find(x => x.id === idB);
  if (!a || !b || a === b) return ['Cannot merge those.'];
  const score = mergeCompat(a, b);
  let mult, cd, unstable = false, label = '';
  if (score >= 2) { mult = 1.5; cd = 2; label = 'Perfect merge!'; }
  else if (score === 1) { mult = 1.25; cd = 3; label = 'Partial merge.'; }
  else if (score === 0) { mult = 1.0; cd = 4; label = 'Rough merge.'; }
  else { mult = 0.9; cd = 4; unstable = true; label = 'Forced merge — unstable!'; }
  const dmg = [Math.round((a.dmg[0] + b.dmg[0]) / 2), Math.max(a.dmg[1], b.dmg[1])];
  const type = score >= 1 ? a.type : (a.type === b.type ? a.type : pick([a.type, b.type]));
  const family = score >= 1 ? a.family : pick([a.family, b.family]);
  const merged = { id:`${a.id}_${b.id}`, name:`${a.name} ${b.name}`, family, type, dmg, dt:a.dt,
    desc:`${label} ${a.desc} + ${b.desc}`, cooldown:cd, cd:0, unstable };
  s.skills = s.skills.filter(x => x !== a && x !== b);
  s.skills.push(merged);
  out.push(`${label} ${a.name} + ${b.name} → ${merged.name} (${merged.family}/${merged.type}, dmg ${merged.dmg[0]}d${merged.dmg[1]}, x${mult}).`);
  if (unstable) out.push('The merge is unstable: 10% chance of backfire.');
  return out;
}

function levelDamageCap(level) {
  if (level <= 1) return [2, 6];
  if (level === 2) return [2, 8];
  if (level === 3) return [3, 6];
  if (level === 4) return [3, 8];
  return [4, 8];
}

function validateProposedSkill(s, raw) {
  if (!raw || typeof raw !== 'object') return { ok:false, reason:'no skill proposed' };
  const name = String(raw.name || '').trim().slice(0, 40);
  if (!name) return { ok:false, reason:'skill has no name' };
  if (s.skills.length >= 18) return { ok:false, reason:'skill cap reached' };
  if (s.skillAwakeningsThisLevel >= 3) return { ok:false, reason:'level awaken cap reached' };

  const knownKey = findSkillByName(name);
  if (knownKey) {
    if (s.skills.some(x => x.id === knownKey)) return { ok:false, reason:'already known' };
    return { ok:true, key:knownKey, def:SKILL_LIBRARY[knownKey] };
  }

  const family = raw.family === 'melee' ? 'melee' : raw.family === 'ranged' ? 'ranged' : null;
  const type   = raw.type === 'physical' ? 'physical' : raw.type === 'magic' ? 'magic' : null;
  if (!family || !type) return { ok:false, reason:'invalid family/type' };

  const DT_ALLOWED = ['slashing','piercing','bludgeoning','fire','force','cold','radiant','necrotic'];
  const dt = DT_ALLOWED.includes(raw.dt) ? raw.dt : (type === 'magic' ? 'force' : 'slashing');

  const [capCnt, capSide] = levelDamageCap(s.level);
  let cnt = Math.max(1, Math.min(capCnt, Math.round(Number(raw.dmg?.[0] || 1))));
  let side = Math.max(4, Math.min(capSide, Math.round(Number(raw.dmg?.[1] || 6))));
  const maxAvg = capCnt * ((capSide + 1) / 2);
  if (cnt * ((side + 1) / 2) > maxAvg) { cnt = capCnt; side = capSide; }

  return {
    ok:true,
    key: 'ai_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
    def: { name, family, type, dmg:[cnt, side], dt, desc: String(raw.desc || 'An awakened technique.').slice(0, 120) }
  };
}

function applyFreeformEffect(s, ab, dc, effect) {
  const out = [];
  const def = effect && EFFECT_ALLOWLIST[effect.type];
  if (!def) return { lines: out, applied: false, check: null };

  const finalDc = Math.max(Number(dc) || 12, def.minDC);
  const kind = effect.type === 'maxHp' || effect.type === 'atk' ? 'physical' : 'magic';
  const r = check(s, ab, finalDc, kind);
  out.push(r.line);
  if (!r.ok) { out.push('The effect fizzles.'); return { lines: out, applied: false, check: r }; }

  if (effect.type === 'maxHp') {
    const amt = Math.min(Number(effect.amount) || 1, def.perSuccessMax, def.lifetimeCap - (s.boosts.hp || 0));
    if (amt <= 0) { out.push('You are at your lifetime HP limit.'); return { lines: out, applied: false, check: r }; }
    s.boosts.hp += amt; s.maxHp += amt; s.hp += amt;
    out.push(`Your maximum HP rises by ${amt} (+${s.boosts.hp} lifetime).`);
  } else if (effect.type === 'atk') {
    const amt = Math.min(Number(effect.amount) || 1, def.perSuccessMax, def.lifetimeCap - (s.boosts.atk || 0));
    if (amt <= 0) { out.push('You are at your lifetime attack limit.'); return { lines: out, applied: false, check: r }; }
    s.boosts.atk += amt;
    out.push(`Your attack bonus rises by ${amt} (+${s.boosts.atk} lifetime).`);
  } else if (effect.type === 'heal') {
    const amt = Math.min(Number(effect.amount) || 1, def.perSuccessMax);
    const real = Math.min(s.maxHp - s.hp, amt);
    s.hp += real;
    out.push(`You recover ${real} HP.`);
  } else if (effect.type === 'gold') {
    const amt = Math.min(Number(effect.amount) || 1, def.perSuccessMax);
    s.gold += amt;
    out.push(`You gain ${amt} gold.`);
  } else if (effect.type === 'ac_temp') {
    addStatus(s, 'fortified', out);
  }
  return { lines: out, applied: true, check: r };
}

function improvise(s, ab, dc, opts) {
  opts = opts || {};
  const out = [];
  if (s.scene === 'dead' || s.scene === 'victory') return { lines:out, candidates:[], effectApplied:false, skillAdded:null };
  if (!['STR','DEX','CON','INT','WIS','CHA'].includes(ab)) ab = 'WIS';
  dc = Math.min(18, Math.max(8, Math.round(Number(dc) || 12)));

  // ---- FREE-COMMAND FLEE ----
  if (opts.flee && s.combat) {
    const foe = FOES[s.combat.foe];
    const baseDc = 10 + Math.floor(foe.xp / 50);
    const r = check(s, 'DEX', baseDc, 'ranged');
    out.push(r.line);
    if (r.ok) {
      s.combat = null;
      s.scene = s.prevScene || 'village';
      out.push(`You break away cleanly and retreat to ${SCENES[s.scene].title}.`);
      out.push(SCENES[s.scene].text);
    } else {
      out.push('You fail to break away!');
      foeTurn(s, out);
      if (s.scene === 'dead') out.push(SCENES.dead.text);
    }
    return { lines: out, candidates: [], effectApplied: false, skillAdded: null };
  }

  if ((opts.effect || opts.newSkill) && s.flags._freeformCd > 0) {
    return { lines: ['Your mind is still recovering — try again after another action.'], candidates: [], effectApplied: false, skillAdded: null };
  }

  if (opts.effect) {
    const res = applyFreeformEffect(s, ab, dc, opts.effect);
    out.push(...res.lines);
    if (res.check) {
      if (s.combat && !res.applied) foeTurn(s, out);
      s.flags._freeformCd = 4;
      return { lines: out, candidates: [], effectApplied: res.applied, skillAdded: null };
    }
  }

  if (opts.newSkill) {
    const v = validateProposedSkill(s, opts.newSkill);
    if (v.ok) {
      const r = check(s, ab, Math.max(dc, 12), v.def.type === 'magic' ? 'magic' : (v.def.family === 'ranged' ? 'ranged' : 'melee'));
      out.push(r.line);
      if (r.ok) {
        s.skills.push({ id: v.key, ...v.def, cd:0 });
        s.skillAwakeningsThisLevel++; s.skillAwakenings++;
        out.push(`✦ Skill awakened: ${v.def.name} (${v.def.family}/${v.def.type}, ${v.def.dmg[0]}d${v.def.dmg[1]} ${v.def.dt}).`);
      } else {
        out.push('The shape slips from your mind.');
      }
    } else {
      out.push(`(The attempted awakening fails: ${v.reason}.)`);
    }
    if (s.combat) foeTurn(s, out);
    s.flags._freeformCd = 4;
    return { lines: out, candidates: [], effectApplied: false, skillAdded: v.ok ? v.def.name : null };
  }

  const r = check(s, ab, dc);
  out.push(r.line);
  if (s.combat) {
    if (r.ok) { s.combat.edge = true; out.push('Your next attack has advantage.'); }
    foeTurn(s, out);
    if (s.scene === 'dead') out.push(SCENES.dead.text);
  }
  let candidates = [];
  if (r.ok && !s.combat && s.skills.length < 18 && s.skillAwakeningsThisLevel < 3) {
    const pool = Object.keys(SKILL_LIBRARY).filter(k => !s.skills.some(x => x.id === k));
    for (let i = 0; i < 3 && pool.length; i++) {
      const idx = Math.floor(rng() * pool.length);
      const key = pool.splice(idx, 1)[0];
      candidates.push({ id:key, ...SKILL_LIBRARY[key] });
    }
  }
  return { lines: out, candidates, effectApplied: false, skillAdded: null };
}

const api = {
  CLASSES, FOES, SCENES, SKILL_LIBRARY, AURA_LIBRARY, AFFINITY, WANDER_TABLES, EFFECT_ALLOWLIST,
  newGame, actions, act, improvise,
  actAwakenPick, actDerivePick, tryAuraDerive,
  mergeSkills, mergeCompat,
  effectiveAc, effectiveAtkBonus,
  mod, setRng: f => { rng = f; }
};
if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
