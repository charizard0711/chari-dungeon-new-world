import {boundedRequest,recordRequest}from './requestTiming';
import type {AdventureState} from './adventure/types';
import type {SideEvent} from './adventure/sideEvents';
import type {CombatPulse} from './adventure/realtimePulse';
import type {SpiritElement} from './spiritEggs';
import { online } from './api';
export interface OnlineCharacter {race?:import('./races').Race;invisibleUntil?:number;invulnerableUntil?:number;moveStepMs?:number;attackCooldownMs?:number;hair_color?:string;spiritElement?:SpiritElement|null;spiritSkillStepsRemaining?:number;}
export interface WorldPlayer {race?:import('./races').Race;necklace?:string|null;gloves?:string|null;boots?:string|null;invisibleUntil?:number;moveStepMs?:number;railTrip?:import('./adventure/railRoute').RailTrip;hair_color?:string;guild_crest?:string|null;guild_flag?:number|null;guild_name?:string|null;}
export type EquipmentSlot='weapon'|'armor'|'shield'|'necklace'|'boots'|'gloves';
export interface EquipmentInstance {master?:import('./mastery').Mastery;plus?:number;id:string;key:string;dur:number;max:number;trophyFloor?:number;passive?:import('./weaponPassives').WeaponPassive;}
export interface OnlineCharacter {weaponPassiveMaterials?:number;}
export interface QuickSlot {category:EquipmentSlot|'item'|'emote';key:string;instanceId?:string;}
export interface OnlineCharacter { id:string; slot:number; name:string; gender:'male'|'female'; hp:number;skillStepsRemaining?:number;timeStopTurns?:number; inventory:Record<string,number>; masteryReady?:Record<string,number>;gear:{skillsOpen?:boolean;weaponSkills?:Record<string,number>;learnedSkills?:string[];rankClaims?:string[];rank?:string;awakening?:number;forgeAtk?:number;forgeDef?:number;weapon:boolean;armor:boolean;shield?:boolean;weapon_key?:string;armor_key?:string;shield_key?:string;necklace?:boolean;necklace_key?:string;weapon_instance_id?:string;armor_instance_id?:string;shield_instance_id?:string;gloves?:boolean;gloves_key?:string;gloves_instance_id?:string;boots?:boolean;boots_key?:string;boots_instance_id?:string;necklace_instance_id?:string};equipment?:{weapon:string[];armor:string[];shield:string[];necklace?:string[];gloves?:string[];boots?:string[]};catalogUnlocked?:boolean; }
export interface OnlineCharacter {growth?:number[];location?:'town'|'warehouse'|'dungeon'|'house'|'inn';level?:number;exp?:number;skillLoadout?:(CharacterSkill|null)[];skillReadyAt?:Partial<Record<CharacterSkill,number>>;warehouse?:{equipment:Partial<Record<EquipmentSlot,string[]>>;instances:Partial<Record<EquipmentSlot,EquipmentInstance[]>>;inventory:Record<string,number>;gold:number};gold?:number;instances?:Partial<Record<EquipmentSlot,EquipmentInstance[]>>;quickSlots?:(QuickSlot|null)[];}
export interface WorldPlayer { charged?:boolean; character_id:string; name:string; gender:'male'|'female';armor?:string;weapon?:string|null;shield?:string|null; x:number;y:number;dir:'up'|'down'|'left'|'right'; }
export interface GroundItem {amount?:number;id:string;kind:string;category?:'item'|'weapon'|'armor'|'shield'|'necklace'|'boots'|'gloves';x:number;y:number;expiresAt?:number|null;}
export interface WorldState {bossChestRewards?:Pick<GroundItem,'kind'|'category'|'amount'>[];}
export interface WorldState {sideEvent?:SideEvent|null;}
export interface OnlineCharacter {panelSkillReadyAt?:number;}
export interface WorldState {placedPanel?:NonNullable<AdventureState['snapshot']['effectPanels']>[number];}
export interface TrainingHit {mastery?:import('./masteryFx').Spell;attack_ms?:number|null;critical?:boolean;critical_damage?:number;hit_tiles?:{x:number;y:number}[];spirit_hits?:{x:number;y:number;damage:number}[];id:number;character_id:string;damage:number;dir:WorldPlayer['dir'];weapon_key?:string|null;origin_x?:number;origin_y?:number;action_kind?:string;skill_type?:string|null;hit_target?:boolean;}
export interface GuildRequest{id:string;guildId:string;guildName:string;characterId:string;name:string;kind:'invite'|'join';incoming:boolean;}
export interface GuildState{crest?:string;flag?:number;id:string;name:string;description:string;leaderId:string;isLeader:boolean;limit:number;members:{id:string;name:string;gender:string;leader:boolean;online:boolean}[];}
export interface PlayerInspection{characterId?:string;sameAccount?:boolean;friend?:{id:string;status:'pending'|'accepted';incoming:boolean}|null;guild?:{id:string;name:string;crest?:string}|null;guildRequest?:{id:string;kind:'invite'|'join';incoming:boolean}|null;name:string;gender:string;hp:number;equipment:{slot:EquipmentSlot;key:string;dur?:number;max?:number}[];}
export interface WorldState {houses?:{id:string;ownerId:string|null;ownerName:string|null;mine:boolean;resalePrice?:number}[];house?:{village?:boolean;id:string;name:string;width:number;height:number;tier:number;ownerId:string;ownerName:string;mine:boolean;allowFriends:boolean;allowGuild:boolean;x:number;y:number;furnishings?:import('./housingCatalog').Furnishing[]}|null;guild?:GuildState|null;guildRequests?:GuildRequest[];serverTime?:number;clockReceivedAt?:number;clockLatencyMs?:number;inspection?:PlayerInspection;adventure?:AdventureState|null;rooms?:{id:string;name:string;locked:boolean;members:number;status:string}[];roomHistory?:{name:string;status:string;created:string}[];npcs?:{id:string;dir:'up'|'down'|'left'|'right';until:number}[];friends?:{id:string;name:string;status:"pending"|"accepted";incoming:boolean;online:boolean}[];reward?:string;shopCatalog?:{key:string;price:number}[]; characters:OnlineCharacter[];active:OnlineCharacter|null;players:WorldPlayer[];messages:{id:number;name:string;message:string;character_id?:string}[];drops?:GroundItem[];trainingHits?:TrainingHit[];superAccount:boolean; }
type CompactAttackResponse = {
  compactAttack: Omit<CombatPulse, 'clockReceivedAt' | 'clockLatencyMs'>;
  clockReceivedAt: number;
  clockLatencyMs: number;
};

