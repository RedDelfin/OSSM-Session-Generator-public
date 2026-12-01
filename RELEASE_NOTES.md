# OSSM Session Generator – first public release

**Adults only. Use at your own risk. Read [`docs/en/SAFETY.md`](docs/en/SAFETY.md) first.**

## What's in this release
| File | Flash to | Status |
|---|---|---|
| `OSSM_V1-4MB_iHSV57_<tag>_FLASH-AT-0x0.bin` | OSSM (board v2.1, 4 MB) with **iHSV57 servo** | tested |
| `OSSM_V1-4MB_57AIM30-UNTESTED_<tag>_FLASH-AT-0x0.bin` | OSSM (board v2.1, 4 MB) with the **standard motor 57AIM30** ("gold motor") | **builds, untested** – testers welcome |
| `M5-core2_<tag>_FLASH-AT-0x0.bin` | M5Stack Core2 | tested |
| `M5-cores3_<tag>_FLASH-AT-0x0.bin` | M5Stack CoreS3 / CoreS3 SE | **builds, untested** – testers welcome |
| `md5.txt` | – | checksums |

Flash each file at address `0x0` with esptool-js (Chrome/Edge, 115200 baud) – see [`docs/en/SETUP.md`](docs/en/SETUP.md).
The web pages (generator, partner, camera, shape lab) come from `web/` and run on your own free Cloudflare Worker.

## Versions
One version number for everything. Motors differ only in two OSSM settings (max. speed, homing threshold); every release builds both, only the test status can differ.
- Generator v7.27b · M5 firmware gen-s18c · OSSM: stock firmware V1 1.0.39 + GEN1 patches (BPM mode, depth/stroke in mm, streaming in mm, stroke homing, motor info in status).

## Motors
| Motor | maxRPM | Homing threshold | Status | Last tested with |
|---|---|---|---|---|
| iHSV57 servo | 2400 (max. 1600 mm/s) | 1.5 | tested | <tag> |
| 57AIM30 standard motor | 1500 (stock, max. 1000 mm/s) | 6.0 (stock) | **untested** | – |

The OSSM reports its motor and top speed (`mo`, `vm`) to the M5; the M5 computes all speed limits from it (the generator follows the M5's max. BPM), so the 57AIM30 build can never be driven faster than its motor allows. Both motors use 800 steps/rev (stock setting).
**57AIM30 testers:** flash the UNTESTED file, run homing and the test page **without a body** first (depth/stroke match the ruler? homing finds both ends?). Report the result in an issue – it will be marked tested here.

## Tested on
One setup, used regularly: OSSM board v2.1 (4 MB), iHSV57 servo (DIP S1 off, S2–S6 on), M5Stack Core2, iPhone with Bluefy.

## Known limits
- 57AIM30 build: our changed stroke homing has only been tested on the iHSV57. Other motors are not supported.
- CoreS3: firmware builds, but nobody has tested it on hardware yet.
- English user interface is new; a few rare texts may still appear in German – please report them.
- Explicit announcement texts are not part of this repository; write your own pack from `web/public/content/vorlage.json`.
- Streaming shapes are sent as turning points (the stock firmware stops at each point); smooth curves inside one stroke need a future firmware.

## Safety built in
Your limits (speed, depth inside the body, stroke) always win · slow re-entry at 20 mm/s from outside the body · speed limit checked twice (generator and M5) · load limits above 120/180 BPM · phone lost → gentle stop · STOP always works · automatic generator safety check (~2000 sessions) before every release.
