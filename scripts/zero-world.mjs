// 101 is the persistence key. The optional chamber is reached from the summit only.
export const zeroSpec={
 floor:101,prefix:'nullsea',name:'時の還る海',element:'dark',secondary:'water',
 boss:'nullsea_lord',bossName:'零刻の番人 アイオン',scout:'nullsea_scout',scoutName:'星泳ぎのエイ',
 guard:'nullsea_guard',guardName:'時環の槍騎士',minions:2,event:'reverse',order:false,
 colors:['#97eaff','#ffd07c'],device:'残響鐘',door:'零刻の門',quest:'逆巻く時の輪',low:'星影',high:'月影',skill:'零時回帰'
}
// Clock face, with an hour hand at ten and a minute hand at two.
export const zeroRoutes=[
 [[35,74],[22,71],[13,63],[10,51],[13,39],[22,31],[35,27],
  [48,31],[57,39],[60,51],[57,63],[48,71],[35,74]],
 [[13,39],[35,51],[57,39]],[[35,74],[35,63],[35,51]],
 [[22,71],[24,61],[35,63],[46,61],[48,71]],
 [[35,51],[35,40]]
]
