import importlib

import pytest

import clinicflow.backend.services.agents_service as svc


@pytest.fixture(autouse=True)
def _reload_afterwards(monkeypatch):
    yield
    monkeypatch.undo()
    importlib.reload(svc)


def test_default_prompt_version_is_v1(monkeypatch):
    monkeypatch.delenv("PROMPT_VERSION", raising=False)
    importlib.reload(svc)
    assert svc.ACTIVE_PROMPT_VERSION == "v1"


def test_prompt_version_v2_loads_from_env(monkeypatch):
    monkeypatch.setenv("PROMPT_VERSION", "v2")
    importlib.reload(svc)
    assert svc.ACTIVE_PROMPT_VERSION == "v2"


def test_unknown_prompt_version_stops_the_app(monkeypatch):
    monkeypatch.setenv("PROMPT_VERSION", "v99")
    with pytest.raises(ValueError, match="v99"):
        importlib.reload(svc)


def test_all_prompts_have_required_json_instruction():
    for version, text in svc.PROMPTS.items():
        assert "JSON" in text, f"Prompt {version} must instruct JSON output"


def test_the_note_records_its_prompt_version(fake_openai):
    visit = svc.generate_visit_from_transcript("3-day headache", 1, prompt_version="v2")
    assert visit.prompt_version == "v2"
    assert fake_openai.calls[0]["messages"][0]["content"] == svc.PROMPTS["v2"]
