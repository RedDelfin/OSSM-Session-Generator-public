# Lizenzen und Herkunft

Dieses Repository besteht aus Teilen mit unterschiedlichen Lizenzen. Jede Lizenz gilt für ihren Ordner; die Texte liegen in `LICENSES/`.

| Ordner | Inhalt | Lizenz | Herkunft |
|---|---|---|---|
| `web/` | Generator, Partner-, Kamera- und Testseite, Cloudflare-Worker | **CC BY-SA 4.0** | eigene Entwicklung |
| `web/public/content/` | Ansagen, Mantras, Aufgaben, Toys-Beispiel | **CC BY-SA 4.0** | eigene Entwicklung |
| `firmware-m5/` | Firmware für M5Stack Core2 | **CC BY-SA 4.0** | Basis: „OSSM-M5-Remote-BLE-added“ von MarcoB979, ursprünglich OSSM-M5-Remote von Ortlof. Geändert: Generator-Anbindung (`src/gen/`), BLE-Erweiterungen, Bildschirme; entfernte Addons siehe `firmware-m5/UPSTREAM.md`. |
| `firmware-ossm/` | Patches und Build für die OSSM-Firmware | **CERN-OHL-S-2.0** | Basis: KinkyMakers/OSSM-hardware, Stock-Firmware V1 (Commit `065c1c7`). Die Patches ändern Homing, BPM-Grenzen, Tiefen in mm, Streaming in mm, schnelles Nachfahren, Encoder/WLAN aus; Datum und Inhalt je Patch im Kopf der Patch-Datei. Vollständige Quelle = Upstream-Commit + Patches; Release-Binaries werden daraus gebaut. |
| `web/public/qr-lib.js` | QR-Code-Erzeugung | MIT | Kazuhiko Arase (über qrcode-terminal 0.12.0), Lizenztext im Dateikopf |

## Bibliotheken in den Firmware-Builds
Werden beim Bauen geladen, nicht mitgeliefert; ihre Lizenzhinweise gelten für die Binaries.
- M5-Firmware: M5Unified, M5GFX, LVGL (MIT), NimBLE-Arduino (Apache-2.0), OneButton (BSD), ESP32Encoder (BSD-artig).
- OSSM-Firmware: NimBLE-Arduino (Apache-2.0), WiFiManager, FastAccelStepper, ArduinoJson, FastLED, QRCode (MIT), U8g2 (BSD-2), OneButton (BSD), StrokeEngine (MIT), Ai Esp32 Rotary Encoder (**GPL-2.0**, Quelle über das Upstream-Repository).

## Namen und Marken
„OSSM“ gehört zum Projekt KinkyMakers. Name und Logo „Sparkmote“ stammen aus Marcos Firmware und werden hier nicht verwendet. „QR Code“ ist eine eingetragene Marke der DENSO WAVE INCORPORATED.

## Keine Gewähr
Die Software wird ohne Gewährleistung bereitgestellt (siehe Lizenzen). Benutzung auf eigenes Risiko, nur für Erwachsene – siehe `SICHERHEIT.md`.
