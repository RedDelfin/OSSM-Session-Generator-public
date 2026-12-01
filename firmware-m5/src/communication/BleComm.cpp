#include "BleComm.h"
#include "gen/gen_diag.h"
#include "../gen/gen_guard.h"
#include "../gen/gen_rail.h"

#include <NimBLEDevice.h>
//#include <esp_heap_caps.h>
#include <freertos/FreeRTOS.h>
#include <freertos/semphr.h>
#include <freertos/task.h>
#include <cstring>
#include <queue>

#include "CommManager.h"
#include "../config/debug.h"
#include "../main.h"
#include "../screens/ScreenHandler.h"
#include "../ui/ui.h"


namespace {

static const char* OSSM_BLE_DEVICE_NAME = "OSSM";
static const char* OSSM_BLE_SERVICE_UUID = "522b443a-4f53-534d-0001-420badbabe69";
static const char* OSSM_BLE_COMMAND_CHAR_UUID = "522b443a-4f53-534d-1000-420badbabe69";
static const char* OSSM_BLE_SPEED_KNOB_CHAR_UUID = "522b443a-4f53-534d-1010-420badbabe69";
static const char* OSSM_BLE_STATE_CHAR_UUID = "522b443a-4f53-534d-2000-420badbabe69";
static const char* OSSM_BLE_PATTERNS_CHAR_UUID = "522b443a-4f53-534d-3000-420badbabe69";
static const char* OSSM_BLE_PATTERN_DATA_CHAR_UUID = "522b443a-4f53-534d-3010-420badbabe69";
static const char* ADVANCED_STATUS_CHAR_UUID = "4F53534D-6164-7661-6E63-656473746174";
static const char* ADVANCED_CONFIG_CHAR_UUID = "4F53534D-6164-7661-6E63-6564636F6E66";
static const char* ADVANCED_CONTROL_CHAR_UUID = "4F53534D-6164-7661-6E63-6564636F6E74";
static const char* ADVANCED_PRESETS_CHAR_UUID = "4F53534D-6164-7661-6E63-656470727374";

// New OSSM service (4f53534d-0000-...): individual setpoint and live
// per-stroke telemetry characteristics (mirrors OSSM src/services/
// communication/nimble.h).
static const char* OSSM_NEW_SERVICE_UUID = "4f53534d-0000-0000-0000-000000000000";
static const char* OSSM_SPEED_CHAR_UUID = "4f53534d-436f-6d6d-6f6e-005370656564";
static const char* OSSM_MAXDEP_CHAR_UUID = "4f53534d-436f-6d6d-6f6e-4d6178446570";
static const char* OSSM_MINDEP_CHAR_UUID = "4f53534d-436f-6d6d-6f6e-4d696e446570";
static const char* OSSM_SENSAT_CHAR_UUID = "4f53534d-456e-6769-6e65-536174696f6e";
static const char* OSSM_SENPAT_CHAR_UUID = "4f53534d-456e-6769-6e65-50617465726e";
static const char* OSSM_STATE_CHAR_UUID = "4f53534d-5374-6174-654d-616368696e65";
static const char* OSSM_STRPOS_CHAR_UUID = "4f53534d-456e-6769-6e65-537472506f73";
static const char* OSSM_STRSPD_CHAR_UUID = "4f53534d-456e-6769-6e65-537472537064";
static const char* OSSM_STRACC_CHAR_UUID = "4f53534d-456e-6769-6e65-537472416363";

static constexpr uint32_t BLE_STATE_POLL_MS = 20;
static constexpr uint32_t BLE_STATE_FALLBACK_MS = 1000;   // Rueckfall-Lesen ohne Notify
static constexpr uint32_t BLE_STATE_RETRY_MS = 500;       // Pause nach fehlgeschlagenem Lesen
static constexpr uint32_t STATE_FRESH_TIMEOUT_MS = 1200;

enum class MachineMode {
  Unknown,
  Menu,
  Homing,
  StrokeEngine,
  SimplePenetration,
  Streaming,
  Other,
};

static bool g_bleInit = false;
static bool g_bleEnabled = false;
static NimBLEClient* g_client = nullptr;
static NimBLERemoteCharacteristic* g_cmd = nullptr;
static NimBLERemoteCharacteristic* g_speedKnob = nullptr;
static NimBLERemoteCharacteristic* g_state = nullptr;
static NimBLERemoteCharacteristic* g_patterns = nullptr;
static NimBLERemoteCharacteristic* g_patternData = nullptr;
static NimBLERemoteCharacteristic* g_adv_status = nullptr;
static NimBLERemoteCharacteristic* g_adv_config = nullptr;
static NimBLERemoteCharacteristic* g_adv_control = nullptr;
static NimBLERemoteCharacteristic* g_adv_presets = nullptr;
static NimBLERemoteCharacteristic* g_speed = nullptr;
static NimBLERemoteCharacteristic* g_maxDep = nullptr;
static NimBLERemoteCharacteristic* g_minDep = nullptr;
static NimBLERemoteCharacteristic* g_sensation = nullptr;
static NimBLERemoteCharacteristic* g_pattern = nullptr;
static NimBLERemoteCharacteristic* g_stateName = nullptr;
static NimBLERemoteCharacteristic* g_railPos = nullptr;
static NimBLERemoteCharacteristic* g_strokeSpeed = nullptr;
static NimBLERemoteCharacteristic* g_railAccel = nullptr;
static SemaphoreHandle_t g_bleMutex = nullptr;
// Diagnose: Warten auf den BLE-Mutex als Merkstelle (Haenger-Suche)
// 21.11.2026 Stabilitaet: g_bleMutex = BLE-Ein-/Ausgabe (rekursiv, darf lange dauern),
// g_queueMutex = nur Befehlsschlange, g_cacheMutex = nur Status-Kopie (beide kurz).
// Die Hauptschleife nimmt nur die kurzen Sperren -> wartet nie auf langsames BLE.
static SemaphoreHandle_t g_queueMutex = nullptr;
static SemaphoreHandle_t g_cacheMutex = nullptr;
static volatile bool g_gattReady = false;   // Zeiger auf OSSM-Characteristics gueltig
static volatile uint16_t g_ossmConnItvl = 0;  // Verbindungstakt OSSM in 1,25 ms (Diagnose)
static BaseType_t bleMutexTake() {
  GenDiagScope dg(MK_QUEUE_MUTEX);
  return xSemaphoreTakeRecursive(g_bleMutex, portMAX_DELAY);
}
static inline void queueLock() { if (g_queueMutex) xSemaphoreTake(g_queueMutex, portMAX_DELAY); }
static inline void queueUnlock() { if (g_queueMutex) xSemaphoreGive(g_queueMutex); }
static inline void cacheLock() { if (g_cacheMutex) xSemaphoreTake(g_cacheMutex, portMAX_DELAY); }
static inline void cacheUnlock() { if (g_cacheMutex) xSemaphoreGive(g_cacheMutex); }
static SemaphoreHandle_t g_modeReadyMutex = nullptr;
static TaskHandle_t g_mainTaskHandle = nullptr;
static TaskHandle_t g_pollTask = nullptr;
static TaskHandle_t g_txTask = nullptr;
static SemaphoreHandle_t g_txSem = nullptr;
static SemaphoreHandle_t g_connectMutex = nullptr;
static uint32_t g_lastConnectAttemptMs = 0;
static constexpr uint32_t BLE_CONNECT_COOLDOWN_MS = 1200;
struct TxQueueItem {
  String cmd;
  bool requireConfirm;
  bool isRealtime;
  bool needsMotionReady;
};
static std::queue<TxQueueItem> g_txQueue;
static float g_lastRunSpeed = 0.0f;
static MachineMode g_machineMode = MachineMode::Unknown;
static String g_machineStateName;
static uint32_t g_lastStateUpdateMs = 0;
static uint32_t g_lastPollInfoMs = 0;
static uint32_t g_lastRawStateLogMs = 0;
static uint32_t g_lastTelemetryLogMs = 0;
static uint32_t g_pollReadOkCount = 0;
static uint32_t g_pollReadFailCount = 0;
static float g_unpauseSpeed = 0.0f;
static float g_lastRequestedStroke = -1.0f;

struct ConfirmedMachineState {
  bool valid = false;
  String raw;
  String stateName;
  MachineMode mode = MachineMode::Unknown;
  float speed = 0.0f;
  float depth = 0.0f;
  float position = -1.0f;
  float stroke = 0.0f;
  float sensation = 0.0f;
  float pattern = 0.0f;
  float minPosition = 0.0f;
  float maxPosition = 100.0f;
  bool minMaxValid = false;   // true when min/max were present in the OSSM JSON
  float railPos = -1.0f;      // Live per-stroke rail position (% of travel), from OSSM telemetry
  float strokeSpeed = -1.0f;  // Live per-stroke cruise speed (% of max), from OSSM telemetry
  float railAccel = -1.0f;    // Acceleration used to reach strokeSpeed (% of max), from OSSM telemetry
  uint32_t revision = 0;
};

static ConfirmedMachineState g_confirmedState;
static volatile float g_ossmRailMm = -1.0f, g_ossmKeepMm = -1.0f, g_ossmBpm = -1.0f;   // OSSM GEN1
static volatile float g_ossmVmax = -1.0f;   // N20/gen-s18: Hoechstgeschwindigkeit der OSSM in mm/s ("vm"), -1 = unbekannt
// gen-s14a (22.11.2026): Home-Screen in BPM. Aktiv nur auf Home/Pattern, ohne Generator und
// nur wenn die OSSM "bpm" meldet (GEN1-Patch). Dann sind alle Speed-Werte von Marcos Home-Logik
// BPM; hier wird uebersetzt: set:bpm, danach set:speed:HOME_BPM_RUN_PCT als "laeuft"-Signal.
// Nie Speed > 0 ohne bestaetigte OSSM-BPM >= 1 (sonst Stock-%-Modus mit hoher Geschwindigkeit).
#define HOME_BPM_RUN_PCT     50
#define HOME_BPM_CAP         240.0f
#define HOME_BPM_VMAX_MMS    1600.0f
#define HOME_BPM_AMAX_MMS2   50000.0f
#define HOME_BPM_CONFIRM_MS  3000
static volatile bool g_homeBpm = false;
// 23.11.2026: OSSM GEN1 mit Tiefe/Hub in mm (set:dmm/hmm, Status dmm/hmm). -1 = nicht vorhanden
static volatile float g_ossmDmm = -1.0f, g_ossmHmm = -1.0f;
static volatile bool g_ossmSpx = false;   // OSSM kann streamx (Hundertstel-%)
static float g_homeRawSpeed = -1.0f;        // letzter roher OSSM-Speed (%)
static int g_homeBpmSentTenths = -1;
static uint32_t g_homeBpmRunPendingMs = 0;  // Start wartet auf BPM-Bestaetigung
static float homeBpmCap(float strokePct);
static float homeBpmFromRaw(float raw);
static bool queueCommand(const String& cmd, bool requireConfirm = true, bool needsMotionReady = false);

enum ParamIdx { P_SPEED = 0, P_DEPTH = 1, P_STROKE = 2, P_SENSATION = 3, P_PATTERN = 4, P_COUNT = 5 };

// Forward declaration (definition is below)
static bool bleReadStateOnce();
static bool ensureAdvancedCharacteristics(bool needConfig, bool needStatus, bool needControl, bool needPresets);

// -------------------------------------------------------
// Internal capability / parsing helpers
// -------------------------------------------------------
static bool canAdvancedRead(const NimBLERemoteCharacteristic* characteristic) {
  return characteristic && characteristic->canRead();
}

static bool canAdvancedWrite(const NimBLERemoteCharacteristic* characteristic) {
  return characteristic && (characteristic->canWrite() || characteristic->canWriteNoResponse());
}

static float extractJsonNumberValue(const String& text, const String& key) {
  String pattern = String("\"") + key + String("\"");
  int keyPos = text.indexOf(pattern);
  if (keyPos < 0) return -1.0f;

  int colonPos = text.indexOf(':', keyPos + pattern.length());
  if (colonPos < 0) return -1.0f;

  int pos = colonPos + 1;
  while (pos < text.length()) {
    char c = text.charAt(pos);
    if ((c >= '0' && c <= '9') || c == '-' || c == '.') break;
    ++pos;
  }
  if (pos >= text.length()) return -1.0f;

  int end = pos;
  while (end < text.length()) {
    char c = text.charAt(end);
    if (!((c >= '0' && c <= '9') || c == '.' || c == '-')) break;
    ++end;
  }
  if (end <= pos) return -1.0f;

  return text.substring(pos, end).toFloat();
}

static void pumpUiDuringModeWait() {
  // ensureStrokeEngineOrStreamingReady() now also runs on bleTxTask; LVGL is
  // not thread-safe, so only pump it when called back on the main UI task.
  if (g_mainTaskHandle != nullptr && xTaskGetCurrentTaskHandle() != g_mainTaskHandle) {
    return;
  }
  // Keep status icons and screen rendering responsive while mode gating loops.
  screenForceStatusStripRefreshNow();
  lv_task_handler();
  genGuardFeed();
}

static int extractPatternOptionsFromJson(const String& json, String* outOptions) {
  if (!outOptions) return 0;
  outOptions->remove(0);

  int count = 0;
  int searchPos = 0;
  while (searchPos < json.length()) {
    int nameKeyPos = json.indexOf("\"name\"", searchPos);
    if (nameKeyPos < 0) break;

    int colonPos = json.indexOf(':', nameKeyPos + 6);
    if (colonPos < 0) break;

    int startQuote = json.indexOf('"', colonPos + 1);
    if (startQuote < 0) break;

    int endQuote = json.indexOf('"', startQuote + 1);
    if (endQuote < 0) break;

    String name = json.substring(startQuote + 1, endQuote);
    name.trim();
    name.replace("\r", " ");
    name.replace("\n", " ");

    if (name.length() > 0) {
      if (outOptions->length() > 0) outOptions->concat("\n");
      outOptions->concat(name);
      ++count;
    }

    searchPos = endQuote + 1;
  }

  return count;
}

// -------------------------------------------------------
// Internal BLE client/characteristic lifecycle
// -------------------------------------------------------
static void bleResetClient() {
  // erst laufende BLE-Zugriffe abwarten, dann Zeiger ungueltig machen
  bleMutexTake();
  g_gattReady = false;
  g_cmd = nullptr;
  g_speedKnob = nullptr;
  g_state = nullptr;
  g_patterns = nullptr;
  g_patternData = nullptr;
  g_adv_status = nullptr;
  g_adv_config = nullptr;
  g_adv_control = nullptr;
  g_adv_presets = nullptr;
  g_speed = nullptr;
  g_maxDep = nullptr;
  g_minDep = nullptr;
  g_sensation = nullptr;
  g_pattern = nullptr;
  g_stateName = nullptr;
  g_railPos = nullptr;
  g_strokeSpeed = nullptr;
  g_railAccel = nullptr;

  NimBLEClient* c = g_client;
  g_client = nullptr;
  if (c) {
    if (c->isConnected()) c->disconnect();
    NimBLEDevice::deleteClient(c);
  }
  xSemaphoreGiveRecursive(g_bleMutex);
}

static bool ensureAdvancedCharacteristics(bool needConfig, bool needStatus, bool needControl, bool needPresets) {
  if (!g_client || !g_client->isConnected()) return false;
  const bool alreadyReady =
      (!needConfig || canAdvancedRead(g_adv_config)) &&
      (!needStatus || canAdvancedRead(g_adv_status)) &&
      (!needControl || canAdvancedWrite(g_adv_control)) &&
      (!needPresets || (canAdvancedRead(g_adv_presets) || canAdvancedWrite(g_adv_presets)));
  if (alreadyReady) return true;

  // Runtime service refresh (getServices(true)) is unsafe while poll/read tasks are active,
  // so AP readiness is evaluated against pointers discovered during connect.
  const bool ready =
      (!needConfig || canAdvancedRead(g_adv_config)) &&
      (!needStatus || canAdvancedRead(g_adv_status)) &&
      (!needControl || canAdvancedWrite(g_adv_control)) &&
      (!needPresets || (canAdvancedRead(g_adv_presets) || canAdvancedWrite(g_adv_presets)));
  if (!ready) {
    static uint32_t s_lastAdvDiagLogMs = 0;
    const uint32_t nowMs = millis();
    if ((nowMs - s_lastAdvDiagLogMs) > 5000U) {
      LogDebugFormatted(
          "[AP] Advanced characteristics missing/unsupported cfg=%d st=%d ctl=%d pst=%d\n",
          canAdvancedRead(g_adv_config) ? 1 : 0,
          canAdvancedRead(g_adv_status) ? 1 : 0,
          canAdvancedWrite(g_adv_control) ? 1 : 0,
          (canAdvancedRead(g_adv_presets) || canAdvancedWrite(g_adv_presets)) ? 1 : 0);
      s_lastAdvDiagLogMs = nowMs;
    }
  }

  return ready;
}

static float extractValueAfterKey(const String& text, const String& key) {
  int keyPos = text.indexOf(key);
  if (keyPos < 0) return -1.0f;
  int pos = keyPos + key.length();
  while (pos < text.length()) {
    char c = text.charAt(pos);
    if ((c >= '0' && c <= '9') || c == '-' || c == '.') break;
    ++pos;
  }
  if (pos >= text.length()) return -1.0f;
  int end = pos;
  while (end < text.length()) {
    char c = text.charAt(end);
    if (!((c >= '0' && c <= '9') || c == '.')) break;
    ++end;
  }
  return text.substring(pos, end).toFloat();
}

static bool extractJsonStringValue(const String& text, const String& key, String* outValue) {
  if (!outValue) return false;
  String pattern = String("\"") + key + String("\"");
  int keyPos = text.indexOf(pattern);
  if (keyPos < 0) return false;
  int colonPos = text.indexOf(':', keyPos + pattern.length());
  if (colonPos < 0) return false;
  int startQuote = text.indexOf('"', colonPos + 1);
  if (startQuote < 0) return false;
  int endQuote = text.indexOf('"', startQuote + 1);
  if (endQuote < 0) return false;
  *outValue = text.substring(startQuote + 1, endQuote);
  return true;
}

static int clampPercent(float value) {
  if (value < 0.0f) return 0;
  if (value > 100.0f) return 100;
  return (int)(value + 0.5f);
}

static int mapSensationToBlePercent(float value) {
  float normalized = value / 100.0f;
  if (normalized < -1.0f) normalized = -1.0f;
  if (normalized > 1.0f) normalized = 1.0f;
  float percent = (normalized + 1.0f) * 50.0f;
  return clampPercent(percent);
}

static void bleStoreUnpauseSpeed(float speedValue) {
  if (g_homeBpm) { g_unpauseSpeed = speedValue < 0 ? 0 : (speedValue > HOME_BPM_CAP ? HOME_BPM_CAP : speedValue); return; }
  g_unpauseSpeed = (float)clampPercent(speedValue);
}

static float bleGetUnpauseSpeed() {
  return g_unpauseSpeed;
}

static MachineMode parseMachineMode(const String& stateName) {
  String normalized = stateName;
  normalized.toLowerCase();

  if (normalized.startsWith("menu")) return MachineMode::Menu;
  if (normalized.startsWith("homing")) return MachineMode::Homing;
  if (normalized.startsWith("strokeengine")) return MachineMode::StrokeEngine;
  if (normalized.startsWith("simplepenetration")) return MachineMode::SimplePenetration;
  if (normalized.startsWith("streaming")) return MachineMode::Streaming;

  // Rust OSSM BLE state names report run-ready as ready/playing/paused.
  if (normalized.startsWith("ready") || normalized.startsWith("playing") || normalized.startsWith("paused")) {
    return MachineMode::StrokeEngine;
  }

  if (normalized.length() == 0) return MachineMode::Unknown;
  return MachineMode::Other;
}

static void updateCachedMachineStateLocked(const String& stateRaw);
static void updateCachedMachineState(const String& stateRaw) {
  cacheLock();
  updateCachedMachineStateLocked(stateRaw);
  cacheUnlock();
}
static void updateCachedMachineStateLocked(const String& stateRaw) {
  String parsedStateName;
  if (extractJsonStringValue(stateRaw, "state", &parsedStateName)) {
    #ifdef SHOWBLEPOLL
    if (parsedStateName != g_machineStateName) {  //if (showBlePollSerial && .....
      Serial.printf("[BLE] State changed: %s -> %s\n",
                    g_machineStateName.length() ? g_machineStateName.c_str() : "<none>",
                    parsedStateName.c_str());
    }
    #endif
    g_machineStateName = parsedStateName;
    g_machineMode = parseMachineMode(parsedStateName);
  }

  float parsedSpeed = extractJsonNumberValue(stateRaw, "speed");
  // OSSM GEN1: gemessene Schiene, Abstand, aktive BPM (fehlen bei anderer Firmware -> -1)
  {
    const float r = extractJsonNumberValue(stateRaw, "rail");
    const float k = extractJsonNumberValue(stateRaw, "keep");
    const float b = extractJsonNumberValue(stateRaw, "bpm");
    // Fehlt ein Wert (z. B. abgeschnittene Notify-Meldung), letzten Wert behalten.
    // Vor jedem Verbinden wird alles auf -1 gesetzt; getrennt liefert BPM -1.
    if (r >= 0) g_ossmRailMm = r;
    if (k >= 0) g_ossmKeepMm = k;
    if (b >= 0) g_ossmBpm = b;
    const float vm = extractJsonNumberValue(stateRaw, "vm");   // N20: steht am Ende, fehlt bei abgeschnittener Meldung
    if (vm >= 200.0f && vm <= 4000.0f) g_ossmVmax = vm;
  }
  const float msgDmm = extractJsonNumberValue(stateRaw, "dmm");
  const float msgHmm = extractJsonNumberValue(stateRaw, "hmm");
  if (msgDmm >= 0) g_ossmDmm = msgDmm;
  if (msgHmm >= 0) g_ossmHmm = msgHmm;
  if (extractJsonNumberValue(stateRaw, "spx") >= 1.0f) g_ossmSpx = true;
  if (parsedSpeed >= 0.0f) g_homeRawSpeed = parsedSpeed;
  const float rawSpeedPct = parsedSpeed;
  if (g_homeBpm && parsedSpeed >= 0.0f) parsedSpeed = homeBpmFromRaw(parsedSpeed);   // gen-s14a
  if (g_homeBpmRunPendingMs) {
    if (g_ossmBpm >= 1.0f) {
      g_homeBpmRunPendingMs = 0;
      queueCommand(String("set:speed:") + String(HOME_BPM_RUN_PCT), false, true);
    } else if (millis() - g_homeBpmRunPendingMs > HOME_BPM_CONFIRM_MS) {
      g_homeBpmRunPendingMs = 0;
      Serial.println("[BLE] Home-BPM: OSSM hat BPM nicht bestaetigt, kein Start");
    }
  }
  float parsedStroke = extractJsonNumberValue(stateRaw, "stroke");
  float parsedSensation = extractJsonNumberValue(stateRaw, "sensation");
  float parsedDepth = extractJsonNumberValue(stateRaw, "depth");
  {   // 23.11.2026: genaue Werte aus mm (Stock meldet nur ganze %)
    const float tr = genTravelMm();
    if (tr > 0 && msgDmm >= 0) parsedDepth = msgDmm * 100.0f / tr;
    if (tr > 0 && msgHmm >= 0) parsedStroke = msgHmm * 100.0f / tr;
    if (parsedDepth > 100.0f) parsedDepth = 100.0f;
    if (parsedStroke > 100.0f) parsedStroke = 100.0f;
  }
  float parsedPattern = extractJsonNumberValue(stateRaw, "pattern");
  float parsedPosition = extractJsonNumberValue(stateRaw, "position");
  float parsedMin = extractJsonNumberValue(stateRaw, "minPosition");
  float parsedMax = extractJsonNumberValue(stateRaw, "maxPosition");

  const bool valuesChanged = !g_confirmedState.valid ||
      (parsedSpeed >= 0.0f && parsedSpeed != g_confirmedState.speed) ||
      (parsedDepth >= 0.0f && parsedDepth != g_confirmedState.depth) ||
      (parsedStroke >= 0.0f && parsedStroke != g_confirmedState.stroke) ||
      (parsedSensation >= 0.0f && parsedSensation != g_confirmedState.sensation) ||
      (parsedMin >= 0.0f && parsedMin != g_confirmedState.minPosition) ||
      (parsedMax >= 0.0f && parsedMax != g_confirmedState.maxPosition);

  g_confirmedState.valid = true;
  g_confirmedState.raw = stateRaw;
  g_confirmedState.stateName = parsedStateName;
  g_confirmedState.mode = g_machineMode;
  if (parsedSpeed >= 0.0f) g_confirmedState.speed = parsedSpeed;
  if (parsedDepth >= 0.0f) g_confirmedState.depth = parsedDepth;
  if (parsedPosition >= 0.0f) g_confirmedState.position = parsedPosition;
  if (parsedStroke >= 0.0f) g_confirmedState.stroke = parsedStroke;
  if (parsedSensation >= 0.0f) g_confirmedState.sensation = parsedSensation;
  if (parsedPattern >= 0.0f) g_confirmedState.pattern = parsedPattern;
  if (parsedMin >= 0.0f) g_confirmedState.minPosition = parsedMin;
  if (parsedMax >= 0.0f) g_confirmedState.maxPosition = parsedMax;
  // Only OSSM Lite reports min/max position in its JSON; the standard OSSM
  // and OSSM-RS firmwares only send depth/stroke.
  g_confirmedState.minMaxValid = (parsedMin >= 0.0f && parsedMax >= 0.0f);
  if (valuesChanged) ++g_confirmedState.revision;

  // Keep the last nonzero OSSM speed available for MX resume after the
  // confirmed running speed drops to zero during a pause/stop.
  if (parsedSpeed > 0.5f) {
    bleStoreUnpauseSpeed(parsedSpeed);
  }

  if (rawSpeedPct >= 0.0f) {
    OSSM_On = rawSpeedPct > 0.5f;
  }

  // OSSM BLE control values are percentages (0..100); Home-BPM: Speed-Grenze in BPM.
  maxdepthinmm = 100.0f;
  speedlimit = g_homeBpm ? homeBpmCap(g_confirmedState.stroke) : 100.0f;
  g_lastStateUpdateMs = millis();
}

static bool hasFreshState() {
  if (g_lastStateUpdateMs == 0) return false;
  return (millis() - g_lastStateUpdateMs) <= STATE_FRESH_TIMEOUT_MS;
}

static void stateNotify(NimBLERemoteCharacteristic*, uint8_t* data, size_t len, bool) {
  if (!data || len == 0) return;
  String s((const char*)data, len);
  updateCachedMachineState(s);
}

// Shared handler for the new OSSM service's numeric characteristics. Each
// notification carries a single value that maps straight onto one cached
// field. The legacy JSON state path remains the fallback for everything
// else (state name, buffer, etc.) and for the OSSM_On side effects.
static void numericNotify(NimBLERemoteCharacteristic* chr, uint8_t* data, size_t len, bool) {
  if (!chr || !data || len == 0) return;
  const float value = String((const char*)data, len).toFloat();
  const NimBLEUUID uuid = chr->getUUID();
  if (uuid == NimBLEUUID(OSSM_SPEED_CHAR_UUID))       g_confirmedState.speed = value;
  else if (uuid == NimBLEUUID(OSSM_MAXDEP_CHAR_UUID)) g_confirmedState.maxPosition = value;
  else if (uuid == NimBLEUUID(OSSM_MINDEP_CHAR_UUID)) g_confirmedState.minPosition = value;
  else if (uuid == NimBLEUUID(OSSM_SENSAT_CHAR_UUID)) g_confirmedState.sensation = value;
  else if (uuid == NimBLEUUID(OSSM_SENPAT_CHAR_UUID)) g_confirmedState.pattern = value;
  else if (uuid == NimBLEUUID(OSSM_STRPOS_CHAR_UUID)) g_confirmedState.railPos = value;
  else if (uuid == NimBLEUUID(OSSM_STRSPD_CHAR_UUID)) g_confirmedState.strokeSpeed = value;
  else if (uuid == NimBLEUUID(OSSM_STRACC_CHAR_UUID)) g_confirmedState.railAccel = value;
}

static void stateNameNotify(NimBLERemoteCharacteristic*, uint8_t* data, size_t len, bool) {
  if (!data || len == 0) return;
  String s((const char*)data, len);
  cacheLock();
  g_machineStateName = s;
  g_machineMode = parseMachineMode(s);
  cacheUnlock();
}

// -------------------------------------------------------
// Internal BLE read/write helpers
// -------------------------------------------------------
static bool bleWriteCommand(const String& cmd) {
  // Pruefung unter der BLE-Sperre: Zeiger koennen sonst inzwischen geloescht sein
  if (g_bleMutex) bleMutexTake();
  bool ok = false;
  if (g_gattReady && g_cmd && g_client && g_client->isConnected())
    ok = g_cmd->writeValue((uint8_t*)cmd.c_str(), cmd.length(), false);
  if (g_bleMutex) xSemaphoreGiveRecursive(g_bleMutex);
  return ok;
}

static bool bleReadRawCharacteristic(NimBLERemoteCharacteristic* characteristic, String* outValue) {
  if (!outValue || !characteristic || !g_client || !g_client->isConnected() || !characteristic->canRead()) {
    return false;
  }

  if (g_bleMutex) bleMutexTake();
  std::string raw = characteristic->readValue();
  if (g_bleMutex) xSemaphoreGiveRecursive(g_bleMutex);

  *outValue = String(raw.c_str());
  return true;
}

static void logAdvancedSnapshotOnConnect() {
  String payload;

  auto logReadableChar = [&](const char* tag, NimBLERemoteCharacteristic* characteristic) {
    if (canAdvancedRead(characteristic) && bleReadRawCharacteristic(characteristic, &payload) && payload.length() > 0) {
      Serial.printf("%s %s\n", tag, payload.c_str());
    } else {
      Serial.printf("%s <unavailable>\n", tag);
    }
  };

  logReadableChar("[BLE][CHAR_STATE]", g_state);
  logReadableChar("[BLE][CHAR_CMD]", g_cmd);
  logReadableChar("[BLE][CHAR_SPEED_KNOB]", g_speedKnob);

  logReadableChar("[BLE][ADV_CONFIG]", g_adv_config);
  logReadableChar("[BLE][ADV_STATUS]", g_adv_status);
}

static bool bleWriteRawCharacteristic(NimBLERemoteCharacteristic* characteristic, const String& payload) {
  if (!characteristic || !g_client || !g_client->isConnected() || !characteristic->canWrite()) {
    if (!characteristic || !g_client || !g_client->isConnected()) return false;
    const bool supportsWrite = characteristic->canWrite();
    const bool supportsWriteNoResp = characteristic->canWriteNoResponse();
    if (!supportsWrite && !supportsWriteNoResp) return false;
  }

  if (g_bleMutex) bleMutexTake();
  bool ok = false;
  if (characteristic->canWriteNoResponse()) {
    ok = characteristic->writeValue((uint8_t*)payload.c_str(), payload.length(), false);
  }
  if (!ok && characteristic->canWrite()) {
    ok = characteristic->writeValue((uint8_t*)payload.c_str(), payload.length(), true);
  }
  if (g_bleMutex) xSemaphoreGiveRecursive(g_bleMutex);
  return ok;
}

static bool bleReadCommandResponse(String* out) {
  GenDiagScope dgScope(MK_READ_CMD);
  if (out) out->remove(0);
  if (g_bleMutex) bleMutexTake();
  std::string raw;
  if (g_gattReady && g_cmd && g_client && g_client->isConnected() && g_cmd->canRead())
    raw = g_cmd->readValue();
  if (g_bleMutex) xSemaphoreGiveRecursive(g_bleMutex);

  if (raw.empty()) return true;

  String response(raw.c_str());
  if (out) *out = response;

  if (response.startsWith("{")) {
    updateCachedMachineState(response);
    return true;
  }
  if (response.startsWith("fail:")) {
    LogDebugFormatted("BLE command failed: %s\n", response.c_str());
    return false;
  }
  return true;
}

static bool bleSendCommandWithResponse(const String& cmd) {
  if (!bleWriteCommand(cmd)) return false;
  String response;
  return bleReadCommandResponse(&response);
}

// -------------------------------------------------------
// Internal mode-readiness / command queueing
// -------------------------------------------------------
static bool waitForStrokeEngineOrStreamingReady(uint32_t timeoutMs) {
  uint32_t start = millis();
  while ((millis() - start) < timeoutMs) {
    bleReadStateOnce();
    pumpUiDuringModeWait();
    if (hasFreshState() && g_machineMode == MachineMode::StrokeEngine) return true;
    vTaskDelay(pdMS_TO_TICKS(30));
  }
  return false;
}

static bool ensureStrokeEngineOrStreamingReadyImpl() {
  if (!bleCommTryConnect()) return false;

  // Fast path: the BLE poll task and state notifications keep g_machineMode
  // fresh every ~20 ms. If the OSSM is already in the target mode, return
  // without a blocking read. This runs for EVERY queued motion command, and
  // the read is what made depth/stroke (3 commands each after the min/max
  // split) feel laggy while speed (1 command) stayed responsive.
  if (hasFreshState() &&
      (g_machineMode == MachineMode::StrokeEngine || g_machineMode == MachineMode::Streaming)) {
    return true;
  }

  bleReadStateOnce();
  pumpUiDuringModeWait();
  if (hasFreshState() && g_machineMode == MachineMode::StrokeEngine) return true;
  //also if in streaming mode in fresh state, return ok, since we need to be able to alter max
  if (hasFreshState() && g_machineMode == MachineMode::Streaming) return true;

  // Mandatory gating: if state is stale, force a refresh loop before deciding transitions.
  if (!hasFreshState()) {
    uint32_t start = millis();
    while ((millis() - start) < 2000 && !hasFreshState()) {
      bleReadStateOnce();
      pumpUiDuringModeWait();
      vTaskDelay(pdMS_TO_TICKS(30));
    }
  }
  if (!hasFreshState()) return false;

  // Optional safety behavior from settings: force a menu transition (homing path)
  // before entering stroke engine.
  if (ble_force_homeing && g_machineMode != MachineMode::Menu && g_machineMode != MachineMode::Homing) {
    bleSendCommandWithResponse("go:menu");
    pumpUiDuringModeWait();
    uint32_t menuStart = millis();
    while ((millis() - menuStart) < 2000) {
      bleReadStateOnce();
      pumpUiDuringModeWait();
      if (hasFreshState() && (g_machineMode == MachineMode::Menu || g_machineMode == MachineMode::Homing)) break;
      vTaskDelay(pdMS_TO_TICKS(30));
    }
  }

  // If currently homing, wait a bit for completion before forcing a mode change.
  if (g_machineMode == MachineMode::Homing) {
    if (waitForStrokeEngineOrStreamingReady(6000)) return true;
  }

  // OSSM safety model: movement commands are ignored in menu state.
  if (!bleSendCommandWithResponse("go:strokeEngine")) {
    // Retry once in case we got a transient state-dependent fail.
    pumpUiDuringModeWait();
    vTaskDelay(pdMS_TO_TICKS(120));
    if (!bleSendCommandWithResponse("go:strokeEngine")) return false;
  }

  pumpUiDuringModeWait();

  return waitForStrokeEngineOrStreamingReady(10000);
}

// Serializes ensureStrokeEngineOrStreamingReadyImpl() since it now runs from
// both the main thread (bleCommGoToStrokeEngine callers) and bleTxTask
// (queued motion commands) — the underlying BLE calls/state are not safe
// for two concurrent callers.
static bool ensureStrokeEngineOrStreamingReady() {
  if (!g_modeReadyMutex || xSemaphoreTake(g_modeReadyMutex, pdMS_TO_TICKS(25000)) != pdTRUE) {
    return false;
  }
  const bool ok = ensureStrokeEngineOrStreamingReadyImpl();
  xSemaphoreGive(g_modeReadyMutex);
  return ok;
}

static bool isRealtimeSetCommand(const String& cmd, String* outType = nullptr) {
  if (!cmd.startsWith("set:")) return false;
  int colon = cmd.indexOf(':', 4);
  if (colon <= 4) return false;
  String type = cmd.substring(4, colon);
    if (!(type == "speed" || type == "depth" || type == "stroke" ||
      type == "min" || type == "max" || type == "sensation" || type == "pattern")) {
    return false;
  }
  if (outType) *outType = type;
  return true;
}

static bool queueCommand(const String& cmd, bool requireConfirm, bool needsMotionReady) {
  if (cmd.length() == 0) return false;
  if (!g_bleMutex) return false;

  auto parseValidatedSetCommand = [](const String& input, String* outType) -> bool {
    if (!outType) return false;
    *outType = "";

    String s = input;
    s.trim();
    if (!s.startsWith("set:")) return false;

    int colon1 = s.indexOf(':');
    int colon2 = s.indexOf(':', colon1 + 1);
    if (colon1 < 0 || colon2 < 0) return false;
    if (s.indexOf(':', colon2 + 1) >= 0) return false;

    String type = s.substring(colon1 + 1, colon2);
        if (!(type == "depth" || type == "sensation" || type == "pattern" ||
          type == "speed" || type == "stroke" || type == "min" || type == "max" ||
          type == "bpm" || type == "dmm" || type == "hmm" || type == "fms")) {   // bpm Zehntel-BPM, dmm/hmm Zehntel-mm, fms mm/s (OSSM GEN1)
      return false;
    }
    const bool isMm = (type == "dmm" || type == "hmm");
    const bool isBpm = (type == "bpm") || isMm;   // 4 Stellen erlaubt

    String valuePart = s.substring(colon2 + 1);
    int valueLen = valuePart.length();
    if (valueLen < 1 || valueLen > (isBpm ? 4 : 3)) return false;

    for (int i = 0; i < valueLen; ++i) {
      char c = valuePart.charAt(i);
      if (c < '0' || c > '9') return false;
    }

    int value = valuePart.toInt();
    const bool isFms = (type == "fms");   // 27.11.: mm/s bis 150 (OSSM GEN1 set:fms)
    if (value < 0 || value > (isMm ? 9999 : isBpm ? 6000 : isFms ? 150 : 100)) return false;

    *outType = type;
    return true;
  };

  String normalized = cmd;
  normalized.trim();

  String type;
  bool dedupeType = false;
  if (normalized.startsWith("set:")) {
    if (!parseValidatedSetCommand(normalized, &type)) {
      LogDebugFormatted("Invalid set command format: %s\n", normalized.c_str());
      return false;
    }
    dedupeType = true;
  }

  queueLock();
  if (dedupeType) {
    std::queue<TxQueueItem> temp;
    while (!g_txQueue.empty()) {
      TxQueueItem existing = g_txQueue.front();
      g_txQueue.pop();
      String existingType;
      if (parseValidatedSetCommand(existing.cmd, &existingType) && existingType == type) {
        continue;
      }
      temp.push(existing);
    }
    g_txQueue = temp;
  }
  TxQueueItem item;
  item.cmd = normalized;
  item.requireConfirm = requireConfirm;
  item.isRealtime = dedupeType;
  item.needsMotionReady = needsMotionReady;
  g_txQueue.push(item);
  queueUnlock();

  if (g_txSem) xSemaphoreGive(g_txSem);
  return true;
}

static bool bleReadStateOnce() {
  GenDiagScope dgScope(MK_READ_STATE);
  if (g_bleMutex) bleMutexTake();
  std::string raw;
  if (g_gattReady && g_state && g_client && g_client->isConnected() && g_state->canRead())
    raw = g_state->readValue();
  if (g_bleMutex) xSemaphoreGiveRecursive(g_bleMutex);
  if (raw.empty()) return false;
  updateCachedMachineState(String(raw.c_str()));
  return true;
}

static bool waitForConfirmedStateUpdate(uint32_t timeoutMs, uint32_t previousUpdateMs) {
  GenDiagScope dgScope(MK_WAIT_CONFIRM);
  uint32_t startMs = millis();
  while ((millis() - startMs) < timeoutMs) {
    if (g_lastStateUpdateMs != 0 && g_lastStateUpdateMs != previousUpdateMs) return true;
    if (bleReadStateOnce() && g_lastStateUpdateMs != 0 && g_lastStateUpdateMs != previousUpdateMs) return true;
    vTaskDelay(pdMS_TO_TICKS(40));
  }
  return false;
}

// -------------------------------------------------------
// Internal background tasks
// -------------------------------------------------------
static void blePollTask(void*) {
  for (;;) {
    // A live BLE connection remains authoritative even if the transport mode
    // briefly transitions through NONE during startup or reconnect handling.
    // 21.11.2026: Die OSSM meldet jede Aenderung per Notify. Nur noch als Rueckfall lesen,
    // wenn BLE_STATE_FALLBACK_MS lang keine Meldung kam (vorher 50 Lesungen/s).
    // Diagnose: tatsaechlichen OSSM-Verbindungstakt merken (Lesen nur hier, nicht im loop())
    static uint32_t s_itvlMs = 0;
    if (millis() - s_itvlMs >= 2000) {
      s_itvlMs = millis();
      uint16_t itvl = 0;
      bleMutexTake();
      if (g_client && g_client->isConnected()) itvl = g_client->getConnInfo().getConnInterval();
      xSemaphoreGiveRecursive(g_bleMutex);
      g_ossmConnItvl = itvl;
    }
    static uint32_t s_nextReadMs = 0;
    if (bleCommIsConnected() && (int32_t)(millis() - s_nextReadMs) >= 0 &&
        (g_lastStateUpdateMs == 0 || millis() - g_lastStateUpdateMs >= BLE_STATE_FALLBACK_MS)) {
      if (bleReadStateOnce()) {
        ++g_pollReadOkCount;
      } else {
        ++g_pollReadFailCount;
        s_nextReadMs = millis() + BLE_STATE_RETRY_MS;   // nach Fehler (z. B. rc=6) nicht sofort wieder
      }
    }

    /*if (ShowBleRawState) {
      const uint32_t now = millis();
      if ((now - g_lastRawStateLogMs) >= 1000U) {
        if (g_confirmedState.raw.length() > 0) {
          Serial.printf("[BLE][RAW] %s\n", g_confirmedState.raw.c_str());
        } else {
          Serial.println("[BLE][RAW] <empty>");
        }
        g_lastRawStateLogMs = now;
      }
    }*/

    //if (showBlePollSerial) {
    #ifdef SHOWBLEPOLL
      uint32_t now = millis();
      if ((now - g_lastPollInfoMs) >= 1000) {
        size_t qSize = 0;
        queueLock();
        qSize = g_txQueue.size();
        queueUnlock();

        uint32_t stateAgeMs = (g_lastStateUpdateMs == 0) ? 0 : (now - g_lastStateUpdateMs);
        const float confirmedPosMm = g_confirmedState.position;
        Serial.printf(
          "[BLE] poll mode=%d state=%s fresh=%d age=%lums connected=%d queue=%u ok=%lu fail=%lu speed=%.1f depth=%.1f stroke=%.1f sensation=%.1f posMm=%.1f pattern=%d running=%d maxDepth=%.1f maxSpeed=%.1f\n",
          (int)g_machineMode,
          g_machineStateName.length() ? g_machineStateName.c_str() : "<none>",
          hasFreshState() ? 1 : 0,
          (unsigned long)stateAgeMs,
          bleCommIsConnected() ? 1 : 0,
          (unsigned)qSize,
          (unsigned long)g_pollReadOkCount,
          (unsigned long)g_pollReadFailCount,
          speed,
          depth,
          stroke,
          sensation,
          confirmedPosMm,
          pattern,
          OSSM_On ? 1 : 0,
          maxdepthinmm,
          speedlimit);
        g_lastPollInfoMs = now;
      }
    #endif

    #ifdef SHOW_TELEMETRY
    {
      const uint32_t now = millis();
      if ((now - g_lastTelemetryLogMs) >= 1000) {
        g_lastTelemetryLogMs = now;
        LogDebugFormatted(
          "[TELEM] %s speed=%.1f min=%.1f max=%.1f sens=%.1f pat=%.0f rail=%.1f/%.1f/%.1f fresh=%d\n",
          g_machineStateName.length() ? g_machineStateName.c_str() : "-",
          g_confirmedState.speed,
          g_confirmedState.minPosition,
          g_confirmedState.maxPosition,
          g_confirmedState.sensation,
          g_confirmedState.pattern,
          g_confirmedState.railPos,
          g_confirmedState.strokeSpeed,
          g_confirmedState.railAccel,
          hasFreshState() ? 1 : 0);
      }
    }
    #endif

    vTaskDelay(pdMS_TO_TICKS(BLE_STATE_POLL_MS));
  }
}

static void bleTxTask(void*) {
  uint32_t lastRealtimeTxMs = 0;
  for (;;) {
    if (!g_txSem || xSemaphoreTake(g_txSem, portMAX_DELAY) != pdTRUE) continue;

    for (;;) {
      TxQueueItem item;
      bool hasWork = false;

      queueLock();
      if (!g_txQueue.empty()) {
        item = g_txQueue.front();
        g_txQueue.pop();
        hasWork = true;
      }
      queueUnlock();

      if (!hasWork) break;

      if (!bleCommTryConnect()) {
        // Push command back for retry on next wake-up.
        queueLock();
        g_txQueue.push(item);
        queueUnlock();
        vTaskDelay(pdMS_TO_TICKS(120));
        break;
      }

      if (item.needsMotionReady && !ensureStrokeEngineOrStreamingReady()) {
        // Mode never became ready (OSSM stuck/unreachable) — drop this stale
        // motion command instead of silently writing into the wrong mode.
        vTaskDelay(pdMS_TO_TICKS(8));
        continue;
      }

      if (item.isRealtime) {
        uint32_t nowMs = millis();
        uint32_t elapsedMs = nowMs - lastRealtimeTxMs;
        if (elapsedMs < 30) {
          vTaskDelay(pdMS_TO_TICKS(30 - elapsedMs));
        }
        lastRealtimeTxMs = millis();
      }

      uint32_t previousStateUpdateMs = g_lastStateUpdateMs;
      bleWriteCommand(item.cmd);
      if (item.requireConfirm) {
        String response;
        bleReadCommandResponse(&response);
        if (response.length() == 0 || !response.startsWith("{")) {
          waitForConfirmedStateUpdate(700, previousStateUpdateMs);
        }
      }
      vTaskDelay(pdMS_TO_TICKS(8));
    }
  }
}

}  // namespace

