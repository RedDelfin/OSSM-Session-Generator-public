/* Fernbedienung empfangen (R0, Modus „Direkt“) – Teil des Generators (F2).
   Konzept: interne Entwicklungsnotizen. Version fh1 (23.11.2026).
   Partner schickt Absichten {bpm, depth (cm im Körper), stroke (cm), sensation, pattern, run, stop}.
   Hier: kappen auf Generator-Grenzen (F12), Erhöhungen sanft (Tiefe -> Hub -> Tempo -> Sensation; +5 BPM/s, +0,5 cm/s),
   Senkungen sofort, Burst/Extrem-Dauer (über 120 BPM max. 60 s, über 160 max. 30 s), Partner weg (6 s) ->
   sanft auf 30 BPM, nach 60 s Pause (F13). Nutzt Generator-Globale: $, AU, auW, auLog, alertMsg, cmNum, running. */
(function(){
if(new URLSearchParams(location.search).get('pm')==='1')return;   // v7.8: Partner-Modus (iframe) ist kein Host
const FH={ws:null,room:null,key:null,token:null,exp:0,ping:null,retry:null,peers:{},allowed:false,on:false,
  tgt:{bpm:30,depth:3,hub:2,sens:0,pat:0,run:false},cur:null,lastP:0,lostAt:0,loop:null,hiS:0,cool:0,lastState:'',sent:{}};
const LS='maschine_fern';
const el=id=>document.getElementById(id);
function save(){try{localStorage.setItem(LS,JSON.stringify({room:FH.room,key:FH.key,token:FH.token,wtoken:FH.wtoken||'',exp:FH.exp}))}catch(e){}}
function loadFH(){try{const o=JSON.parse(localStorage.getItem(LS)||'null');if(o&&o.room&&o.exp>Date.now()){Object.assign(FH,o);return true}}catch(e){}return false}
function link(){return location.origin+'/partner.html?r='+FH.room+'&t='+FH.token}
// 26.11.: eigener Zuschauer-Link (Token kann nie Mitspieler werden)
function wlink(){return FH.wtoken?location.origin+'/partner.html?r='+FH.room+'&t='+FH.wtoken+'&w=1':''}
function ui(){
  try{pvRunUi()}catch(e){}
  const p=FH.peers||{};
  el('fhSt').textContent=!FH.room?'kein Raum':(!FH.ws||FH.ws.readyState!==1)?'Raum getrennt':
    ('Raum verbunden · Mitspieler '+(p.partner?'da':'–')+' · Zuschauer '+(p.watchers||0)+' · Kamera '+camSum(p)+' · Steuerung '+(p.allowed?'FREI':'gesperrt')+(FH.on?' · Direkt läuft':''));
  el('fhLink').value=FH.room?link():'';{const w=el('fhLinkW');if(w)w.value=FH.room?wlink():''}
  el('fhAllow').textContent=p.allowed?'Partner aus':'Partner darf steuern';
  el('fhRun').textContent=FH.on?'Direkt beenden':'Direkt starten';
  {const a=el('msAus');if(a)a.textContent=p.allowed?'Partner aus':'Partner darf steuern';   // v7.7g: Mitspielen-Karte wie Startseite
   const s=el('msPeer');if(s)s.textContent=(!FH.ws||FH.ws.readyState!==1)?'Raum getrennt':'Partner '+(p.partner?'verbunden':'getrennt')+' · '+(p.allowed?'darf steuern':'gesperrt')}
}
async function makeRoom(){
  try{const r=await fetch('/api/room',{method:'POST'});const o=await r.json();if(!o.room)throw new Error(o.e||'Fehler');
    FH.room=o.room;FH.key=o.hostKey;FH.token=o.partnerToken;FH.wtoken=o.watchToken||'';FH.exp=o.expires;save();connect();ui()}
  catch(e){alertMsg('Raum anlegen fehlgeschlagen: '+e.message)}}
function wsSend(o){if(FH.ws&&FH.ws.readyState===1)FH.ws.send(JSON.stringify(o))}
function connect(){
  if(!FH.room)return;clearTimeout(FH.retry);
  // 24.11.: alten Socket ohne Neuverbinde-Schleife schliessen (sonst ersetzt er nach 3 s den neuen -> Freigabe weg)
  try{if(FH.ws){FH.ws.onclose=null;FH.ws.onmessage=null;FH.ws.close()}}catch(e){}
  const proto=location.protocol==='https:'?'wss':'ws';
  const ws=new WebSocket(proto+'://'+location.host+'/api/room/'+FH.room+'/ws?role=host&key='+FH.key);FH.ws=ws;
  ws.onopen=()=>{FH.fails=0;clearInterval(FH.ping);FH.ping=setInterval(()=>wsSend({t:'ping'}),1000);if(!FH.wtoken)wsSend({t:'wtoken'});camVisSend();if(qrOpen()&&FH.qrRoom!==FH.room){FH.qrWant=true;wsSend({t:'camKey'})}ui();try{chSendOn();chRender()}catch(e){}};
  ws.onclose=e=>{if(FH.ws!==ws)return;clearInterval(FH.ping);ui();hvConn();if(e.code===4000)return;   // ersetzt
    if(e.code===1008||e.code===4003){return}
    FH.fails=(FH.fails||0)+1;   // 30.11.: nach 3 Fehlversuchen pruefen, ob der Raum geloescht wurde (7 Tage ohne Verbindung)
    if(FH.fails===3){const rm=FH.room;fetch('/api/room/'+rm,{cache:'no-store'}).then(r=>r.json()).then(o=>{if(o&&o.ok===false&&FH.room===rm){clearTimeout(FH.retry);FH.room='';FH.key='';FH.token='';FH.wtoken='';save();ui();alertMsg('Der Raum war 7 Tage unbenutzt und wurde gelöscht. Bitte „Raum anlegen“ und den neuen Link teilen.')}}).catch(()=>{})}
    FH.retry=setTimeout(connect,3000)};
  ws.onerror=()=>{};
  ws.onmessage=ev=>{let m;try{m=JSON.parse(ev.data)}catch(e){return}
    if(m.t==='peers'){const was=FH.peers.partner;FH.peers=m;if(qrOpen()&&FH.qrKey&&FH.qrRoom===FH.room)setTimeout(()=>qrShow(FH.qrKey),0);FH.allowed=!!m.allowed;
      if(was&&!m.partner)partnerLost('Mitspieler getrennt');if(m.partner&&!was){FH.posLsent=false;FH.svgSent=null;hvNote('Mitspieler verbunden');try{say('Mitspieler verbunden')}catch(e){}try{if(window.planToysMsg)wsSend(planToysMsg())}catch(e){}}if(m.partner)FH.lastP=Date.now();ui();hvConn()}
    else if(m.t==='p_ping'){FH.lastP=Date.now();if(FH.lostAt){FH.lostAt=0;auLog('Fernbedienung: Mitspieler wieder da (bleibt in Pause bis Start)')}}
    else if(m.t==='intent')onIntent(m);
    else if(m.t==='ecode')psRecv(m);
    else if(m.t==='sig'){if(m.role==='camera')pvSig(m);else taSig(m)}
    else if(m.t==='chat')chAdd(m);
    else if(m.t==='plan'){const ok=!!(window.planReceive&&window.planReceive(m.code,m.nm));wsSend({t:'planAck',ok})}   // v7.30 Session-Plan
    else if(m.t==='auftrag'){const ok=!!(window.aufReceive&&window.aufReceive(m.code,m.nm));wsSend({t:'auftragAck',ok})}   // v7.14 N2
    else if(m.t==='camst'){FH.cams=FH.cams||{};FH.cams[m.cam||1]={n:m.n,video:m.video,mic:m.mic};ui()}
    else if(m.t==='camKey'&&FH.qrWant){FH.qrWant=false;qrShow(m.key)}   // v7.15
    else if(m.t==='camKey'){if(qrOpen())qrShow(m.key);   // v7.15b: neue Kamera-Links -> offene QR-Codes sofort neu
      const cn=+(el('fhCamNo')&&el('fhCamNo').value)||1,l=location.origin+'/camera.html?r='+FH.room+'&k='+m.key+'&n='+cn;try{navigator.clipboard.writeText(l)}catch(e){}const f=el('fhCamL');if(f)f.value=l;alertMsg('Link für Kamera '+cn+' kopiert. Auf dem Gerät öffnen, „Kamera starten“. Am PC weitere Webcams mit „+ weitere Kamera“.')}
    else if(m.t==='wtoken'){FH.wtoken=m.token;save();ui()}
    else if(m.t==='token'){FH.token=m.token;if(m.wtoken)FH.wtoken=m.wtoken;FH.exp=m.expires;save();ui();alertMsg('Neuer Link erzeugt. Alte Verbindungen sind getrennt.')}};
}
// ---------- N24 (v7.13): mehrere Kameras – Freigabe fuer Zuschauer, Status, Vorschau ----------
function camVis(){const v=cfgGet().camVis;return v&&typeof v==='object'?Object.assign({},v):{1:true}}   // Standard: nur Kamera 1 fuer Zuschauer
function camVisSend(){wsSend({t:'camvis',vis:camVis()})}
function camSum(p){const L=((p&&p.list)||[]).filter(x=>x.role==='camera').map(x=>x.no||1).sort();if(!L.length)return '–';const C=FH.cams||{},V=camVis();
  return L.map(n=>'K'+n+(C[n]?(C[n].video?' an '+C[n].n:' Bild aus'):' da')+(V[n]?'':' (nur Mitspieler)')).join(', ')}
// Vorschau: kleine Bilder aller Kameras zum Ausrichten; schaltet nach 60 s selbst ab (iPhone entlasten – BLE/Steuerung laufen nebenbei)
const PV={on:false,c:{},t:null};
function pvStart(bid){const cams=((FH.peers&&FH.peers.list)||[]).filter(x=>x.role==='camera');if(!cams.length){alertMsg('Keine Kamera im Raum.');return}
  PV.on=true;PV.box=bid||'fhPvBox';const box=el(PV.box);box.style.display='grid';box.innerHTML='';for(const b of ['fhPv','fhPv2'])if(el(b))el(b).textContent='Vorschau aus';
  for(const c of cams)wsSend({t:'sig',to:c.id,data:{type:'prev',on:true}});clearTimeout(PV.t);PV.t=setTimeout(pvStop,60000)}
function pvStop(){PV.on=false;clearTimeout(PV.t);for(const id in PV.c){try{PV.c[id].pc.close()}catch(e){}wsSend({t:'sig',to:id,data:{type:'prev',on:false}})}PV.c={};
  for(const id of ['fhPvBox','fhPvBox2']){const box=el(id);if(box){box.innerHTML='';box.style.display='none'}}for(const b of ['fhPv','fhPv2'])if(el(b))el(b).textContent='Kameras zeigen (60 s)'}
// v7.13a: Vorschau auch im Lauf-Bildschirm (waehrend der Session, z. B. beim Stellungswechsel)
function pvRunUi(){const eb=el('endbtn');if(!eb)return;let r=el('pvRun');
  if(!r){r=document.createElement('div');r.id='pvRun';r.style.cssText='display:none;margin-top:10px';
    r.innerHTML='<button class="s" id="fhPv2" style="width:98%">Kameras zeigen (60 s)</button><div id="fhPvBox2" style="display:none;margin-top:4px;grid-template-columns:1fr 1fr;gap:4px"></div>';
    const ta=el('taRun');(ta||eb).parentNode.insertBefore(r,(ta||eb).nextSibling);el('fhPv2').onclick=()=>PV.on?pvStop():pvStart('fhPvBox2')}
  r.style.display=FH.peers&&FH.peers.camera?'':'none';if(!(FH.peers&&FH.peers.camera)&&PV.on)pvStop()}
async function pvSig(m){const d=m.data||{};if(d.type!=='offer'||!PV.on)return;   // Kameras bieten dem Generator nur auf Anfrage an
  const id=m.from,n=(((FH.peers&&FH.peers.list)||[]).find(x=>x.id===id)||{}).no||d.cam||1;
  if(PV.c[id])try{PV.c[id].pc.close()}catch(e){}
  const pc=new RTCPeerConnection({iceServers:TICE}),v=document.createElement('video');v.autoplay=true;v.muted=true;v.setAttribute('playsinline','');v.style.cssText='width:100%;aspect-ratio:16/9;background:#000;border-radius:6px';
  const w=document.createElement('div');w.style.position='relative';w.innerHTML='<span style="position:absolute;left:4px;top:2px;font-size:12px;background:#000a;padding:1px 5px;border-radius:5px;z-index:1">K'+n+'</span>';w.appendChild(v);
  const box=el(PV.box||'fhPvBox');if(box){box.appendChild(w);[...box.children].sort((a,b)=>a.textContent<b.textContent?-1:1).forEach(x=>box.appendChild(x))}
  PV.c[id]={pc,w};pc.ontrack=e=>{if(e.track.kind==='video'){v.srcObject=new MediaStream([e.track]);v.play().catch(()=>{})}};
  try{await pc.setRemoteDescription({type:'offer',sdp:d.sdp});await pc.setLocalDescription(await pc.createAnswer());await taWait(pc);
    wsSend({t:'sig',to:id,data:{type:'answer',sdp:pc.localDescription.sdp}})}catch(e){auLog('Vorschau K'+n+': '+e.message)}}
// v7.15: QR-Codes je Kamera – Handy scannt mit der Kamera-App, oeffnet die Kamera-Seite mit Nummer
function qrSvg(text){if(!window.QRMake)return '';const q=window.QRMake(text,'M'),n=q.getModuleCount(),z=4,W=n+2*z;let d='';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+='M'+(c+z)+' '+(r+z)+'h1v1h-1z';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+W+'" style="width:100%;height:auto;background:#fff;border-radius:6px" shape-rendering="crispEdges"><path d="'+d+'" fill="#000"/></svg>'}
function qrOpen(){const b=el('fhQrBox');return !!(b&&b.style.display!=='none')}
function qrShow(key){const b=el('fhQrBox');if(!b)return;FH.qrKey=key;FH.qrRoom=FH.room;const used=((FH.peers&&FH.peers.list)||[]).filter(x=>x.role==='camera').map(x=>x.no||1);
  b.innerHTML=[1,2,3,4].map(n=>{const l=location.origin+'/camera.html?r='+FH.room+'&k='+key+'&n='+n;return '<div style="text-align:center"><b>Kamera '+n+'</b>'+(used.includes(n)?' <span class="k">(verbunden)</span>':'')+qrSvg(l)+'</div>'}).join('')+
   '<div class="k" style="grid-column:1/3;font-size:12px">Mit der Handy-Kamera scannen → Link öffnen → „Kamera starten“. Gilt für diesen Raum; nach „Raum anlegen“ oder „Kamera-Links neu“ neu scannen.</div>';
  b.style.display='grid'}
// ---------- Grenzen (Generator, F12) ----------
function flim(){
  const E=Math.max(0,cmNum('entry')||0),tr=(AU.last&&AU.last.tr>0)?AU.last.tr/10:12.25;
  const dMax=Math.min(cmNum('gtfc')||99,Math.max(0,tr-E));
  const hMax=Math.min(cmNum('ghbc')||99,tr);
  const bMax=Math.min(+(el('gsp').value)||240,240);
  return{E,dMax,hMax,bMax,h140:cmNum('hc140c')||99,tr}}
function clampT(t){const L=flim();
  t.depth=Math.max(0,Math.min(L.dMax,+t.depth||0));
  t.hub=Math.max(.5,Math.min(L.hMax,+t.hub||.5,Math.max(.5,t.depth)));   // 24.11.: Hub nie über die Tiefe im Körper (nie ungewollt raus)
  t.bpm=Math.max(5,Math.min(L.bMax,+t.bpm||5));
  if(t.bpm>=140)t.hub=Math.min(t.hub,L.h140);
  t.sens=Math.max(-100,Math.min(100,+t.sens||0));t.pat=Math.max(0,Math.min(6,Math.round(+t.pat||0)));return t}
function onIntent(m){
  if(AB.on&&m.stop!==true)return;   // 27.11.: waehrend Abbruch nur noch STOPP
  if(m.act==='abbruch'){abortSess();return}   // 27.11.: Abbruch geht wie STOPP immer (ohne Freigabe)
  if(MS.on){msIntent(m);return}
  // R2 vor dem Start: Schlange fuellen (erlaubt mit „Partner darf steuern“ oder „Partner darf Einstellungen schicken“)
  if(m.act==='kq'&&window.r2Op&&!(typeof running!=='undefined'&&running)){
    if(!FH.allowed&&!cfgGet().pset){wsSend({t:'state',mode:'mitspielen',note:'Nicht möglich: Schlange erst mit Freigabe deines Gegenübers'});return}
    const r=r2Op(m.kq||{});if(r)wsSend({t:'state',mode:'mitspielen',note:'Nicht möglich: '+r});PS.last='';return}
  if(m.stop===true){FH.tgt.run=false;FH.seq=null;auW('OFF');FH.sent.on=false;auLog('Fernbedienung: STOPP vom Mitspieler');return}
  if(!FH.on||!FH.allowed)return;
  if(m.act==='raus'){rausStart();return}
  if(FH.seq)return;   // waehrend Raus-und-rein keine anderen Absichten
  const t=FH.tgt;
  if('bpm' in m)t.bpm=m.bpm;if('depth' in m)t.depth=m.depth;if('stroke' in m)t.hub=m.stroke;
  if('sensation' in m)t.sens=m.sensation;if('pattern' in m)t.pat=m.pattern;if('run' in m)t.run=!!m.run;
  if(typeof m.pos==='string'&&m.pos&&m.pos!==FH.pos){const L=posList();if(L.includes(m.pos)){FH.pos=m.pos;try{say('Stellung: '+m.pos)}catch(e){}hvNote('Stellung: '+m.pos)}}
  FH.req=Object.assign({},t);
  clampT(t);FH.lostAt=0;FH.lastP=Date.now()}
function partnerLost(why){if(!FH.on||FH.lostAt)return;FH.lostAt=Date.now();hvNote('Mitspieler weg – sanft auf 30 BPM, nach 60 s Pause');try{say('Mitspieler weg')}catch(e){}auLog('Fernbedienung: '+why+' -> sanft auf 30 BPM, nach 60 s Pause');alertMsg('Mitspieler weg: sanft auf 30 BPM, nach 60 s Pause.')}
// ---------- Raus und rein (24.11.): gesteuerter Ablauf in der StrokeEngine ----------
// Maschine steht (Speed 0), Tiefe folgt mit 20 mm/s (OSSM-Patch): raus bis 3 cm vor den Eintritt,
// 1 s warten, langsam wieder auf die Tiefe, dann weiter wie vorher.
function rausStart(){if(FH.seq||!FH.on)return;const L=flim();const outMm=Math.max(0,Math.round((L.E-3)*10)),inMm=Math.round((FH.cur.depth+L.E)*10);
  FH.seq={ph:0,t:Date.now(),outMm,inMm,run:!!FH.sent.on,wait:0};auLog('Fernbedienung: Raus und rein')}
function rausStep(now,j){const q=FH.seq;if(!q)return false;const dt=now-q.t,go=(ph,w)=>{q.ph=ph;q.t=now;q.wait=w};
  if(q.ph===0){auW('OFF');FH.sent.on=false;go(1,600)}
  else if(q.ph===1&&dt>=q.wait){auW('DM:'+q.outMm);FH.sent.dm=q.outMm;go(2,Math.abs(q.inMm-q.outMm)/20*1000+800)}
  else if(q.ph===2&&dt>=q.wait){go(3,1000)}
  else if(q.ph===3&&dt>=q.wait){auW('DM:'+q.inMm);FH.sent.dm=q.inMm;go(4,Math.abs(q.inMm-q.outMm)/20*1000+800)}
  else if(q.ph===4&&dt>=q.wait){FH.seq=null;if(q.run&&FH.tgt.run&&!j.hold){auW('ON');FH.sent.on=true}auLog('Fernbedienung: Raus und rein fertig')}
  return true}
// ---------- Abbruch (27.11., v7.12i): Mitspieler bricht ab -> anhalten, langsam raus, Session beenden ----------
// StrokeEngine: Maschine aus (Speed 0), Tiefe folgt mit 20 mm/s bis 3 cm vor den Eintritt (wie Raus und rein).
// Streaming: MODE:SE – die M5 zieht beim Wechsel selbst bis zum Eintritt zurueck (genStreamRetract) und haelt die Tiefe bis ON.
const AB={on:false};
function abW(t){(FH.orig||auW)(t,'mit')}
function abortSess(){if(AB.on)return;AB.on=true;const mit=!!MS.on,dir=!!FH.on;
  auLog('Fernbedienung: ABBRUCH vom Mitspieler');try{say('Abbruch. Maschine fährt raus.')}catch(e){}
  if(dir){FH.seq=null;FH.tgt.run=false;FH.sent.on=false}
  if(mit){try{window.PZSRC='Mitspieler';pauseNow()}catch(e){}window.PZSRC='';msEv('Mitspieler: ABBRUCH – Maschine fährt raus',true)}
  try{if(typeof sfStop==='function')sfStop()}catch(e){}abW('OFF');
  const note=(t,done)=>wsSend({t:'state',mode:'mitspielen',note:t,abort:done?2:1});   // ohne phase: Partner zeigt nur die Meldung
  note('Abbruch: Maschine fährt langsam raus …');
  const L=flim(),outMm=Math.max(0,Math.round((L.E-3)*10));
  const fin=why=>{AB.on=false;auLog('Fernbedienung: Abbruch fertig ('+why+')');
    if(dir)stopDirect('Abbruch durch Mitspieler');
    if(mit&&typeof endBtn==='function'&&typeof ended!=='undefined'&&!ended){window.SCH_ABORT=1;endBtn()}
    alertMsg('Session vom Mitspieler abgebrochen. Maschine steht draußen.');note('Session abgebrochen – Maschine ist draußen.',1)};
  if(!AU.connected){fin('M5 nicht verbunden');return}
  const m0=AU.last&&AU.last.mode;
  if(m0==='st'||m0==='sw'){abW('MODE:SE');const t0=Date.now(),iv=setInterval(()=>{const m=AU.last&&AU.last.mode;if(m==='se'||Date.now()-t0>12000){clearInterval(iv);fin(m==='se'?'Streaming zurückgezogen':'Moduswechsel Zeitlimit')}},250)}
  else setTimeout(()=>{abW('BLK');abW('DM:'+outMm);setTimeout(()=>fin('raus auf '+outMm+' mm'),Math.max(0,L.tr*10-outMm)/20*1000+1500)},600)}
// ---------- Regelschleife (5x/s) ----------
function step(){
  if(!FH.on||AB.on)return;const j=AU.last||{};const now=Date.now();
  if(!AU.connected||!j.g){stopDirect('M5 getrennt oder Freigabe weg');return}
  if(FH.peers.partner&&now-FH.lastP>6000)partnerLost('kein Lebenszeichen');
  if(FH.seq){if(j.hold){FH.seq=null}else{rausStep(now,j);wsSend({t:'state',mode:'direkt',on:false,hold:!!j.hold,bpm:0,depth:+FH.cur.depth.toFixed(2),hub:+FH.cur.hub.toFixed(2),phase:'Raus und rein'});return}}
  const T=Object.assign({},FH.tgt),C=FH.cur;
  if(FH.lostAt){T.bpm=Math.min(T.bpm,30);if(now-FH.lostAt>60000)T.run=false}
  // Burst/Extrem-Dauer
  if(C.bpm>120){FH.hiS+=.2}else FH.hiS=Math.max(0,FH.hiS-.2);
  if(FH.cool>now)T.bpm=Math.min(T.bpm,120);
  else if((C.bpm>160&&FH.hiS>30)||(C.bpm>120&&FH.hiS>60)){FH.cool=now+60000;FH.hiS=0;auLog('Fernbedienung: Burst/Extrem-Zeit erreicht, 60 s höchstens 120 BPM')}
  clampT(T);
  // Senkungen sofort, Erhöhungen sanft und nacheinander (Tiefe -> Hub -> Tempo -> Sensation)
  const up={depth:.1,hub:.1,bpm:1,sens:4};let busy=false;
  for(const k of ['depth','hub','bpm','sens']){
    if(T[k]<C[k]){C[k]=T[k]}
    else if(T[k]>C[k]){if(busy)continue;C[k]=Math.min(T[k],C[k]+up[k]);busy=true}}
  if(FH.lostAt&&C.bpm>30)C.bpm=Math.max(30,C.bpm-2);   // sanft runter
  C.pat=T.pat;
  // senden bei Änderung
  const L=flim(),dm=Math.round((C.depth+L.E)*10),hm=Math.round(C.hub*10),b=Math.round(C.bpm),x=Math.round(C.sens);
  const s=FH.sent;
  if(s.dm!==dm){auW('DM:'+dm);s.dm=dm}
  if(s.hm!==hm){auW('HM:'+hm);s.hm=hm}
  if(s.b!==b){auW('B:'+b);s.b=b}
  if(s.x!==x){auW('X:'+x);s.x=x}
  if(s.p!==C.pat){auW('P:'+C.pat);s.p=C.pat}
  const want=T.run&&!j.hold;
  if(want&&!s.on){auW('ON');s.on=true}else if(!T.run&&s.on){auW('OFF');s.on=false}
  if(j.hold&&s.on)s.on=false;   // Pause am M5 (Mitte) hat Vorrang; Partner muss neu starten
  if(j.hold)FH.tgt.run=false;
  // Anzeige an Mitspieler/Zuschauer (1x/s oder bei Änderung)
  const st={t:'state',mode:'direkt',bat:(AU.dg&&AU.dg.bp>=0)?AU.dg.bp:-1,on:!!s.on&&!j.hold,hold:!!j.hold,bpm:b,depth:+C.depth.toFixed(2),hub:+C.hub.toFixed(2),
    phase:'Direkt',note:FH.lostAt?'Verbindung zu dir war weg – Pause, bis du Start drückst':'',
    lim:{bpm:L.bMax,d:+L.dMax.toFixed(2),h:+L.hMax.toFixed(2)},pos:FH.pos||'',posL:FH.posLsent?undefined:posList(),posSvg:FH.svgSent===FH.pos?undefined:posSvg()};
  FH.svgSent=FH.pos;
  if(!FH.posLsent&&FH.peers.partner)FH.posLsent=true;
  const k=JSON.stringify(st);if(k!==FH.lastState||now-(FH.stMs||0)>1000){wsSend(st);FH.lastState=k;FH.stMs=now}
  hvUpd(C,T,L,j,s);
}
function startDirect(){
  const j=AU.last||{};
  if(typeof running!=='undefined'&&running){alertMsg('Erst die Generator-Session beenden.');return}
  if(!AU.connected||!j.g){alertMsg('Erst M5 verbinden und Freigabe holen.');return}
  if(!FH.room){alertMsg('Erst Raum anlegen.');return}
  if(j.mode==='st'){auW('MODE:SE');alertMsg('M5 wechselt auf StrokeEngine, gleich noch einmal starten.');return}
  const L=flim();
  auW('BLK');auW('LIM:S='+L.bMax+',DM='+Math.round((L.dMax+L.E)*10)+',HM='+Math.round(L.hMax*10)+',EM='+Math.round(L.E*10));auW('LOST:S');
  FH.cur={depth:0,hub:.5,bpm:30,sens:0,pat:0};FH.sent={};FH.tgt=clampT({bpm:30,depth:Math.min(3,L.dMax),hub:Math.min(2,L.hMax),sens:0,pat:0,run:false});
  FH.on=true;FH.lostAt=0;FH.hiS=0;FH.cool=0;FH.lastP=Date.now();
  FH.pos='';FH.posLsent=false;FH.req=null;
  clearInterval(FH.loop);FH.loop=setInterval(step,200);auLog('Fernbedienung Direkt gestartet');ui();hvShow(true);try{say('Fernbedienung aktiv')}catch(e){}}
function stopDirect(why){if(!FH.on)return;FH.on=false;clearInterval(FH.loop);auW('OFF');hvShow(false);wsSend({t:'state',mode:'aus',on:false,phase:'beendet',note:why||''});auLog('Fernbedienung Direkt beendet'+(why?': '+why:''));ui()}
// ---------- Stellungen (Liste des Generators) ----------
function posSvg(){try{if(!FH.pos)return'';let v=skSVG(FH.pos,200);if(!v)return'';
  // fuer <img>: xmlns + Farben fest einsetzen (CSS-Variablen gelten im Bild nicht)
  const cs=getComputedStyle(document.documentElement),c=n=>(cs.getPropertyValue(n)||'').trim();
  const map={'--ac':c('--ac')||'#e67e22','--bd':c('--bd')||'#444','--mut':c('--mut')||'#888','--fg':c('--fg')||'#eee'};
  v=v.replace(/var\((--[a-z]+)\)/g,(m,k)=>map[k]||'#888').replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ');return v}catch(e){return''}}
function posList(){try{return Array.from(new Set(posPool().map(p=>p[0]))).slice(0,60)}catch(e){return[]}}
// ---------- Ansicht „Fernbedienung“ (R0b) ----------
const fmtCm=v=>(+v).toFixed(2).replace(/0$/,'').replace(/\.$/,'').replace('.',',');
function hvShow(on){const v=el('fhView');if(!v)return;v.classList.toggle('hidden',!on);
  ['setup','run'].forEach(id=>{const e=el(id);if(e){if(on){e.dataset.fhHid=e.classList.contains('hidden')?'1':'0';e.classList.add('hidden')}else if(e.dataset.fhHid!==undefined){e.classList.toggle('hidden',e.dataset.fhHid==='1');delete e.dataset.fhHid}}});
  if(on){hvLim();hvConn();window.scrollTo(0,0)}}
function hvNote(t){const e=el('hvNote');if(!e)return;const d=new Date().toTimeString().slice(0,5);e.textContent=d+'  '+t+'\n'+e.textContent.slice(0,600)}
function hvConn(){const e=el('hvConn');if(!e)return;const j=AU.last||{},p=FH.peers||{};
  const pl=(t,ok)=>'<span class="pill'+(ok?' ok':' bad')+'" style="display:inline-block;padding:3px 8px;border-radius:10px;margin:2px;background:'+(ok?'#2e9e5b':'#c0392b')+';color:#fff;font-size:13px">'+t+'</span>';
  e.innerHTML=pl('M5',AU.connected)+pl('OSSM',!!j.c)+pl('Freigabe',!!j.g)+pl('Raum',FH.ws&&FH.ws.readyState===1)+pl('Mitspieler',!!p.partner)+pl('Steuerung '+(p.allowed?'frei':'gesperrt'),!!p.allowed)+' <span class="k">Zuschauer '+(p.watchers||0)+'</span>';
  el('hvAllow').textContent=p.allowed?'Partner aus':'Partner an'}
function hvLim(){const L=flim();el('hvLd').textContent=fmtCm(L.dMax)+' cm';el('hvLh').textContent=fmtCm(L.hMax)+' cm';el('hvLs').textContent=L.bMax+' BPM';el('hvL14').textContent=fmtCm(cmNum('hc140c')||0)+' cm'}
function hvAdj(id,d,mn,mx){const e=el(id);const L0=flim();let v={gtfc:L0.dMax,ghbc:L0.hMax,gsp:L0.bMax,hc140c:cmNum('hc140c')||L0.hMax}[id];v=Math.max(mn,Math.min(mx,v+d));e.value=id==='gsp'?String(Math.round(v)):String(+v.toFixed(2));
  try{cmSync()}catch(x){}try{saveSettings()}catch(x){}const L=flim();
  auW('LIM:S='+L.bMax+',DM='+Math.round((L.dMax+L.E)*10)+',HM='+Math.round(L.hMax*10)+',EM='+Math.round(L.E*10));clampT(FH.tgt);FH.posLsent=false;hvLim()}
function hvUpd(C,T,L,j,s){const e=el('hvVals');if(!e||el('fhView').classList.contains('hidden'))return;const R=FH.req;
  const row=(n,req,cur,u)=>'<tr><td>'+n+'</td><td>'+(req===undefined?'–':req+u)+'</td><td><b>'+cur+u+'</b></td></tr>';
  e.innerHTML='<table style="width:100%;font-size:16px"><tr class="k"><td></td><td>gefordert</td><td>aktuell</td></tr>'+
   row('Tempo',R?Math.round(R.bpm):undefined,Math.round(C.bpm),' BPM')+row('Tiefe (im Körper)',R?fmtCm(R.depth):undefined,fmtCm(C.depth),' cm')+row('Hub',R?fmtCm(R.hub):undefined,fmtCm(C.hub),' cm')+
   row('Gefühl',R?Math.round(R.sens):undefined,Math.round(C.sens),'')+row('Muster',R?PATN[R.pat]:undefined,PATN[C.pat]||'–','')+'</table>';
  const n=[];if(j.hold)n.push('PAUSE am M5 – Partner muss neu starten');else n.push(s.on?'läuft':'steht');
  if(FH.lostAt)n.push('Mitspieler weg');if(FH.cool>Date.now())n.push('Burst-Pause: max 120 BPM');if(FH.seq)n.push('Raus und rein läuft');
  if(R&&(R.bpm>L.bMax||R.depth>L.dMax||R.hub>L.hMax))n.push('auf deine Grenzen gekappt');
  el('hvState').textContent=n.join(' · ');if(el('hvPos').dataset.p!==(FH.pos||'')){el('hvPos').dataset.p=FH.pos||'';el('hvPos').textContent=FH.pos||'–';let sv='';try{sv=FH.pos?skSVG(FH.pos,160):''}catch(e){}el('hvSk').innerHTML=sv}hvConn()}
const PATN=['Gleichmäßig','Necken/Stoßen','Robo','Halb und halb','Tiefer','Stop und Go','Drängen'];
function hvBuild(){if(el('fhView'))return;const v=document.createElement('div');v.id='fhView';v.className='hidden';
  const B=(id,t,st)=>'<button id="'+id+'" style="'+(st||'')+'">'+t+'</button>';
  const adj=(lab,vid,id,d,mn,mx)=>'<div class="row" style="align-items:center;gap:6px;margin:4px 0"><span style="min-width:130px">'+lab+'</span><button data-hv="'+id+'" data-d="-'+d+'" data-mn="'+mn+'" data-mx="'+mx+'">−</button><b id="'+vid+'" style="min-width:80px;text-align:center">–</b><button data-hv="'+id+'" data-d="'+d+'" data-mn="'+mn+'" data-mx="'+mx+'">+</button></div>';
  v.innerHTML='<div class="card"><b>Fernbedienung · Direkt</b><div id="hvConn" style="margin-top:6px"></div>'+
   '<div class="row" style="margin-top:6px">'+B('hvReM5','M5 neu verbinden')+B('hvReRoom','Raum neu verbinden')+B('hvCopy','Mitspieler-Link kopieren')+B('hvTok','Link neu (alle trennen)')+B('hvKick','Mitspieler-Platz freigeben')+'</div></div>'+
   '<div class="card"><div class="k">Stellung</div><div id="hvPos" style="font-size:22px;font-weight:600">–</div><div id="hvSk"></div><div class="k" id="hvState" style="margin-top:6px">–</div><div id="hvVals" style="margin-top:6px"></div></div>'+
   '<div class="card"><b>Deine Grenzen</b> <span class="k">(wirken sofort)</span>'+adj('Tiefe max (im Körper)','hvLd','gtfc',.25,.5,40)+adj('Hub max','hvLh','ghbc',.5,.5,40)+adj('Speed max','hvLs','gsp',5,15,240)+adj('Hub max ab 140 BPM','hvL14','hc140c',.5,.5,40)+'</div>'+
   '<div class="card"><div class="row">'+B('hvStop','STOPP','background:#c0392b;font-size:20px;padding:14px 22px')+B('hvPause','Pause / Weiter')+B('hvAllow','Partner aus')+B('hvEnd','Direkt beenden')+'</div></div>'+
   '<div class="card"><div class="k">Ereignisse</div><div id="hvNote" class="k" style="white-space:pre-wrap;font-size:13px;max-height:120px;overflow:auto"></div></div>';
  const run=el('run');run.parentNode.insertBefore(v,run);
  v.querySelectorAll('[data-hv]').forEach(b=>b.onclick=()=>hvAdj(b.dataset.hv,+b.dataset.d,+b.dataset.mn,+b.dataset.mx));
  el('hvStop').onclick=()=>{FH.tgt.run=false;FH.seq=null;auW('OFF');FH.sent.on=false;hvNote('STOPP (du)')};
  el('hvPause').onclick=()=>{FH.tgt.run=!FH.tgt.run;hvNote(FH.tgt.run?'Weiter (du)':'Pause (du)')};
  el('hvAllow').onclick=()=>{if(!FH.ws||FH.ws.readyState!==1){hvNote('Raum nicht verbunden – verbinde neu');connect();return}const on=!FH.peers.allowed;wsSend({t:'allow',on});if(!on){FH.tgt.run=false;auW('OFF');FH.sent.on=false}hvNote(on?'Partner darf steuern':'Partner aus')};
  el('hvEnd').onclick=()=>stopDirect('von dir beendet');
  el('hvReM5').onclick=async()=>{try{if(AU.dev){await auOpen()}else await auConnect()}catch(e){}hvConn()};
  el('hvReRoom').onclick=()=>{connect();setTimeout(hvConn,800)};
  el('hvCopy').onclick=()=>el('fhCopy').click();el('hvTok').onclick=()=>el('fhTok').click();el('hvKick').onclick=()=>{el('fhKick').click();hvNote('Mitspieler-Platz freigegeben')}}
// ---------- UI ----------
function init(){
  const card=el('aucard');if(!card||el('fhCard'))return;
  const d=document.createElement('details');d.id='fhCard';d.style.marginTop='8px';
  d.innerHTML='<summary><b>Fernbedienung empfangen</b> <span class="k" style="font-size:12px">R0 · Direkt</span></summary>'+
   '<div class="k" id="fhSt" style="margin:6px 0;font-size:13px">kein Raum</div>'+
   '<div class="row"><button id="fhNew">Raum anlegen</button> <button id="fhTok">Link neu (alle trennen)</button></div>'+
   '<div class="row"><button id="fhKick">Mitspieler-Platz freigeben</button> <span class="mut">trennt nur den Mitspieler (auch wenn er hängt). Link, Kameras und Zuschauer bleiben. Er tippt dann „Erneut beitreten“, du gibst die Steuerung wieder frei.</span></div>'+
   '<div class="row" style="margin-top:4px"><input id="fhLink" readonly style="width:100%;font-size:13px" placeholder="Mitspieler-Link"> <button id="fhCopy">Mitspieler-Link kopieren</button></div>'+
   '<div class="row" style="margin-top:4px"><input id="fhLinkW" readonly style="width:100%;font-size:13px" placeholder="Zuschauer-Link"> <button id="fhCopyW">Zuschauer-Link kopieren</button></div>'+
   '<div class="row" style="margin-top:4px"><select id="fhCamNo"><option value="1">Kamera 1</option><option value="2">Kamera 2</option><option value="3">Kamera 3</option><option value="4">Kamera 4</option></select> <button id="fhCam">Kamera-Link kopieren</button> <button class="s" id="fhCamN">Kamera-Links neu</button></div><input id="fhCamL" readonly style="width:100%;font-size:13px;margin-top:4px" placeholder="Kamera-Link (nur für deine Geräte)">'+
   '<div class="row" style="margin-top:4px;font-size:14px">Zuschauer sehen: '+[1,2,3,4].map(i=>'<label style="margin-right:8px"><input type="checkbox" id="fhVis'+i+'"> K'+i+'</label>').join('')+'</div><div class="k" style="font-size:12px">Mitspieler sieht immer alle Kameras. Gesperrte Kameras senden gar nicht an Zuschauer.</div>'+
   '<div class="row" style="margin-top:4px"><button class="s" id="fhQr">QR-Codes für Kameras</button> <button class="s" id="fhPv">Kameras zeigen (60 s)</button></div><div id="fhQrBox" style="display:none;margin-top:6px;grid-template-columns:1fr 1fr;gap:8px"></div><div id="fhPvBox" style="display:none;margin-top:4px;display:none;grid-template-columns:1fr 1fr;gap:4px"></div>'+
   '<div class="row" style="margin-top:4px"><button id="fhAllow">Partner darf steuern</button> <button id="fhRun">Direkt starten</button></div>'+
   '<div class="mut" style="margin-top:4px;font-size:12px">Mitspieler-Link nur an die vertraute Person (darf steuern, wenn du es freigibst). Zuschauer-Link: nur zusehen, chatten, Wünsche. Direkt: Partner steuert Tempo, Tiefe (im Körper), Hub, Muster, Gefühl – gekappt auf deine Grenzen, Erhöhungen sanft. Mitte am M5 und „Partner aus“ gehen immer vor. Mitspieler weg: sanft auf 30 BPM, nach 60 s Pause.</div>';
  card.appendChild(d);
  el('fhNew').onclick=()=>{if(FH.room&&!confirm('Neuen Raum anlegen? Der alte Link gilt dann nicht mehr.'))return;makeRoom()};
  el('fhTok').onclick=()=>{if(!FH.room){alertMsg('Erst Raum anlegen.');return}wsSend({t:'newToken'})};
  el('fhKick').onclick=()=>{if(!FH.room){alertMsg('Erst Raum anlegen.');return}wsSend({t:'kick'});alertMsg('Mitspieler-Platz ist frei. Er kann mit demselben Link erneut beitreten.')};   // r9x/v7.40
  el('fhCopyW').onclick=()=>{const t=el('fhLinkW').value;if(!t){alertMsg('Zuschauer-Link kommt, sobald der Raum verbunden ist.');return}(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>alertMsg('Zuschauer-Link kopiert.')).catch(()=>{el('fhLinkW').select()})};
  el('fhCopy').onclick=()=>{const t=el('fhLink').value;if(!t)return;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>alertMsg('Link kopiert.')).catch(()=>{el('fhLink').select()})};
  el('fhAllow').onclick=()=>{if(!FH.ws||FH.ws.readyState!==1){alertMsg('Raum nicht verbunden – verbinde neu.');connect();return}const on=!FH.peers.allowed;wsSend({t:'allow',on});if(!on){FH.tgt.run=false;if(FH.on)auW('OFF')}};
  el('fhCam').onclick=()=>{if(!FH.ws||FH.ws.readyState!==1){alertMsg('Raum nicht verbunden.');return}FH.qrWant=false;wsSend({t:'camKey'})};
  el('fhQr').onclick=()=>{const b=el('fhQrBox');if(b.style.display!=='none'){b.style.display='none';return}if(!FH.ws||FH.ws.readyState!==1){alertMsg('Raum nicht verbunden.');return}FH.qrWant=true;wsSend({t:'camKey'})};
  el('fhCamN').onclick=()=>{if(!FH.ws||FH.ws.readyState!==1){alertMsg('Raum nicht verbunden.');return}if(confirm('Neue Kamera-Links? Alle Kameras werden getrennt.'))wsSend({t:'camKey',renew:true})};
  for(let i=1;i<=4;i++){const c=el('fhVis'+i);c.checked=!!camVis()[i];c.onchange=()=>{const v=camVis();v[i]=c.checked;cfgSet('camVis',v);camVisSend();ui()}}   // N24
  el('fhPv').onclick=()=>PV.on?pvStop():pvStart('fhPvBox');
  el('fhRun').onclick=()=>FH.on?stopDirect():startDirect();
  hvBuild();msInit();if(loadFH())connect();ui();
}
// =====================================================================
// R1a „Mitspielen“ (25.11.2026): Generator plant, Partner greift ein (FERNBEDIENUNG.md M-1..M-11)
// =====================================================================
const MS={on:false,loop:null,off:{p:0,d:0,h:0},app:{b:0,d:0,h:0},base:{b:null,dm:null,hm:null},sent:{},lastTier:0,lock:0,ev:[],stMs:0,lastSt:''};
const LSC='maschine_fern_cfg';
function cfgGet(){try{return JSON.parse(localStorage.getItem(LSC)||'{}')||{}}catch(e){return{}}}
function cfgSet(k,v){const o=cfgGet();o[k]=v;try{localStorage.setItem(LSC,JSON.stringify(o))}catch(e){}}
function msActive(){return !!((cfgGet().mit||(typeof st!=="undefined"&&st&&st.r2))&&FH.room&&!FH.on&&typeof running!=='undefined'&&running&&AU.sess&&AU.connected)}
function msEv(t,sayIt){MS.ev.unshift(new Date().toTimeString().slice(0,5)+'  '+t);MS.ev=MS.ev.slice(0,8);const e=el('msEv');if(e)e.textContent=MS.ev.join('\n');if(sayIt){try{say(t)}catch(x){}}}
function msStat(k){if(!st.fern)st.fern={hart:0,sanft:0,kante:0,ext:0,next:0,form:0,fin:0,pause:0,offMax:{p:0,d:0,h:0}};st.fern[k]=(st.fern[k]||0)+1}
// --- Verschiebung: Basiswerte vom Generator abfangen, Partner-Versatz aufrechnen, Erhoehungen sanft ---
function msLimits(){const L=flim();
  // 25.11.: leere Grenze = keine Grenze (wie bei dir): bis zum nutzbaren Weg bzw. 240 BPM / Mechanik (M5)
  return{E:L.E,dCap:(L.dMax+L.E)*10,hCap:L.hMax*10,bCap:L.bMax,h140:(()=>{const u=+((el('hc140')||{}).value);return u>=1?Math.round(u*AU_MM)/10:null})()}}   // v7.7f: wie Generator (M5-Einheiten), live aus dem Menue
function msOut(aIn,Bin){const B=Bin||MS.base,a=aIn||MS.app,M=msLimits(),o={};
  if(B.b!==null){const cap=B.b<=120?120:B.b<=160?160:240;let v=B.b+a.b;
    if(a.b>0)v=Math.min(v,cap,M.bCap!==null?Math.max(M.bCap,B.b):B.b);   // ohne Speed max nicht ueber den Plan
    o.b=Math.max(5,Math.round(v))}
  if(B.dm!==null){let v=B.dm+a.d;if(a.d>0)v=Math.min(v,M.dCap!==null?Math.max(M.dCap,B.dm):B.dm);v=Math.max(v,Math.min(B.dm,M.E*10+10));o.dm=Math.round(v)}
  if(B.hm!==null){let v=B.hm+a.h;if(a.h>0)v=Math.min(v,M.hCap!==null?Math.max(M.hCap,B.hm):B.hm);
    const bt=Math.max(o.b||0,MS.want&&B.b!==null&&a===MS.app?Math.round(B.b+MS.want.b):0);   // v7.7f: Ziel-Tempo zaehlt schon
    if(bt>=140&&M.h140&&v>M.h140*10){v=M.h140*10;o.cap=1}
    if(o.dm!==undefined)v=Math.min(v,Math.max(5,o.dm-M.E*10));o.hm=Math.max(5,Math.round(v))}
  return o}
function msFlush(){const o=msOut(),s=MS.sent;   // v7.7f: erst Hub/Tiefe, dann Tempo
  if(o.hm!==undefined&&o.hm!==s.hm&&o.hm<(s.hm||1e9)){FH.orig('HM:'+o.hm,'mit');s.hm=o.hm}
  if(o.dm!==undefined&&o.dm!==s.dm){FH.orig('DM:'+o.dm,'mit');s.dm=o.dm}
  if(o.cap)MS.hRel=1;else if(MS.hRel&&o.hm!==undefined&&s.hm!==undefined&&o.hm>s.hm){o.hm=s.hm+1}else MS.hRel=0;   // nach Kappung sanft zurueck (1 mm je 200 ms)
  if(o.b!==undefined&&o.b!==s.b){FH.orig('B:'+o.b,'mit');s.b=o.b}
  if(o.hm!==undefined&&o.hm!==s.hm){FH.orig('HM:'+o.hm,'mit');s.hm=o.hm}}   // Hub hoch erst nach Tempo
function msWrap(txt,src){
  if(src==='mit')return FH.orig(txt,src);
  let t=txt;try{t=auTx(txt)}catch(e){}let m;
  // Basiswerte immer mitschreiben (auch vor dem Aktivieren), nur aktiv veraendern
  const mb=/^B:(\d+(?:\.\d+)?)$/.exec(t),md=/^DM:(\d+)$/.exec(t),mh=/^HM:(\d+)$/.exec(t);
  if(mb)MS.base.b=+mb[1];if(md)MS.base.dm=+md[1];if(mh){MS.base.hm=+mh[1];MS.hRel=0}
  if(!msActive()||FH.on){if(mb)MS.sent.b=+mb[1];if(md)MS.sent.dm=+md[1];if(mh)MS.sent.hm=+mh[1];return FH.orig(txt,src)}
  if(mb||md||mh){msFlush();return AU.q}
  if(t.startsWith('LIM:')){const M=msLimits();t='LIM:'+t.slice(4).split(',').map(p=>{const q=/^(S|DM|HM)=([\d.]+)$/.exec(p);if(!q)return p;
      const v=+q[2];if(q[1]==='S'&&M.bCap!==null)return 'S='+Math.max(v,M.bCap);if(q[1]==='DM'&&M.dCap!==null)return 'DM='+Math.max(v,Math.round(M.dCap));if(q[1]==='HM'&&M.hCap!==null)return 'HM='+Math.max(v,Math.round(M.hCap));return p}).join(',');
    return FH.orig(t,src)}
  return FH.orig(txt,src)}
function msTick(){
  if(AB.on)return;   // 27.11.: waehrend Abbruch keine Mitspielen-Werte senden
  const act=msActive();
  if(act&&!MS.on){MS.on=true;msEv('Mitspielen aktiv',true);msUi()}
  if(!running&&MS.base.b!==null){MS.base={b:null,dm:null,hm:null};MS.sent={};MS.app={b:0,d:0,h:0}}
  if(!act&&MS.on){MS.on=false;msUi();return}
  if(!act)return;
  const now=Date.now(),a=MS.app,o=MS.off;
  if(now<MS.lock){o.p=Math.min(o.p,0);o.d=Math.min(o.d,0);o.h=Math.min(o.h,0)}
  const B=MS.base,want={b:B.b!==null?B.b*o.p/100:0,d:o.d*10,h:o.h*10};MS.want=want;
  // Erhoehungen sanft: +1 BPM und +1 mm je 200 ms (= 5 BPM/s, 0,5 cm/s); Senkungen sofort
  // v7.49: steht die Maschine (Pause, Karte, Halten, Sicherheitswort), bewegen auch Schieber nichts; danach geht es sanft weiter
  const ruht=paused||gating||resting||ended||!!window.SWSTOP||!!(AU.last&&AU.last.hold)||stehtB(blocks[idx]);
  if(!ruht){for(const k of ['b','d','h']){if(want[k]<a[k])a[k]=want[k];else if(want[k]>a[k])a[k]=Math.min(want[k],a[k]+1)}
  msFlush()}
  for(const k of ['p','d','h'])if(Math.abs(o[k])>Math.abs((st.fern&&st.fern.offMax[k])||0)){msStat('_');st.fern.offMax[k]=o[k]}
  msState(now)}
function msState(now){
  const b=blocks[idx]||{},n=blocks[idx+1],T=blocks.reduce((x,y)=>x+y.dur,0);
  const lab=b.type==='gate'?'Stopp · Wechsel':b.type==='pause'?(b.edge?'Edge':b.raus?'Raus':b.kc?'Er kommt':'Pause'):(b.label||b.tier||'');
  let form='';try{if(SFR&&SFR.r&&SFR.id)form=SF.byId(SFR.id)[2]}catch(e){}
  const j=AU.last||{};
  const stt={t:'state',mode:'mitspielen',bat:(AU.dg&&AU.dg.bp>=0)?AU.dg.bp:-1,on:!!j.run&&!j.hold,hold:!!j.hold,phase:lab,tier:b.tier||'',form,bpm:Math.round(MS.sent.b||b.bpm||0),
    depth:MS.sent.dm!==undefined?+((MS.sent.dm/10)-flim().E).toFixed(2):-1,hub:MS.sent.hm!==undefined?+(MS.sent.hm/10).toFixed(2):0,
    left:window.fmt(Math.max(0,left)),sess:runEndl&&!finDone?'endlos':window.fmt(Math.max(0,T-elapsed)),next:n?desc(n):'Ende',pos:b.pos||'',
    off:Object.assign({},MS.off),lock:MS.lock>now?Math.ceil((MS.lock-now)/1000):0,gate:!!gating,paused:!!paused,
    canExt:b.type==='go'&&(!(['Burst','Extrem'].includes(b.tier)||b.ham)||(!!cfgGet().ext10&&!b.x10)),ext10:['Burst','Extrem'].includes(b.tier)||!!b.ham,bdur:b.dur||0,
    canNext:b.type==='go'&&!gating,kq:window.r2State?r2State():null,hart:msHart(),hart0:Math.max(1,Math.min(5,+st.hart||3)),canForm:!!form,fin:runEndl&&!finDone,ev:MS.ev.slice(0,3),
    cool:Math.max(0,Math.ceil((30000-(now-MS.lastTier))/1000)),ramp:!!MS.want&&['b','d','h'].some(k=>Math.abs((MS.want[k]||0)-(MS.app[k]||0))>.5)};
  {const E=flim().E,B=MS.base,z=msOut(MS.want||MS.app);   // Plan (ohne Verschiebung) und Ziel (mit Verschiebung, gekappt)
   stt.plan={b:B.b!==null?Math.round(B.b):null,d:B.dm!==null?+(B.dm/10-E).toFixed(2):null,h:B.hm!==null?+(B.hm/10).toFixed(2):null};
   stt.tot={b:z.b!==undefined?z.b:null,d:z.dm!==undefined?+(z.dm/10-E).toFixed(2):null,h:z.hm!==undefined?+(z.hm/10).toFixed(2):null};
   const S=MS.sent;stt.cur={b:S.b!==undefined?S.b:null,d:S.dm!==undefined?+(S.dm/10-E).toFixed(2):null,h:S.hm!==undefined?+(S.hm/10).toFixed(2):null};
   // wirksamer Bereich der Schieber (Grenzen, Stufen-Schwellen, Eintritt): [min, max] je Wert
   const M=msLimits(),r={p:[-30,30],d:[-5,5],h:[-5,5]};
   if(B.b){const cap=B.b<=120?120:B.b<=160?160:240;r.p[1]=Math.max(0,Math.min(30,Math.floor((Math.min(cap,M.bCap)/B.b-1)*100)))}
   if(B.dm!==null){r.d[1]=Math.max(0,Math.min(5,(M.dCap-B.dm)/10));r.d[0]=Math.min(0,Math.max(-5,(M.E*10+10-B.dm)/10))}
   if(B.hm!==null){let dmax=z.dm!==undefined?z.dm-M.E*10:M.hCap;if(M.h140&&(z.b||0)>=140){dmax=Math.min(dmax,M.h140*10);stt.h140=M.h140}r.h[1]=Math.max(0,Math.min(5,(Math.min(M.hCap,dmax)-B.hm)/10));r.h[0]=Math.min(0,Math.max(-5,(5-B.hm)/10))}
   if(MS.lock>now){r.p[1]=0;r.d[1]=0;r.h[1]=0}
   for(const k in r)r[k]=r[k].map(v=>Math.round(v*100)/100);stt.rng=r;
   // Vorschau naechster Maschinen-Block mit gleicher Verschiebung
   let nb=null;for(let i=idx+1;i<blocks.length&&!nb;i++){const x=blocks[i];if(x.type==='go'&&x.rs!==undefined&&x.bpm>0)nb=x;else if(x.type==='gate')break}
   if(nb){const NB={b:nb.bpm,dm:Math.round(nb.rt*AU_MM),hm:Math.round(nb.rh*AU_MM)},o2=MS.off,w2={b:NB.b*o2.p/100,d:o2.d*10,h:o2.h*10},z2=msOut(w2,NB);
     stt.nxt={label:nb.label||nb.tier,b:NB.b,tb:z2.b,d:+(NB.dm/10-E).toFixed(2),td:+(z2.dm/10-E).toFixed(2),h:+(NB.hm/10).toFixed(2),th:+(z2.hm/10).toFixed(2)}}}
  if(b.pos&&b.pos!==MS.posS){MS.posS=b.pos;FH.pos=b.pos;stt.posSvg=posSvg()}
  const k=JSON.stringify(stt);if(k!==MS.lastSt||now-MS.stMs>1000){wsSend(stt);MS.lastSt=k;MS.stMs=now}
  const z=el('msOff');if(z)z.textContent='Härte jetzt '+msHart()+' (Start '+(+st.hart||3)+') · Partner-Verschiebung: Tempo '+(MS.off.p>0?'+':'')+MS.off.p+' %, Tiefe '+(MS.off.d>0?'+':'')+fmtC(MS.off.d)+' cm, Hub '+(MS.off.h>0?'+':'')+fmtC(MS.off.h)+' cm'+(MS.lock>now?' · gesperrt (zu hart) '+Math.ceil((MS.lock-now)/60000)+' min':'');
}
const fmtC=v=>(+v).toFixed(2).replace(/0$/,'').replace(/\.$/,'').replace('.',',');
// --- Eingriffe ---
function msHart(){return Math.max(1,Math.min(5,+(st.hartL||st.hart)||3))}   // v7.7e: Haerte jetzt (Start = Session-Haerte)
function msShift(dir){
  const now=Date.now();if(now-MS.lastTier<30000)return 'erst in '+Math.ceil((30000-(now-MS.lastTier))/1000)+' s wieder';
  if(dir>0&&now<MS.lock)return 'gesperrt (zu hart)';
  if(gating||prepping)return 'gerade nicht';
  if(dir<0&&paused&&!window.SWSTOP){let r=null;inPause(()=>{r=msShift(dir)});return r}   // v7.49: sanfter in der Pause: gilt ab „Weiter“, Maschine bleibt stehen
  const h0=msHart();if(dir>0&&h0>=5)return 'schon Härte 5';if(dir<0&&h0<=1)return 'schon Härte 1';
  
  const maxI=$('ext').checked?5:$('bur').checked?4:3;let n=0;
  for(let i=idx;i<blocks.length;i++){const b=blocks[i];
    if(!b||b.type!=='go'||b.rs===undefined||b.prost||!b.bpm||['Aufwärmen','Ausklang','Nachspüren','Cool-down','Tiefenstoß','Anlauf'].includes(b.tier))continue;
    const ti=TIERS.findIndex(t=>t.n===b.tier);if(ti<0)continue;const ni=ti+dir;if(ni<0||ni>maxI)continue;
    const t=TIERS[ni];CT=TM.find(x=>x.n===b.toy)||null;CP=PG(b.pos);
    if(dir>0&&t.a>Math.min(curLim().sp||999,(CT&&CT.maxb)||999,cpMx(),240))continue;   // v7.49: Stufe passt nicht unter die Grenze (fiel sonst auf 15 BPM)
    b.tier=t.n;{const v0=Math.max(b.bpm||0,(b.tgt&&b.tgt.rs)||0),v=pickR(t.a,t.b);b.bpm=dir<0?Math.min(v,v0):Math.max(v,v0)}if(t.max)b.dur=Math.min(b.dur,t.max);delete b.ramp;
    if(b.label)b.label=String(b.label).replace(' · Spitze','');addRemote(b);n++}
  
  const fa=!!blocks.slice(idx).find(b=>b&&b.sf);   // Formen nehmen die Haerte als Auspraegung
  if(!n&&!fa)return 'keine passende Stufe';
  MS.lastTier=now;st.hartL=h0+dir;
  const cb=blocks[idx];if(cb&&cb.type==='go'){const L=left;window.load();left=Math.min(L,cb.dur);upd()}
  return null}
function msKante(){const b=blocks[idx];if(!b||b.type!=='go'||gating||prepping)return 'gerade nicht';
  if(b.silent||b.edge||(blocks[idx+1]&&blocks[idx+1].edge&&blocks[idx+1].mEdge))return 'Edge läuft schon';
  // v7.9j: Edge-Runde – 20–30 s eine Stufe haerter (ohne Ansage, Ueberraschung), dann Stopp, dann Rest des Blocks
  // v7.9k: bei Burst/Extrem/Hammer/Maschinengewehr/Spitze kein Aufbau (schon ganz oben, Maschinengrenze 60 s >120 BPM / 30 s >180 BPM) -> sofort Stopp
  let up=null;const ti=TIERS.findIndex(t=>t.n===b.tier),top=ti>=4||b.tier==='Hammer'||b.ham||b.spitze||(b.bpm||0)>=120;
  if(!top&&ti>=0&&b.rs!==undefined&&b.bpm>0){try{
    const maxI=$('ext').checked?5:$('bur').checked?4:3,ni=Math.min(ti+1,maxI),t=TIERS[ni];CT=TM.find(x=>x.n===b.toy)||null;CP=PG(b.pos);
    up=Object.assign({},b,{tier:t.n,dur:ri(20,30),silent:1,fastUp:1,mantra:'',task:null});delete up.st;delete up.anl;delete up.ramp;delete up.tgt;delete up.durOrig;
    up.bpm=Math.min(ni>ti?pickR(t.a,t.b):Math.min(t.b,b.bpm+10),119);addRemote(up)}catch(e){up=null}}
  const rest=Object.assign({},b,{dur:Math.max(20,left)});delete rest.st;delete rest.anl;delete rest.ramp;
  const k=edgeHold(up||b,ri(20,40),'EDGE (Mitspieler): Maschine steht tief drin. Halten, nicht kommen.',{mEdge:1,kIdx:b.kIdx,kE:b.kE,kTp:b.kTp,kSel:b.kSel});addRemote(k);
  blocks.splice(idx+1,0,...(up?[up,k,rest]:[k,rest]));left=0;idx++;window.load();return null}
function msExt(){const b=blocks[idx];if(!b||gating)return 'gerade nicht';
  if(b.type==='pause'){left+=30;b.dur+=30;upd();return null}
  if(b.type!=='go')return 'gerade nicht';
  if(['Burst','Extrem'].includes(b.tier)||b.ham){if(!cfgGet().ext10)return 'nicht erlaubt';if(b.x10)return 'schon verlängert';
    b.x10=1;left+=10;b.dur+=10;const n=blocks[idx+1];if(n&&(n.type==='pause'||(n.type==='go'&&['Slow','Standard'].includes(n.tier))))n.dur+=10;upd();return null}
  left+=60;b.dur+=60;upd();return null}
function msNext(){const b=blocks[idx];if(!b||b.type!=='go'||gating||prepping)return 'gerade nicht';skip();return null}
function msForm(){const b=blocks[idx];if(!b||!SFR||!SFR.r||!b.sf)return 'keine Form aktiv';const old=b.sf;for(let i=0;i<6&&b.sf===old;i++)b.sf=sfChoose(b,blocks[idx+1]);if(b.sf===old)return 'keine andere Form';sfStart(b);return null}
const pzDein=()=>typeof paused!=='undefined'&&paused&&!gating&&!prepping&&AU.pzVon!=='Mitspieler';   // v7.49: Pause vom Nutzer (oder Sicherheitswort) hebt nur er selbst auf
function msAct(a,m){let r=null,t='';
  if(paused&&!gating&&!prepping&&['harder','kante','next','form','fin','kcome'].includes(a)){wsSend({t:'state',mode:'mitspielen',note:'Nicht möglich: gerade Pause'});return}
  if((a==='weiter'||a==='pause')&&(pzDein()||window.SWSTOP)){wsSend({t:'state',mode:'mitspielen',note:'Nicht möglich: Dein Gegenüber hat pausiert – nur er kann weitermachen'});return}
  if((a==='weiter'||a==='pause')&&prepping){if(a==='pause'&&!prepPaused){window.PZSRC='Mitspieler';try{pauseNow()}finally{window.PZSRC=''}msEv('Mitspieler: Pause',true)}else wsSend({t:'state',mode:'mitspielen',note:'Nicht möglich: Start drückt dein Gegenüber'});return}
  if(a==='harder'){r=msShift(1);t='Mitspieler: härter'}
  else if(a==='softer'){r=msShift(-1);t='Mitspieler: sanfter'}
  else if(a==='kante'){r=msKante();t='Mitspieler: Edge'}
  else if(a==='ext'){r=msExt();t='Mitspieler: verlängert'}
  else if(a==='next'){r=msNext();t='Mitspieler: nächster Block'}
  else if(a==='form'){r=msForm();t='Mitspieler: andere Form'}
  else if(a==='pause'){if(gating){r='Wechsel – Weiter drückt dein Gegenüber'}else{window.PZSRC='Mitspieler';togglePause();window.PZSRC='';t=paused?'Mitspieler: Pause':'Mitspieler: weiter'}}
  else if(a==='weiter'){if(gating)r='Wechsel – Weiter drückt dein Gegenüber';else if(!paused)r='läuft schon';else if(AU.last&&AU.last.hold)r='Pause an der M5 – dort Mitte drücken';else{window.PZSRC='Mitspieler';togglePause();window.PZSRC='';if(paused)r='Weiter geht gerade nicht';else t='Mitspieler: weiter'}}   // 27.11.: nach STOPP (nur fortsetzen, nie anhalten)
  else if(a==='fin'){if(runEndl&&!finDone){finaleNow();t='Mitspieler: Finale'}else r='nur bei endlos'}
  else if(a==='reset'){MS.off={p:0,d:0,h:0};t='Mitspieler: Verschiebung zurück'}
  // R2 Partner-Abend (Partner bestimmt): still fuer den Host (Ueberraschung)
  else if(a==='kcome'){r=window.r2Come?r2Come():'kein R2';t=''}
  else if(a==='kstay'){r=window.r2Stay?r2Stay():'kein R2';t=''}
  else if(a==='hh'){if(!(typeof st!=="undefined"&&st&&st.r2))r='nur bei Partner-Abend';else{R2.hhUntil=Date.now()+600000;t=''}}
  else if(a==='fa'){if(!(typeof st!=="undefined"&&st&&st.r2))r='nur bei Partner-Abend';else{R2.fa=true;t=''}}
  else if(a==='kq'){r=window.r2Op?r2Op(m.kq||{}):'kein R2';t=''}
  else return;
  if(r){wsSend({t:'state',mode:'mitspielen',note:'Nicht möglich: '+r});return}
  if(a==='harder'||a==='softer')t+=' → Härte '+msHart();
  msStat({harder:'hart',softer:'sanft',kante:'kante',ext:'ext',next:'next',form:'form',fin:'fin',pause:'pause',weiter:'pause',reset:'_',kcome:'kcome',hh:'hh',fa:'_',kq:'_'}[a]);if(st.fern){st.fern.h0=+st.hart||3;st.fern.h1=msHart()}if(a!=='kante'&&t)msEv(t,a!=='reset');MS.stMs=0}   // Edge: nichts anzeigen/ansagen (Ueberraschung), die Stopp-Karte kommt von selbst   // Edge: keine Ansage (Ueberraschung)
function msIntent(m){
  if(m.stop===true){window.PZSRC='Mitspieler';try{pauseNow()}finally{window.PZSRC=''}msEv('Mitspieler: STOPP',true);return}
  if(!FH.allowed)return;
  if(typeof m.act==='string'){msAct(m.act,m);return}
  if('offP' in m||'offD' in m||'offH' in m){const now=Date.now(),o=MS.off;
    const c=(v,a,b)=>Math.max(a,Math.min(b,Math.round(v*100)/100));
    if('offP' in m)o.p=c(+m.offP,-30,30);if('offD' in m)o.d=c(+m.offD,-5,5);if('offH' in m)o.h=c(+m.offH,-5,5);
    if(now<MS.lock){o.p=Math.min(o.p,0);o.d=Math.min(o.d,0);o.h=Math.min(o.h,0)}}}
// Hosts „Zu hart“ / Hitze hat Vorrang (M-7)
function msHook(name){const f=window[name];if(typeof f!=='function'||f.__ms)return;const w=function(){if(MS.on){MS.off={p:0,d:0,h:0};MS.app={b:0,d:0,h:0};MS.lock=Date.now()+300000;msEv('Du: '+(name==='hot'?'kurz vorm Kommen':'zu hart')+' – Partner 5 min ohne Erhöhung',false)}return f.apply(this,arguments)};w.__ms=1;window[name]=w}
function msUi(){const c=el('msCard');if(!c)return;c.classList.toggle('hidden',!MS.on)}
function msBuild(){const run=el('run');if(!run||el('msCard'))return;const d=document.createElement('div');d.className='card hidden';d.id='msCard';
  d.innerHTML='<b>Mitspielen</b> <span class="k">(Partner greift ein)</span><div id="msPeer" style="margin-top:4px;font-weight:600">–</div><div class="k" id="msOff" style="margin-top:4px">–</div>'+
   '<div class="row" style="margin-top:4px"><button id="msReset">Verschiebung zurücksetzen</button> <button id="msAus">Partner aus</button> <button id="msKick">Mitspieler-Platz freigeben</button></div>'+
   '<div class="k" id="msEv" style="white-space:pre-wrap;font-size:13px;margin-top:4px"></div>';
  run.insertBefore(d,run.firstChild);
  el('msReset').onclick=()=>{MS.off={p:0,d:0,h:0};msEv('Du: Verschiebung zurückgesetzt')};
  el('msAus').onclick=()=>{if(!FH.ws||FH.ws.readyState!==1){alertMsg('Raum nicht verbunden – verbinde neu.');connect();return}
    const on=!FH.peers.allowed;wsSend({t:'allow',on});if(!on)MS.off={p:0,d:0,h:0};msEv(on?'Du: Partner darf steuern':'Du: Partner aus')};
  el('msKick').onclick=()=>{el('fhKick').click();MS.off={p:0,d:0,h:0};msEv('Du: Mitspieler-Platz freigegeben – er tippt „Erneut beitreten“, dann „Partner darf steuern“')};ui()}   // v7.41
function msInit(){
  if(!FH.orig){FH.orig=window.auW;window.auW=msWrap}
  msHook('zuHart');msHook('hot');msBuild();
  const fc=el('fhCard');if(fc&&!el('fhMit')){const r=document.createElement('div');r.className='row';r.style.marginTop='4px';
    r.innerHTML='<label><input type="checkbox" id="fhMit"> Mitspielen: Partner greift in meine Generator-Session ein</label><label><input type="checkbox" id="fhExt10"> Partner darf Burst/Extrem um 10 s verlängern</label>';
    fc.appendChild(r);const c=cfgGet();el('fhMit').checked=!!c.mit;el('fhExt10').checked=!!c.ext10;
    el('fhMit').onchange=()=>cfgSet('mit',el('fhMit').checked);el('fhExt10').onchange=()=>cfgSet('ext10',el('fhExt10').checked)}
  psBuildCfg();setInterval(psTick,1000);taBuild();setInterval(taTick,2000);chBuild();
  setInterval(msTick,200)}
// =====================================================================
// R1b (25.11.2026): Partner schickt Einstellungs-Code (E-Code), du uebernimmst oder lehnst ab
// =====================================================================
const PS={last:'',lastMs:0,u:null,name:''};
function psBuildCfg(){const fc=el('fhCard');if(!fc||el('psCfg'))return;const c=cfgGet();
  const d=document.createElement('div');d.id='psCfg';d.style.marginTop='6px';
  const sel=(id,opts,v)=>'<select id="'+id+'">'+opts.map(o=>'<option value="'+o[0]+'"'+(String(o[0])===String(v)?' selected':'')+'>'+o[1]+'</option>').join('')+'</select>';
  const ck=(id,t,v)=>'<label><input type="checkbox" id="'+id+'"'+(v?' checked':'')+'> '+t+'</label> ';
  d.innerHTML='<label><input type="checkbox" id="psOn"'+(c.pset?' checked':'')+'> Partner darf Einstellungen schicken</label>'+
    '<div class="row" style="margin-top:4px;flex-wrap:wrap;gap:6px">Härte bis '+sel('psH',[[1,'1'],[2,'2'],[3,'3'],[4,'4'],[5,'5']],c.pmH||5)+' Dauer bis '+sel('psD',[['20','20'],['30','30'],['45','45'],['60','60']],c.pmD||'60')+' min</div>'+
    '<div style="margin-top:4px">'+ck('psE','Endlos',c.pmE!==false)+ck('psB','Burst',c.pmB!==false)+ck('psX','Extrem',!!c.pmX)+ck('psR','Überraschung',c.pmR!==false)+ck('psK','Partner-Abend',!!c.pmK)+'</div>'+
    '<div class="mut" style="font-size:12px">Toys und Stellungen: nur deine abgehakten, er kann welche weglassen. Grenzen, Eintritt, Patterns bleiben deine.</div>';
  fc.appendChild(d);
  const bind=(id,k,ckb)=>{el(id).onchange=()=>{const v=ckb?el(id).checked:el(id).value;cfgSet(k,v);PS.last=''}};
  bind('psOn','pset',1);bind('psH','pmH');bind('psD','pmD');bind('psE','pmE',1);bind('psB','pmB',1);bind('psX','pmX',1);bind('psR','pmR',1);bind('psK','pmK',1)}
function psTick(){if(!FH.peers||!FH.peers.partner){PS.last='';return}
  let P;try{P=window.eHostP()}catch(e){return}P.allow=!!cfgGet().pset;try{P.kq=window.r2State?r2State():null}catch(e){}P.run=!!(typeof running!=='undefined'&&running);try{if(!P.run)P.cur=window.packE();else P.cur=PS.cur||''}catch(e){}if(P.cur)PS.cur=P.cur;
  const k=JSON.stringify(P),now=Date.now();if(k!==PS.last||now-PS.lastMs>15000){wsSend(Object.assign({t:'pcfg'},P));PS.last=k;PS.lastMs=now}}
function psRes(st,notes){wsSend({t:'pres',st,notes:notes||[]})}
function psCard(){let c=el('psCard');if(!c){c=document.createElement('div');c.className='card';c.id='psCard';c.style.borderColor='#2e7d32';
  const s=el('setup');s.insertBefore(c,s.firstChild)}return c}
function psRecv(m){
  if(!cfgGet().pset){psRes('nicht erlaubt');return}
  if(typeof running!=='undefined'&&running){psRes('Session läuft – nach dem Ende schicken');return}
  const u=window.unpackE(m.code);if(!u){psRes('Code ungültig');return}
  PS.u=u;PS.name=String(m.name||'').slice(0,40);const c=psCard();
  c.innerHTML='<b>Einstellungen vom Partner</b>'+(PS.name?' <span class="k">„'+PS.name.replace(/[<>&]/g,'')+'“</span>':'')+'<div class="k" style="margin:4px 0">'+window.eSum(u)+'</div>'+
    '<button id="psOk">Übernehmen</button> <button class="s" id="psNo">Ablehnen</button><div class="mut" id="psMsg"></div>';
  el('psOk').onclick=()=>{const n=window.applyE(PS.u,window.eHostP());c.innerHTML='<b>Einstellungen vom Partner übernommen</b>'+(PS.name?' „'+PS.name.replace(/[<>&]/g,'')+'“':'')+
      '<div class="k" style="margin:4px 0">'+(n.length?'Angepasst: '+n.join('; ')+'<br>':'')+'Härte genau so (ohne Bericht-Anpassung). Prüfen, dann Start.</div><button class="s" id="psBack">Meine Einstellungen zurück</button>';
    el('psBack').onclick=()=>{if(window.restoreOwn()){c.innerHTML='<span class="k">Deine Einstellungen sind wieder da.</span>';psRes('zurückgenommen')}};
    psRes('übernommen',n);try{say('Einstellungen vom Partner übernommen')}catch(e){}};
  el('psNo').onclick=()=>{c.remove();psRes('abgelehnt')};
  psRes('erhalten');try{say('Einstellungen vom Partner da')}catch(e){}}
// =====================================================================
// R3b (25.11.2026): Ton am iPhone – Partner-Ton hier hoeren, ueber das iPhone-Mikro sprechen (WebRTC nur Audio)
// =====================================================================
const TA={c:{},mic:null,micOn:false,outOn:true,camMs:0,err:'',blk:false};   // 25.11.: Sprechrunde – je Gegenstelle (Mitspieler, Zuschauer) eine Ton-Verbindung
const TICE=[{urls:'stun:stun.cloudflare.com:3478'}];
function taOn(){return !!cfgGet().iph}
window.taNeedsMic=()=>taOn();
function taWh(){return true}   // 27.11.: Zuschauer hoeren immer alle (wer nicht gehoert werden will: eigenes Mikro aus)
function taSt(t){const e=el('taSt');if(e)e.textContent=t}
function taP(){return Object.values(TA.c).find(c=>c.role==='partner')}
function taUi(){const G='#2e7d32',R='#c62828';   // v7.9b: gruen = an, rot = aus (Startseite + Lauf-Bildschirm)
  for(const id of ['taMic','taMic2']){const m=el(id);if(m){m.textContent='Mein Mikro '+(TA.micOn?'an':'aus');m.style.background=TA.micOn?G:R;m.style.color='#fff'}}
  for(const id of ['taOut','taOut2']){const o=el(id);if(o){o.textContent='Ton '+(TA.outOn?'an':'aus');o.style.background=TA.outOn?G:R;o.style.color='#fff'}}
  const n=Object.keys(TA.c).length;{const rr=el('taRun');if(rr)rr.style.display=taOn()&&n?'':'none'}
  const r=el('taRow');if(r)r.style.display=taOn()?'':'none';const P=taP(),W=Object.values(TA.c).filter(c=>c.role==='watcher');
  const st=P?({connected:'Ton verbunden',connecting:'Ton verbindet …',new:'Ton verbindet …',failed:'Ton: Verbindung klappt nicht',disconnected:'Ton unterbrochen'}[P.pc.connectionState]||P.pc.connectionState):(taOn()?(FH.peers&&FH.peers.partner?'Ton: warte …':'Ton: kein Mitspieler'):'');
  TA.blk=Object.values(TA.c).some(c=>c.aud&&c.aud.srcObject&&c.aud.paused&&TA.outOn);
  const det=Object.values(TA.c).map(c=>(c.role==='partner'?'Mitspieler':'Z'+(c.no||'?'))+(c.pc.connectionState==='connected'?(c.aud&&c.aud.srcObject?(c.aud.paused?' ⏸':' ✓'):' (kein Ton)'):' …')).join(', ');
  taSt((TA.blk?'🔈 Tippen für Ton! · ':'')+st+(det?' · '+det:'')+(TA.err?' · Mikro: '+TA.err:''));
  for(const id of ['taMic','taMic2']){const m=el(id);if(m&&TA.err&&!TA.micOn)m.textContent='Mein Mikro aus (Fehler)'}}
// 25.11.: Lautstaerke je Teilnehmer (0–200 %) ueber Web Audio (Verstaerkung); Rueckfall: normales Ton-Element ohne Regler
const TV={ctx:null,ok:null};
function tvKey(c){return c.role==='partner'?'p:'+(c.nm||'Mitspieler'):'w:'+(c.nm||'Z'+(c.no||'?'))}
function tvName(c){return c.role==='partner'?(c.nm||'Mitspieler'):(c.nm?c.nm+' (Z'+c.no+')':'Zuschauer '+(c.no||'?'))}
function tvGet(c){const v=(cfgGet().vol||{})[tvKey(c)];return v===undefined?100:+v}
function tvUse(){return cfgGet().volOn!==false}
function tvCtx(){if(TV.ok===false)return null;try{if(!TV.ctx){const AC=window.AudioContext||window.webkitAudioContext;TV.ctx=new AC()}if(TV.ctx.state!=='running')TV.ctx.resume().catch(()=>{});return TV.ctx}catch(e){TV.ok=false;return null}}
function tvAttach(c,stream){if(!tvUse())return;const ctx=tvCtx();if(!ctx)return;
  try{if(c.src)try{c.src.disconnect()}catch(e){}c.src=ctx.createMediaStreamSource(stream);c.g=ctx.createGain();c.src.connect(c.g);c.g.connect(ctx.destination);TV.ok=true}
  catch(e){TV.ok=false;c.g=null}}
function tvApply(c){const on=TA.outOn&&!c.muted;if(c.g){c.g.gain.value=on?tvGet(c)/100:0;if(c.aud)c.aud.muted=true}else if(c.aud)c.aud.muted=!on}
function tvRender(){const L=Object.values(TA.c).filter(c=>c.aud);const html=!L.length?'':(TV.ok===false?'<span class="k">Lautstärke hier nicht möglich</span>':
  L.map(c=>'<label style="display:flex;align-items:center;gap:6px;font-size:14px">'+tvName(c).replace(/[<>&]/g,'')+' <input type="range" min="0" max="200" step="10" value="'+tvGet(c)+'" data-k="'+tvKey(c)+'" style="flex:1"> <span>'+tvGet(c)+' %</span></label>').join(''));
  for(const id of ['tvBox','tvBox2']){const b=el(id);if(!b)continue;const k=html;if(b.dataset.k===k)continue;b.dataset.k=k;b.innerHTML=k;
    b.querySelectorAll('input').forEach(r=>r.oninput=()=>{const o=cfgGet();o.vol=o.vol||{};o.vol[r.dataset.k]=+r.value;cfgSet('vol',o.vol);r.nextElementSibling.textContent=r.value+' %';for(const c of Object.values(TA.c))tvApply(c)})}}
function taWait(pc){return new Promise(r=>{if(pc.iceGatheringState==='complete')return r();const t=setTimeout(r,2500);pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);r()}})})}
function taTrack(c){return TA.micOn&&TA.mic&&(c.role==='partner'||taWh())?TA.mic.getAudioTracks()[0]:null}
function taSet(){for(const c of Object.values(TA.c)){if(c.aS)c.aS.replaceTrack(taTrack(c));tvApply(c)}tvRender()}
function taDrop(id){const c=TA.c[id];if(!c)return;try{c.pc.close()}catch(e){}if(c.src)try{c.src.disconnect()}catch(e){}if(c.aud){c.aud.srcObject=null;c.aud.remove()}delete TA.c[id];taUi()}
function taClose(){for(const id in TA.c)taDrop(id)}
async function taOffer(to,role){taDrop(to);if(typeof RTCPeerConnection==='undefined'){taSt('Ton: dieser Browser kann kein WebRTC');return}
  const pc=new RTCPeerConnection({iceServers:TICE}),c={pc,role,aS:null,aud:null,muted:false,t0:Date.now()};TA.c[to]=c;
  const tr=pc.addTransceiver('audio',{direction:'sendrecv'});c.aS=tr.sender;tr.sender.replaceTrack(taTrack(c));
  pc.ontrack=e=>{if(!c.aud){c.aud=document.createElement('audio');c.aud.autoplay=true;c.aud.setAttribute('playsinline','');document.body.appendChild(c.aud)}
    const ms=new MediaStream([e.track]);c.aud.srcObject=ms;tvAttach(c,ms);tvApply(c);c.aud.play().catch(()=>taSt('Ton: einmal „Ton“ tippen'))};
  pc.onconnectionstatechange=()=>{taUi();if(pc.connectionState==='failed'&&TA.c[to]===c)setTimeout(()=>{if(TA.c[to]===c)taOffer(to,role)},4000)};
  try{await pc.setLocalDescription(await pc.createOffer());await taWait(pc);if(TA.c[to]!==c)return;
    wsSend({t:'sig',to,data:{ch:'aud',type:'offer',sdp:pc.localDescription.sdp}})}catch(e){taSt('Ton: Fehler '+e.message)}taUi()}
