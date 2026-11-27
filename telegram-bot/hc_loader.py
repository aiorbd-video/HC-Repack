"""
Protected Runtime Core Loader.

Priority order:
1. Compiled Cython native extension in protected_core/hc_core*.so (or .pyd)
2. AES-256-GCM encrypted payload in protected_core/hc_core.enc (if CORE_SECRET_KEY is set)
3. Pre-built protected package in protected_core/hc_core.pak (HCPAK2: works on Python 3.9–3.14+)
4. Local development fallback in private_src/hc_core.py (never pushed to GitHub)
"""

import hashlib
import hmac
import importlib.util
import marshal
import os
import sys
import types
import zlib
from pathlib import Path
from typing import Tuple

BASE_DIR = Path(__file__).resolve().parent

_PAK_SEED_A = b"hcrypt-tg-pak-v1"
_PAK_SEED_B = bytes.fromhex("7a91c4e820f35b19d6084e2a9c71b30f")


def _derive_aes_key(secret: str) -> bytes:
    return hashlib.sha256(f"hc-core-v1|{secret}".encode("utf-8")).digest()


def _decrypt_enc_payload(enc_bytes: bytes, secret: str) -> str:
    if not enc_bytes.startswith(b"HCENC1"):
        raise RuntimeError("Invalid encrypted core header (expected HCENC1).")
    if len(enc_bytes) < 6 + 12 + 16 + 1:
        raise RuntimeError("Encrypted core file is truncated or corrupted.")

    nonce = enc_bytes[6:18]
    tag = enc_bytes[18:34]
    ciphertext = enc_bytes[34:]
    key = _derive_aes_key(secret)

    plaintext: bytes
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        plaintext = AESGCM(key).decrypt(nonce, ciphertext + tag, b"hc_core_module_v1")
    except ImportError:
        from Crypto.Cipher import AES  # type: ignore
        cipher = AES.new(key, AES.MODE_GCM, nonce=nonce)
        cipher.update(b"hc_core_module_v1")
        plaintext = cipher.decrypt_and_verify(ciphertext, tag)

    return zlib.decompress(plaintext).decode("utf-8")


def _keystream_xor(data: bytes, key: bytes, nonce: bytes) -> bytes:
    out = bytearray(len(data))
    counter = 0
    pos = 0
    while pos < len(data):
        block = hashlib.sha256(key + nonce + counter.to_bytes(4, "big")).digest()
        chunk = data[pos : pos + len(block)]
        for i, b in enumerate(chunk):
            out[pos + i] = b ^ block[i]
        pos += len(chunk)
        counter += 1
    return bytes(out)


def _unpack_pak_code(pak_bytes: bytes):
    is_v2 = pak_bytes.startswith(b"HCPAK2")
    is_v1 = pak_bytes.startswith(b"HCPAK1")
    if not (is_v2 or is_v1) or len(pak_bytes) < 6 + 6 + 16 + 32 + 1:
        raise RuntimeError("Invalid protected package header (expected HCPAK2 or HCPAK1).")

    header = pak_bytes[: 6 + 6 + 16]
    py_ver = pak_bytes[6:12].rstrip(b"\x00").decode("ascii", errors="ignore")
    nonce = pak_bytes[12:28]
    tag = pak_bytes[28:60]
    ciphertext = pak_bytes[60:]

    master = hashlib.sha256(_PAK_SEED_A + _PAK_SEED_B).digest()
    enc_key = hashlib.sha256(b"enc|" + master + nonce).digest()
    mac_key = hashlib.sha256(b"mac|" + master + nonce).digest()

    expected_tag = hmac.new(mac_key, header + ciphertext, hashlib.sha256).digest()
    if not hmac.compare_digest(expected_tag, tag):
        raise RuntimeError("Protected package integrity verification failed.")

    compressed = _keystream_xor(ciphertext, enc_key, nonce)
    payload = zlib.decompress(compressed)

    if is_v2:
        source_text = payload.decode("utf-8")
        return compile(source_text, "<protected:hc_core>", "exec", optimize=2)

    current_ver = f"{sys.version_info.major}.{sys.version_info.minor}"
    if py_ver and py_ver != current_ver:
        raise RuntimeError(
            f"hc_core.pak (v1) requires Python {py_ver}, but runtime is Python {current_ver}. "
            "Rebuild with protect.py --mode pak (HCPAK2)."
        )
    return marshal.loads(payload)


def load_core() -> Tuple[types.ModuleType, str]:
    """
    Loads the decryptor module and returns (module, protection_mode_label).
    """
    protected_dir = BASE_DIR / "protected_core"

    # 1. Compiled Cython native binary (.so / .pyd)
    if protected_dir.exists():
        for ext in (".so", ".pyd"):
            candidates = list(protected_dir.glob(f"hc_core*{ext}"))
            if candidates:
                spec = importlib.util.spec_from_file_location("hc_core", str(candidates[0]))
                if spec and spec.loader:
                    module = importlib.util.module_from_spec(spec)
                    sys.modules["hc_core"] = module
                    spec.loader.exec_module(module)
                    return module, "Cython Native Binary (.so/.pyd)"

    # 2. AES-256-GCM encrypted module (when .enc + CORE_SECRET_KEY are provided)
    enc_path = protected_dir / "hc_core.enc"
    if enc_path.exists():
        secret = os.getenv("CORE_SECRET_KEY", "").strip()
        if secret:
            source_code = _decrypt_enc_payload(enc_path.read_bytes(), secret)
            module = types.ModuleType("hc_core")
            module.__file__ = "<protected:hc_core.enc>"
            sys.modules["hc_core"] = module
            exec(compile(source_code, "<protected:hc_core>", "exec"), module.__dict__)
            return module, "AES-256-GCM Encrypted Core"

    # 3. Pre-built protected package (cross-Python-version HCPAK2 or legacy HCPAK1)
    pak_path = protected_dir / "hc_core.pak"
    if pak_path.exists():
        code_obj = _unpack_pak_code(pak_path.read_bytes())
        module = types.ModuleType("hc_core")
        module.__file__ = "<protected:hc_core.pak>"
        sys.modules["hc_core"] = module
        exec(code_obj, module.__dict__)
        return module, "Protected Package (.pak)"

    # 4. Local dev fallback (private_src/ is gitignored)
    raw_path = BASE_DIR / "private_src" / "hc_core.py"
    if raw_path.exists():
        spec = importlib.util.spec_from_file_location("hc_core", str(raw_path))
        if spec and spec.loader:
            module = importlib.util.module_from_spec(spec)
            sys.modules["hc_core"] = module
            spec.loader.exec_module(module)
            return module, "Local Development Source (private_src)"

    raise RuntimeError(
        "No core engine found! Ensure protected_core/hc_core.pak exists or build with "
        "`python scripts/protect.py --mode pak`."
    )
