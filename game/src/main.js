// Emberfall Atlas — boot, input and the run loop between rooms.
// Screens: title → map → combat / shop / rest / event → reward → map … → boss.
import { REWARD_POOL, RELICS, cardDef, makeCard } from './cards.js';
import { createRun, endTurn, heal, playCard, startCombat, usePotion } from './combat.js';
import { nodeById } from './map.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { sample } from './rng.js';
import * as view from './render.js';

const app = document.getElementById('app');
const toast = document.getElementById('toast');
const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed')) || Math.floor(Math.random() * 900000 + 100000);
let state = null;
let rewardChoices = [];
let shopStock = null;
let currentEvent = null;
let upgrading = false;
let removing = false;
let returnScreen = 'map';

const actions = { sfx, get muted() { return isMuted(); } };

function showToast(text) {
  toast.textContent = text;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 1800);
}

function draw() {
  if (!state) return view.renderTitle(app, seed);
  if (state.screen === 'map') view.renderMap(app, state, actions);
  else if (state.screen === 'combat') view.renderCombat(app, state, actions);
  else if (state.screen === 'reward') view.renderReward(app, state, actions, rewardChoices);
  else if (state.screen === 'shop') view.renderShop(app, state, actions, shopStock);
  else if (state.screen === 'rest') view.renderRest(app, state, actions, upgrading);
  else if (state.screen === 'event') view.renderEvent(app, state, actions, currentEvent);
  else if (state.screen === 'deck') view.renderDeck(app, state, actions);
  else if (state.screen === 'over') view.renderOver(app, state, actions);
}

function draftChoices(n) {
  const weighted = [];
  for (const id of REWARD_POOL) {
    const rarity = cardDef(makeCard(id)).rarity;
    const copies = rarity === 'rare' ? 1 : rarity === 'uncommon' ? 3 : 6;
    for (let i = 0; i < copies; i++) weighted.push(id);
  }
  const ids = [];
  while (ids.length < n) {
    const id = weighted[Math.floor(state.rng() * weighted.length)];
    if (!ids.includes(id)) ids.push(id);
  }
  return ids.map((id) => makeCard(id));
}

function grantRelic() {
  const unowned = Object.keys(RELICS).filter((id) => !state.relics.includes(id));
  if (!unowned.length) { state.gold += 60; return '+60 gold (relic shelf empty)'; }
  const id = unowned[Math.floor(state.rng() * unowned.length)];
  state.relics.push(id);
  return RELICS[id].art + ' ' + RELICS[id].name + ' — ' + RELICS[id].text;
}

function enterNode(id) {
  const node = nodeById(state.map, id);
  if (!node) return;
  state.currentNode = id;
  state.floor = node.floor;
  node.done = true;
  upgrading = false; removing = false;
  if (node.kind === 'battle' || node.kind === 'elite' || node.kind === 'boss') {
    startCombat(state, node.kind);
  } else if (node.kind === 'rest') {
    state.screen = 'rest';
    state.log = 'A quiet hearth.';
  } else if (node.kind === 'shop') {
    const unowned = Object.keys(RELICS).filter((r) => !state.relics.includes(r));
    shopStock = {
      cards: draftChoices(3).map((card) => ({ card, price: 45 + Math.floor(state.rng() * 45) })),
      relic: unowned.length ? { id: sample(state.rng, unowned, 1)[0], price: 140 } : null,
    };
    state.screen = 'shop';
  } else if (node.kind === 'event') {
    currentEvent = rollEvent();
    state.screen = 'event';
  }
  draw();
}

function rollEvent() {
  const events = [
    { title: 'The Singing Vent', text: 'A vent hums a tune your deck seems to know. Steam curls into card shapes.',
      options: [
        { label: 'Listen closely — add a random card to your deck', run() { const c = draftChoices(1)[0]; state.deck.push(c); return 'Learned ' + cardDef(c).name + '.'; } },
        { label: 'Bottle the steam — gain an Ember Draught', run() { state.potions.push('Ember Draught'); return 'Potion gained.'; } },
        { label: 'Walk on — heal 6 HP', run() { heal(state, 6); return 'Refreshed.'; } }] },
    { title: 'A Gambler of Ash', text: '“Double or nothing, Cartographer. The coals decide.”',
      options: [
        { label: 'Bet 50 gold', run() { if (state.gold < 50) return 'Not enough gold.'; state.gold -= 50;
            if (state.rng() < 0.5) { state.gold += 110; return 'The coals favour you: +110 gold!'; } return 'The coals keep your stake.'; } },
        { label: 'Decline politely', run() { return 'The gambler shrugs and fades.'; } }] },
    { title: 'The Cracked Shrine', text: 'An old shrine to a forgotten cartographer. Offerings of blood or gold both seem welcome.',
      options: [
        { label: 'Offer blood — lose 8 HP, gain a relic', run() { state.hp = Math.max(1, state.hp - 8); return grantRelic(); } },
        { label: 'Offer 80 gold — gain a relic', run() { if (state.gold < 80) return 'Not enough gold.'; state.gold -= 80; return grantRelic(); } },
        { label: 'Leave it be', run() { return 'The shrine keeps its secrets.'; } }] },
    { title: 'A Fork of Smoke', text: 'Two smoke trails: one smells of coin, the other of medicine.',
      options: [
        { label: 'Follow the coin smoke — +70 gold, add Soot to your deck', run() { state.gold += 70; state.deck.push(makeCard('curse')); return 'Rich, but sooty.'; } },
        { label: 'Follow the medicine smoke — heal 14 HP', run() { heal(state, 14); return 'Bitter, but mending.'; } }] },
  ];
  return events[Math.floor(state.rng() * events.length)];
}

