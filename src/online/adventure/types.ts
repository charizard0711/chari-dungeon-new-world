export interface ExplorationMap{revision:number;tiles:string;}
export interface BossChest{id:string;x:number;y:number;eligible:boolean;opened:boolean;rewardPending?:boolean;}
export interface AdventureSnapshot{
 arsenal?:{kind:string;code:string;actor:string;born:number;until:number;x:number;y:number;tiles:{x:number;y:number}[]}[];
 ramil?:{done:true}|{x:number;y:number;since:number;at:number;castAt?:number;warpAt?:number;heal?:{at:number;amount:number;id:string;count:number}};
}
export interface AdventureSnapshot{guardianPortal?:{x:number;y:number};bossDue?:number;exitUnlocked?:boolean;respawning?:{x:number;y:number;due:number}[];bossChest?:BossChest;}
export interface AdventureState{bossWarpRevision?:number;}
export interface AdventureEnemy{crackedUntil?:number;stunnedUntil?:number;prismatic?:boolean;escort?:boolean;hidden?:boolean;vulnerable?:number;id:string;key:string;name:string;x:number;y:number;hp:number;max:number;atk:number;def:number;boss?:boolean;retainer?:boolean;elite?:boolean;dropKey?:string;dir?:'up'|'down'|'left'|'right';attackBeat?:number;movedAt?:number;moveIntervalMs?:number;attackIntervalMs?:number;nextMoveAt?:number;nextAttackAt?:number;nextAreaAt?:number;}
export interface AdventureBlast{at:number;x:number;y:number;floor:number;actor:string}
export interface AdventureEffectPanel {
 id:string;
 kind:string;
 x:number;
 y:number;
 destroyed?:boolean;
 bossPanel?:boolean;
 placed?:boolean;
 ownerId?:string;
}
export interface AdventureSnapshot{
 elementGateOpen?:boolean; elementCrests?:string[]; elementAlt?:boolean; elementRage?:boolean;
 eventAt?:number; eventSteps?:string[]; eventDone?:boolean;
}
export interface AdventureSnapshot{sakuraGateOpen?:boolean;sakuraCrests?:string[];sakuraRage?:boolean;sakuraRageAt?:number;}
export interface AdventureSnapshot{magmaGateOpen?:boolean;magmaMidbossDown?:boolean;magmaValves?:Record<string,number>;magmaValvesSynchronized?:boolean;magmaHearthUsed?:string[];}
export interface AdventureSnapshot{stormGateOpen?:boolean;stormMidbossDown?:boolean;stormRelays?:Record<string,number>;stormRelaysSynchronized?:boolean;stormHearthUsed?:string[];stormShocks?:Record<string,number>;depth4?:boolean;}
export interface AdventureSnapshot{darkGateOpen?:boolean;darkMidbossDown?:boolean;darkSeals?:Record<string,number>;darkSealsSynchronized?:boolean;darkHearthUsed?:string[];darkBraziers?:Record<string,number>;darkBossPhase?:number;darkShocks?:Record<string,number>;darkKingSplit?:{at:number;fighting:string[]};depth5?:boolean;}
export interface AdventureSnapshot {
 panelPlacedUsed?: Record<string,string[]>;
 darkKingVeil?: {at:number;until:number;fromX:number;fromY:number;revealedAt?:number};
 darkKingBlink?: {at:number;fromX:number;fromY:number;toX:number;toY:number};
 darkKingKnockback?: {at:number;knockbacks:{id:string;x:number;y:number}[]};
}
export interface AdventureSnapshot{
 snowball?:{x:number;y:number;fromX:number;fromY:number;distance:number;at:number};
 wallBroken?:boolean;wallAt?:number;impactY?:number;rollFrom?:number;
 cold?:Record<string,{count:number;until?:number;immune?:number}>;
}
export interface AdventureSnapshot{snowGateOpen?:boolean;snowHealing?:{startedAt:number;endsAt:number;x:number;y:number};snowHealed?:{at:number;amount:number;x:number;y:number};snowHearthUsed?:string[];iceWalls?:{x:number;y:number}[];iceWallUntil?:number;iceWallUsed?:boolean;windAt?:number;snowCore?:boolean;depth3?:boolean;}
export interface AdventureSnapshot{personalChests?:Record<string,string[]>;panelBuffUsed?:Record<string,string[]>;blasts?:AdventureBlast[];speedPanelUntil?:Record<string,number>;springUsed?:Record<string,string[]>;realtimeVersion?:number;realtimeAt?:number;realtimePaused?:boolean;turnResolved?:number;turnResults?:{characterId:string;action?:string;kind?:string;message?:string}[];effectPanels?:AdventureEffectPanel[];panelBuffs?:Record<string,Record<string,{source:string;rate:number}>>;panelParalysis?:Record<string,number>;panelShocks?:Record<string,number>;panelHealUsed?:Record<string,string[]>;lightTurns?:Record<string,number>;goldChests?:string[];fountainKind?:string;fountainUsed?:string[];fountainBuffs?:Record<string,number>;bridge?:{phase:string;at:number;rock?:{x:number;y:number};latched?:boolean};brokenFloors?:{x:number;y:number}[];bossEncounter?:{nox?:import('./noxDefense').Defense;tutorial?:boolean;phase:string;at:number;padCount?:number;participants?:string[];heal?:{at:number;amount:number;id:string;count:number};captives?:{id:string;x:number;y:number}[];untilMs?:number;rainUsed?:boolean;rainHit?:{at:number;knockbacks:{id:string;x:number;y:number}[]};smashCount?:number;smash?:{at:number;duration:number;x:number;y:number;tiles:{x:number;y:number}[];knockbacks?:{id:string;x:number;y:number}[];applied:boolean}};turn?:{number:number;deadline:number;durationMs:number;ready?:number;participants?:number};deaths?:Record<string,number>;version:number;clockVersion?:number;simAtMs?:number;visionRadius?:number;enemies:AdventureEnemy[];keys:string[];opened:string[];discovered:string[];tick:number;telegraphs:{kind?:string;arenaWide?:boolean;safeTiles?:{x:number;y:number}[];bossPhase?:number;dir?:'up'|'down'|'left'|'right';originX?:number;element?:string;reversed?:boolean;originY?:number;targetX?:number;targetY?:number;mode?:'turn';pattern?:number;pit?:{x:number;y:number}[];tiles:{x:number;y:number}[];damage:number;name:string;remaining:number;source:string;id?:string;resolvesAt?:number;castAt?:number;durationMs?:number}[];events:any[];seq:number;stairs:boolean;trapDisabled:boolean;messages:any[];}
export interface AdventureState{exploration?:ExplorationMap;railUnlocked?:boolean;railGates?:Record<string,boolean>;railTrip?:import('./railRoute').RailTrip|null;intent?:{action:string;payload:Record<string,unknown>}|null;intents?:{characterId:string;action:string;payload:{x?:number;y?:number;dir?:string}}[];id:string;name:string;creator:boolean;status:'active'|'cleared'|'abandoned';inside:boolean;floor:number;x:number;y:number;snapshot:AdventureSnapshot;members:{name:string;inside:boolean;floor:number}[];}
export interface AdventureSnapshot {
 weaponEchoHits?: {id:string;code:string;x:number;y:number;at:number;damage:number}[];
}
