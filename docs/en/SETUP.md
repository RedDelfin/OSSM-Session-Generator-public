# Setup

Read **`SAFETY.md`** first. This guide takes you from unpacking to the first session without a body.

Language: in the generator open "Sprachansagen" (voice announcements) and choose **English** – the whole page switches to English. The partner, camera and shape-lab pages have a small EN/DE button in the corner. Below, button names are given in German with the English label in brackets, so they match either language.

## What you need
| Part | Note |
|---|---|
| OSSM with board v2.1 (4 MB flash) | Other boards are not tested. |
| Motor | **iHSV57** (servo, maxRPM 2400, DIP switches S1 off, S2–S6 on = 800 pulses/rev) – tested. **57AIM30** standard motor – own file, **untested**, testers welcome. |
| M5Stack Core2 | Remote and safety link between phone and OSSM. CoreS3 / CoreS3 SE: firmware builds, untested – testers welcome. |
| Phone | iPhone with the **Bluefy** app (Safari has no Bluetooth in the browser). Android/PC with Chrome should work but is not tested. |
| Cloudflare account (free) | For the pages (generator, partner, camera) and the room for remote control. |
| PC with Chrome or Edge, USB-C data cable | For flashing. |
| Emergency stop | Mushroom switch in the power line or the plug within reach. |

## What to do when
| When | What | Step |
|---|---|---|
| **Once** | Flash the OSSM and the M5. | 1 |
| **Once** | Fork the repository and deploy it to Cloudflare. | 2 |
| **Once**, and again after changing toys or how they are mounted | Set your limits, the entry point (and the spot). | 3, 4 |
| **Before every session** – in this order | 1. Switch on the OSSM, nothing in front of the machine, and let it home. 2. Switch on the M5 and connect it to the OSSM (**Verbinden**); leave it on its home screen. 3. Open your link (iPhone: Bluefy; Android/PC: Chrome or Edge) → **M5 verbinden** (connect M5) → **Freigabe holen** (request arming) → red button on the M5. | 3 |
| **After you change your fork** (toys, texts, defaults) | Commit to `main` – Cloudflare deploys automatically within 1–2 minutes. Reload the page. | 2, `CUSTOMIZE.md` |
| **When this project gets an update** | GitHub → your fork → **Sync fork** → **Update branch**. Cloudflare deploys the new version automatically. If you changed the same files, GitHub may ask you to resolve conflicts. If the release notes mention new firmware, flash it again. | 1, 2 |

## 1. Flash the firmware
The release contains one M5 file per model (`M5-core2_…`, `M5-cores3_…`) and one OSSM file per motor (`OSSM_V1-4MB_iHSV57_…` or `OSSM_V1-4MB_57AIM30-UNTESTED_…`). Flash the OSSM file that matches **your motor** – the wrong one gives wrong speeds and homing. After connecting, the test page shows `vm` (top speed of your OSSM): 1600 = iHSV57 build, 1000 = 57AIM30 build.
1. Open https://espressif.github.io/esptool-js/ in Chrome/Edge.
2. Connect the device via USB-C, **baud rate 115200** (faster often fails on the Core2), Connect.
3. File at **address 0x0**, Program. If it fails: short cable directly at the PC, no hub, "Erase Flash" first if needed.
4. Repeat for the second device.
5. Do not change the DIP switches on the servo.

## 2. Deploy to Cloudflare (Worker)
> **New to GitHub or Cloudflare?** Follow **[`CLOUDFLARE.md`](CLOUDFLARE.md)** – the same as below, one click at a time.

> The generator runs as a **Cloudflare Worker** (with a small storage for the remote-control room), **not** as a Cloudflare *Pages* project. Do not use *Create → Pages*.

1. **Fork** the repository on GitHub (button "Fork" top right) – this is your own copy that you can change. (If the repository is already in your own account, skip this – you cannot fork your own repository and you do not need to.)
2. dash.cloudflare.com → **Workers & Pages** → **Create application** → **GitHub** (on some screens: **Import a repository**). Do not search GitHub or the Marketplace for the Cloudflare app – step 3 offers it.
3. **Connect GitHub (only the first time).** If your fork is not in the list, use the button to connect/add a GitHub account. GitHub then asks you to install the **Cloudflare Workers and Pages** app: choose the account that owns your fork → *Only select repositories* → your fork (or *All repositories*) → **Install & Authorize**. Back in Cloudflare, choose your fork.
   - You do not need to do anything on GitHub beforehand. Until this step, GitHub shows "There aren't any GitHub Apps installed on this repository" – that is expected.
   - Fork still missing later: https://github.com/settings/installations → **Cloudflare Workers and Pages** → **Configure** → add your fork → **Save**.
4. Settings (screen "Set up your application"):
   | Field | Value |
   |---|---|
   | **Project name** | `ossm-session-generator` – **Cloudflare pre-fills the repository name (`ossm-session-generator-public`): change it.** It must match `"name"` in `web/wrangler.jsonc` (to use another name, change it in both places). |
   | Build command | empty |
   | Deploy command | `npx wrangler deploy` (usually pre-filled) |
   | Preview command, "Enable Preview builds" | leave as they are (not needed) |
   | **Advanced settings → Path** | **`/web`** – collapsed by default and easy to miss. The default `/` fails because `wrangler.jsonc` lives in `web/`. |
   | Branch (if shown) | `main` |
