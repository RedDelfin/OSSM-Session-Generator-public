/* ui-lang.js – Oberflaeche Englisch (Phase 2b, 30.11.2026), fuer alle Seiten.
 * content/en/ui.json: „exakt“ (Zahlen als #) und „phrasen“ (Bausteine fuer zusammengesetzte Texte, laengste zuerst).
 * Uebersetzt Textknoten, Platzhalter, Titel, Seitentitel und alert/confirm/prompt; das deutsche Original bleibt am Knoten (Rueckweg).
 * Generator: Sprache kommt vom Ansagen-Paket (inhalt.js). Andere Seiten: gespeicherte Wahl (ui_lang), sonst Englisch; kleiner DE/EN-Knopf.
 * Lizenz: CC BY-SA 4.0. */
(function(){
  const UI={on:false,ex:null,ph:[],cache:new Map(),obs:null,pre:null,set:null};window.UIL=UI;
  const NUM=/\d+(?:[.,]\d+)?/g,SKIP={SCRIPT:1,STYLE:1,TEXTAREA:1,CODE:1};
  function T(t0){
    if(!UI.on||!t0)return t0;const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(t0),core=m[2];
    if(!core||!/[A-Za-zÄÖÜäöüß]/.test(core))return t0;
    if(UI.cache.has(core))return m[1]+UI.cache.get(core)+m[3];
    const src=UI.pre?UI.pre(core):core,nums=src.match(NUM)||[],key=src.replace(NUM,'#');let out;
    if(UI.ex.has(key)){let i=0;out=UI.ex.get(key).replace(/#/g,()=>nums[i++]!==undefined?nums[i-1]:'#')}
    else{out=src;for(const [re,b] of UI.ph)out=out.replace(re,b)}
    out=out.replace(/(\d),(\d)/g,'$1.$2');
    if(UI.cache.size>5000)UI.cache.clear();UI.cache.set(core,out);return m[1]+out+m[3]}
  UI.t=T;
  /* Bericht (reiner Text in Textfeldern): eigene Liste „bericht“ in ui.json, nur ganze Woerter, laengste zuerst. Eigene Notizen bleiben unveraendert.
     Gespeichert wird immer das deutsche Original, uebersetzt wird nur die Anzeige/Kopie. */
  UI.rep=function(txt){
    if(!UI.on||!txt||!UI.br)return txt;let frei=false;
    const w=x=>{for(const [re,b] of UI.br)x=x.replace(re,(m,v)=>v+b);return x},t=x=>T(x);
    return String(txt).split('\n').map(z=>{
      const n=/^(Notiz|Auslöser|Manuell): ([\s\S]*)$/.exec(z);if(n){frei=n[1]==='Notiz';return({Notiz:'Note','Auslöser':'Trigger',Manuell:'Manual'})[n[1]]+': '+n[2]}
      if(frei){if(z===''||/^(---|Session gut \(1)/.test(z))frei=false;else return z}
      if(/^\s*(Code|Version): /.test(z))return z;
      let q=/^\[(.*) \| (.*)\]$/.exec(z);if(q)return '['+t(q[1])+' | '+t(q[2])+']';
      if(z.startsWith('Stellungen: '))return 'Positions: '+z.slice(12).split(' / ').map(t).join(' / ');
      return z.split(' | ').map(x=>{const g=/^(.*gesagt: „)(.*)$/.exec(x);if(g)return 'said: “'+g[2];
        const c=/^(.*?)Stopp-Karte: (.*)$/.exec(x);if(c)return w(c[1])+'Stop card: '+t(c[2]).split(/[→,]/)[0].trim();   // Kartentext ist gekuerzt gespeichert
        return t(w(x))}).join(' | ')}).join('\n')};
  function node(n){const p=n.parentElement;if(!p||SKIP[p.tagName]||p.closest('[data-noui]'))return;
    if(n.__en!==undefined&&n.nodeValue===n.__en)return;n.__de=n.nodeValue;const v=T(n.__de);n.__en=v;if(v!==n.nodeValue)n.nodeValue=v}
  function el(e){for(const a of ['placeholder','title']){if(!e.hasAttribute||!e.hasAttribute(a))continue;const k='__de_'+a,ke='__en_'+a,cur=e.getAttribute(a);
    if(e[ke]!==undefined&&cur===e[ke])continue;e[k]=cur;const v=T(cur);e[ke]=v;if(v!==cur)e.setAttribute(a,v)}}
  function walk(r){if(!r)return;if(r.nodeType===3){node(r);return}if(r.nodeType!==1||SKIP[r.tagName])return;
    el(r);const w=document.createTreeWalker(r,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);let n;while(n=w.nextNode()){if(n.nodeType===3)node(n);else el(n)}}
  function restore(){const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);let n;
    while(n=w.nextNode()){if(n.nodeType===3){if(n.__de!==undefined&&n.nodeValue===n.__en)n.nodeValue=n.__de;delete n.__en}
      else for(const a of ['placeholder','title'])if(n['__de_'+a]!==undefined&&n.getAttribute(a)===n['__en_'+a]){n.setAttribute(a,n['__de_'+a]);delete n['__en_'+a]}}
    if(document.__deTitle)document.title=document.__deTitle}
  async function load(){if(UI.ex)return true;try{const r=await fetch('/content/en/ui.json',{cache:'no-cache'});if(!r.ok)throw 0;const u=await r.json();
    UI.ex=new Map(Object.entries(u.exakt||{}));
    UI.ph=Object.entries(u.phrasen||{}).sort((a,b)=>b[0].length-a[0].length).map(([a,b])=>{let i=0;
      const re=new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/#/g,'(\\d+(?:[.,]\\d+)?)'),'g');return [re,b.replace(/#/g,()=>'$'+(++i))]});
    const L='A-Za-zÄÖÜäöüß';UI.br=Object.entries(u.bericht||{}).sort((a,b)=>b[0].length-a[0].length).map(([a,b])=>[new RegExp((new RegExp('^['+L+']').test(a)?'(^|[^'+L+'])':'()')+a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(new RegExp('['+L+']$').test(a)?'(?!['+L+'])':''),'g'),b]);
    return true}catch(e){return false}}
  UI.set=async function(lang){
    if(lang==='en'){if(!(await load()))return;UI.on=true;UI.cache.clear();if(!document.__deTitle)document.__deTitle=document.title;document.title=T(document.__deTitle);document.documentElement.lang='en';walk(document.body);
      if(!UI.obs){UI.obs=new MutationObserver(ms=>{if(!UI.on)return;for(const m of ms){if(m.type==='characterData')node(m.target);else if(m.type==='attributes')el(m.target);else m.addedNodes.forEach(walk)}});
        UI.obs.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','title']})}}
    else if(UI.on){UI.on=false;restore();document.documentElement.lang='de'}
    const b=document.getElementById('uilBtn');if(b)b.textContent=UI.on?'DE':'EN';try{window.dispatchEvent(new Event('uilang'))}catch(e){}};
  for(const f of ['alert','confirm','prompt']){const o=window[f];if(typeof o==='function')window[f]=function(m,...r){return o.call(window,UI.on?T(String(m)):m,...r)}}
  // Seiten ohne Ansagen-Paket: eigene Wahl + Knopf
  function auto(){if(document.getElementById('say'))return;   // Generator: Sprache kommt von inhalt.js
    let l=null;try{l=localStorage.getItem('ui_lang')}catch(e){}if(!l)l='en';   // oeffentlich: Standard Englisch (12.12.)
    const b=document.createElement('button');b.id='uilBtn';b.type='button';b.setAttribute('data-noui','');b.textContent='EN';
    b.style.cssText='position:fixed;top:6px;right:6px;z-index:9999;padding:4px 8px;font-size:12px;border-radius:6px;opacity:.75';
    b.onclick=()=>{const n=UI.on?'de':'en';try{localStorage.setItem('ui_lang',n)}catch(e){}UI.set(n)};document.body.appendChild(b);UI.set(l)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',auto);else auto();
})();
