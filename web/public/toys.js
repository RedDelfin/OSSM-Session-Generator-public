/* toys.js (v7.54): EINE Toy-Liste fuer Generator, Planer und Partner-Seite. Liest /toys.json synchron VOR daten.js (gleiches Format wie die oeffentliche Version).
   Datei weg oder kaputt -> letzte gute Fassung aus dem Browser, sonst die eingebaute Liste in daten.js. Werte werden geprueft (Namen ohne < >, Laengen 3..40 cm).
   window.TOYS_EXT = {tm,tc,hash,info}; window.TOYS = {info,mass,lang,zeile,uebersicht,parse,auf,neu,gen,copy}. */
(function(){
 const num=v=>{if(typeof v==='number')return v;const a=String(v||'').replace(/,/g,'.').match(/\d+(\.\d+)?/g);return a?Math.max(...a.map(Number)):NaN};
 const txt=(v,n)=>String(v===undefined||v===null?'':v).replace(/[<>&"\u0000-\u001f]/g,'').trim().slice(0,n),de=v=>String(v).replace(/(\d)\.(\d)/g,'$1,$2');
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function parse(d){const L=Array.isArray(d&&d.toys)?d.toys.slice(0,60):[],tm=[],tc=[],info={},da=new Set();
  for(const t of L){const n=txt(t&&t.name,40),ein=num(t&&t.einfuehrbar),kr=num(t&&t.bisKranz),dm=num(t&&t.durchmesser),gr=num(t&&t.groesse);
   if(!n||da.has(n)||!(ein>=3&&ein<=40))continue;const big=t.gross?1:0,on=(t.aktiv!==false&&!big)?1:0,rk=gr>0?gr:(dm>0?dm*dm:16)*ein,M=t.typ==='maschine'||t.typ==='beide',R=t.typ==='reiten'||t.typ==='beide';if(!M&&!R)continue;da.add(n);
   const lg=num(t.laenge);info[n]={dm:dm>0&&dm<=20?de(txt(t.durchmesser,12)):'',mx:dm>0&&dm<=20?dm:0,l:lg>0&&lg<=60?lg:0,ein,x:txt(t.info,90),M,R,rk};
   if(M){let cap=Math.round(num(t.maxTiefe)>0?num(t.maxTiefe):ein-(kr>0?kr:0));cap=Math.max(3,Math.min(40,Math.floor(ein),cap));
    const o={n,cap,on,rk};if(big)o.big=1;if(t.spot||t.prostata)o.spot=1;if(t.prostata)o.pspot=1;if(t.komplettRaus===false)o.nr=1;if(num(t.maxBpm)>0)o.maxb=num(t.maxBpm);tm.push(o);info[n].cap=cap}
   if(R)tc.push({n,cap:Math.round(Math.min(40,ein)),on,big})}
  if(!tm.length||!tc.length)return null;
  if(tm.length>1){let k=0;tm.forEach((t,i)=>{if(t.rk<tm[k].rk)k=i});tm[k].small=1}
  let h=0;const sig=JSON.stringify([tm.map(t=>[t.n,t.cap]),tc.map(t=>[t.n,t.cap])]);for(let i=0;i<sig.length;i++)h=(h*31+sig.charCodeAt(i))>>>0;h=h.toString(36).toUpperCase().slice(-4);
  /* alteCodes = Pruefsumme der Liste von vor toys.json: solange sie unveraendert ist, bleiben alte Session-Codes ohne ~Pruefsumme gueltig */
  return{tm,tc,info,hash:d.alteCodes&&h===d.alteCodes?'':h,h}}
 let E=null;
 try{const x=new XMLHttpRequest();x.open('GET','/toys.json',false);x.send(null);if(x.status===200){E=parse(JSON.parse(x.responseText));if(E)try{localStorage.setItem('toys_json',x.responseText)}catch(e){}}}catch(e){}
 if(!E)try{const s=localStorage.getItem('toys_json');if(s)E=parse(JSON.parse(s))}catch(e){}
 if(E)window.TOYS_EXT=E;
 const info=n=>E&&Object.prototype.hasOwnProperty.call(E.info,n)?E.info[n]:null;
 /* kurz fuers Auswahlmenue: „Ø 4,1 · 13 cm tief“; r = Reiten (einfuehrbare Laenge) */
 function mass(n,r){const i=info(n);if(!i)return '';const t=r?i.ein:i.cap;return[i.dm?'Ø '+i.dm:'',t?de(t)+' cm '+(r?'einführbar':'tief'):''].filter(Boolean).join(' · ')}
 function lang(n,r){const i=info(n);if(!i)return '';const t=r?i.ein:i.cap;return[i.dm?'Ø '+i.dm+' cm':'',i.l?de(i.l)+' cm lang':'',t?(r?de(t)+' cm einführbar':'an der Maschine bis '+de(t)+' cm tief'):''].filter(Boolean).join(' · ')+(i.x?'. '+i.x:'')}
 const VG=[['Tischtennisball',4],['Golfball',4.3],['Billardkugel',5.7],['Tennisball',6.7]];
 function uebersicht(){if(!E)return '';const S=11,kr=(d,f)=>'<span style="width:'+Math.round(8.5*S)+'px;flex:none;display:flex;justify-content:center"><span style="width:'+Math.round(d*S)+'px;height:'+Math.round(d*S)+'px;border-radius:50%;background:'+f+'"></span></span>',
   z=(a,b,d,f)=>'<div style="display:flex;align-items:center;gap:10px;padding:4px 0;border-top:1px solid rgba(128,128,128,.35)">'+(d?kr(d,f):kr(0,f))+'<span style="font-size:14px"><b>'+esc(a)+'</b><br>'+esc(b)+'</span></div>',
   N=Object.keys(E.info).sort((a,b)=>E.info[a].rk-E.info[b].rk);
  const T=(t,L,r)=>L.length?'<div style="margin-top:10px"><b>'+t+'</b></div>'+L.map(n=>z(n,lang(n,r),E.info[n].mx,'#e67e22')).join(''):'';
  return '<div style="font-size:13px;opacity:.75">Kreise = Durchmesser an der dicksten Stelle, alle im gleichen Maßstab.</div>'+T('Für die Maschine',N.filter(n=>E.info[n].M))+T('Nur zum Reiten',N.filter(n=>!E.info[n].M),1)+'<div style="margin-top:10px"><b>Zum Vergleich</b></div>'+VG.map(v=>z(v[0],'Ø '+de(v[1])+' cm',v[1],'#888')).join('')}
 /* Toys bearbeiten: laedt toys.json, erzeugt die neue Datei als Text (ersetzt wird sie im Repo) */
 const F=[['name','Name','text',100],['durchmesser','Ø cm (auch 3,6–6,1)','text',46],['laenge','Länge gesamt cm','text',46],['einfuehrbar','einführbar cm','text',46],['bisKranz','bis Kopf cm','text',46],['info','kurzer Satz für den Planer','text',100]];
 let box=null,kopf={};
 function zeile(o){const d=document.createElement('div');d.className='tyz';d.style.cssText='border-top:1px solid rgba(128,128,128,.4);padding:8px 0';d.__o=o||{};
  d.innerHTML='<div style="display:flex;flex-wrap:wrap;gap:4px 8px">'+F.map(f=>'<label style="display:block;white-space:normal;font-size:13px;box-sizing:border-box;width:'+(f[3]>50?'100%':'calc(50% - 4px)')+'">'+f[1]+'<br><input type="'+f[2]+'" data-f="'+f[0]+'" style="width:100%;font-size:16px;padding:6px;box-sizing:border-box"></label>').join('')+'</div>'+
   '<select data-f="typ" aria-label="Wofür" style="font-size:16px"><option value="maschine">Maschine</option><option value="reiten">Reiten</option><option value="beide">beide</option></select> <button type="button" class="s sec" data-w>✕ entfernen</button>';
  F.forEach(f=>{const v=d.__o[f[0]];d.querySelector('[data-f='+f[0]+']').value=v===undefined?'':de(v)});if(d.__o.typ)d.querySelector('[data-f=typ]').value=d.__o.typ;
  d.querySelector('[data-w]').onclick=()=>d.remove();return d}
 function auf(el,txt){box=el;if(el.firstChild){el.innerHTML='';return}
  el.innerHTML='<div style="font-size:13px;opacity:.8">'+(txt||'Ändern, ergänzen (am besten unten) oder entfernen, dann „Datei erzeugen“ und im Repo <b>public/toys.json</b> damit ersetzen. Nach dem Neuladen gilt es überall: Generator, Planer, Partner-Seite. Einführbar = Spitze bis Halterung, bis Kopf = Spitze bis zur breitesten Stelle des Kopfs.')+'</div><div data-l></div><button type="button" class="s sec" data-n>+ Toy</button> <button type="button" class="s" data-g>Datei erzeugen</button><div data-m style="font-size:14px;margin:4px 0"></div><textarea data-t rows="6" readonly style="width:100%;display:none"></textarea><button type="button" class="s sec" data-c style="display:none">Kopieren</button>';
  const q=s=>el.querySelector(s),L=q('[data-l]');q('[data-n]').onclick=()=>L.appendChild(zeile());q('[data-g]').onclick=()=>gen(el);
  q('[data-c]').onclick=async()=>{const t=q('[data-t]');try{await navigator.clipboard.writeText(t.value);q('[data-m]').textContent='Kopiert.'}catch(e){t.select()}};
  fetch('/toys.json',{cache:'no-store'}).then(r=>r.json()).then(d=>{kopf=d;(d.toys||[]).forEach(o=>L.appendChild(zeile(o)))}).catch(()=>{q('[data-m]').textContent='toys.json ließ sich nicht laden.'})}
 function gen(el){const q=s=>el.querySelector(s),L=[],err=[];
  el.querySelectorAll('.tyz').forEach((r,i)=>{const o=Object.assign({},r.__o),g=k=>r.querySelector('[data-f='+k+']').value.trim();o.name=g('name');if(!o.name){err.push('Zeile '+(i+1)+': Name fehlt.');return}
   ['durchmesser','laenge','einfuehrbar','bisKranz'].forEach(k=>{const v=g(k);if(!v){delete o[k];return}const p=v.replace(',','.');o[k]=/^\d+(\.\d+)?$/.test(p)?+p:v});if(g('info'))o.info=g('info');else delete o.info;o.typ=g('typ');
   const e=num(o.einfuehrbar);if(!(e>=3&&e<=40))err.push(o.name+': einführbare Länge fehlt (3–40 cm).');if(num(o.bisKranz)>=e)err.push(o.name+': „bis Kopf“ muss kleiner sein als „einführbar“.');if(L.some(x=>x.name===o.name))err.push(o.name+': Name doppelt.');L.push(o)});
  if(!L.some(t=>t.typ!=='reiten')||!L.some(t=>t.typ!=='maschine'))err.push('Mindestens ein Toy für die Maschine und eins zum Reiten.');
  const t=q('[data-t]'),c=q('[data-c]'),on=!err.length;t.style.display=c.style.display=on?'':'none';q('[data-m]').textContent=on?'Fertig, aber noch nicht aktiv. Kopieren und toys.json ersetzen.':err.join(' ');
  if(on)t.value=JSON.stringify(Object.assign({},kopf,{toys:L}),null,1);return on}
 window.TOYS={info,mass,lang,uebersicht,parse,auf,gen};
})();
