// Combat engine: turns, energy, piles, statuses and enemy intents.
// Pure state transitions — render.js draws whatever this leaves behind,
// and `events` collects floating numbers / sounds for the view to replay.
import { CARDS, STARTER_DECK, cardDef, makeCard } from './cards.js';
import { ENEMIES, encounterFor } from './enemies.js';
import { buildMap } from './map.js';
import { makeRng, randInt, shuffle } from './rng.js';

export function createRun(seed) {
  const rng = makeRng(seed);
  return {
    seed, rng, screen: 'map', floor: 0, currentNode: null,
    map: buildMap(rng),
    hp: 72, maxHp: 72, gold: 99,
    deck: STARTER_DECK.map((id) => makeCard(id)),
    relics: [], potions: ['Ember Draught'],
    kills: 0, turns: 0, cardsPlayed: 0, log: 'Choose a room to begin the climb.',
    combat: null, reward: null, shop: null, event: null, over: null,
  };
}

export function startCombat(state, kind) {
  const ids = encounterFor(state.rng, state.floor, kind);
  const enemies = ids.map((id, i) => {
    const def = ENEMIES[id];
    const hp = randInt(state.rng, def.hp[0], def.hp[1]) + (kind === 'battle' ? state.floor * 1 : 0);
    return { id, key: id + i, name: def.name, art: def.art, elite: !!def.elite, boss: !!def.boss,
             hp, maxHp: hp, block: 0, strength: 0, vulnerable: 0, weak: 0, ember: 0,
             pattern: def.pattern, step: randInt(state.rng, 0, def.pattern.length - 1), intent: null };
  });
  for (const e of enemies) e.intent = e.pattern[e.step % e.pattern.length];
  state.combat = {
    kind, enemies, turn: 0, energy: 0, maxEnergy: 3,
    drawPile: shuffle(state.rng, state.deck.map((c) => ({ ...c }))),
    hand: [], discard: [], exhaust: [],
    block: state.relics.includes('brasskey') ? 6 : 0,
    strength: state.relics.includes('warbanner') ? 1 : 0,
    thorns: 0, furnace: 0, regen: 0, weak: 0, vulnerable: 0,
    firstAttackBonus: state.relics.includes('whetstone') ? 4 : 0,
    selected: 0, events: [],
  };
  state.screen = 'combat';
  beginTurn(state);
  state.log = kind === 'boss' ? 'The Pyre Queen rises from her throne of coals!'
    : kind === 'elite' ? 'An elite blocks the way — a relic glints behind it.'
    : 'Enemies approach. Read their intents, then strike.';
}

function emit(state, ev) { state.combat.events.push(ev); }

export function drawCards(state, n) {
  const c = state.combat;
  for (let i = 0; i < n; i++) {
    if (!c.drawPile.length) {
      if (!c.discard.length) return;
      c.drawPile = shuffle(state.rng, c.discard);
      c.discard = [];
    }
    if (c.hand.length < 10) c.hand.push(c.drawPile.pop());
    else c.discard.push(c.drawPile.pop());
  }
}

export function beginTurn(state) {
  const c = state.combat;
  c.turn += 1; state.turns += 1;
  if (c.turn > 1) c.block = 0;
  c.energy = c.maxEnergy;
  if (c.regen) heal(state, c.regen);
  if (c.furnace) for (const e of alive(c)) { e.ember += c.furnace; }
  drawCards(state, 5 + (c.turn === 1 && state.relics.includes('deeppockets') ? 1 : 0));
  emit(state, { sfx: 'draw' });
}

export function alive(c) { return c.enemies.filter((e) => e.hp > 0); }
export function heal(state, n) {
  const before = state.hp;
  state.hp = Math.min(state.maxHp, state.hp + n);
  if (state.combat && state.hp > before) emit(state, { float: 'hero', text: '+' + (state.hp - before), cls: 'heal' });
}

