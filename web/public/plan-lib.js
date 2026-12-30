/* Session-Plan (v7.30, G112): gemeinsam fuer Generator (index.html) und Partner-Seite (partner.html).
   Code: P1.<base64url(JSON)>. Plan = {n Name, f von, d Datum, t Start-Toy-Wunsch, e letzter Block endlos, b Bloecke}.
   Bloecke (v7.31 + Schleifen ls {n: 2..20, 0 endlos} / le): m Maschine {s,bpm,pat,d,h,pos,tx} · f Streaming-Form {s,form,bpm,d,h,ha,tx} · r Reiten {s,art,bpm,toy,tx}
            w Toywechsel {toy} · p Pause {s,tx}.  Toy-Wunsch: '' = du waehlst, '<' kleineres, '>' groesseres, sonst Name.
   Sicherheit macht der Generator (Grenzen, Toy-Tiefe, Hub-Regel, 120/180-BPM-Dauer); hier nur Eingabe-Bereiche. */
(function(G){
const PATN=['Simple Stroke','Deeper',"Stop'n'Go","Half'n'Half",'Teasing or Pounding','Insist'];
const RIDE={t:'langsam und tief',n:'normal',k:'schnell und kurz',g:'Grinden (Toy bleibt tief)',u:'Humpen (Toy bleibt tief)',i:'Kippen (Toy bleibt tief)',c:'Kreisen (Toy bleibt tief)',h:'Sitzen und halten'};
/* v7.36 (G118): Reit-Bewegungen wie im Generator (CGMV) + Halten; Standard-BPM und Ansage-Text beim Wechseln */
const RIDEMV={g:{bpm:30,tx:'Tief sitzen, Becken vor und zurück schieben, Toy bleibt drin.'},u:{bpm:65,tx:'Tief sitzen, Becken kräftig im Takt vor und zurück stoßen.'},i:{bpm:20,tx:'Tief sitzen, Becken langsam nach vorn und hinten kippen.'},c:{bpm:15,tx:'Tief sitzen, Becken langsam und groß kreisen.'},h:{bpm:0,tx:'Ganz drin sitzen bleiben, nicht bewegen.'}};
const RIDEHORIZ=a=>!!RIDEMV[a]&&a!=='h';
/* v7.38 Reiten: Tiefe (Anteil der Toy-Laenge) und Hub waehlbar; leer = wie Art (alte Plaene unveraendert) */
const RDF={k:.12,q:.25,h:.5,d:.75,m:1},RHF={s:1,m:1,l:1},RDN=[['','wie Art'],['k','nur der Kopf'],['q','¼ rein'],['h','½ rein'],['d','¾ rein'],['m','so tief es geht']],RHN=[['','wie Art'],['s','kleine Stöße'],['m','halbe Stöße'],['l','lange Stöße']];
function rideGeo(x,L){const a=x.art;if(a==='h')return{d:Math.max(2,Math.round(L)),h:0};
 const f=RDF[x.rd]||(a==='t'?1:a==='k'?.6:.8),d=Math.max(2,Math.round(L*f));if(RIDEHORIZ(a))return{d,h:0};
 let h;if(RHF[x.rh]){h=Math.min(d,x.rh==='s'?3:x.rh==='m'?Math.max(3,Math.round(d*.5)):Math.max(3,Math.round(d*.85)))}
 else h=a==='k'?Math.min(d,3):a==='t'?Math.max(3,Math.round(d*.85)):Math.max(3,Math.round(d*.5));
 return{d,h}}
const HV={c:.35,n:.45,m:.6,p:.75},HVN={c:'vorsichtig',n:'normal',m:'mehr',p:'Porno'};   // Hub-Tempo des Plans (m/s), gilt fuer alle Bloecke, ohne 40-s-Regel und ohne Stufe weniger bei fixierten Stellungen
const TYP={m:'Maschine',f:'Streaming-Form',r:'Reiten',h:'Halten (Maschine steht, Toy drin)',w:'Toywechsel',g:'Gleitgel-Pause',p:'Pause',ls:'Schleife Start',le:'Schleife Ende'};
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=(v,a,b,d)=>{v=+v;return isFinite(v)&&String(v)!==''?Math.max(a,Math.min(b,v)):d};
const r1=v=>Math.round(v*10)/10,dz=v=>String(r1(v)).replace('.',',');
function clean(x){
 if(!x||typeof x!=='object')return null;const t=x.t,s=Math.round(num(x.s,5,7200,60)),tx=String(x.tx||'').slice(0,120);
 if(t==='m')return{t,s,bpm:Math.round(num(x.bpm,15,240,45)),pat:PATN.includes(x.pat)?x.pat:'Simple Stroke',sx:Math.round(num(x.sx,-100,100,0)/10)*10,d:r1(num(x.d,.5,40,8)),h:r1(num(x.h,.5,40,4)),pos:String(x.pos||'').slice(0,160),tx};   // sx = Sensation (v7.34)
 if(t==='f')return{t,s,form:String(x.form||'atem').replace(/[^a-z0-9_]/gi,'').slice(0,20)||'atem',bpm:Math.round(num(x.bpm,15,240,45)),d:r1(num(x.d,.5,40,8)),h:r1(num(x.h,.5,40,4)),ha:Math.round(num(x.ha,1,5,3)),pos:String(x.pos||'').slice(0,160),tx};
 if(t==='r'){const art=RIDE[x.art]?x.art:'n';const o={t,s,art,bpm:art==='h'?0:Math.round(num(x.bpm,RIDEHORIZ(art)?10:15,120,RIDEHORIZ(art)?RIDEMV[art].bpm:30)),toy:String(x.toy||'').slice(0,40),tx};if(art!=='h'&&RDF[x.rd])o.rd=x.rd;if(art!=='h'&&!RIDEHORIZ(art)&&RHF[x.rh])o.rh=x.rh;return o}
 if(t==='h')return{t,s,tx};   // Maschine steht, Toy bleibt tief drin (Edge/Nachspueren)
 if(t==='w')return{t,s:0,toy:String(x.toy||'').slice(0,40)};
 if(t==='p')return{t,s,tx};
 if(t==='g')return{t,s:0,tx};   // Gleitgel-Pause: Maschine aus, Spitze bleibt am Eintritt, weiter per Knopf
 if(t==='ls')return{t,s:0,n:Math.round(num(x.n,0,20,3))};   // n = Durchgaenge, 0 = endlos
 if(t==='le')return{t,s:0};
 return null}
function norm(p){p=p||{};return{n:String(p.n||'Plan').slice(0,40),f:String(p.f||'').slice(0,30),d:+p.d||Date.now(),t:String(p.t||'').slice(0,40),e:p.e?1:0,hv:HV[p.hv]?p.hv:(HV[p.v]?p.v:'n'),b:(Array.isArray(p.b)?p.b:[]).slice(0,80).map(clean).filter(Boolean)}}
function enc(p){const o=Object.assign({v:1},norm(p));const u=new TextEncoder().encode(JSON.stringify(o));let s='';u.forEach(c=>s+=String.fromCharCode(c));
 return 'P1.'+btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function dec(txt){const m=/P1\.([A-Za-z0-9_-]{8,})/.exec(String(txt||'').replace(/\s+/g,''));if(!m)return null;
 try{let b=m[1].replace(/-/g,'+').replace(/_/g,'/');while(b.length%4)b+='=';const bin=atob(b),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  const o=JSON.parse(new TextDecoder().decode(u));if(!o||!(o.v===1||HV[o.v])||!Array.isArray(o.b))return null;   /* v7.32a: Codes aus v7.32 hatten v = Hub-Tempo statt Version */const p=norm(o);return p.b.length?p:null}catch(e){return null}}
/* Schleifen pruefen: keine Verschachtelung, Start/Ende paarweise, kein Toywechsel in der Schleife, endlose Schleife nur am Schluss */
function struct(p){const B=p.b||[],err=[],lv=[];let open=-1,endl=false,after=false;
 B.forEach((x,i)=>{if(after&&x.t!=='w')after=2;
  if(x.t==='ls'){if(open>=0)err.push('Block '+(i+1)+': Schleife in Schleife geht nicht.');else open=i;lv.push(0);return}
  if(x.t==='le'){if(open<0)err.push('Block '+(i+1)+': „Schleife Ende“ ohne Start.');else{if(i===open+1)err.push('Block '+(i+1)+': leere Schleife.');if(B[open].n===0)after=true;open=-1}lv.push(0);return}
  if(open>=0&&x.t==='g')err.push('Block '+(i+1)+': keine Gleitgel-Pause in einer Schleife.');
  if(open>=0&&x.t==='w')err.push('Block '+(i+1)+': kein Toywechsel in einer Schleife.');
  lv.push(open>=0?1:0)});
 if(open>=0)err.push('Block '+(open+1)+': „Schleife Ende“ fehlt.');
 if(after===2)err.push('Nach einer endlosen Schleife kommt nichts mehr – Blöcke dahinter entfernen.');
 return{err,lv}}
function secs(p){const B=p.b||[];let a=0,inL=0,n=1;B.forEach(x=>{if(x.t==='ls'){inL=1;n=x.n||1;return}if(x.t==='le'){inL=0;n=1;return}if(x.t!=='w')a+=(x.s||0)*(inL?n:1)});return a}
function endless(p){return !!p.e||(p.b||[]).some(x=>x.t==='ls'&&x.n===0)}
function dauer(p){const s=secs(p),m=Math.round(s/60);return (m<1?s+' s':m+' min')+(endless(p)?' + endlos':'')}
/* Pruefung eines Maschinen-/Form-Blocks wie im Generator (addRemote): mp = Maschinen-Profil des Generators, cap = Toy-Tiefe (cm) oder 0.
   Liefert Hinweise [Stufe, Text] und die Werte, mit denen der Block ungefaehr laeuft. */
function calc(x,mp,cap,v){
 mp=mp||{};const M=[],fix=(mp.fix||[]).some(n=>x.pos&&(x.pos===n||x.pos.indexOf(n+',')===0)),wack=(mp.wack||[]).some(n=>x.pos&&(x.pos===n||x.pos.indexOf(n+',')===0));
 const V=HV[v]||HV.n;
 let bpm=x.bpm;const lim=[];
 if(mp.sp&&bpm>mp.sp){lim.push('Speed max '+mp.sp);bpm=mp.sp}
 if(fix&&bpm>95){lim.push('fixierte Stellung 95');bpm=95}else if(wack&&bpm>110){lim.push('wackelige Stellung 110');bpm=110}
 if(lim.length)M.push(['o','Tempo '+x.bpm+' → '+bpm+' BPM ('+lim.join(', ')+')']);
 let d=Math.max(2,x.d);if(x.d<2)M.push(['o','Tiefe mind. 2 cm']);
 if(cap&&d>cap){M.push(['o','Toy nur '+cap+' cm einführbar → Tiefe '+cap]);d=cap}
 if(mp.tu&&d>mp.tu){M.push(['o','Tiefen-Grenze '+r1(mp.tu)+' cm → Tiefe '+r1(mp.tu)]);d=mp.tu}
 if(mp.um&&d>mp.um){M.push(['o','Maschinenweg reicht bis '+r1(mp.um)+' cm']);d=mp.um}
 if(x.pos&&/(Knie|Beine) (zusammen|geschlossen)/.test(x.pos)){const mn=Math.min(d,mp.e>0?1.5:1);const d2=Math.max(mn,d-1.5);if(d2<d){M.push(['o','Enge Stellung: '+r1(d-d2)+' cm weniger tief']);d=d2}}
 if(bpm>=80&&mp.e>0&&d<2.4){const d2=Math.min(2.4,cap||99,mp.tu||99,mp.um||99);if(d2>d){M.push(['o','ab 80 BPM mind. '+r1(d2)+' cm tief (bleibt drin)']);d=d2}}
 let h=Math.min(x.h,d);const why=[];if(x.h>d)why.push('höchstens so lang wie die Tiefe');
 const hv=V*3000/Math.max(15,bpm);if(h>hv){h=hv;why.push('Hub-Tempo '+HVN[v||'n']+' '+String(V).replace('.',',')+' m/s')}
 if(bpm>=80&&h>d-2){h=Math.max(.5,d-2);why.push('ab 80 BPM bleiben 2 cm drin')}
 if(bpm>=140&&mp.hc&&h>mp.hc){h=mp.hc;why.push('Hub max ab 140 BPM')}
 if(mp.hb&&h>mp.hb){h=mp.hb;why.push('Hub-Grenze')}
 h=Math.max(.5,Math.floor(h*10)/10);
 let sx=x.sx||0;if(x.pat==='Teasing or Pounding'&&sx>50&&h>d/2){M.push(['o','Pounding +'+sx+' nur mit Hub bis zur halben Tiefe → läuft mit +50']);sx=50}   // wie Generator (v7.10k)
 if(h<x.h-.15){const bh=Math.floor(V*3000/x.h/5)*5;
  M.push(['o','Hub '+x.h+' → '+h+' cm ('+why.join(', ')+').'+(why.some(w=>w.startsWith('Hub-Tempo'))?' Für '+x.h+' cm Hub gehen max. '+Math.max(15,Math.min(240,bh))+' BPM.':'')])}
 return{M,bpm,d:r1(d),h,sx}}
function nToy(p){return (p.b||[]).filter(x=>x.t==='w').length}
function toyTxt(v){return v===''?'du wählst':v==='<'?'kleineres':v==='>'?'größeres':v}
function desc(x,i){if(x.t==='ls')return 'Schleife Start · '+(x.n?x.n+'×':'endlos');if(x.t==='le')return 'Schleife Ende';const mn=x.s>=60?(Math.round(x.s/6)/10)+' min':x.s+' s';
 if(x.t==='m')return mn+' · '+x.bpm+' BPM · '+x.pat+' · Tiefe '+x.d+' cm · Hub '+x.h+' cm';
 if(x.t==='f')return mn+' · Form · '+x.bpm+' BPM · Tiefe '+x.d+' · Hub '+x.h+' · Härte '+x.ha;
 if(x.t==='r')return mn+' · Reiten '+RIDE[x.art]+(x.art==='h'?'':' · '+x.bpm+' BPM');
 if(x.t==='h')return mn+' · Halten (Maschine steht)';
 if(x.t==='g')return 'Gleitgel-Pause · weiter per Knopf';
 if(x.t==='w')return 'Toywechsel → '+toyTxt(x.toy);
 return mn+' · Pause'}
const NEW={m:()=>({t:'m',s:300,bpm:45,pat:'Simple Stroke',d:8,h:4,pos:'',tx:''}),f:()=>({t:'f',s:180,form:'atem',bpm:45,d:8,h:4,ha:3,pos:'',tx:''}),
 r:()=>({t:'r',s:180,art:'n',bpm:30,toy:'',tx:''}),h:()=>({t:'h',s:20,tx:'Maschine steht, tief drin. Halten und atmen.'}),a:()=>({t:'m',s:120,bpm:15,pat:'Simple Stroke',sx:0,d:4,h:2,pos:'',tx:'Ausklang. Ruhig atmen.'}),w:()=>({t:'w',s:0,toy:''}),p:()=>({t:'p',s:60,tx:''}),g:()=>({t:'g',s:0,tx:''}),ls:()=>({t:'ls',s:0,n:3}),le:()=>({t:'le',s:0})};
/* v7.34 Bewegungs-Vorschau: Metronom + Balken folgen dem Muster (OSSM StrokeEngine, Stand 065c1c7), der Streaming-Form (formen-lib)
   oder dem Reiten. Klick = Ankunft am tiefsten Punkt eines Stosses. Werte in cm im Koerper (Reiten: cm auf dem Toy). Vorschau = ungefaehr. */
const SENS_N={'Teasing or Pounding':1,"Half'n'Half":1,'Deeper':1,"Stop'n'Go":1,'Insist':1};
function sensTxt(pat,v){v=+v||0;const a=Math.abs(v);
 if(pat==='Teasing or Pounding')return v>0?'Pounding: rein '+dz(1+4*a/100)+'× schneller als raus':v<0?'Teasing: raus '+dz(1+4*a/100)+'× schneller als rein':'neutral (wie Simple Stroke)';
 if(pat==="Half'n'Half")return 'voller und halber Stoß im Wechsel'+(v>0?', rein schneller':v<0?', raus schneller':'');
 if(pat==='Deeper'){const n=v<0?Math.round(2+9*(v+100)/100):Math.round(11+21*v/100);return 'in '+n+' Stößen bis ganz tief, dann von vorn'}
 if(pat==="Stop'n'Go")return 'Serien von 1–5 Stößen, danach '+dz((100+(v+100)/200*9900)/1000)+' s Pause';
 if(pat==='Insist')return v===0?'voller Hub':'nur '+(100-a)+' % des Hubs, '+(v>0?'im tiefen Teil':'im flachen Teil')+', gleiche Geschwindigkeit (schneller Takt)';
 return ''}
/* Bewegungsfolge: {p0, M:[{to,dur,hold,click}], sc (Skala cm), ticks} */
function moves(x,v){const T=60/Math.max(15,v.bpm),hi=v.d,lo=Math.max(0,v.d-v.h),M=[],push=(to,dur,hold,click)=>M.push({to,dur:Math.max(.03,dur),hold:hold||0,click:!!click});
 if(x.t==='r'&&v.mv){const Tm=60/Math.max(8,v.bpm);for(let i=0;i<4;i++){push(1,Tm/2,0,1);push(0,Tm/2)}return{p0:0,M,sc:v.L,ticks:[.25,.5,.75].map(f=>[f*v.L,f===.5?'½':f<.5?'¼':'¾']).concat([[v.L,'ganz']]),ride:1,mv:v.mv,dep:v.d,Tm}}
 if(x.t==='r'){const L=v.L;for(let i=0;i<4;i++){push(hi,T/2,0,1);push(lo,T/2)}return{p0:lo,M,sc:L,ticks:[.25,.5,.75].map(f=>[f*L,f===.5?'½':f<.5?'¼':'¾']).concat([[L,'ganz']]),ride:1,dep:v.d}}
 if(x.t==='f'&&G.SF){const F=G.SF.byId(x.form)||G.SF.byId('atem'),st={},w={d:hi*10,h:Math.max(1,(hi-lo)*10)},P={ha:x.ha||3,minF:0};let pos=lo;
  for(let c=0;c<14&&M.length<80;c++){const S=F[4]?F[4](st,P,w):null;if(!S)break;S.forEach(q=>{const to=q.out?Math.min(lo,0)-.5:lo+q.f*(hi-lo),dist=Math.abs(to-pos);let dur=(q.t||1)*T/2;if(q.v)dur=dist*10/q.v;push(Math.max(-1,to),dur,(q.h||0)/1000,to>pos+.05&&q.f>=.6);pos=to})}
  return{p0:lo,M,sc:Math.max(hi+1,12)}}
 const pat=x.pat||'Simple Stroke',sx=v.sx||0,k=1+4*Math.abs(sx)/100,tin=sx>0?T/(2*k):sx<0?T-T/(2*k):T/2,tout=T-tin;
 if(pat==='Teasing or Pounding')for(let i=0;i<4;i++){push(hi,tin,0,1);push(lo,tout)}
 else if(pat==="Half'n'Half")for(let i=0;i<3;i++){push(hi,tin,0,1);push(lo,tout);push(lo+(hi-lo)/2,tin/2+T/8,0,1);push(lo,tout/2+T/8)}
 else if(pat==='Deeper'){const n=sx<0?Math.round(2+9*(sx+100)/100):Math.round(11+21*sx/100);for(let i=1;i<=n;i++){push(lo+(hi-lo)*i/n,T/2,0,1);push(lo,T/2)}}
 else if(pat==="Stop'n'Go"){const del=(100+(sx+100)/200*9900)/1000;[1,2,3,4,5,4,3,2].forEach(n=>{for(let i=0;i<n;i++){push(hi,T/2,0,1);push(lo,T/2,i===n-1?del:0)}})}
 else if(pat==='Insist'){const f=Math.max(.05,(100-Math.abs(sx))/100),rl=(hi-lo)*f,a=sx>0?hi-rl:lo,b2=sx>0?hi:lo+rl,du=Math.max(.06,T/2*f);for(let i=0;i<6;i++){push(b2,du,0,1);push(a,du)}return{p0:a,M,sc:Math.max(hi+1,12)}}
 else for(let i=0;i<4;i++){push(hi,T/2,0,1);push(lo,T/2)}
 return{p0:lo,M,sc:Math.max(hi+1,12)}}
const MT={ctx:null,on:false,i:-1,Q:null,t0:0,nextIdx:0,nextT:0,tm:0,raf:0,bar:null,
 start(i,Q,bar){try{if(!this.ctx)this.ctx=new (window.AudioContext||window.webkitAudioContext)();if(this.ctx.state==='suspended')this.ctx.resume()}catch(e){this.ctx=null}
  this.stop();this.on=true;this.i=i;this.bar=bar;this.set(Q);this.tm=setInterval(()=>this.sched(),25);const f=()=>{if(!this.on)return;this.draw();this.raf=requestAnimationFrame(f)};this.raf=requestAnimationFrame(f)},
 set(Q){this.Q=Q;Q.tot=Q.M.reduce((a,m)=>a+m.dur+m.hold,0)||1;this.t0=this.now()+.05;this.nextIdx=0;this.nextT=this.t0;this.paint()},
 now(){return this.ctx?this.ctx.currentTime:performance.now()/1000},
 sched(){const Q=this.Q;if(!Q||!Q.M.length)return;const now=this.now();let g=0;while(this.nextT<now+.12&&g++<200){const m=Q.M[this.nextIdx%Q.M.length];const arr=this.nextT+m.dur;if(m.click&&arr>=now-.01)this.click(arr);this.nextT=arr+m.hold;this.nextIdx++}},
 click(t){const c=this.ctx;if(!c)return;try{const o=c.createOscillator(),g=c.createGain();o.frequency.value=1100;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.5,t+.002);g.gain.exponentialRampToValueAtTime(.0001,t+.04);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+.05)}catch(e){}},
 posAt(t){const Q=this.Q;let r=((t-this.t0)%Q.tot+Q.tot)%Q.tot,p=Q.p0;for(const m of Q.M){if(r<m.dur){const e=(1-Math.cos(Math.PI*r/m.dur))/2;return p+(m.to-p)*e}r-=m.dur;p=m.to;if(r<m.hold)return p;r-=m.hold}return p},
 paint(){const b=this.bar,Q=this.Q;if(!b||!Q)return;const lo=Math.min(...Q.M.map(m=>m.to),Q.p0),hi=Math.max(...Q.M.map(m=>m.to),Q.p0),sc=Q.sc,rg=b.querySelector('.mt-rg');
  if(Q.ride){const vl=Q.mv?0:Math.max(0,lo),vh=Q.mv?Q.dep:Math.max(0,hi);if(rg){rg.style.top=(vl/sc*100)+'%';rg.style.height=(Math.max(0,vh-vl)/sc*100)+'%'}
   const tk=b.querySelector('.mt-tk');if(tk)tk.innerHTML=(Q.ticks||[]).map(x=>'<span style="position:absolute;top:'+(x[0]/sc*100)+'%;left:0;right:0;border-top:1px solid #999"></span>').join('');const lb=b.querySelector('.mt-lb');if(lb)lb.innerHTML=(Q.ticks||[]).map(x=>'<span style="position:absolute;top:calc('+(x[0]/sc*100)+'% - 8px);font-size:11px;color:#ccc;white-space:nowrap">'+x[1]+'</span>').join('');return}
  if(rg){rg.style.left=(Math.max(0,lo)/sc*100)+'%';rg.style.width=(Math.max(0,hi-Math.max(0,lo))/sc*100)+'%'}
  const tk=b.querySelector('.mt-tk');if(tk)tk.innerHTML=(Q.ticks||[]).map(x=>'<span style="position:absolute;left:'+(x[0]/sc*100)+'%;top:0;bottom:0;border-left:1px solid #999"><span style="position:absolute;left:2px;bottom:1px;font-size:10px;color:#ddd">'+x[1]+'</span></span>').join('')},
 draw(){const b=this.bar;if(!b||!b.isConnected||!this.Q)return;const Q=this.Q,pos=this.posAt(this.now()),sc=Q.sc,tip=b.querySelector('.mt-tip');
  if(Q.ride){const dp=Q.mv?Q.dep:pos;if(tip)tip.style.top='calc('+(Math.max(0,Math.min(sc,dp))/sc*100)+'% - 3px)';const mv=b.querySelector('.mt-mv');
   if(mv&&Q.mv){const ph=pos,ang=2*Math.PI*(((this.now()-this.t0)/Q.Tm)%1),A=Q.mv==='i'?'rotate('+((ph-.5)*50)+'deg)':Q.mv==='c'?'translate('+(Math.cos(ang)*12)+'px,'+(Math.sin(ang)*12)+'px)':'translateX('+((ph-.5)*(Q.mv==='u'?30:20))+'px)';mv.style.transform=A}return}
  if(tip)tip.style.left='calc('+(Math.max(0,Math.min(sc,pos))/sc*100)+'% - 3px)'},
 stop(){this.on=false;clearInterval(this.tm);cancelAnimationFrame(this.raf);this.i=-1;this.bar=null}};
/* Verlauf-Uebersicht im Editor (nur Anzeige, keine Motorsteuerung). v = tatsaechlich laufende Werte {bpm,d,h,sx}. */
const LVN=['Ruhig','Normal','Intensiv','Hart'],LVC=['#85B7EB','#378ADD','#1D9E75','#E67E22'];
/* grob aus der Gefuehls-Karte, nur Anzeige: 0 Ruhig, 1 Normal, 2 Intensiv, 3 Hart */
function gefuehl(x,v){if(!x||!v||x.t==='p'||x.t==='h'||x.t==='w'||x.t==='g'||(x.t==='r'&&x.art==='h'))return 0;
 const bpm=v.bpm||0;let s=(v.h||0)*bpm/3000;
 if(x.t==='m'){const sx=v.sx||0;
  if(x.pat==='Teasing or Pounding'){if(sx>0)s+=.002*sx;else if(sx<0)s-=.02}
  else if(x.pat==='Deeper'||x.pat==="Stop'n'Go")s-=.03;
  else if(x.pat==="Half'n'Half")s*=.9}
 if(x.t==='m'||x.t==='f')s+=(bpm-60)/1000+Math.max(0,Math.min(.03,((v.d||0)-10)*.01));
 const e=1e-9;return s<.075-e?0:s<.18-e?1:s<.28-e?2:3}
function artName(x,v){if(x.t==='p')return 'Pause';if(x.t==='g')return 'Gleitgel-Pause';if(x.t==='h')return 'Halten';if(x.t==='w')return 'Toywechsel';if(x.t==='r')return 'Reiten';if(x.t==='f')return 'Form';
 const b=v?v.bpm:x.bpm,h=v?v.h:x.h,sx=v?v.sx:x.sx;
 if(b>=140&&h<=4.5)return 'Nageln';if(b>=100&&((x.pat==='Teasing or Pounding'&&sx>=40)||(h>=7&&gefuehl(x,v||x)===3)))return 'Hammer';
 return b>=160?'Extrem':b>=120?'Burst':b>=100?'Peak':b>=80?'Intensiv':b>=45?'Standard':'Slow'}
/* Plan als Zeitachse. vals(i) = laufende Werte von Block i oder null (steht). Unpaarige Schleifen-Marken zaehlen nicht. */
function verlauf(p,vals){const B=(p&&p.b)||[],pair={},S=[];let open=-1,T=0,endl=!!(p&&p.e),last={d:8,h:4};
 B.forEach((x,i)=>{if(x.t==='ls')open=i;else if(x.t==='le'&&open>=0){pair[open]=i;open=-1}});
 const real=x=>x.t!=='ls'&&x.t!=='le';let count=B.filter(real).length;
 const add=(i,rp)=>{const x=B[i];if(!real(x))return;const v=(x.t==='m'||x.t==='f'||x.t==='r')&&vals?vals(i):null,s=x.t==='w'||x.t==='g'?0:+x.s||0;
  let bpm=0,d=last.d,h=0;
  if(v){bpm=v.bpm;d=v.d;h=v.h;last={d,h}}else if(x.t==='p'||x.t==='w'||x.t==='g')d=Math.max(0,last.d-last.h);
  S.push({i,t0:T,s,bpm,d,h,lv:gefuehl(x,v),name:artName(x,v),x,rep:rp,v});T+=s};
 for(let i=0;i<B.length;i++){const e=pair[i];if(e===undefined){add(i,1);continue}
  const n=+B[i].n,len=B.slice(i+1,e).filter(real).length;let times=1,rp=1;
  if(n===0)endl=true;else if(n>1){if(count+len*(n-1)<=240){times=n;count+=len*(n-1)}else rp=n}
  for(let r=0;r<times;r++)for(let k=i+1;k<e;k++)add(k,rp);
  i=e}
 return{S,T,endl}}
/* nur Tipps, max. 3 */
function tipps(V){const S=V.S||[],out=[],mf=a=>a.x.t==='m'||a.x.t==='f';
 if(S.some(a=>a.t0<180&&mf(a)&&a.lv>=2))out.push('Kaum Aufwärmen: In den ersten 3 Min wird es schon intensiv oder hart.');
 let run=0,best=0;S.forEach(a=>{if(a.x.t==='w'&&!a.s)return;run=a.lv===3?run+a.s:0;best=Math.max(best,run)});
 if(best>=300)out.push(Math.round(best/60)+' Min hart am Stück ohne Pause.');
 let ref=null;run=0;best=0;S.forEach(a=>{if(!mf(a)){ref=null;run=0;return}
  if(ref&&a.x.t===ref.x.t&&(a.x.t==='m'?a.x.pat===ref.x.pat:a.x.form===ref.x.form)&&Math.abs(a.bpm-ref.bpm)<=5&&Math.abs(a.d-ref.d)<=1&&Math.abs(a.h-ref.h)<=1)run+=a.s;else{ref=a;run=a.s}
  best=Math.max(best,run)});
 if(best>=600)out.push(Math.round(best/60)+' Min fast gleich, etwas Abwechslung würde helfen.');
 const z=S.filter(a=>a.s>0).pop();
 if(!V.endl&&V.T>=300&&z&&z.lv>=2)out.push('Kein ruhiger Ausklang am Ende.');
 return out.slice(0,3)}
/* kurze Beschreibung eines Blocks in einfachen Worten; erste passende Regel zaehlt */
function worte(x,v){if(!x||x.t==='w')return '';
 if(x.t==='p')return 'Maschine steht, Zeit zum Durchatmen.';
 if(x.t==='h')return 'Maschine steht, Toy bleibt tief drin.';
 if(x.t==='r')return x.art==='h'?'Ganz drauf sitzen, nichts bewegen.':'Er bewegt sich selbst, im Takt.';
 if(x.t==='f')return 'Bewegt sich in einer eigenen Form, nicht gleichmäßig.';
 if(x.t!=='m')return '';
 const n=artName(x,v),bpm=v?v.bpm:x.bpm,h=v?v.h:x.h,sx=(v?v.sx:x.sx)||0;
 if(n==='Nageln')return 'Schnell und kurz, wenig Wucht, bleibt tief.';
 if(n==='Hammer')return 'Feste, tiefe Stöße mit Wucht.';
 if(n==='Extrem')return 'Sehr schnell, kaum Zeit zum Reagieren.';
 if(n==='Burst')return 'Kurzer, schneller Ausbruch.';
 if(x.pat==='Teasing or Pounding'&&sx>0)return 'Schnell rein, langsam raus, landet hart.';
 if(x.pat==='Teasing or Pounding'&&sx<0)return 'Langsam rein, schnell raus, neckend.';
 if(x.pat==='Deeper')return 'Wird mit jedem Stoß etwas tiefer, dann von vorn.';
 if(x.pat==="Stop'n'Go")return 'Ein paar Stöße, dann Pause, unberechenbar.';
 if(x.pat==="Half'n'Half")return 'Voller und halber Stoß im Wechsel.';
 if(x.pat==='Insist')return 'Kurze, schnelle Stöße in einem Teil des Wegs.';
 if(h>=8&&bpm<=50)return 'Langsam und lang, füllt aus.';
 return ['Sanft und ruhig.','Gleichmäßig, angenehm.','Zügig und kräftig.','Hart und schnell.'][gefuehl(x,v||x)]}
/* ein bis zwei Saetze zum ganzen Plan; null ohne Zeit */
function fazit(V){const S=(V.S||[]).filter(a=>a.s>0),T=V.T;if(!S.length)return null;
 const win=Math.min(T,Math.max(120,T*.2));let sum=0;S.forEach(a=>{sum+=a.lv*Math.max(0,Math.min(a.s,win-a.t0))});
 const st=Math.round(sum/win);let o=st>=2?'Kräftiger Start':st===1?'Normaler Start':'Ruhiger Start';
 const hi=S.find(a=>a.lv>=2);if(st<2&&hi)o+=', ab Min. '+Math.max(1,Math.round(hi.t0/60))+' intensiv';
 let n=0,in3=false;S.forEach(a=>{if(a.lv===3&&!in3)n++;in3=a.lv===3});
 o+=n===0?', ohne harte Spitzen':n===1?', eine harte Spitze':', '+n+' harte Spitzen';
 const z=S[S.length-1];o+=V.endl?', danach endlos':z.lv===0?', sanftes Ende':z.lv===1?', normales Ende':', endet kräftig';o+='.';
 let w=0,l=0;   /* Schwellen: Mitte aus je 24 Generator-Sessions mit Haerte 1–5 (25.12.) */
 S.forEach(a=>{const t=a.x.t;if(t==='m'||t==='f'||t==='r'){w+=a.s;l+=a.s*a.lv}});
 if(w){const m=l/w;o+=' Insgesamt etwa Härte '+(m<.57?1:m<.82?2:m<1.03?3:m<1.32?4:5)+'.'}
 return o}
/* wie nah an den Grenzen (nur Prozent, keine cm); caps[i] = Toy-Tiefe von Block i oder 0 */
function grenzen(V,mp,caps){if(!mp)return null;if(mp.u)return 'Persönliche Grenzen noch unbekannt.';
 let rd=0,rs=0;const cut=new Set();
 (V.S||[]).forEach(a=>{const x=a.x,v=a.v;if((x.t!=='m'&&x.t!=='f')||!v)return;
  const L=[mp.tu,mp.um,caps&&caps[a.i]].filter(n=>n>0);if(L.length)rd=Math.max(rd,v.d/Math.min(...L));
  if(mp.sp>0)rs=Math.max(rs,v.bpm/mp.sp);
  if(v.bpm<x.bpm||v.d<x.d-1e-9||x.h-v.h>.15+1e-9)cut.add(a.i)});
 const pc=r=>r*100>=99.5?100:Math.min(95,Math.round(r*20)*5),part=[];
 if(rd)part.push(pc(rd)+' % der möglichen Tiefe');if(rs)part.push(pc(rs)+' % des erlaubten Tempos');
 let o=part.length?'Nutzt bis zu '+part.join(' und ')+'.':'';
 if(cut.size)o+=(o?' ':'')+(cut.size===1?'1 Block wird':cut.size+' Blöcke werden')+' auf die Grenzen gekürzt.';
 return o||null}
/* Beispiel-Plaene: [Min, BPM, Tiefe, Hub, Muster, Sensation]; 'H' = Halten */
const BEISP=(()=>{const P={D:'Deeper',T:'Teasing or Pounding',N:"Half'n'Half"},H=[1,'H'];
 const B=a=>a[1]==='H'?{t:'h',s:a[0]*60,tx:'Maschine steht, tief drin. Halten und atmen.'}:{t:'m',s:a[0]*60,bpm:a[1],pat:P[a[4]]||'Simple Stroke',sx:a[5]||0,d:a[2],h:a[3]};
 const LO=(n,l)=>[{t:'ls',n}].concat(l.map(B),[{t:'le'}]);
 /* Mittelteil je Runde; laengere Plaene: mehr Runden (jede etwas anders) statt endlos langer Bloecke */
 const M={Sanft:[[4,35,7,4],[4,45,8,5,'D',0],[3,40,7,5],[3,50,8,4]],
  Normal:[[4,45,8,5],[4,55,9,6],[3,60,9,5,'T',30],H,[4,60,9,6,'N',0],[3,80,9,6],[2,40,8,5],[3,85,10,7]],
  Hart:[[3,50,9,6],[3,65,10,7],[2,75,9,6],[1,100,10,8],[3,45,9,6],[2,90,10,6,'T',40],[1,110,11,8,'T',50],[3,50,9,6],[1,100,10,8],[.5,160,11,6],[2.5,60,9,6],[.5,180,11,7],H,[1.5,110,11,7,'T',50]],
  'Sehr hart':[[2,65,10,8],[2,95,11,7],[1,110,12,9,'T',50],[.5,180,12,7],[2,55,11,8],[1.5,130,11,7],[.5,220,11,5],H,[2,105,12,9],[1,120,12,8,'T',60],[.5,200,12,6],[2,60,11,9],[2,100,11,7,'T',70]]};
 const V2={Sanft:[[4,40,8,6],[3,30,8,7],[4,50,7,4,'D',20],[3,45,8,5,'N',0]],
  Normal:[[3,50,9,7],[4,65,9,5,'T',20],[3,75,10,7],[1.5,95,9,6],[3,45,9,8],[4,60,8,5,'D',0],[3,70,9,6,'T',40],[2,90,10,7]],
  Hart:[[2,55,10,8],[2,85,10,7],[1,120,10,5],[3,50,10,8,'D',0],[2,95,10,7,'T',40],H,[2,100,11,8],[2,60,9,6,'N',30],[1.5,110,11,8,'T',50],[2,45,10,8],[.5,200,11,4],[2,105,11,8]],
  'Sehr hart':[[2,70,11,9],[1,140,12,8],[2,100,12,9,'T',50],[.5,220,12,4],[1.5,60,11,9,'N',50],[1,180,12,7],H,[2,115,12,9],[.5,240,11,5],[2,55,12,10],[1.5,120,12,8,'T',60]]};
 /* fuellt genau min Minuten: Runde 1, Runde 2, Runde 1 …; die letzte Runde wird gekuerzt, der Rest geht auf ruhige Bloecke */
 const mk=(art,min)=>{const w=min>=45?5:min>=30?4:3,c=min>=60?4:min>=45?3:2,o=[[w,art==='Sanft'?25:30,6,3]];let r=min-w-c,k=0;const src=[M[art],V2[art]];
  if(min<30&&art!=='Sanft'){const f=r/M[art].reduce((a,b)=>a+b[0],0);M[art].filter(b=>b[1]!=='H').forEach(b=>{const s=Math.max(.5,Math.floor(b[0]*f*2)/2);if(r>=s){o.push([s].concat(b.slice(1)));r-=s}})}
  else while(r>0){const L=src[k++%2];for(const b of L){if(r<=0)break;const s=Math.min(b[0],r);o.push([s].concat(b.slice(1)));r-=s}}
  const ru=o.slice(1).filter(b=>b[1]<=70);for(let q=0;r>0;q++){ru[q%ru.length][0]+=.5;r-=.5}
  return o.concat([[c,20,5,3]]).map(B)};
 const R1=[[2,45,9,6],[1,75,9,6],[.5,100,10,8],[.5,'H']],R2=[[2,50,9,6],[1,80,9,6],[.5,110,11,8,'T',50],[.5,'H']],Z=[[3,50,8,5],[2,90,10,6,'T',40],H,[2,40,8,5]].map(B),E=B([2,20,5,3]);
 const AB={20:[B([4,30,6,3])].concat(LO(2,R1),Z.slice(0,3),E),30:[B([4,30,6,3])].concat(LO(4,R1),Z,E),45:[B([5,30,6,3])].concat(LO(4,R1),Z,LO(3,R2),B([2,35,8,5]),E),
  60:[B([5,30,6,3])].concat(LO(5,R1),Z,LO(5,R2),B([2,95,10,7,'T',40]),B(H),B([2,35,8,5]),E)};
 const O=[];['Sanft','Normal','Hart','Sehr hart','Auf und ab'].forEach(a=>[20,30,45,60].forEach(m=>O.push({n:a+' ('+m+' Min)',art:a,min:m,b:AB[m]&&a==='Auf und ab'?AB[m]:mk(a,m)})));return O})();
/* alle Stellungen (nicht nur die angehakten): [[Gruppe,[Namen]]]; dauerhaft ausgeschaltete stehen am Ende */
function posAlle(){if(typeof PCAT==='undefined')return null;const N=p=>p[3].nv?[p[0]]:p[3].vr?p[3].vr.map(v=>p[0]+', '+v):p[1]==='d'?[p[0]+', Knie breit',p[0]+', Knie zusammen']:[p[0]];
 const g=k=>typeof PGRP!=='undefined'&&PGRP[k]||k,L=Object.keys(typeof PGRP!=='undefined'?PGRP:{b:1,d:1,k:1,s:1,t:1}).map(k=>[g(k),PCAT.filter(p=>p[1]===k&&!p[3].off)]);
 L.push(['Weniger geeignet',PCAT.filter(p=>p[3].off)]);return L.filter(x=>x[1].length).map(x=>[x[0],x[1].flatMap(N),x[1].map(p=>p[0])])}
const posSk=(n,w)=>{try{return n&&typeof skSVG==='function'?skSVG(n,w):''}catch(e){return''}};
/* Anteil der Grenzen in Prozent: d Tiefe, s Tempo; null = keine Grenze bekannt */
function grenzAnteil(a,mp,cap){const x=a&&a.x,v=a&&a.v;if(!mp||mp.u||!v||(x.t!=='m'&&x.t!=='f'))return null;const L=[mp.tu,mp.um,cap].filter(n=>n>0),pc=r=>r*100>=99.5?100:Math.min(99,Math.round(r*100));
 return{d:L.length?pc(v.d/Math.min(...L)):null,s:mp.sp>0?pc(v.bpm/mp.sp):null}}
const pvLabel=a=>'Min. '+dz(a.t0/60)+(a.s?'–'+dz((a.t0+a.s)/60):'');
/* Diagramm als SVG: {svg, X, W} (Lage je Abschnitt fuer den Cursor); null ohne Dauer */
function pvSvg(V){const S=V.S,T=V.T,n=S.length;if(!T||!n)return null;
 const L=34,R=V.endl?18:4,W0=360-L-R,gap=Math.min(1,W0/(n*3)),minW=Math.min(2,W0/n*.6),wW=Math.min(6,W0/n*.6),nw=S.filter(a=>!a.s).length;
 const W=S.map(a=>a.s?0:wW),avail=W0-gap*(n-1)-nw*wW,small=new Set();
 for(let again=true;again;){again=false;let sum=0;S.forEach((a,k)=>{if(a.s&&!small.has(k))sum+=a.s});const rest=avail-small.size*minW;
  S.forEach((a,k)=>{if(!a.s)return;W[k]=small.has(k)?minW:a.s/sum*rest;if(!small.has(k)&&W[k]<minW){small.add(k);again=true}})}
 const X=[];let x=L;W.forEach(w=>{X.push(x);x+=w+gap});
 const f=v=>Math.round(v*100)/100,top=34,base=140,H=base-top,dTop=166,dH=48;
 const bm=Math.max(120,Math.ceil(Math.max(0,...S.map(a=>a.bpm))/40)*40),dm=Math.max(12,...S.map(a=>a.d));
 const txt=(x2,y,t,sz,an,ex)=>'<text x="'+f(x2)+'" y="'+y+'" font-size="'+sz+'" text-anchor="'+(an||'start')+'"'+(ex||'')+'>'+esc(t)+'</text>';
 const line=(x1,y1,x2,y2,ex)=>'<line x1="'+f(x1)+'" y1="'+f(y1)+'" x2="'+f(x2)+'" y2="'+f(y2)+'" stroke="currentColor"'+(ex||'')+'/>';
 let o='<svg viewBox="0 0 360 250" width="100%" role="group" aria-label="Verlauf: Tempo und Tiefe über die Zeit, '+dz(T/60)+' Minuten" fill="currentColor" style="display:block;height:auto;margin-top:4px">';
 [34,102,176,258].forEach((lx,k)=>{o+='<rect x="'+lx+'" y="3" width="10" height="10" rx="2" fill="'+LVC[k]+'"/>'+txt(lx+14,12,LVN[k],12)});
 (bm%3?[bm/4,bm/2,bm]:[bm/3,bm*2/3,bm]).forEach(g=>{const y=base-g/bm*H;o+=line(L,y,360-R,y,' opacity=".25"')+txt(L-4,f(y+4),g,11,'end')});
 o+=line(L,base,360-R,base,' opacity=".25"')+txt(L-4,base+4,'BPM',10,'end',' opacity=".7"');
 o+=txt(0,dTop+9,'Tiefe',11)+txt(L-4,dTop+dH,Math.round(dm)+' cm',10,'end',' opacity=".7"')+line(L,dTop,360-R,dTop,' opacity=".25"')+line(L,dTop+dH,360-R,dTop+dH,' opacity=".25"');
 let lastW=-99;
 S.forEach((a,k)=>{const xx=X[k],w=W[k],mid=xx+w/2,still=!a.bpm;
  o+='<g data-vs="'+k+'" tabindex="0" role="button" aria-label="'+esc(a.name+', '+pvLabel(a)+(a.s?', '+LVN[a.lv]:''))+'" style="cursor:pointer">'+
   '<rect x="'+f(xx-gap/2)+'" y="20" width="'+f(w+gap)+'" height="'+(dTop+dH-20)+'" fill="transparent"/><rect class="pv-sel" x="'+f(xx)+'" y="20" width="'+f(w)+'" height="'+(dTop+dH-20)+'" fill="currentColor" fill-opacity="0"/>';
  if(!a.s){o+=line(mid,top,mid,dTop+dH,' stroke-dasharray="3 3" opacity=".7"');if(mid-lastW>=12){o+=txt(mid,30,'⇄',12,'middle');lastW=mid}}
  else if(still)o+=line(xx,base-1.5,xx+w,base-1.5,' stroke-dasharray="3 2" stroke-width="2" opacity=".6"');
  else{const bh=Math.max(2,a.bpm/bm*H),dh=Math.max(2,a.h/dm*dH),dy=Math.min(dTop+dH-dh,dTop+Math.max(0,a.d-a.h)/dm*dH);
   o+='<rect class="pv-bar" x="'+f(xx)+'" y="'+f(base-bh)+'" width="'+f(w)+'" height="'+f(bh)+'" fill="'+LVC[a.lv]+'"/><rect x="'+f(xx)+'" y="'+f(dy)+'" width="'+f(w)+'" height="'+f(dh)+'" fill="'+LVC[a.lv]+'"/>'}
  if(a.s&&w>=34){const max=Math.floor(w/6),suf=a.rep>1?' ×'+a.rep:'';let nm=a.name;if(nm.length+suf.length>max)nm=max-suf.length>=4?nm.slice(0,max-suf.length-1)+'…':'';if(nm)o+=txt(mid,154,nm+suf,11,'middle')}
  else if(a.s&&!still&&w>=9){const bh=Math.max(2,a.bpm/bm*H),max=Math.floor((bh-6)/5.8);if(bh>=44){const nm=a.name.length>max?a.name.slice(0,max-1)+'…':a.name,xr=f(mid+(w<11?3:3.5)),yr=f(base-4);o+='<text class="pv-rn" x="'+xr+'" y="'+yr+'" font-size="'+(w<11?8.5:10)+'" fill="#111" pointer-events="none" transform="rotate(-90 '+xr+' '+yr+')">'+esc(nm)+'</text>'}}
  o+='</g>'});
 const Tm=T/60,step=[1,2,5,10,15,20,30,60,120,240,480].find(q=>Math.floor(Tm/q)+1<=7)||960;
 const tx=t=>{for(let k=0;k<n;k++){const a=S[k];if(a.s&&t<=a.t0+a.s)return X[k]+Math.max(0,t-a.t0)/a.s*W[k]}return 360-R};
 let prev=-99;for(let m=0;m<=Tm+1e-9;m+=step){const xx=tx(m*60);if(xx-prev<20)continue;prev=xx;o+=line(xx,dTop+dH,xx,dTop+dH+4,' opacity=".5"')+txt(Math.min(xx,360-R-6),dTop+dH+18,m,11,'middle')}
 o+=txt(L-8,dTop+dH+18,'Min',10,'end',' opacity=".7"');
 if(V.endl)o+=txt(360-8,base,'∞',16,'middle');
 o+='<line class="pv-cur" x1="'+L+'" y1="20" x2="'+L+'" y2="'+(dTop+dH)+'" stroke="currentColor" stroke-width="2" display="none" pointer-events="none"/>';
 return{svg:o+'</svg>',X,W}}
/* Balken der Bewegungs-Vorschau (Block-Vorschau und Session-Player): Reiten senkrecht, sonst waagerecht */
function mtBar(ride,mv,attr){return ride?'<div '+attr+' style="display:flex;gap:14px;align-items:flex-start;margin-top:6px"><div style="position:relative;width:60px;height:170px;flex:none"><div style="position:absolute;left:0;top:0;width:26px;height:170px;border-radius:13px;background:#333;overflow:hidden"><div class="mt-tk" style="position:absolute;inset:0"></div><div class="mt-rg" style="position:absolute;left:0;right:0;background:#2e86c1;opacity:.5"></div><div class="mt-tip" style="position:absolute;left:3px;width:20px;height:6px;border-radius:3px;background:#f5b041"></div></div><div class="mt-lb" style="position:absolute;left:32px;top:0;height:170px;width:28px"></div></div>'+(mv?'<div style="width:90px;height:90px;display:flex;align-items:center;justify-content:center;border:1px dashed #666;border-radius:8px;flex:none"><div class="mt-mv" style="font-size:34px;line-height:1">'+({g:'⇄',u:'⇄',i:'⤾',c:'⟳'}[mv]||'•')+'</div></div>':'')+'<div class="mut" style="font-size:12px;min-width:0">oben = Toy-Spitze, unten = ganz drin. Blau = '+(mv?'so tief sitzt du':'Bereich, in dem du dich bewegst')+', gelb = wie tief du gerade sitzt.'+(mv?' Rechts: Bewegung des Beckens.':'')+' Vorschau ungefähr. iPhone: Stummschalter aus.</div></div>':'<div '+attr+' style="position:relative;height:24px;margin-top:4px;border-radius:12px;background:#333;overflow:hidden"><div class="mt-tk" style="position:absolute;inset:0"></div><div class="mt-rg" style="position:absolute;top:0;bottom:0;background:#2e86c1;opacity:.5"></div><div class="mt-tip" style="position:absolute;top:3px;width:6px;height:18px;border-radius:3px;background:#f5b041"></div><span style="position:absolute;left:4px;top:3px;font-size:11px;color:#bbb">Eintritt</span><span style="position:absolute;right:4px;top:3px;font-size:11px;color:#bbb">tiefer →</span></div><div class="mut" style="font-size:12px">Blau = Bereich im Körper, gelb = Toy-Spitze. Vorschau ungefähr. iPhone: Stummschalter aus.</div>'}
/* Session-Player: eigener Zustand, Ton nur auf Wunsch (ohne Ton kein AudioContext, Takt ueber performance.now) */
const VP=Object.assign({},MT,{ctx:null,ac:null,gen:0,onStop:null,
 tone(on){this.ctx=null;if(on){try{if(!this.ac)this.ac=new (window.AudioContext||window.webkitAudioContext)();if(this.ac.state==='suspended')this.ac.resume();this.ctx=this.ac}catch(e){}}if(this.on&&this.Q)this.set(this.Q)},
 play(h){this.stop();this.on=true;this.onStop=h.end;const g=++this.gen;this.tm=setInterval(()=>{if(!h.live()){this.stop();return}this.sched()},25);
  const f=()=>{if(!this.on||g!==this.gen)return;if(!h.live()){this.stop();return}h.tick();if(!this.on||g!==this.gen)return;this.draw();this.raf=requestAnimationFrame(f)};this.raf=requestAnimationFrame(f)},
 stop(){this.on=false;clearInterval(this.tm);cancelAnimationFrame(this.raf);this.bar=null;this.Q=null;const e=this.onStop;this.onStop=null;if(e)e()}});
/* v7.35 (G117) Bausteine: benannte Block-Gruppen/Schleifen, lokal gespeichert (gen_bausteine_v1, gilt fuer Generator + Partner-Seite auf demselben Geraet),
   als Code B1.<base64url(JSON {v:1,l:[{n,b}]})> sichern/einfuegen (Backup, Geraetewechsel). Einfuegen = Kopie, kein Verweis. ★ = mitgeliefert. */
const LK='gen_bausteine_v1';
const b64e=o=>{const u=new TextEncoder().encode(JSON.stringify(o));let s='';u.forEach(c=>s+=String.fromCharCode(c));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const b64d=t=>{let b=String(t).replace(/-/g,'+').replace(/_/g,'/');while(b.length%4)b+='=';const bin=atob(b),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return JSON.parse(new TextDecoder().decode(u))};
function libNorm(x){if(!x||typeof x!=='object')return null;const b=(Array.isArray(x.b)?x.b:[]).slice(0,60).map(clean).filter(Boolean);if(!b.length||struct({b}).err.length)return null;return{n:String(x.n||'Baustein').slice(0,40),b,d:+x.d||Date.now()}}
function libGet(){try{const a=JSON.parse(localStorage.getItem(LK)||'[]');return Array.isArray(a)?a.map(libNorm).filter(Boolean).slice(0,100):[]}catch(e){return[]}}
function libSet(L){try{localStorage.setItem(LK,JSON.stringify(L))}catch(e){}}
const libKey=q=>JSON.stringify(q.b);
/* neu aufnehmen: gleicher Inhalt = uebersprungen, gleicher Name mit anderem Inhalt = Name (2), (3) ... */
function libAdd(L,q){q=libNorm(q);if(!q)return 0;if(L.some(y=>libKey(y)===libKey(q)))return 0;const base=q.n;let n=base,k=2;while(L.some(y=>y.n===n))n=base.slice(0,34)+' ('+k++ +')';q.n=n;L.push(q);return 1}
function libEnc(L){return 'B1.'+b64e({v:1,l:L.map(q=>({n:q.n,b:q.b}))})}
function libDec(txt){const out=[],re=/B1\.([A-Za-z0-9_-]{8,})/g,s=String(txt||'');let m;while((m=re.exec(s))){try{const o=b64d(m[1]);if(o&&o.v===1&&Array.isArray(o.l))o.l.forEach(x=>{const q=libNorm(x);if(q)out.push(q)})}catch(e){}}return out}
const BUILTIN=[
 {n:'Aufwärmen 5 min',b:[{t:'m',s:300,bpm:30,pat:'Simple Stroke'}]},
 {n:'Welle 3×',b:[{t:'ls',n:3},{t:'m',s:120,bpm:40,pat:'Simple Stroke'},{t:'m',s:60,bpm:60,pat:'Simple Stroke'},{t:'le'}]},
 {n:'Steigerung 40-50-60',b:[{t:'m',s:180,bpm:40,pat:'Simple Stroke'},{t:'m',s:180,bpm:50,pat:'Simple Stroke'},{t:'m',s:180,bpm:60,pat:'Simple Stroke'}]},
 {n:'Abkühlen',b:[{t:'m',s:180,bpm:35,pat:'Simple Stroke'},{t:'m',s:180,bpm:25,pat:'Simple Stroke'}]},
 /* v7.38: besondere Bausteine des Generators (Hammer, Maschinengewehr, Burst, Welle, Edge, Tiefenstoß, Finale, Raus-und-rein, Verweigerung) */
 {n:'Hammer 2 min',b:[{t:'m',s:120,bpm:110,pat:'Teasing or Pounding',sx:50,d:10,h:7,tx:'Hammer. Durchziehen.'}]},
 {n:'Maschinengewehr 25 s',b:[{t:'m',s:25,bpm:220,pat:'Simple Stroke',d:10,h:4,tx:'Kurz, schnell, tief.'}]},
 {n:'Burst 45 s',b:[{t:'m',s:45,bpm:130,pat:'Simple Stroke',d:8,h:5,tx:'Burst.'}]},
 {n:'Spike und Absturz',b:[{t:'m',s:30,bpm:105,pat:'Teasing or Pounding',sx:50,d:8,h:4,tx:'Spike.'},{t:'m',s:60,bpm:35,pat:'Simple Stroke',d:8,h:4,tx:'Langsam. Durchatmen.'}]},
 {n:'Edge: Aufbau und Halten',b:[{t:'ls',n:2},{t:'m',s:45,bpm:50,pat:'Simple Stroke'},{t:'m',s:30,bpm:85,pat:'Simple Stroke'},{t:'h',s:20,tx:'Stopp. Nicht bewegen.'},{t:'le'}]},
 {n:'Tiefenstoß 10 s',b:[{t:'m',s:10,bpm:18,pat:'Simple Stroke',d:12,h:12,tx:'Tief. Langsam.'}]},
 {n:'Raus und rein 1 min',b:[{t:'f',s:60,form:'raus',bpm:45,d:10,h:10,ha:3}]},
 {n:'Finale mit Stopp',b:[{t:'m',s:60,bpm:70,pat:'Simple Stroke'},{t:'m',s:60,bpm:90,pat:'Teasing or Pounding',sx:50,d:8,h:4},{t:'m',s:30,bpm:105,pat:'Teasing or Pounding',sx:50,d:8,h:4},{t:'h',s:15,tx:'Stopp.'},{t:'m',s:20,bpm:25,pat:'Simple Stroke',tx:'Ausklingen.'}]},
 {n:'Verweigerung 30 s',b:[{t:'h',s:30,tx:'Die Maschine steht. Bleib so.'}]}
].map(libNorm).filter(Boolean);
function libCopy(txt,msg){const done=()=>msg&&msg('Code kopiert.');try{navigator.clipboard.writeText(txt).then(done,()=>{prompt('Code kopieren:',txt)})}catch(e){prompt('Code kopieren:',txt)}}
/* Verwaltung: Liste, Einfuegen (nur wenn o.onInsert), Umbenennen, Loeschen, Code je Baustein / alle, Code einfuegen. */
function libUI(el,o){if(!el)return;o=o||{};const L=libGet();let open=!!el.__libOpen;
 const bs='padding:4px 8px;margin:2px',row=(q,i,ro)=>'<div style="border-top:1px solid #444;padding:4px 0"><b>'+(ro?'★ ':'')+esc(q.n)+'</b> <span class="mut">· '+q.b.length+' Blöcke · '+dauer(q)+'</span><br>'+
  (o.onInsert?'<button type="button" data-lb="ins" data-i="'+i+'" data-ro="'+(ro?1:0)+'" style="'+bs+'">Einfügen</button>':'')+
  (ro?'':'<button type="button" class="sec" data-lb="ren" data-i="'+i+'" style="'+bs+'">Umbenennen</button><button type="button" class="sec" data-lb="del" data-i="'+i+'" style="'+bs+'">Löschen</button>')+
  '<button type="button" class="sec" data-lb="cp" data-i="'+i+'" data-ro="'+(ro?1:0)+'" style="'+bs+'">Code</button></div>';
 el.innerHTML='<details'+(open?' open':'')+' style="margin:6px 0"><summary><b>Bausteine</b> <span class="mut">('+L.length+' eigene)</span></summary>'+
  '<div class="mut" style="font-size:13px">Schleifen oder Blöcke benennen und wiederverwenden. Einfügen kopiert in den Plan. Mit „Alle als Code“ sicherst du sie (Backup, neues Handy).</div>'+
  L.map((q,i)=>row(q,i,0)).join('')+(L.length?'':'<div class="mut">noch keine eigenen</div>')+
  BUILTIN.map((q,i)=>row(q,i,1)).join('')+
  '<div style="border-top:1px solid #444;padding-top:6px"><button type="button" class="sec" data-lb="all" style="'+bs+'"'+(L.length?'':' disabled')+'>Alle als Code kopieren</button><br>'+
  '<textarea data-lb-in rows="2" placeholder="Baustein-Code einfügen (B1.…)" style="width:100%;font-size:16px;padding:6px;border-radius:6px;box-sizing:border-box"></textarea>'+
  '<button type="button" class="sec" data-lb="imp" style="'+bs+'">Code übernehmen</button> <span class="mut" data-lb-msg></span></div></details>';
 const msg=t=>{const m=el.querySelector('[data-lb-msg]');if(m)m.textContent=t},d=el.querySelector('details');d.ontoggle=()=>{el.__libOpen=d.open};
 el.querySelectorAll('[data-lb]').forEach(b=>b.onclick=()=>{const a=b.dataset.lb,i=+b.dataset.i,ro=b.dataset.ro==='1',q=a==='all'||a==='imp'?null:(ro?BUILTIN:libGet())[i];
  if(a==='all'){libCopy(libEnc(libGet()),msg);return}
  if(a==='imp'){const t=el.querySelector('[data-lb-in]').value,Q=libDec(t);if(!Q.length){msg('Kein gültiger Baustein-Code (B1.…).');return}const L2=libGet();let n=0;Q.forEach(x=>{n+=libAdd(L2,x)});libSet(L2);o.onChange&&o.onChange();libUI(el,o);const m2=el.querySelector('[data-lb-msg]');if(m2)m2.textContent=n+' von '+Q.length+' übernommen'+(n<Q.length?' (Rest schon vorhanden).':'.');return}
  if(!q)return;
  if(a==='cp'){libCopy(libEnc([q]),msg);return}
  if(a==='ins'){o.onInsert(JSON.parse(JSON.stringify(q.b)),q.n);return}
  if(a==='ren'){const nn=prompt('Neuer Name:',q.n);if(nn&&nn.trim()){const L2=libGet();L2[i].n=nn.trim().slice(0,40);libSet(L2);o.onChange&&o.onChange();libUI(el,o)}return}
  if(a==='del'){if(confirm('Baustein „'+q.n+'“ löschen? (Mit „Code“ vorher sichern.)')){const L2=libGet();L2.splice(i,1);libSet(L2);o.onChange&&o.onChange();libUI(el,o)}}})}
/* Editor. ctx = {toysM:[[name,..]], toysC:[[name,..]], posL:[name], forms:[[id,name,gruppe]], onSave(p), onCancel(), save:'Speichern'} */
/* Einladung zum Planen (v7.51): I1.<base64url({v,n Name,d Datum,m Toys,c Reit-Toys,x ausgeschaltete Stellungen,g Grenzen})>, haengt als #e=… am Link (geht nie an den Server).
   Enthaelt keinen Raum und keinen Zugang – nur Angaben zum Planen. */
const G_K=['e','sp','tu','hb','hc','um'];
function einlEnc(o){return 'I1.'+b64e({v:1,n:o.n||'',d:o.d||'',m:o.m||[],c:o.c||[],x:o.x||[],g:G_K.map(k=>+(o.mp||{})[k]||0)})}
function einlDec(t){const m=/I1\.([A-Za-z0-9_-]{8,20000})/.exec(String(t||''));if(!m)return null;try{const o=b64d(m[1]);if(!o||o.v!==1||!Array.isArray(o.m)||!Array.isArray(o.g))return null;
 const S=(x,n)=>String(x==null?'':x).replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,n),T=L=>(Array.isArray(L)?L:[]).slice(0,40).filter(Array.isArray).map(x=>[S(x[0],40),num(x[1],0,40,0)]).filter(x=>x[0]);
 const mp={};G_K.forEach((k,i)=>mp[k]=num(o.g[i],0,k==='sp'?300:60,0));mp.d=S(o.d,12);
 return{n:S(o.n,20),d:mp.d,m:T(o.m),c:T(o.c),x:(Array.isArray(o.x)?o.x:[]).slice(0,120).map(Number).filter(Number.isInteger),mp}}catch(e){return null}}
function edit(el,p0,ctx){
 const p=norm(JSON.parse(JSON.stringify(p0||{})));ctx=ctx||{};
 const tm=(ctx.toysM||[]).map(x=>Array.isArray(x)?x[0]:x),tc=(ctx.toysC||[]).map(x=>Array.isArray(x)?x[0]:x),posL=ctx.posL||[],forms=ctx.forms||[],mp=ctx.mp||null;
 const capOf=n=>{const e=(ctx.toysM||[]).find(x=>Array.isArray(x)&&x[0]===n);return e&&+e[1]>0?+e[1]:0};
 let SX={err:[],lv:[]},TOY=[];const SEL=new Set();
 let pvI=-1,pvK=-1,pvTon=false;
 const st='font-size:16px;padding:6px;border-radius:6px;max-width:100%';
 const opt=(L,v)=>L.map(o=>{const k=Array.isArray(o)?o[0]:o,l=Array.isArray(o)?o[1]:o;return '<option value="'+esc(k)+'"'+(String(k)===String(v)?' selected':'')+'>'+esc(l)+'</option>'}).join('');
 /* v7.54: Masse aus toys.json im Menue und als Zeile darunter (gleiche Seite = gleiche Liste); unbekannte Toys bleiben ohne Masse */
 const tyM=(n,rd)=>{const m=window.TOYS?TOYS.mass(n,rd):'';return m?n+' – '+m:n},tyL=(n,rd)=>'<div class="mut" data-ty style="font-size:13px">'+(n&&window.TOYS?esc(TOYS.lang(n,rd)):'')+'</div>';
 const toyOpt=(L,v,kl,rd)=>opt([['','du wählst']].concat(kl?[['<','kleineres als vorher'],['>','größeres als vorher']]:[]).concat(L.map(n=>[n,tyM(n,rd)])).concat(v&&!['','<','>'].includes(v)&&!L.includes(v)?[[v,v+' (Wunsch)']]:[]),v);
 const inp=(i,k,v,w,o)=>'<label style="white-space:nowrap">'+o.l+' <input type="number" data-i="'+i+'" data-k="'+k+'" value="'+esc(v)+'" step="'+(o.st||1)+'" min="'+o.mn+'" max="'+o.mx+'" style="'+st+';width:'+w+'px"></label> ';
 /* was in diesem Block hoechstens geht (gleiche Rechnung wie die Pruefung); Hub haengt am eingestellten Tempo und der Tiefe */
 function moegl(x,cap){const c=(a)=>calc(Object.assign({},x,a),mp,cap,p.hv),b=c({bpm:240}).bpm,d=c({d:99}).d,h=c({h:99}).h;
  const z=(n,v,m,e,no)=>{if(no)return '<div style="display:flex;gap:8px"><span style="width:46px">'+n+'</span><span>'+no+'</span></div>';const r=v/m,f=m-v,t=f>.05?'noch '+dz(f)+e:f>=-.05?'am Limit':dz(-f)+e+' zu viel';
   return '<div style="display:flex;align-items:center;gap:8px"><span style="width:46px">'+n+'</span><span style="flex:1;height:7px;border-radius:4px;background:rgba(128,128,128,.35);overflow:hidden"><span style="display:block;height:100%;width:'+Math.min(100,Math.round(r*100))+'%;background:'+(f<-.05?'#c0392b':r>=.95?'#E67E22':r>=.8?'#d4a017':'#1D9E75')+'"></span></span><span style="width:176px;flex:none;text-align:right;white-space:nowrap">'+t+' (max. '+dz(m)+')</span></div>'};
  return '<div class="mut" data-mg style="font-size:13px;margin:4px 0">'+z('Tempo',x.bpm,b,' BPM')+z('Tiefe',x.d,d,' cm',d<90?'':'je nach Toy')+z('Hub',x.h,h,' cm')+'</div>'}
 function warn(i){const x=p.b[i];if(!mp||!x||(x.t!=='m'&&x.t!=='f'))return '';const c=calc(x,mp,capOf(TOY[i]),p.hv);
  return moegl(x,capOf(TOY[i]))+(c.M.length?'<div style="background:#5a3a00;color:#fff;border-left:4px solid #e67e22;padding:4px 6px;margin:4px 0;font-size:14px">'+c.M.map(m=>'⚠ '+esc(m[1])).join('<br>')+'<br><b>Läuft mit ca. '+c.bpm+' BPM · Tiefe '+c.d+' cm · Hub '+c.h+' cm</b></div>':'<div class="mut" style="font-size:13px">✓ läuft so'+(TOY[i]&&capOf(TOY[i])?' (Toy '+esc(TOY[i])+')':'')+'</div>')}
 function vTxt(){const V=HV[p.hv]||HV.n,b=h=>Math.min(240,Math.floor(V*3000/h/5)*5),hh=bpm=>Math.floor(V*3000/bpm*10)/10;return 'Bei 5 cm Hub max. '+b(5)+' BPM · bei 10 cm max. '+b(10)+' BPM · bei 240 BPM max. '+hh(240).toString().replace('.',',')+' cm Hub. Dein Gegenüber sieht die Stufe vor dem Start und kann sie senken.'}
 function rideV(x){const L=(()=>{const e=(ctx.toysC||[]).find(y=>Array.isArray(y)&&y[0]===x.toy);return e&&+e[1]>0?+e[1]:18})(),g=rideGeo(x,L),d=g.d,h=g.h,mvn=RIDEMV[x.art]&&x.art!=='h'?{g:'Grinden',u:'Humpen',i:'Kippen',c:'Kreisen'}[x.art]:'';
  const fr=d/L,dt=fr<=.15?'nur der Kopf':fr<=.37?'¼ rein':fr<=.62?'½ rein':fr<=.87?'¾ rein':'so tief es geht',mv=mvn||(h<=4?'kleine Stöße':h<=d*.6?'halbe Stöße':'lange Stöße');return{L,d,h,mvn,txt:dt+', '+mv+' · Takt '+x.bpm+(x.toy?'':' · Toy-Länge angenommen '+L+' cm')}}
 function mtVals(i){const x=p.b[i];if(!x)return null;
  if(x.t==='r'){if(x.art==='h')return null;const r=rideV(x);return{bpm:x.bpm,d:r.d,h:r.h,L:r.L,sx:0,mv:r.mvn?x.art:'',txt:'Reiten: '+r.txt}}
  const c=mp?calc(x,mp,capOf(TOY[i]),p.hv):{bpm:x.bpm,d:x.d,h:Math.min(x.h,x.d),sx:x.sx||0};
  return{bpm:c.bpm,d:c.d,h:c.h,sx:c.sx,txt:(c.bpm!==x.bpm?'klickt mit '+c.bpm+' (statt '+x.bpm+')':x.bpm+' BPM')+(x.t==='f'?' · Grundtempo, Form wie im Generator':'')+(x.t==='m'&&SENS_N[x.pat]?' · Sensation '+(c.sx>0?'+':'')+c.sx:'')}}
 function mtRow(i){const on=MT.on&&MT.i===i&&MT.ed===el,v=mtVals(i),x=p.b[i];
  return '<div style="margin:4px 0"><button type="button" data-a="mt" data-i="'+i+'" style="padding:6px 10px'+(on?';background:#c0392b':'')+'">'+(on?'■ Stopp':'▶ Vorschau')+'</button> <span class="mut" data-mtt="'+i+'" style="font-size:13px">'+(on&&v?esc(v.txt):'Bewegung hören und sehen')+'</span>'+
   (on?mtBar(x&&x.t==='r',v&&v.mv,'data-bar="'+i+'"'):'')+'</div>'}
 function mtQ(i){const v=mtVals(i),x=p.b[i];return v&&x?moves(x,v):null}
 function mtSync(){if(!(MT.on&&MT.ed===el))return;const v=mtVals(MT.i),Q=mtQ(MT.i);if(!v||!Q){MT.stop();return}MT.set(Q);const t=el.querySelector('[data-mtt="'+MT.i+'"]');if(t)t.textContent=v.txt;el.querySelectorAll('[data-sxt]').forEach(d=>{const y=p.b[+d.dataset.sxt];if(y)d.textContent=sensTxt(y.pat,y.sx)})}
 /* Beispiel an die Grenzen anpassen: nur verringern, nie ueber den Beispielwert */
 function loadBsp(B){p.hv='n';p.e=0;const cap=capOf(p.t),tr=t=>{try{return window.UIL&&UIL.on?UIL.t(t):t}catch(e){return t}};   // Texte landen in Eingabefeldern: gleich in der gewaehlten Sprache
  p.b=B.b.map(y=>{const x=clean(y);if(x.t==='m'){const c=calc(x,mp,cap,'n');x.bpm=Math.min(x.bpm,c.bpm);x.d=Math.min(x.d,c.d);x.h=Math.min(x.h,c.h);x.sx=Math.min(x.sx,c.sx)}if(x.tx)x.tx=tr(x.tx);return clean(x)});
  if(!p.n.trim()||/^Plan( \d+)?$/.test(p.n)||BEISP.some(b=>b.n===p.n||tr(b.n)===p.n))p.n=tr(B.n);
  SEL.clear();pvI=pvK=-1;draw()}
 function sumTxt(){return 'Gesamt: '+dauer(p)+' · '+p.b.length+' Blöcke. '}
 function prep(){SX=struct(p);let t=['','<','>'].includes(p.t)?'':p.t;TOY=p.b.map(x=>{if(x.t==='w')t=['','<','>'].includes(x.toy)?'':x.toy;return t})}
 /* Verlauf-Feld oben im Editor: Diagramm, Infozeile, Tipps, Session ansehen */
 function pvStill(S,k){const a=S[k];let q=null;for(let j=k-1;j>=0&&!q;j--)if(S[j].v)q=S[j];
  const still=(o,pos)=>Object.assign(o,{p0:pos,M:[{to:pos,dur:1,hold:0,click:false}]});
  if(a.x.t==='r'){const r=rideV(a.x),b=moves({t:'r'},{bpm:30,d:r.d,h:0,L:r.L});return still({sc:r.L,ride:1,dep:r.L,ticks:b.ticks},r.L)}
  const v=q?q.v:{bpm:30,d:8,h:4},b=moves(q?q.x:{t:'m'},v),pos=a.x.t==='h'?v.d:Math.max(0,v.d-v.h);
  return still({sc:b.sc,ride:b.ride,dep:pos,ticks:b.ticks},pos)}
 function pvDraw(){const box=el.querySelector('[data-pv]');if(!box)return;const V=verlauf(p,mtVals),C=p.b.length?pvSvg(V):null;if(!C){box.innerHTML='';return}
  const S=V.S,tp=tipps(V);
  if(!(S[pvK]&&S[pvK].i===pvI)){pvK=S.findIndex(a=>a.i===pvI);if(pvK<0)pvI=-1}
  /* Geruest bleibt stehen: nur Diagramm und Tipps werden ersetzt, damit ein Tipp direkt nach einer Eingabe nicht verloren geht */
  if(!box.firstChild)box.innerHTML='<div style="border-top:1px solid #444;margin-top:6px;padding:6px 0"><b>Verlauf</b><div data-pvf style="font-size:14px"></div><div data-pvc></div>'+
   '<div aria-live="polite" style="font-size:14px;margin:4px 0"><div data-pvi></div><div data-pvw></div><div data-pvb></div></div><button type="button" class="sec" data-pvz style="padding:6px 10px">Zum Block</button><div data-pvtp></div>'+
   '<div class="mut" style="font-size:13px">Farbe = grob geschätzt, wie hart es sich anfühlt.</div>'+
   '<div data-pvgx style="border:1px solid #555;border-radius:8px;padding:6px 8px;margin:6px 0;font-size:14px"><b>Abstand zu den Grenzen</b><div data-pvgb></div><div class="mut" data-pvg style="font-size:13px"></div></div>'+
   '<div style="margin-top:6px"><button type="button" data-pvp style="padding:8px 12px">▶ Session ansehen</button> <label style="white-space:nowrap"><input type="checkbox" data-pvton'+(pvTon?' checked':'')+'> Ton</label></div>'+
   '<div data-pvt style="font-size:14px;margin-top:4px"></div><div data-pvm></div></div>';
  const q=s=>box.querySelector(s),hc=q('[data-pvc]'),btn=q('[data-pvp]');
  q('[data-pvf]').textContent=fazit(V)||'';q('[data-pvg]').textContent=grenzen(V,mp,TOY.map(capOf))||'';
  {const A=mp&&!mp.u?S.map(a=>grenzAnteil(a,mp,capOf(TOY[a.i]))).filter(Boolean):[],mx=k=>A.reduce((m,a)=>a[k]===null?m:Math.max(m,a[k]),-1),
    bar=(n,v)=>'<div style="display:flex;align-items:center;gap:8px;margin:3px 0"><span style="width:48px">'+n+'</span>'+(v<0?'<span class="mut">keine Grenze eingestellt</span>':'<span style="flex:1;height:10px;border-radius:5px;background:rgba(128,128,128,.35);overflow:hidden"><span style="display:block;height:100%;width:'+v+'%;background:'+(v>=95?'#E67E22':v>=80?'#d4a017':'#1D9E75')+'"></span></span><span style="width:44px;text-align:right">'+v+' %</span>')+'</div>';
   q('[data-pvgx]').style.display=mp?'':'none';q('[data-pvgb]').innerHTML=A.length?bar('Tiefe',mx('d'))+bar('Tempo',mx('s')):''}
  if(hc.__svg!==C.svg){hc.innerHTML=C.svg;hc.__svg=C.svg}
  q('[data-pvtp]').innerHTML=tp.length?'<ul style="list-style:none;margin:4px 0;padding:0;font-size:14px">'+tp.map(t=>'<li>💡 '+esc(t)+'</li>').join('')+'</ul><div class="mut" style="font-size:13px">Nur Tipps, nichts wird gesperrt.</div>':'';
  const svg=hc.querySelector('svg'),cur=svg.querySelector('.pv-cur');
  function info(){const a=S[pvK];q('[data-pvz]').style.display=a?'':'none';
   svg.querySelectorAll('[data-vs]').forEach(g=>g.querySelector('.pv-sel').setAttribute('fill-opacity',+g.dataset.vs===pvK?'.18':'0'));
   if(!a){q('[data-pvi]').textContent='Tippe auf einen Balken.';q('[data-pvw]').textContent=q('[data-pvb]').textContent='';return}
   const x=a.x,L=['„'+a.name+'“',pvLabel(a)];
   if(x.t==='w')L.push('neues Toy: '+toyTxt(x.toy));
   else if(!a.v)L.push(x.t==='r'?'Still sitzen':'Maschine steht');
   else{L.push(a.bpm+' BPM','Tiefe '+dz(a.d)+' cm');if(a.h)L.push('Hub '+dz(a.h)+' cm');
    if(x.t==='m'&&x.pat!=='Simple Stroke')L.push(x.pat+(SENS_N[x.pat]&&a.v.sx?' '+(a.v.sx>0?'+':'')+a.v.sx:''));
    L.push('fühlt sich „'+LVN[a.lv].toLowerCase()+'“ an')}
   if(a.rep>1)L.push('Schleife ×'+a.rep);
   q('[data-pvi]').textContent=L.join(' · ');q('[data-pvw]').textContent=worte(x,a.v);const ga=grenzAnteil(a,mp,capOf(TOY[a.i]));q('[data-pvb]').textContent=ga&&(ga.d!==null||ga.s!==null)?'Von den Grenzen genutzt: '+[ga.d!==null?'Tiefe '+ga.d+' %':'',ga.s!==null?'Tempo '+ga.s+' %':''].filter(Boolean).join(' · '):''}
  /* Player: immer von vorn, je Abschnitt nur ein paar Sekunden, aber im echten Takt */
  let dw=S.map(a=>a.s?Math.max(3,Math.min(8,a.s*.05)):1.5);const sum=dw.reduce((a,b)=>a+b,0);if(sum>90)dw=dw.map(d=>Math.max(1.5,d*90/sum));
  let k=0,t0=0;const live=()=>svg.isConnected;
  function cursor(f){const x=Math.round((C.X[k]+C.W[k]*f)*100)/100;cur.setAttribute('x1',x);cur.setAttribute('x2',x);cur.setAttribute('display','inline')}
  function enter(j){k=j;t0=performance.now();const a=S[k],Q=a.v?moves(a.x,a.v):pvStill(S,k);
   q('[data-pvm]').innerHTML=mtBar(Q.ride,Q.mv,'data-pvbar');VP.bar=q('[data-pvbar]');VP.set(Q);cursor(0);
   const wt=worte(a.x,a.v),val=a.x.t==='w'?['neues Toy: '+toyTxt(a.x.toy)]:a.v?[a.bpm+' BPM','Tiefe '+dz(a.d)].concat(a.h?['Hub '+dz(a.h)]:[]):a.x.t==='r'?['Still sitzen']:wt.startsWith('Maschine steht')?[]:['Maschine steht'];
   q('[data-pvt]').textContent=['Min. '+Math.floor(a.t0/60),a.name].concat(val,wt?[wt]:[]).join(' · ')}
  function tick(){const f=(performance.now()-t0)/1000/dw[k];if(f<1){cursor(f);return}if(k+1<S.length)enter(k+1);else VP.stop()}
  function end(){btn.textContent='▶ Session ansehen';btn.style.background='';cur.setAttribute('display','none');q('[data-pvt]').textContent='';q('[data-pvt]').style.minHeight='';q('[data-pvm]').innerHTML=''}
  btn.onclick=()=>{if(VP.on&&btn.textContent.startsWith('■')){VP.stop();return}
   VP.stop();if(MT.on){const mine=MT.ed===el;MT.stop();if(mine){draw();el.querySelector('[data-pvp]').click();return}}
   VP.tone(pvTon);VP.play({live,tick,end});q('[data-pvt]').style.minHeight='2.8em';btn.textContent='■ Stopp';btn.style.background='#c0392b';enter(0)};
  q('[data-pvton]').onchange=e=>{pvTon=e.target.checked;if(VP.on)VP.tone(pvTon)};
  svg.querySelectorAll('[data-vs]').forEach(g=>{const go=()=>{pvK=+g.dataset.vs;pvI=S[pvK].i;info();if(VP.on&&btn.textContent.startsWith('■'))enter(pvK)};
   g.onclick=go;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}});
  q('[data-pvz]').onclick=()=>{const a=S[pvK],r=a&&el.querySelector('[data-row="'+a.i+'"]');if(!r)return;r.scrollIntoView({block:'center'});r.style.outline='2px solid #f5b041';clearTimeout(r.__hl);r.__hl=setTimeout(()=>{r.style.outline=''},1500)};
  info()}
 /* nach Feld-Aenderung nur Hinweise/Summe neu – Eingabefelder bleiben (Fokus/Tastatur) */
 function refresh(){VP.stop();prep();el.querySelectorAll('[data-w]').forEach(d=>d.innerHTML=warn(+d.dataset.w));const a=el.querySelector('[data-sum]');if(a)a.textContent=sumTxt();const vt=el.querySelector('[data-vt]');if(vt)vt.textContent=vTxt();mtSync();const e=el.querySelector('[data-err]');if(e){e.innerHTML=SX.err.map(esc).join('<br>');e.style.display=SX.err.length?'':'none'}pvDraw()}
 function row(x,i){
  const L=p.b.length,last=i===L-1,ind=SX.lv[i]?'margin-left:14px;border-left:3px solid #2e86c1;padding-left:6px;':'';let h='<div data-row="'+i+'" style="border-top:1px solid #444;padding:6px 0;'+ind+'"><label><input type="checkbox" data-sel="'+i+'"'+(SEL.has(i)?' checked':'')+'> <b>'+(i+1)+'. '+TYP[x.t]+'</b></label>'+(last&&p.e&&!['w','g','ls','le'].includes(x.t)?' <span style="color:#e67e22">endlos</span>':'')+
   ' <span style="float:right"><button type="button" class="sec" data-a="up" data-i="'+i+'" style="padding:4px 8px"'+(i?'':' disabled')+'>↑</button><button type="button" class="sec" data-a="dn" data-i="'+i+'" style="padding:4px 8px"'+(last?' disabled':'')+'>↓</button><button type="button" class="sec" data-a="cp" data-i="'+i+'" style="padding:4px 8px">⧉</button><button type="button" class="sec" data-a="rm" data-i="'+i+'" style="padding:4px 8px">✕</button></span><div style="clear:both"></div>';
  if(x.t==='ls')return h+'<button type="button" class="sec" data-a="selL" data-i="'+i+'" style="padding:4px 8px">Schleife wählen</button> <label>Durchgänge <select data-i="'+i+'" data-k="n" style="'+st+'">'+opt([[0,'endlos (bis „Ende“)']].concat([2,3,4,5,6,8,10,12,15,20].map(n=>[n,n+'×'])),x.n)+'</select></label></div>';
  if(x.t==='le')return h+'</div>';
  if(x.t!=='w'&&x.t!=='g')h+=inp(i,'min',Math.round(x.s/6)/10,70,{l:'Min',st:.5,mn:.1,mx:120});
  if(x.t==='m'||x.t==='f'){
   h+=inp(i,'bpm',x.bpm,70,{l:'BPM',st:5,mn:15,mx:240});
   if(x.t==='m'){h+='<select data-i="'+i+'" data-k="pat" style="'+st+'">'+opt(PATN,x.pat)+'</select> ';if(SENS_N[x.pat])h+='<label>Sensation <select data-i="'+i+'" data-k="sx" style="'+st+'">'+opt(Array.from({length:21},(_,k)=>{const v=-100+k*10;return[v,(v>0?'+':'')+v]}),x.sx||0)+'</select></label><div class="mut" data-sxt="'+i+'" style="font-size:13px">'+esc(sensTxt(x.pat,x.sx))+'</div>'}
   else h+='<select data-i="'+i+'" data-k="form" style="'+st+'">'+opt(forms.map(f=>[f[0],f[1]+(f[2]?' ('+f[2]+')':'')]).concat(forms.some(f=>f[0]===x.form)?[]:[[x.form,x.form]]),x.form)+'</select> '+
    '<label>Härte <select data-i="'+i+'" data-k="ha" style="'+st+'">'+opt([1,2,3,4,5],x.ha)+'</select></label> ';
   h+='<br>'+inp(i,'d',x.d,70,{l:'Tiefe im Körper cm',st:.5,mn:.5,mx:40})+inp(i,'h',x.h,70,{l:'Hub cm',st:.5,mn:.5,mx:40});
   h+='<div data-w="'+i+'">'+warn(i)+'</div>'+mtRow(i);
   {const A=posAlle(),alle=A?A.flatMap(g=>g[1]):posL;
    if(alle.length)h+='<br><select data-i="'+i+'" data-k="pos" aria-label="Stellung" style="'+st+';width:100%">'+opt([['','Stellung: wie vorher / Generator wählt']].concat(x.pos&&!alle.includes(x.pos)?[[x.pos,x.pos]]:[]),x.pos)+(A?A.map(g=>'<optgroup label="'+esc(g[0])+'">'+opt(g[1].map(n=>[n,n]),x.pos)+'</optgroup>').join(''):opt(posL.map(n=>[n,n]),x.pos))+'</select><div data-psk="'+i+'">'+posSk(x.pos,150)+'</div>'}}
  if(x.t==='r')h+=(x.art==='h'?'':inp(i,'bpm',x.bpm,70,{l:'Takt BPM',st:5,mn:RIDEHORIZ(x.art)?10:15,mx:120}))+'<select data-i="'+i+'" data-k="art" style="'+st+'">'+opt(Object.entries(RIDE),x.art)+'</select>'+(x.art==='h'?'':'<br><label>Tiefe <select data-i="'+i+'" data-k="rd" style="'+st+'">'+opt(RDN,x.rd||'')+'</select></label>'+(RIDEHORIZ(x.art)?'':' <label>Hub <select data-i="'+i+'" data-k="rh" style="'+st+'">'+opt(RHN,x.rh||'')+'</select></label>'))+(RIDEMV[x.art]?'<div class="mut" style="font-size:13px">'+(x.art==='h'?'Toy ganz drin, nichts bewegen.':'Becken-Bewegung, Toy bleibt tief (passt am besten ab ½ Tiefe). Der Becken-Weg ist frei, die Maschine fährt nicht.')+'</div>':'')+'<br><label>Reit-Toy <select data-i="'+i+'" data-k="toy" style="'+st+'">'+toyOpt(tc,x.toy,false,true)+'</select></label>'+tyL(x.toy,true)+(x.art!=='h'?mtRow(i):'');
  if(x.t==='h')h+='<div class="mut" style="font-size:13px">Maschine steht, Toy bleibt tief drin (Edge, Nachspüren). Tiefe wie der Block davor.</div>';
  if(x.t==='g')h+='<span class="mut" style="font-size:13px">Maschine aus, die Spitze bleibt am Eingang. Weiter erst, wenn du auf „Weiter“ tippst.</span>';
  if(x.t==='w')h+='<label>Maschinen-Toy <select data-i="'+i+'" data-k="toy" style="'+st+'">'+toyOpt(tm,x.toy,true)+'</select></label>'+tyL(x.toy);
  if(x.t!=='w')h+='<br><input type="text" data-i="'+i+'" data-k="tx" maxlength="120" value="'+esc(x.tx)+'" placeholder="Ansage / Text (optional)" style="'+st+';width:100%">';
  return h+'</div>'}
 /* Hilfe: alle Stellungen als Skizze (erst beim Aufklappen gezeichnet) */
 function posHilfe(){return typeof PCAT!=='undefined'&&typeof skSVG==='function'?'<details data-psh style="margin:8px 0"><summary><b>Stellungen als Skizze</b></summary><div data-psg></div></details>':''}
 function draw(){
  VP.stop();prep();const keepMT=MT.on&&MT.ed===el&&MT.keep;if(MT.on&&MT.ed===el&&!MT.keep)MT.stop();MT.keep=0;   // Struktur geaendert -> Metronom aus (Index kann sich verschieben)
  el.innerHTML='<div style="border:1px solid #555;border-radius:8px;padding:8px;margin:6px 0">'+
   '<input type="text" data-k="n" maxlength="40" value="'+esc(p.n)+'" placeholder="Name des Plans" style="'+st+';width:100%;margin-bottom:4px">'+
   '<select data-beisp aria-label="Beispiel laden" style="'+st+';margin-bottom:4px">'+'<option value="">Beispiel laden …</option>'+['Sanft','Normal','Hart','Sehr hart','Auf und ab'].map(a=>'<optgroup label="'+a+'">'+BEISP.map((b,k)=>b.art===a?'<option value="'+k+'">'+a+' – '+b.min+' Min</option>':'').join('')+'</optgroup>').join('')+'</select><br>'+
   '<label>Start-Toy (Maschine) <select data-k="t" style="'+st+'">'+toyOpt(tm,p.t,false)+'</select></label>'+tyL(p.t)+
   '<label>Hub-Tempo für diesen Plan <select data-k="hv" style="'+st+'">'+opt(Object.keys(HV).map(k=>[k,HVN[k]+' ('+String(HV[k]).replace('.',',')+' m/s)']),p.hv)+'</select></label><div class="mut" data-vt style="font-size:13px">'+vTxt()+'</div>'+
   (tm.length?'':'<div class="mut">Toy-Liste noch unbekannt – „du wählst“ oder kleiner/größer. Die Liste kommt, sobald ihr einmal verbunden wart.</div>')+
   '<div data-pv></div>'+
   p.b.map(row).join('')+
   '<div style="border-top:1px solid #444;padding-top:6px">+ <button type="button" data-add="m" style="padding:6px 10px">Maschine</button><button type="button" data-add="f" style="padding:6px 10px">Form</button><button type="button" data-add="r" style="padding:6px 10px">Reiten</button><button type="button" data-add="w" style="padding:6px 10px">Toywechsel</button><button type="button" data-add="h" style="padding:6px 10px">Halten</button><button type="button" data-add="a" style="padding:6px 10px">Ausklang</button><button type="button" data-add="p" style="padding:6px 10px">Pause</button><button type="button" data-add="g" style="padding:6px 10px">Gleitgel-Pause</button><button type="button" data-add="ls" style="padding:6px 10px;background:#2e86c1">Schleife Start</button><button type="button" data-add="le" style="padding:6px 10px;background:#2e86c1">Schleife Ende</button></div>'+
   '<div style="border-top:1px solid #444;padding-top:6px;margin-top:6px"><b>Bausteine</b> <span class="mut" style="font-size:13px">Häkchen links setzen (oder „Schleife wählen“), benennen, speichern.</span><br><input type="text" data-bname maxlength="40" placeholder="Name des Bausteins" style="'+st+';width:60%"> <button type="button" data-a="bsave" style="padding:6px 10px">Auswahl speichern</button><br><label style="display:block">Baustein einfügen nach <select data-bpos style="'+st+';width:100%;min-width:0;box-sizing:border-box">'+opt([['','ans Ende']].concat(p.b.map((x,i)=>[i+1,'Block '+(i+1)+' ('+TYP[x.t]+')'])),'')+'</select></label><div data-lib></div></div>'+
   '<div data-err style="background:#5a1010;color:#fff;border-left:4px solid #c0392b;padding:4px 6px;margin:4px 0'+(SX.err.length?'':';display:none')+'">'+SX.err.map(esc).join('<br>')+'</div>'+
   (p.b.some(x=>x.t==='ls'&&x.n===0)?'':'<label style="display:block;margin-top:6px"><input type="checkbox" data-k="e"'+(p.e?' checked':'')+'> Letzten Block endlos (läuft, bis „Ende“)</label>')+
   '<div class="mut" style="margin:4px 0"><span data-sum>'+sumTxt()+'</span>⚠ = wird angepasst (Werte stehen dabei).'+(mp&&mp.u?' Persönliche Grenzen und Eintritt deines Gegenübers noch unbekannt (kommen beim Verbinden).':mp&&mp.d?' Grenzen vom '+esc(mp.d)+'.':'')+' Tiefe = cm im Körper ab Eintritt, Hub = Stoßlänge (bleibt drin).</div>'+
   (window.TOYS&&TOYS.uebersicht()?'<details data-tyh style="margin:8px 0"><summary><b>Toys mit Maßen</b></summary><div data-tyg></div></details>':'')+posHilfe()+
   '<button type="button" data-a="save" style="background:var(--grn,#2e7d32)">'+esc(ctx.save||'Speichern')+'</button> <button type="button" class="sec" data-a="cancel">Abbrechen</button></div>';
  if(keepMT&&MT.on){MT.bar=el.querySelector('[data-bar="'+MT.i+'"]');mtSync();MT.paint()}
  pvDraw();
  {const D=el.querySelector('[data-tyh]');if(D)D.ontoggle=()=>{if(D.open)D.querySelector('[data-tyg]').innerHTML=TOYS.uebersicht()}}
  {const D=el.querySelector('[data-psh]');if(D)D.ontoggle=()=>{const G=D.querySelector('[data-psg]');if(!D.open||G.firstChild)return;G.innerHTML='<div class="mut" style="font-size:13px">Orange = Maschine. Bei vielen gibt es zusätzlich Varianten wie „Knie breit“.</div>'+posAlle().map(g=>'<div style="margin-top:8px"><b>'+esc(g[0])+'</b></div><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">'+g[2].map(n=>'<div style="font-size:13px;border:1px solid #555;border-radius:8px;padding:6px;overflow-wrap:anywhere">'+(posSk(n,130)||'<div class="mut">keine Skizze</div>')+'<div>'+esc(n)+'</div></div>').join('')+'</div>').join('')}}
  el.querySelector('[data-beisp]').onchange=e=>{const f=e.target,B=BEISP[f.value];if(!B||f.value==='')return;
   if(p.b.length&&!confirm('Beispiel laden? Deine Blöcke werden ersetzt.')){f.value='';return}
   loadBsp(B)};
  el.querySelectorAll('[data-sel]').forEach(c=>c.onchange=()=>{const i=+c.dataset.sel;c.checked?SEL.add(i):SEL.delete(i)});
  libUI(el.querySelector('[data-lib]'),{onInsert:(blk,nm)=>{if(p.b.length+blk.length>80){alert('Mehr als 80 Blöcke gehen nicht.');return}const ps=el.querySelector('[data-bpos]').value,at=ps===''?p.b.length:Math.min(p.b.length,+ps);p.b.splice(at,0,...blk.map(clean).filter(Boolean));SEL.clear();draw()}});
  el.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{SEL.clear();const x=NEW[b.dataset.add]();const l=p.b[p.b.length-1];if(l&&b.dataset.add!=='a'&&(x.t==='m'||x.t==='f')&&(l.t==='m'||l.t==='f')){x.d=l.d;x.h=l.h;x.bpm=l.bpm}p.b.push(x);draw()});
  el.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{const a=b.dataset.a,i=+b.dataset.i;
   if(a==='mt'){VP.stop();if(MT.on&&MT.i===i&&MT.ed===el){MT.stop();draw();return}const Q=mtQ(i);if(!Q)return;MT.stop();MT.ed=el;MT.i=i;MT.on=true;MT.keep=1;draw();MT.start(i,Q,el.querySelector('[data-bar="'+i+'"]'));MT.ed=el;MT.paint();return}
   if(a==='save'||a==='cancel'){VP.stop();MT.stop()}
   if(a==='selL'){let e=i+1;while(e<p.b.length&&p.b[e].t!=='le')e++;for(let k=i;k<=e&&k<p.b.length;k++){SEL.add(k);const c=el.querySelector('[data-sel="'+k+'"]');if(c)c.checked=true}return}
   if(a==='bsave'){const nm=el.querySelector('[data-bname]').value.trim(),ix=[...SEL].sort((u,v)=>u-v);if(!ix.length){alert('Erst links Blöcke abhaken (oder „Schleife wählen“).');return}if(!nm){alert('Bitte einen Namen eingeben.');return}
    const q=libNorm({n:nm,b:ix.map(k=>JSON.parse(JSON.stringify(p.b[k])))});if(!q){const e=struct({b:ix.map(k=>p.b[k])}).err;alert('Auswahl geht nicht als Baustein:\n'+(e.length?e.join('\n'):'leer'));return}
    const L2=libGet();libAdd(L2,q);libSet(L2);SEL.clear();draw();const m=el.querySelector('[data-lb-msg]');if(m)m.textContent='„'+nm+'“ gespeichert.';return}
   if(a==='save'){if(!p.b.length){alert('Mindestens einen Block hinzufügen.');return}const e=struct(p).err;if(e.length){alert(e.join('\n'));return}if(p.b.some(x=>x.t==='ls'&&x.n===0))p.e=0;ctx.onSave&&ctx.onSave(norm(p));return}
   if(a==='cancel'){ctx.onCancel&&ctx.onCancel();return}
   SEL.clear();
   if(a==='up'&&i>0)[p.b[i-1],p.b[i]]=[p.b[i],p.b[i-1]];
   if(a==='dn'&&i<p.b.length-1)[p.b[i+1],p.b[i]]=[p.b[i],p.b[i+1]];
   if(a==='cp')p.b.splice(i+1,0,JSON.parse(JSON.stringify(p.b[i])));
   if(a==='rm')p.b.splice(i,1);
   draw()});
  el.querySelectorAll('[data-k]').forEach(f=>f.onchange=()=>{const k=f.dataset.k,i=f.dataset.i;
   if(k==='t'||k==='toy'){const e=f.closest('label').nextElementSibling;if(e&&e.hasAttribute('data-ty'))e.outerHTML=tyL(f.value,i!==undefined&&(p.b[+i]||{}).t==='r')}
   if(i===undefined){if(k==='e'){p.e=f.checked?1:0;setTimeout(draw,0)}else{p[k]=f.value;refresh()}return}
   const x=p.b[+i];if(!x)return;
   if(k==='min')x.s=Math.max(5,Math.round((+f.value||0)*60));
   else if(['bpm','d','h','ha','n','sx'].includes(k))x[k]=+f.value;
   else if(k==='art'&&x.t==='r'){const o=x.art,dfl=Object.values(RIDEMV).map(y=>y.tx);x.art=f.value;const m=RIDEMV[x.art];
    if(m){x.bpm=m.bpm;if(!x.tx||dfl.includes(x.tx))x.tx=m.tx}else{if(RIDEMV[o])x.bpm=30;if(dfl.includes(x.tx))x.tx=''}}
   else x[k]=f.value;
   if(k==='pos'){const e=el.querySelector('[data-psk="'+i+'"]');if(e)e.innerHTML=posSk(x.pos,150)}
   p.b[+i]=clean(x)||x;if(k==='pat'||k==='form'||k==='art'||k==='rd'||k==='rh'){if(MT.on&&MT.ed===el&&MT.i===+i)MT.keep=1;draw();return}refresh()})}   // Muster/Form/Art: Sensation-Feld ein/aus
 draw()}
G.PLAN={posAlle,grenzAnteil,einlEnc,einlDec,verlauf,gefuehl,tipps,worte,fazit,grenzen,BEISP,VP,RIDEMV,rideGeo,libGet,libSet,libAdd,libEnc,libDec,libUI,BUILTIN,moves,sensTxt,MT,HV,HVN,enc,dec,norm,clean,secs,dauer,nToy,desc,toyTxt,edit,struct,calc,endless,PATN,RIDE,TYP};
})(typeof window!=='undefined'?window:globalThis);
