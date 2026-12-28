import os

from .openai_client import get_client

DEFAULT_STT_MODEL = "gpt-transcribe"


def transcribe_audio(filename: str, content: bytes) -> str:
    resp = get_client().audio.transcriptions.create(
        model=os.getenv("STT_MODEL", DEFAULT_STT_MODEL),
        file=(filename, content),
    )
    return resp.text
