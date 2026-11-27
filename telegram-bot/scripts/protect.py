"""
Source Protection & Pre-Push GitHub Safety Builder.

Usage:
  python scripts/protect.py --mode pak       # Build cross-Python-version protected package (protected_core/hc_core.pak)
  python scripts/protect.py --mode encrypt   # AES-256-GCM encrypt core -> protected_core/hc_core.enc (needs CORE_SECRET_KEY)
  python scripts/protect.py --mode cython    # Compile core -> native stripped C binary (.so/.pyd)
  python scripts/protect.py --audit          # Verify private_src/ and .env are NOT tracked by git
"""

import argparse
import ast
import hashlib
import hmac
import os
import secrets
import shutil
import subprocess
import sys
import zlib
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
PRIVATE_CORE = BASE_DIR / "private_src" / "hc_core.py"
OUT_DIR = BASE_DIR / "protected_core"

_PAK_SEED_A = b"hcrypt-tg-pak-v1"
_PAK_SEED_B = bytes.fromhex("7a91c4e820f35b19d6084e2a9c71b30f")


def _ensure_private_core() -> None:
    if not PRIVATE_CORE.exists():
        raise FileNotFoundError(
            f"Missing raw source file: {PRIVATE_CORE}\n"
            "Place your private hc_core.py inside private_src/ before building."
        )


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


def _strip_docstrings(tree: ast.AST) -> ast.AST:
    for node in ast.walk(tree):
        if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
            if (
                node.body
                and isinstance(node.body[0], ast.Expr)
                and isinstance(node.body[0].value, ast.Constant)
                and isinstance(node.body[0].value.value, str)
            ):
                node.body = node.body[1:] or [ast.Pass()]
    return tree


def build_pak(source_path: Path = PRIVATE_CORE) -> None:
    """
    Strips comments & docstrings via AST, compresses with zlib,
    and encrypts + HMAC-authenticates into protected_core/hc_core.pak (HCPAK2).
    Works across all Python 3.9–3.14+ runtimes (including Python 3.13) with ONLY BOT_TOKEN.
    """
    if not source_path.exists():
        raise FileNotFoundError(f"Missing source file: {source_path}")
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "__init__.py").write_text("# Protected artifacts\n", encoding="utf-8")

    source_text = source_path.read_text(encoding="utf-8")
    tree = _strip_docstrings(ast.parse(source_text))
    stripped_source = ast.unparse(tree)
    compressed = zlib.compress(stripped_source.encode("utf-8"), level=9)

    nonce = secrets.token_bytes(16)
    master = hashlib.sha256(_PAK_SEED_A + _PAK_SEED_B).digest()
    enc_key = hashlib.sha256(b"enc|" + master + nonce).digest()
    mac_key = hashlib.sha256(b"mac|" + master + nonce).digest()

    ciphertext = _keystream_xor(compressed, enc_key, nonce)
    header = b"HCPAK2" + b"any\x00\x00\x00" + nonce
    tag = hmac.new(mac_key, header + ciphertext, hashlib.sha256).digest()

    out_file = OUT_DIR / "hc_core.pak"
    out_file.write_bytes(header + tag + ciphertext)
    print(f"[OK] Cross-version HCPAK2 written to: {out_file.relative_to(BASE_DIR)} ({out_file.stat().st_size} bytes)")


