begin;
set local lock_timeout='5s';
insert into public.online_catalog(key,category,grade,dur_max,attack_min,attack_max,attack_range,weapon_type,shop_price,gacha_pool,skill) values
('w_astral_dagger','weapon','SSS',300,13,24,1,'dagger',null,true,'{"type":"dagger","name":"零刻領域","description":"5ターン時間停止。終了時に正面を攻撃。背後なら先に敵最大HPの5%固定ダメージ、その後に通常攻撃2倍","color":12094719,"chargeSteps":100,"range":3,"multiplier":0,"sound":"clockTick"}'),
('w_astral_lance','weapon','SSS',300,21,40,1,'lance',null,true,'{"type":"lance","name":"貫通突き","description":"東西南北各2マスを攻撃・攻撃力20%低下を3ターン","color":15779678,"chargeSteps":100,"range":2,"multiplier":1.35,"sound":"skillLance"}'),
('w_astral_handgun','weapon','SSS',300,12,23,2,'handgun',null,true,'{"type":"handgun","name":"五連射","description":"前方3マス以内の敵1体へ5発・生存時に防御10%低下を3ターン","color":16755808,"chargeSteps":100,"range":3,"multiplier":0.65,"sound":"skillHandgun"}'),
('w_astral_dual_sword','weapon','SSS',300,11,21,1,'dual_sword',null,true,'{"type":"dual_sword","name":"十字絶閃","description":"前方5マスを貫通する斬撃を3連発・各発は通常攻撃の1.5倍","color":16753135,"chargeSteps":100,"range":5,"multiplier":1.5,"sound":"skillDual"}'),
('w_astral_twin_daggers','weapon','SSS',300,10,18,1,'twin_daggers',null,true,'{"type":"dual_sword","name":"十字絶閃","description":"前方5マスを貫通する斬撃を3連発・各発は通常攻撃の1.5倍","color":16753135,"chargeSteps":100,"range":5,"multiplier":1.5,"sound":"skillDual"}')
on conflict(key) do update set category=excluded.category,grade=excluded.grade,dur_max=excluded.dur_max,attack_min=excluded.attack_min,attack_max=excluded.attack_max,attack_range=excluded.attack_range,weapon_type=excluded.weapon_type,shop_price=excluded.shop_price,gacha_pool=excluded.gacha_pool,skill=excluded.skill;
commit;
