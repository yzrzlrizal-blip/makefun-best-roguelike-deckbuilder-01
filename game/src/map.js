// The atlas: 11 floors of branching rooms ending at the Pyre Queen.
// Node kinds: battle, elite, rest, shop, event, boss. Edges only go upward.
import { pick, randInt } from './rng.js';

export const NODE_ART = { battle: '⚔', elite: '♜', rest: '☾', shop: '◉', event: '？', boss: '♕' };
export const NODE_LABEL = { battle: 'Battle', elite: 'Elite', rest: 'Rest', shop: 'Shop', event: 'Mystery', boss: 'THE PYRE QUEEN' };

export function buildMap(rng) {
  const floors = [];
  const FLOORS = 11;
  for (let f = 0; f < FLOORS; f++) {
    const width = f === 0 ? 3 : randInt(rng, 2, 4);
    const row = [];
    for (let i = 0; i < width; i++) {
      let kind = 'battle';
      const roll = rng();
      if (f >= 3 && roll < 0.14) kind = 'elite';
      else if (f >= 2 && roll < 0.30) kind = 'event';
      else if (f >= 2 && roll < 0.42) kind = 'shop';
      else if (f >= 3 && roll < 0.56) kind = 'rest';
      if (f === FLOORS - 2) kind = i % 2 ? 'rest' : 'shop'; // a breather before the boss
      row.push({ id: f + '-' + i, floor: f, index: i, kind, x: (i + 1) / (width + 1), next: [], done: false });
    }
    floors.push(row);
  }
  const boss = { id: 'boss', floor: FLOORS, index: 0, kind: 'boss', x: 0.5, next: [], done: false };
  floors.push([boss]);
  for (let f = 0; f < floors.length - 1; f++) {
    for (const node of floors[f]) {
      const above = floors[f + 1];
      const near = above.filter((n) => Math.abs(n.x - node.x) < 0.45);
      const targets = near.length ? near : [pick(rng, above)];
      node.next = [...new Set(targets.map((n) => n.id))];
    }
    // guarantee every node above is reachable from somewhere below
    for (const up of floors[f + 1]) {
      if (!floors[f].some((n) => n.next.includes(up.id))) {
        const below = floors[f].reduce((a, b) => (Math.abs(b.x - up.x) < Math.abs(a.x - up.x) ? b : a));
        below.next.push(up.id);
      }
    }
  }
  return { floors, bossId: 'boss', totalFloors: FLOORS + 1 };
}
export function nodeById(map, id) {
  for (const row of map.floors) for (const n of row) if (n.id === id) return n;
  return null;
}
export function openNodes(map, currentId) {
  if (!currentId) return map.floors[0].map((n) => n.id);
  const cur = nodeById(map, currentId);
  return cur ? cur.next.slice() : [];
}