// -------------------------------------------------------
// Public BLE bridge state
// -------------------------------------------------------
bool newPatternIsReadFromOSSM = false;
String patternString;

// -------------------------------------------------------
// Public BLE lifecycle
// -------------------------------------------------------
void bleCommRegisterMainTask() {
  g_mainTaskHandle = xTaskGetCurrentTaskHandle();
}

void bleCommInit() {
  newPatternIsReadFromOSSM = false;
  if (!g_bleInit) {
    if (!NimBLEDevice::isInitialized()) {
      NimBLEDevice::init("M5-OSSM-Remote");
    }
    // Request a larger MTU so larger notifications (e.g. the OSSM-RS 128-byte
    // state JSON) fit in a single packet. OSSM-RS does not initiate the MTU
    // exchange itself, so the central must.
    NimBLEDevice::setMTU(512);
    NimBLEDevice::setPower(ESP_PWR_LVL_P9);
    g_bleInit = true;
  }
  if (!g_bleMutex) {
    g_bleMutex = xSemaphoreCreateRecursiveMutex();
    if (!g_queueMutex) g_queueMutex = xSemaphoreCreateMutex();
    if (!g_cacheMutex) g_cacheMutex = xSemaphoreCreateMutex();
  }
  if (!g_modeReadyMutex) {
    g_modeReadyMutex = xSemaphoreCreateMutex();
  }
  if (!g_txSem) {
    g_txSem = xSemaphoreCreateBinary();
  }
  if (!g_connectMutex) {
    g_connectMutex = xSemaphoreCreateMutex();
  }
  if (!g_pollTask) {
#if CONFIG_FREERTOS_UNICORE
    xTaskCreatePinnedToCore(blePollTask, "blePollTask", 6144, nullptr, 2, &g_pollTask, 0);
#else
    xTaskCreatePinnedToCore(blePollTask, "blePollTask", 6144, nullptr, 2, &g_pollTask, 1);
#endif
  }
  if (!g_txTask) {
#if CONFIG_FREERTOS_UNICORE
    xTaskCreatePinnedToCore(bleTxTask, "bleTxTask", 6144, nullptr, 3, &g_txTask, 0);
#else
    xTaskCreatePinnedToCore(bleTxTask, "bleTxTask", 6144, nullptr, 3, &g_txTask, 1);
#endif
  }
}

