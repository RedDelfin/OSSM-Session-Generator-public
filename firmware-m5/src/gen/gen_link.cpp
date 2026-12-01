// Generator-Link (iPhone -> M5). Beschreibung und Regeln siehe gen_link.h.
//
// SAFETY OVERVIEW (EN) – the M5 is the safety link between the phone and the OSSM:
//  * Arming: the generator may only move the machine after GEN:1 and a tap on the M5 ("GENERATOR FREIGEBEN").
//  * Middle button = immediate pause, always, also while the generator is active (genMiddleButton).
//  * Phone lost: no PING heartbeat for a few seconds -> mode W/S/P (keep running with notice / gently to 30 BPM then pause / pause).
//  * Own limits (LIM:...): max speed, depth, stroke, entry EM and average stroke speed V are enforced here a second time,
//    independent of the web page (genParseLim, genBpmMax). V never exceeds GEN_VAVG_MMS (750 mm/s).
//  * Re-entry: a streaming point from outside the body (shallower than EM) to inside is split; the part up to the entry
//    runs at GEN_REENTRY_MMS (20 mm/s) – see genStreamSend.
//  * Load: a hang of loop() is detected by gen_guard; the OSSM stops when BLE is lost.
#include "gen_link.h"
#include "gen_diag.h"

#include <Arduino.h>
#include <esp_system.h>
#include <NimBLEDevice.h>
#include <lvgl.h>

#include "communication/BleComm.h"
#include "communication/CommManager.h"
#include "config/config_ids.h"
#include "config/debug.h"
#include "gen/gen_rail.h"
#include "ui/ui.h"
#include "buttonhandlers/ButtonHandlers.h"
#include "screens/ScreenHandler.h"

#define GEN_STATUS_MS 250        // Pruefintervall; gesendet nur bei Aenderung
#define GEN_STATUS_MAX_MS 1000   // sonst spaetestens so oft
#define GEN_RX_MAX    512
#define GEN_SOFT_STEP_MS 250

// ---------- zwischen NimBLE-Host-Task und loop() geteilt ----------
static portMUX_TYPE genMux = portMUX_INITIALIZER_UNLOCKED;
static char genRx[GEN_RX_MAX];
static size_t genRxLen = 0;
static volatile bool genPhoneConnected = false;
static volatile bool genPhoneLost = false;
static volatile uint32_t genLastRxMs = 0;
static volatile uint16_t genPhoneItvl = 0;   // iPhone-Verbindungstakt in 1,25 ms (Diagnose)
float genPhoneConnIntervalMs() { return genPhoneConnected ? genPhoneItvl * 1.25f : 0.0f; }

// ---------- nur in loop() ----------
static bool genStarted = false;
static NimBLECharacteristic* genStatusChar = nullptr;
static NimBLECharacteristic* genDiagChar = nullptr;   // Diagnose
static uint32_t genDiagMs = 0;
static void genSendDiag();
static uint32_t genStatusMs = 0;
static uint32_t genCmdCount = 0;
static String genLastError = "";

static bool genActive = false;          // Freigabe aktiv
static bool genArmed = false;           // wartet auf Touch
static uint32_t genArmedMs = 0;
static volatile bool genArmTouched = false;
static lv_obj_t* genArmBtn = nullptr;
// Verhalten bei iPhone-Verlust (21.11.2026, vom Generator per LOST:W/S/P):
// W = weiterlaufen (Standard, Hinweis an M5, Mitte = Pause), S = sanft auf 30 BPM (+60-s-Pause), P = Pause
enum : uint8_t { GEN_LOST_WEITER = 0, GEN_LOST_SANFT = 1, GEN_LOST_PAUSE = 2 };
static uint8_t genLostMode = GEN_LOST_WEITER;
static uint32_t genLostMs = 0;        // seit wann iPhone weg (60-s-Pause)
static uint32_t genHangArmMs = 0;     // TEST:ARM-Zeitpunkt (TEST:HANG nur kurz danach)
static bool genLost = false;           // iPhone weg (kein Lebenszeichen/getrennt), Freigabe bleibt (A)
static float genPreLostBpm = -1.0f, genPreLostSens = 0.0f;   // Sollwerte vor dem Verlust (zum Fortsetzen)

// Eigener Generator-Bildschirm (Overlay), solange Freigabe aktiv
static lv_obj_t* genScr = nullptr;
static lv_obj_t* genScrState = nullptr;
static int8_t genScrHintState = -1;   // -1 = neu aufbauen
static lv_obj_t* genScrVals = nullptr;
static lv_obj_t* genScrBatt = nullptr;   // 26.11.: Akku-Anzeige
static int genScrBattLvl = -2;
static lv_obj_t* genScrHint = nullptr;
static uint32_t genScrMs = 0;

static bool genHold = false;            // Hand-Pause (Mitteltaste AUS)
static uint8_t genOv = 0;               // Hand-Werte: 1 S, 2 D, 4 H, 8 X
static float genLimS = GEN_BPM_CAP, genLimD = 100, genLimH = 100;   // S = max. BPM
// 22.11.2026 (C2-C4): Tiefe/Hub in mm. Grenzen in mm vom Generator (-1 = keine); intern bleibt % des
// nutzbaren Wegs (OSSM), umgerechnet mit dem gemessenen Weg -> Schienenwechsel aendert keine Tiefe.
static float genLimDmm = -1, genLimHmm = -1;
static bool genFromGen = false;         // SendCommand kommt vom Generator
static uint32_t genHandOnOffMs = 0;
static volatile uint32_t genHandMs = 0;   // letzte echte Hand-Eingabe
#define GEN_HAND_WINDOW_MS 1500

void genNoteHandInput() { genHandMs = millis(); }
bool genIsActive() { return genActive; }


// Modus der OSSM aus Sicht des Generators (S4)
// (genModeIsStreaming unten definiert)
enum GenMode { GEN_MODE_SE = 0, GEN_MODE_ST = 1, GEN_MODE_SW = 2 };
static GenMode genMode = GEN_MODE_SE;
static GenMode genModeTarget = GEN_MODE_SE;
static uint8_t genSwStep = 0;
static uint32_t genSwMs = 0;
static float genLimA = 100;             // Beschleunigungsgrenze Streaming in % (S3)
static float genLimV = GEN_VAVG_MMS;    // gen-s17: mittlere Geschwindigkeit Hub*BPM/30 (mm/s), LIM:V
static float genLastD = -1, genLastH = -1, genLastX = 0, genLastP = 0;

static bool genSoft = false;            // sanft runter (E3)
static uint32_t genSoftStartMs = 0, genSoftSentMs = 0;
static float genSoftFrom = 0, genSoftTo = 0;   // BPM

static bool genModeIsStreaming() { return genMode == GEN_MODE_ST; }


// ---------------------------------------------------------------------
class GenServerCallbacks : public NimBLEServerCallbacks {
  void onConnect(NimBLEServer* server, NimBLEConnInfo& info) override {
    (void)server;
    genPhoneItvl = info.getConnInterval();
    genPhoneConnected = true;
    genLastRxMs = millis();
  }
  void onConnParamsUpdate(NimBLEConnInfo& info) override { genPhoneItvl = info.getConnInterval(); }
  void onDisconnect(NimBLEServer* server, NimBLEConnInfo& info, int reason) override {
    (void)server; (void)info; (void)reason;
    genPhoneConnected = false;
    genPhoneLost = true;
  }
};

class GenCmdCallbacks : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic* c, NimBLEConnInfo& info) override {
    (void)info;
    NimBLEAttValue v = c->getValue();
    const uint8_t* data = v.data();
    size_t n = v.length();
    portENTER_CRITICAL(&genMux);
    for (size_t i = 0; i < n && genRxLen < GEN_RX_MAX - 2; i++) genRx[genRxLen++] = (char)data[i];
    if (genRxLen < GEN_RX_MAX - 1) genRx[genRxLen++] = ';';
    portEXIT_CRITICAL(&genMux);
    genLastRxMs = millis();   // jeder Schreibzugriff zaehlt als Lebenszeichen
  }
};

