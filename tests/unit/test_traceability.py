import csv
import re
from pathlib import Path

import pytest

from scripts.check_traceability import CSV_PATH, check_title, known_ids

ROOT = Path(__file__).resolve().parents[2]
PLAN = ROOT / "docs" / "design" / "rai-build-plan.md"
STATUSES = ("done", "in progress")
REQUIREMENT = re.compile(r"(?:FR-\d{2}\.\d|NFR-[A-Z]+-\d)")


@pytest.fixture(scope="module")
def ids() -> set[str]:
    return known_ids()


@pytest.fixture(scope="module")
def rows() -> list[dict[str, str]]:
    with CSV_PATH.open(newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


@pytest.fixture(scope="module")
def backlog() -> dict[str, tuple[set[str], str]]:
    """Build Plan section 4: item -> (requirements, status), B-26b under B-26."""
    section = PLAN.read_text(encoding="utf-8").split("## 4. Backlog", 1)[1].split("\n## ", 1)[0]
    items: dict[str, tuple[set[str], str]] = {}
    for line in section.splitlines():
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if len(cells) == 4 and cells[0].startswith("B-"):
            for item in cells[0].split(", "):
                items[item] = (set(REQUIREMENT.findall(cells[2])), cells[3])
    return items


def test_csv_lists_every_mvp_requirement(ids: set[str]) -> None:
    for required in ("FR-03.3", "FR-07.2", "FR-08.1", "FR-13.1", "NFR-SAF-1"):
        assert required in ids


def test_every_requirement_has_a_status_a_backlog_item_and_tests_that_exist(
    rows: list[dict[str, str]],
) -> None:
    for row in rows:
        assert row["status"] in STATUSES, row["id"]
        assert row["backlog"], f"{row['id']} names no backlog item"
        tests = [test.split("::")[0] for test in row["tests"].split(";") if test]
        assert tests, f"{row['id']} names no test"
        for test in tests:
            assert (ROOT / test).is_file(), f"{row['id']}: {test} does not exist"


def test_the_build_plan_backlog_is_the_matrix_read_in_reverse(
    rows: list[dict[str, str]], backlog: dict[str, tuple[set[str], str]]
) -> None:
    served: dict[str, set[str]] = {}
    for row in rows:
        for item in (b.removesuffix("b") for b in row["backlog"].split(";")):
            assert item in backlog, f"{row['id']}: {item} is not in the build plan"
            served.setdefault(item, set()).add(row["id"])
    for item, (requirements, _) in backlog.items():
        assert requirements == served.get(item, set()), item


def test_a_requirement_is_done_only_when_its_backlog_items_are(
    rows: list[dict[str, str]], backlog: dict[str, tuple[set[str], str]]
) -> None:
    for row in rows:
        items = (b.removesuffix("b") for b in row["backlog"].split(";"))
        if open_items := [item for item in items if backlog[item][1] != "Done"]:
            assert row["status"] == "in progress", f"{row['id']} is done but {open_items} are not"


def test_the_build_plan_says_what_each_unfinished_requirement_waits_for(
    rows: list[dict[str, str]],
) -> None:
    section = PLAN.read_text(encoding="utf-8").split("### Not done yet", 1)[1].split("\n#", 1)[0]
    bullets = [line for line in section.splitlines() if line.startswith("- **")]
    listed = {REQUIREMENT.findall(line)[0] for line in bullets}
    assert listed == {row["id"] for row in rows if row["status"] == "in progress"}


@pytest.mark.parametrize(
    ("title", "expected"),
    [
        ("feat(FR-03.3): detect duplicate keys across batches", True),
        ("fix(NFR-SAF-1): refuse unknown environments", True),
        ("docs: add ADR-011", True),
        ("chore: bump ruff", True),
        ("feat: add something untraced", False),
        ("feat(FR-99.9): not in the spec", False),
    ],
)
def test_check_title(title: str, expected: bool, ids: set[str]) -> None:
    ok, _ = check_title(title, ids)
    assert ok is expected
