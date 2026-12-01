"""
HCrypt Telegram Bot — Clean, Modular Async Bot for HTTP Custom (.hc) & NetMod (.nm) Decryption.
"""

import asyncio
import html
import io
import json
import logging
import os
import threading
import time
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Dict, List, Optional, Tuple

from dotenv import load_dotenv
from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Update
from telegram.constants import ChatAction, ParseMode
from telegram.ext import (
    Application,
    CallbackQueryHandler,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)

from hc_loader import load_core

load_dotenv()

logging.basicConfig(
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    level=logging.INFO,
)
logger = logging.getLogger("hcrypt-bot")

BOT_TOKEN = os.getenv("BOT_TOKEN", "").strip()
MAX_FILE_MB = float(os.getenv("MAX_FILE_MB", "10"))
SESSION_TTL_SECONDS = int(os.getenv("SESSION_TTL_SECONDS", "300"))
FORCE_SUB_CHANNEL = os.getenv("FORCE_SUB_CHANNEL", "").strip()
ADMIN_IDS = {
    int(x.strip())
    for x in os.getenv("ADMIN_IDS", "").split(",")
    if x.strip().isdigit()
}

# Mandatory channels verified before any bot access is allowed
REQUIRED_CHANNELS = [
    {
        "chat_id": -1001974697895,
        "label": "@itsmeratul",
        "url": "https://t.me/itsmeratul",
    },
    {
        "chat_id": -1002087938711,
        "label": "@allonebd",
        "url": "https://t.me/allonebd",
    },
]

# Approval-required invite link shown to users without API membership verification
OPTIONAL_JOIN_LINKS = [
    {
        "label": "Join This",
        "url": "https://t.me/+QwwA4qmJlJA1ZTM1",
    },
]

CORE, PROTECTION_MODE = load_core()
START_TIME = time.time()


@dataclass
class PendingFileSession:
    file_bytes: bytes
    filename: str
    requirement: str  # 'password' | 'hwid' | 'hwid_password'
    created_at: float


PENDING_SESSIONS: Dict[int, PendingFileSession] = {}


def _cleanup_expired_sessions() -> None:
    now = time.time()
    expired = [
        uid
        for uid, sess in PENDING_SESSIONS.items()
        if now - sess.created_at > SESSION_TTL_SECONDS
    ]
    for uid in expired:
        PENDING_SESSIONS.pop(uid, None)


def _format_uptime(seconds: float) -> str:
    mins, secs = divmod(int(seconds), 60)
    hours, mins = divmod(mins, 60)
    days, hours = divmod(hours, 24)
    if days > 0:
        return f"{days}d {hours}h {mins}m"
    if hours > 0:
        return f"{hours}h {mins}m {secs}s"
    return f"{mins}m {secs}s"


def _get_verified_channels() -> List[dict]:
    channels = [dict(ch) for ch in REQUIRED_CHANNELS]
    if FORCE_SUB_CHANNEL:
        known_ids = {str(ch["chat_id"]) for ch in channels}
        known_labels = {ch["label"].lower() for ch in channels}
        if FORCE_SUB_CHANNEL not in known_ids and FORCE_SUB_CHANNEL.lower() not in known_labels:
            chat_id: object = (
                int(FORCE_SUB_CHANNEL)
                if FORCE_SUB_CHANNEL.lstrip("-").isdigit()
                else FORCE_SUB_CHANNEL
            )
            url = (
                f"https://t.me/{FORCE_SUB_CHANNEL.lstrip('@')}"
                if FORCE_SUB_CHANNEL.startswith("@")
                else None
            )
            channels.append({"chat_id": chat_id, "label": FORCE_SUB_CHANNEL, "url": url})
    return channels


async def _inspect_membership(
    user_id: int, context: ContextTypes.DEFAULT_TYPE
) -> Tuple[bool, List[Tuple[dict, bool]]]:
    statuses: List[Tuple[dict, bool]] = []
    all_joined = True
    for ch in _get_verified_channels():
        joined = False
        try:
            member = await context.bot.get_chat_member(
                chat_id=ch["chat_id"], user_id=user_id
            )
            status = str(member.status).lower()
            joined = status in ("member", "administrator", "creator", "owner") or (
                status == "restricted" and bool(getattr(member, "is_member", False))
            )
        except Exception as exc:
            logger.warning(
                "Channel membership check failed for %s (%s) user %s: %s",
                ch["label"],
                ch["chat_id"],
                user_id,
                exc,
            )
            joined = False

        if not joined:
            all_joined = False
        statuses.append((ch, joined))
    return all_joined, statuses