static GenServerCallbacks genServerCb;
static GenCmdCallbacks genCmdCb;

// ---------------------------------------------------------------------
static float clampf(float v, float lo, float hi) { return v < lo ? lo : (v > hi ? hi : v); }
// gen-s18 (N20): Hoechstgeschwindigkeit der OSSM aus ihrem Status ("vm"), sonst wie bisher fest GEN_VMAX_MMS
static float genVmax() { const float v = bleCommOssmVmaxMms(); return v >= 200.0f ? v : (float)GEN_VMAX_MMS; }
static int genRound(float v) { return (int)(v + 0.5f); }

// ===== BPM-Modell (B1/B2, 17.11.2026): der Generator laeuft nur noch in BPM =====
// genRun   = Maschine laeuft (ON bis OFF/Pause)
// genBpm   = Soll-BPM (vom iPhone oder Drehknopf), bleibt in der Pause erhalten
// genBpmCur= gerade an die OSSM gesendete BPM (Rampen); Grenze genBpmMax()
// Speed % ist nur noch An/Aus (GEN_RUN_PCT bzw. 0); im Streaming 100 %.
static bool genRun = false;
static float genBpm = 0.0f;
static float genBpmCur = 0.0f;
static int genBpmSentTenths = -1;
static bool genRamp = false;          // hoch (Start/Weiter/Rueckkehr)
static float genRampFrom = 0.0f;
static uint32_t genRampMs = 0, genRampStartMs = 0;
// BPM-Sperre (20.11.2026): Lauf-Speed erst, wenn die OSSM BPM > 0 meldet. Ohne BPM
// liefe die OSSM im Stock-%-Modus (Speed 50 = 800 mm/s) -> nie zulassen.
static bool genWaitBpm = false;
static uint32_t genWaitBpmMs = 0, genNoBpmMs = 0;

static float genMmToPct(float mm) { const float tr = genTravelMm(); return tr > 0 ? mm * 100.0f / tr : -1.0f; }
static float genPctToMm(float pct) { const float tr = genTravelMm(); return tr > 0 ? pct * tr / 100.0f : -1.0f; }
static float genLimDPct() { const float p = genLimDmm >= 0 ? genMmToPct(genLimDmm) : -1; return (p >= 0 && p < genLimD) ? p : genLimD; }
static float genLimHPct() { const float p = genLimHmm >= 0 ? genMmToPct(genLimHmm) : -1; return (p >= 0 && p < genLimH) ? p : genLimH; }
// gen-s15 (23.11.2026, Etappe C-a/C-b): Streaming-Punkte mit Tempo-Grenze und feiner Position.
// Fenster = aktuelle Tiefe/Hub (wie Stock, schon auf LIM gekappt). Tempo-Grenze als BPM-Gegenwert:
// v_max = Hub * Speed-Grenze / 30 (wie StrokeEngine-Durchschnitt), dazu Mechanik 1,6 m/s und 50 m/s^2.
// Zu schnelle Punkte bekommen mehr Zeit (nie kuerzerer Weg).
static float genStreamLastMm = -1.0f;
static uint32_t genStreamStretch = 0, genStreamPts = 0;
// gen-s15c (24.11.2026): Rueckstau begrenzen. Der M5 schaetzt, wann die OSSM die gesendeten Punkte
// abgefahren hat; liegt das mehr als GEN_STREAM_LAG_MS in der Zukunft, wird der neue Punkt verworfen
// (sonst fahren alte, schnelle Punkte noch lange nach einer neuen Grenze bzw. nach Verlust).
#define GEN_STREAM_LAG_MS 700
static uint32_t genStreamBusyUntil = 0, genStreamDrop = 0;
// gen-s15e: nach Wechsel auf StrokeEngine Tiefe/Hub erst mit ON senden (OSSM faehrt bei Speed 0 sonst zur Tiefe)
static bool genLenDeferred = false;
// gen-s15f: Eintrittspunkt in mm (vom Generator per LIM:EM=), -1 = unbekannt. Rueckzuege fahren nur bis hier.
static float genEntryMm = -1.0f;
static float genStreamMinMs(float dMm, float hubMm) {
  if (dMm <= 0.05f) return 0;
  float bpm = genLimS < GEN_BPM_CAP ? genLimS : GEN_BPM_CAP;
  float v = hubMm > 0.5f ? hubMm * bpm / 30.0f : genVmax();
  // gen-s17: Koerper-Grenze. LIM V gilt fuer den Durchschnitt; Formen fahren einzelne Abschnitte bis 1/0,3 schneller
  // (formen-lib, kleinster Zeit-Faktor t 0,3) -> je Punkt hoechstens V * 10/3, damit keine Form gebremst wird.
  if (v > genLimV * 10.0f / 3.0f) v = genLimV * 10.0f / 3.0f;
  if (v > genVmax()) v = genVmax();
  if (v < 1.0f) v = 1.0f;
  const float tv = dMm / v * 1000.0f;
  const float ta = 2.0f * sqrtf(dMm / GEN_AMAX_MMS2) * 1000.0f;   // Dreieck-Profil
  return tv > ta ? tv : ta;
}
// gen-s15f: Rueckzug-Ziel im aktuellen Fenster: Eintrittspunkt (nicht tiefer als Tiefe), sonst flacher Rand
static bool genStreamSend(float frac, int ms, bool limit);
static void genStreamRetract(int ms) {
  const float dMm = genLastD >= 0 ? genPctToMm(genLastD) : -1.0f;
  float hMm = genLastH >= 0 ? genPctToMm(genLastH) : -1.0f;
  if (dMm >= 0 && hMm > dMm) hMm = dMm;
  float f = 0.0f;
  if (genEntryMm >= 0 && dMm > 0 && hMm > 0.5f) {
    const float lo = dMm - hMm;
    float t = genEntryMm < dMm ? genEntryMm : dMm;
    f = (t - lo) / hMm;
    if (f < 0) f = 0;
    if (f > 1) f = 1;
  }
  genStreamBusyUntil = millis();
  genStreamSend(f, ms, false);
}
// frac 0..1 im Fenster (0 = flach/Fensteranfang, 1 = Tiefe); an die OSSM umgedreht gesendet
// SAFETY (EN): streaming point -> OSSM. Points are kept inside the window and below the speed limit V; a move from outside the
// body to inside is split so the stretch up to the entry runs at 20 mm/s (GEN_REENTRY_MMS).
static bool genStreamSend(float frac, int ms, bool limit) {
  if (frac < 0) frac = 0;
  if (frac > 1) frac = 1;
  const float dMm = genLastD >= 0 ? genPctToMm(genLastD) : -1.0f;
  float hMm = genLastH >= 0 ? genPctToMm(genLastH) : -1.0f;
  if (dMm >= 0 && hMm > dMm) hMm = dMm;
  if (limit) {
    const uint32_t now = millis();
    if ((int32_t)(genStreamBusyUntil - now) > GEN_STREAM_LAG_MS) { ++genStreamDrop; return true; }
  }
  if (limit && dMm > 0 && hMm > 0.5f) {
    const float mm = dMm - hMm + frac * hMm;
    // gen-s17 (G69): Wiedereintritt teilen. Nur bei bekannter Lage ausserhalb (unbekannt: keine Teilung, sonst
    // wuerde ein Toy, das schon drin ist, erst zum Eintritt zurueckgezogen).
    if (genEntryMm >= 0 && genStreamLastMm >= 0 && genStreamLastMm < genEntryMm - 0.5f && mm > genEntryMm + 0.5f) {
      const float fe = (genEntryMm - (dMm - hMm)) / hMm;
      if (fe > 0.0f && fe < 1.0f) {
        const int ms1 = (int)ceilf((genEntryMm - genStreamLastMm) / GEN_REENTRY_MMS * 1000.0f);
        genStreamSend(fe, ms1, false);   // setzt genStreamLastMm auf den Eintritt
        ++genStreamStretch;
        ms = ms > ms1 ? ms - ms1 : 0;
      }
    }
    const float d = genStreamLastMm >= 0 ? fabsf(mm - genStreamLastMm) : hMm;   // unbekannt: voller Hub
    const float mn = genStreamMinMs(d, hMm);
    if (ms < mn) { ms = (int)ceilf(mn); ++genStreamStretch; }
    genStreamLastMm = mm;
  } else if (dMm > 0 && hMm > 0.5f) {
    genStreamLastMm = dMm - hMm + frac * hMm;
  }
  if (ms > 10000) ms = 10000;
  {
    const uint32_t now = millis();
    const uint32_t start = (int32_t)(genStreamBusyUntil - now) > 0 ? genStreamBusyUntil : now;
    genStreamBusyUntil = start + (uint32_t)ms;
  }
  ++genStreamPts;
  // 24.11.2026: OSSM-Richtung wie Stock: 0 = tief, Maximum = flach -> umdrehen (frac 1 = tief)
  if (bleCommOssmHasStreamX()) return bleCommGenStreamX((int)lroundf((1.0f - frac) * 10000.0f), ms);
  return bleCommGenStream((int)lroundf((1.0f - frac) * 100.0f), ms);
}

