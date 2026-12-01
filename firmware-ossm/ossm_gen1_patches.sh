#!/usr/bin/env bash
# OSSM GEN1: alle Generator-Patches auf Stock V1 (065c1c7), in dieser Reihenfolge.
# EINE Liste fuer Build- und Release-Workflow (26.11.2026).
# Aufruf: ossm_gen1_patches.sh <Software-Verzeichnis> [Motor-Kurzname]  (N20: Motor im Status)
set -euo pipefail
D="$1"; T="$(cd "$(dirname "$0")" && pwd)"
# 30.11.2026: Bibliotheken fest auf die Versionen der gruenen Builds (Stock nutzt ^ = „oder neuer“)
sed -i -E 's#gin66/FastAccelStepper@\^0\.30\.13#gin66/FastAccelStepper@0.30.15#; s#bblanchon/ArduinoJson@\^7\.4\.2#bblanchon/ArduinoJson@7.4.3#; s#olikraus/U8g2@\^2\.35\.8#olikraus/U8g2@2.36.18#; s#ricmoo/QRCode@\^0\.0\.1#ricmoo/QRCode@0.0.1#; s#igorantolic/Ai Esp32 Rotary Encoder @ \^1\.6#igorantolic/Ai Esp32 Rotary Encoder @ 1.7.0#; s#mathertel/OneButton@\^2\.5\.0#mathertel/OneButton@2.6.2#' "$D/platformio.ini"
grep -q 'FastAccelStepper@0.30.15' "$D/platformio.ini"
python "$T/patch_homing_stroke.py" "$D/src/ossm/homing/homing.cpp" --quiet
python "$T/patch_bpm_keepout_rail.py" "$D" 6
python "$T/patch_no_remote_encoder.py" "$D/src/ossm/play_controls/play_controls.cpp"
python "$T/patch_no_wifi.py" "$D"
python "$T/patch_ble_speed_reapply.py" "$D"
python "$T/patch_len_mm.py" "$D"
python "$T/patch_stream_mm.py" "$D"
python "$T/patch_follow_fast.py" "$D"
python "$T/patch_motor_info.py" "$D" "${2:-iHSV57}"