bool bleCommTryConnect() {
  GenDiagScope dgScope(MK_CONNECT);
  if (bleCommIsConnected()) return true;
  bleCommInit();

  if (!g_connectMutex) return false;
  if (xSemaphoreTake(g_connectMutex, pdMS_TO_TICKS(250)) != pdTRUE) return false;

  if (bleCommIsConnected()) {
    xSemaphoreGive(g_connectMutex);
    return true;
  }

  const uint32_t nowMs = millis();
  if ((nowMs - g_lastConnectAttemptMs) < BLE_CONNECT_COOLDOWN_MS) {
    xSemaphoreGive(g_connectMutex);
    return false;
  }
  g_lastConnectAttemptMs = nowMs;

  NimBLEScan* scanner = NimBLEDevice::getScan();
  if (!scanner) {
    xSemaphoreGive(g_connectMutex);
    return false;
  }

  scanner->stop();
  scanner->clearResults();
  scanner->setActiveScan(true);
  scanner->setInterval(160);
  scanner->setWindow(160);

  NimBLEScanResults results = scanner->getResults(2500, false);
  std::string targetAddress;
  NimBLEUUID serviceUuid(OSSM_BLE_SERVICE_UUID);

  for (int i = 0; i < results.getCount(); ++i) {
    const NimBLEAdvertisedDevice* d = results.getDevice(i);
    if (!d) continue;
    bool nameMatch = d->haveName() && (d->getName() == OSSM_BLE_DEVICE_NAME || d->getName() == "OSSM-REMOTE");
    bool serviceMatch = d->haveServiceUUID() && d->isAdvertisingService(serviceUuid);
    if (nameMatch || serviceMatch) {
      targetAddress = d->getAddress().toString();
      break;
    }
  }

  scanner->clearResults();
  if (targetAddress.empty()) {
    xSemaphoreGive(g_connectMutex);
    return false;
  }

  if (!g_client) {
    g_client = NimBLEDevice::createClient();
    if (!g_client) {
      xSemaphoreGive(g_connectMutex);
      return false;
    }
    // 21.11.2026: 22,5 ms statt 15 ms -> kein glattes Vielfaches des iPhone-Takts (15/30 ms),
    // sonst ueberdecken sich beide Verbindungen periodisch sekundenlang (iPhone-Aussetzer alle 4 min).
    g_client->setConnectionParams(18, 18, 0, 150);
    g_client->setConnectTimeout(5000);
  }

  NimBLEAddress remoteAddress(targetAddress, 0);
  bleMutexTake(); g_gattReady = false; xSemaphoreGiveRecursive(g_bleMutex);   // keine Zugriffe waehrend Neuaufbau
  g_ossmRailMm = g_ossmKeepMm = g_ossmBpm = -1.0f;   // OSSM GEN1: nach Verbinden neu lernen
  g_ossmVmax = -1.0f;
  g_ossmDmm = g_ossmHmm = -1.0f;
  g_ossmSpx = false;
  if (!g_client->connect(remoteAddress)) {
    bleResetClient();
    xSemaphoreGive(g_connectMutex);
    return false;
  }

  const std::vector<NimBLERemoteService*>& services = g_client->getServices(true);
  if (services.empty()) {
    bleResetClient();
    xSemaphoreGive(g_connectMutex);
    return false;
  }

  g_cmd = nullptr;
  g_speedKnob = nullptr;
  g_state = nullptr;
  g_adv_status = nullptr;
  g_adv_config = nullptr;
  g_adv_control = nullptr;
  g_adv_presets = nullptr;
  g_patterns = nullptr;
  g_patternData = nullptr;

  for (NimBLERemoteService* service : services) {
    if (!service) continue;
    if (!g_cmd) g_cmd = service->getCharacteristic(NimBLEUUID(OSSM_BLE_COMMAND_CHAR_UUID));
    if (!g_speedKnob) g_speedKnob = service->getCharacteristic(NimBLEUUID(OSSM_BLE_SPEED_KNOB_CHAR_UUID));
    if (!g_state) g_state = service->getCharacteristic(NimBLEUUID(OSSM_BLE_STATE_CHAR_UUID));
    if (!g_patterns) g_patterns = service->getCharacteristic(NimBLEUUID(OSSM_BLE_PATTERNS_CHAR_UUID));
    if (!g_patternData) g_patternData = service->getCharacteristic(NimBLEUUID(OSSM_BLE_PATTERN_DATA_CHAR_UUID));

    if (!g_adv_status) g_adv_status = service->getCharacteristic(NimBLEUUID(ADVANCED_STATUS_CHAR_UUID));
    if (!g_adv_config) g_adv_config = service->getCharacteristic(NimBLEUUID(ADVANCED_CONFIG_CHAR_UUID));
    if (!g_adv_control) g_adv_control = service->getCharacteristic(NimBLEUUID(ADVANCED_CONTROL_CHAR_UUID));
    if (!g_adv_presets) g_adv_presets = service->getCharacteristic(NimBLEUUID(ADVANCED_PRESETS_CHAR_UUID));

    if (!g_speed) g_speed = service->getCharacteristic(NimBLEUUID(OSSM_SPEED_CHAR_UUID));
    if (!g_maxDep) g_maxDep = service->getCharacteristic(NimBLEUUID(OSSM_MAXDEP_CHAR_UUID));
    if (!g_minDep) g_minDep = service->getCharacteristic(NimBLEUUID(OSSM_MINDEP_CHAR_UUID));
    if (!g_sensation) g_sensation = service->getCharacteristic(NimBLEUUID(OSSM_SENSAT_CHAR_UUID));
    if (!g_pattern) g_pattern = service->getCharacteristic(NimBLEUUID(OSSM_SENPAT_CHAR_UUID));
    if (!g_stateName) g_stateName = service->getCharacteristic(NimBLEUUID(OSSM_STATE_CHAR_UUID));
    if (!g_railPos) g_railPos = service->getCharacteristic(NimBLEUUID(OSSM_STRPOS_CHAR_UUID));
    if (!g_strokeSpeed) g_strokeSpeed = service->getCharacteristic(NimBLEUUID(OSSM_STRSPD_CHAR_UUID));
    if (!g_railAccel) g_railAccel = service->getCharacteristic(NimBLEUUID(OSSM_STRACC_CHAR_UUID));
  }

  if (!g_cmd || !g_cmd->canWrite()) {
    bleResetClient();
    xSemaphoreGive(g_connectMutex);
    return false;
  }

  g_gattReady = true;   // ab hier sind die Characteristic-Zeiger gueltig

  if (g_speedKnob && g_speedKnob->canWrite()) {
    static const char* independentMode = "false";
    g_speedKnob->writeValue((uint8_t*)independentMode, strlen(independentMode), true);
  }

  if (g_state && g_state->canNotify()) {
    g_state->subscribe(true, stateNotify);
  }

  // New OSSM service: subscribe to the individual setpoint and live
  // telemetry characteristics. Best effort — older OSSM firmware may not
  // expose all of them.
  auto subscribeNumeric = [](NimBLERemoteCharacteristic* chr) {
    if (chr && chr->canNotify()) chr->subscribe(true, numericNotify);
  };
  subscribeNumeric(g_speed);
  subscribeNumeric(g_maxDep);
  subscribeNumeric(g_minDep);
  subscribeNumeric(g_sensation);
  subscribeNumeric(g_pattern);
  subscribeNumeric(g_railPos);
  subscribeNumeric(g_strokeSpeed);
  subscribeNumeric(g_railAccel);
  if (g_stateName && g_stateName->canNotify()) g_stateName->subscribe(true, stateNameNotify);

  g_lastStateUpdateMs = 0;
  const bool stateOk = bleReadStateOnce();
  logAdvancedSnapshotOnConnect();
  xSemaphoreGive(g_connectMutex);
  return stateOk || bleCommIsConnected();
}

