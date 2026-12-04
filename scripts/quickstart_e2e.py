"""Walk docs/quickstart.md end to end, as a new user would (FR-14.1).

    make quickstart-e2e        # or: uv run python scripts/quickstart_e2e.py

The acceptance of FR-14.1 is that a new user reaches a first evidence bundle from the
docs alone. So this runs the quick-start's own ``bash`` blocks, read from the page, in
order: in a fresh clone of the commit under test, in a shell that keeps its exports and
its folder from block to block, the way one terminal does. The steps a reader does by
hand are done here as the page says: ``.env`` gets the printed JWT secret and a new
password in place of every ``change-me-locally``; the API and the worker, each in "its
own terminal", run in the background. A block must exit 0 and print what the page says
it prints (``STEPS``); every bundle must pass ``rai verify``.

``STEPS`` names every block of the page, in order (a unit test checks it), so a new or
changed block fails CI until this walk knows what to do with it.

Needs bash, Docker with Compose, uv and port 55431 free. Compose runs as the project
``rai-quickstart``, so the page's own ``down -v`` never touches another stack's volumes.
Synthetic data only.
"""

from __future__ import annotations

import os
import re
import secrets
import signal
import subprocess
import sys
import tempfile
import time
import urllib.request
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOC = Path("docs") / "quickstart.md"
API = "http://127.0.0.1:8000"
PROJECT = "rai-quickstart"
# A reader's shell has none of these; the runner's (CI's) must not leak into the walk.
FOREIGN = ("RAI_", "LEDGER_", "ANALYTICS_", "SANDBOXBANK_", "ETL_", "VIRTUAL_ENV")


@dataclass(frozen=True)
class Step:
    starts: str  # the block's first line begins with this
    how: str  # run | loose (no set -e) | clone | configure | background | skip | cleanup
    expect: tuple[str, ...] = ()  # printed by the block, as the page says
    why: str = ""  # for skip


STEPS: tuple[Step, ...] = (
    Step("git clone https://github.com/resilinet-ai/resilinet-ai.git", "clone"),
    Step("make demo", "run"),
    # A failing validation exits 1 and the loop goes on, as in a reader's shell.
    Step("rm -f .rai/history.sqlite", "loose", ("B000000: exit code 0", "B000001: exit code 1")),
    Step("cp .env.example .env", "configure"),
    Step("docker compose --profile core up -d --wait rai-db", "run"),
    Step("uv run --env-file .env rai serve", "background"),
    Step("uv run python -m scripts.quickstart data .rai/quickstart", "background"),
    Step(
        "uv run --env-file .env python -m scripts.quickstart seed",
        "run",
        ("Project 'Quick start' created",),
    ),
    Step(
        "uv run --env-file .env python -m scripts.quickstart evidence",
        "run",
        ("clean   pass", "resent  fail", "VERIFIED rai-evidence-"),
    ),
    Step("cd web", "skip", why="the dashboard: the web tests cover it, and the bundle is reached"),
    Step("docker compose --profile core down -v", "cleanup"),
)


def git(*args: str) -> str:
    done = subprocess.run(["git", *args], cwd=ROOT, check=True,  # noqa: S603, S607 - git on PATH
                          capture_output=True, text=True)  # fmt: skip
    return done.stdout.strip()


def blocks(text: str) -> list[str]:
    """The page's ``bash`` blocks, in order."""
    return [m.group(1) for m in re.finditer(r"^```bash\n(.*?)^```$", text, re.M | re.S)]


def matched(text: str) -> list[tuple[Step, str]]:
    found = blocks(text)
    firsts = [block.splitlines()[0] for block in found]
    if len(found) != len(STEPS) or not all(
        first.startswith(step.starts) for step, first in zip(STEPS, firsts, strict=True)
    ):
        raise SystemExit(f"{DOC} has these blocks; update STEPS to match:\n" + "\n".join(firsts))
    return list(zip(STEPS, found, strict=True))


