/* inhalt.js – Inhalts-Pakete und Einstellungen aus dem Fork (oeffentliche Version, Stufe 4, 29.11.2026).
 * Liest /config.json (Standardwerte des Forks) und /content/index.json (Liste der Ansagen-Pakete),
 * laedt das gewaehlte Paket und ersetzt damit die Texte des Generators (MANTRA, MD, MST, TASKS).
 * Fehlt eine Datei oder ist sie kaputt: Hinweis, eingebaute Texte bleiben (Rueckfall).
 * Sicherheitswerte (Grenzen, 20 mm/s, Belastungsregeln) stehen NICHT in diesen Dateien.
 * Lizenz: CC BY-SA 4.0. */
/* toys.json (oeffentliche Version, G86/v7.27): synchron VOR dem Generator laden, damit die Toy-Listen von Anfang an stimmen.
 * Fehlt die Datei oder ist sie ungueltig, bleibt die eingebaute Liste. Werte werden geprueft (Namen ohne < >, Tiefen 3..40 cm). */
(function(){
  try{const x=new XMLHttpRequest();x.open('GET','/toys.json',false);x.send(null);if(x.status!==200)return;
    const d=JSON.parse(x.responseText),L=Array.isArray(d&&d.toys)?d.toys:[];
    const num=v=>{if(typeof v==='number')return v;const a=String(v||'').replace(/,/g,'.').match(/\d+(\.\d+)?/g);return a?Math.max(...a.map(Number)):NaN};
    const tm=[],tc=[];
    for(const t of L){const n=String(t&&t.name||'').replace(/[<>&"]/g,'').trim().slice(0,40);const ein=num(t.einfuehrbar),kr=num(t.bisKranz),dm=num(t.durchmesser);
      if(!n||!(ein>=3&&ein<=40))continue;const big=t.gross?1:0,on=(t.aktiv!==false&&!big)?1:0,rk=(dm>0?dm*dm:16)*ein;
      if(t.typ==='maschine'||t.typ==='beide'){let cap=Math.round(num(t.maxTiefe)>0?num(t.maxTiefe):ein-(kr>0?kr:0));cap=Math.max(3,Math.min(40,cap));
        const o={n,cap,on,rk};if(big)o.big=1;if(t.spot||t.prostata)o.spot=1;if(t.prostata)o.pspot=1;if(t.komplettRaus===false)o.nr=1;if(num(t.maxBpm)>0)o.maxb=num(t.maxBpm);tm.push(o)}
      if(t.typ==='reiten'||t.typ==='beide')tc.push({n,cap:Math.round(Math.min(40,ein)),on,big})}
    if(!tm.length||!tc.length)return;
    if(tm.length>1){let k=0;tm.forEach((t,i)=>{if(t.rk<tm[k].rk)k=i});tm[k].small=1}
    let h=0;const sig=JSON.stringify([tm.map(t=>[t.n,t.cap]),tc.map(t=>[t.n,t.cap])]);for(let i=0;i<sig.length;i++)h=(h*31+sig.charCodeAt(i))>>>0;
    window.TOYS_EXT={tm,tc,hash:h.toString(36).toUpperCase().slice(-4)};
  }catch(e){}
})();
(function(){
  const LS={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
  const INH={cfg:{},list:[],pack:null,err:[],voices:[],rules:[]};
  window.INH=INH;
  async function getJson(url){const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw new Error(url+': '+r.status);return r.json()}
  const fill=(t)=>String(t).replace(/\{name\}/g,INH.cfg.name||'').replace(/\{kosename\}/g,INH.cfg.kosename||INH.cfg.name||'').replace(/\s+([.,!?])/g,'$1').replace(/\s{2,}/g,' ').trim();
  // Texte pruefen: nur Strings, Laenge begrenzt, keine spitzen Klammern (Pakete koennen von Fremden kommen)
  const clean=(t)=>fill(String(t).replace(/[<>]/g,'').slice(0,200));
  const arr=(a)=>Array.isArray(a)&&a.length&&a.length<=60&&a.every(x=>typeof x==='string'&&x.trim())?a.map(clean):null;
  const esc=(t)=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Eigenes Paket (Datei-Import): liegt nur in diesem Browser, wird nirgends hochgeladen
  const CUST='inh_custom';
  function custGet(){try{const p=JSON.parse(LS.get(CUST)||'null');return p&&typeof p==='object'?p:null}catch(e){return null}}
  function custEntry(p){return {id:'eigen',name:'★ '+String(p.name||'Eigenes Paket').slice(0,60),sprache:(p.sprache==='en'?'en':'de'),eigen:true}}
  function put(target,src){if(!src||!Array.isArray(target))return false;target.splice(0,target.length,...src);return true}
  // Texte des Generators ersetzen (Arrays werden in-place gefuellt, Verweise bleiben gueltig)
  function apply(p){
    const ok=[];
    try{if(put(MANTRA,arr(p.mantra)))ok.push('Mantras')}catch(e){}
    try{if(put(MD,arr(p.mantraHart)))ok.push('harte Mantras')}catch(e){}
    try{if(put(TASKS,arr(p.aufgaben)))ok.push('Aufgaben')}catch(e){}
    try{if(p.stil){for(const k of ['s','d','x']){const a=arr(p.stil[k]);if(a&&Array.isArray(MST[k]))put(MST[k],a)}ok.push('Stil')}}catch(e){}
    INH.pack=p;INH.rules=[];try{kbDom()}catch(e){}try{uiSet(p.sprache==='en'?'en':'de')}catch(e){}return ok}
  function setList(){const c=custGet();INH.list=(INH.base||[]).concat(c?[custEntry(c)]:[])}
  function packsFor(lang){return INH.list.filter(x=>!lang||x.sprache===lang)}
  async function loadPack(id){
    const e=INH.list.find(x=>x.id===id);if(!e)return false;INH.cur=id;
    if(e.eigen){const p=custGet();if(!p){ui();return false}const ok=apply(p);ui();return ok.length>0}
    try{const p=await getJson('/content/'+e.datei);const ok=apply(p);
      if(p.uebersetzung){try{const u=await getJson('/content/'+p.uebersetzung);INH.rules=(u.regeln||[]).filter(x=>Array.isArray(x)&&x.length===2).map(([a,b])=>{try{return [new RegExp(a,'g'),b]}catch(e){return null}}).filter(Boolean)}catch(err){INH.err.push('Übersetzung: '+err.message)}}
      ui();return ok.length>0}
    catch(err){INH.err.push('Paket '+id+': '+err.message);ui();return false}}
  // ---------------------------------------------------------------- Stimme
  function voicesFor(lang){try{return speechSynthesis.getVoices().filter(v=>(v.lang||'').toLowerCase().startsWith(lang))}catch(e){return []}}
  // gewaehlte Stimme nur, wenn sie zur aktuellen Sprache passt (sonst liest z. B. eine deutsche Stimme englischen Text)
  // Automatisch (keine Stimme gewaehlt): passend zu pack.stimme (w/m). Browser melden kein Geschlecht -> bekannte Stimmennamen
  // (iOS/macOS, Windows, Edge „Natural“, Google, Android). Unbekannte Namen zaehlen nicht; nichts Passendes -> Browser-Standard.
  const VW=new Set('female weiblich frau woman samantha karen moira tessa fiona victoria allison ava susan zoe kate serena anna petra helena marlene vicki zira hazel hedda katja aria jenny michelle sonia libby amala seraphina louisa elke ingrid tanja sandy shelley flo grandma nicky kathy emily emma ana nora joanna kendra kimberly salli ivy amy olivia ruth maja vicki leni gisela christel klarissa'.split(' '));
  const VM=new Set('male männlich mann man daniel alex fred tom oliver arthur aaron gordon rishi lee markus yannick martin viktor david mark george stefan guy davis andrew brian christopher eric roger ryan thomas conrad killian kasper florian ralf reed rocko eddy grandpa ralph albert bruce junior matthew joey justin kevin hans bernd jonas'.split(' '));
  function vGender(v){const w=String(v.name||'').toLowerCase().split(/[^a-zäöü]+/);if(w.some(x=>VW.has(x)))return 'w';if(w.some(x=>VM.has(x)))return 'm';return ''}
  INH.autoVoice=function(){try{const g=INH.pack&&INH.pack.stimme;if(g!=='w'&&g!=='m')return null;const l=INH.lang()==='en'?'en':'de',main=l==='en'?'en-us':'de-de';
    const vs=voicesFor(l).filter(v=>vGender(v)===g);if(!vs.length)return null;
    {const P={en:{m:['daniel']}}[l],pr=P&&P[g]||[];for(const n of pr){const v=vs.find(v=>String(v.name||'').toLowerCase().split(/[^a-zäöü]+/).includes(n));if(v)return v}}   /* 12.12.: bevorzugte Stimme (Englisch maennlich: Daniel) */
    return vs.find(v=>(v.lang||'').toLowerCase().replace('_','-')===main&&v.localService)||vs.find(v=>(v.lang||'').toLowerCase().replace('_','-')===main)||vs[0]}catch(e){return null}};
  // gewaehlte Stimme nur, wenn sie zur aktuellen Sprache passt (sonst liest z. B. eine deutsche Stimme englischen Text); sonst automatisch
  INH.voice=function(){const n=LS.get('inh_voice');try{if(n){const v=speechSynthesis.getVoices().find(v=>v.name===n);if(v&&(v.lang||'').toLowerCase().startsWith(INH.lang()==='en'?'en':'de'))return v}}catch(e){}return INH.autoVoice()};
  // Phase 2: gesprochene Generator-Texte (deutsch) per Regel-Liste uebersetzen; was nicht passt, bleibt deutsch
  // Koerper-Angaben des Pakets (koerper.penis / koerper.cage, Standard true = Original Sissy). false -> Texte ohne Penis/Cage.
  const KBR={penis:[[/Hände weg vom Penis\./g,'Hände weg.'],[/Hände frei \(nie Penis\)\./g,'Hände frei.']],
    cage:[[/Cage bleibt an\. /g,''],[/Haut \+ Cage prüfen/g,'Haut prüfen'],[/Cage, /g,''],[/, Cage\b/g,'']]};
  INH.kb=function(t){t=String(t);const k=(INH.pack&&INH.pack.koerper)||{};for(const f of ['penis','cage'])if(k[f]===false)for(const [re,b] of KBR[f])t=t.replace(re,b);if(typeof k.spot==='string'&&k.spot&&k.spot!=='Prostata')t=t.replace(/Prostata/g,k.spot.replace(/[<>]/g,''));return t};
  INH.tr=function(t){t=INH.kb(t);for(const [re,b] of INH.rules)t=t.replace(re,b);try{if(window.UIL&&UIL.on)t=UIL.t(t)}catch(e){}return t};   // Ansagen: Regeln, dann Oberflaechen-Woerterbuch
  // Anzeige (Lauf-Bildschirm, Hinweise) ebenfalls filtern
  function kbDom(){
    for(const id of ['mantra','note','tier','phase','pat']){const e=document.getElementById(id);if(e&&!e._kb){e._kb=1;new MutationObserver(()=>{const t=e.textContent,n=INH.kb(t);if(n!==t)e.textContent=n}).observe(e,{childList:true,characterData:true,subtree:true})}}
    // Einstellungen: nur statische Texte mit „Prostata“ (Optionen, Ueberschriften, Labels) – Textknoten einzeln, Original gemerkt
    document.querySelectorAll('details.grp option, details.grp .k, details.grp label, .spotN').forEach(x=>{x.childNodes.forEach(n=>{if(n.nodeType!==3)return;if(n._kb0===undefined){if(!/Prostata/.test(n.nodeValue))return;n._kb0=n.nodeValue}n.nodeValue=INH.kb(n._kb0)})});
    document.querySelectorAll('p.warn').forEach(p=>{if(p._kb0===undefined)p._kb0=p.innerHTML;p.innerHTML=INH.kb(p._kb0)});
    document.querySelectorAll('textarea[placeholder]').forEach(x=>{if(x._kb0===undefined)x._kb0=x.placeholder;x.placeholder=INH.kb(x._kb0)})}
  INH.lang=function(){return (INH.pack&&INH.pack.sprache)||LS.get('inh_lang')||INH.cfg.sprache||'de'};

  // Oberflaeche Englisch: ui-lang.js (UIL); Koerper-Filter vor der Uebersetzung
  function uiSet(lang){try{if(window.UIL){UIL.pre=INH.kb;UIL.set(lang)}}catch(e){}}
  // ---------------------------------------------------------------- Oberflaeche (bei „Sprachansagen“)
  function ui(){
    const anchor=document.getElementById('say');if(!anchor)return;
    let box=document.getElementById('inhBox');
    if(!box){box=document.createElement('div');box.id='inhBox';box.style.margin='6px 0';
      const lab=anchor.closest('label')||anchor;lab.parentNode.insertBefore(box,lab.nextSibling)}
    const lang=LS.get('inh_lang')||INH.cfg.sprache||'de';
    const langs=[...new Set(INH.list.map(x=>x.sprache))];
    const cur=INH.cur||LS.get('inh_pack')||INH.cfg.paket||'';
    const vs=voicesFor(lang==='en'?'en':'de'),vsel=LS.get('inh_voice')||'';
    const hint=INH.pack&&INH.pack.stimme?(INH.pack.stimme==='m'?' (passt: männliche Stimme)':' (passt: weibliche Stimme)'):'';
    box.innerHTML=(INH.list.length?
      '<label>Sprache <select id="inhLang">'+langs.map(l=>'<option value="'+l+'"'+(l===lang?' selected':'')+'>'+({de:'Deutsch',en:'English'}[l]||l)+'</option>').join('')+'</select></label> '+
      '<label>Ansagen <select id="inhPack">'+packsFor(lang).map(x=>'<option value="'+esc(x.id)+'"'+(x.id===cur?' selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label><br>':'')+
      '<label>Eigenes Paket <input type="file" id="inhFile" accept=".json,application/json" style="max-width:12em"></label>'+(custGet()?' <button type="button" id="inhDel">entfernen</button>':'')+'<br>'+
      '<label>Stimme <select id="inhVoice"><option value="">Automatisch</option>'+vs.map(v=>'<option value="'+esc(v.name)+'"'+(v.name===vsel?' selected':'')+'>'+esc(v.name)+'</option>').join('')+'</select></label> <button type="button" id="inhTry">▶ Probe</button>'+hint+
      (function(){const a=INH.autoVoice&&INH.autoVoice();return a?'<div class="k">Automatisch = '+esc(a.name)+'</div>':''})()+
      (INH.err.length?'<div class="k" style="color:#e88">Inhalt: '+esc(INH.err.join(' · '))+' – eingebaute Texte bleiben.</div>':'');
    const L=document.getElementById('inhLang');if(L)L.onchange=()=>{LS.set('inh_lang',L.value);const p=packsFor(L.value)[0];if(p){LS.set('inh_pack',p.id);loadPack(p.id)}else ui()};
    const P=document.getElementById('inhPack');if(P)P.onchange=()=>{LS.set('inh_pack',P.value);loadPack(P.value)};
    const F=document.getElementById('inhFile');if(F)F.onchange=()=>{const f=F.files&&F.files[0];if(!f)return;
      if(f.size>100000){INH.err.push('Paket zu groß (max. 100 kB)');ui();return}
      f.text().then(t=>{let p;try{p=JSON.parse(t)}catch(e){INH.err.push('Paket ist kein gültiges JSON');ui();return}
        const n=['mantra','mantraHart','aufgaben'].filter(k=>arr(p[k])).length+(p.stil&&['s','d','x'].some(k=>arr(p.stil[k]))?1:0);
        if(!p||typeof p!=='object'||!n){INH.err.push('Paket enthält keine gültigen Texte (siehe content/vorlage.json)');ui();return}
        delete p.uebersetzung;LS.set(CUST,JSON.stringify(p));INH.err=INH.err.filter(x=>!/^Paket/.test(x));
        setList();LS.set('inh_lang',custEntry(p).sprache);LS.set('inh_pack','eigen');loadPack('eigen')})};
    const D=document.getElementById('inhDel');if(D)D.onclick=()=>{try{localStorage.removeItem(CUST)}catch(e){}if(LS.get('inh_pack')==='eigen'){try{localStorage.removeItem('inh_pack')}catch(e){}}location.reload()};
    const V=document.getElementById('inhVoice');if(V)V.onchange=()=>{LS.set('inh_voice',V.value)};
    /* Stimmen-Probe (12.12.): spricht einen kurzen Satz mit der gewaehlten Stimme (Automatisch = Stimme passend zum Paket) */
    const TB=document.getElementById('inhTry');if(TB)TB.onclick=()=>{try{speechSynthesis.cancel();const en=INH.lang()==='en',u=new SpeechSynthesisUtterance(en?'This is how I sound. Breathe calmly, relax the pelvis.':'So klinge ich. Ruhig atmen, Becken lösen.');
      const n=V&&V.value,v=n?speechSynthesis.getVoices().find(x=>x.name===n):INH.autoVoice();if(v)u.voice=v;u.lang=v?v.lang:(en?'en-US':'de-DE');speechSynthesis.speak(u)}catch(e){}};
  }
  // ---------------------------------------------------------------- Start
  async function start(){
    try{INH.cfg=await getJson('/config.json')}catch(e){INH.cfg={};INH.err.push('config.json fehlt oder kaputt')}
    // Standardwerte des Forks nur, wenn im Geraet noch nichts gespeichert ist
    try{const w=INH.cfg.iphoneWeg,e=document.getElementById('aulost');if(e&&w&&!LS.get('au_lost')&&[...e.options].some(o=>o.value===w))e.value=w}catch(e){}
    try{const ix=await getJson('/content/index.json');INH.base=Array.isArray(ix.pakete)?ix.pakete.filter(x=>x&&x.id&&x.datei&&x.sprache&&x.id!=='eigen'):[]}catch(e){INH.base=[];INH.err.push('content/index.json fehlt oder kaputt')}
    setList();
    const want=LS.get('inh_pack')||INH.cfg.paket;
    if(want&&INH.list.some(x=>x.id===want))await loadPack(want);else ui();
    try{speechSynthesis.onvoiceschanged=()=>ui()}catch(e){}
  }
  if(document.readyState==='complete')start();else window.addEventListener('load',start);
})();