async function taSig(m){if(!m.data||m.data.ch!=='aud')return;const c=TA.c[m.from];
  if(m.data.type==='answer'&&c){try{await c.pc.setRemoteDescription({type:'answer',sdp:m.data.sdp})}catch(e){}}
  else if(m.data.type==='again'&&taOn()){const p=((FH.peers&&FH.peers.list)||[]).find(x=>x.id===m.from);const r=c?c.role:(p&&p.role);if(r==='partner'||r==='watcher')taOffer(m.from,r)}}   // 27.11.: auch ohne bestehende Verbindung
function taTick(){const list=(FH.peers&&FH.peers.list)||[];for(const p of list)if(TA.c[p.id]){TA.c[p.id].no=p.no;TA.c[p.id].nm=p.nm}const _x=0,want=taOn()&&FH.ws&&FH.ws.readyState===1?list.filter(x=>x.role==='partner'||x.role==='watcher'):[];
  for(const id in TA.c)if(!want.some(x=>x.id===id))taDrop(id);
  for(const p of want){if(!TA.c[p.id])taOffer(p.id,p.role);else TA.c[p.id].muted=!!p.muted}
  // 27.11.: haengt eine Ton-Verbindung (nicht verbunden) laenger als 15 s, neu anbieten (z. B. Angebot ging verloren)
  {const now=Date.now();for(const p of want){const c=TA.c[p.id];if(c&&c.pc.connectionState!=='connected'&&now-(c.t0||now)>15000){auLog('Ton: '+(p.role==='partner'?'Mitspieler':'Z'+(p.no||'?'))+' '+c.pc.connectionState+' – neu verbinden');taOffer(p.id,p.role)}}}
  taSet();
  const now=Date.now();if(FH.peers&&FH.peers.camera&&now-TA.camMs>5000){wsSend({t:'camcfg',iph:taOn()});TA.camMs=now}taUi()}
