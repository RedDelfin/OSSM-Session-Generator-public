/* Strichskizzen der Stellungen (v7.52, vorher in index.html): fuer Generator und Partner-Seite. Braucht PCAT (daten.js) und die CSS-Farben --fg --mut --bd --ac.
   cgOver (Cowgirl-Zusatz) gibt es nur im Generator. */
function PG(n){if(!n)return null;let best=null;for(const p of PCAT)if((n===p[0]||n.indexOf(p[0]+',')===0)&&(!best||p[0].length>best[0].length))best=p;return best}
const SKP={
'Rückenlage, Becken auf dem Hocker, Füße am Boden':{H:[18,54],S:[29,50],P:[58,33],K:[78,38],F:[82,60],E:[38,57],W:[49,59],M:[106,28],pr:[['r',44,38,24,24]]},
'Rückenlage + Kissen, Beine hoch':{H:[16,53],S:[27,55],P:[58,49],K:[62,30],F:[76,22],E:[40,57],W:[50,58],M:[104,46],pr:[['r',46,51,24,9]]},
'Rückenlage + Kissen, Kniekehlen mit den Händen gehalten':{H:[16,53],S:[27,55],P:[58,49],K:[54,28],F:[70,16],E:[38,44],W:[52,31],M:[104,46],pr:[['r',46,51,24,9]]},
'Rückenlage, Beine angestellt':{H:[16,55],S:[27,57],P:[58,57],K:[72,42],F:[84,61],E:[40,60],W:[50,60],M:[104,52]},
'Rückenlage + Kissen, Beine weit gespreizt':{H:[16,53],S:[27,55],P:[58,49],K:[66,32],F:[82,26],K2:[62,40],F2:[76,46],E:[40,57],W:[50,58],M:[104,46],pr:[['r',46,51,24,9]]},
'Rückenlage + Kissen, Beine zusammen angezogen (eng)':{H:[16,53],S:[27,55],P:[58,49],K:[52,34],F:[62,40],E:[40,57],W:[50,58],M:[104,46],pr:[['r',46,51,24,9]]},
'Rückenlage + festes Kissen, Beine gestreckt nach oben':{H:[16,53],S:[27,55],P:[58,45],K:[60,28],F:[62,10],E:[40,57],W:[50,58],M:[104,44],pr:[['r',44,47,28,14]]},
'Mating Press (Tiefe ≤12, Hub kurz)':{H:[16,54],S:[27,55],P:[58,50],K:[38,40],F:[26,30],E:[34,48],W:[30,38],M:[104,46],pr:[['r',48,52,20,8]]},
'Seitlage, Knie zur Brust':{H:[14,52],S:[26,55],P:[58,55],K:[50,42],F:[64,40],E:[34,48],W:[42,44],M:[100,38]},
'Löffelchen (Seitlage, oberes Bein angewinkelt)':{H:[14,52],S:[26,55],P:[58,55],K:[66,44],F:[64,58],K2:[74,57],F2:[90,58],E:[30,46],W:[36,40],M:[100,38]},
'Seitlage, oberes Bein hochgehalten':{H:[14,52],S:[26,55],P:[58,55],K:[66,36],F:[74,18],K2:[74,57],F2:[90,58],E:[44,44],W:[64,36],M:[100,44]},
'Prone, Kissen unter Becken':{H:[14,54],S:[26,57],P:[56,51],K:[72,57],F:[90,57],E:[16,60],W:[6,60],M:[100,40],pr:[['r',44,53,24,8]]},
'Bauchlage flach, Beine geschlossen (eng)':{H:[14,55],S:[26,58],P:[56,58],K:[72,59],F:[90,59],E:[16,61],W:[6,61],M:[100,48]},
'Froschhaltung':{H:[14,55],S:[26,58],P:[56,57],K:[70,50],F:[60,58],E:[16,61],W:[6,61],M:[100,48]},
'Frosch kniend: Knie weit auseinander, Po tief, Oberkörper flach':{H:[16,55],S:[28,55],P:[66,44],K:[52,58],F:[74,60],E:[16,59],W:[6,59],M:[104,34]},
'Vierfüßler':{H:[20,24],S:[32,30],P:[64,30],K:[64,58],F:[84,60],E:[32,44],W:[32,59],M:[104,26]},
'Doggy, Kopf unten':{H:[22,52],S:[34,46],P:[64,30],K:[64,58],F:[84,60],E:[28,54],W:[20,59],M:[104,24]},
'Doggy, Hohlkreuz, Kopf hoch':{H:[22,16],S:[32,28],C:[48,36],P:[64,28],K:[64,58],F:[84,60],E:[32,44],W:[32,59],M:[104,24]},
'Kniend, Oberkörper aufliegend':{H:[18,44],S:[30,46],P:[64,32],K:[64,58],F:[84,60],E:[24,54],W:[16,59],M:[104,26],pr:[['r',14,49,30,10]]},
'Face down, Schultern am Boden, Arme flach neben den Knien':{H:[20,56],S:[32,57],P:[62,30],K:[62,58],F:[82,60],E:[46,59],W:[58,59],M:[102,22]},
'Knie-Brust':{H:[32,54],S:[42,52],P:[64,34],K:[58,58],F:[78,60],E:[30,58],W:[18,59],M:[104,28]},
'Küchenzeile: Oberkörper aufgelegt, Beine breit':{H:[20,19],S:[34,22],P:[62,30],K:[62,46],F:[58,62],K2:[70,46],F2:[78,62],E:[24,24],W:[14,24],M:[104,28],pr:[['r',2,25,40,37]]},
'Küchenzeile: Oberkörper aufgelegt, Beine zusammen':{H:[20,19],S:[34,22],P:[62,30],K:[64,46],F:[66,62],E:[24,24],W:[14,24],M:[104,28],pr:[['r',2,25,40,37]]},
'Küchenzeile: stehend gebeugt, Hände abgestützt':{H:[38,8],S:[46,16],P:[66,32],K:[66,47],F:[66,62],E:[42,20],W:[36,24],M:[104,30],pr:[['r',2,25,40,37]]},
'Über Stuhllehne gebeugt':{H:[26,30],S:[38,22],P:[58,28],K:[56,41],F:[70,41],E:[34,34],W:[30,42],M:[104,26],pr:[['r',36,42,34,4],['l',36,10,36,62],['l',42,46,42,62],['l',68,46,68,62]]},
'Verkehrt auf dem Stuhl, Po über der Sitzkante':{H:[32,10],S:[40,18],P:[66,40],K:[56,50],F:[56,62],E:[38,24],W:[34,20],M:[104,48],pr:[['r',36,42,30,4],['l',36,16,36,62],['l',42,46,42,62],['l',64,46,64,62]]},
'Stehend, leicht vorgebeugt, Hände an der Wand':{H:[24,10],S:[32,17],P:[56,32],K:[58,47],F:[60,62],E:[20,18],W:[8,16],M:[100,32],pr:[['r',2,0,4,62]]},
'Vierfüßler, Oberkörper auf dem Hocker abgelegt':{H:[18,38],S:[30,38],P:[64,30],K:[64,58],F:[84,60],E:[24,48],W:[22,59],M:[104,26],pr:[['r',12,41,26,18]]},
'Kniend, Bauch über dem Hocker, Hände am Boden':{H:[20,55],S:[32,50],C:[52,36],P:[68,34],K:[68,58],F:[88,60],E:[28,56],W:[22,59],M:[106,28],pr:[['r',42,39,24,20]]},
'Küchenzeile: kniend aufrecht, Hände an der Küchenzeile':{H:[50,6],S:[56,15],P:[64,36],K:[64,58],F:[84,60],E:[48,22],W:[40,27],M:[104,42],pr:[['r',2,25,40,37]]},
'Cowgirl zurück':{H:[74,14],S:[70,23],P:[60,46],K:[46,52],F:[60,60],E:[76,40],W:[80,58],toy:1,pr:[['r',40,57,40,5]]},
'Cowgirl':{H:[60,8],S:[60,18],P:[60,40],K:[76,56],F:[50,58],E:[66,28],W:[73,38],toy:1,pr:[['r',40,57,40,5]]},
'Cowgirl vorgebeugt':{H:[86,20],S:[76,26],P:[58,42],K:[74,56],F:[48,58],E:[84,40],W:[90,56],toy:1,pr:[['r',40,57,40,5]]},
'Cowgirl Hocke':{H:[62,10],S:[60,20],P:[58,46],K:[78,36],F:[72,58],E:[70,30],W:[78,36],toy:1,pr:[['r',40,57,40,5]]},
'Cowgirl sitzend':{H:[59,6],S:[58,16],P:[58,36],K:[76,40],F:[76,58],E:[64,26],W:[72,36],toy:1,ty:44,pr:[['r',40,44,40,4],['l',44,48,44,61],['l',76,48,76,61]]},
'Cowgirl umgedreht':{H:[60,8],S:[60,18],P:[60,40],K:[44,56],F:[70,58],E:[54,28],W:[47,38],toy:1,pr:[['r',40,57,40,5]]}};
function skSVG(n,w,b){
 const k=n&&(/^Cowgirl/.test(n)?(/zurückgelehnt/.test(n)?'Cowgirl zurück':/vorgebeugt/.test(n)?'Cowgirl vorgebeugt':/sitzend/.test(n)?'Cowgirl sitzend':/in der Hocke/.test(n)?'Cowgirl Hocke':/umgedreht/.test(n)?'Cowgirl umgedreht':'Cowgirl'):(PG(n)||[])[0]);const d=SKP[k];if(!d)return '';
 const L=(a,b)=>'<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'"/>';
 const pr=(d.pr||[]).map(p=>p[0]==='r'?'<rect x="'+p[1]+'" y="'+p[2]+'" width="'+p[3]+'" height="'+p[4]+'" rx="2"/>':'<line x1="'+p[1]+'" y1="'+p[2]+'" x2="'+p[3]+'" y2="'+p[4]+'"/>').join('');
 let bd=(d.C?L(d.S,d.C)+L(d.C,d.P):L(d.S,d.P))+L(d.S,d.H)+L(d.P,d.K)+L(d.K,d.F)+(d.K2?L(d.P,d.K2)+L(d.K2,d.F2):'')+(d.E?L(d.S,d.E)+L(d.E,d.W):L(d.S,d.W));
 let mc='';if(d.M){const dx=d.P[0]-d.M[0],dy=d.P[1]-d.M[1],l=Math.hypot(dx,dy)||1,e=[d.P[0]-dx/l*5,d.P[1]-dy/l*5];mc='<g stroke="var(--ac)" stroke-width="2.5" stroke-linecap="round" fill="var(--ac)"><rect x="'+(d.M[0]-2)+'" y="'+(d.M[1]-4)+'" width="12" height="8" rx="2"/>'+L(d.M,e)+'</g>'}
 if(d.toy)mc='<g stroke="var(--ac)" stroke-width="3" stroke-linecap="round">'+L([d.P[0],d.ty||57],[d.P[0],d.P[1]+3])+'</g>';
 return '<svg viewBox="0 0 120 64" width="'+w+'" height="'+Math.round(w*64/120)+'" role="img" aria-label="Skizze: '+k+'" style="flex:none">'+(b&&b.type==='cow'&&d.toy?cgOver(b):'')+'<line x1="0" y1="62.5" x2="120" y2="62.5" stroke="var(--bd)" stroke-width="1"/><g fill="var(--bd)" stroke="var(--mut)" stroke-width="1">'+pr+'</g><g stroke="var(--fg)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none">'+bd+'</g><circle cx="'+d.H[0]+'" cy="'+d.H[1]+'" r="5" fill="var(--fg)"/>'+mc+'</svg>';
}