bool bleCommIsConnected() {
  return g_client && g_client->isConnected() && g_cmd;
}

// -------------------------------------------------------
// Public state / mode helpers
// -------------------------------------------------------
void bleCommSetEnabled(bool enabled) {
  g_bleEnabled = enabled;
  if (!enabled) {
    newPatternIsReadFromOSSM = false;
  }
}

bool bleCommIsEnabled() {
  return g_bleEnabled;
}

bool bleCommHasFreshState() {
  return hasFreshState();
}

float bleCommOssmRailMm() { return g_ossmRailMm; }
float bleCommOssmKeepMm() { return g_ossmKeepMm; }
float bleCommOssmBpm() { return bleCommIsConnected() ? g_ossmBpm : -1.0f; }
float bleCommOssmVmaxMms() { return g_ossmVmax; }

namespace {   // gleiche anonyme Namespace wie die Vorwaertsdeklarationen
// Hoechste BPM fuer den aktuellen Hub (wie genBpmMax im Generator)
static float homeBpmCap(float strokePct) {
  float m = HOME_BPM_CAP;
  const float tr = genTravelMm();
  if (tr > 0 && strokePct > 0.5f) {
    const float hubMm = strokePct * 0.01f * tr;
    const float vLim = 20.0f * HOME_BPM_VMAX_MMS / hubMm;
    const float aLim = sqrtf(200.0f * HOME_BPM_AMAX_MMS2 / hubMm);
    if (vLim < m) m = vLim;
    if (aLim < m) m = aLim;
  }
  return m < 1.0f ? 1.0f : m;
}
static float homeBpmFromRaw(float raw) {
  return (raw > 0.5f && g_ossmBpm >= 1.0f) ? (float)g_ossmBpm : 0.0f;
}
}  // namespace
bool bleCommOssmHasMm() { return bleCommIsConnected() && g_ossmDmm >= 0.0f && genTravelMm() > 0; }
// Tiefe/Hub (% des nutzbaren Wegs) als Befehl: mit OSSM-mm genau, sonst ganze %
static String lenCommand(bool isDepth, float pct) {
  if (pct < 0) pct = 0;
  if (pct > 100) pct = 100;
  if (bleCommOssmHasMm()) {
    long t = lroundf(pct * genTravelMm() / 10.0f);   // pct/100 * tr * 10
    if (t < 0) t = 0;
    if (t > 9999) t = 9999;
    return String(isDepth ? "set:dmm:" : "set:hmm:") + String(t);
  }
  return String(isDepth ? "set:depth:" : "set:stroke:") + String(clampPercent(pct));
}
bool bleCommGenSetLen(bool isDepth, float pct) {
  if (!bleCommIsConnected()) return false;
  return queueCommand(lenCommand(isDepth, pct), false, true);
}
bool bleCommHomeBpmAvailable() { return bleCommIsConnected() && g_ossmBpm >= 0.0f; }
bool bleCommHomeBpmActive() { return g_homeBpm; }
void bleCommSetHomeBpmMode(bool on) {
  if (on && !bleCommHomeBpmAvailable()) on = false;
  if (on == g_homeBpm) return;
  cacheLock();
  g_homeBpm = on;
  g_homeBpmSentTenths = -1;
  g_homeBpmRunPendingMs = 0;
  // bestaetigten Speed sofort in die neue Einheit bringen, damit Marcos Logik nicht mischt
  if (g_homeRawSpeed >= 0.0f) g_confirmedState.speed = on ? homeBpmFromRaw(g_homeRawSpeed) : g_homeRawSpeed;
  if (on) {
    speedlimit = homeBpmCap(g_confirmedState.stroke);
    // Sicher: nach Wechsel auf Home kein "Weiter" mit alter (z. B. Generator-)BPM;
    // steht die Maschine, startet Tempo bei 0 und wird am Knopf hochgedreht.
    g_unpauseSpeed = 0.0f;
  } else {
    speedlimit = 100.0f;
    g_unpauseSpeed = 0.0f;   // BPM-Wert nie als % weiterverwenden
  }
  ++g_confirmedState.revision;
  cacheUnlock();
  Serial.printf("[BLE] Home-BPM %s\n", on ? "an" : "aus");
}
// Status einmal komplett lesen (lange Lesung, nicht abgeschnitten)
bool bleCommRefreshState() { return bleReadStateOnce(); }
float bleCommOssmConnIntervalMs() { return bleCommIsConnected() ? g_ossmConnItvl * 1.25f : 0.0f; }

