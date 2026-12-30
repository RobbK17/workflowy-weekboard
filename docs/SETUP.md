# Setting up the Week Board

The short version is in the [README](../README.md). This page has every way to run it, all settings, troubleshooting and security. File names are relative to the project folder.

## What's in the box

| File | What it does |
|------|--------------|
| `server.js` | A tiny Node server. It holds your API key, forwards requests to WorkFlowy, and serves the page. Your key never reaches the browser. |
| `index.html`, `web/` | The board itself (a single page, no build step, no dependencies). The files in `web/` are parts of the page: the server puts them in as it serves it, so keep the folder next to `server.js`. |
| `mobile.html`, `m-sw.js`, `icon-180.png`, `icon-192.png`, `icon-512.png` | The phone page (served at `/m`), its offline copy (`m-sw.js` keeps the page so the home screen opens it with no connection) and the app icons. Most of the page is in `web/`, in the files named `phone…`. Optional: without them the board still works and `/m` says it isn't installed. |
| `capture.html` | The small Add task page (served at `/capture`) for the bookmark button, Android's Share menu and the iPhone Shortcut. |
| `workflowy-proxy/` | The recommended key proxy: a Cloudflare Worker (`worker.js`, `wrangler.toml`), its offline test (`test-proxy.mjs`) and setup steps (`QUICKSTART.md`). It runs on Cloudflare, not with the board. See "Keep your WorkFlowy key out of the board". |
| `addons/` | Optional extras (see `addons/ADDONS.md`). Included: `crypt` (Encryption, see `addons/crypt/README.md`), `markdown` (Markdown notes, see `addons/markdown/README.md`) `assistant` (AI Assistant, beta, see `addons/assistant/ASSISTANT.md`) and `docview` (Document view, see `addons/docview/README.md`). Delete the folder and the board is the plain board. |
| `CHANGELOG.md` | What changed in each version, with upgrade notes. |
| `.gitignore` | Keeps secrets and the settings files the server writes out of git. |
| `Dockerfile`, `fly.toml`, `.dockerignore` | Only for Option 3 (Fly.io). |
| `weekboard.service`, `weekboard.env.example`, `Caddyfile` | Only for Option 2 (your own server). |

## Requirements

- **Node.js 18 or newer** (uses the built-in `fetch`). Check with `node --version`.
- A **WorkFlowy API key** from <https://workflowy.com/api-key>.
- **Recommended:** a free **Cloudflare** account, to run the key proxy so the board never holds that key (see the next section).
- A modern browser.

No `npm install` is needed.

## Keep your WorkFlowy key out of the board (recommended)

Your WorkFlowy API key can read, change and delete your whole outline. The recommended setup keeps it away from the board entirely, in every mode (`local`, `vps` and `fly`):

```
Week Board  --(proxy token)-->  Cloudflare Worker  --(real key)-->  workflowy.com/api/v1
```

- The **real key** lives only in a Cloudflare secret. It isn't on the computer running the board, in its startup scripts or in its environment.
- The board uses a **proxy token** instead. If the token leaks, replace it in one command and the old one stops working at once; your WorkFlowy key stays the same.
- The Worker only passes on the requests the board makes (reading and changing items, moving, completing, the outline export); anything else gets `403 Forbidden`.
- Rotating the real key is one command on Cloudflare; the board needs no change.

**Setting it up** takes about ten minutes. The Worker is in the `workflowy-proxy/` folder, and `workflowy-proxy/QUICKSTART.md` has the steps: log in to Cloudflare, store your key and a token as secrets, deploy, test. Then start the board with two settings instead of your key:

| Setting | Value |
|---|---|
| `WORKFLOWY_BASE_URL` | Your Worker's address, ending in `/api/v1`, for example `https://workflowy-proxy.<your-subdomain>.workers.dev/api/v1` |
| `WORKFLOWY_API_KEY` | The proxy token (`tok_…`), not your WorkFlowy key |

