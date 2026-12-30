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

## Was wann zu tun ist
| Wann | Was | Schritt |
|---|---|---|
| **Einmal** | OSSM und M5 flashen. | 1 |
| **Einmal** | Repository forken und bei Cloudflare ausrollen. | 2 |
| **Einmal**, und wieder nach Wechsel der Toys oder ihrer Montage | Grenzen, Eintrittspunkt (und Spot) setzen. | 3, 4 |
| **Vor jeder Session** – in dieser Reihenfolge | 1. OSSM einschalten, nichts vor der Maschine, homen lassen. 2. M5 einschalten und mit der OSSM verbinden (**Verbinden**); im Home-Screen lassen. 3. Deinen Link öffnen (iPhone: Bluefy; Android/PC: Chrome oder Edge) → **M5 verbinden** → **Freigabe holen** → roter Knopf an der M5. | 3 |
| **Nach Änderungen an deinem Fork** (Toys, Texte, Standards) | Commit auf `main` – Cloudflare rollt in 1–2 Minuten automatisch aus. Seite neu laden. | 2, `ANPASSEN.md` |
| **Wenn dieses Projekt ein Update bekommt** | GitHub → dein Fork → **Sync fork** → **Update branch**. Cloudflare rollt die neue Version automatisch aus. Hast du dieselben Dateien geändert, fragt GitHub ggf. nach Konflikten. Steht in den Release-Notes neue Firmware: neu flashen. | 1, 2 |

## 1. Firmware flashen
Im Release je M5-Modell eine Datei (`M5-core2_…`, `M5-cores3_…`) und je Motor eine OSSM-Datei (`OSSM_V1-4MB_iHSV57_…` oder `OSSM_V1-4MB_57AIM30-UNTESTED_…`). Die OSSM-Datei muss zu **deinem Motor** passen. Nach dem Verbinden zeigt die Testseite `vm`: 1600 = iHSV57, 1000 = 57AIM30.
1. https://espressif.github.io/esptool-js/ in Chrome/Edge öffnen.
2. Gerät per USB-C an den PC, **Baudrate 115200** (schneller bricht beim Core2 oft ab), Connect.
3. Datei an **Adresse 0x0**, Program. Bei Abbruch: kurzes Kabel direkt am PC, kein Hub, ggf. erst „Erase Flash“.
4. Für das zweite Gerät wiederholen.
5. DIP-Schalter am Servo nicht verändern.

## 2. Bei Cloudflare ausrollen (Worker)
> **Neu bei GitHub oder Cloudflare?** Folge **[`CLOUDFLARE.md`](CLOUDFLARE.md)** – dasselbe wie unten, Klick für Klick.

> Der Generator läuft als **Cloudflare Worker** (mit kleinem Speicher für den Fernbedienungs-Raum), **nicht** als Cloudflare-*Pages*-Projekt. Nicht *Erstellen → Pages* benutzen.

1. Repository auf GitHub **forken** (Knopf „Fork“ oben rechts) – deine eigene Kopie, die du ändern kannst. (Liegt das Repository schon in deinem eigenen Konto: überspringen – das eigene Repository kann und muss man nicht forken.)
2. dash.cloudflare.com → **Workers & Pages** → **Create application** → **GitHub** (in manchen Ansichten: **Import a repository**). Nicht auf GitHub oder im Marketplace nach der Cloudflare-App suchen – Schritt 3 bietet sie an.
3. **GitHub verbinden (nur beim ersten Mal).** Steht dein Fork nicht in der Liste: über den Knopf ein GitHub-Konto verbinden/hinzufügen. GitHub fragt dann, ob die App **Cloudflare Workers and Pages** installiert werden soll: das Konto mit deinem Fork wählen → *Only select repositories* → deinen Fork (oder *All repositories*) → **Install & Authorize**. Zurück bei Cloudflare den Fork wählen.
   - Vorher musst du auf GitHub nichts tun. Bis zu diesem Schritt zeigt GitHub „There aren't any GitHub Apps installed on this repository“ – das ist richtig so.
   - Fork fehlt später trotzdem: https://github.com/settings/installations → **Cloudflare Workers and Pages** → **Configure** → Fork hinzufügen → **Save**.
4. Einstellungen (Seite „Set up your application“):
   | Feld | Wert |
   |---|---|
   | **Projektname** | `ossm-session-generator` – **Cloudflare trägt den Repository-Namen vor (`ossm-session-generator-public`): ändern.** Muss zu `"name"` in `web/wrangler.jsonc` passen (anderer Name → an beiden Stellen ändern). |
   | Build-Befehl | leer |
   | Deploy-Befehl | `npx wrangler deploy` (meist vorausgefüllt) |
   | Preview-Befehl, „Enable Preview builds“ | so lassen (nicht nötig) |
   | **Erweiterte Einstellungen (Advanced settings) → Pfad (Path)** | **`/web`** – standardmäßig zugeklappt und leicht zu übersehen. Der Standard `/` geht nicht, weil `wrangler.jsonc` in `web/` liegt. |
   | Branch (falls angezeigt) | `main` |