bool bleCommGetConfirmedValues(BleConfirmedValues* outValues) {
  if (!outValues || !g_confirmedState.valid || !hasFreshState()) return false;

  cacheLock();
  outValues->revision = g_confirmedState.revision;
  outValues->speed = g_confirmedState.speed;
  // OSSM Lite exposes min/max position: derive depth/stroke from them. Other
  // firmware variants (standard OSSM, OSSM-RS) only send depth/stroke in the
  // legacy JSON, so fall back to those when min/max were not provided.
  if (g_confirmedState.minMaxValid) {
    outValues->depth = g_confirmedState.maxPosition;
    outValues->stroke = g_confirmedState.maxPosition - g_confirmedState.minPosition;
  } else {
    outValues->depth = g_confirmedState.depth;
    outValues->stroke = g_confirmedState.stroke;
  }
  outValues->sensation = (g_confirmedState.sensation * 2.0f) - 100.0f;
  outValues->pattern = (int)(g_confirmedState.pattern + 0.5f);
  outValues->minPosition = g_confirmedState.minPosition;
  outValues->maxPosition = g_confirmedState.maxPosition;
  cacheUnlock();
  return true;
}

bool bleCommIsHoming() {
  return hasFreshState() && g_machineMode == MachineMode::Homing;
}


