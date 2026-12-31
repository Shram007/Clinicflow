from fastapi import APIRouter

from ..observability.metrics import get_metrics_summary
from ..services.openai_client import has_api_key

router = APIRouter()


@router.get("/health")
async def health_check():
    """`ai` tells the frontend whether to use the models or its built-in demo."""
    return {"status": "ok", "ai": has_api_key()}


@router.get("/health/metrics")
async def health_metrics():
    """Return in-memory LLM usage counters accumulated since the last process start."""
    return get_metrics_summary()