// v = Hub*BPM/20 <= vmax, a = Hub*BPM^2/200 <= amax (SimpleStroke, Sensation 0)
static float genBpmMax() {
  float m = genLimS < GEN_BPM_CAP ? genLimS : GEN_BPM_CAP;
  const float tr = genTravelMm();
  const float h = genLastH >= 0 ? genLastH : 0;
  if (tr > 0 && h > 0) {
    const float hubMm = h * 0.01f * tr;
    const float vLim = 20.0f * genVmax() / hubMm;
    const float aLim = sqrtf(200.0f * GEN_AMAX_MMS2 / hubMm);
    const float bLim = 30.0f * genLimV / hubMm;   // gen-s17: Hub*BPM/30 <= LIM V
    if (vLim < m) m = vLim;
    if (aLim < m) m = aLim;
    if (bLim < m) m = bLim;
  }
  return m;
}

// BPM an die OSSM (gekappt, nur bei Aenderung)
static bool genPushBpm(float b, bool force = false) {
  const float mx = genBpmMax();
  if (b > mx) b = mx;
  // Nie 0 senden: set:bpm:0 schaltet die OSSM in den %-Modus und sie liefe mit
  // GEN_RUN_PCT (50 % = 800 mm/s). 1 BPM = praktisch Stillstand (60 s pro Zyklus).
  if (b < 1.0f) b = 1.0f;
  genBpmCur = b;
  const int t = genRound(b * 10.0f);
  if (!force && t == genBpmSentTenths) return true;
  genBpmSentTenths = t;
  return bleCommGenSet("bpm", t);
}

static void genRampBegin(float from) {
  if (from < 0) from = 0;
  genRampFrom = from;
  genRampStartMs = millis();
  genRampMs = genRampStartMs;
  genRamp = genBpm > from;
  genPushBpm(genRamp ? from : genBpm);
}

static bool genModeIsStreaming();

// Alle Generator-Befehle gehen roh an die OSSM (bleCommGenSet), nicht durch Marcos
// SendCommand-Logik (Auto-Start/-Stopp, Pausen-Speed, Stroke-0-Sonderfall).
static bool genSend(int cmd, float value) {
  switch (cmd) {
    case ON: {
      genRun = true;
      if (genLenDeferred) {
        genLenDeferred = false;
        if (genLastD >= 0) bleCommGenSetLen(true, genLastD);
        if (genLastH >= 0) bleCommGenSetLen(false, genLastH);
      }
      if (genModeIsStreaming()) { genRamp = false; return bleCommGenSet("speed", 100); }   // B: Kurve gibt Tempo vor
      float start = GEN_SOFT_BPM < genBpm ? GEN_SOFT_BPM : genBpm;
      genRampBegin(start);                       // erst BPM, dann an
      // Speed erst in genBpmGuardTick(), sobald die OSSM BPM > 0 bestaetigt
      genWaitBpm = true;
      genWaitBpmMs = millis();
      genNoBpmMs = 0;
      return true;
    }
    case OFF:
      genRun = false;
      genRamp = false;
      genWaitBpm = false;
      if (genModeIsStreaming()) { genStreamLastMm = -1.0f; genStreamBusyUntil = millis(); }   // wartende Punkte verwirft die OSSM -> Position unsicher
      return bleCommGenSet("speed", 0);
    case DEPTH:     return bleCommGenSetLen(true, value);    // mm-genau mit OSSM GEN1 (23.11.)
    case STROKE:    return bleCommGenSetLen(false, value);
    case SENSATION: return bleCommGenSet("sensation", genRound((value + 100.0f) * 0.5f));
    case PATTERN:   return bleCommGenSet("pattern", genRound(value));
    default:        return false;
  }
}

// Neue Soll-BPM: laeuft gerade eine Rampe, zieht sie zum neuen Ziel; sonst direkt.
static void genSetBpm(float b) {
  genBpm = clampf(b, 0, GEN_BPM_CAP);
  if (!genRun || genModeIsStreaming()) return;
  if (genRamp && genBpm > genBpmCur) return;
  genRamp = false;
  genPushBpm(genBpm);
}

// BPM-Sperre: ohne bestaetigte OSSM-BPM kein Lauf (sonst Stock-%-Modus).
static void genBpmFail(const char* why) {
  genHold = true;
  genSoft = false;
  genSend(OFF, 0.0f);
  genLastError = why;
  Serial.printf("[GEN] Halt: %s (OSSM-BPM %.1f)\n", why, bleCommOssmBpm());
}

// SAFETY (EN): the OSSM must confirm BPM mode; without confirmation (or if it is lost) the machine is stopped and held.
static void genBpmGuardTick() {
  if (!genActive || !genRun || genModeIsStreaming() || !bleCommIsConnected()) {
    genWaitBpm = false;
    genNoBpmMs = 0;
    return;
  }
  const uint32_t now = millis();
  const float ob = bleCommOssmBpm();
  if (genWaitBpm) {
    if (ob > 0.0f) {
      genWaitBpm = false;
      genNoBpmMs = 0;
      bleCommGenSet("speed", GEN_RUN_PCT);
    } else if (now - genWaitBpmMs > GEN_BPM_WAIT_MS) {
      genWaitBpm = false;
      genBpmFail("ossm_ohne_bpm");
    }
    return;
  }
  if (ob > 0.0f) { genNoBpmMs = 0; return; }
  if (!genNoBpmMs) { genNoBpmMs = now; genPushBpm(genBpmCur, true); return; }   // einmal nachsenden
  if (now - genNoBpmMs > GEN_BPM_LOST_MS) genBpmFail("ossm_bpm_verloren");
}

static void genRampTick() {
  if (!genRamp) return;
  if (!genRun || !bleCommIsConnected()) { genRamp = false; return; }
  const uint32_t now = millis();
  if (now - genRampMs < GEN_SOFT_STEP_MS) return;
  genRampMs = now;
  const float t = clampf((float)(now - genRampStartMs) / GEN_SOFT_MS, 0, 1);
  float b = genRampFrom + (genBpm - genRampFrom) * t;
  if (t >= 1.0f || b >= genBpm) { b = genBpm; genRamp = false; }
  genPushBpm(b);
}

// F4 / Sollwert-Modell: Mitteltaste schaltet nur Lauf/Pause. Pause sendet Speed 0,
// die Soll-BPM bleibt; Weiter laeuft mit Start-Rampe zur Soll-BPM.
// SAFETY (EN): middle button always pauses immediately (no confirmation), even during generator control.
void genMiddleButton() {
  if (!genActive || !bleCommIsConnected()) return;
  genSoft = false;
  if (genRun) {
    genHold = true;
    genSend(OFF, 0.0f);
    Serial.println("[GEN] Mitteltaste: Pause");
  } else {
    genHold = false;
    genSend(ON, 0.0f);
    Serial.println("[GEN] Mitteltaste: Start");
  }
}

