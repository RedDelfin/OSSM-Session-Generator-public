// Haenger-Schutz, siehe gen_guard.h
#include "gen_guard.h"

#include <Arduino.h>
#include "communication/BleComm.h"
#include "config/debug.h"
#include "gen_diag.h"

static volatile uint32_t s_aliveMs = 0;
static TaskHandle_t s_task = nullptr;

void genGuardFeed() { s_aliveMs = millis(); }

static void genGuardTask(void*) {
  bool cut = false;
  bool wasConn = false;
  uint32_t connSinceMs = 0;
  for (;;) {
    vTaskDelay(pdMS_TO_TICKS(100));
    const uint32_t now = millis();
    // gen-s18a (01.12.2026): s_aliveMs wird auf dem anderen Kern gesetzt und kann 1 ms NACH 'now' liegen ->
    // ohne Vorzeichen wuerde now - s_aliveMs zu 4294967295 ("riesiger Haenger") -> sofortiger Fehl-Neustart
    // waehrend der Fahrt (gesehen 01.12., T111). Negative Differenz = gerade gefuettert = 0.
    const int32_t ageS = (int32_t)(now - s_aliveMs);
    const uint32_t age = ageS > 0 ? (uint32_t)ageS : 0;
    // Nach (Wieder-)Verbinden meldet die Stock-OSSM ggf. noch ihren alten Speed (>0),
    // waehrend Marcos Verbindungsablauf loop() blockiert -> sonst Neustart-Schleife.
    // Deshalb erst GEN_GUARD_SETTLE_MS nach dem Verbinden scharf.
    const bool conn = bleCommIsConnected();
    if (conn && !wasConn) connSinceMs = now;
    wasConn = conn;
    if (!cut && conn && now - connSinceMs < GEN_GUARD_SETTLE_MS) continue;
    // Nur scharf, solange die Maschine laeuft. Marcos Verbinden/Moduswechsel
    // blockieren loop() absichtlich mehrere Sekunden (Scan, Muster laden) –
    // bei stehender Maschine ist das ungefaehrlich und darf nicht neu starten.
    if (age < GEN_GUARD_CUT_MS || (!cut && !OSSM_On)) {
      cut = false;
      continue;
    }
    if (!cut && bleCommIsConnected()) {
      Serial.printf("[GUARD] loop() seit %lu ms ohne Lebenszeichen -> BLE zur OSSM trennen\n",
                    (unsigned long)age);
      Serial.printf("[GUARD] Stelle: %s\n", genDiagStageName(genDiagGetMark()));
      bleCommForceDisconnect();
      cut = true;
    }
    if (cut && age >= GEN_GUARD_RESTART_MS) {
      genDiagGuardRestart(age);
      Serial.println("[GUARD] loop() haengt weiter -> Neustart");
      Serial.flush();
      esp_restart();
    }
  }
}

void genGuardInit() {
  if (s_task) return;
  genGuardFeed();
  // Kern 0, hohe Prioritaet: laeuft auch, wenn loop() (Kern 1) haengt.
  xTaskCreatePinnedToCore(genGuardTask, "genGuard", 3072, nullptr, 5, &s_task, 0);
}
