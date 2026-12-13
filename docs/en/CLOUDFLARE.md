# Cloudflare – step by step

This guide puts the generator online under your own free link. It takes about 15 minutes. You need no programming knowledge, and nothing to install on your PC.

Do one step at a time. Every step ends with **✔ Done when …** – only go on when that is true.

> **Do not search for the Cloudflare app.** You never need to search GitHub, the GitHub Marketplace or the web for "Workers", "Pages", "Wrangler" or "Cloudflare Workers and Pages". Search results there (e.g. *Wrangler with Rust*, *wrangler-action*) are **not** what you need. Everything starts from one button in Cloudflare (step C1), and GitHub offers the right app by itself.

---

## A. Accounts (once)

### A1. GitHub account
Go to https://github.com/signup and create a free account. Confirm your e-mail address.
✔ Done when you are logged in on github.com.

### A2. Cloudflare account
Go to https://dash.cloudflare.com/sign-up and create a free account. Confirm your e-mail address. If Cloudflare asks you to add a website or domain: skip it, you do not need one.
✔ Done when you see the Cloudflare dashboard.

---

## B. Your own copy on GitHub (once)

### B1. Fork
Open https://github.com/RedDelfin/OSSM-Session-Generator-public and click **Fork** (top right) → **Create fork**. Leave all settings as they are.
✔ Done when the page title shows **your-name / OSSM-Session-Generator-public**.

This copy is yours. Cloudflare builds the generator from it, and you can change toys and texts in it later (`CUSTOMIZE.md`).

---

## C. Put it online with Cloudflare (once)

### C1. The start button
In Cloudflare: left menu **Workers & Pages** (newer dashboards: **Compute (Workers)**) → **Create application** (or **Create**) → **GitHub** (on some screens called **Import a repository**).

> Do **not** choose *Pages*, *Hello World*, *Start with a template* or *Upload*. Only **GitHub** / **Import a repository**.

✔ Done when you see a box to connect GitHub, or a list of repositories.

### C2. Connect GitHub (only the first time)
Click **Connect GitHub** (or **+ Add account**). A GitHub window opens and offers to install the app **Cloudflare Workers and Pages**:
1. Choose your GitHub account.
2. **Only select repositories** → pick **OSSM-Session-Generator-public**.
3. **Install & Authorize**. Enter your GitHub password if asked.

You are taken back to Cloudflare.
✔ Done when **OSSM-Session-Generator-public** is in the list (the search box *in this Cloudflare list* is fine to use). Click it, then **Next** / **Begin setup**.

*Fork not in the list?* Open https://github.com/settings/installations → **Cloudflare Workers and Pages** → **Configure** → under *Repository access* add your fork → **Save**. Reload the Cloudflare page.

### C3. Settings
You are now on **Set up your application**. Fill in exactly this:

| Field | Enter |
|---|---|
| **Project name** | `ossm-session-generator` ← **change it!** Cloudflare pre-fills `ossm-session-generator-public`, which does not work. |
| Build command | leave empty |
| Deploy command | `npx wrangler deploy` (usually already there) |
| Everything about *Preview* | leave as it is |
| **Advanced settings** → **Path** | `/web` ← **click "Advanced settings" to open it** – it is hidden by default. |

Red text under the project name such as *"This Worker does not exist on this account"* is **normal** here. Ignore it.
✔ Done when the project name is `ossm-session-generator` and the path is `/web`.

### C4. Deploy
Click **Save and Deploy** (or **Deploy**). Wait 1–2 minutes.
✔ Done when the build log ends with a green tick / **Success**.

*Deploy button does nothing, or an error like `response missing default_environment.script`?* Reload the page, enter the settings from C3 again, click **Deploy** again.

### C5. Your link
Open the new Worker in Cloudflare (Workers & Pages → **ossm-session-generator**). Your link is shown there, e.g.
`https://ossm-session-generator.your-account.workers.dev`
Open it.
✔ Done when the page **OSSM Session Generator** opens. Also try `your-link/test.html` – the test page must open.

Save the link as a bookmark – on the iPhone in **Bluefy**. **Keep the link private.** Do not post it anywhere.

Next: back to `SETUP.md`, step 3 (first start).

---

## D. Later

### D1. Getting updates
When this project gets a new version:
1. Open your fork on GitHub.
2. Click **Sync fork** → **Update branch**.
3. Wait 1–2 minutes – Cloudflare puts the new version online by itself. Reload the page.

If the release notes mention new firmware, flash it again (`SETUP.md`, step 1).

### D2. Your own changes
Change a file in your fork on GitHub (pencil icon → **Commit changes**). Cloudflare puts it online by itself after 1–2 minutes. What you can change: `CUSTOMIZE.md`.

---

## If something goes wrong

| What you see | What to do |
|---|---|
| Search results with *Wrangler*, *Rust*, *Tremvok* … | Wrong place. Close them, start at C1. |
| Fork not in the Cloudflare list | C2, "Fork not in the list?" |
| Red text under the project name | Normal before the first deploy. |
| **Deploy** does nothing | Reload, enter C3 again, deploy again. |
| Build log: *Missing entry-point* / *wrangler.jsonc not found* | Path is not `/web` – C3, Advanced settings. |
| Build log: name does not match | Project name must be exactly `ossm-session-generator`. |
| You made a *Pages* project by mistake | Delete it (project → Settings → Delete) and start again at C1. |
| Page still shows the old version | Build still running or failed: Worker → **Deployments** → open the build log. |
| Link opens, but **M5 verbinden** (connect M5) does nothing | Not a Cloudflare problem: iPhone needs **Bluefy**, PC/Android **Chrome** or **Edge**. In **Brave**, Web Bluetooth is off: `brave://flags` → *Web Bluetooth API* → Enabled → restart Brave. |
