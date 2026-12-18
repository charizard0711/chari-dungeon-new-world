import assert from 'node:assert/strict';
import { ADVENTURE_AREAS, ADVENTURE_CONFIG, adventureBlocked, mazeStageGround } from '../src/online/adventure/layout';
import { ruinsLineOfSight, enemyVisible, partyCanSee, partySightRadius } from '../src/online/adventure/visibility';

const entry = ADVENTURE_AREAS.find(area => area.id === 'entry');
assert.ok(entry, 'the floor-one entrance room is configured');

const player = { x: entry.sx, y: entry.sy, character_id: 'player' };
const wall = (x: number, y: number) => !mazeStageGround(false, x, y);
const radius = partySightRadius({});
assert.equal(radius, Infinity, 'the viewport determines ordinary sight range');
assert.ok(player.y - entry.y > 5, 'the entrance spans farther than the old sight limit');
for (let y = entry.y; y < entry.y + entry.h; y++) {
  for (let x = entry.x; x < entry.x + entry.w; x++) {
    assert.ok(!wall(x, y), `entrance floor at ${x},${y}`);
    assert.ok(partyCanSee(x, y, [player], radius, wall), `the open entrance is visible at ${x},${y}`);
  }
}

const northWall = { x: player.x, y: entry.y - 1 };
const passage = { x: player.x, y: 55 };
assert.ok(wall(northWall.x, northWall.y), 'there is a wall beyond the north edge of the entrance');
assert.ok(!wall(passage.x, passage.y), 'a passage lies beyond the wall');
assert.ok(partyCanSee(northWall.x, northWall.y, [player], radius, wall), 'the wall surface itself is visible');
assert.ok(!partyCanSee(passage.x, passage.y, [player], radius, wall), 'ordinary sight stops at the wall');

assert.ok(!partyCanSee(passage.x, passage.y, [player], radius, wall, {}, ruinsLineOfSight), 'open ruins sight stops at the north wall');
const scout = { x: passage.x - 1, y: passage.y, character_id: 'scout' };
assert.ok(!wall(scout.x, scout.y), 'the scout is in the passage');
assert.ok(partyCanSee(passage.x, passage.y, [player, scout], radius, wall), 'an ally contributes their view');

const lantern = { lightTurns: { player: 5 } };
assert.ok(partyCanSee(passage.x, passage.y, [player], radius, wall, lantern), 'lantern light reveals the passage');
assert.ok(enemyVisible(true, [player], lantern), 'lantern light reveals transparent enemies');
assert.ok(!enemyVisible(true, [player], { lightTurns: { player: 0 } }), 'transparent enemies stay hidden after the light expires');
console.log('PASS: viewport-range entrance sight, visible wall surfaces, hidden passages, shared ally and lantern sight.');

if (ADVENTURE_AREAS.some(area => area.id === 'coop')) {
const bridge = ADVENTURE_CONFIG.cooperative.bridge;
const keys = ['amber', 'violet'];
const raised = { keys, bridge: { phase: 'up' } };
for (let x = bridge.x; x < bridge.x + bridge.w; x++) {
  for (let y = bridge.y; y < bridge.y + bridge.h; y++) {
    assert.ok(adventureBlocked(x, y, { keys, bridge: { phase: 'down' } }), `lowered bridge blocks ${x},${y}`);
    assert.ok(!adventureBlocked(x, y, raised), `raised bridge opens ${x},${y}`);
  }
  assert.ok(adventureBlocked(x, bridge.y - 1, raised), `north wall stays closed beside the bridge at x=${x}`);
  assert.ok(adventureBlocked(x, bridge.y + bridge.h, raised), `south wall stays closed beside the bridge at x=${x}`);
}
console.log('PASS: first-floor cooperative bridge opens only when raised and preserves its side walls.');
}
