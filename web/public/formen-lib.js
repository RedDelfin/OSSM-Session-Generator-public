/* Streaming-Formen (Etappe C), gemeinsam fuer Formen-Labor und Generator.
   Version: fl9 (01.12.2026), fl9: „Raus und rein“ ohne Zwischenschritt auf 40 %, nach dem Eintritt erste 10 % mit 40 mm/s; keine negativen Punkte mehr. fl8: „Raus und rein“ ohne 1-s-Pause am Eintritt, danach in einem Zug in die Tiefe. fl7: „Raus und rein“ faehrt bis zum Eintritt mit 20 mm/s (Schritt-Feld v), 1 s Pause. fl6 (24.11.2026), 24 Formen (Wiegen, Pulsieren gesperrt). fl6: Hoechstdauer je Form, Langsam ziehen laengere Pause, Pressen 1 Nachstoss weniger. fl4: Strecken aufrunden, hoechstens ein Punkt im Voraus. fl5: Haerte als Auspraegung fuer alle Formen (o.haS = Staerke 0..1). Nur Umkehrpunkte (I12). Regeln: S-3 Einblenden, S-6 nie ganz 100 % / Halt max 3 s,
   C-a Tempo-Grenze je Punkt (wie M5 gen-s15), C-g Mikro-Variation, Vorlauf nur bei Richtungswechsel ohne Halt davor.
   fl2 (24.11.2026): Untergrenze Eintrittspunkt fuer alle Formen; nur der Raus-Schritt von „Raus und rein“ bis 3 cm davor.
   Schritt = {f: Ziel 0..1 im Fenster (0 flach, 1 tief), t: Fahrzeit-Faktor (1 = halber Zyklus bei Grund-BPM), h: Halt danach ms}
   Form-Funktion g(st, P, w) -> Schritte fuer einen Zyklus oder null (Form zu Ende); st = Zustand, P = {ha 1..5}, w = {d, h} Fenster mm. */
