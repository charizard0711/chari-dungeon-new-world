import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import snow from '../src/online/adventure/floor2-snow.json';
import magma from '../src/online/adventure/floor3-magma.json';
import storm from '../src/online/adventure/floor4-storm.json';
import dark from '../src/online/adventure/floor5-dark.json';
import { CARDINAL_ROW, cardinalMob, cardinalMobFrame } from '../src/online/adventure/mobCardinalArt';

const floors = [[...snow.enemies, ...snow.bossSquad], magma.enemies, storm.enemies, dark.enemies];
const keys = new Set(floors.flatMap(floor => floor.map(enemy => enemy.key)));
for (const key of ['guardian','weaver','m_jelly','m_bat','m_ghost','m_spider','m_wisp','m_mush']) keys.add(key);
for (const key of keys) {
  const motion = cardinalMob(key);
  assert.ok(motion, key + ' has no directional animation');
  const art = readFileSync('public/' + motion.asset);
  assert.equal(art.toString('ascii', 8, 16), 'WEBPVP8X', key);
  const mid = motion.columns === 6;
  assert.equal(art.readUIntLE(24, 3) + 1, mid ? 1152 : 512, key);
  assert.equal(art.readUIntLE(27, 3) + 1, mid ? 1152 : 512, key);
  for (const direction of ['down', 'left', 'right', 'up'] as const) {
    const base = mid ? [0,6,6,12][CARDINAL_ROW[direction]] : CARDINAL_ROW[direction] * motion.columns;
    assert.equal(cardinalMobFrame(motion, direction, 0, undefined, -1), base, key + ' ' + direction);
    assert.equal(cardinalMobFrame(motion, direction, 0, .3, -1), base + 1, key + ' ' + direction);
    assert.equal(cardinalMobFrame(motion, direction, 0, .3, 140), base + (mid ? 21 : 3), key + ' ' + direction);
    assert.equal(cardinalMobFrame(motion, direction, 0, undefined, -1, .9), base + (mid ? 20 : 3), key + ' ' + direction);
  }
}
for (const floor of [snow, magma, storm, dark]) assert.equal(cardinalMob(floor.boss.key), undefined);

console.log(`PASS ${keys.size} ordinary monsters, healers and midbosses have cardinal idle, stride, attack and cast frames`);
