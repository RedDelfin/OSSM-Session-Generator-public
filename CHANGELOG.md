# Changelog

All notable changes of the public version. Dates are YYYY-MM-DD.

## Unreleased
### v7.60 – 2027-01-02
- **Fixed:** the speed dropped to 30 BPM for a moment at every block change, even between two blocks with the same speed. If the machine is already running, it now simply continues. The soft start after a pause, hold, stop or lost connection stays, and so does the one for large jumps up in speed. No firmware update needed.

### v7.59 – 2026-12-30
- **Fixed:** in full screen the camera number covered the speed; it is now part of the status line. With the sliders open, the next block is no longer shown twice.
- **Fixed:** the last German button texts of the full-screen bar in the English version.
- **Docs:** full screen, overlay and picture-in-picture described with screenshots.

### v7.58 – 2026-12-30
- **Fixed:** about 40 texts on the partner page were still German in the English version (status line, limits, shifts, queue of the partner night, camera and audio status).
- **Docs:** new README section *What your partner can do* with screenshots of the three ways to control.

### v7.57 – 2026-12-30
- **New:** *Lube break* block in the session planner. The machine switches off and moves back only to the entry point, the clock stops, and the session goes on only when you press *Continue* (slowly in, then gently back up to speed). Not possible inside a loop.

### v7.56 – 2026-12-28
- **Safety:** for two minutes after *Too hard*, no block runs faster than 85 % of the speed at which you pressed it (never below 30 BPM). Before, the next block could even be faster, especially after *More*.
- **Fixed:** *More* in the middle of a block did not change the running speed when the M5 was in control, because the ramp steps were already in the past.

### v7.55 – 2026-12-26
- **Fixed:** a planned *Teasing or Pounding* sensation of +50 could run at +100 when the stroke was short, and values from +60 to +90 were not reduced for long strokes. Above +50 now always needs a stroke of at most half the depth (as documented), and a value is never raised.

### v7.54 – 2026-12-25
- **New planner** (generator and partner page): overview of speed, depth and estimated intensity, animated preview, short description of every block, 20 example plans, all positions with sketches, bars showing the distance to your limits.
- **Invite to plan:** a link for any number of people. They build plans that fit your toys and limits and send you the code. No room, no control over the machine; the data stays behind the `#` of the link.
- **One toy list:** generator, planner and partner page all read `web/public/toys.json`. Menus now show diameter and depth; new overview with circles to scale; *Edit toys* also covers total length and a short sentence (`info`). Ticked toys, profiles and backups saved from this version on are matched by name, so changing the list no longer mixes them up.
- Several plan codes can be pasted at once.
- Docs: new screenshots, planner chapter with pictures, summary of everything new since 1.0.0 (`docs/en/WHATS_NEW.md`).
- **Fixed:** without a connected M5 the planner assumed 12.25 cm of travel; it now remembers the travel of your machine and otherwise uses the toy length.

### v7.49f – 2026-12-25
- **Safety:** *TOO HARD* now always slows the running block by at least 15 % (never below 15 BPM). Before, Slow, prostate, deep-stroke and warm-up blocks kept their speed. Everything after it still drops one level, as before.
- **Safety:** pressed while the machine is still ramping up, the speed no longer keeps rising above what it is running at (floor 30 BPM).

### v7.49e – 2026-12-25
- **Fixed:** Burst and Extreme blocks planned with a shallow depth ended up with a stroke of only 1.7 cm at high speed. They now aim for about 0.36 m/s (stroke 5 cm at most) and go deeper for it, always within your depth limit and the toy length. Never applied after *TOO HARD*.
- The block display now shows your own maximum duration above 180 BPM instead of a fixed 30 s.

### v7.49d – 2026-12-24
- **Safety – please update:** *TOO HARD* pressed in the moment a block was just starting (speed still 0) did not lower the target speed, so the machine still ramped up to the old one. The target now goes down one level as well.

### v7.49c – 2026-12-23
- The short report for partners and viewers is shown in the selected language too (generator and partner page); a few German leftovers removed.
- Docs: new section "During the session" (what every button does, what lifts a pause and what does not), safety page updated (default stroke speed limit, exceptions to the load limits), new screenshots.

### v7.49b – 2026-12-23
- **Report in English:** the session report, the list of saved reports and the evaluation (display and copy) now follow the selected language. Your own notes stay as you typed them; reports are still stored in German internally, so older reports are translated too.
- Phone layout: long select boxes no longer stick out of their card.