(function(G){
const VMAX=1600,AMAX=50000;   // mm/s, mm/s^2
const R=()=>Math.random(),rr=(a,b)=>a+(b-a)*R();
const FORMS=[
 ['atem','Sanft','Atem-Welle','Tempo und Tiefe schwellen in ca. 10-s-Bögen an und ab.',
  (st)=>{st.i=(st.i||0)+1;const w=.5+.5*Math.sin(st.i/6*Math.PI);const a=.35+.6*w;return[{f:.97,t:1.15-.25*w},{f:.97-a,t:1.15-.25*w}]}],
 ['wiegen','Sanft','Wiegen','Tief bleiben, nur ±0,5 cm langsam hin und her.',
  (st,P,w)=>{const a=Math.min(.9,5/w.h);return[{f:.95,t:1.6},{f:.95-a,t:1.6}]},1],   // 24.11.: gesperrt (kleiner Hub gibt nichts)
 ['ziehen','Sanft','Langsam ziehen','Voller Weg, quälend langsam, raus noch langsamer.',
  ()=>[{f:.97,t:2},{f:.02,t:2.6,h:1500}]],   // 24.11.: laengere Pause draussen
 ['wandern','Sanft','Wandernde Tiefe','Gleicher Hub, der Punkt wandert langsam vor und zurück.',
  (st)=>{st.i=(st.i||0)+1;const c=.5+.25*Math.sin(st.i/8*Math.PI);return[{f:Math.min(.97,c+.25),t:1.1},{f:Math.max(0,c-.25),t:1.1}]}],
 ['puls','Sanft','Pulsieren (Prostata)','Kurze, langsame Mini-Stöße in einer festen Tiefenzone.',
  (st,P,w)=>{const a=Math.min(.5,4/w.h);return[{f:.9,t:.7,h:120},{f:.9-a,t:.7}]},1],   // 24.11.: gesperrt
 ['tiefer','Normal','Stoß für Stoß tiefer','Jeder Stoß etwas tiefer, dann wieder von vorn.',
  (st,P)=>{const n=3+P.ha;st.i=((st.i||0)%n)+1;const d=.35+.62*st.i/n;return[{f:d,t:1},{f:.02,t:1}]}],
 ['necken','Normal','Necken','Mehrere flache, schnelle Stöße, dann ein langsamer tiefer.',
  ()=>{const n=Math.round(rr(3,5)),o=[];for(let i=0;i<n;i++)o.push({f:.32,t:.55},{f:.05,t:.55});o.push({f:.97,t:1.6,h:200},{f:.05,t:1.3});return o}],
 ['zoegern','Normal','Zögern','Der Stoß stockt in der Mitte, dann geht er weiter.',
  ()=>[{f:rr(.4,.6),t:.6,h:Math.round(rr(250,600))},{f:.97,t:.6},{f:.03,t:1.1}]],
 ['halt','Normal','Tiefer Halt','Rein, 1–3 s tief halten (nie ganz auf 100 %), langsam raus.',
  (st,P)=>[{f:.95,t:1.1,h:Math.round(Math.min(3000,600+P.ha*450))},{f:.03,t:1.6}]],
 ['akzent','Hart','Akzent','Jeder 4. Stoß tiefer und schneller.',
  (st,P)=>{st.i=((st.i||0)%4)+1;const acc=st.i===4;return[{f:acc?.97:.85,t:acc?1-.08*P.ha:1},{f:.08,t:1}]}],
 ['doppel','Hart','Doppelstoß','Zwei schnelle, tiefe Stöße, dann kurze Pause.',
  (st,P)=>[{f:.97,t:.55},{f:.55,t:.45},{f:.97,t:.45},{f:.1,t:.9,h:Math.round(500-P.ha*50)}]],
 ['asym','Hart','Rein schnell, raus langsam','Ungleiche Stöße, die Härte macht den Unterschied größer.',
  (st,P)=>[{f:.97,t:.85-.08*P.ha},{f:.04,t:1.15+.1*P.ha}]],
 ['nageln','Hart','Festnageln','Ganz tief, dann kurze, harte Stöße aus der Tiefe, dann raus.',
  (st,P,w)=>{const a=Math.min(.35,25/w.h),o=[{f:.97,t:1}];const n=2+P.ha;for(let i=0;i<n;i++)o.push({f:.97-a,t:.35},{f:.97,t:.35});o.push({f:.1,t:1.2,h:200});return o}],
 ['unreg','Hart','Unregelmäßig','Leicht zufälliger Rhythmus und Tiefe, damit man sich nicht gewöhnt.',
  ()=>[{f:rr(.7,.97),t:rr(.7,1.3)},{f:rr(.02,.25),t:rr(.7,1.3)}]],
 ['raus','Porno','Raus und rein','Ganz raus (bis 3 cm vor den Eintritt), kurz warten, mit 20 mm/s durch den Eingang, die ersten 10 % im Körper sanft, dann zügig tief.',
  (st,P)=>{const m=P.minF||0;return[{f:0,t:.8,h:800,out:1},{f:0,t:.5,v:20},{f:m+.1*(.97-m),t:.4,v:40},{f:.97,t:.8}]}],   // fl9 (01.12., T110 C): 40-%-Zwischenschritt weg (wirkte wie „halb und halb rueckwaerts“), nach dem Eintritt erste 10 % mit 40 mm/s, dann zuegig   // fl8: bis Eintritt (Eichel drin) mit 20 mm/s, dann ohne Pause in einem Zug in die Tiefe (Nutzer 29.11.: Pause + langsame Haelfte war doppelt langsam)
 ['auslauf','Edge','Auslaufen','Jeder Stoß langsamer und flacher, bis Stillstand (einmalig, dann Pause).',
  (st)=>{st.i=(st.i||0)+1;if(st.i>6)return null;const k=Math.pow(1.3,st.i-1);return[{f:.97-.08*st.i,t:k},{f:.1+.06*st.i,t:k,h:st.i===6?4000:0}]}],
 ['zucken','Edge','Zucken, dann still','Zwei, drei kurze Zucker in der Tiefe, dann 2–4 s still.',
  (st,P,w)=>{const a=Math.min(.3,15/w.h),n=Math.round(rr(2,3)),o=[{f:.95,t:1}];for(let i=0;i<n;i++)o.push({f:.95-a,t:.3},{f:.95,t:.3});o[o.length-1].h=Math.round(rr(2000,4000));o.push({f:.1,t:1.4});return o}],
 ['fastda','Edge','Fast da – abbrechen','Wird Stoß für Stoß schneller, dann plötzlicher Stopp mit langer Pause.',
  (st)=>{st.i=(st.i||0)+1;if(st.i>7){st.i=0;return[{f:.3,t:.8,h:3500}]}const k=Math.pow(.9,st.i);return[{f:.97,t:k},{f:.05,t:k}]}],
 ['pumpen','Abschluss','Pumpen','3–5 tiefe, langsame Stöße, tief halten, ein paar Zucker (einmalig).',
  (st,P,w)=>{if(st.done)return null;st.done=1;const n=Math.round(rr(3,5)),o=[];for(let i=0;i<n;i++)o.push({f:.97,t:1.5},{f:.5,t:1.3});o.push({f:.95,t:1.4,h:1500});const a=Math.min(.2,10/w.h);for(let i=0;i<3;i++)o.push({f:.95-a,t:.35},{f:.95,t:.35});o[o.length-1].h=2500;o.push({f:.1,t:2});return o}],
 // fl3 (24.11.2026): fuenf weitere Formen
 ['eingang','Sanft','Eingang necken','Nur ganz vorn spielen: 0 bis 1,5 cm im Körper, ab und zu kurz verweilen.',
  (st,P,w)=>{const m=P.minF||0,top=Math.min(.98,m+15/w.h),n=Math.round(rr(4,6)),o=[];for(let i=0;i<n;i++)o.push({f:top,t:.7},{f:m,t:.7});o[o.length-1].h=Math.round(rr(200,600));return o}],
 ['herz','Sanft','Herzschlag','Weicher Doppelschlag in der Tiefe, dann Pause – bumm-bumm … bumm-bumm.',
  (st,P,w)=>{const a=Math.min(.3,12/w.h);return[{f:.9,t:.45},{f:.9-a,t:.35},{f:.93,t:.45},{f:.5,t:1.1,h:Math.round(350+P.ha*40)}]}],
 ['treppe','Sanft','Treppe raus','Stoß für Stoß flacher – neckendes Zurückziehen, dann wieder von vorn.',
  (st,P)=>{const n=3+P.ha;st.i=((st.i||0)%n)+1;const d=.97-.6*(st.i-1)/n;return[{f:d,t:1},{f:.03,t:1}]}],
 ['rhythmus','Normal','Rhythmus 3+1','Drei schnelle, flachere Stöße, dann ein langsamer, tiefer – wie ein Takt.',
  ()=>{const o=[];for(let i=0;i<3;i++)o.push({f:.72,t:.5},{f:.3,t:.5});o.push({f:.97,t:1.4},{f:.1,t:1.1});return o}],
 ['pressen','Normal','Pressen','Langsam tief, dort halten und mit kleinen Mini-Stößen nachdrücken, dann langsam raus.',
  (st,P,w)=>{const a=Math.min(.15,8/w.h),o=[{f:.95,t:1.4}],n=1+P.ha;for(let i=0;i<n;i++)o.push({f:.95-a,t:.35},{f:.97,t:.35});o[o.length-1].h=400;o.push({f:.2,t:1.6});return o}],
 // Grundform: einfacher Stoss ueber das ganze Fenster (Rueckfall, nicht zur Auswahl)
 ['basis','Grund','Einfacher Stoß','Gleichmäßig über das Fenster (Rückfall).',()=>[{f:.97,t:1},{f:.03,t:1}],1],
];
function minMs(dMm,hubMm,bpmMax){if(dMm<=.05)return 0;let v=hubMm>.5?hubMm*bpmMax/30:VMAX;v=Math.min(v,VMAX);v=Math.max(v,1);
  return Math.max(dMm/v*1000,2*Math.sqrt(dMm/AMAX)*1000)}
// ctx = {B, rnd 0..1, w {d,h}, k 0..1 Einblenden, lastF, lastDir, first, S, minF, outF, ha 1..5 (Ausprägung, 3 = neutral)}
// minF = Untergrenze im Fenster (Eintrittspunkt), outF = Untergrenze fuer Raus-Schritte (3 cm vor Eintritt)
function expand(step,ctx){
  const half=30000/ctx.B;let f=step.f,ms=half*step.t,h=step.h||0;
  // fl5: Haerte als Auspraegung (3 = wie bisher): Tempo +-15 %, Weg 80..100 % (zur Tiefe hin), Pausen laenger/kuerzer, Zufall
  const x=Math.max(-1,Math.min(1,((ctx.ha||3)-3)/2));
  ms/=1+.15*x;h*=1-.35*x;
  if(!step.out){
    if(x<0)f=1-(1-f)*(1+.2*x);              // weich: Weg schrumpft zur Tiefe hin (Haerte 1 = 80 %)
    else if(f>.5)f=f+(.98-f)*.4*x;          // kraeftig: tiefe Punkte/Akzente gehen weiter
  }
  const rz=ctx.rnd*(1+.3*x);
  if(rz>0){ms*=1+(R()*2-1)*.04*rz;f+=(R()*2-1)*(2/ctx.w.h)*rz}
  f=Math.max(0,Math.min(.98,f));
  if(ctx.k<1){f=1-(1-f)*(.45+.55*ctx.k);ms*=1+.6*(1-ctx.k);h*=(.5+.5*ctx.k)}
  if(Math.abs(f-ctx.lastF)<.003)f=Math.min(.98,ctx.lastF+.01*(f>=ctx.lastF?1:-1));
  f=Math.max(0,f,step.out?(ctx.outF||0):(ctx.minF||0));   // nie unter den Eintritt (ausser Raus-Schritt), nie negativ (fl9)
  const dMm=ctx.first?ctx.w.h:Math.abs(f-ctx.lastF)*ctx.w.h;
  if(step.v>0)ms=Math.max(ms,dMm/step.v*1000);   // fl7: Schritt mit fester Hoechstgeschwindigkeit (mm/s), z. B. Wiedereintritt
  const mn=minMs(dMm,ctx.w.h,ctx.S);let st=0;if(ms<mn){ms=mn;st=1}
  ms=Math.min(10000,Math.max(30,st?Math.ceil(ms+1):Math.round(ms)));   // fl4: aufrunden (+1 ms Reserve), damit der M5 nicht nachstreckth=Math.min(3000,Math.round(h));
  ctx.first=false;const dir=f>ctx.lastF?1:-1,rev=dir!==ctx.lastDir;ctx.lastDir=dir;ctx.lastF=f;
  return{f,ms,h,st,rev}}
const byId=id=>FORMS.find(F=>F[0]===id);
// 24.11.: Hoechstdauer je Form am Stueck (ms), danach Rueckfall (Generator: einfacher Stoss). Fehlt = unbegrenzt.
const MAXMS={pressen:45000,nageln:60000,zucken:60000,doppel:90000,herz:90000,akzent:120000,asym:120000,unreg:120000,rhythmus:120000,eingang:90000};
// Untergrenzen im Fenster aus Eintrittspunkt E (mm am M5): normal >= E, Raus-Schritt >= E - 30 mm
function floorF(w,E){if(!(w&&w.h>.5)||!(E>=0))return{minF:0,outF:0};const lo=w.d-w.h;
  const f=x=>Math.max(0,Math.min(.95,(x-lo)/w.h));return{minF:f(E),outF:f(Math.max(0,E-30))}}
/* Ablauf: o = {send(fPct,ms), form id, win() {d,h} mm, B(), ha(), rnd() 0..1, S(), fadeMs, lead() ms, onEnd(), onInfo(txt), fallback id}
   Bei Ende einer einmaligen Form: fallback (sonst onEnd). */
function makeRunner(o){
  const r={on:false,T:null,n:0,sl:0};
  function floor(){const e=o.entry?o.entry():null;if(e===null||!r.ctx)return;Object.assign(r.ctx,floorF(r.ctx.w,e))}
  r.start=()=>{r.stop();let F=byId(o.form)||byId('basis');r.maxAt=(MAXMS[F[0]]&&o.fallback)?performance.now()+MAXMS[F[0]]:0;const w=o.win();if(!(w&&w.h>.5)){o.onInfo&&o.onInfo('Fenster unbekannt');return false}
    r.on=true;r.F=F;r.st={};r.q=(o.prefix||[]).slice();r.t0=performance.now();r.tc=r.t0+300;r.prevHold=true;r.n=0;r.sl=0;
    const haE=()=>3+(o.ha()-3)*(o.haS===undefined?1:o.haS);
    r.haE=haE;r.ctx={B:o.B(),rnd:o.rnd(),w,k:o.fadeMs>0?0:1,lastF:-1,lastDir:0,first:true,S:o.S(),ha:haE()};floor();
    r.T=setInterval(tick,15);return true};
  r.stop=()=>{r.on=false;if(r.T)clearInterval(r.T);r.T=null};
  function tick(){if(!r.on)return;const now=performance.now(),lead=o.lead();
    r.ctx.k=o.fadeMs>0?Math.min(1,(now-r.t0)/o.fadeMs):1;r.ctx.B=Math.max(5,o.B());r.ctx.rnd=o.rnd();r.ctx.S=o.S();if(r.haE)r.ctx.ha=r.haE();
    const w=o.win();if(w&&w.h>.5)r.ctx.w=w;floor();
    for(let g=0;g<4;g++){
      if(!r.q.length&&r.maxAt&&now>r.maxAt&&r.F[0]!==o.fallback){r.maxAt=0;r.F=byId(o.fallback);r.st={};o.onInfo&&o.onInfo('Höchstdauer erreicht → '+r.F[2])}
      if(!r.q.length){let steps=r.F[4](r.st,{ha:o.ha(),minF:r.ctx.minF||0},r.ctx.w);
        if(!steps){if(o.fallback&&r.F[0]!==o.fallback&&!o.endOnDone){r.F=byId(o.fallback);r.st={};steps=r.F[4](r.st,{ha:o.ha(),minF:r.ctx.minF||0},r.ctx.w)}else{r.stop();o.onEnd&&o.onEnd();return}}
        r.q=steps.slice()}
      const s=r.q[0],f=Math.max(0,Math.min(.98,s.f)),rev=r.ctx.lastF<0||((f>r.ctx.lastF?1:-1)!==r.ctx.lastDir);
      if(now<r.tc-((rev&&!r.prevHold)?lead:0))return;
      if(r.ahead&&now<r.ahead)return;   // fl4: hoechstens ein Punkt im Voraus (kein Buendeln bei kurzen Punkten)
      r.q.shift();const p=expand(s,r.ctx);o.send(p.f*100,p.ms);r.n++;r.sl+=p.st;
      r.ahead=Math.max(r.tc,now);   // Ende des vorigen Punkts = Start dieses Punkts
      r.tc=Math.max(r.tc,now)+p.ms+p.h;r.prevHold=p.h>0;
      o.onInfo&&o.onInfo('Punkte '+r.n+' · verlangsamt '+r.sl+' · Einblenden '+Math.round(r.ctx.k*100)+' %');
    }}
  return r}
G.SF={FORMS,minMs,expand,byId,makeRunner,floorF,MAXMS,VMAX,AMAX};
})(window);
