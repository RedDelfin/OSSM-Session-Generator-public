#!/usr/bin/env python3
"""Patcht Stock V1 (nach patch_bpm_keepout_rail.py): Tiefe/Hub in mm (23.11.2026).

 1. set:dmm:<Zehntel-mm>  Tiefe,  z. B. set:dmm:725 = 72,5 mm ab vorderem Ende des nutzbaren Wegs
    set:hmm:<Zehntel-mm>  Hub
    Stock nimmt nur ganze % (bei 147 mm nutzbarem Weg 1,5 mm, bei langer Schiene mehr).
    Intern sind settings.depth/stroke Kommazahlen; die mm werden auf % des nutzbaren Wegs
    (Schiene - 2 x Abstand) umgerechnet.
 2. Sicherheit: nur 1-4 Ziffern (0..9999); ohne Homing (nutzbarer Weg unbekannt) verworfen;
    gekappt auf 0..nutzbarer Weg; StrokeEngine kappt zusaetzlich auf Min/Max-Step (Abstand).
 3. Status vorn: "dmm"/"hmm" (mm, 1 Nachkommastelle). Fingerabdruck in Zehntel-%,
    damit auch Bruchteile eine Statusmeldung ausloesen.

Aufruf: patch_len_mm.py <Software-Verzeichnis>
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


patch("src/services/communication/command.hpp", [
    ("set:(speed|stroke|depth|sensation|buffer|pattern|bpm):\\d+",
     "set:(speed|stroke|depth|sensation|buffer|pattern|bpm|dmm|hmm):\\d+"),
])

patch("src/command/commands.hpp", [
    ("    setSpeed,\n    setBpm,\n", "    setSpeed,\n    setBpm,\n    setDepthMm,\n    setStrokeMm,\n"),
    ("    if (command == \"bpm\") {   // Generator-Patch: Zehntel-BPM 0..6000\n",
     """    if (command == "dmm" || command == "hmm") {   // Generator-Patch: Zehntel-mm 0..9999
        if (value < 0 || value > 9999 || valueStr != String(value)) {
            ESP_LOGI("COMMANDS", "Invalid mm: %s", str.c_str());
            return {Commands::ignore, 0, 0};
        }
        return {command == "dmm" ? Commands::setDepthMm : Commands::setStrokeMm, value, 0};
    }
    if (command == "bpm") {   // Generator-Patch: Zehntel-BPM 0..6000
"""),
])

patch("src/ossm/OSSM.cpp", [
    ("// Global OSSM pointer (kept for backward compatibility during migration)\n",
     """// Generator-Patch (mm): nutzbarer Weg = Schiene - 2 x Abstand, <= 0 = nicht gehomt
static float ossmUsableMm() {
    const float rail = fabsf(float(calibration.measuredStrokeSteps) / float(1_mm));
    return rail - 2.0f * OSSM_KEEPOUT_MM;
}
static bool ossmMmToPct(int tenths, float* outPct) {
    const float usable = ossmUsableMm();
    if (!(usable > 1.0f)) return false;
    float mm = tenths / 10.0f;
    if (mm < 0.0f) mm = 0.0f;
    if (mm > usable) mm = usable;
    float pct = mm * 100.0f / usable;
    if (pct > 100.0f) pct = 100.0f;
    *outPct = pct;
    return true;
}

// Global OSSM pointer (kept for backward compatibility during migration)
"""),
    ("        case Commands::setStroke:\n",
     """        case Commands::setDepthMm: {
            float pct;
            if (!ossmMmToPct(command.value, &pct)) break;   // nicht gehomt -> verwerfen
            session.playControl = PlayControls::DEPTH;
            encoder.setEncoderValue((int)(pct + 0.5f));
            settings.depth = pct;
            break;
        }
        case Commands::setStrokeMm: {
            float pct;
            if (!ossmMmToPct(command.value, &pct)) break;
            session.playControl = PlayControls::STROKE;
            encoder.setEncoderValue((int)(pct + 0.5f));
            settings.stroke = pct;
            break;
        }
        case Commands::setStroke:
"""),
    ('           ",\\"bpm\\":" + String(ossmBpmTenths / 10.0f, 1) +\n',
     '           ",\\"bpm\\":" + String(ossmBpmTenths / 10.0f, 1) +\n'
     '           ",\\"dmm\\":" + String(settings.depth * 0.01f * fmaxf(ossmUsableMm(), 0.0f), 1) +\n'
     '           ",\\"hmm\\":" + String(settings.stroke * 0.01f * fmaxf(ossmUsableMm(), 0.0f), 1) +\n'),
    ("    output += String((int)settings.stroke) + \":\";\n",
     "    output += String((int)(settings.stroke * 10.0f)) + \":\";   // Generator-Patch: Zehntel-%\n"),
    ("    output += String((int)settings.depth) + \":\";\n",
     "    output += String((int)(settings.depth * 10.0f)) + \":\";   // Generator-Patch: Zehntel-%\n"),
])
