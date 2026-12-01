// Stabilitaets-Diagnose, siehe gen_diag.h
#include "gen_diag.h"

#include <esp_system.h>
#include <esp_attr.h>
#include <esp_heap_caps.h>
#include <sdkconfig.h>
#include <M5Unified.h>
#include "gen_link.h"
#include "communication/BleComm.h"
#include "screens/ScreenHandler.h"   // screenBatteryLevel()
#if defined(CONFIG_ESP_COREDUMP_ENABLE_TO_FLASH) && defined(CONFIG_ESP_COREDUMP_DATA_FORMAT_ELF)
#include <esp_core_dump.h>
#define GEN_DIAG_COREDUMP 1
#endif

#define GEN_DIAG_MAGIC 0x47454E44u   // "GEND"

struct DiagRtc {
  uint32_t magic;
  uint32_t upS;        // Laufzeit in s
  uint32_t maxLoopMs;  // laengster loop()
  uint32_t stalls;     // Haenger
  uint8_t stage;       // aktuelle loop()-Stelle
  uint8_t mark;        // aktuelle Merkstelle
  uint8_t guard;       // 1 = Guard hat neu gestartet
  uint8_t stallStage;  // Stelle beim laengsten Haenger
  uint32_t guardAgeMs;
};
RTC_NOINIT_ATTR static DiagRtc s_rtc;
static DiagRtc s_prev;
static bool s_havePrev = false;
static int s_reason = 0;
static char s_core[96] = "";

static volatile uint8_t s_stage = 0, s_mark = 0;
static TaskHandle_t s_mainTask = nullptr;   // nur loop()-Task setzt Merkstellen
static uint32_t s_loopStartMs = 0, s_maxLoopMs = 0, s_stalls = 0, s_lastPrintMs = 0;
static uint8_t s_stallStage = 0;
// Stelle mit der laengsten Zeit im aktuellen Durchlauf (21.11.: vorher immer "delay")
static uint32_t s_segStartMs = 0, s_segMaxMs = 0;
static uint8_t s_segMaxStage = 0;

const char* genDiagStageName(uint8_t s) {
  switch (s) {
    case DG_POWER: return "power";
    case DG_M5UPD: return "m5update";
    case DG_LVGL: return "lvgl";
    case DG_BTN: return "tasten";
    case DG_GUARD: return "guard";
    case DG_GEN: return "generator";
    case DG_RAIL: return "schiene";
    case DG_SCREENS: return "screens";
    case DG_DELAY: return "delay";
    case MK_READ_STATE: return "ble_lese_status";
    case MK_READ_CMD: return "ble_lese_antwort";
    case MK_QUEUE_MUTEX: return "ble_mutex";
    case MK_WAIT_CONFIRM: return "ble_warte_bestaetigung";
    case MK_CONNECT: return "ble_verbinden";
    case MK_SCAN: return "ble_scan";
    case MK_TX_WRITE: return "ble_senden";
    default: return "-";
  }
}

void genDiagInit() {
  s_mainTask = xTaskGetCurrentTaskHandle();
  s_reason = (int)esp_reset_reason();
  const bool keep = s_reason != ESP_RST_POWERON && s_reason != ESP_RST_BROWNOUT &&
                    s_reason != ESP_RST_UNKNOWN;
  if (keep && s_rtc.magic == GEN_DIAG_MAGIC) { s_prev = s_rtc; s_havePrev = true; }
  memset(&s_rtc, 0, sizeof(s_rtc));
  s_rtc.magic = GEN_DIAG_MAGIC;

#ifdef GEN_DIAG_COREDUMP
  esp_core_dump_summary_t* sum = (esp_core_dump_summary_t*)malloc(sizeof(esp_core_dump_summary_t));
  if (sum) {
    if (esp_core_dump_get_summary(sum) == ESP_OK) {
      int n = snprintf(s_core, sizeof(s_core), "%s pc=%08lx", sum->exc_task, (unsigned long)sum->exc_pc);
      for (uint32_t i = 0; i < sum->exc_bt_info.depth && i < 4 && n > 0 && n < (int)sizeof(s_core) - 10; i++)
        n += snprintf(s_core + n, sizeof(s_core) - n, " %08lx", (unsigned long)sum->exc_bt_info.bt[i]);
    }
    free(sum);
  }
#endif

  Serial.printf("[DIAG] Start-Grund %d", s_reason);
  if (s_havePrev)
    Serial.printf(", vorher %lu s gelaufen, Stelle %s/%s, Guard %d (%lu ms), max Schleife %lu ms, Haenger %lu",
                  (unsigned long)s_prev.upS, genDiagStageName(s_prev.stage), genDiagStageName(s_prev.mark),
                  s_prev.guard, (unsigned long)s_prev.guardAgeMs, (unsigned long)s_prev.maxLoopMs,
                  (unsigned long)s_prev.stalls);
  if (s_core[0]) Serial.printf(", Coredump: %s", s_core);
  Serial.println();
}

void genDiagLoopBegin() { s_loopStartMs = s_segStartMs = millis(); s_segMaxMs = 0; s_segMaxStage = 0; }

