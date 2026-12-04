"""The quick-start walk (FR-14.1) knows every block of the page, in order."""

import pytest

from scripts.quickstart_e2e import DOC, ROOT, STEPS, blocks, matched

HOWS = {"run", "loose", "clone", "configure", "background", "skip", "cleanup"}


def test_the_walk_knows_every_block_of_the_quick_start() -> None:
    pairs = matched((ROOT / DOC).read_text(encoding="utf-8"))
    assert [step for step, _ in pairs] == list(STEPS)
    assert {step.how for step in STEPS} <= HOWS
    assert all(step.why for step in STEPS if step.how == "skip")


def test_the_walk_ends_at_a_verified_evidence_bundle() -> None:
    last_run = [step for step in STEPS if step.how == "run"][-1]
    assert "VERIFIED rai-evidence-" in last_run.expect


def test_a_new_or_changed_block_fails_until_the_walk_knows_it() -> None:
    page = (ROOT / DOC).read_text(encoding="utf-8")
    added = page + "\n```bash\nmake something-new\n```\n"
    with pytest.raises(SystemExit, match="update STEPS"):
        matched(added)
    assert len(blocks(added)) == len(STEPS) + 1
