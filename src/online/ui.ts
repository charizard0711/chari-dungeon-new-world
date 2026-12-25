import {createFromLobby} from './lobbyCreation';
import {setTownMode} from './townMode';
import {dedicated} from './gameSocket';
import {chooseTown} from './townChoice';
import {mountLobbyMotion} from './titleMotion';
import {sanctuaryState,markTraining,needsTraining} from './firstSteps';
import {installFormValidation} from './formValidation';
import {finishLobbyButton} from './lobbyButtons';
import type Phaser from 'phaser';
import { online, onlineConfigured, town, type TownState } from './api';
import './online.css';
import './lobby.css';
import './authCard.css';
import './characterSelection.css';
import './characterCreation.css';
import {prepareOutfit} from './moonlit/paint';
import {renderActor} from './moonlit/renderer.js';
import {openOnlineSettings} from './release';
import {Audio} from '../audio/manager';
import { captchaSiteKey, mountCaptcha } from '../ranking/captcha';
import { emailLanguage } from './emailLanguage';
import { installOnlineScenes } from './townScene';
import {installGamePresentation,type TownAudioSettings} from './presentation';
import {mountCharacterPreview} from './characterPreview';
import {races,raceOf} from './races';
import {HAIR_COLORS} from '../motionLab/wardrobe';
import {mountTownLoading} from './townLoading';
import { lobbyCharacters, world, type WorldState } from './worldApi';

