/* v7.32c: Toys und Stellungen – gemeinsam fuer Generator (index.html) und Partner-Seite (partner.html, Plan-Editor). Klassisches Skript: const sind fuer beide Seiten global. Liste: toys.json ueber toys.js. */
/* v7.27: Toy-Eigenschaften statt Namen im Code: rk = Groesse (gut Bestueckter), small = kleinstes (nie gnadenlos). Oeffentliche Version: Liste aus toys.json (window.TOYS_EXT, toys.js) */
const TM=(window.TOYS_EXT&&window.TOYS_EXT.tm)||[{n:'Beispiel S',cap:9,on:1,rk:108,small:1},{n:'Beispiel M',cap:10,on:1,rk:202},{n:'Beispiel Spot',cap:10,on:0,spot:1,pspot:1,nr:1,rk:159},{n:'Beispiel L',cap:12,on:0,big:1,rk:324}];   // Ersatz, falls toys.json fehlt (Beispiele wie toys.json)
const TC=(window.TOYS_EXT&&window.TOYS_EXT.tc)||[{n:'Beispiel M',cap:14,on:1,big:0},{n:'Beispiel Reiten',cap:16,on:1,big:0}];   // cap = einfuehrbare Laenge (Reiten: alle Tiefen frei, man kontrolliert selbst)
const PCAT=[
 ['Rückenlage + Kissen, Beine hoch','b',3,{deep:1,prost:1,vr:['Becken mittel (weiches Kissen)','Becken hoch (festes Kissen)']}],
 ['Rückenlage + Kissen, Kniekehlen mit den Händen gehalten','b',2.5,{deep:1,prost:1,vr:['Becken mittel (weiches Kissen)','Becken hoch (festes Kissen)']}],
 ['Rückenlage, Beine angestellt','b',1.5,{soft:1,off:1}],   /* v7.10n: aus (ohne Kissen anal schlecht) */
 ['Rückenlage + Kissen, Beine weit gespreizt','b',1,{deep:1,vr:['Becken mittel (weiches Kissen)','Becken hoch (festes Kissen)']}],
 ['Rückenlage + Kissen, Beine zusammen angezogen (eng)','b',1,{}],
 ['Rückenlage + festes Kissen, Beine gestreckt nach oben','b',1,{deep:1,prost:1,off:1,fix:1}],
 ['Mating Press (Tiefe ≤12, Hub kurz)','b',0.7,{}],
 ['Seitlage, Knie zur Brust','b',1,{soft:1}],
 ['Löffelchen (Seitlage, oberes Bein angewinkelt)','b',1,{soft:1}],
 ['Seitlage, oberes Bein hochgehalten','b',0.8,{}],
 ['Prone, Kissen unter Becken','b',1,{fix:1,deep:1,vr:['Beine breit','Beine geschlossen']}],
 ['Bauchlage flach, Beine geschlossen (eng)','b',1,{off:1,fix:1}],
 ['Froschhaltung','b',1,{off:1,fix:1}],
 ['Vierfüßler','d',1,{deep:1}],
 ['Doggy, Kopf unten','d',1,{deep:1,off:1}],
 ['Doggy, Hohlkreuz, Kopf hoch','d',1,{}],
 ['Kniend, Oberkörper aufliegend','d',1,{}],
 ['Face down, Schultern am Boden, Arme flach neben den Knien','d',1,{deep:1}],
 ['Knie-Brust','d',1,{deep:1}],
 ['Küchenzeile: Oberkörper aufgelegt, Beine breit','k',1,{}],
 ['Küchenzeile: Oberkörper aufgelegt, Beine zusammen','k',1,{}],
 ['Küchenzeile: stehend gebeugt, Hände abgestützt','k',1,{wack:1,vr:['Beine breit','Beine zusammen']}],
 ['Über Stuhllehne gebeugt','s',1,{off:1,fix:1}],
 ['Verkehrt auf dem Stuhl, Po über der Sitzkante','s',1,{}],
 ['Stehend, leicht vorgebeugt, Hände an der Wand','t',0.7,{wack:1,vr:['Beine breit','Beine zusammen']}],
 ['Vierfüßler, Oberkörper auf dem Hocker abgelegt','d',1.2,{deep:1,hock:1}],
 ['Kniend, Bauch über dem Hocker, Hände am Boden','d',1,{deep:1,hock:1,off:1,fix:1}],
 ['Rückenlage, Becken auf dem Hocker, Füße am Boden','b',0.8,{prost:1,hock:1,off:1,fix:1}],
 ['Frosch kniend: Knie weit auseinander, Po tief, Oberkörper flach','d',1.2,{deep:1,nv:1}],
 ['Küchenzeile: kniend aufrecht, Hände an der Küchenzeile','k',1,{prost:1,vr:['Knie breit','Knie zusammen']}]];
const PGRP={b:'Boden / Kissen',d:'Doggy auf der Unterlage',k:'Küchenzeile',s:'Stuhl',t:'Stehend frei'};
