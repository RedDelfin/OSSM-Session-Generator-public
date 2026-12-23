#!/usr/bin/env python3
"""fuzz_generator.py – Zufallstest des Generators (30.11.2026).

Ergänzt check_generator.py (festes Raster): hier werden ALLE Einstellungen zufällig gemischt
(Auswahlfelder, Haken, Toys, Stellungen, Grenzen, Eintritt, Spot, Belastung), dazu Profile und Mistress.
Je Session: Absturz?, Regeln R1–R10 wie check_generator.py, R11 Länge ≥ 80 % (eigene Belastungsgrenzen, Quickie und Partner-Abend kürzen etwas), und ob der Session-Code dieselbe Session
wiederherstellt (R12).

Aufruf:  python3 tools/fuzz_generator.py [public-Verzeichnis] [--n 3000] [--seed 1]
Exit-Code 1 bei Fehlern. Gleicher --seed = gleiche Zufallsfolge (Fehler nachstellbar).
"""
import json
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:]]
ROOT = os.path.abspath(args[0] if args and not args[0].startswith('--') else os.path.join(os.path.dirname(__file__), '..', 'public'))
N = int(args[args.index('--n') + 1]) if '--n' in args else 3000
SEED = int(args[args.index('--seed') + 1]) if '--seed' in args else 1
PORT = int(os.environ.get("FZPORT", "8812"))

