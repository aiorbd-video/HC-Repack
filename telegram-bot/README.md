# HC-Repack Telegram Bot

An async Telegram bot (`python-telegram-bot` v21+) for inspecting and decrypting **HTTP Custom (`.hc`)** and **NetMod (`.nm` / `nm-*://`)** configuration files—supporting standard, Password-protected, HWID-locked, HWID + Password, V4, legacy `.hc` envelopes, plus NetMod SSH/VMess/VLESS/Trojan/DNS/SS/SSR/Xray JSON configs.

**Ready for Public GitHub + Instant Cloud or VPS Deploy:**
- **Zero Source Leak:** The core decryptor source is NOT stored in plain `.py` form in this repository—it runs from the pre-built `protected_core/hc_core.pak` binary package (and `private_src/` is blocked by `.gitignore`).
- **One-Variable Cloud Deploy:** Link this GitHub repository to **Railway** or **Render**, add your `BOT_TOKEN` in Environment Variables, and the bot starts automatically.

---

## Features

- **Automatic `.hc` & `.nm` Unpacking:** Send any `.hc` or `.nm` file directly to the bot, or paste any NetMod URI (`nm-ssh://`, `nm-vmess://`, `nm-vless://`, `nm-trojan://`, `nm-dns://`, `nm-ss://`, `nm-ssr://`, `nm-xray-json://`) directly in chat.
- **Interactive Password & HWID Prompts:** Automatically detects locked `.hc` files and asks for Password or 32-character HWID (or reads `pass:` / `hwid:` directly from the file caption).
- **Debian 13 VPS support** with Python 3.11.9 (`uv`), `systemd` integration, auto-restart on failure, and auto-start on reboot.
- **Built-in `/health` HTTP Server:** Runs alongside Telegram polling on `$PORT` so free Web Service hosts (**Render**, **Koyeb**, **Railway**) stay healthy with zero port timeouts.

---

## Step 1: Get Your Telegram `BOT_TOKEN`