def _build_force_join_message(
    statuses: List[Tuple[dict, bool]],
) -> Tuple[str, InlineKeyboardMarkup]:
    status_lines = []
    join_row = []
    for ch, joined in statuses:
        mark = "✅ Joined" if joined else "❌ Not Joined"
        status_lines.append(f"• {html.escape(ch['label'])} — <b>{mark}</b>")
        if ch.get("url"):
            btn_prefix = "✅ " if joined else "Join "
            join_row.append(
                InlineKeyboardButton(f"{btn_prefix}{ch['label']}", url=ch["url"])
            )

    rows = []
    if join_row:
        rows.append(join_row)
    for extra in OPTIONAL_JOIN_LINKS:
        rows.append([InlineKeyboardButton(extra["label"], url=extra["url"])])
    rows.append([InlineKeyboardButton("I Joined — Verify Access", callback_data="verify_join")])

    text = (
        "<b>Channel Membership Required</b>\n\n"
        "You must join both required channels below to use this bot:\n"
        + "\n".join(status_lines)
        + "\n\nAfter joining, tap <b>I Joined — Verify Access</b>."
    )
    return text, InlineKeyboardMarkup(rows)


async def _check_channel_membership(update: Update, context: ContextTypes.DEFAULT_TYPE) -> bool:
    if not update.effective_user or not update.effective_message:
        return False

    all_joined, statuses = await _inspect_membership(update.effective_user.id, context)
    if all_joined:
        return True

    text, markup = _build_force_join_message(statuses)
    await update.effective_message.reply_text(
        text,
        parse_mode=ParseMode.HTML,
        reply_markup=markup,
        disable_web_page_preview=True,
    )
    return False


def _main_menu_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton("How to Use", callback_data="menu_help"),
                InlineKeyboardButton("Password / HWID Format", callback_data="menu_auth"),
            ],
            [
                InlineKeyboardButton("Bot Status", callback_data="menu_status"),
            ],
        ]
    )


def _cancel_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [[InlineKeyboardButton("Cancel Pending File", callback_data="cancel_pending")]]
    )


def _build_summary_header(result_data: dict, meta: Optional[dict], filename: str) -> str:
    lines = [f"<b>Decrypted:</b> <code>{html.escape(filename)}</code>"]

    if meta and meta.get("family") == "netmod":
        scheme = meta.get("scheme") or "nm-file"
        lines.append(
            f"<b>App:</b> NetMod (<code>.nm</code>) · scheme <code>{html.escape(str(scheme))}</code>"
        )
        if isinstance(result_data, dict):
            proto = result_data.get("protocol") or "-"
            host = result_data.get("host") or "-"
            port = result_data.get("port") or "-"
            if host != "-" or proto != "-":
                lines.append(
                    f"<b>Profile:</b> <code>{html.escape(str(proto))}</code> · "
                    f"<code>{html.escape(str(host))}:{html.escape(str(port))}</code>"
                )
            tag = result_data.get("tag")
            if tag:
                lines.append(f"<b>Tag:</b> <code>{html.escape(str(tag))}</code>")
        return "\n".join(lines)

    configs = result_data.get("config", []) if isinstance(result_data, dict) else []
    protections = result_data.get("protections", {}) if isinstance(result_data, dict) else {}

    if meta:
        lines.append(
            f"<b>Envelope:</b> {html.escape(str(meta.get('family', 'hc')))} · "
            f"schema {html.escape(str(meta.get('schema', '?')))} · "
            f"schedule <code>{html.escape(str(meta.get('key_schedule', '?')))}</code>"
        )

    if configs:
        first = configs[0]
        host = first.get("host") or first.get("server_address") or "-"
        port = first.get("port") or "-"
        proto = first.get("protocol") or "-"
        mode = first.get("mode") or first.get("connectionMode") or "-"
        lines.append(
            f"<b>Profile:</b> <code>{html.escape(str(proto))}</code> · "
            f"<code>{html.escape(str(host))}:{html.escape(str(port))}</code> · "
            f"mode <code>{html.escape(str(mode))}</code>"
        )
        if len(configs) > 1:
            lines.append(f"<b>Total Profiles:</b> {len(configs)}")

    if protections:
        active_locks = [k for k, v in protections.items() if v]
        if active_locks:
            lines.append(
                f"<b>Flags:</b> <code>{html.escape(', '.join(active_locks[:6]))}</code>"
            )

    return "\n".join(lines)


