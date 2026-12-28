'use strict';
// Rules and story. All dice, HP, items and XP are decided here, never by the AI.
(function (root) {
const mod = s => Math.floor((s - 10) / 2);
let rng = Math.random;
const d = n => 1 + Math.floor(rng() * n);
const roll = (count, sides) => { let t = 0; for (let i = 0; i < count; i++) t += d(sides); return t; };

const CLASSES = {
  Fighter: { stats: {STR:15,DEX:13,CON:14,INT:8,WIS:12,CHA:10}, hp: 10, ac: 17, atk: 'STR', dmg: [1,8], weapon: 'longsword', skills: ['STR','CON'] },
  Rogue:   { stats: {STR:8,DEX:15,CON:14,INT:12,WIS:13,CHA:10}, hp: 8, ac: 15, atk: 'DEX', dmg: [1,6], weapon: 'shortsword', skills: ['DEX','WIS'] },
  Wizard:  { stats: {STR:8,DEX:14,CON:13,INT:15,WIS:12,CHA:10}, hp: 8, ac: 15, atk: 'INT', dmg: [1,10], weapon: 'fire bolt', skills: ['INT','WIS'] }
};
const FOES = {
  wolf:     { name: 'Grey Wolf', hp: 11, ac: 12, atk: 3, dmg: [1,6,1], xp: 50 },
  goblin:   { name: 'Goblin Raider', hp: 9, ac: 13, atk: 3, dmg: [1,6,1], xp: 50 },
  skeleton: { name: 'Skeleton Guard', hp: 13, ac: 13, atk: 3, dmg: [1,6,1], xp: 75 },
  warden:   { name: 'The Barrow Warden', hp: 22, ac: 13, atk: 4, dmg: [1,8,1], xp: 200 }
};
// go: next scene. check: ability test. fight: foe then scene. once: flag so it can't be repeated.
const SCENES = {
  village: { title: 'Hollowmere', text: 'The lanterns of Hollowmere have gone dark. Elder Maren says the Barrow Warden has stolen the Dawn Ember, and asks you to bring it back.', choices: [
    { id:'ask', label:'Ask Maren for help', once:'potion', check:{ab:'CHA',dc:11}, pass:{text:'Maren presses a healing potion into your hand.', potion:1}, fail:{text:'Maren has nothing to spare.'} },
    { id:'road', label:'Take the forest road', go:'forest' } ] },
  forest: { title: 'The Forest Road', text: 'Pines close overhead. A grey wolf steps onto the path, hackles raised.', choices: [
    { id:'sneak', label:'Slip past quietly', check:{ab:'DEX',dc:13}, pass:{text:'You circle downwind and reach the barrow.', go:'gate', xp:50}, fail:{text:'A twig snaps. The wolf lunges!', fight:'wolf', then:'gate'} },
    { id:'fightwolf', label:'Fight the wolf', fight:'wolf', then:'gate' } ] },
  gate: { title: 'The Barrow Gate', text: 'A stone door stands ajar. Fine wire glints across the threshold.', choices: [
    { id:'search', label:'Study the wire', check:{ab:'WIS',dc:12}, pass:{text:'You spot the trigger and step safely over it.', go:'hall', xp:50}, fail:{text:'A dart flies from the wall.', hurt:[1,6], go:'hall'} },
    { id:'force', label:'Charge through', check:{ab:'CON',dc:13}, pass:{text:'Darts clatter off you as you barrel inside.', go:'hall'}, fail:{text:'Darts find their mark.', hurt:[2,4], go:'hall'} } ] },
  hall: { title: 'The Feast Hall', text: 'A goblin raider picks through old silver by torchlight. It has not seen you yet.', choices: [
    { id:'bluff', label:'Bluff: "The Warden wants you"', check:{ab:'CHA',dc:13}, pass:{text:'The goblin pales and flees, dropping a potion.', potion:1, xp:50, go:'library'}, fail:{text:'The goblin sneers and draws its blade.', fight:'goblin', then:'library'} },
    { id:'attack', label:'Attack', fight:'goblin', then:'library' } ] },
  library: { title: 'The Silent Library', text: 'Rotting books line the walls. A faded mural shows the Warden shrinking from a silver bell.', choices: [
    { id:'read', label:'Decipher the mural', once:'bell', check:{ab:'INT',dc:12}, pass:{text:'You learn the secret and find the silver bell behind a loose stone.', bell:true, xp:50}, fail:{text:'The runes mean nothing to you.'} },
    { id:'rest', label:'Take a short rest', once:'rested', rest:true },
    { id:'down', label:'Descend the stairs', go:'stairs' } ] },
  stairs: { title: 'The Deep Stair', text: 'A skeleton in rusted mail rises to block the way down.', choices: [
    { id:'skel', label:'Fight', fight:'skeleton', then:'crypt' } ] },
  crypt: { title: 'The Ember Crypt', text: 'The Dawn Ember glows in the grip of the Barrow Warden. Its hollow eyes turn to you.', choices: [
    { id:'boss', label:'Face the Warden', fight:'warden', then:'victory' } ] },
  victory: { title: 'Dawn Returns', text: 'You carry the Dawn Ember home. One by one, the lanterns of Hollowmere wake. You have won.', choices: [] },
  dead: { title: 'Fallen', text: 'Darkness takes you. Hollowmere waits for another hero.', choices: [] }
};

function newGame(name, cls) {
  const c = CLASSES[cls];
  const maxHp = c.hp + mod(c.stats.CON);
  return { name, cls, level: 1, xp: 0, hp: maxHp, maxHp, potions: 2, bell: false, flags: {}, scene: 'village', combat: null, log: [] };
}
const prof = (s, ab) => CLASSES[s.cls].skills.includes(ab) ? 2 : 0;
const bonus = (s, ab) => mod(CLASSES[s.cls].stats[ab]) + prof(s, ab);
const sign = n => (n < 0 ? '' : '+') + n;

function check(s, ab, dc) {
  const die = d(20), total = die + bonus(s, ab);
  return { ok: total >= dc, line: `🎲 ${ab} check: ${die} ${sign(bonus(s, ab))} = ${total} vs DC ${dc} (${total >= dc ? 'success' : 'failure'})` };
}
function gainXp(s, n, out) {
  s.xp += n;
  if (s.level === 1 && s.xp >= 150) {
    const up = Math.floor(CLASSES[s.cls].hp / 2) + 1 + mod(CLASSES[s.cls].stats.CON);
    s.level = 2; s.maxHp += up; s.hp = s.maxHp;
    out.push(`⭐ Level 2! Max HP is now ${s.maxHp} and you feel restored.`);
  }
}
function hurt(s, n, out) {
  s.hp = Math.max(0, s.hp - n);
  out.push(`You take ${n} damage (${s.hp}/${s.maxHp} HP).`);
  if (s.hp === 0) { s.combat = null; s.scene = 'dead'; }
}
function foeTurn(s, out) {
  const f = FOES[s.combat.foe];
  const die = d(20), total = die + f.atk, ac = CLASSES[s.cls].ac;
  if (die === 1 || (die !== 20 && total < ac)) { out.push(`${f.name} attacks (${total} vs AC ${ac}) and misses.`); return; }
  const [n, sides, flat] = f.dmg;
  out.push(`${f.name} attacks (${total} vs AC ${ac}) and hits.`);
  hurt(s, roll(die === 20 ? n * 2 : n, sides) + flat, out);
}
function startFight(s, foe, then, out) {
  s.combat = { foe, hp: FOES[foe].hp, then, edge: false, surge: true };
  const mine = d(20) + mod(CLASSES[s.cls].stats.DEX), theirs = d(20) + 1;
  out.push(`⚔️ ${FOES[foe].name} fights you! Initiative: you ${mine}, foe ${theirs}.`);
  if (theirs > mine) foeTurn(s, out);
}
function attack(s, out) {
  const c = CLASSES[s.cls], f = FOES[s.combat.foe];
  let die = d(20);
  if (s.combat.edge) { die = Math.max(die, d(20)); s.combat.edge = false; out.push('You attack with advantage.'); }
  const total = die + mod(c.stats[c.atk]) + 2;
  if (die === 1 || (die !== 20 && total < f.ac)) { out.push(`Your ${c.weapon} misses (${total} vs AC ${f.ac}).`); return; }
  const crit = die === 20;
  let dmg = roll(crit ? c.dmg[0] * 2 : c.dmg[0], c.dmg[1]);
  dmg += mod(c.stats[c.atk]);
  if (s.cls === 'Rogue') dmg += roll(crit ? 2 : 1, 6);
  dmg = Math.max(1, dmg);
  s.combat.hp = Math.max(0, s.combat.hp - dmg);
  out.push(`${crit ? 'Critical hit! ' : ''}Your ${c.weapon} hits (${total} vs AC ${f.ac}) for ${dmg}. ${f.name}: ${s.combat.hp} HP.`);
}
function endIfWon(s, out) {
  if (!s.combat || s.combat.hp > 0) return false;
  const f = FOES[s.combat.foe], then = s.combat.then;
  s.combat = null; out.push(`${f.name} falls.`); gainXp(s, f.xp, out); s.scene = then;
  return true;
}
function actions(s) {
  if (s.scene === 'dead' || s.scene === 'victory') return [];
  const list = [];
  if (s.combat) {
    list.push({ id:'atk', label:'Attack' });
    if (s.combat.surge) list.push({ id:'special', label: s.cls === 'Wizard' ? 'Magic missile (never misses)' : s.cls === 'Fighter' ? 'Action surge (two attacks)' : 'Feint (gain advantage)' });
    if (s.combat.foe === 'warden' && s.bell && !s.flags.rang) list.push({ id:'bell', label:'Ring the silver bell' });
  } else {
    SCENES[s.scene].choices.filter(c => !(c.once && s.flags[c.once])).forEach(c => list.push({ id:c.id, label:c.label }));
  }
  if (s.potions > 0 && s.hp < s.maxHp) list.push({ id:'potion', label:`Drink potion (${s.potions})` });
  return list;
}
function apply(s, r, out) {
  if (r.text) out.push(r.text);
  if (r.potion) s.potions += r.potion;
  if (r.bell) s.bell = true;
  if (r.hurt) hurt(s, roll(r.hurt[0], r.hurt[1]), out);
  if (s.scene === 'dead') return;
  if (r.xp) gainXp(s, r.xp, out);
  if (r.fight) startFight(s, r.fight, r.then, out);
  else if (r.go) s.scene = r.go;
}
// Performs one action and returns the lines that describe what happened.
function act(s, id) {
  const out = [], before = s.scene;
  if (!actions(s).some(a => a.id === id)) return out;
  if (id === 'potion') {
    const heal = Math.min(s.maxHp - s.hp, roll(2, 4) + 2);
    s.hp += heal; s.potions--; out.push(`You heal ${heal} HP.`);
    if (s.combat) foeTurn(s, out);
  } else if (s.combat) {
    if (id === 'atk') attack(s, out);
    if (id === 'special') {
      s.combat.surge = false;
      if (s.cls === 'Wizard') { const n = roll(3, 4) + 3; s.combat.hp = Math.max(0, s.combat.hp - n); out.push(`Three darts of force deal ${n} damage. Foe: ${s.combat.hp} HP.`); }
      else if (s.cls === 'Fighter') { attack(s, out); if (s.combat.hp > 0) attack(s, out); }
      else { s.combat.edge = true; attack(s, out); }
    }
    if (id === 'bell') { s.flags.rang = true; s.combat.hp = Math.max(1, s.combat.hp - 10); s.combat.edge = true; out.push(`The bell rings clear. The Warden reels (${s.combat.hp} HP) and drops its guard.`); }
    if (!endIfWon(s, out)) foeTurn(s, out);
  } else {
    const c = SCENES[s.scene].choices.find(x => x.id === id);
    if (c.once) s.flags[c.once] = true;
    if (c.rest) { const n = Math.min(s.maxHp - s.hp, roll(1, CLASSES[s.cls].hp) + mod(CLASSES[s.cls].stats.CON) + 2); s.hp += n; out.push(`You rest and recover ${n} HP.`); }
    else if (c.check) { const r = check(s, c.check.ab, c.check.dc); out.push(r.line); apply(s, r.ok ? c.pass : c.fail, out); }
    else apply(s, c, out);
  }
  if (s.scene !== before) out.push(SCENES[s.scene].text);
  return out;
}
// A free-form stunt typed by the player. Success never hands out items, HP or XP.
function improvise(s, ab, dc) {
  const out = [];
  if (s.scene === 'dead' || s.scene === 'victory') return out;
  if (!['STR','DEX','CON','INT','WIS','CHA'].includes(ab)) ab = 'WIS';
  dc = Math.min(18, Math.max(8, Math.round(Number(dc) || 12)));
  const r = check(s, ab, dc); out.push(r.line);
  if (s.combat) {
    if (r.ok) { s.combat.edge = true; out.push('Your next attack has advantage.'); }
    foeTurn(s, out);
    if (s.scene === 'dead') out.push(SCENES.dead.text);
  }
  return out;
}
const api = { CLASSES, FOES, SCENES, newGame, actions, act, improvise, mod, setRng: f => { rng = f; } };
if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