The board's startup line shows the API address it uses: you should see your `workers.dev` address, not `workflowy.com`. Everything works through the proxy, including the phone page, Search, reports, reminders, repeating tasks and the add-ons (the Assistant too). No board code changes are needed; the board doesn't know it is talking to a proxy.

**Good to know**

- The proxy token still gives read, write and delete access to your outline through the allowed requests. It protects your real key and can be revoked, but keep it secret like a password.
- Cloudflare's free plan allows 100,000 requests a day, plenty for one board. The Worker only passes data through, so even the full outline export stays within the free plan's CPU limit.
- Not using the proxy? Put your real key in `WORKFLOWY_API_KEY` and leave `WORKFLOWY_BASE_URL` unset, as in the steps below. It works the same, but then the board's computer holds the key.

## Choose how to run it (required)

The server will not start until you choose, by setting `DEPLOY_MODE` to one of three values. There is no default, because the choice decides who can reach your outline.

| `DEPLOY_MODE` | Where it runs | Who can reach it | Login | HTTPS |
|---------------|---------------|------------------|-------|-------|
| `local` | Your own computer | Only that computer (`http://localhost`) | None | Not needed |
| `vps` | Your own server (a VPS) behind Caddy | Anyone who can open your address, after signing in | Password | Caddy, automatic |
| `fly` | Fly.io | Anyone who can open your address, after signing in | Password | Fly, automatic |

- Pick **local** to use it on one computer. Nothing else on your network can connect.
- Pick **vps** or **fly** to use it from several devices. Your whole outline is then behind a login on the internet, so follow the steps for that option closely.
- `vps` and `fly` refuse to start without `BOARD_PASSWORD` (at least 12 characters) and `PUBLIC_URL` (the `https://` address you will visit).
- Start it without `DEPLOY_MODE` and the server prints these three choices and exits.

What the hosted modes (`vps` and `fly`) add:
- A sign-in page in front of everything. A wrong password is slowed down, and 5 wrong tries from one address lock that address out for 15 minutes.
- A sign-in cookie that only works over HTTPS, can't be read by scripts, and isn't sent from other websites. Sessions last 7 days (`SESSION_DAYS`) and end at **Sign out** (bottom right of the sidebar) or when the server restarts.
- Plain `http://` requests are redirected to `https://`, and only your own address is accepted.
- Changes (adding, editing, deleting) are only accepted from the board's own page, so another website can't make them for you.

All modes also check the address in the browser's request, which blocks "DNS rebinding" tricks, and send security headers.

## Option 1: Localhost (`DEPLOY_MODE=local`)

1. Put `server.js`, `index.html` and the `web` folder in the same folder.
2. Get your API key from <https://workflowy.com/api-key>.
3. Open a terminal in that folder and start the server with your key.

**Windows, Command Prompt:**
```
set DEPLOY_MODE=local
set WORKFLOWY_API_KEY=your_key_here
node server.js
```
Don't put quotes around the key or spaces around the `=`.

**Windows, PowerShell:**
```
$env:DEPLOY_MODE="local"
$env:WORKFLOWY_API_KEY="your_key_here"
node server.js
```

**Mac or Linux:**
```
DEPLOY_MODE=local WORKFLOWY_API_KEY=your_key_here node server.js
```

4. Open <http://localhost:3000> in your browser.

On Windows the settings only last for that terminal window, so set them again each time you open a new one.

### Windows: use the Windows certificates (if needed)

If you're on Windows and see a certificate error such as `UNABLE_TO_GET_ISSUER_CERT_LOCALLY`, your antivirus or company network is inspecting HTTPS traffic. Tell Node to use the Windows certificate store by setting `NODE_USE_SYSTEM_CA=1` **before** starting the server. This needs Node 22.15+ or 23.8+; check with `node --version`.

**Command Prompt:**
```
set NODE_USE_SYSTEM_CA=1
set DEPLOY_MODE=local
set WORKFLOWY_API_KEY=your_key_here
node server.js
```

