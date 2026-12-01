# Herkunft

- Quelle: https://github.com/MarcoB979/OSSM-M5-Remote-BLE-added
- Commit: `67d0136` (08.11.2026, „Publish web flasher to GitHub Pages“), Firmware-Version V2.3
- Lizenz: CC BY-SA 4.0 (siehe `LICENCE.txt`). Namensnennung: MarcoB979, ursprünglich Ortlof (OSSM-M5-Remote).
- Unverändert übernommen bis auf weggelassene Ordner/Dateien:
  `.github/`, `Hardware/` (CAD/PCB), `build/` (fertige Binaries), `webflasher/`, Build-Logs (`*.log`, `build_log*.txt`).

## Updates von Marco übernehmen
Nicht mergen. Diff zwischen altem und neuem Marco-Commit ansehen und gezielt übernehmen, danach hier Commit aktualisieren.

## Abweichungen von Marco
- `platformio.ini`: M5Unified/M5GFX 0.1.16 per Git-Tag statt Registry (Registry fand `m5stack/M5GFX @ 0.1.16` nicht mehr, 16.11.2026).
- Coyote-Addon (E-Stim) komplett entfernt: `src/addons/Coyote*`, alle Aufrufe in `main.cpp`, `CommManager.cpp`, `addonsStreaming.*`, `ScreenHandler.*`, `ui.h`, Texte in `language.h`. Grund: `coyote.hpp` fehlt upstream (sein `lib/` ist per `.gitignore` ausgeschlossen), und Coyote wird nicht genutzt.
- Aufgeräumt (Branch `aufraeumen`, 16.11.2026): Addons **Eject**, **Fist-IT** und **Advanced Penetration** (`AP-mode.*`) samt allen Aufrufen entfernt (nicht genutzt bzw. braucht OSSM-Characteristics, die Stock nicht hat). Hintergrundsuche nach Addons entfällt. Addon-Menü enthält nur noch Streaming; NVS-Namensraum dafür `addons_s` (Indizes haben sich verschoben).
- Nicht kompilierter Ballast entfernt: `Backup testing/`, `src/Files-to-delete/`, `src/Manuals-templates/`, `SquareLine_Studio/` (UI-Projekt; Änderungen erfolgen direkt im Code), `MobileWebController/` (Sparkmote-Web-App, Referenz bleibt bei Marco im Repo), `AdvancedPenetration/`, `image/` (README-Bilder), `.continue/`.
