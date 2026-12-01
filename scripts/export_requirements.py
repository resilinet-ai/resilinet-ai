"""Regenerate the images' requirements files from uv.lock (B-40: NFR-SEC-3).

    python scripts/export_requirements.py          # rewrite them
    python scripts/export_requirements.py --check  # exit 1 if any is out of date

Each Python image installs an export of ``uv.lock`` with ``--require-hashes``. The
exports are committed so a review sees every pinned change, and the lock-sync tests
fail when they lag the lock. Dependabot changes ``uv.lock`` only, so the
``dependabot-exports`` workflow runs this on its pull requests (decision
DEP-EXPORTS). The commands are the ones each file names in its header; a test keeps
the two in step. ``deploy/build-requirements.txt`` is not an export of the lock and
is not touched. The ruff pre-commit hook's ``rev`` in ``.pre-commit-config.yaml`` is
also a copy of the lock (the locked ruff version, which a test checks), so it is set
here too. Exit 0 on success, 1 if ``--check`` finds a stale file, 2 on error.
"""

from __future__ import annotations

import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# (file, the `uv export` arguments its header names, without -o)
EXPORTS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("deploy/rai/requirements.txt", ("--package", "resilinet-ai", "--no-dev")),
    (
        "sandboxbank/requirements.txt",
        ("--package", "rai-sandboxbank", "--extra", "model", "--no-dev"),
    ),
    ("chaos_agent/requirements.txt", ("--package", "rai-chaos-agent", "--no-dev")),
)
# --frozen: export what the lock says; never re-resolve or rewrite uv.lock.
COMMON = ("--no-emit-workspace", "--format", "requirements.txt", "--frozen")


def command(path: str, args: tuple[str, ...]) -> list[str]:
    """The command as the file's header names it."""
    return ["uv", "export", *args, *COMMON, "-o", path]


PRE_COMMIT = ".pre-commit-config.yaml"
RUFF_REV = re.compile(r"(ruff-pre-commit\s+rev:\s*v)([0-9][0-9A-Za-z.]*)")


def ruff_pin(config: str, lock: str) -> str:
    """The pre-commit config with the ruff hook's rev set to the locked ruff version."""
    found = re.search(r'\[\[package\]\]\s*name = "ruff"\s*version = "([^"]+)"', lock)
    if found is None:
        raise ValueError("uv.lock has no ruff")
    version = found.group(1)
    updated, count = RUFF_REV.subn(lambda m: m.group(1) + version, config)
    if count != 1:
        raise ValueError(f"{PRE_COMMIT} must pin ruff-pre-commit exactly once")
    return updated


def main(argv: list[str]) -> int:
    check = argv == ["--check"]
    if argv and not check:
        print(__doc__.strip().splitlines()[2], file=sys.stderr)
        return 2
    uv = shutil.which("uv")
    if uv is None:
        print("uv is not on PATH", file=sys.stderr)
        return 2
    stale = []
    for path, args in EXPORTS:
        target = ROOT / path
        before = target.read_bytes() if target.exists() else b""
        run = [uv, *command(path, args)[1:], "--quiet"]
        with tempfile.TemporaryDirectory() as scratch:
            if check:  # write elsewhere, so --check never changes the tree
                run[run.index("-o") + 1] = str(Path(scratch) / "requirements.txt")
            result = subprocess.run(run, cwd=ROOT, capture_output=True, text=True, check=False)  # noqa: S603
            if result.returncode != 0:
                print(f"{path}: uv export failed\n{result.stderr}", file=sys.stderr)
                return 2
            written = Path(run[run.index("-o") + 1])
            after = (written if check else target).read_bytes()
        if _body(after) != _body(before):
            stale.append(path)
    config = (ROOT / PRE_COMMIT).read_text(encoding="utf-8")
    try:
        pinned = ruff_pin(config, (ROOT / "uv.lock").read_text(encoding="utf-8"))
    except ValueError as error:
        print(error, file=sys.stderr)
        return 2
    if pinned != config:
        if not check:
            (ROOT / PRE_COMMIT).write_text(pinned, encoding="utf-8", newline="\n")
        stale.append(PRE_COMMIT)
    for path in stale:
        print(f"{path}: {'out of date' if check else 'regenerated'}")
    return 1 if check and stale else 0


def _body(text: bytes) -> bytes:
    """The pins, without the header (which names the output path, so differs under --check)."""
    return b"\n".join(line for line in text.splitlines() if not line.startswith(b"#"))


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
