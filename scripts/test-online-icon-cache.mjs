import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { tsImport } from 'tsx/esm/api';

const { createIconCache, trackIconSources } = await tsImport('../src/online/iconCache.ts', import.meta.url);
const frames = new Map();
const scene = {
  events: new EventEmitter(), load: new EventEmitter(),
  registry: { get: () => [{ key: 'sword', kind: 'image', path: 'sword.webp' },
    { key: 'sheet', kind: 'spritesheet', path: 'sheet.webp' }] },
  textures: { exists: key => frames.has(key), getFrame: key => frames.get(key) },
};
const pending = [];
globalThis.HTMLImageElement = class { src = 'blob:revoked'; naturalWidth = 256; naturalHeight = 256; };
globalThis.document = { createElement(tag) {
  assert.equal(tag, 'canvas');
  return {
    getContext: () => ({ drawImage() {} }),
    toDataURL() { assert.fail('must not synchronously encode an icon'); },
    toBlob(callback) { pending.push(callback); },
  };
} };
trackIconSources(scene);
const cache = createIconCache(scene);
assert.equal(cache.get('sword'), 'sword.webp');
assert.equal(cache.needsTexture('sword'), false);
assert.equal(cache.needsTexture('sheet'), true);
assert.equal(cache.get('sheet'), '');
const image = new HTMLImageElement();
scene.load.emit('load', { type: 'image', key: 'temp', src: 'pair.webp' });
scene.load.emit('filecomplete', 'temp', 'image', image);
const frame = { cutX: 0, cutY: 0, cutWidth: 256, cutHeight: 256, source: { image, width: 256, height: 256 } };
frames.set('renamed', frame);
assert.equal(cache.get('renamed'), 'pair.webp');
frames.set('sheet', { ...frame, cutWidth: 64 });
const old = cache.get('sheet');
assert.equal(old, cache.get('sheet'));
assert.equal(pending.length, 1);
const icon = {};
cache.assign(icon, old);
cache.invalidate('sheet');
const fresh = cache.get('sheet');
cache.assign(icon, fresh);
pending.pop()(new Blob(['new']));
const url = await fresh;
assert.equal(icon.src, url);
pending.pop()(new Blob(['old']));
await old;
assert.equal(icon.src, await fresh, 'delayed encode must not replace new artwork');
assert.equal(cache.get('sheet'), icon.src);
assert.equal(await (await fetch(icon.src)).text(), 'new');
cache.invalidate('sheet');
const last = cache.get('sheet');
cache.destroy();
pending.pop()(new Blob(['late']));
assert.equal(await last, '');
await assert.rejects(fetch(icon.src), TypeError);
scene.events.emit('shutdown');
assert.equal(scene.load.listenerCount('load'), 0);
assert.equal(scene.load.listenerCount('filecomplete'), 0);
console.log('PASS icon sources, deferred crop, deduplication, rebind, cleanup');
