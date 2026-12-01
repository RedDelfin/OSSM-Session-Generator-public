#!/usr/bin/env python3
"""Patcht Stock V1 (065c1c7) homing.cpp auf OSSM-Stroke-artige Erkennung + Diagnose-Ausgabe.

Aenderungen (nur homing.cpp):
 - Strom: 25 Messungen ohne Pause (wie OSSM-Stroke, ~3 ms) statt 50 mit je 1 ms Pause.
 - Bei Ueberschreiten: forceStop() (sofort) statt stopMove() (abbremsen).
 - Diagnose: Offset, Strom alle 100 ms und Ausloesewert per printf auf USB (115200).
Schwelle selbst kommt aus Config.h (separat gesetzt).
"""
import sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()

def rep(a, b):
    global s
    if s.count(a) != 1:
        sys.exit(f"Patch-Stelle nicht eindeutig: {a[:60]!r} ({s.count(a)})")
    s = s.replace(a, b)

rep('''    calibration.currentSensorOffset = (getAnalogAveragePercent(
        SampleOnPin{Pins::Driver::currentSensorPin, 1000}));
}''', '''    calibration.currentSensorOffset = (getAnalogAveragePercent(
        SampleOnPin{Pins::Driver::currentSensorPin, 1000}));
    printf("[DIAG] Stroke-Homing V1 1.0.39, Schwelle %.2f, Offset %.2f\\n",
           (double)Config::Driver::sensorlessCurrentLimit,
           (double)calibration.currentSensorOffset);
}''')

rep('''        float current = getAnalogAveragePercent(
                            SampleOnPin{Pins::Driver::currentSensorPin, 50}) -
                        calibration.currentSensorOffset;''', '''        // OSSM-Stroke-Art: 25 Messungen ohne Pause (schnelle Reaktion)
        long rawSum = 0;
        for (int i = 0; i < 25; i++) rawSum += analogRead(Pins::Driver::currentSensorPin);
        float current = 100.0f * ((float)rawSum / 25.0f) / 4096.0f -
                        calibration.currentSensorOffset;
        {
            static uint32_t lastPrint = 0;
            if (millis() - lastPrint >= 100) {
                lastPrint = millis();
                printf("[DIAG] t=%lu pos=%.1fmm I=%.2f\\n", (unsigned long)msPassed,
                       (double)stepper->getCurrentPosition() / (double)(1_mm), (double)current);
            }
        }''')

rep('''        stepper->stopMove();''', '''        printf("[DIAG] AUSGELOEST t=%lu pos=%.1fmm I=%.2f\\n", (unsigned long)msPassed,
               (double)stepper->getCurrentPosition() / (double)(1_mm), (double)current);
        stepper->forceStop();''')

rep('''            vTaskDelay(10);  // Increased from 1ms to 10ms to reduce CPU load''',
    '''            vTaskDelay(2);  // Diagnose: schneller pruefen''')

if "--quiet" in sys.argv:   # Release: Verhalten gleich, nur keine Diagnose-Ausgaben
    s = s.replace('printf("[DIAG]', 'if (0) printf("[DIAG]')
open(p, "w", encoding="utf-8").write(s)
print("homing.cpp gepatcht" + (" (ohne Diagnose)" if "--quiet" in sys.argv else ""))
