// ossm-session-generator Worker: statische Seiten + Raum fuer die Fernbedienung (R0, Stand 23.11.2026: Host = Generator).
// Architektur und Entscheidungen: interne Entwicklungsnotizen (R1-R8)
//
// HTTP
//   POST /api/room                      -> {room, hostKey, partnerToken, expires}
//   GET  /api/room/<room>/ws?role=host&key=<hostKey>        (WebSocket, Host-Steuerung iPhone)
//   GET  /api/room/<room>/ws?role=camera&key=<camKey>&n=<1..4>  (WebSocket, Kamera-Seite; R3 eigener Schluessel; N24: Nummer 1-4, ersetzt nur gleiche Nummer)
//   host -> {t:"camKey", renew?} -> {t:"camKey", key};  camera -> {t:"camst", n, video, mic} an Host
//   GET  /api/room/<room>/ws?role=partner&token=<token>     (WebSocket, Partner, max. 1)
//   GET  /api/room/<room>/ws?role=watcher&token=<watchToken> (WebSocket, Zuschauer, max. 2; 26.11.: eigener Token, Partner-Token geht auch)
//   host      -> {t:"wtoken"} -> {t:"wtoken", token}   Zuschauer-Token (legt ihn bei alten Raeumen an)
//
// Nachrichten (JSON, Feld t)
//   alle      -> {t:"ping"}                       Lebenszeichen (1/s)
//   Raum      -> {t:"hello", id}                 eigene Kennung nach dem Beitreten
//   Raum      -> {t:"peers", host, partner, camera, watchers, allowed, list:[{id,role}]}   bei jeder Aenderung
//   partner   -> {t:"intent", ...}               an Host (nur wenn allowed, STOPP immer), sonst {t:"err"}
//   partner/watcher -> {t:"react", r} -> als Chat {t:"chat", txt:r, r:1, ...} an alle im Chat (27.11.: max. 1/s je Absender)
//   watcher   -> {t:"wish", txt} nur an den Partner (F6)
//   Raum      -> host {t:"p_ping"}               Lebenszeichen des Partners
//   host      -> {t:"allow", on}                 Partner-Steuerung erlauben/sperren
//   host      -> {t:"state", ...}                an Partner + Zuschauer (Anzeige)
//   host      -> {t:"newToken"}                  neuer Partner-Token, Partner fliegt raus -> {t:"token", token, expires}
//   host      -> {t:"kick"}                      Partner trennen
//   partner   -> {t:"ecode", code, name}         R1b Einstellungs-Code an Host;  host -> {t:"pcfg"|"pres"} nur an Partner
//   camera/partner/watcher -> {t:"sig", to:<id>, data}   WebRTC-Signalisierung, Raum ergaenzt from
//   host      -> {t:"camvis", vis:{1:true,...}}  N24: welche Kameras Zuschauer sehen duerfen (Partner sieht immer alle);
//                Raum laesst sig Kamera<->Zuschauer nur fuer freigegebene Kameras durch (Standard: nur Kamera 1)
//   partner   -> {t:"regie", n}                  N24: Zuschauer schalten ihr grosses Bild auf Kamera n
//   partner   -> {t:"auftrag", code}             v7.14 N2: Auftrag (Partnerliste) an den Host; Host speichert, Antwort {t:"auftragAck"}
//   host      -> {t:"bericht", txt}              v7.14 N1: Schichtbericht an Partner und Zuschauer
//   watcher   -> {t:"wish", txt, tp, wid}        N3: Wunsch-Kennung; Raum bestaetigt {t:"wishst", wid, st:"an"|"kein"}
//
// Sicherheit (R8): Partner nur mit gueltigem Token (12 h), max. 1 Partner, Raten-Grenze.
// Steuern kann ohnehin nur die Host-Seite per BLE; der Raum reicht nur Absichten weiter.

