// =====================================================================
//  Stabilitaets-Diagnose der M5 (20.11.2026)
//
//  - Stelle im loop() (genDiagStage) und letzte "Merkstelle" in blockier-
//    gefaehrdetem Code (genDiagMark), beides auch im RTC-Speicher: ueberlebt
//    Guard-Neustart, Watchdog und Absturz (nicht Stromausfall/Brownout).
//  - Laengster loop()-Durchlauf, Zahl der Haenger (> GEN_DIAG_STALL_MS),
//    freier Speicher (aktuell/Minimum).
//  - Nach Neustart: Daten des vorigen Laufs + Coredump-Kurzfassung (Absturz).
//  - Ausgabe: eigene BLE-Characteristic (JSON, alle 2 s) und seriell alle 10 s.
// =====================================================================
#pragma once
#include <stdint.h>
#include <Arduino.h>

#define GEN_DIAG_STALL_MS 500

// Stellen im loop()
enum : uint8_t {
  DG_POWER = 1, DG_M5UPD, DG_LVGL, DG_BTN, DG_GUARD, DG_GEN, DG_RAIL, DG_SCREENS, DG_DELAY
};
// Merkstellen (blockierende Aufrufe)
enum : uint8_t {
  MK_NONE = 0, MK_READ_STATE = 101, MK_READ_CMD, MK_QUEUE_MUTEX, MK_WAIT_CONFIRM,
  MK_CONNECT, MK_SCAN, MK_TX_WRITE
};

void genDiagInit();                  // frueh in setup()
void genDiagLoopBegin();             // Anfang loop()
void genDiagLoopEnd();               // Ende loop()
void genDiagStage(uint8_t s);
void genDiagMark(uint8_t m);         // Merkstelle setzen (MK_NONE = verlassen)
void genDiagGuardRestart(uint32_t ageMs);   // vom Guard vor esp_restart()
String genDiagJson();                // fuer die Diag-Characteristic
void genDiagClear();                 // Coredump + Vorlauf-Daten loeschen
const char* genDiagStageName(uint8_t s);

uint8_t genDiagGetMark();
// Merkstelle fuer einen Block, stellt die vorige beim Verlassen wieder her
struct GenDiagScope {
  uint8_t prev;
  explicit GenDiagScope(uint8_t m) : prev(genDiagGetMark()) { genDiagMark(m); }
  ~GenDiagScope() { genDiagMark(prev); }
};
