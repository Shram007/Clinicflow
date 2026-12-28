"""Tests never reach a real model: OpenAI calls are answered by this stand-in."""
import json
from types import SimpleNamespace

import pytest

GOOD_NOTE = {
    "title": "Tension headache",
    "subjective": "3-day headache, denies fever.",
    "objective": "BP 130/85.",
    "assessment": "Likely tension headache.",
    "plan": "",
    "summary": "Likely tension headache for 3 days.",
}


class FakeOpenAI:
    def __init__(self):
        self.reply = lambda kwargs: json.dumps(GOOD_NOTE)
        self.calls: list[dict] = []
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._chat))
        self.audio = SimpleNamespace(transcriptions=SimpleNamespace(create=self._transcribe))

    def _chat(self, **kwargs):
        self.calls.append(kwargs)
        return SimpleNamespace(
            model=kwargs["model"],
            usage=SimpleNamespace(prompt_tokens=100, completion_tokens=50, total_tokens=150),
            choices=[SimpleNamespace(message=SimpleNamespace(content=self.reply(kwargs)))],
        )

    def _transcribe(self, **kwargs):
        self.calls.append(kwargs)
        return SimpleNamespace(text="Patient reports a 3-day headache.")


@pytest.fixture
def no_key(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)


@pytest.fixture
def fake_openai(monkeypatch):
    from clinicflow.backend.services import agents_service, stt_service
    from clinicflow.evals import judge

    fake = FakeOpenAI()
    monkeypatch.setenv("OPENAI_API_KEY", "stand-in")
    for module in (agents_service, stt_service, judge):
        monkeypatch.setattr(module, "get_client", lambda: fake)
    return fake
