# ClinicFlow

Turns a doctor's voice note into a structured SOAP note and reads it back.

**[Try the demo](https://clinicflow-skeleton.vercel.app)** with a made-up dictation. The demo has no AI behind it: simple rules in your browser sort the sentences, so it costs nothing and sends nothing anywhere. With an OpenAI key, the app below uses real models.

> Made-up patients only. This is a portfolio project, not for clinical use.

## How it works

| Stage | What runs | In the public demo |
|---|---|---|
| 1. Speech to text | OpenAI `gpt-transcribe` | You type, or pick a sample |
| 2. SOAP note | OpenAI `gpt-6-luna` | Keyword rules in the browser |
| 3. Read aloud | The browser's own voice | The same |

- **JSON only:** a strict schema holds the model to six string keys: title, subjective, objective, assessment, plan and summary. The backend checks the reply again.
- **Nothing gets lost:** if a reply is still unusable, the visit keeps the raw transcript and says so.
- **Recordings aren't kept:** audio stays in memory while it is transcribed. Visits are in memory too, and are gone after a restart.
- **Prompt versions:** `PROMPT_VERSION` picks a prompt, and every note records which one wrote it.

## Run it

With Docker, on http://localhost:8000:

```bash
docker build -t clinicflow .
docker run -p 8000:8000 clinicflow                          # demo rules
docker run -p 8000:8000 -e OPENAI_API_KEY=... clinicflow    # real models
```

For development, with Python 3.10+ and Node 22, on http://localhost:8081:

```bash
pip install -r clinicflow/backend/requirements-dev.txt
BACKEND_PORT=8000 python -m clinicflow.backend

cd clinicflow/frontend
npm ci
npm run dev
```

Settings are in [.env.example](.env.example). Copy it to `clinicflow/.env`.

## Evals

A second model grades each note against its dictation for faithfulness, completeness, placement and safety. It first has to catch notes with planted mistakes, so a careless judge fails the run. [How the evals work](clinicflow/evals/README.md)

The pipeline runs for every GitHub release once the repository has an `OPENAI_API_KEY` secret. **It hasn't been run against a real model yet, so there are no scores to show.**

## Checks

Every pull request runs:

- the backend tests, with a stand-in for the model
- lint, type checks and tests for the frontend
- a build of the Docker image, then browser tests against the running container on a laptop, an Android phone and an iPhone screen

Vercel deploys the frontend when a pull request is merged to `main`.

## API

| Endpoint | What it does |
|---|---|
| `GET /api/health` | Status, and whether a key is set |
| `GET /api/health/metrics` | Model calls, tokens, latency and estimated cost since the start |
| `POST /api/voice/upload` | Audio file in, transcript out |
| `POST /api/visits` | Transcript in, saved SOAP note out |
| `GET /api/visits`, `GET /api/visits/{id}` | Saved visits |

`python clinicflow/backend/mcp_server.py` offers `generate_soap_note`, `list_visits` and `get_visit` to MCP hosts such as Claude Desktop and Cursor.

## Layout

```
clinicflow/backend     FastAPI app, prompts, metrics, MCP server, tests
clinicflow/evals       Dictations, judge, report
clinicflow/frontend    React app, demo rules, browser tests
```
