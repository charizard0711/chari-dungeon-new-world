import assert from 'node:assert/strict';
import { makeHousingDb } from './housing-test-db.mjs';

const { db, login, rpc } = await makeHousingDb();
const users = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'];
const chars = [];
const atTownCell = (user, x, y) => db.query(
  "update online_presence set x=$2,y=$3,location='town',seen_at=clock_timestamp() where user_id=$1",
  [user, x, y],
);
const atBoard = user => atTownCell(user, 4, 10);
const equipmentCount = character => Object.values(character.instances).flat().length;
const lanternSteps = adventure => adventure.snapshot.lightTurns?.[chars[0]] ?? 0;

try {
  for (const [index, user] of users.entries()) {
    await db.query('insert into auth.users values($1)', [user]);
    await login(user);
    const created = await rpc('create_character', { name:'視界試験'+index, gender:'male' });
    chars.push(created.characters[0].id);
    await rpc('join', { character_id:chars[index] });
  }

  await atTownCell(users[0], 12, 16);
  await atTownCell(users[1], 13, 16);
  await login(users[0]);
  const { inspection } = await rpc('inspect_player', { character_id:chars[1] });
  assert.equal(inspection.name, '視界試験1');
  assert.ok(inspection.equipment.some(item=>item.slot==='weapon'));
  assert.ok(inspection.equipment.every(item=>typeof item.key==='string' && item.key));
  assert.doesNotMatch(JSON.stringify(inspection), /"(inventory|user_id|quickSlots)":/);
  await atTownCell(users[1], 2, 16);
  await assert.rejects(rpc('inspect_player',{ character_id:chars[1] }), /近づいて/);
  await atTownCell(users[1], 13, 16);
  await db.query("update online_presence set location='warehouse' where user_id=$1", [users[1]]);
  await assert.rejects(rpc('inspect_player',{ character_id:chars[1] }), /近づいて/);

  await atTownCell(users[0], 3, 13);
  await db.query('update online_characters set gold=999 where id=$1', [chars[0]]);
  const beforeRoll = (await rpc('poll')).active;
  await assert.rejects(rpc('gacha'), /所持金が足りません/);
  const afterRejection = (await rpc('poll')).active;
  assert.equal(afterRejection.gold, 999);
  assert.deepEqual(afterRejection.instances, beforeRoll.instances);
  await db.query('update online_characters set gold=1000 where id=$1', [chars[0]]);
  const roll = await rpc('gacha');
  assert.equal(roll.active.gold, 0);
  assert.ok(roll.reward);
  assert.equal(equipmentCount(roll.active), equipmentCount(beforeRoll)+1);

  await atBoard(users[0]);
  const { adventure } = await rpc('room_board_create', { name:'灯りの試験' });
  const room = adventure.id;
  assert.equal(adventure.floor, 1);
  const { rows:[{ data:plan }] } = await db.query("select data from online_adventure_config where id='floor1'");
  const crystal = plan.props.find(prop=>prop.id==='entry_crystal');
  assert.ok(crystal, 'floor 1 entry crystal is missing');
  const lantern = adventure.snapshot.enemies.find(enemy=>enemy.key==='m_mush' && enemy.hp>0);
  assert.ok(lantern, 'floor 1 must spawn a living Lantern Mushroom');
  assert.equal(lanternSteps(adventure), 0, 'the light effect begins only after defeating the Lantern Mushroom');

  const atCrystal = id => db.query(
    'update online_adventure_members set x=$2,y=$3 where character_id=$1 and finished_at is null',
    [id, crystal.x, crystal.y+2],
  );
  await atCrystal(chars[0]);
  assert.equal((await rpc('room_return')).adventure.inside,false);
  await atBoard(users[0]);
  await rpc('room_board_recruit', { goal:'explore', floor:1, vacancies:1 });

  await login(users[1]);
  await atBoard(users[1]);
  const guest = (await rpc('room_board_join', { room_id:room })).adventure;
  assert.equal(guest.id, room);
  assert.equal(guest.floor, 1);
  assert.equal(lanternSteps(guest), 0);

  await login(users[0]);
  await rpc('room_board_resume', { floor:1 });
  const nearby = [
    { x:lantern.x, y:lantern.y+1, dir:'up' },
    { x:lantern.x-1, y:lantern.y, dir:'right' },
    { x:lantern.x, y:lantern.y-1, dir:'down' },
    { x:lantern.x+1, y:lantern.y, dir:'left' },
  ];
  const { rows:[attackCell] } = await db.query(
    "select cell.* from jsonb_to_recordset($2::jsonb) cell(x int,y int,dir text) " +
    "cross join online_adventure_rooms r cross join online_adventure_config c " +
    "where r.id=$1 and c.id='floor1' and not online_frame_blocked(cell.x,cell.y,1,r.snapshot,c.data) " +
    "and not exists(select 1 from jsonb_array_elements(r.snapshot->'enemies') enemy " +
    "where (enemy->>'hp')::int>0 and (enemy->>'x')::int=cell.x and (enemy->>'y')::int=cell.y) limit 1",
    [room, JSON.stringify(nearby)],
  );
  assert.ok(attackCell, 'Lantern Mushroom must have an adjacent walkable cell');

  // The first hit should defeat the real spawn while movement and counterattacks remain paused.
  const holdUntil = Date.now()+60_000;
  await db.query(
    "update online_adventure_members set x=$2,y=$3,attack_at='epoch' where character_id=$1 and finished_at is null",
    [chars[0], attackCell.x, attackCell.y],
  );
  await db.query(
    "update online_adventure_rooms r set pending_step_at=null,snapshot=jsonb_set(snapshot,'{enemies}',(" +
    "select jsonb_agg(case when enemy->>'id'=$2 then enemy||jsonb_build_object('hp',1,'nextMoveAt',$3::bigint," +
    "'nextAttackAt',$3::bigint) else enemy end order by ordinal) " +
    "from jsonb_array_elements(r.snapshot->'enemies') with ordinality e(enemy,ordinal))) where r.id=$1",
    [room, lantern.id, holdUntil],
  );
  const hit = await rpc('attack', { dir:attackCell.dir });
  assert.equal(hit.adventure.snapshot.enemies.find(enemy=>enemy.id===lantern.id).hp, 0);
  assert.equal(lanternSteps(hit.adventure), 5);
  assert.equal(lanternSteps((await rpc('poll')).adventure), 5);

  await login(users[1]);
  const guestPoll = await rpc('poll');
  assert.equal(lanternSteps(guestPoll.adventure), 5, 'the guest gets the same lantern state');
  assert.ok(guestPoll.players.some(player=>player.character_id===chars[0]), 'the guest sees the ally carrying the light');
  await login(users[0]);
  await atCrystal(chars[0]);
  assert.equal((await rpc('room_return')).adventure.inside,false);
  await atBoard(users[0]);
  const resumed = (await rpc('room_board_resume',{ floor:1 })).adventure;
  assert.equal(lanternSteps(resumed), 5);
  const firstCell = { x:resumed.x+1, y:resumed.y };
  const secondCell = { x:resumed.x+2, y:resumed.y };
  for (const [index, cell] of [firstCell,secondCell,firstCell,secondCell,firstCell].entries()) {
    await db.query("update online_presence set moved_at='epoch' where user_id=$1", [users[0]]);
    const moved = await rpc('walk_batch', { steps:[cell] });
    assert.equal(moved.walkBatch.accepted, 1);
    assert.equal(lanternSteps(moved.adventure), 4-index);
  }
  await login(users[1]);
  assert.equal(lanternSteps((await rpc('poll')).adventure), 0, 'the guest also receives the expired effect');

  const { rows:[privileges] } = await db.query(
    "select has_function_privilege('authenticated','public.online_world(text,jsonb)','EXECUTE') as rpc, " +
    "has_function_privilege('anon','public.online_world(text,jsonb)','EXECUTE') as anonymous, " +
    "has_function_privilege('authenticated','public.online_world_v7(text,jsonb)','EXECUTE') as internal",
  );
  assert.deepEqual(privileges,{ rpc:true, anonymous:false, internal:false });
  console.log('PASS: nearby town inspection privacy, atomic 1000G gacha, shared Lantern Mushroom light expires after five steps, RPC privileges.');
} finally {
  await db.close();
}