// ---------- Freigabe-Knopf auf dem Display (nur Touch) ----------
static void genArmEvent(lv_event_t* e) {
  if (lv_event_get_code(e) == LV_EVENT_CLICKED) genArmTouched = true;
}

bool genArmTouchActive() { return genArmBtn != nullptr; }

static void genArmShow(bool show) {
  if (show && !genArmBtn) {
    genArmBtn = lv_btn_create(lv_layer_top());
    lv_obj_set_size(genArmBtn, 260, 110);
    lv_obj_center(genArmBtn);
    lv_obj_set_style_bg_color(genArmBtn, lv_color_hex(0xC0392B), LV_PART_MAIN);
    lv_obj_t* l = lv_label_create(genArmBtn);
    lv_label_set_text(l, "GENERATOR\nFREIGEBEN");
    lv_obj_set_style_text_align(l, LV_TEXT_ALIGN_CENTER, LV_PART_MAIN);
    lv_obj_set_style_text_font(l, &lv_font_montserrat_24, LV_PART_MAIN);
    lv_obj_center(l);
    lv_obj_add_event_cb(genArmBtn, genArmEvent, LV_EVENT_CLICKED, nullptr);
  } else if (!show && genArmBtn) {
    lv_obj_delete(genArmBtn);
    genArmBtn = nullptr;
  }
}

static bool genOnAllowedScreen() {
  lv_obj_t* a = lv_scr_act();
  return a == ui_Home || a == ui_Streaming;
}

// GEN:1 im Menue (z. B. nach M5-Neustart): erst selbst auf Home wechseln wie Marcos
// Menue-Knopf "Home", dann Freigabe-Knopf zeigen. 0 = nichts ausstehend.
static uint32_t genArmPendingMs = 0;
#define GEN_ARM_PENDING_MS 10000
static void genArmBegin() {
  genArmPendingMs = 0;
  genArmed = true;
  genArmedMs = millis();
  genArmTouched = false;
  genArmShow(true);
}

static void genStop(const char* reason, bool machineOff) {
  if (genActive || genArmed) Serial.printf("[GEN] aus: %s\n", reason);
  genActive = false;
  genArmed = false;
  genLost = false;
  genArmShow(false);
  if (machineOff && bleCommIsConnected()) {
    if (genMode == GEN_MODE_ST) genStreamRetract(3000);   // S2: langsam raus bis Eintritt
    genSend(OFF, 0.0f);
  }
  genLastError = reason;
}