5. **Deploy.** Red text under the project name such as "This Worker does not exist on this account" is normal before the first deploy. If **Deploy** does nothing, or `WorkerResource.getWorkerResult: response missing default_environment.script` appears: reload the page, enter the settings again and deploy.
6. Wait for the build: about 1–2 minutes. Progress and errors: Worker → **Deployments** (build log). Every later commit to `main` deploys again automatically – also with a delay of a minute or two.
7. Your link: `https://ossm-session-generator.<your-account>.workers.dev` (shown in the Worker overview). **Do not share it publicly** – anyone who knows it can create a room (rooms cannot control your machine without your host key; unused rooms are deleted after 7 days). Optional: add a Cloudflare rate-limiting rule or Cloudflare Access for `/api/room`.
8. Check: open the link → page title "OSSM Session Generator"; `<your-link>/test.html` opens the test page.
9. Make the generator your own (toys, announcements, language): see `CUSTOMIZE.md`.

| Problem | Fix |
|---|---|
| Fork not in the Cloudflare list | Step 3 (connect GitHub / give the app access to the fork). |
| Red error under the project name and **Deploy** does nothing | Reload the page, enter the settings again (step 5). |
| Build: "Missing entry-point" / wrangler.jsonc not found | Advanced settings → Path must be `/web`. |
| Build: name mismatch | Project name and `"name"` in `web/wrangler.jsonc` must be the same. |
| Page still old after a commit | The build is still running or failed: Worker → **Deployments**. Reload the page when it is done. |

## 3. First start (without a body)
1. Switch on the OSSM, nothing in front of the machine: it homes (drives to both ends).
2. Switch on the M5 → **Verbinden** (connect; pairs with the OSSM).
3. Phone, Bluefy: `<your-link>/` → **M5 verbinden** (connect M5) → **Freigabe holen** (request arming) → tap the red button on the M5.
4. Complete the **first-time setup** ([screenshot](../img/setup.png)) on the page (no start without it): entry point (via the M5 or by hand, see step 4), your toys (if the example toys are still there, the page helps you create your own `toys.json`), your limits (suggestion: 100 BPM, depth = toy length, stroke 8 cm), safety notes. Afterwards the page shows only the essentials; everything else is under **Show all settings**.
5. Check **„iPhone weg“** (phone lost): default is "soft to 30 BPM, pause after 60 s" (from `config.json`); "pause immediately" is fine too. "keep running" is not recommended.
6. Test session without a body: short duration, hardness 1–2. Check: the M5 middle button pauses immediately, generator **Ende** (end) stops, closing Bluefy → the machine reacts as set.

## 4. Entry point
As described in `SAFETY.md`: in the generator press **Langsam auf Tiefe fahren** (move slowly to depth: 10 BPM, 0.5 cm stroke), then turn the depth on the M5 (0.5 cm per click) until the head of the toy is fully inside, then **Eintritt hier** (entry here). With several toys, mount each so the entry point is at the same M5 depth, or set it again.

### Spot (optional, prostate / G-spot)
Set the entry point first. Then press **Langsam auf Tiefe fahren** (move slowly to depth: 10 BPM, 0.5 cm stroke – the small movement helps you feel it) again and keep turning the depth on the M5 in small steps until it hits exactly the right point. Then press **Spot hier** (spot here): the **deepest point** of the stroke is saved, measured from the entry point. Next to it, enter the **Hub** (stroke) – how far it goes back from there – **not too small**: more stroke feels more intense, below 2 cm hardly anything (e.g. 3–5 cm; empty = 4.9 cm). Spot blocks move exactly like this: deepest point at the spot, stroke outwards. Check in a short session (profile "Spot-Fokus" or prostate/G-spot "öfter" = more often); if it is off, change the spot field by 0.5 cm.

## 5. During the session
| Button | What it does |
|---|---|
| **Pause** / **Weiter** (continue) | Stops the machine until you press *Continue*. If you paused with the middle button on the M5, continue there. |
| **ZU HART** (TOO HARD) | This and all following blocks one level down. Afterwards *More* is locked for 3 minutes. |
| **Kurz vorm Kommen** (almost coming) | 2 minutes of slow, shallow cool-down. On a card or in a planned pause it adds 60 s instead. |
| **Länger** (longer) | +60 s for the current block (pause: +30 s), at most 3× per block; less or not at all for very fast blocks. |
| **Mehr** (more) | All remaining blocks one level up, never above your limits. |
| **Überspringen** (skip) | Goes to the next block. **This can start the machine** from a card or a hold block. While you have paused, it stays still. |
| **Ende** (end) | Ends the session and stops the machine. After a completed session, **Toy langsam rausfahren** (move toy out slowly) drives out at 20 mm/s. |

*Too hard*, *More* and *Almost coming* never lift a pause: they take effect after *Continue*.