import { DurableObject } from "cloudflare:workers";

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const ROOM_IDLE_MS = 7 * 24 * 60 * 60 * 1000;   // 30.11.: Raum ohne Verbindung so lange -> geloescht (Speicher, Missbrauch)
const PARTNER_MAX_MSG_PER_S = 20;
const CAM_MAX = 4;   // N24: Kameras 1-4
async function camVisOf(storage) { const v = await storage.get("camVis"); return v && typeof v === "object" ? v : { 1: true }; }
const REACTS = ["👍", "👎", "😂", "🔥", "😈", "😲", "❤️", "👏"];   // 27.11.: Reaktionen (Mitspieler + Zuschauer) im Chat
const MAX_WATCHERS = 2;
const SIG_MAX_MSG_PER_S = 80;     // r9w: Signalisierung (SDP/want) beim Aufbau vieler Kameras
const PARTNER_STALE_S = 6;         // r9w: Partner ohne Nachricht so lange -> gilt als weg, neuer Partner ersetzt ihn
const MEDIA_ROLES = ["camera", "partner", "watcher", "host"];   // host: Ton am iPhone (R3b)

function randHex(bytes) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/room" && request.method === "POST") {
      const room = randHex(16);
      const stub = env.ROOM.get(env.ROOM.idFromName(room));
      return stub.fetch(`https://room/init?room=${room}`, { method: "POST" });
    }

    // 30.11.: gibt es den Raum noch? (nach 7 Tagen ohne Verbindung geloescht) – verraet nichts ausser ja/nein
    const mx = url.pathname.match(/^\/api\/room\/([0-9a-f]{32})$/);
    if (mx && request.method === "GET") {
      const stub = env.ROOM.get(env.ROOM.idFromName(mx[1]));
      return stub.fetch("https://room/exists");
    }
    const m = url.pathname.match(/^\/api\/room\/([0-9a-f]{32})\/ws$/);
    if (m) {
      if (request.headers.get("Upgrade") !== "websocket") return json({ e: "websocket_erwartet" }, 426);
      const stub = env.ROOM.get(env.ROOM.idFromName(m[1]));
      return stub.fetch(request);
    }

    if (url.pathname.startsWith("/api/")) return json({ e: "nicht_gefunden" }, 404);
    return env.ASSETS.fetch(request);
  },
};

