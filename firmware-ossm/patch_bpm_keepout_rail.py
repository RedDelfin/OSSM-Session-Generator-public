#!/usr/bin/env python3
"""Patcht Stock V1 (065c1c7) fuer den Generator:

 1. set:bpm:<Zehntel-BPM>  (z. B. set:bpm:1205 = 120,5 BPM), OSSM-Stroke-Logik:
    StrokeEngine-Zeit pro Stoss = 60 / BPM, unabhaengig von Hub/Tiefe.
    set:bpm:0 = zurueck auf Stock-Logik (Speed-% = Spitzengeschwindigkeit).
    Start/Stopp weiter ueber set:speed (>0 laeuft, 0 stoppt). Pattern-Grenzen
    (maxRPM, Beschleunigung) bleiben aktiv.
 2. Sicherheitsabstand OSSM_KEEPOUT_MM (Standard 6 mm wie Stock) an beiden Enden.
    Tiefe/Hub-% und Streaming 0..100 beziehen sich auf den nutzbaren Weg
    (Schiene - 2 x Abstand), linear. BLE getrennt -> BPM-Modus aus.
 4. Speed 0: Stange bleibt stehen (Pause); aendert sich die Tiefe, faehrt sie mit
    OSSM_FOLLOW_MMS (20 mm/s) dorthin und folgt weiter (StrokeEngine SETUPDEPTH).
    Speed > 0 startet das Muster aus dieser Position.
 3. Status-JSON zusaetzlich: "rail" (gemessene Schiene mm), "keep" (Abstand mm),
    "bpm" (aktive Soll-BPM, 0 = %-Modus).

Aufruf: patch_bpm_keepout_rail.py <Software-Verzeichnis> [keepout_mm]
"""
import os
import sys

root = sys.argv[1]
keep = sys.argv[2] if len(sys.argv) > 2 else "6.0"


def patch(rel, pairs):
    p = os.path.join(root, rel)
    s = open(p, encoding="utf-8").read()
    for a, b in pairs:
        if s.count(a) != 1:
            sys.exit(f"{rel}: Patch-Stelle nicht eindeutig: {a[:70]!r} ({s.count(a)})")
        s = s.replace(a, b)
    open(p, "w", encoding="utf-8").write(s)
    print(f"{rel} gepatcht")


# --- gemeinsame Definitionen ---
patch("src/constants/Config.h", [(
    "#endif  // OSSM_SOFTWARE_CONFIG_H",
    f"""// Generator-Patch (OSSM Session Generator): Sicherheitsabstand + BPM-Modus
#ifndef OSSM_FOLLOW_MMS
#define OSSM_FOLLOW_MMS 20.0f   // Tiefe folgen bei Speed 0, mm/s
#endif
#ifndef OSSM_BPM_MAX_TENTHS
#define OSSM_BPM_MAX_TENTHS 2400   // max. 240 BPM, auch wenn die M5 mehr schickt
#endif
#ifndef OSSM_KEEPOUT_MM
#define OSSM_KEEPOUT_MM {float(keep):.1f}f
#endif
extern volatile int ossmBpmTenths;   // 0 = Stock-%-Modus
extern volatile bool ossmBpmDirty;

#endif  // OSSM_SOFTWARE_CONFIG_H""")])

# --- Befehl set:bpm ---
# BLE-Eingang (command.hpp) prueft per Regex und verwirft unbekannte set:-Befehle
# mit "fail:" -> bpm muss in die Liste, sonst kommt set:bpm nie im Parser an.
patch("src/services/communication/command.hpp", [
    ("set:(speed|stroke|depth|sensation|buffer|pattern):\\d+",
     "set:(speed|stroke|depth|sensation|buffer|pattern|bpm):\\d+"),
])
patch("src/command/commands.hpp", [
    ("    setSpeed,\n", "    setSpeed,\n    setBpm,\n"),
    ("    int value = valueStr.toInt();\n",
     """    int value = valueStr.toInt();
    if (command == "bpm") {   // Generator-Patch: Zehntel-BPM 0..6000
        if (value < 0 || value > 6000 || valueStr != String(value)) {
            ESP_LOGI("COMMANDS", "Invalid bpm: %s", str.c_str());
            return {Commands::ignore, 0, 0};
        }
        return {Commands::setBpm, value, 0};
    }
"""),
])

