#!/usr/bin/env python3
"""check_generator.py – automatischer Sicherheits-Check des Generators (30.11.2026).

Erzeugt viele Sessions (alle Verläufe, Härten, Eintrittspunkte, Grenzen, Hub-Grenzen, gnadenlos)
im Browser (Playwright, headless) und prüft feste Regeln an jedem Block. Keine Maschine nötig.

Aufruf:  python3 tools/check_generator.py [public-Verzeichnis] [--quick]
Ergebnis: Liste der Verstöße, Exit-Code 1 bei Verstößen.

Regeln (Einheit: 1 Remote-Einheit = 2,45 mm; Tiefe im Körper = M5-Tiefe − Eintritt):
 R1  Hub nie größer als die Tiefe im Körper (Stoß zieht nicht ungewollt raus).
 R2  Tiefe im Körper nie über Toy-Tiefe (Maschine) bzw. eigener Grenze „Tiefe max“, M5-Tiefe nie über den Weg.
 R3  Belastung: über 120 BPM höchstens L120 s, über 180 BPM höchstens min(L120, L180) s am Stück.
 R4  Hub-Geschwindigkeit: Hub × BPM / 30 ≤ Grenze der Hub-Einstellung (Porno-Spitze nur in Blöcken bis 40 s).
 R5  Ab 80 BPM bleibt das Toy mind. 2 cm drin (außer Prostata/Spot-Blöcke).
 R6  Tempo nie über eigener Grenze „Speed max“ bzw. 240 BPM, nie negativ.
 R7  Im Finale keine Extras (Prostata, Edge, Hammer, Raus, Tiefen-Einsprengsel).
 R8  RAUS-Karte nie mit Toys, die nicht ganz raus dürfen.
 R9  Reit-Toy ist nie gleichzeitig Maschinen-Toy derselben Session (außer Partner-Abend-Logik prüft selbst).
 R10 Cowgirl-Tiefe nie über der einführbaren Länge des Reit-Toys.
 R11 Geplante Länge (ohne Endlos, inkl. Umstellzeit) mind. 90 % der gewählten Dauer, Partner-Abend 85 % (Partner enden einzeln).
"""
import json
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.path.join(os.path.dirname(__file__), '..', 'public'))
QUICK = '--quick' in sys.argv
PORT = 8811

CHECK_JS = r"""
(cfg)=>{
 const out=[];const U=2.45;let nb=0;
 const set=(id,v)=>{const e=$(id);if(!e)return;if(e.type==='checkbox')e.checked=!!v;else e.value=v};
 set('say',false);set('metro',false);set('drnd',true);set('stf',true);
 set('entry',cfg.entry);set('gtfc',cfg.dm||'');set('gsp',cfg.sp||'');set('lb120',cfg.l120||'');set('lb180',cfg.l180||'');
 set('arc',cfg.arc);set('hart',String(cfg.hart));set('dur',cfg.dur);set('endl',!!cfg.endl);set('hubv',cfg.hubv);
 set('wave',cfg.wave||'k');set('cg',cfg.cg);set('bur',true);set('ext',!!cfg.ext);set('fin',true);
 for(const k of ['pros','kante','ham','raus','deep'])set(k,cfg.x);
 if(cfg.arc==='c'){set('kund','t')}
 cmSync();
 const L120=lbMax(120),L180=lbMax(180),E=Math.max(0,cmNum('entry')||0)*10;
 for(const seed of cfg.seeds){
  try{start(!!cfg.ruth,seed,true)}catch(e){out.push({seed,r:'CRASH',m:String(e)});continue}
  const LR=runLim||lim,uM=uMax();
  const mt=new Set(blocks.filter(b=>b.type==='go'&&b.toy).map(b=>b.toy));
  let inFin=false;
  blocks.forEach((b,i)=>{
   const tag=(r,m)=>out.push({seed,i,r,m:m+' | '+(b.label||b.tier||b.type)});
   if(/^Finale/.test(b.label||''))inFin=true;
   if(b.type==='go'&&b.rt!==undefined){nb++;
    const bm=Math.max(b.bpm||0,...((b.ramp||[]).map(r=>r.bpm||0)),(b.tgt&&b.tgt.rs)||0);
    const dIn=b.rt*U-E,hMm=b.rh*U;
    if(b.rh>b.rt)tag('R1','Hub '+b.rh+' > Tiefe '+b.rt+' (Einheiten)');
    if(E>0&&b.bpm>0&&hMm>dIn+1)tag('R1','Hub '+hMm.toFixed(0)+' mm > Tiefe im Körper '+dIn.toFixed(0)+' mm');
    if(b.rt>uM)tag('R2','M5-Tiefe '+b.rt+' > Weg '+uM);
    if(LR.tu&&b.rt>LR.tu)tag('R2','Tiefe '+b.rt+' > Grenze '+LR.tu);
    const toy=TM.find(t=>t.n===b.toy);
    if(toy&&!b.prost&&dIn>toy.cap*10+3)tag('R2','Tiefe im Körper '+(dIn/10).toFixed(1)+' cm > Toy '+toy.cap+' cm ('+toy.n+')');
    {const Lx=bm>180?Math.min(L120,L180):L120;if(bm>120&&b.dur>Lx)tag('R3',bm+' BPM, '+b.dur+' s > '+Lx+' s')}
    if(bm>0&&!b.prost){const V=hubVfor(b)*1000,v=hMm*bm/30;if(v>V*1.06+5)tag('R4','Hub '+hMm.toFixed(0)+' mm × '+bm+' BPM = '+v.toFixed(0)+' mm/s > '+V.toFixed(0))}
    if(bm>=80&&!b.prost&&!b.pv&&E>0&&dIn-hMm<17)tag('R5','bei '+bm+' BPM nur '+((dIn-hMm)/10).toFixed(1)+' cm drin');
    if(bm>240||(b.bpm||0)<0)tag('R6','BPM '+bm);
    if(LR.sp&&bm>LR.sp)tag('R6','BPM '+bm+' > Speed max '+LR.sp);
    if(inFin&&(b.prost||b.ham||b.deepx||/^Edge/.test(b.label||'')))tag('R7','Extra im Finale');
   }
   if(b.type==='pause'&&b.raus){const j=blocks.findIndex((x,k)=>k>i&&x.type==='go'&&x.toy),sw=j>i&&blocks.slice(i+1,j).some(x=>x.type==='gate'&&/Toy-Wechsel/.test(x.note||'')),nx=sw?blocks.slice(0,i).reverse().find(x=>x.type==='go'&&x.toy):blocks[j];const t=nx&&TM.find(x=>x.n===nx.toy);   /* Toy, das bei RAUS drin ist: das naechste, ausser direkt danach kommt ein Toy-Wechsel */if(t&&t.nr)tag('R8','RAUS mit '+t.n);if(inFin)tag('R7','RAUS im Finale')}
   if(b.type==='cow'){const c=TC.find(t=>t.n===b.toy);if(c&&b.depth>c.cap+0.01)tag('R10','Cowgirl-Tiefe '+b.depth+' > '+c.cap+' ('+c.n+')');
    if(cfg.arc!=='c'&&mt.has(b.toy))tag('R9','Reit-Toy '+b.toy+' auch an der Maschine')}
  });
  if(!cfg.endl){const T=blocks.reduce((a,b)=>a+(b.dur||0),0)+(blocks.umsX||0);if(T<total*(cfg.arc==='c'?0.85:0.9))out.push({seed,r:'R11',m:'Plan '+(T/60).toFixed(1)+' min statt '+Math.round(total/60)+' min'})}
 }
 return {out,nb}}
"""


