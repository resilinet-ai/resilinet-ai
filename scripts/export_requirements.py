"""Regenerate the images' requirements files from uv.lock (B-40: NFR-SEC-3).

    python scripts/export_requirements.py          # rewrite them
    python scripts/export_requirements.py --check  # exit 1 if any is out of date

Each Python image installs an export of ``uv.lock`` with ``--require-hashes``. The
exports are committed so a review sees every pinned change, and the lock-sync tests
fail when they lag the lock. Dependabot changes ``uv.lock`` only, so the
``dependabot-exports`` workflow runs this on its pull requests (decision
DEP-EXPORTS). The commands are the ones each file names in its header; a test keeps
the two in step. ``deploy/build-requirements.txt`` is not an export of the lock and
is not touched. Exit 0 on success, 1 if ``--check`` finds a stale file, 2 on error.
"""

from __future__ import annotations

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
    for path in stale:
        print(f"{path}: {'out of date' if check else 'regenerated'}")
    return 1 if check and stale else 0


def _body(text: bytes) -> bytes:
    """The pins, without the header (which names the output path, so differs under --check)."""
    return b"\n".join(line for line in text.splitlines() if not line.startswith(b"#"))


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