FUZZ_JS = r"""
(a)=>{
 let s=a.seed>>>0;const R=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};
 const pk=L=>L[Math.floor(R()*L.length)];
 const SEL=['kTief','gtI','dur','wu','arc','hart','tmode','cg','snm','hubv','pspk','pstp','pdep','ham','wave','raus','deep','kante','pros','kund','kdur','stil','ums','stfOnly'];
 const CB=['gwOn','stf','drnd','bur','ext','sanft','fin','den','kdj','kpart','dog','skz','mcow','cgex','task'];
 const res=[];
 for(let k=0;k<a.n;k++){
  const info={k};let mode='zufall';
  try{
   ['say','metro','beep','auto'].forEach(id=>{const e=$(id);if(e)e.checked=false});
   for(const id of SEL){const e=$(id);if(!e||!e.options.length)continue;e.value=pk([...e.options].map(o=>o.value))}
   for(const id of CB){const e=$(id);if(e)e.checked=R()<.5}
   $('endl').checked=R()<.04;
   if($('dur').value==='60'&&R()<.5)$('dur').value='30';   // Laufzeit des Tests
   // Toys/Stellungen: meist einige, manchmal genau eins, selten keins
   const box=(pre,n)=>{const m=R();for(let i=0;i<n;i++){const e=$(pre+i);if(e)e.checked=m<.08?false:m<.3?false:R()<.5}if(m>=.08&&m<.3){const e=$(pre+Math.floor(R()*n));if(e)e.checked=true}};
   box('m',TM.length);box('c',TC.length);box('q',PCAT.length);
   for(let i=0;i<10;i++){const e=$('p'+i);if(e)e.checked=R()<.8}
   const num=(id,v)=>{const e=$(id);if(e)e.value=v};
   num('entry',pk(['0','0','1.5','2.5','4']));
   num('gtfc',R()<.6?'':String(pk([6,8,10,12,14])));
   num('gsp',R()<.6?'':String(pk([60,90,120,160,200])));
   num('ghbc',R()<.7?'':String(pk([3,5,8])));
   num('hc140c',R()<.7?'':String(pk([2,4,6])));
   num('lb120',R()<.6?'':String(pk([10,30,60,120,300])));
   num('lb180',R()<.6?'':String(pk([10,20,30,90,240])));
   num('spot',R()<.6?'':String(pk([3,5,7.5,10])));num('spoth',R()<.5?'':String(pk([1,2,4.9,8])));
   try{cmSync()}catch(e){}
   {const e=$('abl');if(e)e.value=R()<.5?'n':'b'}   // Ablauf natuerlich (G111)
   // Grenzen testen (G110): in ca. 35 % der Laeufe an, mit zufaelligem Toy, Hard-Limits und gemerkten Toy-Limits
   {const g=$('arc');if(g){const on=R()<.2;if(on)g.value='g';else if(g.value==='g')g.value='k';if(on){const gs=$('gtToy');gs.selectedIndex=Math.floor(R()*gs.options.length);
     for(const id of ['gtPT','gtST','gtPH','gtSH','gtPS','gtSS']){const e=$(id);if(e)e.value=pk([...e.options].map(o=>o.value))}   // v7.43: Plus/Schritte
     try{localStorage.setItem('gt_lim_v1',R()<.4?JSON.stringify({[gs.value]:{sp:pk([60,90,120]),tuC:pk([5,7,9]),hbC:pk([3,5,7]),f:{tu:pk([0,1,2])}}}):'{}')}catch(e){}
     num('gtfc',R()<.3?'':String(pk([6,8,10]))); num('gsp',R()<.3?'':String(pk([60,90,120,180,220]))); num('ghbc',R()<.3?'':String(pk([3,5,8])));try{cmSync()}catch(e){}}}}
   const ruth=R()<.15,seed=1+Math.floor(R()*1e6);
   const m=R();
   if(m<.1){mode='mistress';$('mmode').value=R()<.3?'g':'n';mistress()}
   else if(m>=.2&&m<.3&&typeof buildPlan==='function'){mode='plan';   // v7.30 Session-Plan: zufaellige, auch unsinnige Werte
     const PL=Array.from(new Set(posPool().map(p=>p[0]))),FM=SF.FORMS.map(F=>F[0]),tw=()=>pk(['','<','>'].concat(TM.map(t=>t.n))),n=1+Math.floor(R()*12),B=[];
     for(let i=0;i<n;i++){const u=R(),s=Math.round(10+R()*590);
      if(u<.45)B.push({t:'m',s,bpm:15+Math.floor(R()*226),pat:pk(PLAN.PATN),sx:-100+10*Math.floor(R()*21),d:.5+R()*40,h:.5+R()*40,pos:R()<.5?'':pk(PL),tx:''});
      else if(u<.65)B.push({t:'f',s,form:pk(FM),bpm:15+Math.floor(R()*226),d:.5+R()*40,h:.5+R()*40,ha:1+Math.floor(R()*5),pos:R()<.6?'':pk(PL),tx:''});
      else if(u<.77)B.push({t:'r',s,art:pk(['t','n','k','g','u','i','c','h']),bpm:10+Math.floor(R()*111),toy:R()<.3?'':pk(TC.map(t=>t.n)),tx:'',rd:R()<.6?pk(['k','q','h','d','m']):'',rh:R()<.6?pk(['s','m','l']):''});
      else if(u<.83)B.push({t:'h',s:5+Math.floor(R()*60),tx:''});
      else if(u<.92)B.push({t:'w',toy:tw()});else B.push({t:'p',s,tx:''})}
     if(R()<.5&&B.length>1){const a=Math.floor(R()*B.length),e=a+1+Math.floor(R()*(B.length-a));const body=B.slice(a,e).filter(x=>x.t!=='w');if(body.length){const n=R()<.3?0:2+Math.floor(R()*4);B.splice(a,e-a,{t:'ls',n},...body,{t:'le'});if(n===0)B.length=B.indexOf(B.find(x=>x.t==='le'))+1}}
     const P=PLAN.norm({n:'Fuzz',t:tw(),e:R()<.4?1:0,hv:pk(['c','n','m','p']),b:B});const RR=planResolve(P);
     {const mt=new Set([RR.P2.t]);RR.P2.b.forEach(x=>{if(x.t==='w')mt.add(x.toy)});const fr=TC.filter(t=>!mt.has(t.n));RR.P2.b.forEach(x=>{if(x.t==='r'&&mt.has(x.toy)){if(fr.length)x.toy=fr[0].n;else{x.t='p';delete x.toy}}})}
     window.__gtS=(window.__gtS||0);window.__plN=(window.__plN||0)+1;PLANRUN={p:RR.P2,sur:R()<.5};try{start(false,seed,true)}finally{PLANRUN=null}}
   else if(m<.2){mode='profil';const e=$('prof');if(e&&e.options.length){e.value=pk([...e.options].map(o=>o.value));profLoad()}start(ruth,seed,true)}
   else start(ruth,seed,true);
   Object.assign(info,{kund:$('kund').value,kdur:$('kdur').value,nq:PCAT.filter((p,i)=>{const e=$('q'+i);return e&&e.checked}).length,nm:TM.filter((t,i)=>$('m'+i).checked).length,mode,arc:$('arc').value,hart:$('hart').value,dur:$('dur').value,endl:$('endl').checked,entry:$('entry').value,ruth});
   if(!blocks||!blocks.length){res.push(Object.assign(info,{r:'LEER',m:'keine Blöcke'}));continue}
   const tag=(r,msg,b)=>res.push(Object.assign({},info,{r,m:msg+(b?' | '+(b.label||b.tier||b.type):'')}));
   // v7.47 R15: Knoepfe „Mehr“/„Länger“/„Zu hart“ zufaellig druecken (nicht bei Grenzen testen); danach gelten alle Regeln weiter
   info.ml='';if(typeof mehr==='function'&&$('arc').value!=='g'&&R()<.4){const run0=running,pr0=prepping,en0=ended,rs0=resting;running=true;prepping=false;ended=false;resting=false;
    const K=()=>JSON.stringify(blocks.filter(b=>b.tier!=='Anlauf').slice(0).map(b=>[b.type,b.tier,b.tgt?b.tgt.rs:b.bpm,b.pat,b.label||'',b.sfHa||0]));
    try{let i=Math.floor(R()*blocks.length);for(let k=0;k<6&&i<blocks.length;k++){idx=i;try{load()}catch(e){}st.mehrLock=0;const u=R();
      if(u<.4){const kb=JSON.stringify(blocks.slice(idx).filter(b=>b.tier!=='Anlauf').map(b=>[b.type,b.tier,b.tgt?b.tgt.rs:b.bpm,b.pat,b.label||'',b.sfHa||0]));const n0=(st.mehrSt||[]).length;mehr();info.ml+='M';
        if(R()<.5&&(st.mehrSt||[]).length>n0){zuHart();info.ml+='Z';const ka=JSON.stringify(blocks.slice(idx).filter(b=>b.tier!=='Anlauf').map(b=>[b.type,b.tier,b.tgt?b.tgt.rs:b.bpm,b.pat,b.label||'',b.sfHa||0]));if(ka!==kb)tag('R15','Zu hart nach Mehr stellt nicht exakt wieder her',blocks[idx])}}
      else if(u<.8){laenger();info.ml+='L'}else{zuHart();info.ml+='Z'}
      i+=1+Math.floor(R()*4)}}catch(e){tag('R15','Crash '+String(e).slice(0,120),null)}
    blocks.forEach(b=>{if((b.xL||0)>3)tag('R15','mehr als 3x verlängert',b);if(b.type==='go'&&b.rs!==undefined&&b.bpm>240)tag('R15','BPM > 240',b);
     if(b.type==='go'&&b.rs!==undefined&&!b.prost){const LRx=runLim||lim,CPx=PG(b.pos),pc=CPx&&CPx[3].fix?95:(CPx&&CPx[3].wack?110:999),tt=TM.find(t=>t.n===b.toy),bm=Math.max(b.bpm||0,(b.tgt&&b.tgt.rs)||0);if((b.ml1||0)&&0){}
      if(LRx.sp&&bm>LRx.sp&&!(b.gt&&b.gt.k==='sp')&&!b.plan)tag('R15','BPM '+bm+' > Grenze '+LRx.sp,b)}});
    running=run0;prepping=pr0;ended=en0;resting=rs0;idx=0}
   // --- Regeln wie check_generator.py ---
   const U=2.45,LR=runLim||lim,uM=uMax(),L120=lbMax(120),L180=lbMax(180),E=Math.max(0,cmNum('entry')||0)*10;
   const mt=new Set(blocks.filter(b=>b.type==='go'&&b.toy).map(b=>b.toy));let inFin=false;
   blocks.forEach((b,i)=>{
    if(/^Finale/.test(b.label||''))inFin=true;
    if(info.ml&&(b.anl||b.st)){if(b.tgt){const U2=2.45,E2=Math.max(0,cmNum('entry')||0)*10,dI=b.tgt.rt*U2-E2,hM=b.tgt.rh*U2;if(b.tgt.rs>=80&&!b.prost&&!b.pv&&E2>0&&dI-hM<17)tag('R15','Ziel nur '+((dI-hM)/10).toFixed(1)+' cm drin',b)}return}   /* geladener Block: rt/rh sind Hochfahr-Schritte, Ziel steht in tgt */
    if(b.type==='go'&&b.rt!==undefined){
     const bm=Math.max(b.bpm||0,...((b.ramp||[]).map(r=>r.bpm||0)),(b.tgt&&b.tgt.rs)||0),dIn=b.rt*U-E,hMm=b.rh*U;
     if(b.rh>b.rt)tag('R1','Hub > Tiefe (Einheiten)',b);
     if(E>0&&b.bpm>0&&hMm>dIn+1)tag('R1','Hub '+hMm.toFixed(0)+' > im Körper '+dIn.toFixed(0)+' mm',b);
     if(b.rt>uM)tag('R2','M5-Tiefe '+b.rt+' > Weg '+uM,b);
     if(LR.tu&&b.rt>LR.tu&&!(b.gt&&b.gt.k==='tu'))tag('R2','Tiefe '+b.rt+' > Grenze '+LR.tu,b);
     const toy=TM.find(t=>t.n===b.toy);
     if(toy&&!b.prost&&dIn>toy.cap*10+3)tag('R2','im Körper '+(dIn/10).toFixed(1)+' > Toy '+toy.cap,b);
     {const Lx=bm>180?Math.min(L120,L180):L120;if(bm>120&&b.dur>Lx*(b.lbX||1)&&!b.plan&&b.ltK!=='sp')tag('R3',bm+' BPM '+b.dur+' s > '+Lx,b)}
     if(bm>0&&!b.prost){const V=hubVfor(b)*1000,v=hMm*bm/30;if(v>V*1.06+5)tag('R4',v.toFixed(0)+' > '+V.toFixed(0)+' mm/s',b)}
     if(bm>=80&&!b.prost&&!b.pv&&E>0&&dIn-hMm<17)tag('R5','nur '+((dIn-hMm)/10).toFixed(1)+' cm drin',b);
     if(['Standard','Intensiv','Peak'].includes(b.tier)&&!b.plan&&!b.ham&&!b.gt&&!b.ltK&&!b.prost&&!b.pv&&!b.tgt&&b.rh<4&&!(LR.hb&&LR.hb<4)&&!(+(($('hc140')||{}).value)<4&&bm>=140)&&!((bm||0)>=200))tag('R14','Hub nur '+(b.rh*2.45/10).toFixed(1)+' cm bei '+bm+' BPM, Tiefe '+(dIn/10).toFixed(1)+' cm drin',b);   // v7.45 Mindest-Hub
     if(bm>240||(b.bpm||0)<0)tag('R6','BPM '+bm,b);
     if(LR.sp&&bm>LR.sp&&!(b.gt&&b.gt.k==='sp'))tag('R6','BPM '+bm+' > Speed max '+LR.sp,b);
     if(b.gt){const G=(typeof GT!=='undefined'&&GT)?GT:null,tc=TM.find(t=>t.n===b.toy);if(G){const k=b.gt.k,v=k==='sp'?bm:(k==='tu'?b.rt:b.rh);if(v>G.soft[k]+G.plus[k])tag('R13','Test '+k+' '+v+' > Soft+Plus '+(G.soft[k]+G.plus[k]),b);if(!G.plus[k])tag('R13','Test '+k+' obwohl nicht gewaehlt',b);if(bm>240)tag('R13','Test BPM > 240',b);}if(b.gt.k==='sp'&&bm<=LR.sp)tag('R13','Speed-Test nicht ueber Soft-Limit',b);if(b.ltK==='sp'?b.dur!==60:((b.dur<25&&bm<=120)||b.dur>40))tag('R13','Testdauer '+b.dur,b);if(b.ltK==='sp'&&b.ramp&&b.ramp.some((r,i,A)=>i&&Math.abs(r.bpm-A[i-1].bpm)>Math.max(20,(b.gt.to-b.gt.from)+5)))tag('R13','Speed-Rampe springt',b);if(['Burst','Extrem','Hammer','Prostata'].includes(b.tier))tag('R13','Test in hartem Block',b)}
     if(inFin&&(b.prost||b.ham||b.deepx||/^Edge/.test(b.label||'')))tag('R7','Extra im Finale',b);
    }
    if(b.type==='pause'&&b.raus){const j=blocks.findIndex((x,k)=>k>i&&x.type==='go'&&x.toy),sw=j>i&&blocks.slice(i+1,j).some(x=>x.type==='gate'&&/Toy-Wechsel/.test(x.note||'')),nx=sw?blocks.slice(0,i).reverse().find(x=>x.type==='go'&&x.toy):blocks[j];const t=nx&&TM.find(x=>x.n===nx.toy);   /* Toy, das bei RAUS drin ist: das naechste, ausser direkt danach kommt ein Toy-Wechsel */if(t&&t.nr)tag('R8','RAUS mit '+t.n+' Code '+curCode+' CTX '+JSON.stringify(blocks.slice(Math.max(0,i-3),i+4).map(x=>[x.type,x.tier||'',x.toy||'',(x.note||'').slice(0,60)])),b)}
    if(b.type==='cow'){const c=TC.find(t=>t.n===b.toy);if(c&&b.depth>c.cap+0.01)tag('R10','Cowgirl '+b.depth+' > '+c.cap,b);
     if(info.arc!=='c'&&mt.has(b.toy))tag('R9','Reit-Toy auch an der Maschine',b)}
   });
   if(!info.endl&&!info.ruth&&mode!=='mistress'&&!(info.arc==='c'&&($('kund').value!=='t'||$('kpart').checked))&&typeof total==='number'&&total>0){const T=blocks.reduce((x,b)=>x+(b.dur||0),0)+(blocks.umsX||0);
    if(T<total*0.8&&mode!=='plan')tag('R11','Plan '+(T/60).toFixed(1)+' min statt '+Math.round(total/60)+' Code '+curCode+' ALL '+JSON.stringify([...document.querySelectorAll('input[id],select[id]')].map(e=>[e.id,e.type==='checkbox'?e.checked:e.value])))}
   if(typeof GT!=='undefined'&&GT){const gt0=blocks.filter(b=>b.gt);window.__gtS=(window.__gtS||0)+1;window.__gtN=(window.__gtN||0)+gt0.length;let tt=0,lastT=-1e9;blocks.forEach(b=>{if(b.type==='go'&&b.toy&&b.toy!==GT.toy&&b.tier!=='Anlauf')tag('R13','anderes Toy '+b.toy+' statt '+GT.toy,b);if(b.type==='cow')tag('R13','Reiten im Testmodus',b);if(b.gt){const gI=(+(document.getElementById('gtI')||{}).value||4)*60,T0=b._ts!==undefined?b._ts:tt;if(T0<270)tag('R13','Test vor Minute 4:30 ('+T0+' s)',b);if(T0-lastT<gI-30+25)tag('R13','Tests zu dicht '+(T0-lastT)+' s (Abstand '+gI+')',b);lastT=T0}tt+=b.dur||0})}
   if($('arc').value==='g'&&!PLANRUN&&GT){blocks.forEach(b=>{if(b.type==='go'){if(b.pat!=='Simple Stroke')tag('R13','Grenzen testen: Muster '+b.pat,b);if(b.sf)tag('R13','Grenzen testen: Streaming-Form '+b.sf,b);if(!b.ltK&&!b.gt&&b.bpm>60)tag('R13','Grenzen testen: Grundtempo '+b.bpm,b);if(b.type==='go'&&b.toy&&GT&&b.toy!==GT.toy)tag('R13','Grenzen testen: anderes Toy',b)}if(b.type==='cow')tag('R13','Grenzen testen: Reiten',b)})}   // v7.44
   // R12: Code stellt dieselbe Session wieder her
   if(curCode&&!info.ml&&mode!=='mistress'&&mode!=='plan'&&!(typeof GT!=='undefined'&&GT)){
    info.kund=$('kund').value;info.kdur=$('kdur').value;info.tq=TM.filter((t,i)=>$('m'+i).checked).length;info.cg=$('cg').value;
    const sig=()=>JSON.stringify(blocks.map(b=>[b.type,b.tier,b.dur,b.bpm,b.rt,b.rh,b.toy,b.pos]));
    const b1=blocks.map(b=>JSON.stringify([b.type,b.tier,b.dur,b.bpm,b.rt,b.rh,b.toy,b.pos])),s1=sig(),code=curCode,g1=gather(false);$('code').value=code;startCode();const s2=sig();
    if(s1!==s2){const b2=blocks.map(b=>JSON.stringify([b.type,b.tier,b.dur,b.bpm,b.rt,b.rh,b.toy,b.pos]));let i=0;while(i<b1.length&&b1[i]===b2[i])i++;
     const g2=gather(false),dk=Object.keys(g1).filter(k=>JSON.stringify(g1[k])!==JSON.stringify(g2[k]));
     $('code').value=code;startCode();const s3=sig();
     tag('R12','Code '+code+' ergibt andere Session ab Block '+i+': '+b1[i]+' vs '+b2[i]+' | Felder anders: '+dk.join(',')+' | Wiederholung stabil: '+(s3===s2))}
   }
  }catch(e){res.push(Object.assign(info,{r:'CRASH',m:String(e&&e.stack||e).slice(0,300)}))}
 }
 return res}
"""


