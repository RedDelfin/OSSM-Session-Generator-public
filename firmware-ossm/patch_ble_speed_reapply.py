#!/usr/bin/env python3
"""Generator-Patch: Speed nur bei echter Aenderung neu anwenden (22.11.2026).

Stock V1 stroke_engine.cpp setzt den Speed in jeder Runde (100-400 ms) mit applyNow=true
neu, sobald irgendein Speed per BLE kam (wasLastSpeedCommandFromBLE() wird nie
zurueckgesetzt). Jedes applyNow laesst die StrokeEngine pattern->nextTarget(index)
mitten im Stoss erneut aufrufen -> Muster mit Zaehler zaehlen falsch:
Stop'n'Go (Serie nach 1 Stoss voll), Half'n'Half (halb/voll springt).
Fix: BLE-Werte weiter exakt uebernehmen, aber nur wenn sie sich geaendert haben.
Aufruf: patch_ble_speed_reapply.py <Software-Verzeichnis>
"""
import os
import sys

p = os.path.join(sys.argv[1], "src/ossm/stroke_engine/stroke_engine.cpp")
s = open(p, encoding="utf-8").read()
a = ("        if (isChangeSignificant(lastSetting.speed, settings.speed) ||\n"
     "            wasLastSpeedCommandFromBLE()) {")
b = ("        // Generator-Patch: BLE-Speed exakt, aber nur bei Aenderung (sonst nextTarget-Doppelaufruf)\n"
     "        if (isChangeSignificant(lastSetting.speed, settings.speed) ||\n"
     "            (wasLastSpeedCommandFromBLE() && settings.speed != lastSetting.speed)) {")
if s.count(a) != 1:
    sys.exit("stroke_engine.cpp: Speed-Bedingung nicht eindeutig gefunden")
s = s.replace(a, b)
open(p, "w", encoding="utf-8").write(s)
print("stroke_engine.cpp gepatcht (Speed nur bei Aenderung)")