5. **Deploy.** Roter Text unter dem Projektnamen wie „This Worker does not exist on this account“ ist vor dem ersten Ausrollen normal. Passiert bei **Deploy** nichts oder erscheint `WorkerResource.getWorkerResult: response missing default_environment.script`: Seite neu laden, Einstellungen neu eintragen, erneut ausrollen.
6. Auf den Build warten: etwa 1–2 Minuten. Fortschritt und Fehler: Worker → **Deployments** (Build-Log). Jeder spätere Commit auf `main` wird automatisch neu ausgerollt – ebenfalls mit ein bis zwei Minuten Verzögerung.
7. Dein Link: `https://ossm-session-generator.<dein-konto>.workers.dev` (steht in der Worker-Übersicht). **Nicht öffentlich teilen** – wer ihn kennt, kann einen Raum anlegen (steuern kann er damit nichts; unbenutzte Räume werden nach 7 Tagen gelöscht). Optional: Cloudflare-Ratenregel oder Cloudflare Access für `/api/room`.
8. Prüfen: Link öffnen → Titel „OSSM Session Generator“; `<dein-link>/test.html` öffnet die Testseite.
9. Eigenen Generator gestalten (Toys, Ansagen, Sprache): siehe `ANPASSEN.md`.

| Problem | Lösung |
|---|---|
| Fork nicht in der Cloudflare-Liste | Schritt 3 (GitHub verbinden / App-Zugriff auf den Fork). |
| Roter Fehler unter dem Projektnamen, **Deploy** tut nichts | Seite neu laden, Einstellungen neu eintragen (Schritt 5). |
| Build: „Missing entry-point“ / wrangler.jsonc nicht gefunden | Erweiterte Einstellungen → Pfad muss `/web` sein. |
| Build: Name passt nicht | Projektname und `"name"` in `web/wrangler.jsonc` gleich machen. |
| Seite nach einem Commit noch alt | Build läuft noch oder ist fehlgeschlagen: Worker → **Deployments**. Danach Seite neu laden. |

## 3. Erster Start (ohne Körper)
1. OSSM einschalten, nichts vor die Maschine: sie homt (fährt beide Enden an).
2. M5 einschalten → **Verbinden** (koppelt mit der OSSM).
3. Handy, Bluefy: `<dein-link>/` → **M5 verbinden** → **Freigabe holen** → an der M5 den roten Knopf antippen.
4. **Ersteinrichtung** ([Bild](img/setup.png)) auf der Seite abschließen (ohne sie kein Start): Eintrittspunkt (per M5 oder per Hand, siehe Schritt 4), deine Toys (stehen noch die Beispiel-Toys drin, hilft die Seite, eine eigene `toys.json` zu erzeugen), deine Grenzen (Vorschlag: 100 BPM, Tiefe = Toy-Länge, Hub 8 cm), Sicherheitshinweise. Danach zeigt die Seite nur das Nötigste; alles andere unter **Alle Einstellungen zeigen**.
5. **„iPhone weg“** prüfen: Standard ist „sanft auf 30 BPM, nach 60 s Pause“ (aus `config.json`); „sofort Pause“ geht auch. „weiterlaufen“ nicht empfohlen.
6. Probe-Session ohne Körper: kurze Dauer, Härte 1–2. Prüfen: Mitteltaste der M5 pausiert sofort, Generator „Ende“ stoppt, Bluefy schließen → Maschine reagiert wie eingestellt.

## 4. Eintrittspunkt
Wie in `SICHERHEIT.md` beschrieben: im Generator **Langsam auf Tiefe fahren** (10 BPM, 0,5 cm Hub), dann am M5 die Tiefe drehen (0,5 cm je Raste), bis der Kopf des Toys ganz drin ist, dann **Eintritt hier**. Bei mehreren Toys jedes so montieren, dass der Eintritt bei derselben M5-Tiefe liegt, oder neu setzen.

