# Customizing your generator

Everything here happens in **your fork** on GitHub, without programming: open the file → pencil icon ("Edit") → change → "Commit changes". Cloudflare rebuilds on its own (1–2 minutes), then reload the generator page.

**Safety values are not in these files** (limits, 20 mm/s at the entrance, load rules). They stay fixed in the code.

The files are JSON: text in `"quotes"`, a comma between entries, no comma after the last one. If a file is broken, the generator shows a red note under "Sprachansagen" (voice announcements) and uses the built-in texts. You can check a file with any JSON validator in the browser.

## `web/public/config.json` – defaults
```json
{
 "sprache": "en",
 "paket": "en-neutral-trainer",
 "iphoneWeg": "S",
 "name": "",
 "kosename": ""
}
```
| Field | Meaning |
|---|---|
| `sprache` | `de` or `en` – which packs are offered first |
| `paket` | announcement pack on first start (ID from `content/index.json`) |
| `iphoneWeg` | behaviour when the phone loses the connection: `S` softly to 30 BPM, pause after 60 s (recommended) · `P` pause immediately · `W` keep running |
| `name`, `kosename` | inserted into announcements for `{name}` and `{kosename}` (pet name) |

These values only apply as long as nothing else has been chosen on the device. Whatever you change in the generator is stored on the device and wins.

## Announcement packs – `web/public/content/`
`content/index.json` lists the packs; each pack is its own file, e.g. `content/en/woman-master.json`:
```json
{
 "id": "en-woman-master",
 "name": "Woman · Master (good girl)",
 "sprache": "en",
 "stimme": "m",
 "mantra": ["I surrender.", "…"],
 "mantraHart": ["You are taken, not asked.", "…"],
 "aufgaben": ["Close your eyes, just feel", "…"],
 "stil": { "s": ["soft lines …"], "d": ["dominant lines …"], "x": ["hard lines …"] }
}
```
| Field | When it is spoken |
|---|---|
| `mantra` | mantras with style "gemischt" (mixed) |
| `mantraHart` | additionally in deep blocks (except style "sanft") |
| `aufgaben` | mini tasks (if enabled) |
| `stil.s` / `stil.d` / `stil.x` | mantras with style "sanft" (soft) / "dominant" / "dreckig" (dirty; only if chosen) |
| `koerper` | `{"penis": false, "cage": false}` = texts without penis/cage ("hands off" instead of "hands off your penis", no "cage stays on", "check your skin"). `"spot": "G-Punkt"` = name for the prostate blocks. Missing: like the original |
| `stimme` | only a hint which voice fits (`m`/`w` = male/female); the voice itself is chosen in the generator |

**Your own pack:** copy an existing file, change `id` and `name`, replace the texts, then add an entry to `content/index.json`:
```json
{"id": "en-my-pack", "name": "My pack", "sprache": "en", "datei": "en/my-pack.json"}
```
**Without a fork – load a pack:** in the generator under "Sprachansagen" → "Eigenes Paket" (own pack) pick a JSON file. It stays in this browser only (nothing is uploaded) and shows up as "★ name" in the list; "entfernen" removes it. This also lets you share packs privately.

**Template:** `content/vorlage.json` contains all fields with harmless examples. Rules: 1–60 entries per list, max. 200 characters each, no `<` `>`; missing or empty fields keep the built-in texts. `stil.x` ("dirty") is empty in this version – add your own lines or it falls back to "dominant". Safety announcements are not part of a pack and cannot be changed.

**Explicit texts do not belong in the public repo** (GitHub rules on sexually explicit content). Keep them in your own private fork or load them via "own pack".

Tip: many short sentences work better than a few long ones – they are picked at random and read aloud.

## Language and voice
The user interface follows the language of the chosen pack. English UI texts live in `web/public/content/en/ui.json`: `exakt` (German text with `#` for numbers → English with the same `#`s) and `phrasen` (building blocks for composed texts). Missing entries stay German – add them there.

In the generator under "Sprachansagen": **Sprache** (language), **Ansagen** (pack) and **Stimme** (voice). The voices offered are those installed on the device (iPhone: Settings → Accessibility → Spoken Content → Voices; download more voices there).
The packs contain mantras, tasks and style lines. Block announcements are translated by the rules in `content/en/ansagen.json`, the session report by the list `bericht` in `ui.json`.

## Toys – `web/public/toys.json`
<img src="../img/toy-sizes.png" width="230" alt="Toy overview, circles to scale">

Easier: in the generator open “Show all settings” → “Toys and cowgirl” → **Edit toys**, change them there and paste the created file here. Generator, planner and partner page all read this one list: a new or changed toy shows up in every menu after deploying and reloading, with diameter and depth next to its name. Numbers in the file always with a point (`6.5`, not `6,5`). Fields per toy: `name`, `durchmesser` (diameter cm, also "3.6–6.1"), `laenge` (length), `einfuehrbar` (insertable: tip to holder), `bisKranz` (tip to the glans ridge – the part you still want to have inside you), `typ` (`maschine`/`reiten`/`beide` = machine/riding/both), `komplettRaus` (may come fully out); optional `info` (one short sentence, shown in the planner), `aktiv` (false = not preselected), `spot` (good for prostate/G-spot), `gross` (large), `maxTiefe` (max depth cm), `maxBpm`. Machine depth = insertable − tip to the glans ridge. Session codes only work with the same toy list.

Mount every toy so that the entry point is at the same M5 depth (see `SAFETY.md`).
