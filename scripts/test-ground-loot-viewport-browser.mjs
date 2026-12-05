import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5785';
const baseline = process.argv.includes('--baseline');
const origin = 'http://localhost:' + port;
const browser = await chromium.launch({ channel:'chrome', headless:true, args:['--mute-audio'] });

try {
  for (const mobile of [false,true]) {
    const viewport = mobile ? {width:390,height:844} : {width:1440,height:940};
    const context = await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile});
    try {
      const page = await context.newPage();
      const errors = [], external = [];
      page.on('pageerror',error=>errors.push(error.message));
      await context.route('**/*',route=>{
        const request=route.request();
        if(new URL(request.url()).origin===origin && ['GET','HEAD'].includes(request.method()))return route.continue();
        external.push(request.url());
        return route.abort();
      });
      await page.goto(origin+'/dark-floor-check.html?mute=1&clean=1&mobile='+Number(mobile));
      await page.waitForFunction(()=>{
        const game=window.__game,scene=game?.scene.keys.OnlineTownScene;
        return scene?.preview&&!scene.busy&&scene.adventureView&&game.config.audio.noAudio;
      },null,{timeout:60_000});
      const stats=await page.evaluate(async ({baseline})=>{
        const game=window.__game,scene=game.scene.keys.OnlineTownScene;
        const {x,y}=scene.player;
        const view=scene.cameras.main;
        function center(tileX){
          scene.cameraFollow.stop();
          view.centerOn((tileX+.5)*48,(y+.5)*48);
          view.preRender();
        }
        const nextFrame=()=>new Promise(resolve=>game.events.once('postrender',resolve));
        const drop=(id,dx,dy)=>({id,kind:'potion',category:'item',x:x+dx,y:y+dy});
        const nodes=()=>scene.children.getAll('name','online-ground-drop');
        const icon=id=>nodes().find(node=>node.getData('dropId')===id);
        const close=drop('close',1,0),second=drop('second',2,1),ahead=drop('ahead',20,0);
        const dataset=[close,second,ahead,...Array.from({length:500},(_,i)=>drop('far-'+i,20+i%20,12+Math.floor(i/20)))];
        scene.packet.drops=dataset;
        scene.drawPlayers();
        center(x);
        await nextFrame();
        const initial=nodes().length, rendered=icon('close');
        if (!rendered?.visible) throw new Error('Nearby item failed to render');
        if (baseline) return {initial};
        const previousY=rendered.y;
        for(let i=0;i<5;i++){
          scene.packet.drops=dataset.map(item=>({...item}));
          scene.drawPlayers();
          await nextFrame();
        }
        const reused=rendered===icon('close');
        const animated=rendered.y!==previousY;
        center(x+20);
        await nextFrame();
        const enteredView=icon('ahead')?.visible;
        const released=icon('close')===undefined;
        center(x);
        await nextFrame();
        const returned=icon('close')?.visible;
        icon('close').emit('pointerdown',{wasTouch:true},0,0,{stopPropagation(){}});
        await nextFrame();
        const picked=!scene.packet.drops.some(item=>item.id==='close')&&!icon('close');
        const remaining=icon('second')?.visible;

        // Keep the same stale packet while advancing its clock to the expiry.
        // Offset it from the wall clock so that the server sample is required.
        const serverNow=Date.now()-60_000;
        const expiresAt=serverNow+5_000;
        scene.packet.serverTime=serverNow;
        scene.packet.clockReceivedAt=performance.now();
        scene.packet.drops=[
          {...drop('timed',1,0),expiresAt},
          {...drop('egg',2,1),kind:'spirit-egg-dark',expiresAt:null},
          {...drop('already-expired',1,1),expiresAt:serverNow-1},
        ];
        await nextFrame();
        const visibleBeforeExpiry=icon('timed')?.visible&&!icon('already-expired');
        scene.packet.serverTime=expiresAt;
        scene.packet.clockReceivedAt=performance.now();
        const action=scene.action;
        try {
          scene.action=()=>{throw new Error('Expired ground loot attempted an action');};
          icon('timed').emit('pointerdown',{wasTouch:true},0,0,{stopPropagation(){}});
        } finally {
          scene.action=action;
        }
        await nextFrame();
        const expiredInPlace=scene.packet.drops.some(item=>item.id==='timed')&&!icon('timed');
        const eggRemains=icon('egg')?.visible;
        scene.packet.drops=[];
        await nextFrame();
        return {initial,reused,animated,enteredView,released,returned,picked,remaining,
          visibleBeforeExpiry,expiredInPlace,eggRemains,empty:nodes().length};
      },{baseline});
      assert.deepEqual(errors,[]);
      assert.deepEqual(external,[]);
      if(baseline)assert.equal(stats.initial,503);
      else {
        assert.equal(stats.initial,2);
        for(const check of ['reused','animated','enteredView','released','returned','picked','remaining',
          'visibleBeforeExpiry','expiredInPlace','eggRemains'])assert.equal(stats[check],true,check);
        assert.equal(stats.empty,0);
      }
      console.log(JSON.stringify({mobile,baseline,...stats}));
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