def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    res, errs = [], []
    print_gt = [0, 0]
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            pg = b.new_page()
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('dialog', lambda d: d.accept())
            pg.add_init_script("try{localStorage.clear()}catch(e){};window.WIZ_OFF=1")
            pg.goto(f'http://localhost:{PORT}/index.html')
            pg.wait_for_timeout(1500)
            done, step = 0, 50
            while done < N:
                k = min(step, N - done)
                res += pg.evaluate(FUZZ_JS, {'n': k, 'seed': SEED * 100003 + done})
                done += k
                pg.evaluate("()=>{try{stopSession&&stopSession()}catch(e){};try{running=false}catch(e){}}")
            print_gt = pg.evaluate("()=>[window.__gtS||0,window.__gtN||0,window.__plN||0]")
            b.close()
    finally:
        srv.terminate()
    if '--dump' in args:
        json.dump(res, open(args[args.index('--dump') + 1], 'w'), ensure_ascii=False)
    by = {}
    for v in res:
        by.setdefault(v['r'], []).append(v)
    print(f'Grenzen-testen-Sessions: {print_gt[0]}, Test-Blöcke: {print_gt[1]}, Plan-Sessions: {print_gt[2] if len(print_gt)>2 else 0}')
    print(f'{N} Zufalls-Sessions, {len(res)} Befunde, {len(errs)} Seitenfehler')
    for r in sorted(by):
        print(f'  {r}: {len(by[r])}')
        for v in by[r][:4]:
            print('     ', json.dumps(v, ensure_ascii=False)[:900])
    for e in errs[:5]:
        print('  Seitenfehler:', e[:200])
    sys.exit(1 if res or errs else 0)


if __name__ == '__main__':
    main()
