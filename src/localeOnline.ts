import type {Language} from './localeCore';
const labels:Record<string,[string,string,string]>={
 'どの町でもキャラクターと持ち物は共通です。':['Characters and items carry over between towns.','모든 마을에서 캐릭터와 소지품이 유지됩니다.','角色和物品在所有城镇通用。'],
 '町を探しています…':['Searching…','검색 중…','搜索中…'],
 '入場できる町がありません。自分の町を作ってみましょう。':['No towns available. Create one to get started.','입장 가능한 마을이 없습니다. 직접 만들어 보세요.','暂无可加入的城镇，请创建一个。'],
 '‹　キャラクター選択に戻る':['‹ Back to characters','‹ 캐릭터 선택으로','‹ 返回角色选择'],
 '↻ 更新':['↻ Refresh','↻ 새로고침','↻ 刷新'],
 '任意':['Optional','선택 사항','可选'],
 'ログ':['Log','기록','日志'],'チャット':['Chat','채팅','聊天'],'送信':['Send','전송','发送'],
 '⚔ 攻撃':['⚔ ATK','⚔ 공격','⚔ 攻击'],'⛨ 防御':['⛨ DEF','⛨ 방어','⛨ 防御'],'➶ 攻速':['➶ ASPD','➶ 공속','➶ 攻速'],'➤ 移速':['➤ SPD','➤ 이속','➤ 移速'],
 '持ち物':['Items','가방','背包'],'冒険図鑑':['Codex','도감','图鉴'],'スキル':['Skills','스킬','技能'],'エモート':['Emotes','감정 표현','表情'],
 '周辺マップ':['Minimap','미니맵','小地图'],'装備':['Gear','장비','装备'],'マント':['Cape','망토','披风'],'靴':['Boots','신발','鞋子'],'手袋':['Gloves','장갑','手套'],
 'ショートカット（ドラッグで登録）':['Shortcuts (drag to assign)','바로가기 (드래그로 등록)','快捷栏（拖动添加）'],
 '服・靴・手袋でセット発動':['Set: outfit, boots and gloves','옷·신발·장갑 세트 효과','衣服、鞋子和手套激活套装'],
 '空き':['Empty','비어 있음','空'],'ランダムスキル':['Random','랜덤 스킬','随机技能'],'パネルスキル':['Panel','패널 스킬','面板技能'],'準備中':['Soon','준비 중','准备中'],
 '町を選択':['Choose a town','마을 선택','选择城镇'],
 '町へ入場':['Enter town','마을 입장','进入城镇'],
 'キャラクターは2体まで':['Up to 2 characters','캐릭터 최대 2명','最多创建2个角色'],
 'ひとりで遊ぶ':['Play solo','혼자 플레이','单人游玩'],
 'みんなで遊ぶ':['Play together','함께 플레이','多人游玩'],
 'すぐに入る　›':['Enter now ›','바로 입장 ›','立即进入 ›'],
 '町を探す　›':['Find a town ›','마을 찾기 ›','寻找城镇 ›'],
 '町を作る　›':['Create town ›','마을 만들기 ›','创建城镇 ›'],
 '町を作る':['Create town','마을 만들기','创建城镇'],
 '町名・パスワードは任意':['Name and password optional','이름과 비밀번호 선택 사항','名称和密码可选'],
 '水都アクアベル':['Aquabelle','물의 도시 아쿠아벨','水城阿夸贝尔'],
 '噴水広場リュミエール':['Lumière Plaza','뤼미에르 분수 광장','卢米埃尔喷泉广场'],
 '水都アクアベルへ':['To Aquabelle','아쿠아벨로','前往水城阿夸贝尔'],
 '噴水広場リュミエールで合流':['Meet in Lumière Plaza','뤼미에르 광장에서 만나기','在卢米埃尔广场集合'],
 '噴水広場リュミエールに町を作る':['Create a town in Lumière','뤼미에르에 마을 만들기','在卢米埃尔创建城镇'],
 '町のタイトル':['Town name','마을 이름','城镇名称'],
 '冒険者名の町':['Your town','내 마을','你的城镇'],
 'パスワード':['Password','비밀번호','密码'],
 '空欄なら誰でも入場できます':['Leave blank for public access','비워두면 누구나 입장 가능','留空则所有人均可进入'],
 '町を作って入場　›':['Create and enter ›','만들고 입장 ›','创建并进入 ›'],
 '町への道を準備しています…':['Preparing town…','마을 준비 중…','正在准备城镇…'],
 '移動操作':['Movement','이동 조작','移动操作'],
 '移動スティック':['Joystick','이동 스틱','移动摇杆'],
 '仮想十字キー':['Virtual D-pad','가상 방향키','虚拟方向键'],
 '表示':['Show','표시','显示'],'非表示':['Hide','숨기기','隐藏'],'自動':['Auto','자동','自动'],
 '設定':['Settings','설정','设置'],'言語':['Language','언어','语言'],'音声':['Audio','오디오','声音'],
 'キャラクター選択に戻る':['Back to characters','캐릭터 선택으로','返回角色选择'],
 '今はスキルを使えません。':['Skill unavailable right now.','지금은 스킬을 사용할 수 없습니다.','暂时无法使用技能。'],
 '武器スキルを使えません。':['Weapon skill unavailable.','무기 스킬을 사용할 수 없습니다.','无法使用武器技能。'],
 'パネルスキルはダンジョン内で使えます。':['Panel skills require a dungeon.','던전에서만 사용할 수 있습니다.','面板技能仅限地下城使用。'],
 'ランダムスキルは準備中です。':['Random skills are coming soon.','랜덤 스킬은 준비 중입니다.','随机技能尚未开放。'],
 '冒険を始める':['Start adventure','모험 시작','开始冒险'],'冒険を再開':['Resume adventure','모험 재개','继续冒险'],
 '周囲にメッセージを送る…':['Message nearby players…','주변에 메시지 보내기…','发送附近消息…'],
 'ギルドメンバーに話す':['Message guild…','길드에 메시지 보내기…','发送公会消息…'],
 'フレンド':['Friend','친구','好友'],'ギルド':['Guild','길드','公会'],'町':['Town','마을','城镇'],'冒険':['Adventure','모험','冒险'],
 'がログインしました。':[' logged in.',' 님이 접속했습니다.','已上线。'],
 'が町に入りました。':[' entered town.',' 님이 마을에 입장했습니다.','进入了城镇。'],
 'がダンジョンに入りました。':[' entered the dungeon.',' 님이 던전에 입장했습니다.','进入了地下城。']
};
export function onlineLabel(source:string,lang:Language){
 if(lang==='ja')return;
 const i=lang==='en'?0:lang==='ko'?1:2;
 if(Object.prototype.hasOwnProperty.call(labels,source))return labels[source][i];
 const m=source.match(/^(武器|パネル)スキルはあと(\d+)(歩|秒)で使えます。$/);
 if(m)return m[3]==='歩'?['Weapon skill in '+m[2]+' steps',m[2]+'걸음 후 무기 스킬 사용 가능','武器技能还需'+m[2]+'步'][i]:['Panel skill in '+m[2]+'s',m[2]+'초 후 패널 스킬 사용 가능','面板技能还需'+m[2]+'秒'][i];
 if(source.startsWith('ボス復活まで '))return ['Boss returns in ','보스 부활까지 ','首领复活还需 '][i]+source.slice('ボス復活まで '.length);
}
