# OSSM Session Generator

Automatic, varied sessions for the **OSSM** (stock firmware V1 + patches), driven from a phone through an **M5Stack Core2** as a Bluetooth bridge and safety link.
Instead of setting speed, depth and stroke by hand, the generator plans a whole session – warm-up, build-up, peaks, pauses, position changes, finale and cool-down – and drives the machine block by block, always inside the limits you set.

> **Adults only. Use at your own risk.** A machine like this can cause real injuries. Read [`docs/en/SAFETY.md`](docs/en/SAFETY.md) before the first start, and keep an emergency stop within reach.

> **English and German.** The generator switches to English when you pick an English announcement pack ("Sprachansagen" → language English); the partner, camera and shape-lab pages have a small EN/DE button. A few rare texts may still appear in German – please report them.

<p>
<img src="docs/img/generator-home.png" width="230" alt="Generator: start screen">
<img src="docs/img/generator-session.png" width="230" alt="Generator: running session">
<img src="docs/img/generator-cowgirl.png" width="230" alt="Generator: riding block with depth gauge">
<img src="docs/img/generator-report.png" width="230" alt="Generator: session report with timeline">
</p>

**[What's new since the first release](docs/en/WHATS_NEW.md)** · [Neu seit der ersten Version](docs/NEU.md)

## What it can do

**Session generator (web page on the phone)**
- **Plans complete sessions** from a few choices: duration (quickie to 60 min or endless with a finale button), hardness 1–5, course (steady build-up, random, "taken hard", role play with several partners in a row, riding only), warm-up, finale.
- **Profiles** (e.g. *Abwechslungsreich* = varied, *Spot-Fokus*, *Sanft* = gentle, *Quickie*, *Überrasch mich* = surprise me) and an **"Owned" button** (normal / merciless) that rolls all settings for you (only from the toys you allowed).
- **Positions** from a catalogue grouped by setup (floor, pillow, stool, kitchen counter, chair, standing), each with a **stick-figure sketch**. Changes stay within the same setup where possible; a real setup change gets its own card and the clock stops.
- **Toy-aware:** each toy has its insertable length; the generator never plans deeper than the toy allows, picks toys by size for "rough" moments and never uses the toy mounted on the machine for riding in the same session.
- **Spot focus** (prostate / G-spot): set depth and stroke of your spot once ("Spot hier" = spot here), and spot blocks hit exactly that point – optionally with edging at the spot.
- **Riding (cowgirl) coaching:** depth as levels (only the head · ¼ · ½ · ¾ · as deep as you can), strokes (small · half · long), movements (grinding, humping, tilting, circling), positions with sketch and depth gauge, tempo from a metronome. A riding-only session is available as training.
- **Special moments, each switchable** (off, now and then, often): edging, sudden stops, denial, short hard bursts with a calm drop afterwards, *out and in*, a few very deep slow strokes, a crescendo finale with a hold at the end.
- **Limit test:** a session of its own that raises exactly one value (depth, stroke or speed) step by step, so you find your limits slowly.
- **Voice announcements** (iOS voices) with swappable **announcement packs** – for example neutral/trainer (default), woman/master, gay/bottom, man/bottom · mistress, sissy/mistress, in German and English – plus your own pack loaded from a file. Safety announcements are always neutral and cannot be changed.
- **Streaming shapes:** 24 movement shapes beyond plain strokes (breathing wave, teasing, deep hold, pressing, double stroke, irregular, heartbeat, staircase …) computed in the browser and streamed to the machine. A **shape lab** page lets you try and rate each shape – the generator uses your ratings (👎 never, 👍 twice as often).
- **Report and adaptation:** after the session you rate it (too soft / right / too hard); the next session adapts the hardness. **"Too hard"** lowers the rest of the session by one level, **"Almost coming"** inserts a 2-minute cool-down so you can last longer – both react immediately.
- **Note buttons and timeline:** during the session you can note good / not good / close / climax with one tap (the machine keeps running unchanged). The report shows a timeline with tempo, depth and stroke, in English or German; an evaluation compares your saved reports.
- **Session planner:** build a session block by block or start from 20 examples, see the course as a picture, preview the movement and check the distance to your limits. Ready-made building blocks, loops, all movement shapes, edging and lube breaks included. Send others an **invitation link** so they can plan a session for you – without any control over the machine.
- **Session codes:** every session has a short code – the same code gives the same session again. Settings backup and restore included; works offline once loaded.

**Remote control and cameras (optional)**
- A **partner page** for a second phone: watch along, send wishes, or – only if you allow it – control the machine: [three ways to do it](#what-your-partner-can-do). Always clamped to your limits. Separate links for partner and viewers; one tap on "Link neu" (new link) disconnects everyone.
- **Cameras:** any spare phone becomes a camera via link/QR code. Video goes directly between the devices (WebRTC); nothing is recorded or stored on a server. The camera screen turns black so nobody is dazzled.
- The room for remote control runs on your own free **Cloudflare Worker** – your link, your data.

<p>
<img src="docs/img/planner.png" width="230" alt="Session planner: overview, start toy, distance to limits">
<img src="docs/img/planner-invite.png" width="230" alt="Invitation page for planning a session">
<img src="docs/img/form-lab.png" width="230" alt="Shape lab with preview">
</p>

### What your partner can do

Your partner opens a link on their own phone – next to you or far away. You decide whether they only watch or also control ("Partner darf steuern" = partner may control). What they get then depends on what you are running:

<p>
<img src="docs/img/remote-direct.png" width="230" alt="Partner page, direct control: sliders for tempo, depth and stroke">
<img src="docs/img/remote-play-along.png" width="230" alt="Partner page, play along: harder, gentler, edge, next block and shift sliders">
<img src="docs/img/remote-partner-night.png" width="230" alt="Partner page, partner night: current partner and the queue">
</p>

**1. Direct control** (left) – no plan, your partner drives.
- Sliders for tempo, depth, stroke and feeling, plus the movement pattern – like the M5 remote, only from any distance.
- They choose the position too; you hear it announced and see the sketch.
- *Out and in* pulls out completely and goes back in gently.

**2. Play along** (middle) – a session is running and your partner steps in. Works the same with a generated session and with a session plan.
- *Harder* / *Gentler* moves the rest of the session by one level; *Edge now* builds up briefly and then stops.
- *+60 s* extends the current block, *Next block* skips ahead, *Other shape* changes the movement.
- Sliders shift tempo (in %), depth and stroke (in cm) against the plan. The shift stays for all following blocks, and the page shows what is planned, what is really driven and what comes next.

**3. Partner night** (right) – your partner is the doorman and decides who is next.
- They fill a queue from 17 types – the quick one, the connoisseur, the pounder, the romantic … – each with name, stamina, position and finish. The generator plans every visit in that style.
- You only see who is with you now. If the queue is empty, you wait without a toy.
- While it runs: *He should come*, *Partner stays longer*, *Happy hour* (10 minutes, same position, short breaks) and *Closing time*.

**Full screen: watch and control at the same time**

<p>
<img src="docs/img/remote-fullscreen.png" width="560" alt="Full screen: camera picture with status, buttons, chat message and a second camera as a small picture">
<br>
<img src="docs/img/remote-fullscreen-sliders.png" width="560" alt="Full screen with the sliders open next to the picture">
</p>

With a camera connected, *Full screen* puts the controls right on top of the live picture (the pictures above use drawings instead of a real camera):
- **Everything on the picture:** speed, depth, stroke, time left and hardness at the top; the most important buttons and STOP at the bottom; chat messages pop up briefly.
- **Sliders, chat, queue or volume** open next to the picture in landscape, so nothing is covered.
- **Picture-in-picture:** with two or more cameras, the second one is shown small. Tap it to swap the two, drag it to any corner, or choose another camera for it.
- **Just the picture:** one tap on the picture hides the buttons and texts, another tap brings them back. STOP always stays. If you do nothing, the overlay fades after 5 seconds.
- **Director:** your partner can switch the viewers to the camera they are watching.

Viewers have full screen too, with reactions and chat.

**Also on the partner page:** talk to each other by microphone (volume adjustable per person), chat, your report after the session, settings for the next session to send to you (you accept or decline), prepared partner lists and complete session plans. **Viewers** get their own link: they watch, react, chat and wish for partners, but cannot control anything.

**You stay in charge:** your limits for tempo, depth and stroke always apply, and increases come gently. You can take control back at any time, the middle button on the M5 stops the machine, and your partner cannot lift your pause. STOP on the partner page works at any time, even without permission to control.

**M5Stack Core2 (the physical remote)**
- Bridges phone ↔ OSSM over Bluetooth LE and stays in charge: **the middle button pauses immediately**, the red button arms the generator ("Freigabe"), and the M5 shows connection, mode, speed, depth and stroke.
- Works as a normal hand remote for the OSSM as well.
- Has its own safety limits (see below), so a broken page or a lost phone cannot push the machine beyond them.

## Safety built in
- **Your limits first:** maximum speed, depth (in cm inside the body) and stroke – nothing in a session, a profile, the partner page or the Owned button can go beyond them.
- **Entry point:** you set where the head of the toy has passed the entrance. All depths count from there, so limits stay correct when the position changes.
- **Slow re-entry:** whenever the toy has been fully out (stop card, "out and in" moments), the machine moves back to the entry point at only **20 mm/s**, then continues.
- **Average speed limit** (stroke × BPM) per block, checked again on the M5 (max. 750 mm/s). Load rules: above 120 BPM max. 60 s, above 180 BPM max. 30 s at a time (adjustable; *Longer*/*More* can extend a block up to 3×).
- **Phone lost** (app closed, Bluetooth gone): configurable – softly down to 30 BPM and pause after 60 s (default), or pause immediately.
- Lube reminders based on friction, "too hard" lowers the rest of the session by one level.

These are aids, not a guarantee. Read [`docs/en/SAFETY.md`](docs/en/SAFETY.md).

## Requirements

| Part | Details |
|---|---|
| **OSSM** | Board **v2.1 with 4 MB flash** and the **stock firmware V1** – you flash the patched build from this repo. Other boards are not tested. |
| **Motor** | **iHSV57 servo – tested** (maxRPM 2400 → max. 1600 mm/s). **DIP switches: S1 off, S2–S6 on = 800 pulses per revolution** (the stock setting) – do not change them.<br>**57AIM30 standard motor – own firmware file, untested** (stock 1500 rpm → max. 1000 mm/s, stock homing). **57AIM30 testers wanted** – see the release notes. Flash the file that matches your motor. |
| **M5Stack Core2** | The remote and safety link. Flashed with the firmware from this repo. **Tested.** |
| M5Stack CoreS3 / CoreS3 SE | Firmware builds (same code base as MarcoB979's remote), but **untested** – testers welcome. Test without a body first. Other M5 models are not supported. |
| **Phone** | iPhone with the **Bluefy** browser (Safari has no Web Bluetooth). Android/PC with Chrome should work but is not tested. Brave: enable Web Bluetooth under `brave://flags` first. |
| **Cloudflare account** | Free plan is enough. Hosts the pages and the remote-control room as a **Worker** from your own fork. |
| **For flashing** | PC with Chrome or Edge, USB-C data cable (esptool-js in the browser, 115200 baud). |
| **Emergency stop** | Mushroom switch in the power line or the plug within reach – always. |

## Getting started
1. **Read** [`docs/en/SAFETY.md`](docs/en/SAFETY.md).
2. **Flash** the OSSM and the M5 Core2 – [`docs/en/SETUP.md`](docs/en/SETUP.md), step 1.
3. **Fork** this repo and deploy it to Cloudflare as a **Worker** (not Pages) – step 2, or click by click: [`docs/en/CLOUDFLARE.md`](docs/en/CLOUDFLARE.md).
4. **First start without a body**, set your limits and the entry point – steps 3 and 4.
5. **Make it yours:** toys, announcement packs, language, defaults – [`docs/en/CUSTOMIZE.md`](docs/en/CUSTOMIZE.md).

What is one-time setup, what to do **before every session**, and how to get updates: [`docs/en/SETUP.md` → What to do when](docs/en/SETUP.md#what-to-do-when).

German: [`docs/ANLEITUNG.md`](docs/ANLEITUNG.md) · [`docs/SICHERHEIT.md`](docs/SICHERHEIT.md) · [`docs/ANPASSEN.md`](docs/ANPASSEN.md)

## Repository layout

| Folder | Content |
|---|---|
| `web/` | Generator, partner, camera, shape-lab and test pages; Cloudflare Worker for the remote-control room |
| `web/public/content/` | Announcement packs and translation rules (format: `docs/en/CUSTOMIZE.md`) |
| `firmware-m5/` | Firmware for the M5Stack Core2 (and CoreS3, untested) |
| `firmware-ossm/` | Patches and build script for the OSSM stock firmware V1 |
| `docs/` | Setup, safety, customizing – German, English in `docs/en/` |

## Status
- Developed and used on one setup (OSSM v2.1, iHSV57, M5Stack Core2, iPhone + Bluefy). Version 7.49 has been checked in simulation; the test on the real machine is still open – do your first run without a toy.
- User interface and announcements in German and English (please report any German leftovers).
- Explicit/dirty announcement texts are **not** part of this repository. You can write your own pack from `web/public/content/vorlage.json` and load it in the generator ("Eigenes Paket") – it stays in your browser.

## Licenses and credits
Web, content and M5 firmware: **CC BY-SA 4.0** · OSSM patches: **CERN-OHL-S-2.0** · details and origins in [`NOTICE.md`](NOTICE.md).
Built on the work of **KinkyMakers** (OSSM, stock firmware), **ortlof** (OSSM-M5-Remote) and **MarcoB979** (OSSM-M5-Remote-BLE). "OSSM" belongs to the KinkyMakers project; this is an independent community project.
