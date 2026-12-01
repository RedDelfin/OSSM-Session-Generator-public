#!/usr/bin/env python3
"""Patcht Stock V1 (065c1c7) play_controls.cpp: OSSM-eigenen Encoder ignorieren.

Hintergrund (O6): Stock schreibt im Spiel-Modus laufend den Wert des OSSM-Encoders
(Remote am RJ45, Pins 18/5) in den zuletzt per BLE gesetzten Wert (Tiefe/Hub/Sensation).
Ohne angeschlossene Remote sind die Eingaenge offen -> Stoerimpulse -> Werte springen (+1).
Wir haben keine OSSM-Remote: der aktive Wert bleibt einfach, wie er per BLE gesetzt wurde.
"""
import sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
a = "        encoderValue = encoder.readEncoder();\n"
if s.count(a) != 1:
    sys.exit(f"Patch-Stelle nicht eindeutig ({s.count(a)})")
s = s.replace(a, """        // Ohne OSSM-Remote: Encoder ignorieren, aktiven Wert unveraendert lassen (O6)
        switch (session.playControl) {
            case PlayControls::STROKE: encoderValue = settings.stroke; break;
            case PlayControls::SENSATION: encoderValue = settings.sensation; break;
            case PlayControls::DEPTH: encoderValue = settings.depth; break;
            case PlayControls::BUFFER: encoderValue = settings.buffer; break;
            default: encoderValue = encoder.readEncoder(); break;
        }
""")
open(p, "w", encoding="utf-8").write(s)
print("play_controls.cpp gepatcht")
