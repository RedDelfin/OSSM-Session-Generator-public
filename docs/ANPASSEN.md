# Den eigenen Generator anpassen

Alles hier passiert in **deinem Fork** auf GitHub, ohne Programmieren: Datei öffnen → Stift-Symbol („Edit“) → ändern → „Commit changes“. Cloudflare baut danach von selbst neu (1–2 Minuten), dann die Generator-Seite neu laden.

**Sicherheitswerte stehen nicht in diesen Dateien** (Grenzen, 20 mm/s am Eingang, Belastungsregeln). Die bleiben fest im Code.

Die Dateien sind JSON: Texte in `"Anführungszeichen"`, zwischen Einträgen ein Komma, kein Komma nach dem letzten. Ist eine Datei kaputt, zeigt der Generator unter „Sprachansagen“ einen roten Hinweis und nimmt die eingebauten Texte. Prüfen kannst du eine Datei z. B. mit einem JSON-Validator im Browser.

## `web/public/config.json` – Standardwerte
```json
{
 "sprache": "de",
 "paket": "de-neutral-trainer",
 "iphoneWeg": "S",
 "name": "",
 "kosename": ""
}
```
| Feld | Bedeutung |
|---|---|
| `sprache` | `de` oder `en` – welche Pakete zuerst angeboten werden |
| `paket` | Ansagen-Paket beim ersten Start (ID aus `content/index.json`) |
| `iphoneWeg` | Verhalten, wenn das Handy die Verbindung verliert: `S` sanft auf 30 BPM, nach 60 s Pause (empfohlen) · `P` sofort Pause · `W` weiterlaufen |
| `name`, `kosename` | werden in Ansagen für `{name}` und `{kosename}` eingesetzt |

Die Werte gelten nur, solange im Gerät noch nichts anderes gewählt wurde. Was du im Generator umstellst, wird im Gerät gespeichert und geht vor.

## Ansagen-Pakete – `web/public/content/`
`content/index.json` listet die Pakete; jedes Paket ist eine eigene Datei, z. B. `content/de/frau-master.json`:
```json
{
 "id": "de-frau-master",
 "name": "Frau · Master (good girl)",
 "sprache": "de",
 "stimme": "m",
 "mantra": ["Ich gebe mich hin.", "…"],
 "mantraHart": ["Du wirst genommen, nicht gefragt.", "…"],
 "aufgaben": ["Augen schließen, nur spüren", "…"],
 "stil": { "s": ["sanfte Sätze …"], "d": ["dominante Sätze …"], "x": ["harte Sätze …"] }
}
```
| Feld | Wann gesprochen |
|---|---|
| `mantra` | Mantras bei Stil „gemischt“ |
| `mantraHart` | zusätzlich in tiefen Blöcken (außer Stil „sanft“) |
| `aufgaben` | Mini-Aufgaben (wenn eingeschaltet) |
| `stil.s` / `stil.d` / `stil.x` | Mantras bei Stil „sanft“ / „dominant“ / „dreckig“ (Einstellung „Stil“ im Generator; „dreckig“ nur, wenn gewählt) |
| `koerper` | `{"penis": false, "cage": false}` = Texte ohne Penis bzw. Cage („Hände weg.“ statt „Hände weg vom Penis.“, kein „Cage bleibt an“, „Haut prüfen“). `"spot": "G-Punkt"` = Name für die Prostata-Blöcke. Fehlt das Feld: wie Original |
| `stimme` | nur ein Hinweis, welche Stimme passt (`m`/`w`); gewählt wird sie im Generator |

**Eigenes Paket:** eine vorhandene Datei kopieren, `id` und `name` ändern, Texte ersetzen, dann in `content/index.json` einen Eintrag ergänzen:
```json
{"id": "de-mein-paket", "name": "Mein Paket", "sprache": "de", "datei": "de/mein-paket.json"}
```
**Ohne Fork – Paket laden:** Im Generator unter „Sprachansagen“ → „Eigenes Paket“ eine JSON-Datei wählen. Sie bleibt nur in diesem Browser (nichts wird hochgeladen) und erscheint als „★ Name“ in der Liste; „entfernen“ löscht sie wieder. So lassen sich Pakete auch privat weitergeben.

**Vorlage:** `content/vorlage.json` hat alle Felder mit harmlosen Beispielen. Regeln: je Liste 1–60 Einträge, je Eintrag max. 200 Zeichen, keine `<` `>`; fehlende oder leere Felder behalten die eingebauten Texte. `stil.x` („dreckig“) ist in dieser Version leer – wer das will, trägt eigene Texte ein, sonst wird „dominant“ benutzt. Sicherheitsansagen stehen nicht im Paket und lassen sich nicht ändern.

**Explizite Texte gehören nicht ins öffentliche Repo** (GitHub-Regeln zu sexuell expliziten Inhalten). Sie liegen im eigenen privaten Fork oder werden über „Eigenes Paket“ geladen.

Tipp: Lieber viele kurze Sätze als wenige lange – sie werden zufällig gewählt und vorgelesen.

## Sprache und Stimme
Die Oberfläche folgt der Sprache des gewählten Pakets. Englische Oberflächen-Texte stehen in `web/public/content/en/ui.json`: `exakt` (deutscher Text mit `#` für Zahlen → Englisch mit gleich vielen `#`) und `phrasen` (Bausteine für zusammengesetzte Texte). Fehlende Einträge bleiben deutsch – dort ergänzen.

Im Generator unter „Sprachansagen“: **Sprache**, **Ansagen** (Paket) und **Stimme**. Angeboten werden die Stimmen, die auf dem Gerät installiert sind (iPhone: Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen; dort weitere Stimmen laden).
In den Paketen stehen Mantras, Aufgaben und Stil-Sätze. Block-Ansagen übersetzen die Regeln in `content/en/ansagen.json`, den Bericht die Liste `bericht` in `ui.json`.

## Toys – `web/public/toys.json`
<img src="img/toy-sizes.png" width="230" alt="Toy-Übersicht, Kreise im Maßstab">

Bequemer: im Generator unter „Alle Einstellungen zeigen“ → „Toys und Cowgirl“ → **Toys bearbeiten** ändern und die erzeugte Datei hier einfügen. Generator, Planer und Partner-Seite lesen alle diese eine Liste: Ein neues oder geändertes Toy steht nach dem Ausrollen und Neuladen in jedem Menü, mit Durchmesser und Tiefe hinter dem Namen. Zahlen in der Datei immer mit Punkt (`6.5`, nicht `6,5`). Felder je Toy: `name`, `durchmesser` (cm, auch „3,6–6,1“), `laenge`, `einfuehrbar` (Spitze bis Halter), `bisKranz` (Spitze bis breiteste Stelle), `typ` (`maschine`/`reiten`/`beide`), `komplettRaus`; optional `info` (kurzer Satz, steht im Planer), `aktiv` (false = nicht vorgewählt), `spot` (gut für Prostata/G-Punkt), `gross`, `maxTiefe` (cm), `maxBpm`. Maschinen-Tiefe = einführbar − bis Kranz. Session-Codes gelten nur für dieselbe Toy-Liste.

Jedes Toy so montieren, dass der Eintrittspunkt bei derselben M5-Tiefe liegt (siehe `SICHERHEIT.md`).