async function taMicToggle(){taPlayAll();
  try{if(navigator.audioSession)navigator.audioSession.type='play-and-record'}catch(e){}   // v7.9f: Generator setzt sonst 'playback' -> Mikro verboten
  if(!TA.micOn){const live=TA.mic&&TA.mic.getAudioTracks().some(t=>t.readyState==='live');
    if(!live){TA.mic=null;TA.err='frage Mikro an …';taUi();
      const gum=c=>Promise.race([navigator.mediaDevices.getUserMedia(c),new Promise((_,r)=>setTimeout(()=>r(new Error('keine Antwort vom Browser (8 s)')),8000))]);
      try{TA.mic=await gum({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}
      catch(e){try{TA.mic=await gum({audio:true})}catch(e2){TA.err=(e2.name||'')+' '+(e2.message||'')}}}
    if(TA.mic){TA.micOn=true;TA.err=''}}
  else TA.micOn=false;taSet();taUi()}
// iOS spielt Ton erst nach einer Beruehrung: jeder Tipp startet alle wartenden Ton-Elemente
function taPlayAll(){if(TV.ctx&&TV.ctx.state!=='running')TV.ctx.resume().catch(()=>{});for(const c of Object.values(TA.c))if(c.aud&&c.aud.srcObject&&c.aud.paused&&TA.outOn)c.aud.play().catch(()=>{})}
['touchend','click'].forEach(ev=>document.addEventListener(ev,()=>{if(TA.blk||Object.keys(TA.c).length)taPlayAll()},true));
async function taTest(){const r=[];const ok=x=>x?'ja':'NEIN';
  r.push('WebRTC: '+ok(typeof RTCPeerConnection!=='undefined'));r.push('Mikro-Zugriff möglich: '+ok(!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)));taSt('Ton-Test läuft …');
  let mic=null;try{mic=await navigator.mediaDevices.getUserMedia({audio:true});r.push('Mikro erlaubt: ja')}catch(e){r.push('Mikro erlaubt: NEIN ('+e.name+')')}
  try{const a=new RTCPeerConnection(),b=new RTCPeerConnection();a.onicecandidate=e=>e.candidate&&b.addIceCandidate(e.candidate);b.onicecandidate=e=>e.candidate&&a.addIceCandidate(e.candidate);
    let got=false;b.ontrack=()=>{got=true};if(mic)a.addTrack(mic.getAudioTracks()[0],mic);else a.addTransceiver('audio');
    await a.setLocalDescription(await a.createOffer());await b.setRemoteDescription(a.localDescription);await b.setLocalDescription(await b.createAnswer());await a.setRemoteDescription(b.localDescription);
    await new Promise(res=>{const t0=Date.now(),iv=setInterval(()=>{if(b.connectionState==='connected'||Date.now()-t0>6000){clearInterval(iv);res()}},200)});
    r.push('Verbindung im iPhone: '+ok(b.connectionState==='connected'&&got));a.close();b.close()}catch(e){r.push('Verbindung im iPhone: NEIN ('+e.message+')')}
  if(mic)mic.getTracks().forEach(t=>t.stop());
  const good=r.every(x=>!/NEIN/.test(x));alertMsg('Ton-Test: '+(good?'geht ✓':'geht nicht')+' – '+r.join(' · '));taSt(good?'Ton-Test: geht':'Ton-Test: geht nicht')}
function taBuild(){const fc=el('fhCard');if(!fc||el('taBox'))return;const d=document.createElement('div');d.id='taBox';d.style.marginTop='6px';
  d.innerHTML='<label><input type="checkbox" id="taIph"> Ton am iPhone (Partner hier hören, über das iPhone sprechen)</label> <button class="s" id="taTest">Ton-Test</button>'+
   '<div class="row" id="taRow" style="margin-top:4px"><button class="s" id="taMic">Mikro aus</button> <button class="s" id="taOut">Ton an</button> <button class="s" id="taRe">Ton neu verbinden</button></div><div id="tvBox" style="margin-top:4px"></div><label class="k" style="font-size:12px"><input type="checkbox" id="tvOn"> Lautstärke-Regler nutzen (aus, falls kein Ton kommt)</label><div class="k" id="taSt" style="font-size:13px"></div>';
  fc.appendChild(d);el('taIph').checked=taOn();
  el('taIph').onchange=()=>{cfgSet('iph',el('taIph').checked);try{if(navigator.audioSession&&running)navigator.audioSession.type=el('taIph').checked?'play-and-record':'playback'}catch(e){}TA.camMs=0;if(!el('taIph').checked)taClose();taTick()};
  el('tvOn').checked=tvUse();el('tvOn').onchange=()=>{cfgSet('volOn',el('tvOn').checked);alertMsg('Wirkt nach Neuverbinden (Haken „Ton am iPhone“ aus und an).')};

  el('taTest').onclick=taTest;el('taMic').onclick=taMicToggle;
  const reT=()=>{taClose();TA.reMs=Date.now();taPlayAll();taTick();auLog('Ton: alle Verbindungen neu (Knopf)');taSt('Ton: verbinde neu …')};el('taRe').onclick=reT;   // 27.11.
  const outT=()=>{TA.outOn=!TA.outOn;taSet();if(TA.outOn)for(const c of Object.values(TA.c))if(c.aud)c.aud.play().catch(()=>{});taUi()};el('taOut').onclick=outT;
  const eb=el('endbtn');if(eb&&!el('taRun')){const r=document.createElement('div');r.id='taRun';r.style.cssText='display:none;margin-top:10px';
    r.innerHTML='<button id="taMic2" style="width:48%">Mein Mikro aus</button> <button id="taOut2" style="width:48%">Ton an</button><button id="taRe2" class="s" style="width:98%;margin-top:4px">Ton neu verbinden</button><details style="margin-top:4px"><summary class="k">Lautstärke</summary><div id="tvBox2"></div></details>';
    eb.parentNode.insertBefore(r,eb.nextSibling);el('taMic2').onclick=taMicToggle;el('taOut2').onclick=outT;el('taRe2').onclick=reT}
  taUi()}
// =====================================================================
// 25.11.: Chat mitlesen (Schalter). Generator zeigt die letzten Nachrichten im Lauf-Bildschirm, Tipp = ganzer Chat + Eingabe
// =====================================================================
const CH={list:[],open:false};
function chWho(m){if(m.role==='host')return 'Du';if(m.role==='partner')return m.nm||'Mitspieler';return m.nm?m.nm+' (Z'+(m.no||'?')+')':'Zuschauer '+(m.no||'')}
function chMode(){const c=cfgGet();return c.chm||(c.chat?'alle':'aus')}   // 27.11.: aus | rp (nur Reaktionen vom Mitspieler, kein Chat) | alle
function chOn(){return chMode()==='alle'}
function chRender(){const box=el('chBox');if(!box)return;const md=chMode();box.style.display=md!=='aus'&&FH.room?'':'none';{const r=el('chIn');if(r)r.parentNode.style.display=md==='alle'?'':'none'}
  const L=CH.list,fmt=m=>m.ts+'  '+chWho(m)+': '+m.txt+(m.n>1?' ×'+m.n:'');
  el('chLast').textContent=CH.open?'▲ zuklappen':(L.length?L.slice(-3).map(fmt).join('\n'):(md==='rp'?'Noch keine Reaktionen vom Mitspieler':'Noch keine Nachrichten (tippen zum Schreiben)'));
  el('chAll').style.display=CH.open?'':'none';el('chLog').textContent=L.map(fmt).join('\n');el('chLog').scrollTop=1e6}
function chAdd(m){if(chMode()==='rp'&&!(m.r&&m.role==='partner'))return;   // Worker filtert schon, hier zur Sicherheit
  const l=CH.list[CH.list.length-1];if(m.r&&l&&l.r&&l.from===m.from&&l.txt===m.txt){l.n=(l.n||1)+1;chRender();return}   // 27.11.: gleiche Reaktion hintereinander -> ×n
  CH.list.push(Object.assign({ts:new Date().toTimeString().slice(0,5)},m));CH.list=CH.list.slice(-60);chRender()}
function chSendOn(){const md=chMode();wsSend({t:'chatHost',on:md==='alle',rp:md==='rp'})}
function chBuild(){const fc=el('fhCard');if(fc&&!el('chOn')){const r=document.createElement('label');r.style.display='block';r.style.marginTop='6px';
    r.innerHTML='Chat im Generator <select id="chOn"><option value="aus">aus</option><option value="rp">nur Reaktionen vom Mitspieler</option><option value="alle">alles mitlesen</option></select><div class="k" style="font-size:13px">„alles mitlesen“: Partner/Zuschauer sehen „Dein Gegenüber liest mit“. „nur Reaktionen“: kein Chat, nur 👍 🔥 … vom Mitspieler.</div>';fc.appendChild(r);el('chOn').value=chMode();
    el('chOn').onchange=()=>{cfgSet('chm',el('chOn').value);CH.list=[];chSendOn();chRender()}}
  const nx=el('next');if(nx&&!el('chBox')){const d=document.createElement('div');d.className='card';d.id='chBox';d.style.display='none';
    d.innerHTML='<div id="chLast" class="k" style="white-space:pre-wrap;font-size:14px;cursor:pointer"></div><div id="chAll" style="display:none;margin-top:6px">'+
      '<div id="chLog" class="k" style="white-space:pre-wrap;font-size:14px;line-height:1.4;max-height:7.2em;overflow-y:auto;border:1px solid #444;border-radius:6px;padding:4px"></div>'+
      '<div class="row" style="margin-top:4px"><input id="chIn" maxlength="200" placeholder="Nachricht" style="flex:1;font-size:16px;padding:6px"> <button class="s" id="chSend">Senden</button></div></div>';
    nx.parentNode.insertBefore(d,nx.nextSibling);
    el('chLast').onclick=()=>{CH.open=!CH.open;chRender()};
    const send=()=>{const t=el('chIn').value.trim();if(!t)return;wsSend({t:'chat',txt:t});chAdd({role:'host',txt:t});el('chIn').value=''};
    el('chSend').onclick=send;el('chIn').addEventListener('keydown',e=>{if(e.key==='Enter')send()})}
  chRender()}
/* TEST-HOOKS (nur fuer automatische Tests im Browser, keine Funktion im Betrieb): MS._shift / MS._dbg */
window.MS=MS;MS._shift=d=>msShift(d);MS._dbg={intent:m=>onIntent(m),kante:()=>msKante(),TV,chAdd:m=>chAdd(m),CH,taTick:()=>taTick(),taSig:m=>taSig(m),taMic:()=>taMicToggle(),TA,psRecv:m=>psRecv(m),psTick:()=>psTick(),flush:()=>msFlush(),lim:()=>msLimits(),E:()=>flim().E};window.msLimitsDbg=()=>JSON.stringify(msLimits());
window.FH=FH;window.fhStop=stopDirect;
window.fhBericht=txt=>{if(FH.ws&&FH.ws.readyState===1)wsSend({t:'bericht',txt:String(txt).slice(0,6000)})};   // v7.14 N1
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
