from fastapi import APIRouter, Depends, HTTPException

from ..schemas.visit import VisitCreate, VisitDetail, VisitSummary
from ..services.agents_service import generate_visit_from_transcript
from .deps import require_api_key

router = APIRouter()

# In-memory store, seeded with one made-up visit. Cleared on restart.
VISITS_DB: list[VisitDetail] = [
    VisitDetail(
        id=1,
        title="Chest pain consultation",
        date="2025-11-28",
        summary="Possible GERD vs anxiety-related chest discomfort.",
        subjective="Patient reports intermittent chest tightness for 3 days.",
        objective="Vitals stable. Normal ECG in clinic.",
        assessment="Likely non-cardiac chest pain, rule out GERD.",
        plan="Start PPI trial, follow-up in 2 weeks, ER precautions explained.",
    )
]


@router.get("/visits", response_model=list[VisitSummary])
async def list_visits():
    return VISITS_DB


@router.get("/visits/{visit_id}", response_model=VisitDetail)
async def get_visit(visit_id: int):
    for visit in VISITS_DB:
        if visit.id == visit_id:
            return visit
    raise HTTPException(status_code=404, detail="Visit not found")


@router.post("/visits", response_model=VisitDetail, dependencies=[Depends(require_api_key)])
def create_visit(payload: VisitCreate):
    new_id = max((v.id for v in VISITS_DB), default=0) + 1
    try:
        visit = generate_visit_from_transcript(payload.transcript, new_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail="The model could not be reached") from exc
    VISITS_DB.append(visit)
    return visit