**PowerShell:**
```
$env:NODE_USE_SYSTEM_CA="1"
$env:DEPLOY_MODE="local"
$env:WORKFLOWY_API_KEY="your_key_here"
node server.js
```

Like the API key, this only lasts for that terminal window. If you'd like it to stick, set it as a permanent user environment variable instead (`setx NODE_USE_SYSTEM_CA 1`, then open a new terminal).

## Option 2: Your own server (`DEPLOY_MODE=vps`)

The board runs as a service on a Linux VPS (these steps assume Ubuntu or Debian). The app only listens on that machine, and Caddy sits in front of it, handles HTTPS, and passes requests through.

**You need:** a VPS you control, a domain or subdomain (for example `board.example.com`), and root (`sudo`) access.

1. **Point your domain at the server.** Create a DNS `A` record for the name pointing at the server's IP address.
2. **Lock down the server.** Use SSH keys only, and open just the ports you need:
   ```
   sudo ufw allow OpenSSH
   sudo ufw allow 80
   sudo ufw allow 443
   sudo ufw enable
   ```
   Don't open port 3000. The app is only reachable through Caddy.
3. **Install Node.js 22 and Caddy.** See <https://nodejs.org/en/download> and <https://caddyserver.com/docs/install>. Check with `node --version` and `which node` (the service file expects `/usr/bin/node`).
4. **Create a user and put the files in place:**
   ```
   sudo useradd --system --home /opt/weekboard --shell /usr/sbin/nologin weekboard
   sudo mkdir -p /opt/weekboard
   sudo cp server.js index.html mobile.html capture.html m-sw.js icon-180.png icon-192.png icon-512.png /opt/weekboard/
   sudo cp -R web addons /opt/weekboard/
   ```
   For the plain board without add-ons, leave `addons` out of the last line. The board only reads this folder: your settings, calendars and what reminders and repeats already did are kept in `/var/lib/weekboard`, which the service makes by itself.
5. **Store the secrets** outside the project folder, readable only by root. Make a password first with `openssl rand -base64 24` and save it in your password manager.
   ```
   sudo cp weekboard.env.example /etc/weekboard.env
   sudo chown root:root /etc/weekboard.env
   sudo chmod 600 /etc/weekboard.env
   sudo nano /etc/weekboard.env
   ```
   Fill in `WORKFLOWY_API_KEY`, `BOARD_PASSWORD` and `PUBLIC_URL` (for example `https://board.example.com`). `DEPLOY_MODE=vps` is already in the file.
6. **Start the service:**
   ```
   sudo cp weekboard.service /etc/systemd/system/weekboard.service
   sudo systemctl daemon-reload
   sudo systemctl enable --now weekboard
   sudo journalctl -u weekboard -f
   ```
   The log should say `running at https://board.example.com (mode: vps, listening on 127.0.0.1:3000 ...)`. If it exits, the message says what's missing.
7. **Set up HTTPS.** Edit `Caddyfile` so the first line is your domain (it must match `PUBLIC_URL`), then:
   ```
   sudo cp Caddyfile /etc/caddy/Caddyfile
   sudo systemctl reload caddy
   ```
   Caddy gets and renews the certificate by itself.
8. Open your `https://` address and sign in with `BOARD_PASSWORD`.

**Check it's closed properly:** `sudo ss -ltnp | grep 3000` should show `127.0.0.1:3000` and not `0.0.0.0:3000`. From another computer, `http://YOUR_SERVER_IP:3000` should not connect.

**Updating:** copy the files into `/opt/weekboard/` again as in step 4, then `sudo systemctl restart weekboard`.
**Installed before 1.6.18?** Settings couldn't be saved with the old service file. Copy the new one once: `sudo cp weekboard.service /etc/systemd/system/weekboard.service`, then `sudo systemctl daemon-reload` and `sudo systemctl restart weekboard`.
**Changing a secret:** edit `/etc/weekboard.env`, then `sudo systemctl restart weekboard`. If your WorkFlowy key may have leaked, create a new one at <https://workflowy.com/api-key> and put that in.

