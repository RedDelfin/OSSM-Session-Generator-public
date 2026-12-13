# Cloudflare – Schritt für Schritt

Mit dieser Anleitung kommt der Generator unter deinem eigenen, kostenlosen Link ins Netz. Dauer: etwa 15 Minuten. Du brauchst keine Programmierkenntnisse und musst nichts auf dem PC installieren.

Immer nur einen Schritt machen. Jeder Schritt endet mit **✔ Geschafft, wenn …** – erst weitermachen, wenn das stimmt.

> **Nicht nach der Cloudflare-App suchen.** Du musst auf GitHub, im GitHub Marketplace oder im Netz nie nach „Workers“, „Pages“, „Wrangler“ oder „Cloudflare Workers and Pages“ suchen. Treffer dort (z. B. *Wrangler with Rust*, *wrangler-action*) sind **nicht** das Richtige. Alles beginnt mit einem Knopf in Cloudflare (Schritt C1), und GitHub bietet die richtige App von selbst an.

Cloudflare und GitHub sind meist auf Englisch. Die Knopfnamen stehen deshalb so da, wie du sie siehst.

---

## A. Konten (einmalig)

### A1. GitHub-Konto
https://github.com/signup öffnen und ein kostenloses Konto anlegen. E-Mail-Adresse bestätigen.
✔ Geschafft, wenn du auf github.com angemeldet bist.

### A2. Cloudflare-Konto
https://dash.cloudflare.com/sign-up öffnen und ein kostenloses Konto anlegen. E-Mail-Adresse bestätigen. Fragt Cloudflare nach einer Website oder Domain: überspringen, die brauchst du nicht.
✔ Geschafft, wenn du das Cloudflare-Dashboard siehst.

---

## B. Deine eigene Kopie auf GitHub (einmalig)

### B1. Fork
https://github.com/RedDelfin/OSSM-Session-Generator-public öffnen und oben rechts **Fork** → **Create fork** klicken. Alle Einstellungen so lassen.
✔ Geschafft, wenn oben **dein-name / OSSM-Session-Generator-public** steht.

Diese Kopie gehört dir. Cloudflare baut den Generator daraus, und du kannst darin später Toys und Texte ändern (`ANPASSEN.md`).

---

## C. Mit Cloudflare ins Netz bringen (einmalig)

### C1. Der Startknopf
In Cloudflare: links im Menü **Workers & Pages** (in neueren Ansichten: **Compute (Workers)**) → **Create application** (oder **Create**) → **GitHub** (in manchen Ansichten heißt das **Import a repository**).

> **Nicht** *Pages*, *Hello World*, *Start with a template* oder *Upload* wählen. Nur **GitHub** / **Import a repository**.

✔ Geschafft, wenn du einen Knopf zum Verbinden mit GitHub oder eine Liste mit Repositories siehst.

### C2. GitHub verbinden (nur beim ersten Mal)
**Connect GitHub** (oder **+ Add account**) klicken. Ein GitHub-Fenster öffnet sich und bietet an, die App **Cloudflare Workers and Pages** zu installieren:
1. Dein GitHub-Konto wählen.
2. **Only select repositories** → **OSSM-Session-Generator-public** auswählen.
3. **Install & Authorize**. Falls gefragt, GitHub-Passwort eingeben.

Danach bist du wieder in Cloudflare.
✔ Geschafft, wenn **OSSM-Session-Generator-public** in der Liste steht (das Suchfeld *in dieser Cloudflare-Liste* darfst du benutzen). Anklicken, dann **Next** / **Begin setup**.

*Fork nicht in der Liste?* https://github.com/settings/installations öffnen → **Cloudflare Workers and Pages** → **Configure** → unter *Repository access* deinen Fork hinzufügen → **Save**. Cloudflare-Seite neu laden.

### C3. Einstellungen
Du bist jetzt auf **Set up your application**. Genau das eintragen:

| Feld | Eintragen |
|---|---|
| **Project name** | `ossm-session-generator` ← **ändern!** Cloudflare schlägt `ossm-session-generator-public` vor, das funktioniert nicht. |
| Build command | leer lassen |
| Deploy command | `npx wrangler deploy` (steht meist schon da) |
| Alles zu *Preview* | so lassen |
| **Advanced settings** → **Path** | `/web` ← **„Advanced settings“ anklicken, um es aufzuklappen** – ist standardmäßig versteckt. |

Roter Text unter dem Projektnamen wie *„This Worker does not exist on this account“* ist hier **normal**. Ignorieren.
✔ Geschafft, wenn der Projektname `ossm-session-generator` und der Pfad `/web` ist.

### C4. Deploy
**Save and Deploy** (oder **Deploy**) klicken. 1–2 Minuten warten.
✔ Geschafft, wenn das Build-Protokoll mit grünem Haken / **Success** endet.

*Deploy-Knopf tut nichts, oder ein Fehler wie `response missing default_environment.script`?* Seite neu laden, Einstellungen aus C3 neu eintragen, wieder **Deploy** klicken.

### C5. Dein Link
In Cloudflare den neuen Worker öffnen (Workers & Pages → **ossm-session-generator**). Dort steht dein Link, z. B.
`https://ossm-session-generator.dein-konto.workers.dev`
Öffnen.
✔ Geschafft, wenn die Seite **OSSM Session Generator** aufgeht. Auch `dein-link/test.html` ausprobieren – die Testseite muss aufgehen.

Link als Lesezeichen speichern – auf dem iPhone in **Bluefy**. **Link für dich behalten.** Nirgends öffentlich posten.

Weiter: zurück zu `ANLEITUNG.md`, Schritt 3 (erster Start).

---

## D. Später

### D1. Updates holen
Wenn es eine neue Version gibt:
1. Deinen Fork auf GitHub öffnen.
2. **Sync fork** → **Update branch** klicken.
3. 1–2 Minuten warten – Cloudflare stellt die neue Version von selbst ins Netz. Seite neu laden.

Steht in den Release-Notes neue Firmware, diese neu flashen (`ANLEITUNG.md`, Schritt 1).

### D2. Eigene Änderungen
Eine Datei in deinem Fork auf GitHub ändern (Stift-Symbol → **Commit changes**). Cloudflare stellt sie nach 1–2 Minuten von selbst ins Netz. Was du ändern kannst: `ANPASSEN.md`.

---

## Wenn etwas schiefgeht

| Was du siehst | Was tun |
|---|---|
| Suchtreffer mit *Wrangler*, *Rust*, *Tremvok* … | Falscher Ort. Schließen, bei C1 anfangen. |
| Fork nicht in der Cloudflare-Liste | C2, „Fork nicht in der Liste?“ |
| Roter Text unter dem Projektnamen | Vor dem ersten Deploy normal. |
| **Deploy** tut nichts | Neu laden, C3 neu eintragen, wieder Deploy. |
| Build-Protokoll: *Missing entry-point* / *wrangler.jsonc not found* | Pfad ist nicht `/web` – C3, Advanced settings. |
| Build-Protokoll: Name passt nicht | Projektname muss genau `ossm-session-generator` sein. |
| Aus Versehen ein *Pages*-Projekt angelegt | Löschen (Projekt → Settings → Delete) und bei C1 neu anfangen. |
| Seite zeigt noch die alte Version | Build läuft noch oder ist fehlgeschlagen: Worker → **Deployments** → Build-Protokoll öffnen. |
| Link geht auf, aber **M5 verbinden** tut nichts | Kein Cloudflare-Problem: iPhone braucht **Bluefy**, PC/Android **Chrome** oder **Edge**. In **Brave** ist Web Bluetooth aus: `brave://flags` → *Web Bluetooth API* → Enabled → Brave neu starten. |