### Spot (optional, Prostata / G-Punkt)
Erst den Eintrittspunkt setzen. Dann wieder **Langsam auf Tiefe fahren** (10 BPM, 0,5 cm Hub – die kleine Bewegung hilft beim Spüren) und am M5 die Tiefe in kleinen Schritten weiterdrehen, bis es genau den Punkt trifft. Dann **Spot hier**: Gespeichert wird der **tiefste Punkt** des Stoßes, gemessen ab Eintritt. Daneben bei **Hub** eintragen, wie weit es von dort zurückgehen soll – **nicht zu klein**: mehr Hub wirkt intensiver, unter 2 cm kaum (z. B. 3–5 cm; leer = 4,9 cm). Spot-Blöcke fahren genau so: tiefster Punkt am Spot, Hub nach außen. In einer kurzen Session prüfen (Profil „Spot-Fokus“ oder Prostata/G-Punkt „öfter“); trifft es nicht, das Spot-Feld um 0,5 cm ändern.

## 5. Während der Session
| Knopf | Was er macht |
|---|---|
| **Pause** / **Weiter** | Hält die Maschine an, bis du „Weiter“ drückst. Hast du mit der Mitteltaste an der M5 pausiert, geht es auch dort weiter. |
| **ZU HART** | Dieser und alle folgenden Blöcke eine Stufe runter. Danach ist „Mehr“ 3 Minuten gesperrt. |
| **Kurz vorm Kommen** | 2 Minuten langsamer, flacher Cool-down. Auf einer Karte oder in einer geplanten Pause stattdessen +60 s. |
| **Länger** | +60 s für den laufenden Block (Pause: +30 s), höchstens 3× je Block; bei sehr schnellen Blöcken weniger oder gar nicht. |
| **Mehr** | Alle restlichen Blöcke eine Stufe höher, nie über deine Grenzen. |
| **Überspringen** | Geht zum nächsten Block. **Das kann die Maschine starten**, auch von einer Karte oder aus dem Halten. Hast du pausiert, bleibt sie stehen. |
| **Ende** | Beendet die Session und stoppt die Maschine. Nach einer fertigen Session fährt **Toy langsam rausfahren** mit 20 mm/s heraus. |

„Zu hart“, „Mehr“ und „Kurz vorm Kommen“ heben nie eine Pause auf: Sie wirken erst nach „Weiter“.

**Nur merken:** *Gut, Nicht gut, Kurz davor, Flüssigkeit, Gekommen, Harndrang, näher / raus* schreiben nur eine Notiz mit Zeit und aktuellen Werten. **Sie ändern oder stoppen die Maschine nicht** – stimmt etwas nicht, nimm „Pause“ oder „ZU HART“.

**Nach der Session** zeigt der Bericht Vergleichswerte und den Ablauf. Session und einzelne Abschnitte kannst du bewerten, dann **Speichern**. Unter „Alle Einstellungen zeigen“ → „Auswertung“ vergleichst du gespeicherte Berichte. Berichte liegen nur in diesem Browser; regelmäßig ein Backup speichern.

### Einstellungen, die die Session prägen
- **Härte 1–5:** 1 = sanft, kein Hammer · 2 = leicht, Hammer selten und höchstens 110 BPM · 3 = normal · 4–5 = hart, nur mit Erfahrung. Deine Grenzen gelten immer.
- **Aufwärmen** in Stufen (etwa 20–25, 30–35, 35–40 BPM), die Tiefe steigt Schritt für Schritt bis zu deiner Einstellung.
- **Gewöhnung** (Standard an): Das Tempo steigt im Lauf der Session leicht, innerhalb derselben Stufe.
- **Kommen-Phase** am Ende: Tiefe wählbar (gemischt, Spot, tief). „Tief“ kann auf die Blase drücken – vorher zur Toilette.
- **Hammer** ist standardmäßig aus. Schneller Hammer, Nageln und Maschinengewehr laufen nur mit „Extrem“ und ab Härte 3.