class Shell:
    """One terminal: its environment and folder carry over from block to block."""

    def __init__(self, cwd: Path, env: dict[str, str], scratch: Path) -> None:
        self.cwd, self.env, self.scratch = cwd, env, scratch
        self.background: list[subprocess.Popen[bytes]] = []

    def run(self, block: str, *, strict: bool = True) -> str:
        state = self.scratch / "state"
        script = (
            ("set -eo pipefail\n" if strict else "")
            + block
            + (
                f'\nenv -0 > "{(state.with_suffix(".env")).as_posix()}"'
                f'\npwd > "{(state.with_suffix(".pwd")).as_posix()}"\n'
            )
        )
        done = subprocess.run(  # noqa: S603 - the page's own commands, in a scratch clone
            ["bash", "-c", script],  # noqa: S607 - bash on PATH, as for the reader
            cwd=self.cwd, env=self.env, capture_output=True, text=True, timeout=1800, check=False,
        )  # fmt: skip
        sys.stdout.write(done.stdout + done.stderr)
        if done.returncode:
            raise SystemExit(f"this block exited {done.returncode}:\n{block}")
        pairs = state.with_suffix(".env").read_text(encoding="utf-8").split("\0")
        self.env = dict(pair.split("=", 1) for pair in pairs if "=" in pair)
        self.cwd = Path(state.with_suffix(".pwd").read_text(encoding="utf-8").strip())
        return done.stdout + done.stderr

    def start(self, block: str, log: Path) -> None:
        with log.open("wb") as out:
            self.background.append(subprocess.Popen(  # noqa: S603 - as run()
                ["bash", "-c", block],  # noqa: S607 - as run()
                cwd=self.cwd, env=self.env, stdout=out, stderr=subprocess.STDOUT,
                start_new_session=True,
            ))  # fmt: skip

    def stop(self) -> None:
        if sys.platform == "win32":  # main() refuses it; this keeps mypy's view of Windows
            return
        for process in self.background:
            if process.poll() is None:
                os.killpg(process.pid, signal.SIGTERM)  # the whole terminal: uv and rai
                try:
                    process.wait(timeout=20)
                except subprocess.TimeoutExpired:
                    os.killpg(process.pid, signal.SIGKILL)


def configure(env_file: Path, printed: str) -> None:
    """What the page asks the reader to do to .env by hand."""
    jwt = printed.strip().splitlines()[-1]
    password = secrets.token_urlsafe(24)  # the same everywhere keeps every pair equal
    text = env_file.read_text(encoding="utf-8").replace("change-me-locally", password)
    text = re.sub(r"^RAI_JWT_SECRET=.*$", f"RAI_JWT_SECRET={jwt}", text, flags=re.M)
    env_file.write_text(text, encoding="utf-8")


def wait_for_api(within: float = 90) -> None:
    deadline = time.monotonic() + within
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(f"{API}/healthz", timeout=2) as reply:  # noqa: S310
                if reply.status == 200:
                    return
        except OSError:
            pass
        time.sleep(1)
    raise SystemExit(f"the API did not answer on {API} within {within:.0f} s")


def walk(scratch: Path) -> None:
    commit = git("rev-parse", "HEAD")
    env = {k: v for k, v in os.environ.items() if not k.startswith(FOREIGN)}
    env["COMPOSE_PROJECT_NAME"] = PROJECT
    shell = Shell(scratch, env, scratch)
    clone = scratch / "resilinet-ai"
    logs = scratch / "logs"
    logs.mkdir()
    steps: list[tuple[Step, str]] = []
    cleanup = ""
    try:
        for step, block in matched((ROOT / DOC).read_text(encoding="utf-8")):
            print(f"\n=== {step.how}: {step.starts}", flush=True)
            if step.how == "clone":  # the commit under test, not GitHub's main
                git("clone", "-q", "--no-checkout", str(ROOT), str(clone))
                git("-C", str(clone), "checkout", "-q", "--detach", commit)
                block = "\n".join(line for line in block.splitlines()
                                  if not line.startswith("git clone "))  # fmt: skip
            if step.how == "cleanup":
                cleanup = block
                continue
            if step.how == "skip":
                print(f"skipped: {step.why}")
                continue
            if step.how == "background":
                shell.start(block, logs / f"{len(shell.background)}.log")
                if "rai serve" in block:
                    wait_for_api()
                continue
            printed = shell.run(block, strict=step.how != "loose")
            if step.how == "configure":
                configure(shell.cwd / ".env", printed)
            missing = [text for text in step.expect if text not in printed]
            if missing:
                raise SystemExit(f"the page says this block prints {missing}; it did not")
            steps.append((step, block))
    except BaseException:
        for log in sorted(logs.glob("*.log")):
            print(f"\n--- {log.name} (last lines)\n" + "\n".join(
                log.read_text(encoding="utf-8", errors="replace").splitlines()[-40:]))  # fmt: skip
        raise
    finally:
        shell.stop()
        if cleanup and (clone / "compose.yaml").exists():
            print("\n=== cleanup", flush=True)
            shell.cwd = clone
            shell.run(cleanup, strict=False)
    print(f"\nThe quick-start reached its evidence bundles in {len(steps)} blocks run as written.")


def main() -> int:
    if os.name != "posix":
        print("needs a POSIX system (bash, process groups); CI runs it on Linux", file=sys.stderr)
        return 2
    with tempfile.TemporaryDirectory(prefix="rai-quickstart-") as scratch:
        walk(Path(scratch))
    return 0


if __name__ == "__main__":
    sys.exit(main())
