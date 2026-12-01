// =====================================================================
//  Haenger-Schutz der M5 (Entscheidung E10)
//
//  loop() (und lange Warte-Schleifen der UI) melden sich per genGuardFeed().
//  Ein eigener Task prueft das alle 100 ms (nur solange die Maschine laeuft, OSSM_On):
//   - kein Lebenszeichen seit GEN_GUARD_CUT_MS und OSSM verbunden
//       -> BLE zur OSSM trennen. Stock reagiert mit go:menu = Notstopp.
//   - danach weiter kein Lebenszeichen bis GEN_GUARD_RESTART_MS
//       -> M5 neu starten.
//  Nach dem Neustart startet nichts von selbst (Verbinden nur per Hand).
//  Test: Befehl TEST:HANG vom iPhone blockiert loop() fuer 8 s.
// =====================================================================
#pragma once
#include <stdint.h>

#define GEN_GUARD_CUT_MS      2000
#define GEN_GUARD_RESTART_MS  4000
#define GEN_GUARD_SETTLE_MS   15000   // nach Verbinden erst so spaet scharf

void genGuardInit();   // in setup() starten
void genGuardFeed();   // Lebenszeichen (loop() und lange UI-Schleifen)
