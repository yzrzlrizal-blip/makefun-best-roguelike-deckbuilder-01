// Enemy roster. Each enemy cycles a pattern of intents; the intent is shown
// before it lands, so the player plans around it. kind: attack/defend/buff/curse.
export const ENEMIES = {
  sootimp:  { name: 'Soot Imp', art: '♟', hp: [24, 30], pattern: [
    { kind: 'attack', dmg: 6 }, { kind: 'attack', dmg: 8 }, { kind: 'defend', block: 6 }] },
  ashfang:  { name: 'Ashfang Hound', art: '♞', hp: [30, 38], pattern: [
    { kind: 'attack', dmg: 5, hits: 2 }, { kind: 'buff', strength: 2 }, { kind: 'attack', dmg: 9 }] },
  cindermoth:{ name: 'Cinder Moth', art: '✦', hp: [22, 28], pattern: [
    { kind: 'curse', weak: 1 }, { kind: 'attack', dmg: 7 }, { kind: 'attack', dmg: 7 }] },
  slagbrute:{ name: 'Slag Brute', art: '♜', hp: [52, 64], pattern: [
    { kind: 'attack', dmg: 12 }, { kind: 'defend', block: 10 }, { kind: 'attack', dmg: 15 }] },
  bellkeeper:{ name: 'Bell Keeper', art: '♝', hp: [44, 52], pattern: [
    { kind: 'buff', strength: 2 }, { kind: 'attack', dmg: 10 }, { kind: 'curse', soot: 1 }, { kind: 'attack', dmg: 12 }] },
  glasswraith:{ name: 'Glass Wraith', art: '♛', hp: [36, 44], pattern: [
    { kind: 'attack', dmg: 8 }, { kind: 'curse', vulnerable: 2 }, { kind: 'attack', dmg: 13 }] },
  kilngolem:{ name: 'Kiln Golem', art: '⬢', hp: [78, 92], elite: true, pattern: [
    { kind: 'defend', block: 14 }, { kind: 'attack', dmg: 16 }, { kind: 'buff', strength: 3 }, { kind: 'attack', dmg: 11, hits: 2 }] },
  pyrequeen:{ name: 'The Pyre Queen', art: '♕', hp: [150, 150], boss: true, pattern: [
    { kind: 'attack', dmg: 14 }, { kind: 'curse', soot: 1, weak: 1 }, { kind: 'attack', dmg: 9, hits: 3 },
    { kind: 'buff', strength: 3 }, { kind: 'defend', block: 18 }, { kind: 'attack', dmg: 22 }] },
};
export function intentLabel(intent) {
  if (!intent) return '';
  if (intent.kind === 'attack') return '⚔ Attack ' + intent.dmg + (intent.hits > 1 ? '×' + intent.hits : '');
  if (intent.kind === 'defend') return '🛡 Defend ' + intent.block;
  if (intent.kind === 'buff') return '⬆ Strength +' + intent.strength;
  const bits = [];
  if (intent.weak) bits.push('Weak ' + intent.weak);
  if (intent.vulnerable) bits.push('Vulnerable ' + intent.vulnerable);
  if (intent.soot) bits.push('Soot curse');
  return '✧ ' + bits.join(' · ');
}
export function encounterFor(rng, floor, kind) {
  if (kind === 'boss') return ['pyrequeen'];
  if (kind === 'elite') return ['kilngolem'];
  const pool = floor <= 3 ? ['sootimp', 'cindermoth', 'ashfang']
    : floor <= 7 ? ['ashfang', 'slagbrute', 'cindermoth', 'glasswraith']
    : ['slagbrute', 'bellkeeper', 'glasswraith', 'ashfang'];
  const count = floor <= 2 ? 1 : (rng() < 0.55 ? 2 : 1);
  const out = [];
  for (let i = 0; i < count; i++) out.push(pool[Math.floor(rng() * pool.length)]);
  if (floor >= 9 && rng() < 0.4) out.push('cindermoth');
  return out;
}