void genDiagLoopEnd() {
  const uint32_t now = millis();
  const uint32_t d = now - s_loopStartMs;
  if (d > s_maxLoopMs) { s_maxLoopMs = d; s_stallStage = s_segMaxStage; }
  if (d > GEN_DIAG_STALL_MS) {
    s_stalls++;
    Serial.printf("[DIAG] Schleife hing %lu ms bei %s (%lu ms)\n", (unsigned long)d,
                  genDiagStageName(s_segMaxStage), (unsigned long)s_segMaxMs);
  }
  s_rtc.upS = now / 1000;
  s_rtc.maxLoopMs = s_maxLoopMs;
  s_rtc.stalls = s_stalls;
  s_rtc.stallStage = s_stallStage;
  if (now - s_lastPrintMs >= 10000) {
    s_lastPrintMs = now;
    Serial.printf("[DIAG] up=%lu s heap=%u min=%u max_schleife=%lu ms (%s) haenger=%lu akku=%d mV laden=%d takt_iphone=%.2f takt_ossm=%.2f\n",
                  (unsigned long)(now / 1000), (unsigned)heap_caps_get_free_size(MALLOC_CAP_8BIT),
                  (unsigned)heap_caps_get_minimum_free_size(MALLOC_CAP_8BIT),
                  (unsigned long)s_maxLoopMs, genDiagStageName(s_stallStage), (unsigned long)s_stalls,
                  (int)M5.Power.getBatteryVoltage(), M5.Power.isCharging() == m5::Power_Class::is_charging ? 1 : 0,
                  genPhoneConnIntervalMs(), bleCommOssmConnIntervalMs());
  }
}

void genDiagStage(uint8_t s) {
  const uint32_t now = millis();
  if (s_stage && now - s_segStartMs > s_segMaxMs) { s_segMaxMs = now - s_segStartMs; s_segMaxStage = s_stage; }
  s_segStartMs = now;
  s_stage = s; s_rtc.stage = s;
}
void genDiagMark(uint8_t m) {
  if (s_mainTask && xTaskGetCurrentTaskHandle() != s_mainTask) return;
  s_mark = m; s_rtc.mark = m;
}
uint8_t genDiagGetMark() { return s_mark; }

void genDiagGuardRestart(uint32_t ageMs) {
  s_rtc.guard = 1;
  s_rtc.guardAgeMs = ageMs;
  s_rtc.upS = millis() / 1000;
  Serial.printf("[DIAG] Guard-Neustart: loop() %lu ms bei %s / %s\n", (unsigned long)ageMs,
                genDiagStageName(s_stage), genDiagStageName(s_mark));
}

void genDiagClear() {
  s_havePrev = false;
  s_core[0] = 0;
#ifdef GEN_DIAG_COREDUMP
  esp_core_dump_image_erase();
#endif
}

String genDiagJson() {
  char b[300];
  const uint32_t now = millis();
  int n = snprintf(b, sizeof(b),
                   "{\"v\":\"d1\",\"up\":%lu,\"rr\":%d,\"hf\":%u,\"hm\":%u,\"lp\":%lu,\"lps\":\"%s\",\"lc\":%lu,"
                   "\"st\":\"%s\",\"mk\":\"%s\",\"bv\":%d,\"bp\":%d,\"ch\":%d,\"ci\":%.2f,\"co\":%.2f",
                   (unsigned long)(now / 1000), s_reason, (unsigned)(heap_caps_get_free_size(MALLOC_CAP_8BIT) / 1024),
                   (unsigned)(heap_caps_get_minimum_free_size(MALLOC_CAP_8BIT) / 1024), (unsigned long)s_maxLoopMs,
                   genDiagStageName(s_stallStage), (unsigned long)s_stalls, genDiagStageName(s_stage),
                   genDiagStageName(s_mark), (int)M5.Power.getBatteryVoltage(), screenBatteryLevel(),   // bp: Akku % (26.11.)
                   M5.Power.isCharging() == m5::Power_Class::is_charging ? 1 : 0,
                   genPhoneConnIntervalMs(), bleCommOssmConnIntervalMs());
  if (s_havePrev && n > 0 && n < (int)sizeof(b))
    n += snprintf(b + n, sizeof(b) - n, ",\"pu\":%lu,\"pg\":\"%s\",\"pm\":\"%s\",\"pw\":%d,\"pa\":%lu,\"pl\":%lu",
                  (unsigned long)s_prev.upS, genDiagStageName(s_prev.stage), genDiagStageName(s_prev.mark),
                  s_prev.guard, (unsigned long)s_prev.guardAgeMs, (unsigned long)s_prev.maxLoopMs);
  if (s_core[0] && n > 0 && n < (int)sizeof(b))
    n += snprintf(b + n, sizeof(b) - n, ",\"cd\":\"%s\"", s_core);
  if (n > 0 && n < (int)sizeof(b) - 1) { b[n] = '}'; b[n + 1] = 0; }
  else { b[sizeof(b) - 2] = '}'; b[sizeof(b) - 1] = 0; }
  return String(b);
}
