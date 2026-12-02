"""Screenshot every screen of the web UI into docs/ui (FR-14.1).

    # build the UI on its demo API (web/src/demo.ts), in Docker like the other web checks
    docker run --rm -v "$PWD/web:/w" -v rai-web-nm:/w/node_modules -w /w node:24 \\
        npx vite build -c vite.shots.config.ts
    uv run python scripts/capture_ui.py

The demo API answers from the web tests' fixtures, so the pictures are reproducible
and need no server, database or data. This serves ``web/dist-shots`` on a loopback
port and takes each screen with a local headless Chrome or Edge (RAI_CHROME
overrides), in the default theme (Midnight). Writes ``docs/ui/<screen>.png``.
"""

from __future__ import annotations

import functools
import http.server
import importlib.util
import subprocess
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / "web" / "dist-shots"
OUT = ROOT / "docs" / "ui"
WIDTH = 1440
RUN = "0193a5b0-0000-7000-8000-000000000001"  # RUN in web/src/fake.ts

# (file, query, hash route, page height at 1440 px): raise a height if a shot is cut off.
SHOTS: tuple[tuple[str, str, str, int], ...] = (
    ("signin", "signin=1", "", 560),
    ("dashboard", "", "#/dashboard", 1500),
    ("runs", "", f"#/runs/{RUN}", 860),
    ("scenarios", "role=reviewer", "#/scenarios/s-1", 840),
    ("contracts", "", "#/contracts/a-1", 1440),
    ("approvals", "role=reviewer", "#/approvals/f-1", 1500),
    ("evidence", "", f"#/evidence/{RUN}", 760),
    ("environments", "role=admin", "#/environments/e-1", 1660),
    ("recovery", "", "#/recovery", 780),
    ("models", "", "#/models", 1160),
)


def browser() -> str:
    """The Chrome or Edge that export_design_pdfs.py finds (RAI_CHROME overrides)."""
    path = Path(__file__).resolve().parent / "export_design_pdfs.py"
    spec = importlib.util.spec_from_file_location("export_design_pdfs", path)
    if spec is None or spec.loader is None:
        raise SystemExit(f"cannot load {path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return str(module.browser())


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        pass


def main(argv: list[str]) -> int:
    only = set(argv)
    if not (BUILD / "shots.html").exists():
        print(f"{BUILD.relative_to(ROOT)} is missing: build it first (see this script's docstring)",
              file=sys.stderr)  # fmt: skip
        return 2
    chrome = browser()
    handler = functools.partial(_Quiet, directory=str(BUILD))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        port = server.server_address[1]
        OUT.mkdir(exist_ok=True)
        for name, query, route, height in SHOTS:
            if only and name not in only:
                continue
            target = OUT / f"{name}.png"
            url = f"http://127.0.0.1:{port}/shots.html?theme=midnight&{query}{route}"
            subprocess.run(  # noqa: S603 - a local browser on a loopback page
                [chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                 "--force-device-scale-factor=1", "--virtual-time-budget=5000",
                 f"--window-size={WIDTH},{height}", f"--screenshot={target}", url],
                check=True, capture_output=True, timeout=120,
            )  # fmt: skip
            print(f"wrote {target.relative_to(ROOT).as_posix()}")
        server.shutdown()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
