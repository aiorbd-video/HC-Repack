# HCrypt Telegram Bot

An async Python Telegram bot (`python-telegram-bot` v21+) for inspecting and decrypting **HTTP Custom (`.hc`)** and **NetMod (`.nm` / `nm-*://`)** configuration files—supporting standard, Password-protected, HWID-locked, HWID + Password, V4, legacy `.hc` envelopes, plus NetMod SSH/VMess/VLESS/Trojan/DNS/SS/SSR/Xray JSON configs.

**Public GitHub Safe + Instant Cloud Deploy:**
- **Source Code Hidden:** The core decryptor logic is pre-compiled into `telegram-bot/protected_core/hc_core.pak` (stripped, zlib-compressed, authenticated bytecode). Raw private source (`private_src/`) is excluded by `.gitignore`.
- **One-Variable Deploy:** Link this GitHub repository to **Railway** or **Render**, add your `BOT_TOKEN` in Environment Variables, and the bot starts automatically.

---

## Features

- **Automatic `.hc` & `.nm` Unpacking:** Send any `.hc` or `.nm` file directly to the bot, or paste any NetMod link (`nm-ssh://`, `nm-vmess://`, `nm-vless://`, `nm-trojan://`, `nm-dns://`, `nm-ss://`, `nm-ssr://`, `nm-xray-json://`) directly in chat.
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

## Step 2: Deploy to Railway or Render

> **Note:** If you pushed this entire repository (with `telegram-bot/` subfolder), set **Root Directory** to `telegram-bot` in Railway / Render settings. If you pushed only the contents of `telegram-bot/` (via **Download GitHub Repo (.zip)**), leave Root Directory empty.

### Option A — Deploy on Railway (`railway.app`)
1. In **Railway**, click **New Project** → **Deploy from GitHub repo** and select this repository.
2. *(If using full repo)* Go to **Settings → Root Directory** and set `telegram-bot`.
3. Go to the **Variables** tab and add:
   - `BOT_TOKEN` = `your_telegram_bot_token`
4. Railway detects `railway.json` and `Dockerfile`, builds the container, and starts `python bot.py`.

### Option B — Deploy on Render Free Tier (`render.com`)
1. In **Render**, click **New +** → **Web Service** and connect this GitHub repository.
2. Configure the service:
   - **Root Directory:** `telegram-bot` *(leave blank if repo root is already `bot.py`)*
   - **Runtime:** `Python 3` (uses Python `3.11.9` from `.python-version` / `runtime.txt`)
   - **Build Command:** `pip install --no-cache-dir -r requirements.txt`
   - **Start Command:** `python bot.py`
   - **Health Check Path:** `/health`
   - **Instance Type:** `Free`
3. Under **Environment Variables**, add:
   - `BOT_TOKEN` = `your_telegram_bot_token`
4. Click **Deploy Web Service**.
5. *(Keep Free Instance Awake)*: Point a free monitor (e.g., **UptimeRobot** or **cron-job.org**) to `https://your-service-name.onrender.com/health` every 5–10 minutes.

### Option C — Deploy on Koyeb (`koyeb.com`) or Docker VPS
```bash
cd telegram-bot
docker build -t hcrypt-bot .
docker run -d --name hcrypt-bot -e BOT_TOKEN="YOUR_BOT_TOKEN" --restart unless-stopped hcrypt-bot
```

---

## Environment Variables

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

## Bot Project Structure (`telegram-bot/`)

```text
telegram-bot/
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