// r9w: Verbindung annehmen und sofort mit Grund schliessen (HTTP-Fehler beim Upgrade sieht der Browser nicht)
function wsReject(e) {
  const pair = new WebSocketPair();
  const [client, server] = Object.values(pair);
  server.accept();
  try { server.send(JSON.stringify({ t: "err", e })); } catch (_) {}
  server.close(4003, e);
  return new Response(null, { status: 101, webSocket: client });
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
  }

  async fetch(request) {
    const url = new URL(request.url);

    // Raum anlegen
    if (url.pathname === "/init") {
      if (await this.ctx.storage.get("hostKey")) return json({ e: "raum_existiert" }, 409);
      const hostKey = randHex(24);
      const partnerToken = randHex(24);
      const watchToken = randHex(24);   // 26.11.: eigener Zuschauer-Token (darf nie Partner werden)
      const expires = Date.now() + TOKEN_TTL_MS;
      await this.ctx.storage.put({ hostKey, partnerToken, watchToken, expires, allowed: false });
      await this.ctx.storage.setAlarm(Date.now() + ROOM_IDLE_MS);
      return json({ room: url.searchParams.get("room"), hostKey, partnerToken, watchToken, expires });
    }

    if (url.pathname === "/exists") return json({ ok: !!(await this.ctx.storage.get("hostKey")) }, 200);

    // WebSocket beitreten
    const role = url.searchParams.get("role");
    const hostKey = await this.ctx.storage.get("hostKey");
    if (!hostKey) return role === "partner" || role === "watcher" ? wsReject("raum_unbekannt") : json({ e: "raum_unbekannt" }, 404);

    if (role === "host" || role === "camera") {
      // R3: Kamera hat einen eigenen Schluessel (nur Video), nie den Host-Schluessel
      const need = role === "host" ? hostKey : await this.ctx.storage.get("camKey");
      if (!need || url.searchParams.get("key") !== need) return json({ e: "schluessel_falsch" }, 403);
      // nur eine Verbindung je Rolle (Kamera: je Nummer): alte schliessen
      const camN = role === "camera" ? Math.max(1, Math.min(CAM_MAX, parseInt(url.searchParams.get("n") || "1", 10) || 1)) : 0;
      for (const ws of this.ctx.getWebSockets(role)) if (role !== "camera" || ((ws.deserializeAttachment() || {}).no || 1) === camN) ws.close(4000, "ersetzt");
    } else if (role === "partner" || role === "watcher") {
      const { partnerToken, watchToken, expires } = await this.ctx.storage.get(["partnerToken", "watchToken", "expires"]).then(
        (m) => ({ partnerToken: m.get("partnerToken"), watchToken: m.get("watchToken"), expires: m.get("expires") })
      );
      // 26.11.: Partner nur mit Partner-Token; Zuschauer mit Zuschauer-Token (oder Partner-Token)
      const tok = url.searchParams.get("token");
      const okTok = role === "partner" ? tok === partnerToken : (tok === partnerToken || (!!watchToken && tok === watchToken));
      // r9w: Ablehnung als WebSocket mit Grund (Code 4003), sonst sieht die Seite nur „Verbindung weg“
      if (!tok || !okTok) return wsReject("token_falsch");
      // r9y: solange der Host (Generator) verbunden ist, laeuft der Link nicht ab – Ablauf zaehlt erst ab Session-Ende
      const hostOn = this.ctx.getWebSockets("host").some((h) => h.readyState === 1);
      if (hostOn) await this.ctx.storage.put("expires", Date.now() + TOKEN_TTL_MS);
      else if (Date.now() > expires) return wsReject("token_abgelaufen");
      if (role === "partner") {
        // r9w: haengende Partner-Verbindung (Handy gesperrt, Netz weg) blockierte den Platz -> ersetzen,
        // wenn sie seit PARTNER_STALE_S nichts gesendet hat (lebender Partner pingt jede Sekunde)
        const now = Math.floor(Date.now() / 1000);
        for (const o of this.ctx.getWebSockets("partner")) {
          const a = o.deserializeAttachment() || {};
          if (now - (a.sec || 0) > PARTNER_STALE_S) { try { o.close(4000, "ersetzt"); } catch (_) {} }
        }
        if (this.ctx.getWebSockets("partner").some((o) => o.readyState === 1 && now - ((o.deserializeAttachment() || {}).sec || 0) <= PARTNER_STALE_S)) return wsReject("partner_schon_verbunden");
      }
      if (role === "watcher" && this.ctx.getWebSockets("watcher").filter((o) => o.readyState === 1).length >= MAX_WATCHERS) return wsReject("zu_viele_zuschauer");
    } else {
      return json({ e: "rolle_unbekannt" }, 400);
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, [role]);
    const id = randHex(4);
    // 25.11.: Zuschauer-Nummer (kleinste freie) und optionaler Name fuer Chat/Reaktionen
    let no = 0;
    if (role === "camera") no = Math.max(1, Math.min(CAM_MAX, parseInt(url.searchParams.get("n") || "1", 10) || 1));   // N24
    if (role === "watcher") {
      const used = this.ctx.getWebSockets("watcher").map((w) => (w.deserializeAttachment() || {}).no);
      no = 1; while (used.includes(no)) no++;
      { const m = (await this.ctx.storage.get("muted")) || []; if (m.includes(no)) await this.ctx.storage.put("muted", m.filter((x) => x !== no)); }   // 27.11.: neuer Zuschauer startet nie stumm
    }
    const nm = (url.searchParams.get("name") || "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 20);
    server.serializeAttachment({ role, id, sec: Math.floor(Date.now() / 1000), n: 0, sn: 0, no, nm });   // r9w: sec = zuletzt gehoert
    server.send(JSON.stringify({ t: "hello", id }));
    await this.broadcastPeers();
    return new Response(null, { status: 101, webSocket: client });
  }

  // Chat nur zwischen Mitspieler und Zuschauern (nicht an den Host, 24.11.2026)
  chat(att, msg, isReact) {
    if (typeof msg.txt !== "string") return;
    const txt = msg.txt.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 200);
    if (!txt) return;
    const out = { t: "chat", txt, from: att.id, role: att.role, no: att.no || 0, nm: att.nm || "" };
    if (isReact) out.r = 1;
    this.send("partner", out);
    this.send("watcher", out);
    // 25.11.: Host liest mit (Schalter); 27.11.: oder nur Reaktionen vom Mitspieler (reactHost, kein Chat-Text)
    if (att.role !== "host") this.ctx.storage.get(["chatHost", "reactHost"]).then((m) => {
      if (m.get("chatHost") === true || (isReact && att.role === "partner" && m.get("reactHost") === true)) this.send("host", out);
    });
  }

  // 27.11.: Reaktion als Chat-Zeile an alle (Mitspieler, Zuschauer, Host wenn er mitliest); max. 1 pro Sekunde je Absender
  react(ws, att, msg) {
    if (!REACTS.includes(msg.r)) return;
    const now = Date.now();
    if (att.rt && now - att.rt < 1000) return;
    att.rt = now;
    ws.serializeAttachment(att);
    this.chat(att, { txt: msg.r }, true);
  }

  roleOf(ws) {
    return (ws.deserializeAttachment() || {}).role;
  }

  send(role, obj) {
    const s = JSON.stringify(obj);
    for (const ws of this.ctx.getWebSockets(role)) {
      try { ws.send(s); } catch (_) {}
    }
  }

  async broadcastPeers() {
    const allowed = (await this.ctx.storage.get("allowed")) === true;
    const muted = (await this.ctx.storage.get("muted")) || [];
    const list = [];
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() || {};
      if (a.id && ws.readyState === 1) list.push({ id: a.id, role: a.role, no: a.no || 0, nm: a.nm || "", muted: a.role === "watcher" && muted.includes(a.no) });
    }
    const msg = {
      t: "peers",
      host: list.some((p) => p.role === "host"),
      partner: list.some((p) => p.role === "partner"),
      camera: list.some((p) => p.role === "camera"),
      watchers: list.filter((p) => p.role === "watcher").length,
      allowed,
      chatHost: (await this.ctx.storage.get("chatHost")) === true,
      reactHost: (await this.ctx.storage.get("reactHost")) === true,
      camVis: await camVisOf(this.ctx.storage),   // N24
      list,
    };
    const s = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) { try { ws.send(s); } catch (_) {} }
  }

  async webSocketMessage(ws, raw) {
    const att = ws.deserializeAttachment() || {};
    const role = att.role;
    if (typeof raw !== "string" || raw.length > 32768) return;   // SDP (R3) braucht mehr als 8 KB

    // Raten-Grenze fuer den Partner
    if (role === "partner" || role === "watcher") {
      const sec = Math.floor(Date.now() / 1000);
      // r9w: WebRTC-Signale (4 Kameras + Ton beim Aufbau) eigenes, hoeheres Limit – sie fielen sonst unter die 20/s
      const isSig = typeof raw === "string" && raw.startsWith('{"t":"sig"');
      if (att.sec !== sec) { att.sec = sec; att.n = 0; att.sn = 0; }
      if (isSig) att.sn = (att.sn || 0) + 1; else att.n++;
      ws.serializeAttachment(att);
      if (isSig ? att.sn > SIG_MAX_MSG_PER_S : att.n > PARTNER_MAX_MSG_PER_S) return;
    }

    let msg;
    try { msg = JSON.parse(raw); } catch (_) { return; }
    const t = msg && msg.t;

    // WebRTC-Signalisierung zwischen Kamera, Partner und Zuschauern (gezielt an id)
    if (t === "sig") {
      if (!MEDIA_ROLES.includes(role) || typeof msg.to !== "string") return;
      const vis = await camVisOf(this.ctx.storage);
      for (const other of this.ctx.getWebSockets()) {
        const a = other.deserializeAttachment() || {};
        if (a.id === msg.to && MEDIA_ROLES.includes(a.role)) {
          // N24: Kamera <-> Zuschauer nur fuer freigegebene Kameras (Datenschutz, z. B. Gesicht nur fuer den Partner)
          const camNo = role === "camera" ? (att.no || 1) : a.role === "camera" ? (a.no || 1) : 0;
          const watcherSide = role === "watcher" || a.role === "watcher";
          if (camNo && watcherSide && vis[camNo] !== true) return;
          try { other.send(JSON.stringify({ t: "sig", from: att.id, role, data: msg.data })); } catch (_) {}
        }
      }
      return;
    }

    if (t === "ping") {
      if (role === "partner") this.send("host", { t: "p_ping", ts: Date.now() });
      return;
    }

    if (role === "partner") {
      if (t === "intent") {
        if (this.ctx.getWebSockets("host").length === 0) { ws.send(JSON.stringify({ t: "err", e: "host_nicht_da" })); return; }
        const allowed = (await this.ctx.storage.get("allowed")) === true;
        // STOPP darf der Partner immer schicken (Sicherheit), alles andere nur mit Freigabe
        // STOPP immer; Schlange (act kq) prueft der Host selbst (vor dem Start auch mit Einstellungs-Erlaubnis)
        // 27.11.: Abbruch (anhalten + raus + Session beenden) wie STOPP immer erlaubt
        if (!allowed && msg.stop !== true && msg.act !== "kq" && msg.act !== "abbruch") { ws.send(JSON.stringify({ t: "err", e: "nicht_freigegeben" })); return; }
        const out = { t: "intent", ts: Date.now() };
        for (const k of ["mode", "pattern", "bpm", "depth", "stroke", "sensation", "run", "stop", "act", "offP", "offD", "offH"]) {
          if (!(k in msg)) continue;
          const v = msg[k];
          if (typeof v === "number" ? Number.isFinite(v) : (typeof v === "boolean" || (typeof v === "string" && v.length <= 20))) out[k] = v;
        }
        if (typeof msg.pos === "string" && msg.pos.length <= 80) out.pos = msg.pos;   // Stellung (Name aus der Liste des Generators)
        if (msg.kq && typeof msg.kq === "object") {   // R2: Warteschlange (Partner-Abend, Partner bestimmt)
          const q = msg.kq, o = {};
          for (const k of ["op", "tp", "fin", "pos", "nm", "wid"]) if (typeof q[k] === "string") o[k] = q[k].replace(/[\u0000-\u001f<>]/g, " ").slice(0, k === "pos" ? 80 : 20);
          for (const k of ["id", "kf"]) if (typeof q[k] === "number" && Number.isFinite(q[k])) o[k] = q[k];
          out.kq = o;
        }
        this.send("host", out);
      }
      if (t === "ecode") {   // R1b: Einstellungs-Code an den Host (Erlaubnis prueft der Host)
        if (this.ctx.getWebSockets("host").length === 0) { ws.send(JSON.stringify({ t: "err", e: "host_nicht_da" })); return; }
        const code = typeof msg.code === "string" ? msg.code.toUpperCase() : "";
        if (!/^E-[A-Z0-9-]{8,200}$/.test(code)) { ws.send(JSON.stringify({ t: "pres", st: "Code ungültig" })); return; }
        const name = typeof msg.name === "string" ? msg.name.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 40) : "";
        this.send("host", { t: "ecode", code, name, ts: Date.now() });
      }
      if (t === "mute" && Number.isInteger(msg.no) && msg.no > 0 && msg.no < 10) {   // 25.11.: Zuschauer fuer alle stumm (nur Mitspieler)
        const m = new Set((await this.ctx.storage.get("muted")) || []);
        if (msg.on === true) m.add(msg.no); else m.delete(msg.no);
        await this.ctx.storage.put("muted", [...m]);
        await this.broadcastPeers();
      }
      if (t === "chat") this.chat(att, msg);
      if (t === "react") this.react(ws, att, msg);
      if (t === "auftrag" && typeof msg.code === "string" && /^A1\.[A-Za-z0-9_-]{8,6000}$/.test(msg.code)) {   // v7.14 N2
        if (this.ctx.getWebSockets("host").length === 0) ws.send(JSON.stringify({ t: "err", e: "host_nicht_da" }));
        else this.send("host", { t: "auftrag", code: msg.code, nm: att.nm || "" });
      }
      if (t === "regie" && Number.isInteger(msg.n) && msg.n >= 1 && msg.n <= CAM_MAX) this.send("watcher", { t: "regie", n: msg.n });   // N24
      return;
    }

    // Zuschauer: Wuensche nur an den Partner (F6), Reaktionen in den Chat (27.11.)
    if (role === "watcher") {
      if (t === "chat") { this.chat(att, msg); return; }
      if (t === "react") this.react(ws, att, msg);
      else if (t === "wish" && typeof msg.txt === "string") {
        const txt = msg.txt.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 140);
        const tp = typeof msg.tp === "string" && /^[a-z]{2,12}$/.test(msg.tp) ? msg.tp : "";   // R2: Partner-Wunsch
        const wid = typeof msg.wid === "string" && /^[a-z0-9]{1,12}$/.test(msg.wid) ? msg.wid : "";   // N3
        if (txt) {
          const p = this.ctx.getWebSockets("partner").length > 0;
          this.send("partner", { t: "wish", txt, tp, wid, from: att.id, no: att.no || 0, nm: att.nm || "" });
          if (wid) ws.send(JSON.stringify({ t: "wishst", wid, st: p ? "an" : "kein" }));
        }
      }
      return;
    }

    if (role === "camera") {   // R3: Kamera-Status an den Host
      if (t === "camst") this.send("host", { t: "camst", cam: att.no || 1, n: Math.max(0, Math.min(9, msg.n | 0)), video: msg.video === true, mic: msg.mic === true, host: msg.host === true });
      return;
    }

    if (role === "host") {
      if (t === "allow") {
        await this.ctx.storage.put("allowed", msg.on === true);
        await this.broadcastPeers();
      } else if (t === "state") {
        const out = { ...msg, t: "state" };
        this.send("partner", out);
        this.send("watcher", out);
      } else if (t === "camvis" && msg.vis && typeof msg.vis === "object") {   // N24: Sichtbarkeit je Kamera fuer Zuschauer
        const v = {};
        for (let i = 1; i <= CAM_MAX; i++) v[i] = msg.vis[i] === true;
        await this.ctx.storage.put("camVis", v);
        await this.broadcastPeers();
      } else if (t === "bericht" && typeof msg.txt === "string") {   // v7.14 N1 Schichtbericht
        const out = { t: "bericht", txt: msg.txt.replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").slice(0, 6000) };
        this.send("partner", out);
        this.send("watcher", out);
      } else if (t === "auftragAck") {
        this.send("partner", { t: "auftragAck", ok: msg.ok === true });
      } else if (t === "chatHost") {   // 25.11.: Chat mitlesen an/aus
        await this.ctx.storage.put({ chatHost: msg.on === true, reactHost: msg.on !== true && msg.rp === true });
        await this.broadcastPeers();
      } else if (t === "chat") {
        this.chat(att, msg);
      } else if (t === "camKey") {   // R3: Kamera-Schluessel holen / erneuern
        let camKey = await this.ctx.storage.get("camKey");
        if (!camKey || msg.renew === true) {
          camKey = randHex(24);
          await this.ctx.storage.put("camKey", camKey);
          for (const c of this.ctx.getWebSockets("camera")) c.close(4002, "schluessel_erneuert");
        }
        ws.send(JSON.stringify({ t: "camKey", key: camKey }));
      } else if (t === "camcfg") {   // R3b: Ton am iPhone -> Kamera ohne Ton
        this.send("camera", { t: "camcfg", iph: msg.iph === true });
      } else if (t === "pcfg" || t === "pres") {   // R1b: Erlaubnis / Antwort nur an den Partner
        this.send("partner", { ...msg, t });
      } else if (t === "kick") {
        // r9x: auch haengende Verbindung (try), Platz ist danach sofort frei; Link bleibt gueltig
        for (const p of this.ctx.getWebSockets("partner")) { try { p.close(4001, "vom_host_getrennt"); } catch (_) {} }
        if (msg.watchers === true) for (const w of this.ctx.getWebSockets("watcher")) { try { w.close(4001, "vom_host_getrennt"); } catch (_) {} }
        await this.ctx.storage.put("allowed", false);
        await this.broadcastPeers();
      } else if (t === "wtoken") {   // 26.11.: Zuschauer-Token holen (alte Raeume: erst anlegen)
        let watchToken = await this.ctx.storage.get("watchToken");
        if (!watchToken) { watchToken = randHex(24); await this.ctx.storage.put("watchToken", watchToken); }
        ws.send(JSON.stringify({ t: "wtoken", token: watchToken }));
      } else if (t === "newToken") {
        const partnerToken = randHex(24);
        const watchToken = randHex(24);
        const expires = Date.now() + TOKEN_TTL_MS;
        await this.ctx.storage.put({ partnerToken, watchToken, expires, allowed: false, muted: [] });
        for (const p of this.ctx.getWebSockets("partner")) p.close(4002, "token_erneuert");
        for (const w of this.ctx.getWebSockets("watcher")) w.close(4002, "token_erneuert");
        ws.send(JSON.stringify({ t: "token", token: partnerToken, wtoken: watchToken, expires }));
        await this.broadcastPeers();
      }
    }
  }

  async webSocketClose(ws) {
    try { ws.close(); } catch (_) {}
    // Partner weg oder Host weg -> Steuerung sperren (neu erlauben noetig).
    // 24.11.: nur wenn danach keine andere Verbindung derselben Rolle offen ist (ersetzter Host
    // bzw. alter Partner-Socket nach Neuverbinden darf die Freigabe nicht wieder sperren).
    const role = this.roleOf(ws);
    if (role === "partner" || role === "host") {
      const others = this.ctx.getWebSockets(role).filter((o) => o !== ws && o.readyState === 1);
      if (others.length === 0) await this.ctx.storage.put("allowed", false);
      // r9y: Host geht -> Link gilt ab jetzt noch TOKEN_TTL_MS (nicht ab Erstellung)
      if (role === "host" && others.length === 0) await this.ctx.storage.put("expires", Date.now() + TOKEN_TTL_MS);
    }
    // 27.11.: Stummschaltung gilt nur fuer die Sitzung des Zuschauers – geht er, wird seine Nummer frei (sonst blieb Z1 fuer immer stumm)
    if (role === "watcher") {
      const no = (ws.deserializeAttachment() || {}).no;
      const still = this.ctx.getWebSockets("watcher").some((o) => o !== ws && o.readyState === 1 && (o.deserializeAttachment() || {}).no === no);
      if (no && !still) {
        const m = ((await this.ctx.storage.get("muted")) || []).filter((x) => x !== no);
        await this.ctx.storage.put("muted", m);
      }
    }
    await this.broadcastPeers();
    try { await this.ctx.storage.setAlarm(Date.now() + ROOM_IDLE_MS); } catch (_) {}   // 30.11.: Leerlauf-Uhr neu starten
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }

  // 30.11.: Aufraeumen – solange jemand verbunden ist, weiter warten; sonst Raum (Schluessel, Tokens, Einstellungen) loeschen.
  // Neu verbinden geht danach nicht mehr („raum_unbekannt“), der Generator legt einen neuen Raum an.
  async alarm() {
    if (this.ctx.getWebSockets().length > 0) { await this.ctx.storage.setAlarm(Date.now() + ROOM_IDLE_MS); return; }
    await this.ctx.storage.deleteAll();
  }
}