function damageEnemy(state, enemy, raw) {
  const c = state.combat;
  let dmg = raw;
  if (enemy.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked; dmg -= blocked;
  enemy.hp -= dmg;
  emit(state, { float: enemy.key, text: dmg > 0 ? '-' + dmg : 'Blocked', cls: dmg > 0 ? 'hurt' : 'blockn', hit: enemy.key, sfx: 'hit' });
  if (enemy.hp <= 0) { state.kills += 1; state.log = enemy.name + ' crumbles to ash.'; }
  return dmg;
}

function damageHero(state, raw) {
  const c = state.combat;
  let dmg = raw;
  if (c.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(c.block, dmg);
  c.block -= blocked; dmg -= blocked;
  state.hp -= dmg;
  emit(state, { float: 'hero', text: dmg > 0 ? '-' + dmg : 'Blocked', cls: dmg > 0 ? 'hurt' : 'blockn', hit: 'hero', sfx: dmg > 0 ? 'hurt' : 'block' });
  if (state.hp <= 0) { state.hp = 0; state.over = 'lose'; state.screen = 'over'; }
}

export function canPlay(state, instance) {
  const def = cardDef(instance);
  return !def.fx.unplayable && def.cost <= state.combat.energy && state.screen === 'combat';
}

export function playCard(state, handIndex) {
  const c = state.combat;
  const instance = c.hand[handIndex];
  if (!instance || !canPlay(state, instance)) return false;
  const def = cardDef(instance);
  const fx = def.fx;
  c.energy -= def.cost;
  c.hand.splice(handIndex, 1);
  state.cardsPlayed += 1;
  emit(state, { sfx: 'play' });
  const targets = fx.all ? alive(c)
    : [alive(c)[Math.min(c.selected, alive(c).length - 1)]].filter(Boolean);
  if (fx.dmg || fx.dmgPerEmber) {
    for (const enemy of targets) {
      const hits = fx.hits || 1;
      for (let h = 0; h < hits; h++) {
        let base = fx.dmgPerEmber ? fx.dmgPerEmber * enemy.ember : fx.dmg;
        base += c.strength + c.firstAttackBonus;
        c.firstAttackBonus = 0;
        damageEnemy(state, enemy, Math.max(0, base));
      }
    }
  }
  if (fx.detonate) for (const e of alive(c)) if (e.ember) { damageEnemy(state, e, e.ember * 2); e.ember = 0; }
  for (const enemy of targets) {
    if (fx.ember) enemy.ember += fx.ember;
    if (fx.vulnerable) enemy.vulnerable += fx.vulnerable;
    if (fx.weak) enemy.weak += fx.weak;
  }
  if (fx.block) { c.block += fx.block; emit(state, { float: 'hero', text: '+' + fx.block + ' Block', cls: 'blockn', sfx: 'block' }); }
  if (fx.blockIntent) {
    const strongest = Math.max(0, ...alive(c).map((e) => e.intent && e.intent.kind === 'attack' ? e.intent.dmg * (e.intent.hits || 1) : 0));
    c.block += strongest;
    emit(state, { float: 'hero', text: '+' + strongest + ' Block', cls: 'blockn', sfx: 'block' });
  }
  if (fx.energy) c.energy += fx.energy;
  if (fx.heal) heal(state, fx.heal);
  if (fx.strength) c.strength += fx.strength;
  if (fx.thorns) c.thorns += fx.thorns;
  if (fx.furnace) c.furnace += fx.furnace;
  if (fx.regen) c.regen += fx.regen;
  if (fx.maxEnergy) { c.maxEnergy += fx.maxEnergy; c.energy += fx.maxEnergy; }
  if (def.type === 'power' || fx.exhaust) c.exhaust.push(instance); else c.discard.push(instance);
  if (fx.draw) drawCards(state, fx.draw);
  state.log = 'Played ' + def.name + '.';
  if (!alive(c).length) winCombat(state);
  return true;
}

export function endTurn(state) {
  const c = state.combat;
  if (!c || state.screen !== 'combat') return;
  c.discard.push(...c.hand);
  c.hand = [];
  for (const enemy of alive(c)) {
    enemy.block = 0;
    if (enemy.ember > 0) { damageEnemy(state, enemy, enemy.ember); enemy.ember -= 1; }
    if (enemy.hp <= 0) continue;
    const intent = enemy.intent;
    if (intent.kind === 'attack') {
      const hits = intent.hits || 1;
      for (let h = 0; h < hits && state.hp > 0; h++) {
        let dmg = intent.dmg + enemy.strength;
        if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
        damageHero(state, Math.max(0, dmg));
        if (c.thorns) damageEnemy(state, enemy, c.thorns);
      }
    } else if (intent.kind === 'defend') enemy.block += intent.block;
    else if (intent.kind === 'buff') enemy.strength += intent.strength;
    else if (intent.kind === 'curse') {
      if (intent.weak) c.weak += intent.weak;
      if (intent.vulnerable) c.vulnerable += intent.vulnerable;
      if (intent.soot) { c.discard.push(makeCard('curse')); state.log = 'Soot clogs your deck!'; }
    }
    enemy.step += 1;
    enemy.intent = enemy.pattern[enemy.step % enemy.pattern.length];
    if (enemy.vulnerable > 0) enemy.vulnerable -= 1;
    if (enemy.weak > 0) enemy.weak -= 1;
  }
  if (c.weak > 0) c.weak -= 1;
  if (c.vulnerable > 0) c.vulnerable -= 1;
  if (state.screen !== 'combat') return;
  if (!alive(c).length) { winCombat(state); return; }
  c.selected = 0;
  beginTurn(state);
  emit(state, { sfx: 'turn' });
  state.log = 'Turn ' + c.turn + ' — your move.';
}

function winCombat(state) {
  const c = state.combat;
  if (state.relics.includes('emberheart')) heal(state, 3);
  let gold = c.kind === 'boss' ? 0 : randInt(state.rng, 14, 26) + state.floor * 2 + (c.kind === 'elite' ? 30 : 0);
  if (state.relics.includes('coinpurse')) gold = Math.floor(gold * 1.25);
  state.gold += gold;
  state.reward = { gold, kind: c.kind };
  state.combat = null;
  if (c.kind === 'boss') { state.over = 'win'; state.screen = 'over'; return; }
  state.screen = 'reward';
}

export function usePotion(state) {
  if (!state.potions.length || state.screen !== 'combat') return;
  state.potions.pop();
  for (const e of alive(state.combat)) { e.ember += 6; damageEnemy(state, e, 6); }
  state.log = 'Ember Draught shatters — everything burns.';
  if (!alive(state.combat).length) winCombat(state);
}
export { CARDS };
