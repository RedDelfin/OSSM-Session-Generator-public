"""Generator-Patch (N20, 29.11.2026): Motor-Typ und Hoechstgeschwindigkeit im OSSM-Status.

Laeuft nach patch_bpm_keepout_rail.py. Setzt in Config.h OSSM_MOTOR (Kurzname) und haengt an das
Status-JSON am Ende an:
  "vm": Hoechstgeschwindigkeit in mm/s (Config::Driver::maxSpeedMmPerSecond, aus maxRPM),
  "mo": Motor-Kurzname (z. B. "iHSV57", "57AIM30").
M5 (ab gen-s18) rechnet seine Geschwindigkeits-Grenzen mit "vm" statt fest 1600 mm/s.
Geaenderte Stock-Dateien: src/constants/Config.h, src/ossm/OSSM.cpp (CERN-OHL-S, Aenderung 29.11.2026).

Aufruf: patch_motor_info.py <Software-Verzeichnis> <Motor-Kurzname>
"""
import os
import re
import sys

root = sys.argv[1]
motor = sys.argv[2] if len(sys.argv) > 2 else "?"
if not re.fullmatch(r"[A-Za-z0-9_.-]{1,16}", motor):
    sys.exit("Motor-Kurzname ungueltig: " + motor)


def patch(rel, pairs):
    p = os.path.join(root, rel)
    s = open(p, encoding="utf-8").read()
    for a, b in pairs:
        if s.count(a) != 1:
            sys.exit(f"{rel}: Patch-Stelle nicht eindeutig: {a[:70]!r} ({s.count(a)})")
        s = s.replace(a, b)
    open(p, "w", encoding="utf-8").write(s)
    print(f"{rel} gepatcht")


patch("src/constants/Config.h", [(
    "#endif  // OSSM_SOFTWARE_CONFIG_H",
    f'// Generator-Patch N20: Motor-Kurzname im Status\n#ifndef OSSM_MOTOR\n#define OSSM_MOTOR "{motor}"\n#endif\n\n#endif  // OSSM_SOFTWARE_CONFIG_H')])

# Am ENDE anhaengen: eine abgeschnittene Notify-Meldung (MTU) verliert dann nur vm/mo, nie state/speed usw.
# Die M5 rechnet ohne vm mit 1600 mm/s (Stand vor N20).
patch("src/ossm/OSSM.cpp", [(
    '           ",\\"sessionId\\":\\"" + sessionId + "\\"}";\n',
    '           ",\\"sessionId\\":\\"" + sessionId + "\\"" +\n'
    '           ",\\"vm\\":" + String((int)Config::Driver::maxSpeedMmPerSecond) +\n'
    '           ",\\"mo\\":\\"" OSSM_MOTOR "\\"}";\n')])
print("fertig, Motor", motor)
