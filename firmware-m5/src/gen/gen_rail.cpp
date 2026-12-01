// Schienenlaenge von der OSSM, siehe gen_rail.h
#include "gen_rail.h"
#include "communication/BleComm.h"

float genRailMm() {
  if (!bleCommIsConnected()) return -1.0f;
  const float r = bleCommOssmRailMm();
  return (r >= GEN_RAIL_MIN_MM && r <= GEN_RAIL_MAX_MM) ? r : -1.0f;
}

float genKeepMm() {
  const float k = bleCommOssmKeepMm();
  return (k >= 0.0f && k < 50.0f) ? k : 6.0f;
}

float genTravelMm() {
  const float r = genRailMm();
  if (r <= 0) return -1.0f;
  return r - 2.0f * genKeepMm();
}