patch("src/ossm/OSSM.cpp", [
    ('#include "OSSM.h"\n',
     '#include "OSSM.h"\n#include "constants/Config.h"\n\n'
     'volatile int ossmBpmTenths = 0;\nvolatile bool ossmBpmDirty = false;\n'),
    ("        case Commands::setStroke:\n",
     """        case Commands::setBpm:
            ossmBpmTenths = command.value > OSSM_BPM_MAX_TENTHS ? OSSM_BPM_MAX_TENTHS : command.value;   // 2. Grenze
            ossmBpmDirty = true;
            break;
        case Commands::setStroke:
"""),
    # rail/keep/bpm vorn (direkt nach timestamp): eine abgeschnittene Notify-Meldung
    # (MTU) verliert sonst genau diese Werte.
    ('    return "{\\"timestamp\\":" + String((unsigned long)millis()) +\n',
     '    return "{\\"timestamp\\":" + String((unsigned long)millis()) +\n'
     '           ",\\"rail\\":" + String(fabsf(float(calibration.measuredStrokeSteps) / float(1_mm)), 1) +\n'
     '           ",\\"keep\\":" + String(OSSM_KEEPOUT_MM, 1) +\n'
     '           ",\\"bpm\\":" + String(ossmBpmTenths / 10.0f, 1) +\n'),
    # BPM in den Fingerabdruck: sonst meldet die OSSM eine BPM-Aenderung nie.
    ("    output += sessionId;\n    return output;",
     "    output += String((int)ossmBpmTenths) + \":\";   // Generator-Patch\n"
     "    output += sessionId;\n    return output;"),
])

# --- StrokeEngine: BPM-Modus ---
patch("lib/StrokeEngine/src/StrokeEngine.h", [
    ("    float getSpeed();\n",
     "    float getSpeed();\n    // Generator-Patch: feste BPM (OSSM-Stroke-Logik), 0 = aus\n"
     "    void setBpm(float bpm, bool applyNow);\n"),
    ("    float _speedPercent = 0.0f;\n", "    float _speedPercent = 0.0f;\n    float _bpm = 0.0f;\n"),
])

patch("lib/StrokeEngine/src/StrokeEngine.cpp", [
    ("float StrokeEngine::getSpeed() { return _speedPercent; }\n",
     """float StrokeEngine::getSpeed() { return _speedPercent; }

void StrokeEngine::setBpm(float bpm, bool applyNow) {
    if (xSemaphoreTake(_patternMutex, portMAX_DELAY) == pdTRUE) {
        _bpm = constrain(bpm, 0.0f, 240.0f);   // = OSSM_BPM_MAX_TENTHS / 10
        _recalcTimeOfStroke();
        pattern->setTimeOfStroke(_timeOfStroke);
        if ((_state == PATTERN) && (applyNow == true)) _applyUpdate = true;
        xSemaphoreGive(_patternMutex);
    }
}
"""),
    ("""        _timeOfStroke = 120.0f;
        return;
    }
    float desiredPeak""",
     """        _timeOfStroke = 120.0f;
        return;
    }
    if (_bpm > 0.0f) {   // Generator-Patch: ein voller Zyklus = 60 / BPM
        _timeOfStroke = constrain(60.0f / _bpm, 0.01f, 120.0f);
        return;
    }
    float desiredPeak"""),
])

