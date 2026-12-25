# What's new since the first release

Version 1.0.0 (2026-12-01, generator v7.27b) → **v7.54** (2026-12-25). Every single change is in the [changelog](../../CHANGELOG.md).

## Update first: safety fixes
If you still use an older version, please update before your next session.
- **TOO HARD** now slows the running block at once, by at least 15 %, and the speed no longer keeps rising while the machine is ramping up.
- **A pause stays a pause.** Some buttons could restart the machine by accident; now only you can continue.
- The depth is checked against your toy for every block. With short toys, some blocks could go too deep before.
- The machine coasts for 5 seconds after fast blocks before it switches to streaming shapes, and moves out slowly at the end.

## Plan a session yourself
<p>
<img src="../img/planner.png" width="230" alt="Planner: overview and distance to the limits">
<img src="../img/planner-watch.png" width="230" alt="Watching the session as a preview">
<img src="../img/planner-positions.png" width="230" alt="Positions as sketches">
<img src="../img/planner-invite.png" width="230" alt="Invitation page">
</p>

- Build a session block by block or start from 20 examples, gentle to very hard, 20 to 60 minutes.
- See speed, depth and a rough estimate of how hard it feels as a picture, and watch a short preview.
- Bars show the distance to your limits. Anything above them is adjusted automatically.
- **Invite others to plan:** send a link, they build a plan that fits your toys and limits and send you the code. They cannot control anything.

## Easier to start
<p>
<img src="../img/setup.png" width="230" alt="First-time setup">
<img src="../img/generator-home.png" width="230" alt="Start screen">
</p>

- Guided first-time setup: entry point, your toys, your limits. No start without it.
- Simple start screen; everything else is behind "Show all settings".
- Careful defaults: hammer off, careful stroke speed.
- Clear Bluetooth messages and next-step hints (thanks to @D4rkS1gns).
- English is the default everywhere, including the report and the M5 screen. A neutral trainer voice is the default announcement pack.

## Better sessions
- Hardness 1–5 now really differ: 1 and 2 are gentle, 5 is demanding.
- New warm-up in steps, calm "breathe" blocks instead of silent stops, and a climax phase at the end.
- Optional flow "natural": one big arc instead of many small ones.
- Fast hammer and nailing patterns, only with *Extreme* switched on and from hardness 3.

## During and after the session
<p>
<img src="../img/generator-session.png" width="230" alt="Running session with buttons">
<img src="../img/generator-report.png" width="230" alt="Report with timeline">
</p>

- New buttons: **Longer**, **More**, and notes such as good, not good or close. Notes never change what the machine does.
- Report with timeline, plus an evaluation of all your saved reports.
- A **limit test** that raises exactly one value step by step.

## Your toys in one list
<p><img src="../img/toy-sizes.png" width="230" alt="Toy overview, circles to scale"></p>

- Generator, planner and partner page read the same `toys.json`. Menus show diameter and depth.
- **Edit toys** creates the file for you.

## Remote
- More robust connection, clear messages when joining fails, and a button to free the player slot.

## How to update
1. In the generator: **Save backup**.
2. GitHub → your fork → **Sync fork** → **Update branch**. Cloudflare deploys the new version by itself. If GitHub reports a conflict, it is usually your own `toys.json`: keep your version of that file.
3. Reload the page and complete the first-time setup once.
4. The firmware does not need an update. If you build the M5 firmware yourself, its screen texts are now in English.

Checked with automatic tests (about 2,000 simulated sessions, no limit exceeded). The planner has not been tried on a real machine yet, so do your first run **without a toy** and keep the stop within reach.