async def _deliver_result(
    message,
    filename: str,
    res: dict,
) -> None:
    data = res["data"]
    meta = res.get("meta")
    header = _build_summary_header(data, meta, filename)
    json_text = json.dumps(data, indent=2, ensure_ascii=False)

    if len(header) + len(json_text) < 3600:
        await message.reply_text(
            f"{header}\n\n<pre><code>{html.escape(json_text)}</code></pre>",
            parse_mode=ParseMode.HTML,
        )
        return

    out_name = f"{os.path.splitext(filename)[0]}_decrypted.json"
    buf = io.BytesIO(json_text.encode("utf-8"))
    buf.name = out_name
    await message.reply_document(
        document=buf,
        filename=out_name,
        caption=f"{header}\n\nOutput exceeded message limit; attached as JSON.",
        parse_mode=ParseMode.HTML,
    )


async def _send_welcome(message, user) -> None:
    name = html.escape(user.first_name) if user else "there"
    text = (
        f"Hello <b>{name}</b>!\n\n"
        "Send any HTTP Custom (<code>.hc</code>) or NetMod (<code>.nm</code>) file here, "
        "or paste a NetMod link (<code>nm-ssh://</code>, <code>nm-vmess://</code>, <code>nm-vless://</code>, etc.), "
        "and I will decrypt it for you.\n\n"
        "<b>Supported Formats:</b>\n"
        "• HTTP Custom <code>.hc</code> (Standard, V4, Legacy, Password, HWID, HWID + Password)\n"
        "• NetMod <code>.nm</code> files &amp; <code>nm-*://</code> URIs (SSH, VMess, VLESS, Trojan, DNS, SS/SSR, Xray JSON)\n\n"
        "For locked <code>.hc</code> files, you can also include <code>pass: yourpass</code> or <code>hwid: YOUR32HEX</code> in the file caption."
    )
    await message.reply_text(
        text, parse_mode=ParseMode.HTML, reply_markup=_main_menu_keyboard()
    )


async def _send_help(message) -> None:
    text = (
        "<b>How to Use</b>\n\n"
        "1. Send a <code>.hc</code> or <code>.nm</code> file directly to the bot.\n"
        "2. Or paste a NetMod URI directly in chat (e.g. <code>nm-vmess://...</code>, <code>nm-ssh://...</code>, <code>nm-vless://...</code>).\n"
        "3. If a <code>.hc</code> file needs a password or HWID, reply when prompted or add it in the file caption:\n"
        "   <code>pass: mypassword</code>\n"
        "   <code>hwid: 0123456789ABCDEF0123456789ABCDEF</code>\n"
        "   Or both on two lines:\n"
        "   <code>pass: mypassword\nhwid: 0123456789ABCDEF0123456789ABCDEF</code>\n\n"
        "<b>Commands</b>\n"
        "/start — Welcome screen\n"
        "/help — Usage guide\n"
        "/status — Runtime &amp; protection mode\n"
        "/cancel — Clear pending password/HWID prompt"
    )
    await message.reply_text(text, parse_mode=ParseMode.HTML)


async def _send_status(message) -> None:
    _cleanup_expired_sessions()
    uptime = _format_uptime(time.time() - START_TIME)
    text = (
        "<b>Bot Status</b>\n\n"
        f"• <b>State:</b> Running\n"
        f"• <b>Core Shield:</b> <code>{html.escape(PROTECTION_MODE)}</code>\n"
        f"• <b>Uptime:</b> <code>{uptime}</code>\n"
        f"• <b>Pending Prompts:</b> <code>{len(PENDING_SESSIONS)}</code>\n"
        f"• <b>Max File Size:</b> <code>{MAX_FILE_MB:g} MB</code>"
    )
    await message.reply_text(text, parse_mode=ParseMode.HTML)


