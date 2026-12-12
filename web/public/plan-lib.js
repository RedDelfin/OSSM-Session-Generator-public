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
const TYP={m:'Maschine',f:'Streaming-Form',r:'Reiten',h:'Halten (Maschine steht, Toy drin)',w:'Toywechsel',p:'Pause',ls:'Schleife Start',le:'Schleife Ende'};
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
 if(x.bpm>180&&x.s>30)M.push(['y','Motor: '+x.bpm+' BPM für '+Math.round(x.s)+' s am Stück – wird heiß (sonst max. 30 s)']);
 else if(x.bpm>120&&x.s>60)M.push(['y','Motor: '+x.bpm+' BPM für '+Math.round(x.s)+' s am Stück – wird heiß (sonst max. 60 s)']);
 return{M,bpm,d:r1(d),h,sx}}
function nToy(p){return (p.b||[]).filter(x=>x.t==='w').length}
function toyTxt(v){return v===''?'du wählst':v==='<'?'kleineres':v==='>'?'größeres':v}
function desc(x,i){if(x.t==='ls')return 'Schleife Start · '+(x.n?x.n+'×':'endlos');if(x.t==='le')return 'Schleife Ende';const mn=x.s>=60?(Math.round(x.s/6)/10)+' min':x.s+' s';
 if(x.t==='m')return mn+' · '+x.bpm+' BPM · '+x.pat+' · Tiefe '+x.d+' cm · Hub '+x.h+' cm';
 if(x.t==='f')return mn+' · Form · '+x.bpm+' BPM · Tiefe '+x.d+' · Hub '+x.h+' · Härte '+x.ha;
 if(x.t==='r')return mn+' · Reiten '+RIDE[x.art]+(x.art==='h'?'':' · '+x.bpm+' BPM');
 if(x.t==='h')return mn+' · Halten (Maschine steht)';
 if(x.t==='w')return 'Toywechsel → '+toyTxt(x.toy);
 return mn+' · Pause'}