function afterReward() {
  rewardChoices = [];
  state.reward = null;
  state.screen = 'map';
  state.log = 'Victory! Choose the next room.';
  draw();
}

const handlers = {
  start() { state = createRun(seed); draw(); },
  restart() { seed = Math.floor(Math.random() * 900000 + 100000); state = createRun(seed); draw(); },
  node(arg) { enterNode(arg); },
  target(arg) { state.combat.selected = Number(arg); draw(); },
  card(arg) {
    if (!playCard(state, Number(arg))) { showToast('Not enough Energy for that card.'); return; }
    if (state.screen === 'reward') {
      if (state.reward.kind === 'elite') showToast('Relic: ' + grantRelic());
      rewardChoices = draftChoices(3);
      sfx.coin();
    }
    if (state.screen === 'over') sfx[state.over === 'win' ? 'win' : 'lose']();
    draw();
  },
  endturn() {
    endTurn(state);
    if (state.screen === 'reward') { rewardChoices = draftChoices(3); sfx.coin(); }
    if (state.screen === 'over') sfx.lose();
    draw();
  },
  potion() { usePotion(state); if (state.screen === 'reward') rewardChoices = draftChoices(3); draw(); },
  reward(arg) {
    const card = rewardChoices[Number(arg)];
    state.deck.push(card);
    showToast('Added ' + cardDef(card).name + ' to your deck.');
    afterReward();
  },
  skipreward() { afterReward(); },
  buycard(arg) {
    const item = shopStock.cards[Number(arg)];
    if (!item || state.gold < item.price) { showToast('Not enough gold.'); return; }
    state.gold -= item.price;
    state.deck.push(item.card);
    shopStock.cards.splice(Number(arg), 1);
    sfx.coin(); draw();
  },
  buyrelic() {
    if (!shopStock.relic || state.gold < shopStock.relic.price) { showToast('Not enough gold.'); return; }
    state.gold -= shopStock.relic.price;
    state.relics.push(shopStock.relic.id);
    showToast('Relic: ' + RELICS[shopStock.relic.id].name);
    shopStock.relic = null;
    sfx.coin(); draw();
  },
  removecard() {
    if (state.gold < 75) { showToast('Not enough gold.'); return; }
    removing = true;
    returnScreen = 'shop';
    state.screen = 'deck';
    showToast('Click a card to remove it (75 gold).');
    draw();
    // deck clicks are handled by the deck-card branch below
    app.querySelectorAll('.decklist .card').forEach((el, i) => {
      el.dataset.action = 'removepick'; el.dataset.arg = i;
    });
  },
  removepick(arg) {
    if (!removing) return;
    state.gold -= 75;
    const [gone] = state.deck.splice(Number(arg), 1);
    showToast('Removed ' + cardDef(gone).name + '.');
    removing = false;
    state.screen = 'shop';
    draw();
  },
  leaveshop() { state.screen = 'map'; state.log = 'The peddler waves you onward.'; draw(); },
  heal() { heal(state, Math.floor(state.maxHp * 0.3)); state.screen = 'map'; state.log = 'Rested and ready.'; draw(); },
  upgrade() { upgrading = true; draw(); },
  restback() { upgrading = false; draw(); },
  upgradecard(arg) {
    state.deck[Number(arg)].up = true;
    showToast('Upgraded ' + cardDef(state.deck[Number(arg)]).name + '.');
    upgrading = false;
    state.screen = 'map';
    state.log = 'Deck honed. Onward.';
    draw();
  },
  event(arg) {
    const result = currentEvent.options[Number(arg)].run();
    showToast(result);
    currentEvent = null;
    state.screen = 'map';
    state.log = result;
    draw();
  },
  deck() { returnScreen = state.screen; state.screen = 'deck'; draw(); },
  back() { state.screen = returnScreen === 'deck' ? 'map' : returnScreen; draw(); },
  mute() { setMuted(!isMuted()); draw(); },
};

app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || !el.dataset.action) return;
  const handler = handlers[el.dataset.action];
  if (handler) handler(el.dataset.arg);
});

document.addEventListener('keydown', (ev) => {
  if (!state) { if (ev.key === 'Enter' || ev.key === ' ') handlers.start(); return; }
  if (state.screen === 'combat') {
    if (/^[1-9]$/.test(ev.key)) handlers.card(Number(ev.key) - 1);
    else if (ev.key.toLowerCase() === 'e') handlers.endturn();
    else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      const n = state.combat.enemies.filter((e) => e.hp > 0).length;
      const d = ev.key === 'ArrowRight' ? 1 : -1;
      state.combat.selected = (state.combat.selected + d + n) % n;
      draw();
    }
  } else if (ev.key === 'Escape' && state.screen === 'deck') handlers.back();
  if (ev.key.toLowerCase() === 'd' && state.screen !== 'deck' && state.screen !== 'over') handlers.deck();
  else if (ev.key.toLowerCase() === 'd' && state.screen === 'deck') handlers.back();
});

draw();
