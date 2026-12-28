from pydantic import BaseModel, ConfigDict, Field


class SoapNote(BaseModel):
    """The six keys the model has to return. Anything else is rejected."""

    model_config = ConfigDict(extra="forbid", strict=True)

    title: str
    subjective: str
    objective: str
    assessment: str
    plan: str
    summary: str


class VisitSummary(BaseModel):
    id: int
    title: str
    date: str
    summary: str


class VisitDetail(VisitSummary):
    subjective: str
    objective: str
    assessment: str
    plan: str
    prompt_version: str | None = None
    # True when the model's reply was unusable and the note is the raw transcript.
    fallback: bool = False


class VisitCreate(BaseModel):
    transcript: str = Field(min_length=1, max_length=20_000)
