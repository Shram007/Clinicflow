from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from ..observability import get_logger
from ..schemas.voice import VoiceUploadResponse
from ..services.stt_service import transcribe_audio
from .deps import require_api_key

router = APIRouter()
log = get_logger()

MAX_AUDIO_BYTES = 25 * 1024 * 1024  # the transcription API's own limit


@router.post(
    "/voice/upload",
    response_model=VoiceUploadResponse,
    dependencies=[Depends(require_api_key)],
)
def upload_voice(file: UploadFile = File(...)):
    """Transcribe a recording. The audio is held in memory and never kept."""
    if not (file.content_type or "").startswith("audio/"):
        raise HTTPException(status_code=400, detail="File must be an audio type")
    content = file.file.read(MAX_AUDIO_BYTES + 1)
    if not content:
        raise HTTPException(status_code=400, detail="The recording is empty")
    if len(content) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Recordings can be up to 25 MB")
    ext = Path(file.filename or "").suffix or ".webm"
    try:
        transcript = transcribe_audio(f"recording{ext}", content)
    except Exception as exc:
        log.error("transcription_failed", error=str(exc))
        raise HTTPException(status_code=502, detail="Transcription failed") from exc
    return VoiceUploadResponse(transcript=transcript)