bool bleCommGetRailTelemetry(BleRailTelemetry* outValues) {
  if (!outValues || !g_confirmedState.valid || !hasFreshState()) return false;

  if (g_bleMutex) bleMutexTake();
  outValues->railPos = g_confirmedState.railPos;
  outValues->strokeSpeed = g_confirmedState.strokeSpeed;
  outValues->railAccel = g_confirmedState.railAccel;
  if (g_bleMutex) xSemaphoreGiveRecursive(g_bleMutex);
  return true;
}

int bleCommGetHomingDirection() {
  if (!hasFreshState() || g_machineMode != MachineMode::Homing) return 0;
  cacheLock();
  String s = g_machineStateName;
  cacheUnlock();
  s.toLowerCase();
  if (s.indexOf("forward") >= 0 || s.indexOf("up") >= 0) return 1;
  if (s.indexOf("backward") >= 0 || s.indexOf("down") >= 0) return -1;
  return 0;
}

float bleCommGetConfirmedPosition() {
  if (!g_confirmedState.valid) return -1.0f;
  if (!hasFreshState()) return -1.0f;
  return g_confirmedState.position;
}

int bleCommSetUnpauseSpeed(float speedValue) {
  bleStoreUnpauseSpeed(speedValue);
  return (int)bleGetUnpauseSpeed();
}