async function requestWorld<T extends object>(action: string, payload: Record<string, unknown>): Promise<T> {
  if(!online)throw Error('オンラインに接続できません。');
  const started=performance.now();
  const timeout=action==='poll'?2200:8000;
  try{const client=online;const {data,error}=await boundedRequest(signal=>client.rpc('online_world',{action,payload:action==='poll'?{...payload,allow_deferred:true}:payload}).abortSignal(signal),timeout);
  if(error)throw Error(error.message);if(data?.pollDeferred){recordRequest(action,performance.now()-started,'deferred');const deferred=new Error('');deferred.name='DeferredPoll';throw deferred;}const received=performance.now();recordRequest(action,received-started,'ok');return {...data,clockReceivedAt:received,clockLatencyMs:Math.min(250,(received-started)/2)} as T;
  }catch(error){if((error as Error).name!=='DeferredPoll')recordRequest(action,performance.now()-started,(error as Error).name==='RequestTimeout'?'timeout':'error');throw error;}
}

export async function world(action: string, payload: Record<string, unknown> = {}) {
  const state = await requestWorld<WorldState>(action, payload);
  // Saved adventures are accessed through the board. Keep the snapshot only while inside.
  return state.adventure && !state.adventure.inside ? { ...state, adventure: null } : state;
}

/** Undefined indicates that the server still uses the legacy world poll. */
export async function townMetadata(): Promise<WorldState | { worldChanged: true } | undefined> {
  if (!online) throw Error('オンラインに接続できません。');
  const client = online;
  const started = performance.now();
  const rpc = 'online_town_metadata';
  try {
    const { data, error } = await boundedRequest(signal => client.rpc(rpc).abortSignal(signal), 2200);
    if (error?.code === 'PGRST202' || error?.code === '42883') return;
    if (error) throw Error(error.message);
    if (data?.pollDeferred) {
      const deferred = new Error('');
      deferred.name = 'DeferredPoll';
      throw deferred;
    }
    const received = performance.now();
    recordRequest(rpc, received - started, 'ok');
    if (data?.worldChanged) return { worldChanged: true };
    return { ...data, clockReceivedAt: received, clockLatencyMs: Math.min(250, (received - started) / 2) };
  } catch (error) {
    const name = (error as Error).name;
    if (name !== 'DeferredPoll') recordRequest(rpc, performance.now() - started, name === 'RequestTimeout' ? 'timeout' : 'error');
    throw error;
  }
}

export function dungeonAttack(payload: Record<string, unknown>) {
  return requestWorld<WorldState | CompactAttackResponse>('attack', { ...payload, compactAttack: true, roomFrame: true });
}

export async function lobbyCharacters():Promise<WorldState>{
  if(!online)throw Error('オンラインに接続できません。');
  const client=online;
  const {data,error}=await boundedRequest(signal=>client.rpc('online_lobby_characters').abortSignal(signal),5000);
  if(error?.code==='PGRST202'||error?.code==='42883')return world('list');
  if(error)throw Error(error.message);
  return {characters:data,active:null,players:[],messages:[],superAccount:false};
}

export type CharacterSkill='heal'|'area_heal';
export interface PartyState{id:string;leaderId:string;isLeader:boolean;limit:number;members:{id:string;name:string;leader:boolean;online:boolean}[];}
export interface WorldState{townHeal?:number;walkBatch?:{accepted:number;stopped:boolean};}
export interface PartyInvite{id:string;name:string;leaderName:string;incoming:boolean;}
export interface ChannelMessage{id:number;channel:'guild'|'party';group_id:string;name:string;message:string;character_id:string;}
export interface WorldState{party?:PartyState|null;partyInvites?:PartyInvite[];channelMessages?:ChannelMessage[];}

export interface MapPin{characterId:string;name:string;scope:"party"|"room";floor:number;x:number;y:number;}
export interface RoomHudMember{eggBuffs?:string|null;invulnerableUntil?:number;invisibleUntil?:number;spiritElement?:string;id:string;name:string;hp:number;hpMax:number;floor:number;}
export interface WorldState{mapPins?:MapPin[];roomRoster?:RoomHudMember[];}
export interface WorldState {village?:import('./villageShops').VillageShopState;}
