#pragma GCC optimize ("Ofast")
#include <ESP32Encoder.h>
#include <Arduino.h>
#include <Wire.h>
#include <lvgl.h>
#include <SPI.h>
#include "OneButton.h"    // must be before config.h which uses the OneButton type
#include "config/config.h"
#include "config/debug.h"
#include "main.h"
#include "ui/ui.h"
#include "buttonhandlers/ButtonHandlers.h"
#include "addons/addonsStreaming.h"
#include "communication/CommManager.h"
#include "communication/BleComm.h"
#include "gen/gen_link.h"
#include "gen/gen_guard.h"
#include "gen/gen_rail.h"
#include "gen/gen_diag.h"
#include "screens/ScreenHandler.h"
#include "display/DisplaySetup.h"
#include <M5Unified.h>

// Shared state (defined here, declared extern in main.h)
bool dark_mode = false;
bool AtStartup = true;

// Shared numeric limits (defined here, declared extern in main.h)
float maxdepthinmm = 400.0f;
float speedlimit   = 300.0f;

// Encoder objects (declared extern in buttonhandlers/ButtonHandlers.h)
ESP32Encoder encoder1;
ESP32Encoder encoder2;
ESP32Encoder encoder3;
ESP32Encoder encoder4;

void setup(){
  auto cfg = M5.config();
  M5.begin(cfg);
  genDiagInit();   // Diagnose: Vorlauf/Coredump auswerten
  M5.Power.setChargeCurrent(BATTERY_CHARGE_CURRENT);
  LogDebug("\n Starting");      // Start LogDebug

  bleCommRegisterMainTask();
  commInit();
  displayInit();  // display, LVGL, touchpad
  ui_init();
  LogDebug("\n ui initialized");

  buttonInit();
  screenInit();  // Load NVS settings and apply to UI
  genLinkInit();  // iPhone-Generator-Link (Peripheral)
  genRailInit();  // Schienenlaenge per RAD lesen
  genGuardInit(); // Haenger-Schutz (E10)

  LogDebug("\n End setup");
}

void loop()
{
  genDiagLoopBegin();
  genDiagStage(DG_POWER);   screen_power_tick();
  genDiagStage(DG_M5UPD);   M5.update();
  genDiagStage(DG_LVGL);    lv_task_handler();
  genDiagStage(DG_BTN);     Button1.tick(); Button2.tick(); Button3.tick();
  genDiagStage(DG_GUARD);   genGuardFeed();
  genDiagStage(DG_GEN);     genLinkTick();
  genDiagStage(DG_RAIL);    genRailTick();
  genDiagStage(DG_SCREENS); handleScreens();
  genDiagStage(DG_DELAY);
  genDiagLoopEnd();
  delay(5);
}

// Screen event callbacks and handler moved to src/screens/ScreenHandler.cpp
