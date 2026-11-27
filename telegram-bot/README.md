# HCrypt Telegram Bot

An async Telegram bot (`python-telegram-bot` v21+) for inspecting and decrypting **HTTP Custom (`.hc`)** and **NetMod (`.nm` / `nm-*://`)** configuration files—supporting standard, Password-protected, HWID-locked, HWID + Password, V4, legacy `.hc` envelopes, plus NetMod SSH/VMess/VLESS/Trojan/DNS/SS/SSR/Xray JSON configs.

**Ready for Public GitHub + Instant Cloud Deploy:**
- **Zero Source Leak:** The core decryptor source is NOT stored in plain `.py` form in this repository—it runs from the pre-built `protected_core/hc_core.pak` binary package (and `private_src/` is blocked by `.gitignore`).
- **One-Variable Deploy:** Link this GitHub repository to **Railway** or **Render**, add your `BOT_TOKEN` in Environment Variables, and the bot starts automatically.

---

## Features

- **Automatic `.hc` & `.nm` Unpacking:** Send any `.hc` or `.nm` file directly to the bot, or paste any NetMod URI (`nm-ssh://`, `nm-vmess://`, `nm-vless://`, `nm-trojan://`, `nm-dns://`, `nm-ss://`, `nm-ssr://`, `nm-xray-json://`) directly in chat.
- **Interactive Password & HWID Prompts:** Automatically detects locked `.hc` files and asks for Password or 32-character HWID (or reads `pass:` / `hwid:` directly from the file caption).
- **Smart Output Delivery:** Sends formatted JSON in chat for short configs, or attaches a `.json` file automatically for large configs.
- **Built-in `/health` HTTP Server:** Runs alongside Telegram polling on `$PORT` so free Web Service hosts (**Render**, **Koyeb**, **Railway**) stay healthy with zero port timeouts.

---

## Step 1: Get Your Telegram `BOT_TOKEN`

1. Open Telegram and message **`@BotFather`** (verified blue checkmark).
2. Send `/newbot` and follow the prompts to set a display name and username (must end with `bot`).
3. Copy the **HTTP API Token** (`1234567890:ABCdef...`).
4. *(Optional)* Send `/setcommands` to `@BotFather` and paste:
   ```text
   start - Start the bot
   help - Show usage & credential formats
   status - Check bot uptime & core status
   cancel - Cancel pending password/HWID prompt
   ```

---

## Step 2: Deploy from GitHub (Only `BOT_TOKEN` Required)

### Option A — Deploy on Railway (`railway.app`)
1. Push this repository to your GitHub account.
2. In **Railway**, click **New Project** -> **Deploy from GitHub repo** and select this repository.
3. Go to the **Variables** tab and add:
   - `BOT_TOKEN` = `your_telegram_bot_token`
4. Railway automatically detects `railway.json` and `Dockerfile`, builds the container, and starts `python bot.py`.

### Option B — Deploy on Render Free Tier (`render.com`)
1. Push this repository to your GitHub account.
2. In **Render**, click **New +** -> **Blueprint** (or **Web Service**) and connect this GitHub repository.
   - If creating a manual **Web Service**, set:
     - **Runtime:** `Python 3` (automatically uses Python `3.11.9` from `.python-version` / `runtime.txt`)
     - **Build Command:** `pip install --no-cache-dir -r requirements.txt`
     - **Start Command:** `python bot.py`
     - **Health Check Path:** `/health`
3. Under **Environment Variables**, add:
   - `BOT_TOKEN` = `your_telegram_bot_token`
4. Click **Deploy Web Service**.
5. *(Keep Free Instance Awake)*: Point a free monitor (e.g., **UptimeRobot** or **cron-job.org**) to `https://your-service-name.onrender.com/health` every 5–10 minutes.

### Option C — Deploy on Koyeb (`koyeb.com`) or Docker VPS
1. Connect this GitHub repo using the **Docker** builder (`Dockerfile`).
2. Expose port `8080` with healthcheck path `/health`.
3. Add `BOT_TOKEN` in Environment Variables and deploy.

Or run directly with Docker on any VPS:
```bash
docker build -t hcrypt-bot .
docker run -d --name hcrypt-bot -e BOT_TOKEN="YOUR_BOT_TOKEN" --restart unless-stopped hcrypt-bot
```

---

## Optional Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `BOT_TOKEN` | *(required)* | Telegram Bot Token from `@BotFather` |
| `MAX_FILE_MB` | `10` | Maximum `.hc` file upload size in MB |
| `SESSION_TTL_SECONDS` | `300` | Timeout in seconds for pending password/HWID replies |
| `FORCE_SUB_CHANNEL` | *(empty)* | Optional `@channelusername` required before using the bot |
| `ADMIN_IDS` | *(empty)* | Comma-separated Telegram numeric user IDs |
| `ENABLE_HEALTH_SERVER` | `true` | Runs built-in `/health` HTTP server on `PORT` |
| `PORT` | `8080` | Port bound by the `/health` server (auto-set by Railway/Render) |

---

## Repository Layout

```text
├── bot.py                  # Async Telegram bot + /health server
├── hc_loader.py            # Loads protected_core/hc_core.pak (or .so / .enc)
├── protected_core/
│   └── hc_core.pak         # Pre-built protected bytecode package (no raw .py source)
├── railway.json            # Railway deployment config
├── render.yaml             # Render Free Blueprint config
├── Dockerfile              # Python 3.11 container config
├── Procfile                # PaaS process config
├── runtime.txt             # Python 3.11.9 runtime pin
├── .python-version         # Python 3.11.9 version pin
├── requirements.txt
└── .env.example
```

---

## For Developers: Updating the Protected Core Locally

If you maintain `private_src/hc_core.py` locally (kept out of GitHub by `.gitignore`), rebuild `protected_core/hc_core.pak` and audit Git before pushing:

```bash
python scripts/protect.py --mode pak
python scripts/protect.py --audit
```

For maximum cryptographic lock using an extra server secret (`CORE_SECRET_KEY`), or native C binary compilation:
```bash
python scripts/protect.py --mode encrypt   # Generates hc_core.enc + CORE_SECRET_KEY
python scripts/protect.py --mode cython    # Compiles native .so/.pyd binary
```