1. Open Telegram and message **`@BotFather`** (https://t.me/BotFather).
2. Send `/newbot` and follow the prompts to set a display name and username (must end with `bot`).
3. Copy the **HTTP API Token** (`1234567890:ABCdef...`).

---

## Option 1: Cloud Deploy (Railway / Render / Koyeb)

### Railway (`railway.app`)
1. Push this repository to GitHub.
2. In **Railway**, click **New Project** -> **Deploy from GitHub repo** and select your repository.
3. Add `BOT_TOKEN` in the **Variables** tab. Railway auto-detects `railway.json` and `Dockerfile`.

### Render Free Tier (`render.com`)
1. Click **New +** -> **Web Service** and connect your GitHub repository.
2. Set **Runtime:** `Python 3`, **Build Command:** `pip install --no-cache-dir -r requirements.txt`, **Start Command:** `python bot.py`, **Health Check Path:** `/health`.
3. Add `BOT_TOKEN` under **Environment Variables** and click **Deploy Web Service**.

---

## Option 2: Debian 13 VPS Hosting (24/7 with `systemd`)

Complete guide to deploy and run the HC-Repack Telegram Bot 24/7 on a Debian 13 VPS.

### 1. System Requirements

- Debian 13 VPS
- SSH access
- GitHub repository access
- Telegram Bot Token from [@BotFather](https://t.me/BotFather)

Update the system:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl ca-certificates build-essential python3-full
```

### 2. Install `uv`

Install `uv` using its official installer:

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

Load `uv`:

```bash
source ~/.local/bin/env
```

Verify:

```bash
uv --version
```

### 3. Install Python 3.11.9

```bash
uv python install 3.11.9
```

Verify:

```bash
uv python find 3.11.9
```

### 4. Clone the Repository

```bash
cd ~
git clone https://github.com/aiorbd-video/HC-Repack.git
```

Enter the Telegram bot directory:

```bash
cd ~/HC-Repack/telegram-bot
```

### 5. Create Python Virtual Environment

Create a dedicated Python 3.11.9 environment:

```bash
uv venv --python 3.11.9 venv311
```

Install dependencies:

```bash
uv pip install --python venv311/bin/python -r requirements.txt
```

Verify Python:

```bash
./venv311/bin/python --version
```

Expected output:

```text
Python 3.11.9
```

### 6. Configure Environment Variables

Create the `.env` file:

```bash
nano .env
```

Add:

```env
BOT_TOKEN=YOUR_TELEGRAM_BOT_TOKEN

MAX_FILE_MB=10
SESSION_TTL_SECONDS=300
ADMIN_IDS=
FORCE_SUB_CHANNEL=

ENABLE_HEALTH_SERVER=true
PORT=8080
```

Replace `YOUR_TELEGRAM_BOT_TOKEN` with your actual token from BotFather.

Save the file and restrict access:

```bash
chmod 600 .env
```

**Security:**
- Never commit `.env` to GitHub.
- Never share your Telegram Bot Token.
- Keep `CORE_SECRET_KEY` empty when using the default prebuilt `hc_core.pak`, unless you switch to encrypted mode.

### 7. Test the Bot

Run the bot manually:

```bash
./venv311/bin/python bot.py
```

If the bot starts successfully, stop it with `CTRL+C`.

### 8. Create `systemd` Service

Create the service file:

```bash
sudo nano /etc/systemd/system/hc-repack-bot.service
```

Add:

```ini
[Unit]
Description=HC Repack Telegram Bot
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=admin
WorkingDirectory=/home/admin/HC-Repack/telegram-bot
EnvironmentFile=/home/admin/HC-Repack/telegram-bot/.env
ExecStart=/home/admin/HC-Repack/telegram-bot/venv311/bin/python bot.py
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

> **Note:** Replace `/home/admin` and `User=admin` with your actual Linux user and home directory if different.

### 9. Enable and Start the Bot

Reload systemd:

```bash
sudo systemctl daemon-reload
```

Enable automatic startup:

```bash
sudo systemctl enable hc-repack-bot
```

Start the bot:

```bash
sudo systemctl start hc-repack-bot
```

Check status:

```bash
sudo systemctl status hc-repack-bot --no-pager
```

Expected:

```text
Active: active (running)
```

Your bot is now running 24/7.

### 10. Useful `systemd` Commands

| Action | Command |
| :--- | :--- |
| Start | `sudo systemctl start hc-repack-bot` |
| Stop | `sudo systemctl stop hc-repack-bot` |
| Restart | `sudo systemctl restart hc-repack-bot` |
| Status | `sudo systemctl status hc-repack-bot` |
| Enable startup | `sudo systemctl enable hc-repack-bot` |
| Disable startup | `sudo systemctl disable hc-repack-bot` |

View the latest logs:

```bash
sudo journalctl -u hc-repack-bot -n 50 --no-pager
```

Follow live logs:

```bash
sudo journalctl -u hc-repack-bot -f
```

### 11. Manual GitHub Update

Whenever you push new code to the GitHub `main` branch, run these commands on your VPS:

```bash
cd ~/HC-Repack
git pull --ff-only origin main
```

Update dependencies:

```bash
cd ~/HC-Repack/telegram-bot
~/.local/bin/uv pip install --python venv311/bin/python -r requirements.txt
```

Restart the bot:

```bash
sudo systemctl restart hc-repack-bot
```

Verify deployment:

```bash
sudo systemctl status hc-repack-bot --no-pager
```

> **Note:** If Git reports a merge conflict or local changes, resolve them before proceeding. Keep `.env` and `venv311` out of GitHub.

### 12. Troubleshooting

#### Python Version Error

If you see an error like `hc_core.pak requires Python 3.11`, verify your virtual environment:

```bash
./venv311/bin/python --version
```

Ensure `systemd` uses:

```ini
ExecStart=/home/admin/HC-Repack/telegram-bot/venv311/bin/python bot.py
```

#### Missing Dependencies

Run:

```bash
~/.local/bin/uv pip install --python venv311/bin/python -r requirements.txt
```

#### Bot Not Starting

Check logs:

```bash
sudo journalctl -u hc-repack-bot -n 100 --no-pager
```

Restart the bot:

```bash
sudo systemctl restart hc-repack-bot
```

---

## Deployment Complete

- **Runtime:** Python 3.11.9
- **Process Manager:** `systemd`
- **Entry Point:** `bot.py`
- **Environment:** `.env`
- **Deployment:** Manual Git Pull + Restart
- **Repository:** https://github.com/aiorbd-video/HC-Repack