// ---------- Hook aus SendCommand() ----------
// Bei aktiver Freigabe laeuft Marcos Home-Logik nicht (eigener Generator-Bildschirm).
// Was trotzdem von Marco kommt, wird verworfen – ausser OFF (Sicherheit).
bool genFilterOutgoing(int command, float* value) {
  (void)value;
  if (genFromGen) return true;
  if (genActive || genSoft) {
    if (command == OFF) { genRun = false; genRamp = false; genSoft = false; return true; }
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------
void genLinkInit() {
  if (genStarted) return;
  if (!NimBLEDevice::isInitialized()) NimBLEDevice::init("M5-OSSM-Remote");

  NimBLEServer* server = NimBLEDevice::createServer();
  server->setCallbacks(&genServerCb, false);
  server->advertiseOnDisconnect(true);

  NimBLEService* svc = server->createService(GEN_SVC_UUID);
  NimBLECharacteristic* cmd = svc->createCharacteristic(
      GEN_CMD_UUID, NIMBLE_PROPERTY::WRITE | NIMBLE_PROPERTY::WRITE_NR);
  cmd->setCallbacks(&genCmdCb);
  genStatusChar = svc->createCharacteristic(
      GEN_ST_UUID, NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY);
  genStatusChar->setValue("{}");
  genDiagChar = svc->createCharacteristic(
      GEN_DG_UUID, NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY);
  genDiagChar->setValue("{}");
  svc->start();

  NimBLEAdvertising* adv = NimBLEDevice::getAdvertising();
  adv->addServiceUUID(GEN_SVC_UUID);
  adv->setName(GEN_ADV_NAME);
  adv->enableScanResponse(true);
  adv->start();

  genStarted = true;
  LogDebug("[GEN] Peripheral gestartet");
}

// ---------------------------------------------------------------------
// SAFETY (EN): parse LIM:S=..,DM=..,HM=..,EM=..,V=.. – values are clamped to the device maxima; V can only lower the default.
static void genParseLim(const String& u) {
  // LIM:S=60,D=80,H=50 (einzeln moeglich)
  int i = 4;
  while (i < (int)u.length()) {
    int comma = u.indexOf(',', i);
    if (comma < 0) comma = u.length();
    const String part = u.substring(i, comma);
    if (part.length() >= 4 && part.charAt(2) == '=') {   // DM=/HM= in mm (C4)
      const float mm = clampf(part.substring(3).toFloat(), 0, 1000);
      if (part.startsWith("DM")) genLimDmm = mm;
      else if (part.startsWith("HM")) genLimHmm = mm;
      else if (part.startsWith("EM")) genEntryMm = mm;   // gen-s15f: Eintrittspunkt
    } else if (part.length() >= 3 && part.charAt(1) == '=') {
      const float v = clampf(part.substring(2).toFloat(), 0, 100);
      if (part.charAt(0) == 'S') genLimS = clampf(part.substring(2).toFloat(), 0, GEN_BPM_CAP);   // max. BPM
      else if (part.charAt(0) == 'D') genLimD = v;
      else if (part.charAt(0) == 'H') genLimH = v;
      else if (part.charAt(0) == 'A') genLimA = v;
      else if (part.charAt(0) == 'V') genLimV = clampf(part.substring(2).toFloat(), 50, GEN_VAVG_MMS);   // gen-s17: nie ueber den Standard
    }
    i = comma + 1;
  }
}

static void genExec(String c) {
  c.trim();
  if (c.length() == 0) return;
  genCmdCount++;
  String u = c;
  u.toUpperCase();

  if (u == "PING") return;
  if (u == "DIAG:CLR") { genDiagClear(); genSendDiag(); return; }

  if (u == "TEST:ARM") { genHangArmMs = millis(); return; }   // Testseite: erst ARM, dann HANG
  if (u == "TEST:HANG") {
    // Im Normalbetrieb gesperrt: nur innerhalb GEN_HANG_ARM_MS nach TEST:ARM
    if (!genHangArmMs || millis() - genHangArmMs > GEN_HANG_ARM_MS) { genLastError = "test_hang_gesperrt"; return; }
    genHangArmMs = 0;
    Serial.println("[GEN] TEST:HANG -> loop() blockiert 8 s");
    const uint32_t t0 = millis();
    while (millis() - t0 < 8000) { /* absichtlich blockiert */ }
    return;
  }

  if (u == "GEN:0") { genStop("gen0", true); return; }
  if (u == "GEN:1") {
    if (genActive || genArmed) return;
    if (bleCommIsConnected() && genRailMm() <= 0) { genLastError = "schiene_unbekannt"; return; }   // W1: nur mit gemessener Schiene
    if (genOnAllowedScreen()) { genArmBegin(); return; }
    if (genArmPendingMs) return;   // Wechsel auf Home laeuft schon (Seite fragt GEN:1 wiederholt)
    if (lv_scr_act() == ui_Menu && bleCommIsConnected() && ui_MenuButtonTL) {
      Serial.println("[GEN] GEN:1 im Menue -> wechsle auf Home");
      genArmPendingMs = millis();
      lv_obj_send_event(ui_MenuButtonTL, LV_EVENT_SHORT_CLICKED, NULL);
      return;
    }
    genLastError = "nicht_im_home";
    return;
  }
  if (u.startsWith("LIM:")) { genParseLim(u); return; }
  if (u == "LOST:W") { genLostMode = GEN_LOST_WEITER; return; }
  if (u == "LOST:S") { genLostMode = GEN_LOST_SANFT; return; }
  if (u == "LOST:P") { genLostMode = GEN_LOST_PAUSE; return; }
  if (u.startsWith("RAIL:")) { genLastError = "rail_entfernt_kommt_von_ossm"; return; }   // W1
  if (u == "BLK") { genOv = 0; return; }

  if (u == "OFF") {
    genSoft = false;
    if (bleCommIsConnected()) genSend(OFF, 0.0f);
    return;
  }

  if (!genActive) { genLastError = "nicht_freigegeben:" + c; return; }
  if (!bleCommIsConnected()) { genLastError = "ossm_nicht_verbunden"; return; }

  // Moduswechsel StrokeEngine <-> Streaming (S4)
  if (u == "MODE:ST" || u == "MODE:SE") {
    const GenMode t = (u == "MODE:ST") ? GEN_MODE_ST : GEN_MODE_SE;
    if (genMode == t || genMode == GEN_MODE_SW) return;
    genModeTarget = t;
    genMode = GEN_MODE_SW;
    genLenDeferred = false;
    genSwStep = 0;
    genSwMs = millis();
    return;
  }
  if (genMode == GEN_MODE_SW) { genLastError = "moduswechsel_laeuft"; return; }

  // Streaming-Punkt: ST:<pos 0..100>:<ms>
  if (u.startsWith("ST:")) {
    if (genMode != GEN_MODE_ST) { genLastError = "nicht_im_streaming"; return; }
    if (genHold) return;
    if (!genRun) { genLastError = "streaming_aus"; return; }   // OSSM verwirft Punkte bei Speed 0
    const int c2 = u.indexOf(':', 3);
    if (c2 < 0) { genLastError = "unbekannt:" + c; return; }
    const float pos = clampf(u.substring(3, c2).toFloat(), 0, 100);
    const int ms = (int)clampf(u.substring(c2 + 1).toFloat(), 10, 10000);
    if (!genStreamSend(pos / 100.0f, ms, true)) genLastError = "senden_fehlgeschlagen:" + c;
    return;
  }
  // gen-s15: Streaming-Punkt in mm ab M5-Nullpunkt: SM:<mm>:<ms>, auf das Fenster Tiefe/Hub gekappt
  if (u.startsWith("SM:")) {
    if (genMode != GEN_MODE_ST) { genLastError = "nicht_im_streaming"; return; }
    if (genHold) return;
    if (!genRun) { genLastError = "streaming_aus"; return; }
    const int c2 = u.indexOf(':', 3);
    if (c2 < 0) { genLastError = "unbekannt:" + c; return; }
    const float dMm = genLastD >= 0 ? genPctToMm(genLastD) : -1.0f;
    float hMm = genLastH >= 0 ? genPctToMm(genLastH) : -1.0f;
    if (dMm >= 0 && hMm > dMm) hMm = dMm;
    if (!(dMm > 0) || !(hMm > 0.5f)) { genLastError = "kein_fenster"; return; }
    const float mm = u.substring(3, c2).toFloat();
    const int ms = (int)clampf(u.substring(c2 + 1).toFloat(), 10, 10000);
    if (!genStreamSend((mm - (dMm - hMm)) / hMm, ms, true)) genLastError = "senden_fehlgeschlagen:" + c;
    return;
  }

  bool ok = true;
  if (u == "ON") {
    if (genHold) { genLastError = "pause_an_m5"; return; }
    ok = genSend(ON, 0.0f);
  } else if (u.startsWith("DM:") || u.startsWith("HM:")) {
    // Tiefe/Hub in mm (C2/C3): M5 rechnet mit dem gemessenen nutzbaren Weg in % um
    const float pct = genMmToPct(u.substring(3).toFloat());
    if (pct < 0) { genLastError = "schiene_unbekannt"; return; }
    if (u.charAt(0) == 'D') {
      if (genOv & 2) return;
      genLastD = clampf(pct, 0, genLimDPct());
      if (genLenDeferred && !genRun) return;   // gen-s15e: erst mit ON
      ok = genSend(DEPTH, genLastD);
    } else {
      if (genOv & 4) return;
      genLastH = clampf(pct, 0, genLimHPct());
      if (genLenDeferred && !genRun) return;
      ok = genSend(STROKE, genLastH);
      if (ok && genRun && !genModeIsStreaming()) genPushBpm(genRamp || genSoft ? genBpmCur : genBpm);
    }
  } else if (u.length() >= 3 && u.charAt(1) == ':') {
    const char k = u.charAt(0);
    const float v = u.substring(2).toFloat();
    switch (k) {
      case 'S': genLastError = "S_entfernt_nutze_B"; return;   // Generator nur noch BPM
      case 'D': if (genOv & 2) return; genLastD = clampf(v, 0, genLimDPct()); ok = genSend(DEPTH, genLastD); break;
      case 'H': if (genOv & 4) return; genLastH = clampf(v, 0, genLimHPct()); ok = genSend(STROKE, genLastH); if (ok && genRun && !genModeIsStreaming()) genPushBpm(genRamp || genSoft ? genBpmCur : genBpm); break;
      case 'X': if (genOv & 8) return; genLastX = clampf(v, -100, 100); if (genMode == GEN_MODE_ST) return; ok = genSend(SENSATION, genLastX); break;
      case 'B': if (genOv & 1) return; genSoft = false; genSetBpm(v); break;
      case 'F': ok = bleCommGenSet("fms", (int)lroundf(clampf(v, 0, 150))); break;   // 26.11.: naechste Nachfahrt im Stand schnell (einmalig, OSSM GEN1)
      case 'P': genLastP = clampf(v, 0, 6); if (genMode == GEN_MODE_ST) return; ok = genSend(PATTERN, genLastP); break;
      default:  genLastError = "unbekannt:" + c; return;
    }
  } else {
    genLastError = "unbekannt:" + c;
    return;
  }
  if (!ok) genLastError = "senden_fehlgeschlagen:" + c;
}

// E3 + Entscheidung A (17.11.): iPhone weg (Lebenszeichen fehlt oder Verbindung getrennt)
// -> Sensation 0, sanft auf 30 BPM, Maschine laeuft weiter. Die Freigabe BLEIBT; sobald
// wieder Befehle kommen, uebernimmt der Generator ohne neuen Touch.
static void genConnectionLost(const char* reason) {
  if (!genActive) { genStop(reason, false); return; }
  if (genLost) return;
  genLost = true;
  genLostMs = millis();
  genLastError = reason;
  genPreLostBpm = genBpm;
  genPreLostSens = genLastX;
  Serial.printf("[GEN] iPhone weg (%s), Freigabe bleibt, Modus %c\n", reason, "WSP"[genLostMode]);
  if (!bleCommIsConnected()) return;
  if (genMode == GEN_MODE_ST || genMode == GEN_MODE_SW) {
    // S2 + C-d (23.11.): langsam auf Fensteranfang (flach) und PAUSE; weiter nur per Mitte am M5.
    // genRun=false (ohne OFF, sonst verwirft die OSSM den Rueckzug): Mitte = einmal druecken fuer weiter
    // gen-s15c: ganz raus (Fenster bis M5-Nullpunkt: Hub = Tiefe), dann Pause
    if (genMode == GEN_MODE_ST) {
      // gen-s15f: nur bis zum Eintrittspunkt (Dildo bleibt drin); ohne Eintritt bis zum flachen Rand
      if (genEntryMm < 0 && genLastD > 0) { genLastH = genLastD; genSend(STROKE, genLastH); }
      else if (genEntryMm >= 0 && genLastD > 0) {
        const float ePct = genMmToPct(genEntryMm);
        if (ePct >= 0 && genLastD - genLastH > ePct) { genLastH = genLastD - ePct; genSend(STROKE, genLastH); }
      }
      genStreamRetract(3000);   // Rueckzug nicht hinter alte Punkte zaehlen
      genHold = true; genRun = false; vibrate(200, 300);
    }
    return;
  }
  if (genLostMode == GEN_LOST_WEITER) {
    // Werte bleiben, Maschine laeuft weiter; Bedienung am M5 (Mitte = Pause, Drehknoepfe).
    genPreLostBpm = -1.0f;   // bei Rueckkehr nichts wiederherstellen
    if (genRun) vibrate(200, 300);
    return;
  }
  if (genLostMode == GEN_LOST_PAUSE) {
    genPreLostBpm = -1.0f;
    if (genRun) { genSoft = false; genSend(OFF, 0.0f); }
    genLastError = "iphone_weg_pause";
    return;
  }
  genLastX = 0;
  genSend(SENSATION, 0.0f);
  const float target = GEN_SOFT_BPM;
  genRamp = false;
  if (!genRun) { if (genBpm > target) genBpm = target; return; }   // in Pause nur Sollwert senken
  if (genBpmCur <= target) { genBpm = genBpmCur; return; }        // schon langsamer
  genSoft = true;
  genSoftStartMs = millis();
  genSoftSentMs = 0;
  genSoftFrom = genBpmCur;
  genSoftTo = target;
  genBpm = target;
  Serial.printf("[GEN] sanft runter %.0f -> %.0f BPM\n", genSoftFrom, genSoftTo);
}

// Moduswechsel als Schrittkette. Stock setzt beim Betreten eines Modus die
// Werte zurueck (Speed 0, Hub 50, ...), daher danach alles neu senden.
// Stock: go:menu aus laufendem Modus = Notstopp -> vorher anhalten.
static void genModeTick() {
  if (genMode != GEN_MODE_SW) return;
  const uint32_t now = millis();
  const uint32_t dt = now - genSwMs;
  const String st = bleCommGetMachineStateName(true);
  auto next = [&](uint8_t step) { genSwStep = step; genSwMs = now; };
  auto fail = [&](const char* why) {
    genLastError = why;
    genMode = genModeTarget == GEN_MODE_ST ? GEN_MODE_SE : GEN_MODE_ST;   // zurueck auf alten Stand
    Serial.printf("[GEN] Moduswechsel abgebrochen: %s\n", why);
  };
  if (!bleCommIsConnected()) { fail("ossm_getrennt"); return; }

  switch (genSwStep) {
    case 0:   // anhalten
      if (genModeTarget == GEN_MODE_SE) genStreamRetract(1500);   // aus Streaming: erst raus bis Eintritt
      genSend(OFF, 0.0f);
      next(1);
      break;
    case 1:   // auslaufen lassen
      if (dt >= 1800) { bleCommGenGo("menu"); next(2); }
      break;
    case 2:   // auf Menue warten
      if (st.startsWith("menu")) {
        bleCommGenGo(genModeTarget == GEN_MODE_ST ? "streaming" : "strokeEngine");
        next(3);
      } else if (dt > 4000) fail("menu_nicht_erreicht");
      break;
    case 3: { // auf Zielmodus warten
      const bool ok = genModeTarget == GEN_MODE_ST ? st.startsWith("streaming.idle")
                                                   : st.startsWith("strokeengine");
      if (ok) next(4);
      else if (dt > 8000) fail("modus_nicht_erreicht");
      break;
    }
    case 4:   // Werte neu senden (Maschine bleibt AUS bis ON)
      // gen-s15e (24.11.2026): in der StrokeEngine faehrt die OSSM bei Speed 0 zur neuen Tiefe
      // („Tiefe folgt“). Nach Streaming-Rueckzug/Verlust wuerde das ganz reinfahren -> erst mit ON.
      if (genModeTarget == GEN_MODE_SE && !genRun) {
        genLenDeferred = true;
      } else {
        if (genLastD >= 0) genSend(DEPTH, genLastD);
        if (genLastH >= 0) genSend(STROKE, genLastH);
      }
      if (genModeTarget == GEN_MODE_ST) {
        genSend(SENSATION, genLimA * 2.0f - 100.0f);   // S3: Sensation % = Beschleunigungsgrenze
      } else {
        genSend(SENSATION, genLastX);
        genSend(PATTERN, genLastP);
        genPushBpm(genBpm, true);
      }
      genMode = genModeTarget;
      genStreamLastMm = -1.0f;   // Position nach Wechsel unbekannt
      genStreamBusyUntil = millis();
      Serial.printf("[GEN] Modus jetzt %s\n", genMode == GEN_MODE_ST ? "Streaming" : "StrokeEngine");
      break;
  }
}

static void genSoftTick() {
  if (!genSoft) return;
  if (!bleCommIsConnected()) { genSoft = false; return; }
  const uint32_t now = millis();
  if (now - genSoftSentMs < GEN_SOFT_STEP_MS) return;
  genSoftSentMs = now;
  const float t = clampf((float)(now - genSoftStartMs) / GEN_SOFT_MS, 0, 1);
  genPushBpm(genSoftFrom + (genSoftTo - genSoftFrom) * t);
  if (t >= 1.0f) genSoft = false;
}

// ---------- Eigener Generator-Bildschirm ----------
static const char* genPatName(int p) {
  static const char* N[] = {"Simple", "Teasing/Pounding", "Robo", "Half'n'Half", "Deeper", "Stop'n'Go", "Insist"};
  return (p >= 0 && p <= 6) ? N[p] : "?";
}

static void genScrShow(bool show) {
  if (show && !genScr) {
    genScr = lv_obj_create(lv_layer_top());
    lv_obj_set_size(genScr, 320, 240);
    lv_obj_set_pos(genScr, 0, 0);
    lv_obj_clear_flag(genScr, LV_OBJ_FLAG_SCROLLABLE);
    lv_obj_set_style_bg_color(genScr, lv_color_hex(0x111111), LV_PART_MAIN);
    lv_obj_set_style_bg_opa(genScr, LV_OPA_COVER, LV_PART_MAIN);
    lv_obj_set_style_border_width(genScr, 0, LV_PART_MAIN);
    lv_obj_set_style_radius(genScr, 0, LV_PART_MAIN);
    lv_obj_set_style_text_color(genScr, lv_color_hex(0xEEEEEE), LV_PART_MAIN);
    genScrState = lv_label_create(genScr);
    lv_obj_set_style_text_font(genScrState, &lv_font_montserrat_26, LV_PART_MAIN);
    lv_obj_align(genScrState, LV_ALIGN_TOP_MID, 0, 0);
    genScrVals = lv_label_create(genScr);
    lv_obj_set_style_text_font(genScrVals, &lv_font_montserrat_22, LV_PART_MAIN);
    lv_obj_align(genScrVals, LV_ALIGN_TOP_LEFT, 0, 38);
    genScrBatt = lv_label_create(genScr);   // 26.11.: Akku wie Home-Bildschirm
    lv_obj_set_style_text_font(genScrBatt, &lv_font_montserrat_14, LV_PART_MAIN);
    lv_obj_align(genScrBatt, LV_ALIGN_TOP_RIGHT, 0, 2);
    genScrBattLvl = -2;
    lv_label_set_long_mode(genScrState, LV_LABEL_LONG_DOT);
    lv_obj_set_width(genScrState, 250);
    lv_obj_align(genScrState, LV_ALIGN_TOP_LEFT, 0, 0);
    genScrHint = lv_label_create(genScr);
    lv_obj_set_style_text_font(genScrHint, &lv_font_montserrat_14, LV_PART_MAIN);
    lv_obj_set_style_text_color(genScrHint, lv_color_hex(0x888888), LV_PART_MAIN);
    lv_label_set_text(genScrHint, "Mitte: Start/Pause   Links lang: Generator beenden");
    lv_obj_align(genScrHint, LV_ALIGN_BOTTOM_MID, 0, 0);
    genScrMs = 0;
    genScrHintState = -1;
  } else if (!show && genScr) {
    lv_obj_delete(genScr);
    genScr = genScrState = genScrVals = genScrHint = genScrBatt = nullptr;
  }
}

static void genScrUpdate() {
  if (!genScr) return;
  const uint32_t now = millis();
  if (now - genScrMs < 200) return;
  genScrMs = now;
  const char* st = genMode == GEN_MODE_SW ? "MODUSWECHSEL" : (genRun ? "LAEUFT" : "PAUSE");
  char head[64];
  snprintf(head, sizeof(head), "GEN  %s%s%s", st, genMode == GEN_MODE_ST ? "  (Stream)" : "",
           genLost ? "  iPhone weg" : "");
  lv_label_set_text(genScrState, head);
  {   // 26.11.: Akku (Symbol + %), rot unter 20 %
    const int lv = screenBatteryLevel();
    const bool ch = screenBatteryCharging();
    const int key = lv * 2 + (ch ? 1 : 0);
    if (genScrBatt && key != genScrBattLvl) {
      genScrBattLvl = key;
      char b[24];
      if (lv < 0) snprintf(b, sizeof(b), LV_SYMBOL_BATTERY_EMPTY " ?");
      else snprintf(b, sizeof(b), "%s%s %d%%", ch ? LV_SYMBOL_CHARGE " " : "",
                    lv >= 80 ? LV_SYMBOL_BATTERY_FULL : lv >= 55 ? LV_SYMBOL_BATTERY_3 : lv >= 30 ? LV_SYMBOL_BATTERY_2 : lv >= 15 ? LV_SYMBOL_BATTERY_1 : LV_SYMBOL_BATTERY_EMPTY, lv);
      lv_label_set_text(genScrBatt, b);
      lv_obj_set_style_text_color(genScrBatt, lv_color_hex(lv >= 0 && lv < 20 && !ch ? 0xC0392B : 0xEEEEEE), LV_PART_MAIN);
    }
  }
  if (genScrHint) {
    const int8_t h = genLost ? 1 : 0;
    if (h != genScrHintState) {
      genScrHintState = h;
      lv_label_set_text(genScrHint, h ? (genLostMode == GEN_LOST_WEITER ? "iPhone getrennt - laeuft weiter - Mitte = Pause"
                                                                          : "iPhone getrennt - Mitte: Start/Pause")
                                      : "Mitte: Start/Pause   Links lang: Generator beenden");
      lv_obj_set_style_text_color(genScrHint, lv_color_hex(h ? 0xE67E22 : 0x888888), LV_PART_MAIN);
    }
  }
  lv_obj_set_style_text_color(genScrState,
      lv_color_hex(genLost ? 0xE67E22 : (genRun ? 0x2E9E5B : 0xC0392B)), LV_PART_MAIN);
  // W2: Tiefe/Hub zusaetzlich in cm (nutzbarer Weg von der OSSM)
  const float tr = genTravelMm();
  char dcm[16] = "", hcm[16] = "";
  if (tr > 0) {
    snprintf(dcm, sizeof(dcm), "  %.1f cm", (genLastD < 0 ? 0 : genLastD) * 0.001f * tr);
    snprintf(hcm, sizeof(hcm), "  %.1f cm", (genLastH < 0 ? 0 : genLastH) * 0.001f * tr);
  }
  char cur[20] = "";
  if (genRun && !genModeIsStreaming() && genRound(genBpmCur) != genRound(genBpm)) snprintf(cur, sizeof(cur), " (%.0f)", genBpmCur);
  char buf[240];
  snprintf(buf, sizeof(buf),
           "Tempo  %3.0f BPM%s%s  max %.0f\nTiefe  %3.0f %%%s%s\nHub    %3.0f %%%s%s\nSens   %+4.0f%s\nMuster %s",
           genBpm, cur, (genOv & 1) ? " H" : "", genBpmMax(),
           genLastD < 0 ? 0 : genLastD, dcm, (genOv & 2) ? " H" : "",
           genLastH < 0 ? 0 : genLastH, hcm, (genOv & 4) ? " H" : "",
           genLastX, (genOv & 8) ? " H" : "",
           genPatName((int)genLastP));
  lv_label_set_text(genScrVals, buf);
}

// Wird statt Marcos Home-Logik aufgerufen, solange die Freigabe aktiv ist.
void genScreenTick() {
  if (!genActive) return;
  int st;
  if ((st = screenEncoderRampStep(0, encoder1.getCount())) != 0) {
    encoder1.setCount(0);
    genSoft = false; genOv |= 1;
    genSetBpm(clampf(genBpm + st, 0, genLimS));   // 1 BPM pro Rastschritt
  }
  if ((st = screenEncoderRampStep(1, encoder2.getCount())) != 0) {
    encoder2.setCount(0);
    genOv |= 2;
    // Drehknopf Tiefe 0,25 cm pro Rastschritt (Rampe macht schnelles Drehen groeber)
    const float stepPct = genMmToPct(GEN_KNOB_D_MM) > 0 ? genMmToPct(GEN_KNOB_D_MM) : 1.0f;
    genLastD = clampf((genLastD < 0 ? 0 : genLastD) + st * stepPct, 0, genLimDPct());
    genSend(DEPTH, genLastD);
  }
  if ((st = screenEncoderRampStep(2, encoder3.getCount())) != 0) {
    encoder3.setCount(0);
    genOv |= 4;
    const float stepPct = genMmToPct(GEN_KNOB_MM) > 0 ? genMmToPct(GEN_KNOB_MM) : 1.0f;
    genLastH = clampf((genLastH < 0 ? 0 : genLastH) + st * stepPct, 0, genLimHPct());
    genSend(STROKE, genLastH);
    if (genRun && !genModeIsStreaming()) genPushBpm(genRamp || genSoft ? genBpmCur : genBpm);
  }
  if ((st = screenEncoderRampStep(3, encoder4.getCount())) != 0) {
    encoder4.setCount(0);
    genOv |= 8;
    genLastX = clampf(genLastX + 2 * st, -100, 100);
    if (genMode != GEN_MODE_ST) genSend(SENSATION, genLastX);
  }
  if (mxclick_short_waspressed) genMiddleButton();
  if (mxclick_long_waspressed) {            // Not-Halt: sofort Pause
    genHold = true; genSoft = false;
    genSend(OFF, 0.0f);
    Serial.println("[GEN] Mitteltaste lang: Halt");
  }
  if (click2_long_waspressed) genStop("an_m5_beendet", true);
}

static void genSendDiag() {
  if (!genDiagChar) return;
  const String j = genDiagJson();
  genDiagChar->setValue((const uint8_t*)j.c_str(), j.length());
  if (genPhoneConnected && !genLost) genDiagChar->notify();
}

static void genSendStatus() {
  if (!genStatusChar) return;
  BleConfirmedValues cv{};
  const bool haveValues = bleCommGetConfirmedValues(&cv);
  String st = bleCommGetMachineStateName(true);
  st.replace("\"", "");
  String e = genLastError;
  e.replace("\"", "");

  char buf[900];
  snprintf(buf, sizeof(buf),
           "{\"v\":\"gen-s18c\",\"mode\":\"%s\",\"run\":%d,\"gs\":%.0f,\"gb\":%.1f,\"lost\":%d,\"sd\":%.0f,\"sh\":%.0f,\"sx\":%.0f,\"c\":%d,\"st\":\"%s\",\"on\":%d,"
           "\"g\":%d,\"arm\":%d,\"hold\":%d,\"ov\":%d,\"soft\":%d,"
           "\"ls\":%.0f,\"ld\":%.0f,\"lh\":%.0f,\"la\":%.0f,\"lv\":%.0f,"
           "\"s\":%.0f,\"d\":%.0f,\"h\":%.0f,\"x\":%.0f,\"pt\":%d,"
           "\"sdm\":%.0f,\"shm\":%.0f,\"ldm\":%.0f,\"lhm\":%.0f,\"rail\":%.1f,\"keep\":%.1f,\"tr\":%.1f,\"ob\":%.1f,\"vm\":%d,\"bm\":%.0f,\"rr\":%d,\"up\":%lu,\"n\":%lu,\"lm\":%d,\"spx\":%d,\"sp\":%lu,\"sst\":%lu,\"sdr\":%lu,\"em\":%.0f,\"e\":\"%s\"}",
           genMode == GEN_MODE_ST ? "st" : (genMode == GEN_MODE_SW ? "sw" : "se"), genRun ? 1 : 0, genBpm, genBpmCur, genLost ? 1 : 0, genLastD, genLastH, genLastX,
           bleCommIsConnected() ? 1 : 0, st.c_str(), OSSM_On ? 1 : 0,
           genActive ? 1 : 0, genArmed ? 1 : 0, genHold ? 1 : 0, genOv, genSoft ? 1 : 0,
           genLimS, genLimD, genLimH, genLimA, genLimV,
           haveValues ? cv.speed : -1.0f, haveValues ? cv.depth : -1.0f,
           haveValues ? cv.stroke : -1.0f, haveValues ? cv.sensation : 0.0f,
           haveValues ? cv.pattern : -1,
           genLastD >= 0 ? genPctToMm(genLastD) : -1.0f, genLastH >= 0 ? genPctToMm(genLastH) : -1.0f,
           genLimDmm, genLimHmm, genRailMm(), genKeepMm(), genTravelMm(), bleCommOssmBpm(), (int)genVmax(), genBpmMax(), (int)esp_reset_reason(), (unsigned long)(millis() / 1000), (unsigned long)genCmdCount, (int)genLostMode, bleCommOssmHasStreamX() ? 1 : 0, (unsigned long)genStreamPts, (unsigned long)genStreamStretch, (unsigned long)genStreamDrop, genEntryMm, e.c_str());
  // 21.11.2026: Puffer schonen -> nur bei Aenderung oder spaetestens alle GEN_STATUS_MAX_MS,
  // und nicht, solange das iPhone nicht antwortet (sonst stauen sich Meldungen in NimBLE).
  static uint32_t lastNotifyMs = 0;
  static uint32_t lastHash = 0;
  uint32_t h = 2166136261u;
  for (const char* q = buf; *q; ++q) {
    if (*q == '"' && q[1] == 'u' && q[2] == 'p' && q[3] == '"') break;   // ab "up" (Laufzeit) nicht vergleichen
    h = (h ^ (uint8_t)*q) * 16777619u;
  }
  genStatusChar->setValue((const uint8_t*)buf, strlen(buf));
  const uint32_t nowMs = millis();
  if (genPhoneConnected && !genLost && (h != lastHash || nowMs - lastNotifyMs >= GEN_STATUS_MAX_MS)) {
    genStatusChar->notify();
    lastHash = h;
    lastNotifyMs = nowMs;
  }
}

void genLinkTick() {
  if (!genStarted) return;
  const uint32_t now = millis();

  // Verbindung zum iPhone weg
  if (genPhoneLost) {
    genPhoneLost = false;
    genConnectionLost("iphone_getrennt");
  }

  // Empfangene Befehle abholen
  char local[GEN_RX_MAX];
  size_t n = 0;
  portENTER_CRITICAL(&genMux);
  if (genRxLen > 0) {
    memcpy(local, genRx, genRxLen);
    n = genRxLen;
    genRxLen = 0;
  }
  portEXIT_CRITICAL(&genMux);
  if (n > 0) {
    String cur;
    for (size_t i = 0; i < n; i++) {
      const char ch = local[i];
      if (ch == ';' || ch == '\n' || ch == '\r') { genExec(cur); cur = ""; }
      else cur += ch;
    }
    genExec(cur);
  }

  // Modus aus dem OSSM-Zustand nachfuehren (z. B. nach Neuverbindung)
  if (genMode != GEN_MODE_SW && bleCommIsConnected()) {
    const String st = bleCommGetMachineStateName(true);
    if (st.startsWith("streaming")) genMode = GEN_MODE_ST;
    else if (st.startsWith("strokeengine")) genMode = GEN_MODE_SE;
  }

  // Freigabe per Touch
  if (genArmed) {
    if (genArmTouched) {
      genArmTouched = false;
      genArmed = false;
      genArmShow(false);
      genActive = true;
      genHold = false;
      genLost = false;
      genOv = 0;
      {
        BleConfirmedValues cv{};
        if (bleCommGetConfirmedValues(&cv)) {
          genLastD = cv.depth; genLastH = cv.stroke;
          genLastX = cv.sensation; genLastP = cv.pattern < 0 ? 0 : cv.pattern;
        }
        genRun = OSSM_On;
        genRamp = false;
        genBpmSentTenths = -1;
        { const float ob = bleCommOssmBpm(); genBpm = genBpmCur = ob > 0 ? ob : 0; }
      }
      genLastRxMs = now;
      genLastError = "";
      Serial.println("[GEN] Freigabe per Touch");
    } else if (now - genArmedMs > GEN_ARM_TIMEOUT_MS) {
      genStop("freigabe_zeitueberschreitung", false);
    }
  }

  // Lebenszeichen (E3)
  // genLastRxMs setzt der BLE-Callback (anderer Task) -> kann juenger als "now" sein: vorzeichenbehaftet rechnen
  const int32_t rxAge = (int32_t)(now - genLastRxMs);
  if (genActive && !genLost && rxAge > (int32_t)GEN_HEARTBEAT_MS) genConnectionLost("kein_lebenszeichen");
  if (genActive && genLost && genPhoneConnected && rxAge < (int32_t)GEN_HEARTBEAT_MS) {
    genLost = false;
    genLastError = "";
    Serial.println("[GEN] iPhone wieder da, setze fort");
    // Direkt fortsetzen: Sollwerte von vor dem Verlust wiederherstellen. Speed zuegig
    // per Rampe (wie Start), Sensation direkt. Hand-Werte (H) haben Vorrang.
    genSoft = false;
    if (genPreLostBpm >= 0 && !(genOv & 1)) {
      const float from = genBpmCur;
      genBpm = genPreLostBpm;
      if (genRun && !genModeIsStreaming() && genBpm > from) genRampBegin(from);   // gleich lang wie sanft runter
      else if (genRun && !genModeIsStreaming()) genPushBpm(genBpm);
    }
    if (!(genOv & 8) && genMode != GEN_MODE_ST && genLostMode == GEN_LOST_SANFT) {
      genLastX = genPreLostSens;
      genSend(SENSATION, genLastX);
    }
    genPreLostBpm = -1.0f;
  }

  if (genArmPendingMs) {
    if (genOnAllowedScreen()) genArmBegin();
    else if (now - genArmPendingMs > GEN_ARM_PENDING_MS) { genArmPendingMs = 0; genLastError = "home_wechsel_fehlgeschlagen"; }
  }

  // OSSM getrennt / Home-Screen verlassen -> aus
  if ((genActive || genArmed) && !bleCommIsConnected()) genStop("ossm_getrennt", false);
  if ((genActive || genArmed) && !genOnAllowedScreen()) genStop("home_verlassen", true);

  // iPhone laenger weg: nach GEN_LOST_PAUSE_MS ganz anhalten (vorher endlos 30 BPM)
  if (genActive && genLost && genRun && genLostMode == GEN_LOST_SANFT && millis() - genLostMs > GEN_LOST_PAUSE_MS) {   // millis(): genLostMs kann juenger als "now" sein
    genSoft = false;
    genSend(OFF, 0.0f);
    genLastError = "iphone_weg_pause";
    Serial.println("[GEN] iPhone seit 60 s weg -> Pause");
  }

  genModeTick();
  genBpmGuardTick();
  genRampTick();
  genSoftTick();

  // Eigener Generator-Bildschirm, solange Freigabe aktiv
  genScrShow(genActive);
  genScrUpdate();

  if (now - genStatusMs >= GEN_STATUS_MS) {
    genStatusMs = now;
    genSendStatus();
  }
  if (now - genDiagMs >= GEN_DIAG_MS) {
    genDiagMs = now;
    genSendDiag();
  }
}
