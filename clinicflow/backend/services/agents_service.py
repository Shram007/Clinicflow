import os
import time
from datetime import date

from pydantic import ValidationError

from ..observability import get_logger, record_llm_call
from ..schemas.visit import SoapNote, VisitDetail
from .openai_client import get_client

log = get_logger()

DEFAULT_VISIT_MODEL = "gpt-6-luna"

PROMPTS: dict[str, str] = {
    "v1": (
        "You are a clinical documentation assistant. Given the following doctor voice note transcript, "
        "produce a concise SOAP note plus a short title and 1–2 sentence summary.\n\n"
        "Respond in strict JSON with keys: title, subjective, objective, assessment, plan, summary."
    ),
    "v2": (
        "You are a precise medical scribe. Convert the transcript into a SOAP note. "
        "Be conservative: do not infer diagnoses not explicitly stated. "
        "Respond in strict JSON with keys: title, subjective, objective, assessment, plan, summary."
    ),
}

ACTIVE_PROMPT_VERSION = os.getenv("PROMPT_VERSION", "v1")
if ACTIVE_PROMPT_VERSION not in PROMPTS:
    raise ValueError(
        f"PROMPT_VERSION={ACTIVE_PROMPT_VERSION!r} is not a valid version. "
        f"Choose from: {list(PROMPTS)}"
    )

# Strict schema: the API may only answer with these six string keys.
SOAP_RESPONSE_FORMAT = {
    "type": "json_schema",
    "json_schema": {
        "name": "soap_note",
        "strict": True,
        "schema": {
            "type": "object",
            "properties": {key: {"type": "string"} for key in SoapNote.model_fields},
            "required": list(SoapNote.model_fields),
            "additionalProperties": False,
        },
    },
}


def _raw_transcript_note(transcript: str) -> SoapNote:
    return SoapNote(
        title="Clinical visit",
        subjective=transcript,
        objective="",
        assessment="",
        plan="",
        summary=transcript[:200],
    )


def generate_visit_from_transcript(
    transcript: str, visit_id: int, prompt_version: str | None = None
) -> VisitDetail:
    version = prompt_version or ACTIVE_PROMPT_VERSION
    log.info("llm_call_start", visit_id=visit_id, prompt_version=version)
    start = time.perf_counter()
    try:
        resp = get_client().chat.completions.create(
            model=os.getenv("VISIT_MODEL", DEFAULT_VISIT_MODEL),
            messages=[
                {"role": "system", "content": PROMPTS[version]},
                {"role": "user", "content": f"Transcript:\n{transcript}"},
            ],
            response_format=SOAP_RESPONSE_FORMAT,
        )
    except Exception as exc:
        log.error("visit_generation_failed", visit_id=visit_id, error=str(exc))
        raise
    latency_ms = (time.perf_counter() - start) * 1000

    if resp.usage is not None:
        record_llm_call(
            model=resp.model,
            input_tokens=resp.usage.prompt_tokens,
            output_tokens=resp.usage.completion_tokens,
            total_tokens=resp.usage.total_tokens,
            latency_ms=latency_ms,
            visit_id=visit_id,
        )

    fallback = False
    try:
        # A refusal comes back with no content, which also lands in the fallback.
        note = SoapNote.model_validate_json(resp.choices[0].message.content or "")
    except ValidationError:
        log.warning("visit_generation_fallback", visit_id=visit_id, reason="invalid_soap_json")
        note = _raw_transcript_note(transcript)
        fallback = True

    return VisitDetail(
        id=visit_id,
        date=date.today().isoformat(),
        prompt_version=version,
        fallback=fallback,
        **note.model_dump(),
    )