### v7.49a – 2026-12-23
- **Safety – please update:** a pause could be lifted by accident. *TOO HARD*, *More* and *Almost coming* restarted the machine while paused; they now take effect only after *Continue*. All session and partner buttons were checked in simulation in many states (cards, pauses, hold blocks, preparation):
  - *Stop* from the partner never starts anything; your own pause can only be lifted by you.
  - *Skip* during a pause keeps the machine still; nothing keeps moving after *Pause*; partner sliders do nothing while the machine stands still.
  - *Almost coming* on a card or in a pause extends the pause instead of starting the machine.
  - *Continue* in a hold block no longer starts thrusting. *TOO HARD* never gets faster.
  - After a block above 120 BPM the machine coasts for 5 s before a streaming shape starts (the zero point could be lost).
  - Hold, pull-out and stop cards after a streaming shape switch back to the stroke engine first (commands were ignored before).
  - *Longer* no longer extends fast long-stroke blocks beyond 40 s.
- **Clear hardness levels 1–5:** 1 and 2 are really gentle (1: no hammer; 2: rare and max. 110 BPM), also on partner nights.
- **New warm-up** in steps (20–25, 30–35, 35–40 BPM) with depth increasing step by step up to your setting; calm "breathe" blocks instead of silent pauses.
- **Habituation** (tempo rises slightly within a level, can be switched off) and a **climax phase** at the end with selectable depth.
- **Note buttons** during the session (good, not good, close, fluid, climax, urge to pee, closer / away) – they only take notes, the machine keeps running unchanged.
- **Report with timeline** and comparison values, and an **evaluation** of your saved reports (Show all settings).
- After the end the toy moves out slowly (20 mm/s). Clearer messages when the connection is lost.
- Fast hammer and nailing patterns (only with *Extreme*, from hardness 3).
- Your own **building blocks** are now part of the backup.
- Limits on the M5 now follow partners who join during the session (they were capped at the tempo of the initial plan).
- No new M5 firmware needed. Checked in simulation only, not yet on a real machine in this version: do your first run without a toy.

### Earlier
- **Edit toys** (Show all settings → Toys and cowgirl): loads your current `toys.json` into a small editor (change, add, delete), then creates the new file to replace in your fork. Extra fields like `aktiv`, `spot` or `maxTiefe` are kept.
- First-time setup, step 2: **Use example toys** – use the example toys without measuring after confirming that their lengths are not longer than your real toys (e.g. for a demo page). Entering your own toys stays the better choice.
- New session buttons **Longer** and **More** (next to TOO HARD, not in the limit test): *Longer* adds 60 s to the current block (max. 3× per block, the button shows how often it is still possible); *More* moves all remaining blocks one level up (burst/extreme only if enabled, never above your limits), the preview updates immediately. *TOO HARD* first undoes the last *More* exactly; afterwards *More* is locked for 3 min. Above 120/180 BPM a block may run up to 3× your time limit when you press the buttons.
- Fix: after a ramp-up, the full-speed phase above 120/180 BPM now respects your time limit (was at least 20 s).
- **First-time setup** (required before the first start): entry point via the M5 or by hand, your own toys (example toys block the start; a small form creates your `toys.json`), your limits with careful suggestions (100 BPM, depth = toy length, stroke 8 cm), safety notes. Can be reopened any time (**Setup**). Thanks for the feedback that people rarely read long settings.
- **Simple mode** by default: only the M5 card, backup, help, duration/course/hardness and Start. **Show all settings** reveals the rest (remembered).
- **Safer defaults** for new devices: hammer off, stroke limit “careful”.
- **M5 card** (contributed by @D4rkS1gns): inline status and next-step hints, buttons greyed out when they cannot work, clear Bluetooth error messages (Bluetooth off, no M5 found, permission blocked, M5 unreachable; Brave needs `brave://flags`), Android/PC hint (Chrome or Edge). Docs: “what to do when” overview, Cloudflare Worker setup matching the current dashboard (project name, Advanced settings → path `/web`), more troubleshooting.
- **Session plans** (generator and partner page): set blocks exactly – machine (tempo, pattern, sensation, depth, stroke, position), streaming shape, riding (depth, stroke, grind/hump/tilt/circle, sit and hold), hold, toy change, pause, cool-down, loops (2–20× or endless), preview with metronome, check display, plan stroke speed. Plans as codes (P1.…); **building blocks** (B1.…) incl. ready-made ones (hammer, burst, edge, finale …).
- **Limit test** as its own flow: base values 60 BPM / your depth and stroke limits, Simple Stroke only; every 2–5 min a test of exactly one value, one step further each time up to the chosen plus; speed test as a smooth 15 s ramp, 30 s test value, 15 s ramp down; TOO HARD stops that value; report “fit” stores the reached values per toy.
- **Flow “natural”**: one big arc instead of many small ones, tempo varies within a block.
- **Minimum stroke 1 cm** in standard/intense/peak (deeper within your limits, otherwise below 80 BPM); tight positions (knees/legs together) only show a lube hint and no longer get shallower.
- Partner page: **paste codes** for plans (P1.…) and orders (A1.…) – backup and new phone.
- M5: **“Request control”** button also during a session; a new session right after the previous one reliably asks for control again.
- **Remote connection more robust:** the partner page shows why joining was refused (link expired/invalid, player slot taken, too many viewers); a hanging player connection is freed after 6 s; signalling for up to 4 cameras is no longer throttled; the link stays valid while the generator is connected and expires 12 h after the session ends.
- New button **"Free the player slot"** in the generator (also during a session): disconnects only the player, link, cameras and viewers stay; the partner page offers **"Rejoin"**.
- New announcement pack **neutral · trainer** (German and English): no role, no gender, calm coaching; texts without penis/cage, "spot" instead of prostate. **Default for new devices: English + neutral · trainer.**
- "Mistress" button renamed to **"Owned"** (gender-neutral); single-shape test removed from the generator (use the shape lab); "Spot: depth" instead of "Prostate spot".
- **Safety:** depth is never deeper than the machine toy, checked centrally for every block (warm-up ramping to a longer toy, spot depth and fixed positions could exceed short toys). No change for toys of 12 cm and more.
- No machine toy selected: the replacement toy is never the riding toy, no crash with a single toy.
- Example toys in `toys.json` (replace with your own); report toy list built from `toys.json`.
- Voice: picks a voice matching the pack (female/male) automatically when none is chosen; a chosen voice is only used for its language.
- New announcement pack **man/bottom · mistress** (German and English, female voice): for men who want to be dominated by a woman, without the sissy role.

