import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {tsImport} from 'tsx/esm/api';

// Run the real manager against in-memory Phaser and HTTP doubles, without a browser or an audio device.
const config = await tsImport('../src/audio/config.ts', import.meta.url);
const {BGM_DEFS, FLOOR_BGM, FLOOR_BGM_NAMES} = config;
for(let f=2;f<=101;f++){
  const pair=FLOOR_BGM[f];
  assert.ok(pair && pair.boss!==pair.explore,'missing pair for '+f);
  for(const key of Object.values(pair))assert.ok(BGM_DEFS[key].path.includes('suno'),key);
}
const code = ts.transpileModule(readFileSync('src/audio/manager.ts', 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true}
}).outputText;
const cache = new Map(), requested = [], played = [];
let releaseBoss;
class WebAudioSoundManager {
  context = {decodeAudioData: async data => ({data})};
  add(key, options) {
    return {
      key, ...options, isPlaying: false,
      play() { this.isPlaying = true; played.push(this); },
      stop() { this.isPlaying = false; },
      destroy() { this.destroyed = true; },
      setVolume(value) { this.volume = value; }
    };
  }
}
const modules = {
  phaser: {Sound: {WebAudioSoundManager}, Math: {Clamp: (v,min,max) => Math.max(min,Math.min(max,v))}},
  './config': config,
  './synth': {renderBgm: () => assert.fail('Unexpected fallback')}
};
const exports = {};
runInNewContext(code, {
  exports, URLSearchParams, location: {search: ''}, require: name => modules[name],
  async fetch(path) {
    requested.push(path);
    if (path === BGM_DEFS.lightBoss.path && !releaseBoss) {
      await new Promise(resolve => { releaseBoss = resolve; });
    }
    return {ok: true, arrayBuffer: async () => path};
  }
});
const {Audio} = exports;
const game = {
  config: {audio: {noAudio: true}},
  sound: new WebAudioSoundManager(),
  cache: {audio: {exists: k => cache.has(k), add: (k,v) => cache.set(k,v), remove: k => cache.delete(k)}}
};
Audio.init(game);
await Audio.playBgm('sakuraExplore');
assert.equal(requested.length, 0, 'no downloads when Phaser audio is disabled');
game.config.audio.noAudio = false;
const pending = Audio.playBgm('lightBoss');
const nextTrack = FLOOR_BGM[9].explore;
await Audio.playBgm(nextTrack);
releaseBoss();
await pending;
assert.deepEqual(played.map(p => p.key), [BGM_DEFS[nextTrack].key], 'late boss music must not interrupt the next floor');
assert.deepEqual([...cache.keys()], [BGM_DEFS[nextTrack].key], 'discard the late buffer');
Audio.stopBgm();
assert.equal(cache.size, 0);
Audio.setBgmVolume(.25);
for (const name of FLOOR_BGM_NAMES) {
  const n = requested.length, previous = played.length;
  const def = BGM_DEFS[name];
  await Audio.playBgm(name);
  await Audio.playBgm(name);
  assert.equal(requested.length, n + 1, 'only download the current track once');
  assert.equal(requested.at(-1), def.path);
  assert.equal(played.length, previous + 1, 'do not restart a playing track');
  assert.equal(played.at(-1).loop, true);
  assert.equal(played.at(-1).volume, def.volume * .25);
  assert.deepEqual([...cache.keys()], [def.key], 'release the previous floor buffer');
  Audio.toggleBgm();
  assert.equal(played.at(-1).volume, 0);
  Audio.toggleBgm();
  assert.equal(played.at(-1).volume, def.volume * .25);
}
Audio.stopBgm();
assert.equal(cache.size, 0);
assert.ok(played.every(t => t.destroyed));
await Audio.playBgm('title');
const intro = played.at(-1);
assert.equal(intro.loop, true);
assert.equal(requested.at(-1), 'assets/audio/title-hoshi-no-kioku-v1.mp3');
await Audio.playBgm('title');
assert.equal(played.at(-1), intro);
await Audio.playBgm('town');
assert.equal(requested.at(-1), 'assets/audio/title-nonbiri-suno-v1.mp3');
assert.equal(played.at(-1).loop, true);
assert.ok(intro.destroyed && !cache.has(intro.key));
Audio.stopBgm();
assert.equal(cache.size,0,'town buffer released');
const release=Audio.preloadBgm('boss');
release();
await new Promise(resolve=>setTimeout(resolve,0));
assert.equal(cache.size,0,'abandoned boss preload released after decode');
const next=Audio.preloadBgm('boss');
await Audio.playBgm('floor01');
await Audio.playBgm('boss');
next();
assert.deepEqual([...cache.keys()],[BGM_DEFS.boss.key]);
await Audio.playBgm('midboss');
Audio.stopBgm();
assert.equal(cache.size,0,'first-floor buffers released');
console.log('PASS: floors 2–100 and zero lazy music requests, volume, mute, stale requests and buffer eviction. Mock playback only.');
