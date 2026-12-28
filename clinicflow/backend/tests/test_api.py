import json

import pytest
from fastapi.testclient import TestClient

from clinicflow.backend.api import routes_visits
from clinicflow.backend.main import app
from clinicflow.backend.tests.conftest import GOOD_NOTE

client = TestClient(app)


@pytest.fixture(autouse=True)
def _restore_visits(monkeypatch):
    monkeypatch.setattr(routes_visits, "VISITS_DB", list(routes_visits.VISITS_DB))


def test_runs_without_a_key(no_key):
    assert client.get("/api/health").json() == {"status": "ok", "ai": False}
    assert len(client.get("/api/visits").json()) == 1
    assert client.post("/api/visits", json={"transcript": "x"}).status_code == 503
    assert client.post("/api/voice/upload", files={"file": ("a.webm", b"x", "audio/webm")}).status_code == 503


def test_transcript_becomes_a_saved_visit(fake_openai):
    visit = client.post("/api/visits", json={"transcript": "3-day headache"}).json()
    assert {k: visit[k] for k in GOOD_NOTE} == GOOD_NOTE
    assert visit["fallback"] is False
    assert client.get(f"/api/visits/{visit['id']}").json() == visit


def test_the_model_is_held_to_six_string_keys(fake_openai):
    client.post("/api/visits", json={"transcript": "3-day headache"})
    fmt = fake_openai.calls[0]["response_format"]["json_schema"]
    assert fmt["strict"] is True
    assert fmt["schema"]["required"] == ["title", "subjective", "objective", "assessment", "plan", "summary"]
    assert fmt["schema"]["additionalProperties"] is False


@pytest.mark.parametrize(
    "reply",
    [
        "NOT JSON {{{",
        None,
        json.dumps({"title": "only one key"}),
        json.dumps({**GOOD_NOTE, "plan": ["a", "list"]}),
        json.dumps({**GOOD_NOTE, "extra": "key"}),
    ],
)
def test_unusable_replies_keep_the_raw_transcript(fake_openai, reply):
    fake_openai.reply = lambda kwargs: reply
    visit = client.post("/api/visits", json={"transcript": "3-day headache"}).json()
    assert visit["fallback"] is True
    assert visit["subjective"] == "3-day headache"
    assert visit["plan"] == ""


def test_a_failed_model_call_saves_nothing(fake_openai):
    def boom(kwargs):
        raise RuntimeError("down")

    fake_openai.reply = boom
    before = len(client.get("/api/visits").json())
    assert client.post("/api/visits", json={"transcript": "x"}).status_code == 502
    assert len(client.get("/api/visits").json()) == before


def test_empty_transcripts_and_unknown_visits_are_refused(fake_openai):
    assert client.post("/api/visits", json={"transcript": ""}).status_code == 422
    assert client.get("/api/visits/999").status_code == 404


def test_voice_upload(fake_openai, monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    ok = client.post("/api/voice/upload", files={"file": ("a.webm", b"audio", "audio/webm")})
    assert ok.json() == {"transcript": "Patient reports a 3-day headache."}
    assert list(tmp_path.iterdir()) == []  # the recording is never written to disk

    assert client.post("/api/voice/upload", files={"file": ("a.txt", b"x", "text/plain")}).status_code == 400
    assert client.post("/api/voice/upload", files={"file": ("a.webm", b"", "audio/webm")}).status_code == 400
    monkeypatch.setattr("clinicflow.backend.api.routes_voice.MAX_AUDIO_BYTES", 3)
    assert client.post("/api/voice/upload", files={"file": ("a.webm", b"long", "audio/webm")}).status_code == 413
