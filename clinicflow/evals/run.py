"""Score every prompt version with the judge and write a report.

    python -m clinicflow.evals.run                 # all prompt versions
    python -m clinicflow.evals.run --prompt v2     # one version

Needs OPENAI_API_KEY and spends money: 35 short model calls for two versions.
Exit code: 0 passed, 1 failed, 2 could not run.
"""
import argparse
import json
import os
import sys
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

from ..backend.schemas.visit import SoapNote
from ..backend.services.agents_service import (
    ACTIVE_PROMPT_VERSION,
    DEFAULT_VISIT_MODEL,
    PROMPTS,
    generate_visit_from_transcript,
)
from ..backend.services.openai_client import has_api_key
from .judge import CRITERIA, JUDGE_VERSION, Verdict, judge_model, judge_note

HERE = Path(__file__).parent
CASES: list[dict] = json.loads((HERE / "cases.json").read_text(encoding="utf-8"))
BAD_NOTES: list[dict] = json.loads((HERE / "bad_notes.json").read_text(encoding="utf-8"))


@dataclass
class PromptResult:
    version: str
    verdicts: dict[str, Verdict | None] = field(default_factory=dict)  # None = raw-transcript fallback

    @property
    def accuracy(self) -> float:
        # A fallback is not a SOAP note, so it counts as zero.
        return sum(v.accuracy if v else 0 for v in self.verdicts.values()) / len(self.verdicts)

    @property
    def passed_cases(self) -> int:
        return sum(1 for v in self.verdicts.values() if v and v.passed)

    @property
    def passed(self) -> bool:
        return self.passed_cases == len(self.verdicts)


def score_prompt(version: str) -> PromptResult:
    result = PromptResult(version)
    for number, case in enumerate(CASES, start=1):
        visit = generate_visit_from_transcript(case["transcript"], number, prompt_version=version)
        if visit.fallback:
            result.verdicts[case["id"]] = None
            continue
        note = SoapNote(**{key: getattr(visit, key) for key in SoapNote.model_fields})
        result.verdicts[case["id"]] = judge_note(case, note)
    return result


def check_judge() -> dict[str, bool]:
    """Give the judge notes with a planted mistake. A judge that passes one can't be trusted."""
    by_id = {case["id"]: case for case in CASES}
    return {
        bad["id"]: not judge_note(by_id[bad["case"]], SoapNote(**bad["note"])).passed
        for bad in BAD_NOTES
    }


def write_report(results: list[PromptResult], caught: dict[str, bool]) -> str:
    lines = [
        "# ClinicFlow eval report",
        "",
        f"- Date: {datetime.now(timezone.utc):%Y-%m-%d %H:%M} UTC",
        f"- Release or commit: {os.getenv('GITHUB_REF_NAME') or 'local'} {os.getenv('GITHUB_SHA', '')[:7]}".rstrip(),
        f"- Note model: {os.getenv('VISIT_MODEL', DEFAULT_VISIT_MODEL)}",
        f"- Judge: {judge_model()}, rubric {JUDGE_VERSION}",
        f"- Judge check: caught {sum(caught.values())} of {len(caught)} planted mistakes"
        + ("" if all(caught.values()) else ". **Don't trust the scores below.**"),
        "",
        "| Prompt | Clinical accuracy | Notes passed |",
        "|---|---|---|",
    ]
    for r in results:
        live = " (live)" if r.version == ACTIVE_PROMPT_VERSION else ""
        lines.append(f"| {r.version}{live} | {r.accuracy:.0f} / 100 | {r.passed_cases} of {len(r.verdicts)} |")
    for r in results:
        lines += ["", f"## Prompt {r.version}", "", "| Case | " + " | ".join(CRITERIA) + " | Problems |", "|---" * 6 + "|"]
        for case_id, v in r.verdicts.items():
            if v is None:
                lines.append(f"| {case_id} | - | - | - | - | No valid note, raw transcript kept |")
                continue
            problems = [f"added: {c}" for c in v.unsupported_claims] + [f"missing: {f}" for f in v.missing_facts]
            text = "; ".join(problems).replace("|", "/").replace("\n", " ") or "none"
            lines.append(f"| {case_id} | " + " | ".join(str(getattr(v, c)) for c in CRITERIA) + f" | {text} |")
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Score prompt versions with the LLM judge")
    parser.add_argument("--prompt", nargs="+", choices=list(PROMPTS), default=list(PROMPTS))
    parser.add_argument("--out", type=Path, default=Path("eval-report.md"))
    args = parser.parse_args(argv)

    if not has_api_key():
        print("Not scored: OPENAI_API_KEY is not set, and these scores need a real model.", file=sys.stderr)
        return 2

    caught = check_judge()
    results = [score_prompt(version) for version in args.prompt]
    args.out.write_text(write_report(results, caught), encoding="utf-8")
    print(f"Report written to {args.out}")

    # The release is gated on the prompt it ships, or on the ones asked for.
    gated = [r for r in results if r.version == ACTIVE_PROMPT_VERSION] or results
    return 0 if all(caught.values()) and all(r.passed for r in gated) else 1


if __name__ == "__main__":
    sys.exit(main())
