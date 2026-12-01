#!/usr/bin/env python3
"""Patcht Stock V1 (nach patch_len_mm.py): feine Streaming-Position (23.11.2026, Etappe C-b).

 1. stream:<pos 0..100>:<ms> bleibt (Marco, Testseite alt).
    streamx:<pos 0..10000>:<ms> neu: Position in Hundertstel-% des Streaming-Fensters.
    Bei 400 mm Weg 0,04 mm statt 4 mm Aufloesung. Richtung wie Stock: 0 = tief, Maximum = flach.
 1a. Fenster (24.11.2026): tiefstes Ende = Tiefe, flachstes = Tiefe - min(Hub, Tiefe), wie StrokeEngine.
    Stock rechnete das Fenster relativ zum Restweg (tiefstes Ende = Hub + (Weg - Hub) x Tiefe) und
    konnte so tiefer als die eingestellte Tiefe fahren.
    Intern speichert die Warteschlange immer Hundertstel-%.
 2. I13: gleiche Position zweimal hintereinander -> keine Division durch 0 mehr
    (Richtung bleibt die alte).
 3. Status vorn: "spx":1 = OSSM kann streamx.

Sicherheit unveraendert: Fenster aus Tiefe/Hub, Klemme auf nutzbaren Weg (Abstand),
Stock-Grenzen Speed-%/Sensation-% (Geschwindigkeit/Beschleunigung).

Aufruf: patch_stream_mm.py <Software-Verzeichnis>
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
    ("|stream:\\d+:\\d+)", "|stream:\\d+:\\d+|streamx:\\d+:\\d+)"),
])

patch("src/services/communication/queue.h", [
    ("    uint8_t position; // 0 - 100\n",
     "    uint16_t position; // Generator-Patch: 0 - 10000 (Hundertstel-%)\n"),
])

patch("src/command/commands.hpp", [
    ("    return {Commands::streamPosition, pos, time};\n}",
     "    return {Commands::streamPosition, pos * 100, time};   // Generator-Patch: Hundertstel-%\n}\n\n"
     "// Generator-Patch: streamx:<0..10000>:<ms> (Hundertstel-% des Fensters)\n"
     "inline CommandValue streamXCommandValue(const String& str) {\n"
     "    int firstColon = str.indexOf(':');\n"
     "    int lastColon = str.lastIndexOf(':');\n"
     "    if (firstColon == -1 || lastColon == -1 || firstColon == lastColon) return {Commands::ignore, 0, 0};\n"
     "    String posStr = str.substring(firstColon + 1, lastColon);\n"
     "    String timeStr = str.substring(lastColon + 1);\n"
     "    int pos = posStr.toInt();\n"
     "    int time = timeStr.toInt();\n"
     "    if (pos < 0 || pos > 10000 || posStr != String(pos)) return {Commands::ignore, 0, 0};\n"
     "    if (time < 0 || time > 60000 || timeStr != String(time)) return {Commands::ignore, 0, 0};\n"
     "    return {Commands::streamPosition, pos, time};\n"
     "}"),
    ('    if (str.startsWith("stream:")) {\n',
     '    if (str.startsWith("streamx:")) return streamXCommandValue(str);   // Generator-Patch\n'
     '    if (str.startsWith("stream:")) {\n'),
])

patch("src/ossm/OSSM.cpp", [
    ("            // Position (0-100)\n            targetQueue.push({\n                static_cast<uint8_t>(command.value),",
     "            // Position (Generator-Patch: 0-10000 Hundertstel-%)\n            targetQueue.push({\n                static_cast<uint16_t>(command.value),"),
    ('           ",\\"bpm\\":" + String(ossmBpmTenths / 10.0f, 1) +\n',
     '           ",\\"bpm\\":" + String(ossmBpmTenths / 10.0f, 1) +\n'
     '           ",\\"spx\\":1" +\n'),
])

patch("src/ossm/streaming/streaming.cpp", [
    ("        targetPositionTime.direction = distance/abs(distance);\n",
     "        // Generator-Patch (I13): gleiche Position -> alte Richtung, keine Division durch 0\n"
     "        targetPositionTime.direction = distance > 0 ? 1 : (distance < 0 ? -1 : lastPositionTime.direction);\n"),
    ("            targetPosition = streaming_logic::scaleStreamPosition(\n"
     "                targetPositionTime.position, maxStroke, depth);",
     "            // Generator-Patch (24.11.2026): festes Fenster wie StrokeEngine. Tiefstes Ende = Tiefe,\n"
     "            // flachstes = Tiefe - min(Hub, Tiefe). Stock legte das Fenster relativ zum Restweg und konnte\n"
     "            // bei Tiefe < 100 % tiefer als die Tiefe fahren. Richtung wie Stock: 0 = tief, 10000 = flach.\n"
     "            {\n"
     "                const float uAbs = fabsf(usableSteps);\n"
     "                const float dSt = uAbs * constrain(settings.depth, 0.0f, 100.0f) / 100.0f;\n"
     "                const float hSt = uAbs * constrain(std::min(settings.stroke, settings.depth), 0.0f, 100.0f) / 100.0f;\n"
     "                const float x = dSt - (targetPositionTime.position / 10000.0f) * hSt;\n"
     "                targetPosition = (int32_t)(-gsg * x);\n"
     "            }"),
])
