import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const plan = JSON.parse(await readFile(new URL('../src/online/adventure/floor6-sakura.json', import.meta.url), 'utf8'));
const { rows, width, height, spawn, arena, gate, bossPad, boss, crests, props, effectPanels, enemies } = plan;
const neighbors = ({ x, y }) => [{ x: x - 1, y }, { x: x + 1, y }, { x, y: y - 1 }, { x, y: y + 1 }];
const cell = ({ x, y }) => y * width + x;
const tile = ({ x, y }) => rows[y]?.[x];
const inRect = (point, rect) => rect.x <= point.x && point.x < rect.x + rect.w && rect.y <= point.y && point.y < rect.y + rect.h;
const blockedProps = new Set(props.filter(prop => ['portal', 'chest', 'stairs'].includes(prop.kind)).map(cell));

function reachable(start, { open = false, bridge = true } = {}) {
  const distance = new Map([[cell(start), 0]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const point = queue[i];
    for (const next of neighbors(point)) {
      const key = cell(next);
      const surface = tile(next);
      const traversable = surface === '.' || surface === 'A' || surface === 'B' && bridge || surface === 'R' && open;
      if (!traversable || blockedProps.has(key) || distance.has(key)) continue;
      distance.set(key, distance.get(cell(point)) + 1);
      queue.push(next);
    }
  }
  return distance;
}

assert.equal(rows.length, height);
assert.ok(rows.every(row => row.length === width && /^[M#.WBAR]+$/.test(row)), 'all coordinates use supported terrain');
assert.equal(tile(spawn), '.');
assert.deepEqual(crests.map(crest => crest.order), [1, 2, 3]);
assert.equal(tile(crests[1]), 'B');

const outside = reachable(spawn);
for (const crest of crests) assert.ok(outside.has(cell(crest)), 'each crest is reachable before the boss door opens');
assert.ok(!outside.has(cell(bossPad)) && !outside.has(cell(boss)), 'the gate is the only route to the arena');
assert.ok(!reachable(spawn, { bridge: false }).has(cell(crests[2])), 'the bridge is the only route across the pond');

const inside = reachable(spawn, { open: true });
assert.ok(inside.has(cell(bossPad)) && inside.has(cell(boss)), 'the opened gate admits players to the boss');
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const point = { x, y };
    const surface = tile(point);
    assert.equal(surface === 'R', inRect(point, gate));
    if (!['.', 'A', 'B', 'R'].includes(surface)) continue;
    assert.ok(!neighbors(point).some(next => !tile(next) || tile(next) === 'M'), 'a wall or water separates each path from the void');
    if (!blockedProps.has(cell(point))) assert.ok(inside.has(cell(point)), `walkable island at ${x},${y}`);
  }
}

const chest = props.find(prop => prop.id === 'sakura_chest_deadend');
const approaches = neighbors(chest).filter(point => outside.has(cell(point)));
assert.equal(approaches.length, 1, 'the optional chest is at the end of its branch');
for (const prop of props.filter(prop => blockedProps.has(cell(prop)))) {
  assert.ok(neighbors(prop).some(point => inside.has(cell(point))), `${prop.id} must be usable from an adjacent cell`);
}

const support = effectPanels.filter(panel => inRect(panel, arena));
assert.deepEqual(support.map(panel => panel.kind).sort(), ['attack_up', 'defense_up', 'heal', 'speed_up']);
for (const panel of effectPanels) assert.ok(inside.has(cell(panel)), `${panel.id} is reachable`);

const occupied = new Set([...props, ...effectPanels].map(cell));
assert.deepEqual([...new Set(enemies.map(enemy => enemy.key))].sort(), ['sakura_fox', 'sakura_lantern', 'sakura_samurai']);
for (const enemy of enemies) {
  assert.ok(outside.has(cell(enemy)) && !inRect(enemy, arena), `${enemy.id} has a reachable regular-floor spawn`);
  assert.ok(!occupied.has(cell(enemy)), `${enemy.id} would overlap another enemy or interaction`);
  occupied.add(cell(enemy));
}
console.log('PASS sakura maze: crests, bridge and gate topology, dead-end rewards, support panels and unique enemy starts');