int bleCommGetUnpauseSpeed() {
  return (int)bleGetUnpauseSpeed();
}

// -------------------------------------------------------
// Public command bridge
// -------------------------------------------------------
bool bleCommSendAppCommand(int appCommand, float value, float currentSpeed,
                           float currentDepth, float currentStroke,
                           float maxDepthMm, float maxSpeedValue) {
  (void)currentDepth;
  (void)currentStroke;
  (void)maxDepthMm;
  (void)maxSpeedValue;

  if (!bleCommTryConnect()) return false;
  bool SafeStartStop   = true; //default to true, but will be set to false if the checkbox is unchecked in the UI

  const bool isMotionControl =
      (appCommand == SPEED || appCommand == DEPTH || appCommand == STROKE ||
       appCommand == SENSATION || appCommand == PATTERN || appCommand == ON ||
       appCommand == OFF);

  // Mode-readiness (up to ~20s of retries/waits) is deferred to bleTxTask via
  // TxQueueItem::needsMotionReady below, so callers on the UI/main thread
  // never block on it (see queueCommand() at the bottom of this function).

  if (appCommand == SETUP_D_I) {
    return queueCommand("go:simplePenetration", true);
  }
  if (appCommand == SETUP_D_I_F) {
    return queueCommand("go:strokeEngine", true);
  }
  if (appCommand == CONN) {
    return bleCommTryConnect();
  }

  if (appCommand == SPEED && !OSSM_On) {
    bleStoreUnpauseSpeed(value);
    return true;
  }

  float speedParam = currentSpeed;
  if (appCommand == ON) {
    speedParam = (value > 0.001f) ? value : bleGetUnpauseSpeed();
  }

  if (appCommand == STROKE) {
    const float requestedStroke = value;
    float prevStroke = 0.0f;
    if (g_lastRequestedStroke >= 0.0f) {
      prevStroke = g_lastRequestedStroke;
    } else {
      prevStroke = currentStroke;
    }

    if (requestedStroke <= 0.001f && prevStroke > 0.001f) {
      if (currentSpeed > 0.001f) {
        bleStoreUnpauseSpeed(currentSpeed);
      }
      queueCommand("set:speed:0", true);
    }
/*  CHECK MARCO
//    if (requestedStroke > 0.001f && prevStroke <= 0.001f && OSSM_On) {
    if (requestedStroke > 0.001f && prevStroke <= 0.001f) {
      SafeStartStop = (lv_obj_has_state(ui_safeStartStop, LV_STATE_CHECKED) == 1);
      float resume = bleGetUnpauseSpeed();
      if (resume > 0.001f) {
        bool ok1 = queueCommand(String("set:stroke:") + String(clampPercent(requestedStroke)), true);
        if(!SafeStartStop) {
          g_lastRequestedStroke = requestedStroke;
          LogDebugFormatted("BLE: Resume speed %.1f after stroke %.1f\n", resume, requestedStroke); 
          for (int currentSpeed = HOME_START_RAMP_THRESHOLD + 1; currentSpeed <= resume; ++currentSpeed) {
            delay(HOME_START_RAMP_INTERVAL_MS);
            bool ok2 = queueCommand(String("set:speed:") + String(clampPercent(currentSpeed)), true);
            return ok1 && ok2;
          }

        }
        else {
          g_lastRequestedStroke = requestedStroke;
          LogDebugFormatted("BLE: Resume speed %.1f after stroke %.1f\n", resume, requestedStroke); // TEST AFTER EAU COMMENTS
          bool ok2 = queueCommand(String("set:speed:") + String(clampPercent(resume)), true);
          return ok1 && ok2;
        }


      }
    }


*/
  g_lastRequestedStroke = requestedStroke;
  }

  // gen-s14a: Home-BPM-Uebersetzung (Speed-Werte sind BPM)
  if (g_homeBpm && (appCommand == SPEED || appCommand == ON)) {
    float v = (appCommand == ON) ? (speedParam > 0.001f ? speedParam : currentSpeed) : value;
    if (v <= 0.5f) {
      g_homeBpmRunPendingMs = 0;
      return queueCommand("set:speed:0", appCommand == ON, isMotionControl);
    }
    const float cap = homeBpmCap(currentStroke);
    if (v > cap) v = cap;
    const int t = (int)lroundf(v * 10.0f);
    bool ok = true;
    if (t != g_homeBpmSentTenths || fabsf((float)g_ossmBpm - v) >= 0.05f) {
      ok = queueCommand(String("set:bpm:") + String(t), false, isMotionControl);
      g_homeBpmSentTenths = t;
    }
    g_lastRunSpeed = v;
    if (appCommand == ON || OSSM_On) {
      if (g_ossmBpm >= 1.0f) {
        if (!OSSM_On || appCommand == ON) ok = queueCommand(String("set:speed:") + String(HOME_BPM_RUN_PCT), appCommand == ON, isMotionControl) && ok;
      } else {
        g_homeBpmRunPendingMs = millis();   // Start erst nach Bestaetigung (Status-Auswertung)
      }
    }
    return ok;
  }

  String cmd;
  switch (appCommand) {
    case SPEED:
      cmd = String("set:speed:") + String(clampPercent(value)) + "\n";
      LogDebugFormatted("BLE: Set speed command queued: %s\n", cmd.c_str());// TEST AFTER EAU COMMENTS

      if (value > 0.5f) g_lastRunSpeed = value;
      break;
    case DEPTH:
      cmd = lenCommand(true, value) + "\n";
      break;
    case STROKE:
      cmd = lenCommand(false, value) + "\n";
      break;
    case SENSATION:
      cmd = String("set:sensation:") + String(mapSensationToBlePercent(value)) + "\n";
      break;
    case PATTERN: {
      int idx = (int)(value + 0.5f);
      if (idx < 0) idx = 0;
      cmd = String("set:pattern:") + String(idx) + "\n";
      break;
    }
    case OFF:
    g_homeBpmRunPendingMs = 0;
    LogDebugFormatted("BLE: OFF command queued, storing unpause speed %.1f\n", currentSpeed); // TEST AFTER EAU COMMENTS
    bleStoreUnpauseSpeed(currentSpeed);
      cmd = "set:speed:0\n";
      break;
    case ON: {
      
      int resume = clampPercent(speedParam > 0.001f ? speedParam : currentSpeed);
      cmd = String("set:speed:") + String(resume) + "\n";
      break;
    }
    default:
      return false;
  }

  const bool isRealtime = (appCommand == SPEED || appCommand == DEPTH || appCommand == STROKE ||
                           appCommand == SENSATION || appCommand == PATTERN);
  bool queued = queueCommand(cmd, !isRealtime, isMotionControl);

  // OSSM Lite represents depth/stroke as rail boundaries. Keep the legacy
  // depth/stroke command for older OSSM firmware, then send the explicit
  // max/min values so both firmware generations receive the same intent.
  if ((appCommand == DEPTH || appCommand == STROKE) && !bleCommOssmHasMm()) {   // Lite-min/max nur ohne mm
    const float targetDepth = (appCommand == DEPTH) ? value : currentDepth;
    const float targetStroke = (appCommand == STROKE) ? value : currentStroke;
    const int targetMax = clampPercent(targetDepth);
    const int targetMin = clampPercent(targetDepth - targetStroke);

    if (appCommand == DEPTH) {
      const bool maxQueued = queueCommand(String("set:max:") + String(targetMax) + "\n", false, isMotionControl);
      queued = maxQueued && queued;
    }
    const bool minQueued = queueCommand(String("set:min:") + String(targetMin) + "\n", false, isMotionControl);
    queued = minQueued && queued;
    if (appCommand == STROKE) {
      const bool maxQueued = queueCommand(String("set:max:") + String(targetMax) + "\n", false, isMotionControl);
      queued = maxQueued && queued;
    }
  }

  return queued;
}