# --- stroke_engine.cpp: Abstand + BPM anwenden ---
patch("src/ossm/stroke_engine/stroke_engine.cpp", [
    ("        .keepoutBoundary = 6.0};",
     "        .keepoutBoundary = OSSM_KEEPOUT_MM};\n"
     "    // Generator-Patch: % auf den nutzbaren Weg (Schiene - 2 x Abstand), linear 0..100\n"
     "    const float usableMm = abs(measuredStrokeMm) - 2.0f * OSSM_KEEPOUT_MM;"),
    ("    Stroker.setDepth(0.01f * settings.depth * abs(measuredStrokeMm), true);\n"
     "    Stroker.setStroke(0.01f * settings.stroke * abs(measuredStrokeMm), true);",
     "    Stroker.setDepth(0.01f * settings.depth * usableMm, true);\n"
     "    Stroker.setStroke(0.01f * settings.stroke * usableMm, true);"),
    ("            float newStroke = 0.01f * settings.stroke * abs(measuredStrokeMm);",
     "            float newStroke = 0.01f * settings.stroke * usableMm;"),
    ("            float newDepth = 0.01f * settings.depth * abs(measuredStrokeMm);",
     "            float newDepth = 0.01f * settings.depth * usableMm;"),
    ("            lastSetting.speed = settings.speed;\n        }\n",
     """            lastSetting.speed = settings.speed;
        }
        if (ossmBpmDirty) {   // Generator-Patch: set:bpm
            ossmBpmDirty = false;
            Stroker.setBpm(ossmBpmTenths / 10.0f, true);
        }
"""),
    ('#include "constants/UserConfig.h"\n', '#include "constants/UserConfig.h"\n#include "constants/Config.h"\n'),
    # Tiefe folgen bei Speed 0 (OSSM-Stroke "Setup Depth"), immer aktiv:
    # Pause = stehen bleiben; erst eine Tiefenaenderung faehrt langsam dorthin.
    ("""            if (settings.speed < 0.1f) {
                Stroker.stopMotion();
            } else if (Stroker.getState() == READY) {""",
     """            if (settings.speed < 0.1f) {
                if (Stroker.getState() == PATTERN) Stroker.stopMotion();
            } else if (Stroker.getState() == READY ||
                       Stroker.getState() == SETUPDEPTH) {"""),
    ("""            Stroker.setDepth(newDepth, false);
""",
     """            Stroker.setDepth(newDepth, false);   // in SETUPDEPTH: faehrt mit
            if (settings.speed < 0.1f && Stroker.getState() == READY)
                Stroker.setupDepth(OSSM_FOLLOW_MMS, false);
"""),
])

# --- Streaming: 0..100 auf den nutzbaren Weg (statt Enden abzuschneiden) ---
patch("src/ossm/streaming/streaming.cpp", [
    ("""        int32_t maxStroke = streaming_logic::calculateMaxStroke(
            settings.stroke, settings.depth,
            calibration.measuredStrokeSteps);""",
     """        // Generator-Patch: nutzbarer Weg = Schiene - 2 x Abstand (Bereich [-m+k, -k])
        const float gm = calibration.measuredStrokeSteps;
        const float gsg = gm < 0 ? -1.0f : 1.0f;
        const float gk = OSSM_KEEPOUT_MM * (1_mm);
        const float usableSteps = gm - gsg * 2.0f * gk;
        int32_t maxStroke = streaming_logic::calculateMaxStroke(
            settings.stroke, settings.depth, usableSteps);"""),
    ("""            calibration.measuredStrokeSteps, maxStroke, settings.depth);""",
     """            usableSteps, maxStroke, settings.depth);"""),
    ("""            targetPosition = streaming_logic::scaleStreamPosition(
                targetPositionTime.position, maxStroke, depth);
""",
     """            targetPosition = streaming_logic::scaleStreamPosition(
                targetPositionTime.position, maxStroke, depth);
            {   // Generator-Patch: um Abstand verschieben + Sicherheitsklemme
                targetPosition -= (int32_t)(gsg * gk);
                const int32_t m = (int32_t)gm, k = (int32_t)gk;
                const int32_t lo = std::min<int32_t>(0, -m) + k;
                const int32_t hi = std::max<int32_t>(0, -m) - k;
                if (hi > lo) targetPosition = constrain(targetPosition, lo, hi);
            }
"""),
])

# --- BLE getrennt: BPM-Modus aus (sonst laeuft z. B. Marco spaeter mit alter BPM) ---
patch("src/services/communication/nimble.cpp", [
    ('#include "command/commands.hpp"\n', '#include "command/commands.hpp"\n#include "constants/Config.h"\n'),
    ("""            ossm->setBLEConnectionStatus(false);
            ossm->ble_click("go:menu");""",
     """            ossm->setBLEConnectionStatus(false);
            ossm->ble_click("go:menu");
            ossmBpmTenths = 0;   // Generator-Patch
            ossmBpmDirty = true;"""),
])
print("fertig, Abstand", keep, "mm")
