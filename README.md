# HC-Repack Telegram Bot

An async Python Telegram bot (`python-telegram-bot` v21+) for inspecting and decrypting **HTTP Custom (`.hc`)** and **NetMod (`.nm` / `nm-*://`)** configurations—supporting standard, Password-protected, HWID-locked, HWID + Password, V4, legacy `.hc` envelopes, plus NetMod SSH/VMess/VLESS/Trojan/DNS/SS/SSR/Xray JSON configs.

**Public GitHub Safe:**
- The core decryptor logic is pre-compiled into `telegram-bot/protected_core/hc_core.pak` (`HCPAK2`, cross-version Python 3.9–3.14+).
- Raw private source (`private_src/`) and `.env` secrets are excluded by `.gitignore`.

---

## Features

- **HTTP Custom (`.hc`) & NetMod (`.nm` / `nm-*://`) Decryption:** Send `.hc` or `.nm` files directly, or paste any NetMod URI (`nm-ssh://`, `nm-vmess://`, `nm-vless://`, `nm-trojan://`, `nm-dns://`, `nm-ss://`, `nm-ssr://`, `nm-xray-json://`).
- **Debian 13 VPS support** (and Docker / Railway / Render support)
- **Python 3.11.9 runtime** (`uv` virtual environment + `.python-version` / `runtime.txt`)
- **Protected Bytecode Package (`hc_core.pak`) support**
- **Secure environment variables using `.env`**
- **`systemd` service integration** with automatic restart on failure & automatic start after VPS reboot
- **Manual GitHub update and redeployment**
- **Built-in HTTP `/health` check server**

---

## Quick Cloud Deploy (Railway / Render)

> **Note:** If you connect the full repository, set **Root Directory** to `telegram-bot`. If you pushed only the contents of `telegram-bot/`, leave Root Directory empty.

- **Railway:** **New Project** -> **Deploy from GitHub repo** -> select repo -> add `BOT_TOKEN` in **Variables**.
- **Render (Free Web Service):** Runtime `Python 3`, Build `pip install --no-cache-dir -r requirements.txt`, Start `python bot.py`, Health Check Path `/health`, add `BOT_TOKEN` in **Environment Variables**.

---

## HC-Repack Telegram Bot — Debian 13 VPS Hosting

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

This project recommends Python 3.11.9 (matching `.python-version` and `runtime.txt`).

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

> **Note:** Using Python 3.11.9 (`venv311`) is recommended to match `runtime.txt` and `Dockerfile`. (The updated `HCPAK2` package in `protected_core/hc_core.pak` also works on Python 3.9–3.14+.)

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

Your HC-Repack Telegram Bot should now:
- Run continuously on Debian 13.
- Use Python 3.11.9.
- Restart automatically if the process crashes.
- Start automatically after VPS reboot.
- Support manual GitHub updates.

- **Runtime:** Python 3.11.9
- **Process Manager:** `systemd`
- **Entry Point:** `bot.py`
- **Environment:** `.env`
- **Deployment:** Manual Git Pull + Restart
- **Repository:** https://github.com/aiorbd-video/HC-Repack