bool bleCommIsMenu() {
  return hasFreshState() && g_machineMode == MachineMode::Menu;
}

bool bleCommGoToMenu() {
  if (!bleCommTryConnect()) return false;
  if (bleCommIsMenu()) return true;
  return queueCommand("go:menu", true);
}

bool bleCommGoToStreaming() {
  if (!bleCommTryConnect()) return false;
  return queueCommand("go:streaming", true);
}

bool bleCommGoToStrokeEngine() {
  return bleCommEnsureStrokeEngineOrStreamingReady();
}

bool bleCommEnsureStrokeEngineOrStreamingReady() {
  return ensureStrokeEngineOrStreamingReady();
}

String bleCommGetMachineStateName(bool lowerCase) {
  cacheLock();
  String s = g_machineStateName;
  cacheUnlock();
  if (lowerCase) s.toLowerCase();
  return s;
}

bool bleCommSendStreamCommand(int position, int durationMs) {
  if (!bleCommTryConnect()) return false;
  if (durationMs < 0) durationMs = 0;
  if (position < 0) position = 0;
  if (position > 100) position = 100;
  String cmd = String("stream:") + String(position) + String(":") + String(durationMs) + "\n";
  return queueCommand(cmd, true);
}

bool bleCommReadAdvancedConfig(String* outConfig) {
  if (!outConfig) return false;
  outConfig->remove(0);
  if (!bleCommTryConnect()) return false;
  if (!ensureAdvancedCharacteristics(true, false, false, false)) return false;
  return bleReadRawCharacteristic(g_adv_config, outConfig);
}

bool bleCommReadAdvancedStatus(String* outStatus) {
  if (!outStatus) return false;
  outStatus->remove(0);
  if (!bleCommTryConnect()) return false;
  if (!ensureAdvancedCharacteristics(false, true, false, false)) return false;
  return bleReadRawCharacteristic(g_adv_status, outStatus);
}

bool bleCommReadAdvancedPresets(String* outPresets) {
  if (!outPresets) return false;
  outPresets->remove(0);
  if (!bleCommTryConnect()) return false;
  if (!ensureAdvancedCharacteristics(false, false, false, true)) return false;
  return bleReadRawCharacteristic(g_adv_presets, outPresets);
}

bool bleCommWriteAdvancedControl(const String& payload) {
  if (payload.length() == 0) return false;
  if (!bleCommTryConnect()) return false;
  if (!ensureAdvancedCharacteristics(false, false, true, false)) return false;
  return bleWriteRawCharacteristic(g_adv_control, payload);
}

bool bleCommWriteAdvancedPresets(const String& payload) {
  if (payload.length() == 0) return false;
  if (!bleCommTryConnect()) return false;
  if (!ensureAdvancedCharacteristics(false, false, false, true)) return false;
  return bleWriteRawCharacteristic(g_adv_presets, payload);
}

// -------------------------------------------------------
// Public pattern catalog bridge
// -------------------------------------------------------
void bleCommResetPatternReadState() {
  newPatternIsReadFromOSSM = false;
}

bool readPatternsFromOSSM() {
  if (!bleCommTryConnect()) {
    newPatternIsReadFromOSSM = false;
    return false;
  }

  if (!g_patterns || !g_patterns->canRead()) {
    newPatternIsReadFromOSSM = false;
    return false;
  }

  if (g_bleMutex) bleMutexTake();
  std::string raw = g_patterns->readValue();
  if (g_bleMutex) xSemaphoreGiveRecursive(g_bleMutex);

  if (raw.empty()) {
    newPatternIsReadFromOSSM = false;
    return false;
  }

  String rawJson(raw.c_str());
  String options;
  const int parsedCount = extractPatternOptionsFromJson(rawJson, &options);
  if (parsedCount <= 0 || options.length() == 0) {
    newPatternIsReadFromOSSM = false;
    return false;
  }

  patternString = options;
  newPatternIsReadFromOSSM = true;
  return true;
}

// -------------------------------------------------------
// Ergaenzungen OSSM Session Generator
// -------------------------------------------------------
static const char* OSSM_RAD_RESPONSE_CHAR_UUID = "522b443a-4f53-534d-1100-420badbabe69";

// Liest einen Sensorwert per RAD-BLE ("sensor.read"). Reine Lesebefehle brauchen
// keinen Lease (RadBle operationIsReadOnly). Anfrage geht ueber dieselbe
// Characteristic wie die Textbefehle (JSON beginnt mit '{'), Antwort steht auf
// der RESPONSE-Characteristic (…1100). Blockiert bis timeoutMs -> NICHT aus loop() aufrufen.
bool bleCommRadSensorRead(const char* path, float* outValue, uint32_t timeoutMs) {
  if (!outValue || !path || !bleCommIsConnected()) return false;
  NimBLERemoteService* svc = g_client->getService(OSSM_BLE_SERVICE_UUID);
  if (!svc) return false;
  NimBLERemoteCharacteristic* resp = svc->getCharacteristic(OSSM_RAD_RESPONSE_CHAR_UUID);
  if (!resp || !resp->canRead()) return false;

  static uint32_t s_id = 7000;
  const uint32_t id = ++s_id;
  const String req = String("{\"v\":1,\"id\":") + String(id) +
                     ",\"op\":\"sensor.read\",\"path\":\"" + path + "\"}";
  if (g_bleMutex) bleMutexTake();
  const bool wrote = g_cmd && g_cmd->writeValue((const uint8_t*)req.c_str(), req.length(), true);
  if (g_bleMutex) xSemaphoreGiveRecursive(g_bleMutex);
  if (!wrote) return false;

  const String idTag = String("\"id\":") + String(id);
  const uint32_t start = millis();
  while (millis() - start < timeoutMs) {
    vTaskDelay(pdMS_TO_TICKS(100));
    if (!bleCommIsConnected()) return false;
    if (g_bleMutex) bleMutexTake();
    std::string raw = resp->readValue();
    if (g_bleMutex) xSemaphoreGiveRecursive(g_bleMutex);
    const String r(raw.c_str());
    if (r.indexOf(idTag) < 0) continue;
    if (r.indexOf("\"stage\":\"failed\"") >= 0) return false;
    if (r.indexOf("\"stage\":\"completed\"") < 0) continue;
    if (r.indexOf("\"ok\":true") < 0) return false;
    const int k = r.indexOf("\"value\":");
    if (k < 0) return false;
    *outValue = r.substring(k + 8).toFloat();
    return true;
  }
  return false;
}

// Trennt die BLE-Verbindung zur OSSM sofort (Stock: go:menu -> Notstopp).
// Fuer den Haenger-Schutz aus einem anderen Task aufrufbar.
void bleCommForceDisconnect() {
  // Guard-Task: Sperre kurz versuchen, Trennen notfalls auch ohne (Sicherheit vor Ordnung)
  const bool locked = g_bleMutex && xSemaphoreTakeRecursive(g_bleMutex, pdMS_TO_TICKS(200)) == pdTRUE;
  NimBLEClient* c = g_client;
  if (c && c->isConnected()) c->disconnect();
  if (locked) xSemaphoreGiveRecursive(g_bleMutex);
}

// Generator: Roh-Befehl "set:<key>:<int>" an die OSSM, ohne Marcos Pausen-/Start-Logik.
// Modus-Bereitschaft (StrokeEngine/Streaming) erledigt bleTxTask.
bool bleCommGenSet(const char* key, int value) {
  if (!bleCommIsConnected()) return false;
  const int hi = (strcmp(key, "bpm") == 0) ? 6000 : (strcmp(key, "fms") == 0) ? 150 : 100;   // bpm in Zehntel (OSSM GEN1); fms mm/s (26.11.)
  if (value < 0) value = 0;
  if (value > hi) value = hi;
  return queueCommand(String("set:") + key + ":" + String(value), false, true);
}

// Generator: Modusbefehl (go:strokeEngine / go:streaming / go:menu) nicht blockierend (F1).
bool bleCommGenGo(const char* target) {
  if (!bleCommIsConnected()) return false;
  return queueCommand(String("go:") + target, true, false);
}

// Generator: Streaming-Punkt ohne Bestaetigung (F3), hohe Punktrate.
bool bleCommOssmHasStreamX() { return bleCommIsConnected() && g_ossmSpx; }
bool bleCommGenStreamX(int hundredths, int durationMs) {
  if (!bleCommIsConnected()) return false;
  if (hundredths < 0) hundredths = 0;
  if (hundredths > 10000) hundredths = 10000;
  if (durationMs < 0) durationMs = 0;
  return queueCommand(String("streamx:") + String(hundredths) + ":" + String(durationMs), false, false);
}
bool bleCommGenStream(int position, int durationMs) {
  if (!bleCommIsConnected()) return false;
  if (position < 0) position = 0;
  if (position > 100) position = 100;
  if (durationMs < 0) durationMs = 0;
  return queueCommand(String("stream:") + String(position) + ":" + String(durationMs), false, false);
}
