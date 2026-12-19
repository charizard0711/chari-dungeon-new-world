// DOM controls created after login share the Phaser dictionary. Keep user content literal.
export function localizeControls(translate:(text:string)=>string){
 const selector='button,label,option,h1,h2,h3,h4,legend,th,.aq-step,.town-entry-caption,.zero-game-header,.town-chat-tabs,.movement-pad-setting,.combat-readout,.zero-hud-caption,.town-equipment-ui>.town-set-links,.gear-stats,.gear-meta,.gear-sub,.lobby-content>p,.redesign-section,.town-skill-socket,[data-i18n]';
 const ignore='[translate="no"],script,style,textarea,[contenteditable=true],.town-chat-log,.online-character-card strong,.aq-list form,.guild-member,.friend-name';
 const sources=new WeakMap<Node,{original:string;shown:string}>();
 function update(n:Node){
  const host=n instanceof Attr?n.ownerElement:n.parentElement;
  if(!host||!n.nodeValue)return;
  const current=n.nodeValue??'',last=sources.get(n);
  if(!last&&!/[ぁ-龯]/.test(current))return;
  if(host.closest(ignore)||(!(n instanceof Attr)&&!host.closest(selector)))return;
  const original=last?.shown===current?last.original:current;
  const shown=original.replace(/^(\s*)([\s\S]*?)(\s*)$/,(_,a,t,b)=>a+translate(t)+b);
  sources.set(n,{original,shown});
  if(current!==shown)n.nodeValue=shown;
 }
 const attrs=['title','placeholder','aria-label'];
 function walk(root:Node){
  if(root.nodeType===Node.TEXT_NODE){update(root);return}
  if(!(root instanceof HTMLElement))return;
  const iter=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  let child:Node|null=root;
  do{
   if(child.nodeType===Node.TEXT_NODE)update(child);
   else if(child instanceof HTMLElement)for(const key of attrs){const a=child.getAttributeNode(key);if(a)update(a)}
   child=iter.nextNode();
  }while(child);
 }
 const observer=new MutationObserver(records=>{
  for(const r of records){
   if(r.type==='attributes'){const a=(r.target as Element).getAttributeNode(r.attributeName!);if(a)update(a)}
   else if(r.type==='characterData')update(r.target);
   else for(const n of r.addedNodes)if(n.isConnected)walk(n);
  }
 });
 function sync(){
  observer.disconnect();
  walk(document.body);
  if(document.documentElement.lang!=='ja')observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributeFilter:attrs});
 }
 window.addEventListener('chari-language-changed',sync);
 sync();
}