def build_encrypted() -> None:
    _ensure_private_core()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "__init__.py").write_text("# Protected artifacts\n", encoding="utf-8")

    secret = os.getenv("CORE_SECRET_KEY", "").strip()
    generated_new = False
    if not secret:
        secret = secrets.token_urlsafe(36)
        generated_new = True

    key = hashlib.sha256(f"hc-core-v1|{secret}".encode("utf-8")).digest()
    raw_bytes = PRIVATE_CORE.read_bytes()
    compressed = zlib.compress(raw_bytes, level=9)
    nonce = secrets.token_bytes(12)

    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        ct_and_tag = AESGCM(key).encrypt(nonce, compressed, b"hc_core_module_v1")
        ciphertext, tag = ct_and_tag[:-16], ct_and_tag[-16:]
    except ImportError:
        from Crypto.Cipher import AES  # type: ignore
        cipher = AES.new(key, AES.MODE_GCM, nonce=nonce)
        cipher.update(b"hc_core_module_v1")
        ciphertext, tag = cipher.encrypt_and_digest(compressed)

    out_file = OUT_DIR / "hc_core.enc"
    out_file.write_bytes(b"HCENC1" + nonce + tag + ciphertext)

    print(f"[OK] Encrypted bundle written to: {out_file.relative_to(BASE_DIR)}")
    if generated_new:
        print("\n[IMPORTANT] Add this secret key to your .env (DO NOT commit .env to GitHub!):")
        print(f"CORE_SECRET_KEY={secret}\n")
    else:
        print("[OK] Encrypted using CORE_SECRET_KEY from environment.")


def build_cython() -> None:
    _ensure_private_core()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "__init__.py").write_text("# Protected artifacts\n", encoding="utf-8")

    build_tmp = BASE_DIR / ".cython_build_tmp"
    build_tmp.mkdir(parents=True, exist_ok=True)

    setup_code = f"""
from setuptools import setup, Extension
from Cython.Build import cythonize

ext = Extension(
    name="hc_core",
    sources=[{repr(str(PRIVATE_CORE))}],
)

setup(
    name="hc_core",
    ext_modules=cythonize(
        [ext],
        compiler_directives={{
            "language_level": "3",
            "binding": False,
            "embedsignature": False,
            "linetrace": False,
        }},
    ),
)
"""
    setup_file = build_tmp / "setup.py"
    setup_file.write_text(setup_code, encoding="utf-8")

    try:
        subprocess.run(
            [
                sys.executable,
                str(setup_file),
                "build_ext",
                "--inplace",
                "--build-lib",
                str(OUT_DIR),
                "--build-temp",
                str(build_tmp / "obj"),
            ],
            check=True,
        )
    finally:
        c_file = PRIVATE_CORE.with_suffix(".c")
        if c_file.exists():
            c_file.unlink()
        shutil.rmtree(build_tmp, ignore_errors=True)

    strip_bin = shutil.which("strip")
    for so_file in OUT_DIR.glob("hc_core*.so"):
        if strip_bin:
            subprocess.run([strip_bin, "--strip-unneeded", str(so_file)], check=False)
        print(f"[OK] Compiled native binary: {so_file.relative_to(BASE_DIR)}")


def audit_git_safety() -> None:
    git_dir = BASE_DIR / ".git"
    if not git_dir.exists():
        print("[INFO] No .git repository initialized in this directory yet.")
        print("       Make sure .gitignore is in place before running `git init` and `git add`.")
        return

    res = subprocess.run(
        ["git", "ls-files"],
        cwd=str(BASE_DIR),
        capture_output=True,
        text=True,
        check=True,
    )
    tracked = res.stdout.splitlines()
    danger = [
        path
        for path in tracked
        if path.startswith("private_src/") or path == ".env" or path.endswith(".c")
    ]
    if danger:
        print("[DANGER] Sensitive files are tracked by Git! Unstage them immediately:")
        for item in danger:
            print(f"  git rm --cached {item}")
        sys.exit(1)
    print("[SAFE] No raw source (private_src/) or .env files are tracked by Git.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Protect HCrypt Telegram bot source code.")
    parser.add_argument(
        "--mode",
        choices=["pak", "encrypt", "cython", "both"],
        help="Protection strategy to build into protected_core/",
    )
    parser.add_argument(
        "--source",
        help="Optional custom source .py path for --mode pak",
    )
    parser.add_argument(
        "--audit",
        action="store_true",
        help="Check that private_src/ and .env are not tracked by Git",
    )
    args = parser.parse_args()

    if args.mode == "pak":
        build_pak(Path(args.source) if args.source else PRIVATE_CORE)
    if args.mode in ("encrypt", "both"):
        build_encrypted()
    if args.mode in ("cython", "both"):
        build_cython()
    if args.audit or not args.mode:
        audit_git_safety()


if __name__ == "__main__":
    main()