## Option 3: Fly.io (`DEPLOY_MODE=fly`)

Fly builds a small container from the `Dockerfile` and runs it with HTTPS and a `*.fly.dev` address.

**You need:** a Fly.io account and the `flyctl` command (<https://fly.io/docs/flyctl/install/>).

1. **Put these files in one folder:** `server.js`, `index.html`, `mobile.html`, `capture.html`, `m-sw.js`, the three `icon-*.png` files, the `web` and `addons` folders, `Dockerfile`, `.dockerignore` (named `dockerignore` in the repository: rename it) and `fly.toml`. For a board without add-ons, leave out `addons` and delete the `COPY addons` line in the `Dockerfile`.
2. **Sign in:** `fly auth login`
3. **Edit `fly.toml`.** Change `app` to a unique name (for example `my-weekboard`), and change `PUBLIC_URL` to `https://my-weekboard.fly.dev` (the same name). Optionally change `primary_region`.
4. **Create the app (without deploying yet):**
   ```
   fly launch --no-deploy --copy-config --name my-weekboard
   ```
   If it asks to change settings, say no. Your `fly.toml` is already set up.
5. **Set the secrets.** Make a password with `openssl rand -base64 24` and save it in your password manager, then:
   ```
   fly secrets set WORKFLOWY_API_KEY=your_key_here BOARD_PASSWORD=your_password_here
   ```
   Secrets are stored encrypted by Fly and are never written into `fly.toml` or the image.
6. **Deploy, and keep it to one machine:**
   ```
   fly deploy
   fly scale count 1
   ```
7. Open `https://my-weekboard.fly.dev` (or `fly open`) and sign in. Watch the log with `fly logs`.

**Why one machine:** sign-in sessions and the search copy live in that machine's memory, so a second machine would sign you out at random. `fly.toml` also keeps the machine always on, so the sessions aren't lost when it would otherwise stop for being idle.
**Permanent storage:** `fly.toml` sets up a 1 GB Fly volume called `weekboard_data`, mounted at `/data`, and keeps every file the board saves there: settings, card colors, item order, calendars, the Day template, the lists of reminders sent and repeating tasks copied, and Document view's versions. They stay when the board restarts or you deploy again. The first deploy of a new app creates the volume; Fly may charge a little for it.
- *Already running a board on Fly without a volume?* Use the new `fly.toml` (put your `app`, `PUBLIC_URL` and region back in), create the volume, then deploy:
  ```
  fly volumes create weekboard_data --region iad --size 1
  fly deploy
  ```
  Use your own `primary_region` in place of `iad`. Settings made before this were not kept, so make them once more.
- *Check it:* `fly volumes list` shows the volume attached to your machine. Change a setting, run `fly deploy` again, and the setting should still be there. If settings don't save, `fly ssh console -C "ls -ld /data"` should show `node` as the owner; if it shows `root`, run `fly ssh console -C "chown -R node:node /data"`.
- *Privacy:* the volume holds the secret addresses of calendars you add in Settings, and the text of lines you track in Document view. Deleting the volume deletes all of it.

**Memory:** `fly.toml` asks for 512 MB because your outline is held in memory while search is in use. Raise it with `fly scale memory 1024` if search fails on a very large outline.
**Your own domain:** `fly certs add board.example.com`, point DNS where it says, then change `PUBLIC_URL` in `fly.toml` and run `fly deploy`.
**Updating:** replace the same files (and the `web` and `addons` folders), then `fly deploy`.
**Changing a secret:** run `fly secrets set ...` again. The app restarts.
**Never commit** secrets or put them in `fly.toml`.

## Configuration

All settings are environment variables, set the same way as the key above.

| Variable | Required | Default | Purpose |
|----------|----------|---------|---------|
| `DEPLOY_MODE` | **Yes** | none | `local`, `vps` or `fly`. See "Choose how to run it". The server won't start without it. |
| `WORKFLOWY_API_KEY` | Yes | none | The proxy token (`tok_…`) when you use the recommended key proxy, otherwise your WorkFlowy API key. See "Keep your WorkFlowy key out of the board". |
| `BOARD_PASSWORD` | `vps` and `fly` | none | The sign-in password, at least 12 characters. Not used in `local`. Instead of the password you can give a `salt:hash` pair, so the password itself isn't kept in your startup script or host settings. Make one with `node -e 'const c=require("crypto"),s=c.randomBytes(16).toString("hex");console.log(s+":"+c.scryptSync(process.argv[1],s,32,{N:16384,r:8,p:1}).toString("hex"))' 'your-password'` and sign in with the password. |
| `BOARD_PASSWORD_SALT` | No | built-in | Only used when `BOARD_PASSWORD` is a plain password: the salt for scrypt. Leave it unset unless you have a reason. |
| `PUBLIC_URL` | `vps` and `fly` | none | The `https://` address you visit, for example `https://board.example.com`. Only requests for this address are accepted. |
| `SESSION_DAYS` | No | `7` | How many days a sign-in lasts. |
| `HOST` | No | `127.0.0.1` (`fly`: `0.0.0.0`) | Address to listen on. Rarely needed. `local` only allows `127.0.0.1`. |
| `WORKFLOWY_BASE_URL` | No | `https://workflowy.com/api/v1` | API address. With the key proxy, your Worker's address ending in `/api/v1`. If you get errors, try `https://beta.workflowy.com/api/v1` (WorkFlowy's reference docs use that address). |
| `STORAGE_MODULE` | No | none | Only for `local`, and only if you build on the board: a JavaScript file that keeps the outline somewhere else than WorkFlowy. See [STORAGE.md](STORAGE.md). |
| `PORT` | No | `3000` | Port to serve the board on (`fly.toml` sets 8080). |
| `NOTES_NAME` | No | `WB-Notes` | Name of the old notes bullet. It is only used to read days that still have one (its lines show after the new all-day notes). New notes don't use it. Set it only if you once renamed that bullet; the startup line then shows `old notes bullet: "…"`. |
| `UPDATE_CHECK` | No | on | Set to `0` to stop the board checking GitHub for a newer version. |
| `UPDATE_URL` | No | this project's `server.js` on GitHub (`main` branch) | Raw address of a `server.js` to compare versions against (useful for a fork). |
| `IDLE_PURGE_MINUTES` | No | `10` | Minutes without a search before the server clears its copy of your outline from memory. `0` turns the purge off. |
| `REMINDER_TZ` | No | the server's time zone | Time zone for reminder times, for example `America/New_York`. **Set it on `vps` and `fly`**, whose servers run in UTC. |
| `NTFY_TOPIC` | No | none | Turns on push reminders through [ntfy](https://ntfy.sh). On ntfy.sh a topic is public: anyone who knows or guesses the name can subscribe and read every reminder (the task text). Use a long random name and treat it like a password, or set `NTFY_TOKEN` with a reserved topic or your own ntfy server. |
| `NTFY_URL` / `NTFY_TOKEN` | No | `https://ntfy.sh` / none | Your own ntfy server, and its access token if it needs one. |
| `PUSHOVER_TOKEN` + `PUSHOVER_USER` | No | none | Push reminders through Pushover instead of (or as well as) ntfy. |
| `REMINDER_NESTED` | No | on | Set to `0` so push reminders ignore tasks nested under a bullet (saves a WorkFlowy request per bullet). |
| `REMINDER_STATE` | No | a file in the system temp folder | Where the server remembers which push reminders it already sent. |
| `DESKTOP_SETTINGS_FILE` | No | `desktop-settings.json` next to `server.js` | Where the desktop board's shared settings are kept. |
| `RECURRING` | No | on | Set to `0` to stop the server making copies of repeating tasks. |
| `RECURRING_STATE` | No | a file in the system temp folder | Where the server remembers which repeating tasks it already copied. |
| `MOVES_STATE` | No | `weekboard-moves.json` next to `server.js` | Where the server counts how often a task was moved to a later day, for Review week. |
| `FEATURES_STATE` | No | `weekboard-features.json` next to `server.js` | Where the server keeps the feature switches. |
| `TIMEBLOCKS_STATE` | No | `weekboard-timeblocks.json` next to `server.js` | Where the server keeps the Day template, the quick blocks list, the "show my template" setting, left-out planned blocks and the automatic template schedule. |
| `MOBILE_SYNC` | No | on | Set to `off` to remove the sharing switches for everyone: the phone page's "Share settings across my devices" and the desktop's "Share these settings between browsers" are hidden. |
| `MOBILE_SETTINGS_FILE` | No | `mobile-settings.json` next to `server.js` | Where the shared phone-page settings are saved. |
| `CALENDAR_ICS_URLS` | No | none | Calendar feeds to read, one `Name\|https://…` per line (or comma-separated addresses). Calendars added in Settings > Calendar are kept in `weekboard-calendar.json` instead. On `vps` and `fly`, only addresses set here may be on a private network (Tailscale, a home server). |
| `CALENDAR_REFRESH_MIN` | No | `10` | Minutes the server keeps a calendar feed before reading it again. |
| `CALENDAR_STATE` | No | `weekboard-calendar.json` next to `server.js` | Where calendars added in Settings are saved (owner-only file). |
| `NODE_USE_SYSTEM_CA` | No | off | Set to `1` on Windows to use the Windows certificate store (fixes certificate errors on networks that inspect HTTPS). Needs Node 22.15+ or 23.8+. |

## Troubleshooting

**`'WORKFLOWY_API_KEY' is not recognized as an internal or external command`**
You're on Windows and used the Mac/Linux form. Use `set WORKFLOWY_API_KEY=...` on its own line first (see Installation).

**`upstream failed: fetch failed (ENOTFOUND / ETIMEDOUT / ECONNREFUSED)`**
Node can't reach WorkFlowy. Check your internet, VPN, firewall, or antivirus. Node's built-in fetch ignores system proxy settings, which matters on some work networks.

**`... (UNABLE_TO_GET_ISSUER_CERT_LOCALLY)`**
Your antivirus or company network inspects HTTPS, and Node doesn't trust its certificate. Either:
- On a recent Node (22.15+ or 23.8+), make Node use the system certificate store: `set NODE_USE_SYSTEM_CA=1` (PowerShell: `$env:NODE_USE_SYSTEM_CA="1"`), or
- Point Node at the certificate: `set NODE_EXTRA_CA_CERTS=C:\path\to\root-cert.cer`.

Avoid `NODE_TLS_REJECT_UNAUTHORIZED=0`. It turns off certificate checking, so your key would go over an unverified connection.

**The server exits right away saying to choose where you are running it**
Set `DEPLOY_MODE` to `local`, `vps` or `fly` (see "Choose how to run it"). On Windows set it on its own line first, like the API key.

**`vps` or `fly` exits asking for `BOARD_PASSWORD` or `PUBLIC_URL`**
Both are required in the hosted modes. The password needs at least 12 characters, and `PUBLIC_URL` must start with `https://`.

**"Use https://..." or a redirect loop on a hosted mode**
The address you typed doesn't match `PUBLIC_URL`, or the proxy isn't passing the original address along. On a VPS check that the Caddyfile name matches `PUBLIC_URL` and that the file uses `reverse_proxy` as in `Caddyfile`.

**"Too many attempts"**
Five wrong passwords lock that address out for 15 minutes. Restarting the server also clears the lockout.

**Signed out on its own**
Sessions last 7 days and are cleared when the server restarts or redeploys. On Fly, make sure there is only one machine (`fly scale count 1`).

**401 or 403 errors**
The API key is wrong or missing. Generate a fresh one at <https://workflowy.com/api-key>.

**Other errors**
If the base address is the problem, try `WORKFLOWY_BASE_URL=https://beta.workflowy.com/api/v1`. A red banner at the top of the board shows the request and status that failed.

**Past due "All" is slow or errors**
"All" checks up to 60 months back, one request per month and then one per day in months that exist. This can mean hundreds of requests on the first load. Past due days are remembered afterwards (↻ re-reads them). If you hit rate-limit errors, use 4w instead.

**Search says it couldn't load your outline, or refresh does nothing**
The export is limited to one request a minute. Wait a minute and try again. If the error mentions 429 and the server already has a copy, it keeps using that copy.

## Security

- **Choice of mode.** `local` listens on `127.0.0.1` only. `vps` and `fly` are reachable from the internet and are protected by the password login, HTTPS-only cookies, the address check and the cross-site write check described under "Choose how to run it".
- Your API key can read and change your whole outline. The browser never sees it. **The recommended setup keeps it off the board's computer too**, with the key proxy in `workflowy-proxy/` (see "Keep your WorkFlowy key out of the board"). Otherwise, keep it out of git repositories, screenshots and shared folders. On a VPS keep it in `/etc/weekboard.env` (root only, `chmod 600`). On Fly use `fly secrets`.
- **What the server will pass on to WorkFlowy (1.0.8).** Only `GET`, `POST` and `DELETE` on the node endpoints the board uses, with plain ids (letters, digits, `-` and `_`; no slashes, dots or escaped characters). Anything else is refused. Request bodies are capped at 1 MB, and a request to WorkFlowy is dropped after 30 seconds (the full export gets 2 minutes), so one stuck request can't tie the server up.
- **Scripts need a one-time token (1.0.8).** The page's content-security policy no longer allows inline script in general. The server stamps each page load with a fresh random token and the browser only runs scripts that carry it, so script injected through some future bug would be refused.
- **Signing out wipes this browser's copy (1.0.8; phone page 1.3.8).** In hosted modes, the desktop page's **Sign out** also clears the notes bullet name, saved filters and every saved setting from the browser, and since 1.3.8 the phone page's **Sign out** does the same, so nothing is left behind on a shared device. In local mode there is no sign-in, so neither page shows Sign out. (You'll set your options again next time.)
- Search, the Done window and Saved filters all read the server's in-memory copy of your outline, so the same rules apply (idle purge, login in hosted modes). Each only receives the results it asks for. A saved filter is capped at 50 words, so a huge filter can't keep the server busy.
- The browser can't reach WorkFlowy's full export. Only the server uses it, to build the search copy.
- **Use a long, unique password** (`openssl rand -base64 24`). It is the only thing between the internet and your outline. There's no second step such as a one-time code, and the lockout is per address, so a very large distributed guessing attack is only limited by the password's strength.
- **Your outline sits in the host's memory while search is in use,** unencrypted, and is cleared after 10 idle minutes (`IDLE_PURGE_MINUTES`). Use a host you trust. For `fly`, Fly staff and their infrastructure can in principle access a running machine.
- **Encrypted text stays encrypted in the server's copy.** With the crypt add-on, anything you encrypt is stored in WorkFlowy, and therefore in the search copy, only as `wbenc1.…` text. The server never has the passphrase, so it can't read it, and it masks encrypted text in push reminders. The rest of the outline is still held unencrypted, as described above.
- It's a single-user app (one WorkFlowy key, one password). Don't share the password.
- Sessions are kept in memory, so restarting the server signs everyone out. Run one instance only.
- Keep the server patched (`sudo apt update && sudo apt upgrade`, or let unattended upgrades do it) and update Node.js and the board when new versions come out. On Fly, redeploy now and then to pick up a newer Node image.
- If you'd rather not expose it publicly at all, run `vps` on a machine reachable only over a private network such as Tailscale, and keep the password on top.
