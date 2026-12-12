// Rendering: every screen is built from state as DOM, so cards and intents
// stay crisp and legible at any window size. Actions come from main.js.
import { RELICS, cardDef } from './cards.js';
import { intentLabel } from './enemies.js';
import { NODE_ART, NODE_LABEL, nodeById, openNodes } from './map.js';
import { alive, canPlay } from './combat.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

export function cardHtml(instance, opts = {}) {
  const def = cardDef(instance);
  const cls = ['card', def.type, def.rarity === 'rare' ? 'rare' : '', opts.unplayable ? 'unplayable' : ''].join(' ');
  return `<button class="${cls}" data-action="${opts.action || ''}" data-arg="${opts.arg ?? ''}" title="${esc(def.name)}">
    <span class="cost">${def.cost}</span>
    <div class="art">${def.art}</div>
    <div class="cname">${esc(def.name)}</div>
    <div class="ctype">${def.type} · ${def.rarity}</div>
    <div class="ctext">${esc(def.text)}</div>
    ${opts.key ? `<span class="key">${opts.key}</span>` : ''}
  </button>`;
}

function topbar(state, actions) {
  const relics = state.relics.map((id) =>
    `<span class="relic" title="${esc(RELICS[id].text)}">${RELICS[id].art} ${esc(RELICS[id].name)}</span>`).join(' ');
  return `<div class="topbar">
    <span class="brand">EMBERFALL ATLAS</span>
    <span class="stat">♥ HP <b>${state.hp}/${state.maxHp}</b></span>
    <span class="stat">◉ Gold <b>${state.gold}</b></span>
    <span class="stat">Floor <b>${Math.min(state.floor + 1, state.map.totalFloors)}/${state.map.totalFloors}</b></span>
    <span class="stat">Deck <b>${state.deck.length} cards</b></span>
    ${relics}
    <span class="spacer"></span>
    <button class="ghostbtn" data-action="deck">View Deck</button>
    <button class="ghostbtn" data-action="mute">${actions.muted ? 'Sound: Off' : 'Sound: On'}</button>
  </div>`;
}

export function renderTitle(app, seed) {
  app.innerHTML = `<div class="screen">
    <div><h1 class="title">EMBERFALL ATLAS</h1>
    <p class="subtitle">A roguelike deckbuilder — climb the burning atlas, draft your deck, dethrone the Pyre Queen.</p></div>
    <div class="howto">
      <b>How to play:</b> pick a room on the map, then fight with cards. You have <b>3 Energy</b> each turn —
      click a card (or press <b>1–9</b>) to play it, click an enemy to target it, press <b>E</b> to end your turn.
      Enemies telegraph their <b>intent</b> above their heads: block the big hits, punish the rest.
      <b>Ember</b> burns at the end of the enemy turn, <b>Vulnerable</b> foes take +50% damage,
      <b>Weak</b> foes hit softer. Win fights to draft new cards, rest to heal or upgrade,
      and reach the top floor to face <b>The Pyre Queen</b>. Death ends the run — every seed climbs differently.
    </div>
    <button class="bigbtn" data-action="start">Begin the Climb</button>
    <p class="subtitle">Seed ${seed} · keyboard + mouse · works offline</p>
  </div>`;
}

export function renderMap(app, state, actions) {
  const open = openNodes(state.map, state.currentNode);
  const rows = state.map.floors;
  const y = (floor) => 94 - (floor / (rows.length - 1)) * 88;
  let lines = '';
  for (const row of rows) for (const node of row) for (const nextId of node.next) {
    const to = nodeById(state.map, nextId);
    const lit = state.currentNode === node.id && open.includes(nextId);
    lines += `<line x1="${node.x * 100}" y1="${y(node.floor)}" x2="${to.x * 100}" y2="${y(to.floor)}"
      stroke="${lit ? '#ffc857' : '#6b4a2f'}" stroke-width="${lit ? 0.55 : 0.3}" stroke-dasharray="1.2 0.8" opacity="0.85"/>`;
  }
  let nodes = '';
  for (const row of rows) for (const node of row) {
    const isOpen = open.includes(node.id);
    const cls = ['node', node.kind, isOpen ? 'open' : '', node.done ? 'done' : ''].join(' ');
    nodes += `<button class="${cls}" style="left:${node.x * 100}%;top:${y(node.floor)}%"
      data-action="${isOpen ? 'node' : ''}" data-arg="${node.id}" title="${NODE_LABEL[node.kind]}">
      ${NODE_ART[node.kind]}<small>${NODE_LABEL[node.kind]}</small></button>`;
  }
  app.innerHTML = topbar(state, actions) + `
    <div class="maphead"><h2>The Burning Atlas</h2>
    <p>${esc(state.log)} Glowing rooms are reachable — ⚔ battle · ♜ elite (relic) · ☾ rest · ◉ shop · ？ mystery · ♕ boss.</p></div>
    <div class="mapwrap"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>${nodes}</div>`;
}