## 1.0.0 – 2026-12-01 – first public release
### Generator (web)
- Plans complete sessions: duration (quickie, 20–60 min, endless with finale button), hardness 1–5, courses (build-up, random, taken hard, partner night role play, cowgirl only), warm-up, finale, cool-down.
- Profiles (varied, spot focus, gentle, quickie, surprise me …) and a "Mistress" button that rolls all settings from your allowed toys.
- Position catalogue with stick-figure sketches, grouped by setup; setup changes get their own card.
- Toys from `toys.json` (insertable length, tip to widest point, diameter, type machine/riding/both, may come fully out, spot); depth never beyond the toy; session codes carry a checksum of the toy list.
- Spot focus (prostate / G-spot): set depth and stroke once, spot blocks hit exactly that point, optional edging at the spot.
- Extras (spot, edge, hammer, out-and-in, deep inserts) on a shared rhythm: now and then every 10–12 min, more often every 6–8 min, fair rotation, never in the finale.
- Cowgirl coaching: depth levels, stroke types, movements (grinding, humping, tilting, circling), positions with depth gauge, metronome.
- Voice announcements with swappable packs (woman/master, gay/bottom, sissy/mistress; German and English), own pack loadable from a file (stays in the browser).
- 24 streaming shapes; shape lab to try and rate them – ratings are used by the generator (👎 never, 👍 twice as often).
- "Too hard" lowers the rest of the session one level; "Almost coming" inserts a 2-minute cool-down.
- Report with hardness feedback (next session adapts), session codes, backup/restore, offline storage.
- User interface in German and English.

### Safety
- OSSM reports motor and top speed (`mo`, `vm`); the M5 computes its speed limits from it, the generator follows the M5's max. BPM. Firmware per motor: iHSV57 (tested), 57AIM30 (untested).
- Limits for speed, depth inside the body and stroke always win (also against partner, profiles, Mistress).
- Entry point: all depths count from where the head of the toy has passed the entrance; slow (20 mm/s) re-entry after every stop card and every "out" moment.
- Stroke speed limit (stroke × BPM) per block, checked again on the M5 (max. 750 mm/s).
- Load limits above 120 BPM (60 s) and 180 BPM (30 s), adjustable at your own risk.
- Phone lost → gently to 30 BPM, pause after 60 s (or pause immediately).
- Automatic safety check of the generator (`web/tools/check_generator.py`, rules R1–R10).

### Remote control and cameras
- Partner page (play along or direct control within your limits), viewers with chat and reactions, up to 4 cameras via WebRTC (nothing recorded).
- Rooms on your own Cloudflare Worker; unused rooms are deleted after 7 days.

### Firmware
- M5 (Core2, CoreS3 untested): BLE bridge phone ↔ OSSM, arming on the device, middle button = pause, own safety limits, slow re-entry in streaming.
- OSSM: patches on stock V1 1.0.39 for 4 MB boards (BPM mode, mm values, streaming in mm, stroke homing, motor info). One file per motor: iHSV57 (2400 rpm, tested), 57AIM30 (1500 rpm, untested). Library versions pinned.