**Just take a note:** *Good, Not good, Close to climax, Fluid, Climax, Urge to pee, closer / losing it* only write a note with the time and the current values. **They do not change or stop the machine** – if something is wrong, use *Pause* or *TOO HARD*.

**After the session** the report shows comparison values and a timeline. Rate the session and single sections if you like, then **Speichern** (save). Under *Show all settings* → *Evaluation* you can compare your saved reports. Reports stay in this browser; save a backup regularly.

### Settings that shape the session
- **Hardness 1–5:** 1 = gentle, no hammer · 2 = light, hammer rare and at most 110 BPM · 3 = normal · 4–5 = hard, only with experience. Your limits always apply.
- **Warm-up** goes up in steps (about 20–25, 30–35, 35–40 BPM), the depth step by step up to your setting.
- **Habituation** (on by default): the tempo rises a little during the session within the same level.
- **Climax phase** at the end: choose the depth (mixed, spot, deep). "Deep" can press on the bladder – go to the toilet first.
- **Hammer** is off by default. Fast hammer, nailing and machine gun only run with *Extreme* switched on and from hardness 3.

## 6. Partner, viewers, camera (optional)
- Generator → "Fernbedienung empfangen" (receive remote) → **Raum anlegen** (create room). Share the partner link and the viewer link separately; **Link neu** (new link) disconnects everyone.
- **Partner darf steuern** (partner may control) enables control – always only within your limits. There are three ways: direct control, play along in a running session or plan, and partner night. See [What your partner can do](../../README.md#what-your-partner-can-do); every button is explained under “Help” on the partner page.
- Cameras: open the camera link or QR code from the generator on a second device. Video goes directly between the devices (WebRTC), nothing is recorded. The camera page turns black after 10 s so nobody is dazzled; do not lock the phone (the camera stops otherwise).
- **Full screen on the partner page:** status, buttons and STOP lie on top of the camera picture. With two cameras the second one is shown small: tap to swap, drag to another corner. A tap on the picture hides everything except STOP. Pictures: [README](../../README.md#what-your-partner-can-do).

## 7. Cowgirl (riding yourself)
When riding, the generator announces levels instead of centimetres:
- **Depth** = how far the toy is inside at the lowest point, counted from the tip: only the head · a quarter in · halfway in · three quarters in · as deep as you can. All levels are allowed – you are in control.
- **Strokes** = how far you come up from there: small strokes (stay down, just bounce a little) · half strokes (come halfway up, back all the way down) · long strokes (up until only the head is inside, back all the way down).
- **Toy stays deep** (from ½): **Grinding** – sit deep, push your hips forward and back · **Humping** – like grinding, but strong and in rhythm · **Tilting** – slowly tilt your pelvis forward and back · **Circling** – slow, wide circles with your hips.
- **Positions** (choose under "Cowgirl-Stellungen heute", with sketch): kneeling with knees wide (feet apart, toy between the shins; at the bottom you sit between your heels) · kneeling, leaning forward, hands in front · leaning back, hands behind · squat, feet flat (tiring, at most 90 s at a time) · sitting on a chair or stool · turned around (matters with curved toys).
- The rhythm comes from the metronome. With "Bewegungen beim ersten Mal erklären" (explain movements the first time) the voice explains each movement once per session.

## Session planner
<p>
<img src="../img/planner.png" width="230" alt="Planner: overview and distance to the limits">
<img src="../img/planner-watch.png" width="230" alt="Watching the session as a preview">
<img src="../img/planner-positions.png" width="230" alt="Positions as sketches">
<img src="../img/planner-invite.png" width="230" alt="Invitation page">
</p>

In the generator under “Show all settings” → “Session plans” → **New plan**, or on the partner page (works without a room).
- Build a session block by block, or load one of 20 examples (gentle to very hard, 20–60 min) and change it.
- The **overview** shows speed, depth and an estimate of how hard each part feels; tap a bar to jump to it. **Watch the session** plays a short animated preview. Nothing moves the machine.
- Bars in every block show how much is left to your limits. Values above them are adjusted automatically.
- **Invite to plan** creates a link for as many people as you like. They see your toy list and limits, build a plan and send you its code; you paste it under “Session plans” (several at once is fine). The data sits behind the `#` in the link and is not sent to the server. The link gives no control over the machine.

## Problems
| Problem | Fix |
|---|---|
| M5 not in the Bluefy list | Restart the M5, reopen Bluefy, move closer. |
| **M5 verbinden** (connect M5) does nothing in Brave | Brave turns Web Bluetooth off: `brave://flags` → "Web Bluetooth API" → Enabled → restart Brave. Or use Chrome/Edge. |
| "connected, OSSM not paired", **Freigabe holen** (request arming) greyed out | The M5 is not connected to the OSSM: switch on the OSSM, let it home, then **Verbinden** on the M5 and stay on its home screen. |
| Flashing fails | 115200 baud, other cable, no USB hub. |
| Video/audio fails on one Wi-Fi | Some networks block direct connections; try mobile data. |
| Settings gone (iPhone) | Safari/Bluefy delete website data after a longer time without use → **Backup speichern** (save backup) regularly. |