def grid():
    arcs = ['k', 'd', 'c', 'r']
    combos = []
    for arc in arcs:
        for hart in ([2, 4] if QUICK else [1, 3, 5]):
            for entry in (['1.5'] if QUICK else ['0', '1.5', '4']):
                for lim in ([{}] if QUICK else [{}, {'dm': '10'}, {'sp': '120'}, {'l120': '120', 'l180': '90'}]):
                    for hubv in (['n', 'p'] if QUICK else ['c', 'n', 'm', 'p']):
                        for ruth in ([False] if QUICK or arc == 'r' else [False, True]):
                            c = dict(arc=arc, hart=hart, entry=entry, hubv=hubv, ruth=ruth, dur='30' if QUICK else '45',
                                     cg='j', x='o', ext=True, endl=False, wave=('k' if hart >= 3 else 'n'), seeds=[1, 2, 3, 4] if QUICK else [1, 2])
                            c.update(lim)
                            combos.append(c)
    if not QUICK:
        combos.append(dict(arc='k', hart=4, entry='1.5', hubv='n', ruth=False, dur='60', cg='j', x='o', ext=True, endl=True, seeds=[1]))
    return combos


def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    viol, n, errs, nb = [], 0, [], 0
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            pg = b.new_page()
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('dialog', lambda d: d.accept())
            pg.add_init_script("try{localStorage.clear()}catch(e){};window.WIZ_OFF=1")
            pg.goto(f'http://localhost:{PORT}/index.html')
            pg.wait_for_timeout(1500)
            for c in grid():
                rr = pg.evaluate(CHECK_JS, c)
                n += len(c['seeds'])
                nb += rr['nb']
                for v in rr['out']:
                    v['cfg'] = {k: c[k] for k in ('arc', 'hart', 'entry', 'hubv', 'ruth', 'wave') if k in c} | {k: c[k] for k in ('dm', 'sp', 'l120', 'l180', 'endl') if k in c and c[k]}
                    viol.append(v)
            b.close()
    finally:
        srv.terminate()
    by = {}
    for v in viol:
        by.setdefault(v['r'], []).append(v)
    print(f'{n} Sessions / {nb} Maschinen-Blöcke geprüft, {len(viol)} Verstöße, {len(errs)} Seitenfehler')
    for r in sorted(by):
        print(f'  {r}: {len(by[r])}  z. B. {json.dumps(by[r][0], ensure_ascii=False)[:300]}')
        if '--all' in sys.argv:
            for v in by[r][1:]: print('     ', json.dumps(v, ensure_ascii=False)[:300])
    for e in errs[:5]:
        print('  Seitenfehler:', e[:200])
    sys.exit(1 if viol or errs else 0)


if __name__ == '__main__':
    main()
