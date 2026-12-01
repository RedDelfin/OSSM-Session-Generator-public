#!/usr/bin/env python3
"""Patcht Stock V1 (nach patch_bpm_keepout_rail.py und patch_len_mm.py): schnelles Nachfahren, einmalig (26.11.2026).

Bei Speed 0 faehrt die OSSM einer Tiefenaenderung mit OSSM_FOLLOW_MMS (20 mm/s) nach.
Fuer „Er kommt“/Edge (Halten direkt nach den Stoessen) ist das zu langsam.

 1. set:fms:<mm/s>  (5..150): die NAECHSTE Nachfahrt bei Speed 0 laeuft mit diesem Tempo.
    Einmalig: danach (naechste Tiefenaenderung im Stand) wieder OSSM_FOLLOW_MMS.
    Werte ausserhalb 5..150 werden verworfen. 0 = vorgemerktes schnelles Nachfahren loeschen.
 2. BLE getrennt -> vorgemerktes schnelles Nachfahren geloescht.
 3. Beschleunigung bleibt wie Stock bei setupDepth (max/10), StrokeEngine-Grenzen bleiben.

Aufruf: patch_follow_fast.py <Software-Verzeichnis>
"""
import os
import sys

root = sys.argv[1]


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
    "extern volatile bool ossmBpmDirty;\n",
    "extern volatile bool ossmBpmDirty;\n"
    "#ifndef OSSM_FOLLOW_FAST_MAX\n#define OSSM_FOLLOW_FAST_MAX 150   // set:fms Obergrenze mm/s\n#endif\n"
    "extern volatile int ossmFollowFastMms;   // >0: naechste Nachfahrt bei Speed 0 mit diesem Tempo (einmalig)\n")])

patch("src/services/communication/command.hpp", [
    ("set:(speed|stroke|depth|sensation|buffer|pattern|bpm|dmm|hmm):\\d+",
     "set:(speed|stroke|depth|sensation|buffer|pattern|bpm|dmm|hmm|fms):\\d+"),
])

patch("src/command/commands.hpp", [
    ("    setDepthMm,\n", "    setDepthMm,\n    setFollowFast,\n"),
    ("    if (command == \"dmm\" || command == \"hmm\") {",
     """    if (command == "fms") {   // Generator-Patch: schnelles Nachfahren einmalig, mm/s
        if (valueStr != String(value) || (value != 0 && (value < 5 || value > 150))) {
            ESP_LOGI("COMMANDS", "Invalid fms: %s", str.c_str());
            return {Commands::ignore, 0, 0};
        }
        return {Commands::setFollowFast, value, 0};
    }
    if (command == "dmm" || command == "hmm") {"""),
])

patch("src/ossm/OSSM.cpp", [
    ("volatile bool ossmBpmDirty = false;\n",
     "volatile bool ossmBpmDirty = false;\nvolatile int ossmFollowFastMms = 0;\n"),
    ("        case Commands::setDepthMm: {",
     """        case Commands::setFollowFast:
            ossmFollowFastMms = command.value;   // 0 = loeschen, sonst 5..150 (Parser prueft)
            break;
        case Commands::setDepthMm: {"""),
])

patch("src/ossm/stroke_engine/stroke_engine.cpp", [
    ("""            if (settings.speed < 0.1f && Stroker.getState() == READY)
                Stroker.setupDepth(OSSM_FOLLOW_MMS, false);
""",
     """            if (settings.speed < 0.1f) {
                // Generator-Patch: einmalig schnell (set:fms), danach wieder langsam.
                // Lief eine schnelle Nachfahrt, setzt die naechste Aenderung das Tempo zurueck.
                static bool fastUsed = false;
                const int fms = ossmFollowFastMms;
                if (fms > 0 && fms <= OSSM_FOLLOW_FAST_MAX &&
                    (Stroker.getState() == READY || Stroker.getState() == SETUPDEPTH)) {
                    ossmFollowFastMms = 0;
                    fastUsed = true;
                    Stroker.setupDepth((float)fms, false);
                } else if (Stroker.getState() == READY || fastUsed) {
                    fastUsed = false;
                    Stroker.setupDepth(OSSM_FOLLOW_MMS, false);
                }
            }
"""),
])

patch("src/services/communication/nimble.cpp", [
    ("            ossmBpmTenths = 0;   // Generator-Patch\n",
     "            ossmBpmTenths = 0;   // Generator-Patch\n            ossmFollowFastMms = 0;   // Generator-Patch: kein vorgemerktes schnelles Nachfahren\n"),
])
