from pydantic import BaseModel


class VoiceUploadResponse(BaseModel):
    transcript: str
