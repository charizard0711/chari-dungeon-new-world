import assert from 'node:assert/strict';
import fs from 'node:fs';
import {adventureBgm} from '../src/online/adventure/music';
import {BGM_DEFS} from '../src/audio/config';
import {ADVENTURE_MONSTERS} from '../src/online/adventure/layout';
import type {AdventureState} from '../src/online/adventure/types';

const floorBoss=ADVENTURE_MONSTERS.find(e=>e.boss)!;
const state={inside:true,status:'active',floor:1,x:10,y:29,snapshot:{enemies:structuredClone(ADVENTURE_MONSTERS),stairs:false}} as unknown as AdventureState;
assert.equal(adventureBgm(null),'title');
assert.equal(adventureBgm(state),'floor01');
state.x=73;state.y=10;assert.equal(adventureBgm(state),'floor01','key guardian is not the floor boss');
state.x=floorBoss.x;state.y=floorBoss.y;assert.equal(adventureBgm(state),'boss','enter floor boss room');
state.snapshot.enemies.find(e=>e.boss)!.hp=0;
assert.equal(adventureBgm(state),'floor01','another player killing the boss restores exploration music');
state.snapshot.enemies.find(e=>e.boss)!.hp=480;
state.x=93;state.y=28;assert.equal(adventureBgm(state),'floor01','leaving boss room restores exploration music');
state.x=floorBoss.x;state.y=floorBoss.y;state.snapshot.stairs=true;assert.equal(adventureBgm(state),'floor01');
state.inside=false;assert.equal(adventureBgm(state),'title');
const snow={inside:true,status:'active',floor:2,x:35,y:65,snapshot:{enemies:[],bossEncounter:{phase:'waiting',at:0}}} as unknown as AdventureState;
assert.equal(adventureBgm(snow),'snowExplore');
snow.x=35;snow.y=18;
assert.equal(adventureBgm(snow),'snowExplore','waiting at the boss panel keeps the exploration theme');
snow.snapshot.bossEncounter!.phase='opening';
assert.equal(adventureBgm(snow),'snowBoss');
snow.snapshot.bossEncounter!.phase='battle';
assert.equal(adventureBgm(snow),'snowBoss');
snow.y=65;
assert.equal(adventureBgm(snow),'snowExplore','an active boss elsewhere does not change the music');
snow.y=18;snow.snapshot.bossEncounter!.phase='cleared';
assert.equal(adventureBgm(snow),'snowExplore','clearing the boss restores the snow theme');
for(const name of ['boss','floor01','snowExplore','snowBoss'] as const){
 const asset=fs.readFileSync('public/'+BGM_DEFS[name].path);
 assert.ok(asset.length>1_000_000,`${name} selected audio is packaged`);
 assert.ok(asset.subarray(0,3).toString()==='ID3'||asset[0]===0xff,`${name} MP3 header`);
}
console.log('PASS: town, exploration, key guardians, floor boss entry/exit, shared boss death, clear and return music; packaged MP3. No audio played.');
