import {readFileSync} from 'node:fs'
const lore=JSON.parse(readFileSync('design/arc100/worlds.json','utf8'))
// Each line is a floor. The five rows of waypoints are abcde / fghij / klmno / pqrst / uvwxy.
// Spaces separate branches. w is the train landing and c is the boss gate.
const routes=`
wqlghc wsnijhc lmn kfl pq
wrqplfhic rnojt jec
wumyc mkahc mne
wqkghinysw mglqmnsim hc
wvhc wxjc pqrs ot mg ln
wpklqsnjdc qgfh sj
wrmhc mflrmjnr ql ns
wyokfgino tplmghc tw
wqmgc wsnmc qpk nsj
wytjecafkupqsiml
wrlc wric rko lq ny
wqfhjsw mhc glmni mtp
wskgc qnjhs qwpkl
wqlgbc wsnidc glmins
wvqkfbchjotxw qmi
wkpytjic kghioj mh
wqgc wsic qlms gmh gn il
wqmgic mnsry kjm
wxslkfgqrsnjhc jec
wvhc vpkf qlmnh mrsto ojdc
wplginsyw hmc lkn
wrc rfd rjb mq ms lg ni
wqrsonglkfbc nide
wqghisw mnhlm hc
wjc wfc wkego mq xs
wqmihc wsmgf lqmns
wvpkafhc xw xotjs qn
wqghic wsimlg qs lp nt
wrmlfc lbg minhs
wkmow lmnhc gqi isg
wujdc wxtni qlgc
wrc rpu rty mghim fo
wqlgbc wsnidc glqrsnihg lmn rm mc
wsnmc wqlmc lfjno kq
wphyc wjup kneg qso
wvkghc gxwsnjec fhm
wrmlkpgbc mnotx ghij
wqmhc winmgq flkp jnot
wxoic wukgc omk hm
wupfbceytomlf snh
wlic ahknc wngf gl
wqplnjic wytshg lfk
wrnoc rkgchjq nsr
wuc wvc wxc wyc lg ni
wshgc wqih qknojp
wvqplkrtnogfhc jeh
wrc vwx pmt knjh
wqkfc wsojc kgmqk oimso
wytjecafkpqsniglm
wplhc wtnhc wm klmnok gqmig sm
`.trim().split('\n')
if(routes.length!==50||lore.length!==50)throw Error('Missing routes')
export const extraPaths=routes.map((route,i)=>route.split(' ').map(chain=>[...chain].map(ch=>{
 const k=ch.charCodeAt(0)-97
 if(k<0||k>24)throw Error(ch)
 if(ch==='w'||ch==='c')return [35,ch==='w'?74:27]
 return [10+k%5*12+1+(3*i+k*7)%5-2,[29,40,51,62,72][Math.floor(k/5)]+(i*7+k*3)%5-2]
})))
const palette={fire:'#ff7246',water:'#40d9ff',ice:'#c5faff',light:'#ffe788',dark:'#b482ff',wind:'#5fffc0',thunder:'#ffb141'}
const trials='sequence echo surge prism reverse pendulum still alternate timed eclipse'.split(' ')
export const extraSpecs=lore.map(([prefix,name,bossName,scoutName,guardName,device,skill,element,secondary],i)=>{
 const floor=i+51,event=floor===100?'prism':trials[(i+3*Math.floor(i/10))%10]
 const r=3+Math.floor(i/10)
 const pattern=[
 'u in (0,'+r+') or a+b<=2','u+v='+r+' or a=b or u=v','u*v=0 or a+b in (1,'+r+')',
 'greatest(u,v)='+r+' or a+b<=2','v in (1,'+r+') or a=0','abs(u-v)<=1 or a*a+b*b<='+r,
 'u*u+v*v between '+(r*r-4)+' and '+(r*r+5)+' or a*b=0',
 'a+b<='+Math.ceil(r/2)+' or u+v='+r+' or u=0','abs(u-2*v)<=1 or greatest(a,b)='+r,
 'u=v or u*v=0 or a+b='+r+' or a+b=1'
 ][i%10]
 return {floor,prefix,name,element,secondary,boss:prefix+'_lord',bossName,scout:prefix+'_scout',scoutName,guard:prefix+'_guard',guardName,
 minions:(i*5+Math.floor(i/7))%6,event,order:['sequence','timed','prism','surge'].includes(event),
 colors:[palette[element],palette[secondary]],device,door:device+'の門',quest:device+'の試練',low:scoutName,high:guardName,skill,pattern}
})
