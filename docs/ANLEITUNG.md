# Einrichten

Vorher **`SICHERHEIT.md` lesen.** Diese Anleitung führt vom Auspacken bis zur ersten Session ohne Körper.

## Was du brauchst
| Teil | Hinweis |
|---|---|
| OSSM mit Board v2.1 (4 MB Flash) | Andere Boards sind nicht getestet. |
| Motor | **Nur iHSV57** (Servo, maxRPM 2400, DIP-Schalter S1 aus, S2–S6 an = 800 Pulse/Umdrehung). Andere Motoren (z. B. der Standard-Motor) werden noch nicht unterstützt – die Geschwindigkeiten wären falsch. Tester willkommen. |
| M5Stack Core2 | Fernbedienung und Sicherheits-Mittelstück zwischen Handy und OSSM.  CoreS3 / CoreS3 SE: Firmware wird gebaut, ungetestet – Tester willkommen. |
| Handy | iPhone mit der App **Bluefy** (Safari kann kein Bluetooth im Browser). Android/PC mit Chrome sollte gehen, ist aber nicht getestet. |
| Cloudflare-Konto (kostenlos) | Für die Seiten (Generator, Partner, Kamera) und den Raum für die Fernbedienung. |
| PC mit Chrome oder Edge, USB-C-Datenkabel | Zum Flashen. |
| Not-Aus | Pilztaster in der Zuleitung oder Netzstecker in Reichweite. |

## 1. Firmware flashen
Im Release je M5-Modell eine Datei (`M5-core2_…`, `M5-cores3_…`) und je Motor eine OSSM-Datei (`OSSM_V1-4MB_iHSV57_…` oder `OSSM_V1-4MB_57AIM30-UNTESTED_…`). Die OSSM-Datei muss zu **deinem Motor** passen. Nach dem Verbinden zeigt die Testseite `vm`: 1600 = iHSV57, 1000 = 57AIM30.
1. https://espressif.github.io/esptool-js/ in Chrome/Edge öffnen.
2. Gerät per USB-C an den PC, **Baudrate 115200** (schneller bricht beim Core2 oft ab), Connect.
3. Datei an **Adresse 0x0**, Program. Bei Abbruch: kurzes Kabel direkt am PC, kein Hub, ggf. erst „Erase Flash“.
4. Für das zweite Gerät wiederholen.
5. DIP-Schalter am Servo nicht verändern.

## 2. Seiten bei Cloudflare
1. Repository auf GitHub **forken** (Knopf „Fork“ oben rechts) – deine eigene Kopie, die du ändern kannst. (Liegt das Repository schon in deinem eigenen Konto: überspringen – das eigene Repository kann und muss man nicht forken.)
2. **Cloudflare Zugriff geben:** https://github.com/settings/installations → **Cloudflare Workers and Pages** → **Configure** → Repository access: deinen Fork hinzufügen (oder „All repositories“) → **Save**. Sonst taucht das Repository bei Cloudflare nicht auf. (Die App wird beim ersten Verbinden in Schritt 3 installiert.)
3. dash.cloudflare.com → **Workers & Pages** → **Erstellen** → **Repository importieren** (Mit Git verbinden) → deinen Fork wählen.
4. Einstellungen:
   | Feld | Wert |
   |---|---|
   | Projekt-/Worker-Name | `ossm-session-generator` – muss zu `"name"` in `web/wrangler.jsonc` passen (sonst bricht der Build ab; anderer Name → an beiden Stellen ändern) |
   | Branch | `main` |
   | Build-Befehl | leer |
   | Deploy-Befehl | `npx wrangler deploy` |
   | **Stammverzeichnis (Pfad)** | **`web`** – dort liegt `wrangler.jsonc`, nicht im Hauptordner |
5. **Deploy.** Erster Build ca. 1 min. Jeder spätere Commit auf `main` wird automatisch neu ausgerollt.
6. Dein Link: `https://ossm-session-generator.<dein-konto>.workers.dev` (steht in der Worker-Übersicht). **Nicht öffentlich teilen** – wer ihn kennt, kann einen Raum anlegen (steuern kann er damit nichts; unbenutzte Räume werden nach 7 Tagen gelöscht). Optional: Cloudflare-Ratenregel oder Cloudflare Access für `/api/room`.
7. Prüfen: Link öffnen → Titel „OSSM Session Generator“; `<dein-link>/test.html` öffnet die Testseite.
8. Eigenen Generator gestalten (Toys, Ansagen, Sprache): siehe `ANPASSEN.md`.

| Problem | Lösung |
|---|---|
| Repository nicht in der Cloudflare-Liste | Schritt 2 (Zugriff der GitHub-App). |
| Build: „Missing entry-point“ / wrangler.jsonc nicht gefunden | Stammverzeichnis muss `web` sein. |
| Build: Name passt nicht | Worker-Name und `"name"` in `web/wrangler.jsonc` gleich machen. |

