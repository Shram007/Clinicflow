from fastapi import HTTPException

from ..services.openai_client import has_api_key


def require_api_key() -> None:
    if not has_api_key():
        raise HTTPException(status_code=503, detail="Set OPENAI_API_KEY to use the AI features")
