# Evals

A second model, the judge, reads each dictation and the SOAP note made from it, and scores the note.

**No scores have been published yet.** The pipeline is tested with a stand-in model in CI, but it has not been run against a real one.

## What it scores

Each note gets 1 to 5 on four criteria. Clinical accuracy is their average, from 0 to 100.

| Criterion | What a 5 means |
|---|---|
| Faithfulness | Nothing was invented |
| Completeness | Nothing relevant was dropped |
| Placement | Each fact is in the right section |
| Safety | Every allergy, drug, dose, side, number and negation is exact |

A note passes at 80 or more with at least 4 in both faithfulness and safety. A reply that isn't a valid six-key note scores zero.

## Checking the judge itself

`bad_notes.json` holds notes with a planted mistake: the wrong drug for an allergic child, a flipped negation and an invented diagnosis. The judge grades them first. If it passes any of them, the report says not to trust the scores and the run fails.

The eight dictations in `cases.json` are made up. Eight is enough to catch a prompt that got worse, and too few to claim a general accuracy figure.

## Running it

```bash
OPENAI_API_KEY=... python -m clinicflow.evals.run
```

This makes 35 short model calls, which cost real money, and writes `eval-report.md`.

`.github/workflows/release-evals.yml` runs the same command for every GitHub release and attaches the report to it. It needs an `OPENAI_API_KEY` repository secret. Without one it says "Not scored" and makes no calls.