## 3. Erster Start (ohne Körper)
1. OSSM einschalten, nichts vor die Maschine: sie homt (fährt beide Enden an).
2. M5 einschalten → **Verbinden** (koppelt mit der OSSM).
3. Handy, Bluefy: `<dein-link>/` → **M5 verbinden** → **Freigabe holen** → an der M5 den roten Knopf antippen.
4. **Meine Grenzen** setzen (Speed max, Tiefe max im Körper). Lieber klein anfangen.
5. **„iPhone weg“** prüfen: Standard ist „sanft auf 30 BPM, nach 60 s Pause“ (aus `config.json`); „sofort Pause“ geht auch. „weiterlaufen“ nicht empfohlen.
6. Probe-Session ohne Körper: kurze Dauer, Härte 1–2. Prüfen: Mitteltaste der M5 pausiert sofort, Generator „Ende“ stoppt, Bluefy schließen → Maschine reagiert wie eingestellt.

## 4. Eintrittspunkt
Wie in `SICHERHEIT.md` beschrieben: im Generator **Langsam auf Tiefe fahren** (10 BPM, 0,5 cm Hub), dann am M5 die Tiefe drehen (0,5 cm je Raste), bis der Kopf des Toys ganz drin ist, dann **Eintritt hier**. Bei mehreren Toys jedes so montieren, dass der Eintritt bei derselben M5-Tiefe liegt, oder neu setzen.

### Spot (optional, Prostata / G-Punkt)
Erst den Eintrittspunkt setzen. Dann wieder **Langsam auf Tiefe fahren** (10 BPM, 0,5 cm Hub – die kleine Bewegung hilft beim Spüren) und am M5 die Tiefe in kleinen Schritten weiterdrehen, bis es genau den Punkt trifft. Dann **Spot hier**: Gespeichert wird der **tiefste Punkt** des Stoßes, gemessen ab Eintritt. Daneben bei **Hub** eintragen, wie weit es von dort zurückgehen soll – **nicht zu klein**: mehr Hub wirkt intensiver, unter 2 cm kaum (z. B. 3–5 cm; leer = 4,9 cm). Spot-Blöcke fahren genau so: tiefster Punkt am Spot, Hub nach außen. In einer kurzen Session prüfen (Profil „Spot-Fokus“ oder Prostata/G-Punkt „öfter“); trifft es nicht, das Spot-Feld um 0,5 cm ändern.

## 5. Mitspieler, Zuschauer, Kamera (optional)
- Generator → „Fernbedienung empfangen“ → **Raum anlegen**. Partner-Link und Zuschauer-Link getrennt teilen; „Link neu“ trennt alle.
- **Partner darf steuern** schaltet die Steuerung frei – immer nur innerhalb deiner Grenzen.
- Kameras: Kamera-Link oder QR-Code aus dem Generator auf einem zweiten Gerät öffnen. Bild geht direkt zwischen den Geräten (WebRTC), nichts wird aufgenommen. Die Kamera-Seite wird nach 10 s schwarz, damit niemand geblendet wird; Handy nicht sperren (sonst stoppt die Kamera).

## 6. Cowgirl (selbst reiten)
Beim Reiten sagt der Generator keine Zentimeter an, sondern Stufen:
- **Tiefe** = wie weit das Toy am tiefsten Punkt drin ist, von der Spitze aus: nur der Kopf · ¼ rein · ½ rein · ¾ rein · so tief es geht. Alle Stufen sind frei – du kontrollierst selbst.
- **Stöße** = wie weit du von dort hochkommst: kleine Stöße (unten bleiben, nur kurz wippen) · halbe Stöße (halb hochkommen, wieder ganz runter) · lange Stöße (hoch, bis nur noch der Kopf drin ist, wieder ganz runter).
- **Toy bleibt tief** (ab ½): **Grinden** – tief sitzen, Becken vor und zurück schieben · **Humpen** – wie Grinden, aber kräftig im Takt · **Kippen** – Becken langsam nach vorn und hinten kippen · **Kreisen** – Becken langsam und groß kreisen.
- **Stellungen** (wählbar unter „Cowgirl-Stellungen heute“, mit Skizze): kniend mit breiten Knien (Füße auseinander, Toy zwischen den Unterschenkeln; ganz unten sitzt man zwischen den Fersen) · kniend vorgebeugt, Hände vorn · zurückgelehnt, Hände hinten · Hocke, Füße flach (anstrengend, höchstens 90 s am Stück) · sitzend auf Stuhl oder Hocker · umgedreht (wichtig bei gebogenen Toys).
- Takt kommt vom Metronom. Mit dem Haken „Bewegungen beim ersten Mal erklären“ erklärt die Stimme jede Bewegung einmal pro Session.

## Probleme
| Problem | Lösung |
|---|---|
| M5 nicht in der Bluefy-Liste | M5 neu starten, Bluefy neu öffnen, Abstand verringern. |
| Flashen bricht ab | 115200 Baud, anderes Kabel, kein USB-Hub. |
| Bild/Ton geht nicht in einem WLAN | Manche Netze blockieren direkte Verbindungen; Handynetz probieren. |
| Einstellungen weg (iPhone) | Safari/Bluefy löschen Webseiten-Daten nach längerer Nichtnutzung → regelmäßig **Backup speichern**. |