const node = <K extends keyof HTMLElementTagNameMap>(tag:K, text='') => {
  const el=document.createElement(tag); el.textContent=text; return el;
};
export function openOnline(scene:Phaser.Scene,audio?:TownAudioSettings) {
  installGamePresentation(scene.game,audio);
  installOnlineScenes(scene,mountOnlineLobby);scene.scene.start('OnlineLobbyScene');
}
export function mountOnlineLobby(scene:Phaser.Scene,previewState?:WorldState) {
  const root=node('section');root.className='online-screen zero-lobby';let content:HTMLElement=root;let currentCharacters:WorldState|undefined;root.setAttribute('aria-label','オンラインモード');
  document.body.append(root);
  const motion=mountLobbyMotion(root);
  const fit=()=>{const r=scene.game.canvas.getBoundingClientRect();root.style.left=`${r.left}px`;root.style.top=`${r.top}px`;root.style.width=`${r.width}px`;root.style.height=`${r.height}px`;};
  const resize=new ResizeObserver(fit);resize.observe(scene.game.canvas);window.addEventListener('resize',fit);window.addEventListener('scroll',fit);fit();
  const sceneInputEnabled=scene.input.enabled;scene.input.enabled=false;
  root.addEventListener('keydown',event=>event.stopPropagation());
  root.addEventListener('click',event=>{const b=(event.target as Element).closest('button');if(b&&!b.disabled)Audio.playSe('click');});
  const keyboard=scene.input.keyboard, enabled=keyboard?.enabled;if(keyboard)keyboard.enabled=false;
  let disposed=false, joined=false, busy=false, timer:ReturnType<typeof setInterval>|undefined;
  let revision=0, userId='', state:TownState|undefined;
  let captcha:{destroy():void;reset():void}|undefined, captchaToken:string|undefined;
  const clearCaptcha=()=>{captcha?.destroy();captcha=undefined;captchaToken=undefined;};

  const close=()=>{if(disposed)return;disposed=true;motion.stop();revision++;clearInterval(timer);clearCaptcha();if(joined)void town('leave').catch(()=>{});resize.disconnect();window.removeEventListener('resize',fit);window.removeEventListener('scroll',fit);root.remove();scene.input.enabled=sceneInputEnabled;if(keyboard)keyboard.enabled=enabled??true;scene.events.off('shutdown',close);};
  scene.events.once('shutdown',close);
  const button=(label:string,fn:()=>void)=>{const b=node('button',label);b.type='button';b.onclick=fn;finishLobbyButton(b,label);return b;};
  const shell=(title:string,mode='auth')=>{clearCaptcha();for(const child of Array.from(root.children))if(child!==motion.video)child.remove();root.dataset.view=mode;
    const header=node('header');header.className='lobby-header';const logo=node('img');logo.src='assets/new-world/logo-silver-v2.png';logo.alt='Chari Dungeon: ZERO';const home=button('ホーム',()=>{close();scene.scene.start('TitleScene');});home.className='lobby-home';home.prepend(logo);
    const nav=node('nav');nav.setAttribute('aria-label','メインメニュー');for(const [label,icon,fn]of [['ホーム','⌂',()=>{close();scene.scene.start('TitleScene');}],['キャラクター','♟',()=>currentCharacters?characters(currentCharacters):auth()],['ショップ','♜',()=>{}],['設定','⚙',()=>openOnlineSettings(scene,Audio)]]as const){const item=button(label,fn);const glyph=document.createElementNS('http://www.w3.org/2000/svg','svg');glyph.setAttribute('viewBox','0 0 24 24');glyph.setAttribute('aria-hidden','true');const path=document.createElementNS(glyph.namespaceURI,'path');path.setAttribute('d',label==='ホーム'?'M3 11 12 3 21 11M5 9v12h5v-7h4v7h5V9':label==='キャラクター'?'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21v-2a9 6 0 0 1 18 0v2Z':label==='ショップ'?'M2 3h3l3 12h11l3-9H6M10 20h.01M18 20h.01':'M10 3h4l1 3 3 1 3 3v4l-3 1-1 3-3 3h-4l-1-3-3-1-3-3v-4l3-1 1-3ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z');glyph.append(path);item.prepend(glyph);if(label==='キャラクター')item.setAttribute('aria-current','page');if(label==='ショップ'){item.disabled=true;item.title='町の商人から利用できます';}nav.append(item);}header.append(home,nav);root.append(header);
    content=node('main');content.className='lobby-content';const heading=node('div');heading.className='lobby-heading';heading.append(node('h2',title),node('div','◆ ◇ ◆'));content.append(heading);root.append(content);
  };
  const notice=node('p');notice.className='lobby-notice';notice.setAttribute('role','status');
  const error=(e:unknown)=>{notice.classList.add('is-error');notice.setAttribute('role','alert');notice.textContent=e instanceof Error?e.message:'接続できませんでした。';};
  const enter=async(characterId:string,fresh=false,ownTown=false)=>{
    if((import.meta as any).env.DEV&&previewState){notice.textContent='デザイン確認用です。本番ではこのキャラクターで町に入場します。';return;}
    const hero=currentCharacters?.characters.find(c=>c.id===characterId);
    if(!ownTown&&hero&&(fresh||needsTraining(characterId)||(hero.level??1)<=1)){
      const pending=fresh?{data:true,error:null}:await online!.rpc('online_sanctuary',{cid:characterId,choice:'check'});
      if(disposed)return;
      if(pending.error)throw Error('進行状況を確認できませんでした。再度入場してください。');
      if(pending.data===true){
        close();scene.scene.start('OnlineTownScene',{state:sanctuaryState(hero)});return;
      }
      markTraining(characterId,false);
    }
    let feedback='';
    for(;;){
    if(dedicated&&!ownTown)shell('町を選択','towns');
    const current=content;
    const town=ownTown?{mode:'solo' as const}:await chooseTown(content,feedback);
    if(disposed||current!==content)return;
    if(town===null){if(currentCharacters)characters(currentCharacters);return;}
    if(town)setTownMode('solo');
    const entryLoading=mountTownLoading(scene,undefined,town?.mode==='join'?undefined:hero?.race);
    try{const state=await world('join',{character_id:characterId,town});if(disposed){entryLoading.destroy();void world('leave');return;}
    close();scene.scene.start('OnlineTownScene',{state,entryLoading});return;}catch(error){entryLoading.destroy();if(ownTown&&currentCharacters&&!disposed)characters(currentCharacters);if(ownTown||!dedicated||disposed)throw error;feedback=error instanceof Error?error.message:'入場できませんでした。';}
    }
  };
  const characters=(state:WorldState)=>{
    currentCharacters=state;shell('キャラクター選択','characters');notice.textContent='';content.append(node('p','キャラクターは2体まで'),notice);
    let selected=state.characters[0]?.id;
    const slots=node('div');slots.className='online-character-grid';
    const cards:HTMLElement[]=[];
    const select=(id:string)=>{
      selected=id;
      for(const card of cards){
        const on=card.dataset.character===id;
        card.classList.toggle('selected',on);
        card.querySelector('button[data-select]')?.setAttribute('aria-pressed',String(on));
      }
    };
    for(let slot=1;slot<=2;slot++){
      const character=state.characters.find(c=>c.slot===slot),card=node('section');
      card.className='online-character-card';
      const corners=node('span');corners.className='character-corners';corners.setAttribute('aria-hidden','true');
      const stage=node('div');stage.className='lobby-character-stage';
      card.append(corners,node('h3',`キャラクター ${slot}`),stage);
      if(character){
        card.dataset.character=character.id;
        const pick=button('',()=>select(character.id));
        pick.className='lobby-portrait-button';pick.dataset.select='true';
        pick.setAttribute('aria-label',character.name+'を選択');
        pick.append(mountCharacterPreview(scene,character));stage.append(pick);
        const info=node('p',`${raceOf(character.race).name} · ${character.gender==='male'?'男性':'女性'}${character.level==null?'':' · Lv.'+character.level}`);
        const highlight=node('span');highlight.className='lobby-selected-mark';highlight.setAttribute('aria-hidden','true');
        card.append(node('strong',character.name),info,highlight);
        card.addEventListener('click',event=>{if(!(event.target as Element).closest('button'))select(character.id);});
      }else{
        stage.append(node('span','＋'));
        stage.classList.add('empty');card.classList.add('empty-card');
        card.append(node('p','空きスロット'),button('＋ キャラクター作成',()=>createCharacter(state)));
      }
      cards.push(card);slots.append(card);
    }
    const actions=node('footer');actions.className='character-actions';
    const logout=button('↪ ログアウト',()=>void run(async()=>{await online?.auth.signOut();currentCharacters=undefined;auth();}));
    logout.classList.remove('lobby-art-button');
    logout.classList.add('lobby-logout');
    const label=selected?(dedicated?'町を選択':'町へ入場'):'キャラクター作成';
    const enterTown=button('',()=>{const id=selected;if(id)void run(()=>enter(id));else createCharacter(state);});
    enterTown.className='character-enter';
    const gem=node('span','◆');gem.className='character-key';gem.setAttribute('aria-hidden','true');
    const arrow=node('span','›');arrow.className='character-arrow';arrow.setAttribute('aria-hidden','true');
    enterTown.append(gem,node('span',label),arrow);
    actions.append(logout,enterTown);
    if(selected){
      const remove=node('button','キャラ削除');
      remove.type='button';remove.className='character-remove';
      remove.onclick=()=>{
        const hero=state.characters.find(c=>c.id===selected);
        if(!hero||busy)return;
        const dialog=node('dialog');dialog.className='character-confirm';
        dialog.setAttribute('aria-label','キャラクター削除');
        const input=node('input');input.autocomplete='off';input.placeholder='キャラクター名';
        const label=node('label','確認のため「'+hero.name+'」と入力してください。');
        label.append(input);
        const cancel=node('button','キャンセル'),confirm=node('button','完全に削除');
        const feedback=node('p');feedback.setAttribute('role','alert');
        const controls=node('div');controls.append(cancel,confirm);
        dialog.append(node('h2','キャラクター削除'),node('strong',hero.name+'　Lv.'+(hero.level??1)),
          node('p','このキャラの装備・所持品・所持金・家・冒険の進行は失われます。元に戻せません。'),label,feedback,controls);
        root.append(dialog);
        let saving=false;
        dialog.oncancel=e=>{if(saving)e.preventDefault();};
        dialog.onclose=()=>dialog.remove();
        cancel.onclick=()=>dialog.close();
        confirm.disabled=true;
        input.oninput=()=>{confirm.disabled=saving||input.value!==hero.name;};
        confirm.onclick=async()=>{
          if(saving||input.value!==hero.name)return;
          saving=cancel.disabled=confirm.disabled=input.disabled=true;
          feedback.textContent='削除中…';
          try{
            let remaining:WorldState['characters'];
            if((import.meta as any).env.DEV&&previewState){
              remaining=state.characters.filter(c=>c.id!==hero.id);
            }else{
              if(!online)throw Error('オンラインに接続できません。');
              const {data,error}=await online.rpc('online_delete_character',{target_id:hero.id,confirm_name:input.value});
              if(error)throw Error(error.code==='P0001'?error.message:'削除結果を確認できません。選択画面を開き直してください。');
              if(!Array.isArray(data))throw Error('選択画面を開き直してください。');
              remaining=data;
            }
            dialog.close();
            if(!disposed){characters({...state,characters:remaining,active:null});notice.textContent=hero.name+' を削除しました。';}
          }catch(e){
            feedback.textContent=(e as Error).message;
            saving=cancel.disabled=confirm.disabled=input.disabled=false;
          }
        };
        dialog.showModal();input.focus();
      };
      actions.append(remove);
    }
    content.append(slots,actions);
    if(selected)select(selected);
  };
  const createCharacter=(state:WorldState)=>{
    shell('キャラクター作成','create');
    notice.textContent='';
    const form=node('form');form.setAttribute('aria-label','キャラクター作成');
    form.className='creation-mirror';
    const stage=node('div'),fields=node('div'),turn=node('div'),platform=node('div');
    stage.className='mirror-stage';fields.className='mirror-fields';
    turn.className='mirror-turn';platform.className='mirror-platform';
    const canvas=node('canvas'),context=canvas.getContext('2d')!;
    canvas.width=320;canvas.height=384;canvas.setAttribute('role','img');
    const views=['down','right','up','left'] as const;
    const directions=['正面','右向き','背面','左向き'];
    const heading=node('span'),colorName=node('span'),load=node('span','読み込み中…');
    load.className='mirror-load';heading.setAttribute('aria-live','polite');
    const choices=node('div'),palette=node('div');
    choices.className='mirror-sex';palette.className='mirror-palette';
    for(const [el,title] of [[choices,'性別'],[palette,'髪色']] as const){
      el.setAttribute('role','group');el.setAttribute('aria-label',title);
    }
    let gender:'male'|'female'='male',color:typeof HAIR_COLORS[number]=HAIR_COLORS[0],facing=0,renderId=0;
    let race:typeof races[number]=races[0],manualHair=false;
    const origins=node('div'),originLabel=node('div','種族'),trait=node('span');
    origins.className='mirror-races';origins.setAttribute('role','group');origins.setAttribute('aria-label','種族');
    originLabel.append(trait);
    for(const r of races){
      const b=node('button',r.name);b.type='button';b.dataset.race=r.id;
      b.onclick=()=>{
       race=r;
       if(!manualHair)color=HAIR_COLORS.find(c=>c.key===r.hair)!;
       refresh();
      };
      origins.append(b);
    }
    const refresh=()=>{
      trait.textContent=race.trait;
      origins.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.race===race.id)));
      const ticket=++renderId;
      heading.textContent=directions[facing];colorName.textContent=color.name;
      choices.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.gender===gender)));
      palette.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.hair===color.key)));
      canvas.setAttribute('aria-label',[race.name,gender==='male'?'男性':'女性',color.name,directions[facing]].join('・'));
      void prepareOutfit({gender,race:race.id,hair:color.key}).then(suit=>{
        if(ticket!==renderId||!form.isConnected)return;
        context.clearRect(0,0,canvas.width,canvas.height);
        renderActor(context,160,376,334,suit,views[facing],'idle',0,0,false);
        load.hidden=true;
      }).catch(()=>{
        if(ticket!==renderId)return;
        context.clearRect(0,0,canvas.width,canvas.height);
        load.textContent='画像を読み込めません。もう一度選択してください。';load.hidden=false;
      });
    };
    const rotate=(delta:number)=>{facing=(facing+delta+4)%4;refresh();};
    const arrow=(delta:number)=>{
      const b=node('button',delta===1?'›':'‹');b.type='button';
      b.setAttribute('aria-label',delta===1?'右へ回す':'左へ回す');b.onclick=()=>rotate(delta);return b;
    };
    turn.append(arrow(-1),heading,arrow(1));
    platform.append(canvas,load);stage.append(platform,turn);
    for(const value of ['male','female'] as const){
      const b=node('button',value==='male'?'男性':'女性');b.type='button';b.dataset.gender=value;
      b.onclick=()=>{gender=value;refresh();};choices.append(b);
    }
    const name=node('input');name.required=true;name.minLength=2;name.maxLength=12;name.setAttribute('autocomplete','nickname');name.placeholder='名前を入力';
    const label=node('label','冒険者名');label.append(node('small','2〜12文字'),name);
    const hairLabel=node('div','髪色');hairLabel.append(colorName);
    for(const option of HAIR_COLORS){
      const b=node('button');b.type='button';b.dataset.hair=option.key;
      b.setAttribute('aria-label',option.name);b.style.setProperty('--hair','rgb('+option.rgb.join(',')+')');
      b.onclick=()=>{manualHair=true;color=option;refresh();};palette.append(b);
    }
    const submit=node('button','作成して聖域へ　›');submit.type='submit';submit.className='mirror-submit';
    fields.append(originLabel,origins,choices,label,hairLabel,palette,node('small','作成時は無料。後から床屋で変更できます（1,000 G）。'),submit);
    form.append(stage,fields);refresh();
    const validate=installFormValidation(form);
    form.onsubmit=e=>{e.preventDefault();void run(async()=>{if(!validate())return;if((import.meta as any).env.DEV&&previewState){notice.textContent='デザイン確認用のためキャラクターは保存しません。';return;}const updated=await createFromLobby(world,{name:name.value.trim(),gender,race:race.id,hair_color:color.key},()=>!disposed&&form.isConnected);const created=updated.characters.find(c=>!state.characters.some(old=>old.id===c.id));if(!created)throw Error('キャラクター一覧を更新してください。');markTraining(created.id,true);
      characters({...updated,characters:updated.characters.map(c=>({...c,level:c.id===created.id?c.level??1:c.level??state.characters.find(old=>old.id===c.id)?.level}))});
      await enter(created.id,true);});};
    content.append(form,notice,button('キャラクター選択へ戻る',()=>characters(state)));
  };
  const servers=()=>{
    const token=++revision;
    shell('キャラクターを読み込み中…');
    notice.classList.remove('is-error');notice.setAttribute('role','status');
    notice.textContent='ログイン済み。キャラクター一覧を取得しています。';
    const retry=button('一覧を再読み込み',servers);
    content.append(notice);
    void lobbyCharacters().then(state=>{
      if(!disposed&&token===revision){
        const next=scene.registry.get('sanctuaryTownChoice');
        scene.registry.remove('sanctuaryTownChoice');
        if(dedicated&&next&&state.characters.some(c=>c.id===next)){
          currentCharacters=state;
          void run(()=>enter(next,false,true));
        }else characters(state);
      }
    }).catch(()=>{
      if(disposed||token!==revision)return;
      error(new Error('ログインは完了しました。キャラクター一覧を取得できなかったため、再読み込みしてください。'));
      content.append(retry);
    });
  };
  const run=async(fn:()=>Promise<void>)=>{if(busy||disposed)return;busy=true;notice.classList.remove('is-error');notice.setAttribute('role','status');notice.textContent='';try{await fn();}catch(e){error(e);}finally{busy=false;}};
  const auth=(mode:'login'|'signup'|'resend'='login',savedEmail='',feedback='')=>{
    const signup=mode==='signup',resend=mode==='resend';
    const title=resend?'確認メールの再送':signup?'アカウント作成':'オンラインにログイン';
    shell(title,mode);notice.textContent=feedback;
    const card=node('section');card.className='lobby-auth-card';card.setAttribute('aria-label',title);
    card.append(...Array.from(content.childNodes));content.append(card);content=card;
    for(const corner of ['tl','tr','bl','br']){const ornament=node('span');ornament.className=`auth-corner ${corner}`;ornament.setAttribute('aria-hidden','true');card.append(ornament);}
    if(!onlineConfigured){content.append(node('p','オンラインは準備中です。接続先の設定後に利用できます。'));return;}
    content.append(node('p',resend?'登録したメールアドレスに確認メールを送ります。':signup?'オンライン専用のアカウントを作成します。':'作成済みのアカウントでログインしてください。'));
    const form=node('form'),email=node('input'),password=node('input'),name=node('input'),confirmation=node('input');
    form.setAttribute('aria-label',title);
    email.type='email';email.autocomplete='email';email.required=true;email.value=savedEmail;
    password.type='password';password.autocomplete=signup?'new-password':'current-password';password.required=true;
    if(signup)password.minLength=8;
    name.maxLength=20;name.required=true;name.setAttribute('autocomplete','nickname');
    confirmation.type='password';confirmation.autocomplete='new-password';confirmation.required=true;
    const field=(label:string,input:HTMLInputElement)=>{
      const row=node('div');row.className='auth-field';const l=node('label');
      input.id=`auth-${mode}-${input===email?'email':input===confirmation?'confirmation':'password'}`;l.htmlFor=input.id;
      const glyph=node('span');glyph.className=input===email?'auth-mail-icon':'auth-lock-icon';glyph.setAttribute('aria-hidden','true');l.append(glyph,document.createTextNode(label));
      const wrap=node('div');wrap.className='auth-input-wrap';wrap.append(input);
      input.placeholder=input===email?'メールアドレスを入力':input===confirmation?'パスワードをもう一度入力':'パスワードを入力';
      if(input!==email){const reveal=button('',()=>{const show=input.type==='password';input.type=show?'text':'password';reveal.setAttribute('aria-pressed',String(show));reveal.setAttribute('aria-label',show?'パスワードを隠す':'パスワードを表示');});reveal.className='auth-reveal';reveal.setAttribute('aria-label','パスワードを表示');reveal.setAttribute('aria-pressed','false');wrap.append(reveal);}
      row.append(l,wrap);form.append(row);
    };
    field('メールアドレス',email);
    if(!resend)field(signup?'パスワード（8文字以上）':'パスワード',password);
    if(signup)field('パスワード（確認用）',confirmation);
    const submit=node('button',resend?'確認メールを送信':signup?'アカウントを作成':'ログイン');submit.type='submit';submit.classList.add('lobby-primary');finishLobbyButton(submit,submit.textContent??'ログイン','cyan');submit.querySelector('img')!.src='assets/ui/lobby-buttons/auth.svg';const loginIcon=node('span','↪');loginIcon.className='auth-submit-icon';loginIcon.setAttribute('aria-hidden','true');submit.querySelector('.lobby-button-caption')?.prepend(loginIcon);form.append(submit);
    const requireCaptcha=()=>{if(captchaSiteKey&&!captchaToken)throw new Error('本人確認が完了するまでお待ちください。');};
    const validate=installFormValidation(form);
    form.onsubmit=e=>{e.preventDefault();void run(async()=>{
      confirmation.setCustomValidity('');
      if(!validate())return;
      if(signup&&password.value!==confirmation.value){confirmation.setCustomValidity('パスワードが一致しません。');validate();return;}
      requireCaptcha();
      if(resend){
        const {error:e}=await online!.auth.resend({type:'signup',email:email.value.trim(),options:{captchaToken,emailRedirectTo:'https://charidungeon.com/'}});
        captcha?.reset();if(e)throw e;notice.textContent='確認メールを再送しました。メール内のリンクを開いてください。';return;
      }
      if(signup){
        const {data,error:e}=await online!.auth.signUp({email:email.value.trim(),password:password.value,options:{data:{language:emailLanguage()},emailRedirectTo:'https://charidungeon.com/',captchaToken}});
        captcha?.reset();if(e)throw e;
        password.value='';confirmation.value='';
        if(data.session){userId=data.session.user.id;servers();}
        else auth('login',email.value.trim(),'確認メールを送信しました。メール内で認証後、ログインしてください。');
        return;
      }
      const {data,error:e}=await online!.auth.signInWithPassword({email:email.value.trim(),password:password.value,options:{captchaToken}});
      captcha?.reset();
      if(e)throw new Error(e.message==='Email not confirmed'?'メールアドレスが未確認です。確認メールのリンクを開くか、再送してください。':e.message);
      userId=data.user.id;password.value='';servers();
    });};
    content.append(form,notice);
    if(captchaSiteKey){
      const challenge=node('div');challenge.className='auth-captcha';form.prepend(challenge);
      void mountCaptcha(challenge,token=>{captchaToken=token;}).then(handle=>{
        if(disposed||!challenge.isConnected)handle.destroy();else captcha=handle;
      }).catch(error);
    }
    const links=node('div');links.className='lobby-auth-links';
    if(!resend){
      links.append(node('p',signup?'すでにアカウントをお持ちの方':'アカウントをまだお持ちでない方'));
      links.append(button(signup?'ログイン画面へ':'新規アカウント作成へ',()=>auth(signup?'login':'signup',email.value)));
    }
    if(mode==='login')links.append(button('確認メールが届かない方',()=>auth('resend',email.value)));
    if(resend)links.append(button('ログイン画面へ戻る',()=>auth('login',email.value)));
    if(mode==='login'||signup){
      const google=button('Googleでログイン',()=>void run(async()=>{
        google.disabled=true;googleCaption.textContent='Googleへ移動中…';
        try{const redirect=new URL('auth-google.html',location.href);if(new URLSearchParams(location.search).get('mute')==='1')redirect.searchParams.set('mute','1');
          const {error:e}=await online!.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirect.href,queryParams:{prompt:'select_account'}}});if(e)throw e;
        }catch(e){google.disabled=false;googleCaption.textContent='Googleでログイン';throw e;}
      }));google.className='lobby-google';const googleCaption=node('span','Googleでログイン');const googleLogo=document.createElement('img');googleLogo.src='assets/ui/google-g.svg';googleLogo.alt='';googleLogo.width=20;googleLogo.height=20;google.replaceChildren(googleLogo,googleCaption);links.append(google);
      const microsoft=button('Microsoftでログイン',()=>void run(async()=>{
        microsoft.disabled=true;microsoftCaption.textContent='Microsoftへ移動中…';
        try{const redirect=new URL('auth-microsoft.html',location.href);if(new URLSearchParams(location.search).get('mute')==='1')redirect.searchParams.set('mute','1');
          const {error:e}=await online!.auth.signInWithOAuth({provider:'azure',options:{scopes:'email',redirectTo:redirect.href,queryParams:{prompt:'select_account'}}});if(e)throw e;
        }catch(e){microsoft.disabled=false;microsoftCaption.textContent='Microsoftでログイン';throw e;}
      }));microsoft.className='lobby-microsoft';const microsoftCaption=node('span','Microsoftでログイン');const microsoftLogo=document.createElement('img');microsoftLogo.src='assets/ui/microsoft.svg';microsoftLogo.alt='';microsoftLogo.width=20;microsoftLogo.height=20;microsoft.replaceChildren(microsoftLogo,microsoftCaption);links.append(microsoft);
    }
    for(const action of links.querySelectorAll('button:not(.lobby-google):not(.lobby-microsoft)')){(action as HTMLElement).dataset.authAction=action.textContent?.includes('新規')?'create':action.textContent?.includes('メール')?'mail':'login';}
    content.append(links);
    content.append(node('p','Chari Dungeon: ZERO のアカウントです。'));
    const privacy=node('a','プライバシーポリシー');privacy.href='privacy.html';privacy.target='_blank';privacy.rel='noopener';privacy.style.color='#a8dfff';privacy.style.fontSize='12px';content.append(privacy);
  };
  const preview=(import.meta as any).env.DEV&&location.hostname==='localhost'?previewState:undefined;
  if(preview)characters(preview);else auth();
  if(!preview)void online?.auth.getSession().then(({data})=>{if(!disposed&&data.session&&!data.session.user.is_anonymous){userId=data.session.user.id;servers();}}).catch(error);
  return close;
}
