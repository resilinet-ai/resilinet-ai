"""The quick-start walk (FR-14.1) knows every block of the page, in order."""

import os
from pathlib import Path

import pytest

from scripts.quickstart_e2e import DOC, ROOT, STEPS, Shell, blocks, matched

HOWS = {"run", "loose", "clone", "configure", "background", "skip", "cleanup"}


def test_the_walk_knows_every_block_of_the_quick_start() -> None:
    pairs = matched((ROOT / DOC).read_text(encoding="utf-8"))
    assert [step for step, _ in pairs] == list(STEPS)
    assert {step.how for step in STEPS} <= HOWS
    assert all(step.why for step in STEPS if step.how == "skip")


def test_the_walk_ends_at_a_verified_evidence_bundle() -> None:
    last_run = [step for step in STEPS if step.how == "run"][-1]
    assert "VERIFIED rai-evidence-" in last_run.expect


@pytest.mark.skipif(os.name != "posix", reason="the walk runs on Linux and macOS only")
def test_the_shell_starts_in_its_folder_and_keeps_its_folder_and_exports(tmp_path: Path) -> None:
    shell = Shell(tmp_path, {"PATH": os.environ["PATH"]}, tmp_path)
    assert shell.run("pwd").strip() == str(tmp_path)
    shell.run("mkdir sub\ncd sub\nexport QUICKSTART_X=1")
    assert shell.cwd == tmp_path / "sub"
    assert shell.run('echo "$QUICKSTART_X $(pwd)"').strip() == f"1 {tmp_path / 'sub'}"


def test_a_new_or_changed_block_fails_until_the_walk_knows_it() -> None:
    page = (ROOT / DOC).read_text(encoding="utf-8")
    added = page + "\n```bash\nmake something-new\n```\n"
    with pytest.raises(SystemExit, match="update STEPS"):
        matched(added)
    assert len(blocks(added)) == len(STEPS) + 1
