// =====================================================================
//  Generator-Link (iPhone -> M5) fuer die Stock-Kette   -  Stand gen-s5 (BPM)
//  Ab gen-s5 (17.11.): nur BPM-Modus mit OSSM GEN1. B:<bpm> statt S:, LIM:S = max. BPM,
//  Schiene/Abstand von der OSSM (rail/keep), GEN:1 gesperrt ohne Schiene, RAIL: entfernt.
//  Status zusaetzlich: gs=Soll-BPM, gb=gesendete BPM, keep, tr=nutzbarer Weg mm, ob=OSSM-BPM, bm=max. BPM.
//
//  iPhone (Bluefy, ossm-session-generator)  --BLE-->  M5 (Peripheral)  --BLE-->  OSSM Stock
//                                        M5 (Central, Marcos BleComm)
//
//  Werte gehen ueber Marcos SendCommand() an die OSSM (wie beim Encoder),
//  das Display zieht ueber die bestaetigten OSSM-Werte mit.
//  Einheiten in diesem Stand noch Prozent (BPM/mm folgen, E5/E7).
//
//  Regeln (interne Entwicklungsnotizen):
//   - Freigabe: GEN:1 zeigt "GENERATOR FREIGEBEN" auf dem Display, bestaetigt
//     wird NUR per Touch (30 s). Ohne Freigabe nimmt die M5 nur PING, OFF,
//     GEN:0/1 und TEST:HANG an.
//   - Heartbeat (E3): Freigabe aktiv und 2 s kein Befehl (auch PING) oder
//     iPhone getrennt -> Generator aus, Sensation 0, Speed in 5 s sanft auf
//     30 BPM (umgerechnet ueber gemessene Schiene; Schiene unbekannt -> auf 0),
//     Maschine laeuft weiter bis zur naechsten Eingabe an der M5.
//   - Hand-Werte: Encoder/Tasten an der M5 gelten bis BLK, Generator-Werte
//     fuer diesen Kanal werden bis dahin ignoriert. Hand-Werte werden auf
//     LIM gekappt (solange Freigabe aktiv).
//   - Pause: Mitteltaste an der M5 = AUS/Weiter (Marco). Nach Hand-AUS
//     ignoriert die M5 ON vom iPhone, bis an der M5 wieder gestartet wird.
//   - Home-Screen verlassen oder GEN:0 -> Maschine AUS, Freigabe weg.
//
//  Befehle (Text, mehrere mit ';' oder Zeilenumbruch getrennt):
//   PING                  Lebenszeichen
//   GEN:1 / GEN:0         Freigabe anfragen / beenden
//   S:<0..100>            Speed %
//   D:<0..100>            Tiefe %
//   H:<0..100>            Hub %
//   X:<-100..100>         Sensation (0 = neutral)
//   P:<0..6>              Pattern (0 Simple, 1 Teasing/Pounding, 2 Robo,
//                         3 Half'n'Half, 4 Deeper, 5 Stop'n'Go, 6 Insist)
//   ON / OFF              Maschine an / aus (OFF immer erlaubt)
//   BLK                   neuer Block: Hand-Werte verfallen
//   LIM:S=,D=,H=,A=       Grenzen in % (jederzeit, einzeln moeglich; A nur Streaming)
//   RAIL:<mm>             Schienenlaenge von Hand (50..400, gespeichert; gilt wenn RAD-Lesen fehlt)
//   TEST:HANG             blockiert loop() 8 s (Test Haenger-Schutz, gen_guard.h)
//
//  Streaming (S1-S4):
//   MODE:ST / MODE:SE     Moduswechsel Streaming / StrokeEngine. Ablauf: anhalten
//                         (aus Streaming erst auf Pos. 0), go:menu, Zielmodus,
//                         Werte neu senden. Maschine bleibt danach AUS bis ON.
//   ST:<pos>:<ms>         Streaming-Punkt, pos 0..100 im Fenster Tiefe/Hub,
//                         ms 10..10000. Nur im Streaming-Modus, nicht bei Pause.
//   Im Streaming: ON setzt Speed % = LIM S (Geschwindigkeitsgrenze),
//   Sensation % = LIM A (Beschleunigungsgrenze, LIM:A=<%>). Ohne LIM = 100 %
//   (nur Grenzen von Stock und Homing). X/P werden gemerkt, wirken erst in StrokeEngine.
//   Verbindung weg im Streaming (S2): langsam in 3 s auf Pos. 0, dort halten.
//
//  Status (Notify/Read, JSON) alle 500 ms:
//   {"v":"gen-s3","mode":"se"|"st"|"sw"(Wechsel laeuft),"run":Generator AN,"gs":Soll-Speed %,"c":OSSM verbunden,"st":Zustand OSSM,"on":an,
//    "g":Freigabe aktiv,"arm":wartet auf Touch,"hold":Hand-Pause,
//    "ov":Hand-Werte (1 Speed,2 Tiefe,4 Hub,8 Sensation),"soft":sanft runter aktiv,
//    "ls","ld","lh","la","lv": Grenzen (lv = mittlere Geschwindigkeit mm/s, gen-s17),
//    "s","d","h","x","pt": von der OSSM bestaetigte Werte (x in -100..100),
//    "rail": gemessene Schienenlaenge in mm (-1 = unbekannt, gen_rail.h),
//    "n": Zahl empfangener Befehle,"e": letzter Fehler}
// =====================================================================
#pragma once