## 6. Mitspieler, Zuschauer, Kamera (optional)
- Generator → „Fernbedienung empfangen“ → **Raum anlegen**. Partner-Link und Zuschauer-Link getrennt teilen; „Link neu“ trennt alle.
- **Partner darf steuern** schaltet die Steuerung frei – immer nur innerhalb deiner Grenzen. Drei Arten:
  - **Direkt:** Dein Partner stellt Tempo, Tiefe und Hub selbst ein, wie am M5.
  - **Mitspielen:** Eine Session oder ein Session-Plan läuft, dein Partner greift ein: härter, sanfter, Edge, +60 s, nächster Block, dazu Schieber für Tempo, Tiefe und Hub gegenüber dem Plan.
  - **Partner-Abend:** Dein Partner füllt die Schlange und bestimmt, wer als Nächstes kommt.
  - Bilder und mehr dazu: [README](../README.md#what-your-partner-can-do) (Englisch); jeder Knopf ist auf der Partner-Seite unter „Hilfe“ erklärt.
- Kameras: Kamera-Link oder QR-Code aus dem Generator auf einem zweiten Gerät öffnen. Bild geht direkt zwischen den Geräten (WebRTC), nichts wird aufgenommen. Die Kamera-Seite wird nach 10 s schwarz, damit niemand geblendet wird; Handy nicht sperren (sonst stoppt die Kamera).
- **Vollbild auf der Partner-Seite:** Werte, Knöpfe und STOPP liegen direkt auf dem Kamerabild. Bei zwei Kameras ist die zweite klein im Bild: antippen tauscht, ziehen schiebt sie in eine andere Ecke. Ein Tipp aufs Bild blendet alles außer STOPP aus. Bilder: [README](../README.md#what-your-partner-can-do).

## 7. Cowgirl (selbst reiten)
Beim Reiten sagt der Generator keine Zentimeter an, sondern Stufen:
- **Tiefe** = wie weit das Toy am tiefsten Punkt drin ist, von der Spitze aus: nur der Kopf · ¼ rein · ½ rein · ¾ rein · so tief es geht. Alle Stufen sind frei – du kontrollierst selbst.
- **Stöße** = wie weit du von dort hochkommst: kleine Stöße (unten bleiben, nur kurz wippen) · halbe Stöße (halb hochkommen, wieder ganz runter) · lange Stöße (hoch, bis nur noch der Kopf drin ist, wieder ganz runter).
- **Toy bleibt tief** (ab ½): **Grinden** – tief sitzen, Becken vor und zurück schieben · **Humpen** – wie Grinden, aber kräftig im Takt · **Kippen** – Becken langsam nach vorn und hinten kippen · **Kreisen** – Becken langsam und groß kreisen.
- **Stellungen** (wählbar unter „Cowgirl-Stellungen heute“, mit Skizze): kniend mit breiten Knien (Füße auseinander, Toy zwischen den Unterschenkeln; ganz unten sitzt man zwischen den Fersen) · kniend vorgebeugt, Hände vorn · zurückgelehnt, Hände hinten · Hocke, Füße flach (anstrengend, höchstens 90 s am Stück) · sitzend auf Stuhl oder Hocker · umgedreht (wichtig bei gebogenen Toys).
- Takt kommt vom Metronom. Mit dem Haken „Bewegungen beim ersten Mal erklären“ erklärt die Stimme jede Bewegung einmal pro Session.

## Session-Planer
<p>
<img src="img/planner.png" width="230" alt="Planer: Verlauf und Abstand zu den Grenzen">
<img src="img/planner-watch.png" width="230" alt="Session ansehen">
<img src="img/planner-positions.png" width="230" alt="Stellungen als Skizzen">
<img src="img/planner-invite.png" width="230" alt="Einladungs-Seite">
</p>

*(Bilder in der englischen Ansicht)*

Im Generator unter „Alle Einstellungen zeigen“ → „Session-Pläne“ → **Neuer Plan**, oder auf der Partner-Seite (geht ohne Raum).
- Session Block für Block bauen oder eins von 20 Beispielen laden (sanft bis sehr hart, 20–60 min) und ändern.
- Der **Verlauf** zeigt Tempo, Tiefe und grob geschätzt, wie hart sich jeder Teil anfühlt; Balken antippen springt dorthin. **Session ansehen** spielt eine kurze Vorschau ab. Die Maschine bewegt sich dabei nicht.
- Balken in jedem Block zeigen, wie viel bis zu deinen Grenzen noch geht. Zu hohe Werte werden automatisch angepasst.
- **Einladung zum Planen** erzeugt einen Link für beliebig viele Leute. Sie sehen deine Toy-Liste und deine Grenzen, bauen einen Plan und schicken dir den Code; du fügst ihn unter „Session-Pläne“ ein (auch mehrere auf einmal). Die Daten stehen hinter dem `#` im Link und gehen nicht an den Server. Steuern kann damit niemand.

## Probleme
| Problem | Lösung |
|---|---|
| M5 nicht in der Bluefy-Liste | M5 neu starten, Bluefy neu öffnen, Abstand verringern. |
| **M5 verbinden** tut in Brave nichts | Brave schaltet Web Bluetooth ab: `brave://flags` → „Web Bluetooth API“ → Enabled → Brave neu starten. Oder Chrome/Edge nehmen. |
| „verbunden, OSSM nicht gekoppelt“, **Freigabe holen** ausgegraut | Die M5 ist nicht mit der OSSM verbunden: OSSM einschalten, homen lassen, dann an der M5 **Verbinden** und im Home-Screen bleiben. |
| Flashen bricht ab | 115200 Baud, anderes Kabel, kein USB-Hub. |
| Bild/Ton geht nicht in einem WLAN | Manche Netze blockieren direkte Verbindungen; Handynetz probieren. |
| Einstellungen weg (iPhone) | Safari/Bluefy löschen Webseiten-Daten nach längerer Nichtnutzung → regelmäßig **Backup speichern**. |