const NEW={m:()=>({t:'m',s:300,bpm:45,pat:'Simple Stroke',d:8,h:4,pos:'',tx:''}),f:()=>({t:'f',s:180,form:'atem',bpm:45,d:8,h:4,ha:3,pos:'',tx:''}),
 r:()=>({t:'r',s:180,art:'n',bpm:30,toy:'',tx:''}),h:()=>({t:'h',s:20,tx:'Maschine steht, tief drin. Halten und atmen.'}),a:()=>({t:'m',s:120,bpm:15,pat:'Simple Stroke',sx:0,d:4,h:2,pos:'',tx:'Ausklang. Ruhig atmen.'}),w:()=>({t:'w',s:0,toy:''}),p:()=>({t:'p',s:60,tx:''}),ls:()=>({t:'ls',s:0,n:3}),le:()=>({t:'le',s:0})};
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
function edit(el,p0,ctx){
 const p=norm(JSON.parse(JSON.stringify(p0||{})));ctx=ctx||{};
 const tm=(ctx.toysM||[]).map(x=>Array.isArray(x)?x[0]:x),tc=(ctx.toysC||[]).map(x=>Array.isArray(x)?x[0]:x),posL=ctx.posL||[],forms=ctx.forms||[],mp=ctx.mp||null;
 const capOf=n=>{const e=(ctx.toysM||[]).find(x=>Array.isArray(x)&&x[0]===n);return e&&+e[1]>0?+e[1]:0};
 let SX={err:[],lv:[]},TOY=[];const SEL=new Set();
 const st='font-size:16px;padding:6px;border-radius:6px;max-width:100%';
 const opt=(L,v)=>L.map(o=>{const k=Array.isArray(o)?o[0]:o,l=Array.isArray(o)?o[1]:o;return '<option value="'+esc(k)+'"'+(String(k)===String(v)?' selected':'')+'>'+esc(l)+'</option>'}).join('');
 const toyOpt=(L,v,kl)=>opt([['','du wählst']].concat(kl?[['<','kleineres als vorher'],['>','größeres als vorher']]:[]).concat(L.map(n=>[n,n])).concat(v&&!['','<','>'].includes(v)&&!L.includes(v)?[[v,v+' (Wunsch)']]:[]),v);
 const inp=(i,k,v,w,o)=>'<label style="white-space:nowrap">'+o.l+' <input type="number" data-i="'+i+'" data-k="'+k+'" value="'+esc(v)+'" step="'+(o.st||1)+'" min="'+o.mn+'" max="'+o.mx+'" style="'+st+';width:'+w+'px"></label> ';
 function warn(i){const x=p.b[i];if(!mp||!x||(x.t!=='m'&&x.t!=='f'))return '';const c=calc(x,mp,capOf(TOY[i]),p.hv);
  return c.M.length?'<div style="background:#5a3a00;color:#fff;border-left:4px solid #e67e22;padding:4px 6px;margin:4px 0;font-size:14px">'+c.M.map(m=>(m[0]==='y'?'🔥 ':'⚠ ')+esc(m[1])).join('<br>')+'<br><b>Läuft mit ca. '+c.bpm+' BPM · Tiefe '+c.d+' cm · Hub '+c.h+' cm</b></div>':'<div class="mut" style="font-size:13px">✓ läuft so'+(TOY[i]&&capOf(TOY[i])?' (Toy '+esc(TOY[i])+')':'')+'</div>'}
 function vTxt(){const V=HV[p.hv]||HV.n,b=h=>Math.min(240,Math.floor(V*3000/h/5)*5),hh=bpm=>Math.floor(V*3000/bpm*10)/10;return 'Bei 5 cm Hub max. '+b(5)+' BPM · bei 10 cm max. '+b(10)+' BPM · bei 240 BPM max. '+hh(240).toString().replace('.',',')+' cm Hub. Dein Gegenüber sieht die Stufe vor dem Start und kann sie senken.'}
 function rideV(x){const L=(()=>{const e=(ctx.toysC||[]).find(y=>Array.isArray(y)&&y[0]===x.toy);return e&&+e[1]>0?+e[1]:18})(),g=rideGeo(x,L),d=g.d,h=g.h,mvn=RIDEMV[x.art]&&x.art!=='h'?{g:'Grinden',u:'Humpen',i:'Kippen',c:'Kreisen'}[x.art]:'';
  const fr=d/L,dt=fr<=.15?'nur der Kopf':fr<=.37?'¼ rein':fr<=.62?'½ rein':fr<=.87?'¾ rein':'so tief es geht',mv=mvn||(h<=4?'kleine Stöße':h<=d*.6?'halbe Stöße':'lange Stöße');return{L,d,h,mvn,txt:dt+', '+mv+' · Takt '+x.bpm+(x.toy?'':' · Toy-Länge angenommen '+L+' cm')}}
 function mtVals(i){const x=p.b[i];if(!x)return null;
  if(x.t==='r'){if(x.art==='h')return null;const r=rideV(x);return{bpm:x.bpm,d:r.d,h:r.h,L:r.L,sx:0,mv:r.mvn?x.art:'',txt:'Reiten: '+r.txt}}
  const c=mp?calc(x,mp,capOf(TOY[i]),p.hv):{bpm:x.bpm,d:x.d,h:Math.min(x.h,x.d),sx:x.sx||0};
  return{bpm:c.bpm,d:c.d,h:c.h,sx:c.sx,txt:(c.bpm!==x.bpm?'klickt mit '+c.bpm+' (statt '+x.bpm+')':x.bpm+' BPM')+(x.t==='f'?' · Grundtempo, Form wie im Generator':'')+(x.t==='m'&&SENS_N[x.pat]?' · Sensation '+(c.sx>0?'+':'')+c.sx:'')}}
 function mtRow(i){const on=MT.on&&MT.i===i&&MT.ed===el,v=mtVals(i),x=p.b[i];
  return '<div style="margin:4px 0"><button type="button" data-a="mt" data-i="'+i+'" style="padding:6px 10px'+(on?';background:#c0392b':'')+'">'+(on?'■ Stopp':'▶ Vorschau')+'</button> <span class="mut" data-mtt="'+i+'" style="font-size:13px">'+(on&&v?esc(v.txt):'Bewegung hören und sehen')+'</span>'+
   (on?(x&&x.t==='r'?'<div data-bar="'+i+'" style="display:flex;gap:14px;align-items:flex-start;margin-top:6px"><div style="position:relative;width:60px;height:170px;flex:none"><div style="position:absolute;left:0;top:0;width:26px;height:170px;border-radius:13px;background:#333;overflow:hidden"><div class="mt-tk" style="position:absolute;inset:0"></div><div class="mt-rg" style="position:absolute;left:0;right:0;background:#2e86c1;opacity:.5"></div><div class="mt-tip" style="position:absolute;left:3px;width:20px;height:6px;border-radius:3px;background:#f5b041"></div></div><div class="mt-lb" style="position:absolute;left:32px;top:0;height:170px;width:28px"></div></div>'+(v&&v.mv?'<div style="width:90px;height:90px;display:flex;align-items:center;justify-content:center;border:1px dashed #666;border-radius:8px;flex:none"><div class="mt-mv" style="font-size:34px;line-height:1">'+({g:'⇄',u:'⇄',i:'⤾',c:'⟳'}[v.mv]||'•')+'</div></div>':'')+'<div class="mut" style="font-size:12px;min-width:0">oben = Toy-Spitze, unten = ganz drin. Blau = '+(v&&v.mv?'so tief sitzt du':'Bereich, in dem du dich bewegst')+', gelb = wie tief du gerade sitzt.'+(v&&v.mv?' Rechts: Bewegung des Beckens.':'')+' Vorschau ungefähr. iPhone: Stummschalter aus.</div></div>':'<div data-bar="'+i+'" style="position:relative;height:24px;margin-top:4px;border-radius:12px;background:#333;overflow:hidden"><div class="mt-tk" style="position:absolute;inset:0"></div><div class="mt-rg" style="position:absolute;top:0;bottom:0;background:#2e86c1;opacity:.5"></div><div class="mt-tip" style="position:absolute;top:3px;width:6px;height:18px;border-radius:3px;background:#f5b041"></div><span style="position:absolute;left:4px;top:3px;font-size:11px;color:#bbb">Eintritt</span><span style="position:absolute;right:4px;top:3px;font-size:11px;color:#bbb">tiefer →</span></div><div class="mut" style="font-size:12px">Blau = Bereich im Körper, gelb = Toy-Spitze. Vorschau ungefähr. iPhone: Stummschalter aus.</div>'):'')+'</div>'}
 function mtQ(i){const v=mtVals(i),x=p.b[i];return v&&x?moves(x,v):null}
 function mtSync(){if(!(MT.on&&MT.ed===el))return;const v=mtVals(MT.i),Q=mtQ(MT.i);if(!v||!Q){MT.stop();return}MT.set(Q);const t=el.querySelector('[data-mtt="'+MT.i+'"]');if(t)t.textContent=v.txt;el.querySelectorAll('[data-sxt]').forEach(d=>{const y=p.b[+d.dataset.sxt];if(y)d.textContent=sensTxt(y.pat,y.sx)})}
 function sumTxt(){return 'Gesamt: '+dauer(p)+' · '+p.b.length+' Blöcke. '}
 function prep(){SX=struct(p);let t=['','<','>'].includes(p.t)?'':p.t;TOY=p.b.map(x=>{if(x.t==='w')t=['','<','>'].includes(x.toy)?'':x.toy;return t})}
 /* nach Feld-Aenderung nur Hinweise/Summe neu – Eingabefelder bleiben (Fokus/Tastatur) */
 function refresh(){prep();el.querySelectorAll('[data-w]').forEach(d=>d.innerHTML=warn(+d.dataset.w));const a=el.querySelector('[data-sum]');if(a)a.textContent=sumTxt();const vt=el.querySelector('[data-vt]');if(vt)vt.textContent=vTxt();mtSync();const e=el.querySelector('[data-err]');if(e){e.innerHTML=SX.err.map(esc).join('<br>');e.style.display=SX.err.length?'':'none'}}
 function row(x,i){
  const L=p.b.length,last=i===L-1,ind=SX.lv[i]?'margin-left:14px;border-left:3px solid #2e86c1;padding-left:6px;':'';let h='<div style="border-top:1px solid #444;padding:6px 0;'+ind+'"><label style="white-space:nowrap"><input type="checkbox" data-sel="'+i+'"'+(SEL.has(i)?' checked':'')+'> <b>'+(i+1)+'. '+TYP[x.t]+'</b></label>'+(last&&p.e&&!['w','ls','le'].includes(x.t)?' <span style="color:#e67e22">endlos</span>':'')+
   ' <span style="float:right"><button type="button" class="sec" data-a="up" data-i="'+i+'" style="padding:4px 8px"'+(i?'':' disabled')+'>↑</button><button type="button" class="sec" data-a="dn" data-i="'+i+'" style="padding:4px 8px"'+(last?' disabled':'')+'>↓</button><button type="button" class="sec" data-a="cp" data-i="'+i+'" style="padding:4px 8px">⧉</button><button type="button" class="sec" data-a="rm" data-i="'+i+'" style="padding:4px 8px">✕</button></span><div style="clear:both"></div>';
  if(x.t==='ls')return h+'<button type="button" class="sec" data-a="selL" data-i="'+i+'" style="padding:4px 8px">Schleife wählen</button> <label>Durchgänge <select data-i="'+i+'" data-k="n" style="'+st+'">'+opt([[0,'endlos (bis „Ende“)']].concat([2,3,4,5,6,8,10,12,15,20].map(n=>[n,n+'×'])),x.n)+'</select></label></div>';
  if(x.t==='le')return h+'</div>';
  if(x.t!=='w')h+=inp(i,'min',Math.round(x.s/6)/10,70,{l:'Min',st:.5,mn:.1,mx:120});
  if(x.t==='m'||x.t==='f'){
   h+=inp(i,'bpm',x.bpm,70,{l:'BPM',st:5,mn:15,mx:240});
   if(x.t==='m'){h+='<select data-i="'+i+'" data-k="pat" style="'+st+'">'+opt(PATN,x.pat)+'</select> ';if(SENS_N[x.pat])h+='<label>Sensation <select data-i="'+i+'" data-k="sx" style="'+st+'">'+opt(Array.from({length:21},(_,k)=>{const v=-100+k*10;return[v,(v>0?'+':'')+v]}),x.sx||0)+'</select></label><div class="mut" data-sxt="'+i+'" style="font-size:13px">'+esc(sensTxt(x.pat,x.sx))+'</div>'}
   else h+='<select data-i="'+i+'" data-k="form" style="'+st+'">'+opt(forms.map(f=>[f[0],f[1]+(f[2]?' ('+f[2]+')':'')]).concat(forms.some(f=>f[0]===x.form)?[]:[[x.form,x.form]]),x.form)+'</select> '+
    '<label>Härte <select data-i="'+i+'" data-k="ha" style="'+st+'">'+opt([1,2,3,4,5],x.ha)+'</select></label> ';
   h+='<br>'+inp(i,'d',x.d,70,{l:'Tiefe im Körper cm',st:.5,mn:.5,mx:40})+inp(i,'h',x.h,70,{l:'Hub cm',st:.5,mn:.5,mx:40});
   h+='<div data-w="'+i+'">'+warn(i)+'</div>'+mtRow(i);
   if(posL.length)h+='<br><select data-i="'+i+'" data-k="pos" style="'+st+';width:100%">'+opt([['','Stellung: wie vorher / Generator wählt']].concat(posL.map(n=>[n,n])).concat(x.pos&&!posL.includes(x.pos)?[[x.pos,x.pos]]:[]),x.pos)+'</select>'}
  if(x.t==='r')h+=(x.art==='h'?'':inp(i,'bpm',x.bpm,70,{l:'Takt BPM',st:5,mn:RIDEHORIZ(x.art)?10:15,mx:120}))+'<select data-i="'+i+'" data-k="art" style="'+st+'">'+opt(Object.entries(RIDE),x.art)+'</select>'+(x.art==='h'?'':'<br><label>Tiefe <select data-i="'+i+'" data-k="rd" style="'+st+'">'+opt(RDN,x.rd||'')+'</select></label>'+(RIDEHORIZ(x.art)?'':' <label>Hub <select data-i="'+i+'" data-k="rh" style="'+st+'">'+opt(RHN,x.rh||'')+'</select></label>'))+(RIDEMV[x.art]?'<div class="mut" style="font-size:13px">'+(x.art==='h'?'Toy ganz drin, nichts bewegen.':'Becken-Bewegung, Toy bleibt tief (passt am besten ab ½ Tiefe). Der Becken-Weg ist frei, die Maschine fährt nicht.')+'</div>':'')+'<br><label>Reit-Toy <select data-i="'+i+'" data-k="toy" style="'+st+'">'+toyOpt(tc,x.toy,false)+'</select></label>'+(x.art!=='h'?mtRow(i):'');
  if(x.t==='h')h+='<div class="mut" style="font-size:13px">Maschine steht, Toy bleibt tief drin (Edge, Nachspüren). Tiefe wie der Block davor.</div>';
  if(x.t==='w')h+='<label>Maschinen-Toy <select data-i="'+i+'" data-k="toy" style="'+st+'">'+toyOpt(tm,x.toy,true)+'</select></label>';
  if(x.t!=='w')h+='<br><input type="text" data-i="'+i+'" data-k="tx" maxlength="120" value="'+esc(x.tx)+'" placeholder="Ansage / Text (optional)" style="'+st+';width:100%">';
  return h+'</div>'}
 function draw(){
  prep();const keepMT=MT.on&&MT.ed===el&&MT.keep;if(MT.on&&MT.ed===el&&!MT.keep)MT.stop();MT.keep=0;   // Struktur geaendert -> Metronom aus (Index kann sich verschieben)
  el.innerHTML='<div style="border:1px solid #555;border-radius:8px;padding:8px;margin:6px 0">'+
   '<input type="text" data-k="n" maxlength="40" value="'+esc(p.n)+'" placeholder="Name des Plans" style="'+st+';width:100%;margin-bottom:4px">'+
   '<label>Start-Toy (Maschine) <select data-k="t" style="'+st+'">'+toyOpt(tm,p.t,false)+'</select></label><br>'+
   '<label>Hub-Tempo für diesen Plan <select data-k="hv" style="'+st+'">'+opt(Object.keys(HV).map(k=>[k,HVN[k]+' ('+String(HV[k]).replace('.',',')+' m/s)']),p.hv)+'</select></label><div class="mut" data-vt style="font-size:13px">'+vTxt()+'</div>'+
   (tm.length?'':'<div class="mut">Toy-Liste noch unbekannt – „du wählst“ oder kleiner/größer. Die Liste kommt, sobald ihr einmal verbunden wart.</div>')+
   p.b.map(row).join('')+
   '<div style="border-top:1px solid #444;padding-top:6px">+ <button type="button" data-add="m" style="padding:6px 10px">Maschine</button><button type="button" data-add="f" style="padding:6px 10px">Form</button><button type="button" data-add="r" style="padding:6px 10px">Reiten</button><button type="button" data-add="w" style="padding:6px 10px">Toywechsel</button><button type="button" data-add="h" style="padding:6px 10px">Halten</button><button type="button" data-add="a" style="padding:6px 10px">Ausklang</button><button type="button" data-add="p" style="padding:6px 10px">Pause</button><button type="button" data-add="ls" style="padding:6px 10px;background:#2e86c1">Schleife Start</button><button type="button" data-add="le" style="padding:6px 10px;background:#2e86c1">Schleife Ende</button></div>'+
   '<div style="border-top:1px solid #444;padding-top:6px;margin-top:6px"><b>Bausteine</b> <span class="mut" style="font-size:13px">Häkchen links setzen (oder „Schleife wählen“), benennen, speichern.</span><br><input type="text" data-bname maxlength="40" placeholder="Name des Bausteins" style="'+st+';width:60%"> <button type="button" data-a="bsave" style="padding:6px 10px">Auswahl speichern</button><br><label>Baustein einfügen nach <select data-bpos style="'+st+'">'+opt([['','ans Ende']].concat(p.b.map((x,i)=>[i+1,'Block '+(i+1)+' ('+TYP[x.t]+')'])),'')+'</select></label><div data-lib></div></div>'+
   '<div data-err style="background:#5a1010;color:#fff;border-left:4px solid #c0392b;padding:4px 6px;margin:4px 0'+(SX.err.length?'':';display:none')+'">'+SX.err.map(esc).join('<br>')+'</div>'+
   (p.b.some(x=>x.t==='ls'&&x.n===0)?'':'<label style="display:block;margin-top:6px"><input type="checkbox" data-k="e"'+(p.e?' checked':'')+'> Letzten Block endlos (läuft, bis „Ende“)</label>')+
   '<div class="mut" style="margin:4px 0"><span data-sum>'+sumTxt()+'</span>⚠ = wird angepasst (Werte stehen dabei), 🔥 = erlaubt, aber Motor wird heiß.'+(mp&&mp.u?' Persönliche Grenzen und Eintritt deines Gegenübers noch unbekannt (kommen beim Verbinden).':mp&&mp.d?' Grenzen vom '+esc(mp.d)+'.':'')+' Tiefe = cm im Körper ab Eintritt, Hub = Stoßlänge (bleibt drin).</div>'+
   '<button type="button" data-a="save" style="background:var(--grn,#2e7d32)">'+esc(ctx.save||'Speichern')+'</button> <button type="button" class="sec" data-a="cancel">Abbrechen</button></div>';
  if(keepMT&&MT.on){MT.bar=el.querySelector('[data-bar="'+MT.i+'"]');mtSync();MT.paint()}
  el.querySelectorAll('[data-sel]').forEach(c=>c.onchange=()=>{const i=+c.dataset.sel;c.checked?SEL.add(i):SEL.delete(i)});
  libUI(el.querySelector('[data-lib]'),{onInsert:(blk,nm)=>{if(p.b.length+blk.length>80){alert('Mehr als 80 Blöcke gehen nicht.');return}const ps=el.querySelector('[data-bpos]').value,at=ps===''?p.b.length:Math.min(p.b.length,+ps);p.b.splice(at,0,...blk.map(clean).filter(Boolean));SEL.clear();draw()}});
  el.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{SEL.clear();const x=NEW[b.dataset.add]();const l=p.b[p.b.length-1];if(l&&b.dataset.add!=='a'&&(x.t==='m'||x.t==='f')&&(l.t==='m'||l.t==='f')){x.d=l.d;x.h=l.h;x.bpm=l.bpm}p.b.push(x);draw()});
  el.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{const a=b.dataset.a,i=+b.dataset.i;
   if(a==='mt'){if(MT.on&&MT.i===i&&MT.ed===el){MT.stop();draw();return}const Q=mtQ(i);if(!Q)return;MT.stop();MT.ed=el;MT.i=i;MT.on=true;MT.keep=1;draw();MT.start(i,Q,el.querySelector('[data-bar="'+i+'"]'));MT.ed=el;MT.paint();return}
   if(a==='save'||a==='cancel')MT.stop();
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
   if(i===undefined){if(k==='e'){p.e=f.checked?1:0;setTimeout(draw,0)}else{p[k]=f.value;refresh()}return}
   const x=p.b[+i];if(!x)return;
   if(k==='min')x.s=Math.max(5,Math.round((+f.value||0)*60));
   else if(['bpm','d','h','ha','n','sx'].includes(k))x[k]=+f.value;
   else if(k==='art'&&x.t==='r'){const o=x.art,dfl=Object.values(RIDEMV).map(y=>y.tx);x.art=f.value;const m=RIDEMV[x.art];
    if(m){x.bpm=m.bpm;if(!x.tx||dfl.includes(x.tx))x.tx=m.tx}else{if(RIDEMV[o])x.bpm=30;if(dfl.includes(x.tx))x.tx=''}}
   else x[k]=f.value;
   p.b[+i]=clean(x)||x;if(k==='pat'||k==='form'||k==='art'||k==='rd'||k==='rh'){if(MT.on&&MT.ed===el&&MT.i===+i)MT.keep=1;draw();return}refresh()})}   // Muster/Form/Art: Sensation-Feld ein/aus
 draw()}
G.PLAN={RIDEMV,rideGeo,libGet,libSet,libAdd,libEnc,libDec,libUI,BUILTIN,moves,sensTxt,MT,HV,HVN,enc,dec,norm,clean,secs,dauer,nToy,desc,toyTxt,edit,struct,calc,endless,PATN,RIDE,TYP};
})(typeof window!=='undefined'?window:globalThis);