async def start_cmd(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not await _check_channel_membership(update, context):
        return
    await _send_welcome(update.effective_message, update.effective_user)


async def help_cmd(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not await _check_channel_membership(update, context):
        return
    await _send_help(update.effective_message)


async def status_cmd(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not await _check_channel_membership(update, context):
        return
    await _send_status(update.effective_message)


async def cancel_cmd(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not await _check_channel_membership(update, context):
        return
    uid = update.effective_user.id if update.effective_user else 0
    removed = PENDING_SESSIONS.pop(uid, None)
    if removed:
        await update.effective_message.reply_text(
            f"Cancelled pending decryption for <code>{html.escape(removed.filename)}</code>.",
            parse_mode=ParseMode.HTML,
        )
    else:
        await update.effective_message.reply_text("No pending operation to cancel.")


async def callback_handler(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    if not query:
        return

    if query.data == "verify_join":
        all_joined, statuses = await _inspect_membership(query.from_user.id, context)
        if not all_joined:
            missing = [ch["label"] for ch, ok in statuses if not ok]
            await query.answer(
                f"Please join {', '.join(missing)} first!",
                show_alert=True,
            )
            text, markup = _build_force_join_message(statuses)
            try:
                await query.edit_message_text(
                    text,
                    parse_mode=ParseMode.HTML,
                    reply_markup=markup,
                    disable_web_page_preview=True,
                )
            except Exception:
                pass
            return

        await query.answer("Verified! Access unlocked.")
        try:
            await query.edit_message_text(
                "<b>Membership Verified!</b> You now have full access to the bot.",
                parse_mode=ParseMode.HTML,
            )
        except Exception:
            pass
        await _send_welcome(query.message, query.from_user)
        return

    await query.answer()

    if not await _check_channel_membership(update, context):
        return

    if query.data == "menu_help":
        await _send_help(query.message)
    elif query.data == "menu_auth":
        await query.message.reply_text(
            "<b>Credential Reply Formats</b>\n\n"
            "• Password only: reply with your password or <code>pass: secret</code>\n"
            "• HWID only: reply with your 32-char HWID or <code>hwid: XXXX...</code>\n"
            "• Both: send two lines:\n"
            "<pre>pass: secret\nhwid: 0123456789ABCDEF0123456789ABCDEF</pre>",
            parse_mode=ParseMode.HTML,
        )
    elif query.data == "menu_status":
        await _send_status(query.message)
    elif query.data == "cancel_pending":
        uid = query.from_user.id
        removed = PENDING_SESSIONS.pop(uid, None)
        if removed:
            await query.edit_message_text(
                f"Cancelled pending decryption for <code>{html.escape(removed.filename)}</code>.",
                parse_mode=ParseMode.HTML,
            )
        else:
            await query.edit_message_text("Session already expired or cleared.")


async def _process_decryption(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE,
    file_bytes: bytes,
    filename: str,
    auth_text: Optional[str] = None,
) -> None:
    uid = update.effective_user.id
    msg = update.effective_message

    await context.bot.send_chat_action(chat_id=msg.chat_id, action=ChatAction.TYPING)

    # Offload CPU-heavy decryption to worker thread
    res = await asyncio.to_thread(
        CORE.decrypt_structured, file_bytes, auth_text, None, filename
    )
    status = res["status"]

    if status == "ok":
        PENDING_SESSIONS.pop(uid, None)
        await _deliver_result(msg, filename, res)
        return

    if status == "password_required":
        PENDING_SESSIONS[uid] = PendingFileSession(
            file_bytes=file_bytes,
            filename=filename,
            requirement="password",
            created_at=time.time(),
        )
        await msg.reply_text(
            f"<b>Password Required</b> for <code>{html.escape(filename)}</code>\n\n"
            "Reply with the file password (or <code>pass: your_password</code>).",
            parse_mode=ParseMode.HTML,
            reply_markup=_cancel_keyboard(),
        )
        return

    if status == "hwid_required":
        PENDING_SESSIONS[uid] = PendingFileSession(
            file_bytes=file_bytes,
            filename=filename,
            requirement="hwid",
            created_at=time.time(),
        )
        await msg.reply_text(
            f"<b>HWID Required</b> for <code>{html.escape(filename)}</code>\n\n"
            "Reply with your 32-character HWID (or <code>hwid: ...</code>).",
            parse_mode=ParseMode.HTML,
            reply_markup=_cancel_keyboard(),
        )
        return

    if status == "hwid_password_required":
        PENDING_SESSIONS[uid] = PendingFileSession(
            file_bytes=file_bytes,
            filename=filename,
            requirement="hwid_password",
            created_at=time.time(),
        )
        await msg.reply_text(
            f"<b>HWID + Password Required</b> for <code>{html.escape(filename)}</code>\n\n"
            "Reply with both in this format:\n"
            "<pre>pass: your_password\nhwid: 0123456789ABCDEF0123456789ABCDEF</pre>",
            parse_mode=ParseMode.HTML,
            reply_markup=_cancel_keyboard(),
        )
        return

    if status == "auth_failed":
        await msg.reply_text(
            "Authentication failed: wrong Password or HWID. Try again or send /cancel.",
            reply_markup=_cancel_keyboard(),
        )
        return

    if status == "extra_protection":
        PENDING_SESSIONS.pop(uid, None)
        await msg.reply_text(
            "This file uses V4 Extra Protection (schema n13), which requires online device activation."
        )
        return

    PENDING_SESSIONS.pop(uid, None)
    await msg.reply_text(
        f"Could not decrypt <code>{html.escape(filename)}</code>.\n"
        f"{html.escape(res.get('message', 'Unsupported format.'))}",
        parse_mode=ParseMode.HTML,
    )


async def handle_document(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not await _check_channel_membership(update, context):
        return

    _cleanup_expired_sessions()
    doc = update.effective_message.document
    if not doc:
        return

    filename = doc.file_name or "config.hc"
    max_bytes = int(MAX_FILE_MB * 1024 * 1024)
    if doc.file_size and doc.file_size > max_bytes:
        await update.effective_message.reply_text(
            f"File is too large ({doc.file_size / (1024*1024):.1f} MB). Max allowed is {MAX_FILE_MB:g} MB."
        )
        return

    tg_file = await context.bot.get_file(doc.file_id)
    buf = io.BytesIO()
    await tg_file.download_to_memory(out=buf)
    file_bytes = buf.getvalue()

    caption = update.effective_message.caption
    await _process_decryption(update, context, file_bytes, filename, auth_text=caption)


async def handle_text(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not await _check_channel_membership(update, context):
        return

    _cleanup_expired_sessions()
    uid = update.effective_user.id if update.effective_user else 0
    text = (update.effective_message.text or "").strip()

    if text and getattr(CORE, "is_nm_text", lambda _t: False)(text):
        PENDING_SESSIONS.pop(uid, None)
        await _process_decryption(
            update, context, text.encode("utf-8"), "netmod_link.nm"
        )
        return

    session = PENDING_SESSIONS.get(uid)
    if not session:
        return

    await _process_decryption(
        update, context, session.file_bytes, session.filename, auth_text=text
    )


class _HealthHandler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        if self.path in ("/", "/health", "/healthz"):
            body = json.dumps({"status": "ok"}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format: str, *args) -> None:
        # Silence per-request healthcheck access logs
        return


def _start_health_server() -> None:
    enabled = os.getenv("ENABLE_HEALTH_SERVER", "true").strip().lower()
    if enabled not in ("1", "true", "yes") and not os.getenv("PORT"):
        return
    port = int(os.getenv("PORT", "8080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), _HealthHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    logger.info("Healthcheck HTTP server listening on 0.0.0.0:%d", port)


def main() -> None:
    if not BOT_TOKEN:
        raise RuntimeError("BOT_TOKEN is not set. Add it to your .env file or hosting Secrets.")

    _start_health_server()
    logger.info("Starting HCrypt Bot | Core mode: %s", PROTECTION_MODE)
    app = Application.builder().token(BOT_TOKEN).build()

    app.add_handler(CommandHandler("start", start_cmd))
    app.add_handler(CommandHandler("help", help_cmd))
    app.add_handler(CommandHandler("status", status_cmd))
    app.add_handler(CommandHandler("cancel", cancel_cmd))
    app.add_handler(CallbackQueryHandler(callback_handler))
    app.add_handler(MessageHandler(filters.Document.ALL, handle_document))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_text))

    app.run_polling(allowed_updates=Update.ALL_TYPES)


if __name__ == "__main__":
    main()