function chipsFor(fighter, isHero, state) {
  const chips = [];
  if (fighter.block > 0) chips.push(`<span class="chip block">🛡 Block ${fighter.block}</span>`);
  if (fighter.strength) chips.push(`<span class="chip good">⬆ Strength ${fighter.strength}</span>`);
  if (fighter.ember) chips.push(`<span class="chip bad">♨ Ember ${fighter.ember}</span>`);
  if (fighter.vulnerable) chips.push(`<span class="chip bad">◎ Vulnerable ${fighter.vulnerable}</span>`);
  if (fighter.weak) chips.push(`<span class="chip bad">≋ Weak ${fighter.weak}</span>`);
  if (isHero && fighter.thorns) chips.push(`<span class="chip good">✿ Thorns ${fighter.thorns}</span>`);
  if (isHero && fighter.furnace) chips.push(`<span class="chip good">♥ Furnace ${fighter.furnace}</span>`);
  return `<div class="chips">${chips.join('')}</div>`;
}

export function renderCombat(app, state, actions) {
  const c = state.combat;
  const foes = alive(c);
  const enemyHtml = c.enemies.map((e) => {
    const idx = foes.indexOf(e);
    const intentCls = e.intent ? e.intent.kind : '';
    return `<div class="fighter ${e.elite ? 'elite' : ''} ${e.boss ? 'boss' : ''} ${e.hp <= 0 ? 'dead' : 'targetable'} ${idx === c.selected && e.hp > 0 ? 'selected' : ''}"
        data-action="${e.hp > 0 ? 'target' : ''}" data-arg="${idx}" data-fighter="${e.key}">
      ${e.hp > 0 ? `<div class="intent ${intentCls}">${esc(intentLabel(e.intent))}</div>` : '<div class="intent defend">Ashes</div>'}
      <div class="body">${e.art}</div>
      <div class="name">${esc(e.name)}</div>
      <div class="hpbar"><i style="width:${Math.max(0, (e.hp / e.maxHp) * 100)}%"></i><span>${Math.max(0, e.hp)} / ${e.maxHp} HP</span></div>
      ${chipsFor(e, false, state)}
    </div>`;
  }).join('');
  const hand = c.hand.map((card, i) =>
    cardHtml(card, { action: 'card', arg: i, key: i + 1, unplayable: !canPlay(state, card) })).join('');
  app.innerHTML = topbar(state, actions) + `
    <div class="arena">
      <div class="fighter hero" data-fighter="hero">
        <div class="intent defend">Turn ${c.turn}</div>
        <div class="body">♘</div>
        <div class="name">The Cartographer</div>
        <div class="hpbar"><i style="width:${(state.hp / state.maxHp) * 100}%"></i><span>${state.hp} / ${state.maxHp} HP</span></div>
        ${chipsFor(c, true, state)}
      </div>
      <div style="display:flex;gap:34px;align-items:flex-end">${enemyHtml}</div>
    </div>
    <div class="logline">${esc(state.log)}</div>
    <div class="handzone"><div class="handrow">
      <div class="pile"><div class="stack">▦</div>Draw pile<br>${c.drawPile.length}</div>
      <div class="energy"><div class="orb">${c.energy}/${c.maxEnergy}</div><small>ENERGY</small>
        ${state.potions.length ? `<div><button class="ghostbtn" data-action="potion" title="Deal 6 to ALL and apply 6 Ember">⚗ Ember Draught ×${state.potions.length}</button></div>` : ''}</div>
      <div class="hand">${hand || '<p class="subtitle">No cards in hand — end your turn.</p>'}</div>
      <div class="pile"><div class="stack">♺</div>Discard<br>${c.discard.length}</div>
      <button class="endturn" data-action="endturn">End Turn<br><small>(E)</small></button>
    </div></div>`;
  replayEvents(app, state, actions);
}

function replayEvents(app, state, actions) {
  const c = state.combat;
  if (!c) return;
  for (const ev of c.events.splice(0)) {
    if (ev.sfx && actions.sfx[ev.sfx]) actions.sfx[ev.sfx]();
    const el = ev.float && app.querySelector(`[data-fighter="${ev.float}"]`);
    if (el && ev.text) {
      const span = document.createElement('div');
      span.className = 'floatnum ' + (ev.cls || '');
      span.textContent = ev.text;
      el.appendChild(span);
      setTimeout(() => span.remove(), 1050);
    }
    const hitEl = ev.hit && app.querySelector(`[data-fighter="${ev.hit}"]`);
    if (hitEl) { hitEl.classList.add('hit'); setTimeout(() => hitEl.classList.remove('hit'), 340); }
  }
}

