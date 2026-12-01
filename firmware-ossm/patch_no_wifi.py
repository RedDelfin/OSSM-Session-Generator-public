#!/usr/bin/env python3
"""Generator-Patch: WLAN (WiFiManager) und MQTT beim Start nicht initialisieren.

Grund (21.11.2026): ESP32 teilt das Funkmodul zwischen WLAN und BLE. Laeuft WLAN mit,
bekommt BLE nur Zeitscheiben -> verzoegerte Antworten an die M5. Wir nutzen beides nicht.
Aufruf: patch_no_wifi.py <Software-Verzeichnis>
"""
import os
import sys

root = sys.argv[1]
p = os.path.join(root, "src/main.cpp")
s = open(p, encoding="utf-8").read()
a = "                    initWM();\n                    initMQTT();\n"
if s.count(a) != 1:
    sys.exit("main.cpp: initWM/initMQTT-Stelle nicht eindeutig")
s = s.replace(a, "                    // Generator-Patch: kein WLAN/MQTT (BLE-Funkzeit)\n")
open(p, "w", encoding="utf-8").write(s)
print("main.cpp gepatcht (kein WLAN/MQTT)")
