import assert from 'node:assert/strict';
import {needsCombatRefresh} from '../src/online/syncCadence';
import type {AdventureState} from '../src/online/adventure/types';

const room={inside:true,floor:1,x:68,y:77,snapshot:{
 realtimeAt:1000,enemies:[{id:'m3',hp:42,x:72,y:77}],
 bossEncounter:{phase:'waiting'}
}} as AdventureState;
assert(!needsCombatRefresh(room,1949));
assert(needsCombatRefresh(room,1950));
assert(!needsCombatRefresh({...room,x:49},4000));
assert(!needsCombatRefresh({...room,floor:2},4000));
assert(!needsCombatRefresh({...room,inside:false},4000));
room.snapshot.bossEncounter!.phase='opening';
assert(!needsCombatRefresh(room,4000));
console.log('PASS first-floor stall threshold, distance, floor, town and cinematic guards');