#define GEN_SVC_UUID "6f73736d-6765-6e00-8000-00805f9b0101"
#define GEN_CMD_UUID "6f73736d-6765-6e00-8000-00805f9b0102"
#define GEN_ST_UUID  "6f73736d-6765-6e00-8000-00805f9b0103"
#define GEN_DG_UUID  "6f73736d-6765-6e00-8000-00805f9b0104"   // Diagnose (JSON, alle 2 s)
#define GEN_DIAG_MS  2000
#define GEN_ADV_NAME "OSSM-M5-GEN-S"

#define GEN_HEARTBEAT_MS   6000   // E3; 21.11.2026: 6 s statt 2 s (kurze iOS-Funkaussetzer)
#define GEN_ARM_TIMEOUT_MS 30000
#define GEN_KNOB_MM 5.0f          // Drehknopf Hub: 0,5 cm pro Rastschritt
#define GEN_KNOB_D_MM 2.5f        // Drehknopf Tiefe: 0,25 cm pro Rastschritt (gen-s14a)
#define GEN_LOST_PAUSE_MS 60000   // iPhone so lange weg -> Pause
#define GEN_HANG_ARM_MS   10000   // TEST:HANG nur so kurz nach TEST:ARM
#define GEN_BPM_WAIT_MS 3000   // Start: so lange auf OSSM-BPM > 0 warten
#define GEN_BPM_LOST_MS 1500   // Lauf: OSSM-BPM 0 so lange -> Halt
#define GEN_SOFT_MS        5000   // E3: sanft runter in 5 s
#define GEN_SOFT_BPM       30.0f  // E3: auf 30 BPM
// O1: Stock-OSSM mit maxRPM 2400 -> Spitze 1600 mm/s (Pulley 20 x 2 mm). Muss zur OSSM-Firmware passen!
#define GEN_VMAX_MMS       1600
// BPM-Modus (OSSM GEN1): feste Obergrenze + physikalische Grenze aus Hub
#define GEN_BPM_CAP        240.0f   // mehr ist nicht realistisch (17.11.)
#define GEN_AMAX_MMS2      50000.0f // Stock maxAcceleration
// gen-s17 (28.11.2026): Koerper-Grenze mittlere Geschwindigkeit Hub*BPM/30 in mm/s (= Hub-Grenze des Generators).
// Generator schickt LIM:V=<mm/s>; ohne V gilt der hoechste Generator-Wert heute (0,75 m/s, Porno-Spitze).
#define GEN_VAVG_MMS       750.0f
// gen-s17 (G69): Wiedereintritt im Streaming: Punkt von ausserhalb (flacher als Eintritt) nach innen wird geteilt,
// erst mit hoechstens 20 mm/s bis zum Eintritt (Eichel drin, wie Direkt-Knopf und Generator v7.17), dann weiter.
#define GEN_REENTRY_MMS    20.0f
#define GEN_RUN_PCT        50       // Speed % als "laeuft"-Signal im BPM-Modus (Tempo kommt aus BPM)

void genLinkInit();   // nach commInit() aufrufen (NimBLE muss initialisiert sein)
void genLinkTick();   // in loop() aufrufen

// Hook in SendCommand(): sieht jeden OSSM-Befehl. Erkennt Hand-Eingaben,
// kappt sie auf LIM und merkt Pause. Gibt false zurueck, wenn der Befehl
// verworfen werden soll.
bool genFilterOutgoing(int command, float* value);

// Echte Hand-Eingabe an der M5 (Encoder gedreht). Nur Befehle
// innerhalb von 1,5 s danach gelten als Hand-Wert bzw. Hand-Pause – Marcos
// Abgleich/Echo der OSSM-Werte loest so keine Hand-Werte mehr aus.
void genNoteHandInput();
bool genIsActive();
// Mitteltaste (kurz) bei aktiver Freigabe: Pause/Weiter nach Generator-Zustand (F4).
void genMiddleButton();
// Ersetzt Marcos Home-Logik, solange die Freigabe aktiv ist (Encoder, Tasten, eigener Bildschirm).
void genScreenTick();

float genPhoneConnIntervalMs();   // Diagnose: iPhone-Verbindungstakt, 0 = unbekannt
