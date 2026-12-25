# Neu seit der ersten Version

Version 1.0.0 (01.12.2026, Generator v7.27b) → **v7.54** (25.12.2026). Jede einzelne Änderung steht im [Changelog](../CHANGELOG.md) (Englisch). Die Bilder zeigen die englische Ansicht.

## Zuerst aktualisieren: Sicherheit
Wer noch eine ältere Version nutzt, sollte vor der nächsten Session aktualisieren.
- **ZU HART** macht den laufenden Block sofort langsamer, um mindestens 15 %. Beim Hochfahren steigt das Tempo danach nicht mehr weiter.
- **Pause bleibt Pause.** Einige Knöpfe konnten die Maschine aus Versehen wieder starten; jetzt kannst nur du fortsetzen.
- Die Tiefe wird bei jedem Block gegen dein Toy geprüft. Bei kurzen Toys konnten einzelne Blöcke vorher zu tief gehen.
- Nach schnellen Blöcken läuft die Maschine 5 Sekunden aus, bevor sie auf Formen umschaltet. Am Ende fährt sie langsam heraus.

## Sessions selbst planen
<p>
<img src="img/planner.png" width="230" alt="Planer: Verlauf und Abstand zu den Grenzen">
<img src="img/planner-watch.png" width="230" alt="Session ansehen">
<img src="img/planner-positions.png" width="230" alt="Stellungen als Skizzen">
<img src="img/planner-invite.png" width="230" alt="Einladungs-Seite">
</p>

- Block für Block bauen oder mit einem von 20 Beispielen anfangen, sanft bis sehr hart, 20 bis 60 Minuten.
- Tempo, Tiefe und grob geschätzt die Härte als Bild sehen und eine kurze Vorschau ansehen.
- Balken zeigen den Abstand zu deinen Grenzen. Was darüber liegt, wird automatisch angepasst.
- **Andere zum Planen einladen:** Link schicken, sie bauen einen Plan passend zu deinen Toys und Grenzen und schicken dir den Code. Steuern können sie nichts.

## Leichterer Einstieg
<p>
<img src="img/setup.png" width="230" alt="Ersteinrichtung">
<img src="img/generator-home.png" width="230" alt="Startseite">
</p>

- Geführte Ersteinrichtung: Eintrittspunkt, deine Toys, deine Grenzen. Ohne sie kein Start.
- Einfache Startseite; alles andere steht hinter „Alle Einstellungen zeigen“.
- Vorsichtige Vorgaben: Hammer aus, Hub-Tempo vorsichtig.
- Klare Bluetooth-Meldungen und Hinweise zum nächsten Schritt (danke an @D4rkS1gns).
- Englisch ist überall Standard, auch beim Bericht und auf dem M5. Standard-Ansagen: neutraler Trainer.

## Bessere Sessions
- Härte 1–5 unterscheidet sich jetzt wirklich: 1 und 2 sind sanft, 5 ist fordernd.
- Neues Aufwärmen in Stufen, ruhige Durchatmen-Blöcke statt stiller Stopps und eine Höhepunkt-Phase am Ende.
- Auf Wunsch der Ablauf „natürlich“: ein großer Bogen statt vieler kleiner.
- Schneller Hammer und Nageln, nur mit eingeschaltetem *Extrem* und ab Härte 3.

## Während und nach der Session
<p>
<img src="img/generator-session.png" width="230" alt="Laufende Session mit Knöpfen">
<img src="img/generator-report.png" width="230" alt="Bericht mit Zeitverlauf">
</p>

- Neue Knöpfe: **Länger**, **Mehr** und Notizen wie gut, nicht gut oder kurz davor. Notizen ändern nie, was die Maschine macht.
- Bericht mit Zeitverlauf und eine Auswertung aller gespeicherten Berichte.
- Ein **Grenztest**, der genau einen Wert Schritt für Schritt steigert.

## Deine Toys in einer Liste
<p><img src="img/toy-sizes.png" width="230" alt="Toy-Übersicht, Kreise im Maßstab"></p>

- Generator, Planer und Partner-Seite lesen dieselbe `toys.json`. Die Menüs zeigen Durchmesser und Tiefe.
- **Toys bearbeiten** erzeugt dir die Datei.

## Fernsteuerung
- Stabilere Verbindung, klare Meldungen, wenn das Beitreten nicht klappt, und ein Knopf, der den Mitspieler-Platz freigibt.

## So aktualisierst du
1. Im Generator: **Backup speichern**.
2. GitHub → dein Fork → **Sync fork** → **Update branch**. Cloudflare rollt die neue Version von selbst aus. Meldet GitHub einen Konflikt, ist es meist deine eigene `toys.json`: deine Fassung behalten.
3. Seite neu laden und einmal die Ersteinrichtung abschließen.
4. Die Firmware braucht kein Update. Wer die M5-Firmware selbst baut, bekommt jetzt englische Texte auf dem Bildschirm.

Geprüft mit automatischen Tests (rund 2.000 simulierte Sessions, keine Grenze überschritten). Der Planer lief noch nicht an einer echten Maschine: Mach den ersten Lauf **ohne Toy** und halte den Stopp in Reichweite.
