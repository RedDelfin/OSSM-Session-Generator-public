// =====================================================================
//  Schienenlaenge (W1, 17.11.2026): kommt von der OSSM GEN1 im Status
//  ("rail" = beim Homing gemessen, "keep" = Sicherheitsabstand je Ende).
//  Kein Handwert, kein RAD-Lesen mehr.
// =====================================================================
#pragma once

#define GEN_RAIL_MIN_MM   50.0f
#define GEN_RAIL_MAX_MM   400.0f

inline void genRailInit() {}
inline void genRailTick() {}
float genRailMm();     // gemessene Schiene in mm oder -1 (unbekannt)
float genKeepMm();     // Sicherheitsabstand je Ende (OSSM, sonst 6)
float genTravelMm();   // nutzbarer Weg = Schiene - 2 x Abstand, oder -1