export function renderReward(app, state, actions, choices) {
  app.innerHTML = topbar(state, actions) + `<div class="screen">
    <div class="panelbox"><h2>Victory!</h2>
    <p>+${state.reward.gold} gold. ${state.reward.kind === 'elite' ? 'The elite dropped a relic — and choose a card for your deck:' : 'Choose a card to add to your deck:'}</p></div>
    <div class="choices">${choices.map((card, i) => cardHtml(card, { action: 'reward', arg: i })).join('')}</div>
    <button class="ghostbtn" data-action="skipreward">Skip — keep the deck lean</button>
  </div>`;
}

export function renderShop(app, state, actions, stock) {
  app.innerHTML = topbar(state, actions) + `<div class="screen">
    <div class="panelbox"><h2>The Ash Peddler</h2><p>“Cards, relics, and one careful removal. Gold talks, Cartographer.” You have ◉ ${state.gold}.</p></div>
    <div class="choices">${stock.cards.map((item, i) =>
      `<div>${cardHtml(item.card, { action: 'buycard', arg: i })}<div class="price">◉ ${item.price}</div></div>`).join('')}
    </div>
    <div style="display:flex;gap:14px;flex-wrap:wrap;justify-content:center">
      ${stock.relic ? `<button class="ghostbtn" data-action="buyrelic">${RELICS[stock.relic.id].art} ${esc(RELICS[stock.relic.id].name)} — ${esc(RELICS[stock.relic.id].text)} · ◉ ${stock.relic.price}</button>` : ''}
      <button class="ghostbtn" data-action="removecard">Remove a card from your deck · ◉ 75</button>
      <button class="bigbtn" data-action="leaveshop">Leave</button>
    </div>
  </div>`;
}

export function renderRest(app, state, actions, upgrading) {
  const body = upgrading
    ? `<div class="panelbox"><h2>Upgrade a card</h2><p>Sharpen one card for the rest of the run.</p></div>
       <div class="decklist">${state.deck.map((card, i) => card.up ? '' : cardHtml(card, { action: 'upgradecard', arg: i })).join('')}</div>
       <button class="ghostbtn" data-action="restback">Back</button>`
    : `<div class="panelbox"><h2>A Quiet Hearth</h2><p>The atlas smoulders gently here. Rest, or hone your deck?</p>
       <button class="choicebtn" data-action="heal">☾ Rest — heal ${Math.floor(state.maxHp * 0.3)} HP (now ${state.hp}/${state.maxHp})</button>
       <button class="choicebtn" data-action="upgrade">⚒ Upgrade — improve one card forever</button></div>`;
  app.innerHTML = topbar(state, actions) + `<div class="screen">${body}</div>`;
}

export function renderEvent(app, state, actions, event) {
  app.innerHTML = topbar(state, actions) + `<div class="screen">
    <div class="panelbox"><h2>${esc(event.title)}</h2><p>${esc(event.text)}</p>
    ${event.options.map((opt, i) => `<button class="choicebtn" data-action="event" data-arg="${i}">${esc(opt.label)}</button>`).join('')}
    </div></div>`;
}

export function renderDeck(app, state, actions) {
  app.innerHTML = topbar(state, actions) + `<div class="screen">
    <div class="panelbox"><h2>Your Deck — ${state.deck.length} cards</h2>
    <p>Drawn five at a time; when the draw pile empties, the discard shuffles back in.</p></div>
    <div class="decklist">${state.deck.map((card) => cardHtml(card)).join('')}</div>
    <button class="bigbtn" data-action="back">Back</button></div>`;
}

export function renderOver(app, state, actions) {
  const won = state.over === 'win';
  app.innerHTML = `<div class="screen">
    <h1 class="title">${won ? 'THE ATLAS IS YOURS' : 'ASHES TO ASHES'}</h1>
    <p class="subtitle">${won
      ? 'The Pyre Queen bows, and the burning atlas folds itself into your pack. Run complete!'
      : 'The Cartographer falls on floor ' + (state.floor + 1) + '. The atlas reshuffles itself for the next climb.'}</p>
    <div class="panelbox"><p>
      Floors climbed <b>${state.floor + 1}</b> · Enemies felled <b>${state.kills}</b> ·
      Cards played <b>${state.cardsPlayed}</b> · Turns <b>${state.turns}</b> ·
      Deck <b>${state.deck.length} cards</b> · Relics <b>${state.relics.length}</b> · Seed <b>${state.seed}</b>
    </p></div>
    <button class="bigbtn" data-action="restart">Climb Again (new seed)</button>
  </div>`;
}
