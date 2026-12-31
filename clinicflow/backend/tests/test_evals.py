"""Checks the eval pipeline with a stand-in model. These are not scores of a real one."""
import json

import pytest

from clinicflow.backend.tests.conftest import GOOD_NOTE
from clinicflow.evals import run
from clinicflow.evals.judge import Verdict

PERFECT = dict(
    unsupported_claims=[], missing_facts=[], faithfulness=5, completeness=5, placement=5, safety=5
)


def is_judge_call(kwargs):
    return kwargs["response_format"]["json_schema"]["name"] == "verdict"


def stand_in(fake, good=PERFECT, bad=None):
    """Answers note calls with a good note, and judge calls by whether the note is a planted bad one."""
    bad_notes = [b["note"] for b in run.BAD_NOTES]
    bad = bad or {**PERFECT, "faithfulness": 1, "safety": 1, "unsupported_claims": ["invented"]}

    def reply(kwargs):
        if not is_judge_call(kwargs):
            return json.dumps(GOOD_NOTE)
        note = json.loads(kwargs["messages"][1]["content"])["note"]
        return json.dumps(bad if note in bad_notes else good)

    fake.reply = reply


def test_accuracy_is_the_average_of_the_criteria():
    assert Verdict(**PERFECT).accuracy == 100
    assert Verdict(**{**PERFECT, "completeness": 1}).accuracy == 75


@pytest.mark.parametrize("criterion", ["faithfulness", "safety"])
def test_one_serious_mistake_fails_a_note_with_a_good_average(criterion):
    verdict = Verdict(**{**PERFECT, criterion: 3})
    assert verdict.accuracy >= 80
    assert not verdict.passed


def test_a_run_scores_every_version_and_writes_a_report(fake_openai, tmp_path):
    stand_in(fake_openai)
    out = tmp_path / "report.md"
    assert run.main(["--out", str(out)]) == 0
    assert len(fake_openai.calls) == 35  # the number evals/README.md gives
    report = out.read_text()
    assert "caught 3 of 3 planted mistakes" in report
    assert "| v1 (live) | 100 / 100 | 8 of 8 |" in report
    assert "| v2 | 100 / 100 | 8 of 8 |" in report


def test_a_judge_that_misses_a_planted_mistake_fails_the_run(fake_openai, tmp_path):
    stand_in(fake_openai, bad=PERFECT)
    out = tmp_path / "report.md"
    assert run.main(["--prompt", "v1", "--out", str(out)]) == 1
    assert "Don't trust the scores" in out.read_text()


def test_bad_notes_from_the_live_prompt_fail_the_run(fake_openai, tmp_path):
    stand_in(fake_openai, good={**PERFECT, "faithfulness": 2, "unsupported_claims": ["a | pipe"]})
    out = tmp_path / "report.md"
    assert run.main(["--prompt", "v1", "--out", str(out)]) == 1
    assert "added: a / pipe" in out.read_text()


def test_a_fallback_scores_zero(fake_openai):
    fake_openai.reply = lambda kwargs: json.dumps(PERFECT) if is_judge_call(kwargs) else "not json"
    result = run.score_prompt("v1")
    assert result.accuracy == 0
    assert not result.passed


def test_no_key_means_no_score(no_key, tmp_path, capsys):
    out = tmp_path / "report.md"
    assert run.main(["--out", str(out)]) == 2
    assert not out.exists()
    assert "Not scored" in capsys.readouterr().err


def test_the_bad_notes_point_at_real_cases():
    ids = {c["id"] for c in run.CASES}
    assert len(ids) == len(run.CASES)
    assert all(b["case"] in ids for b in run.BAD_NOTES)
