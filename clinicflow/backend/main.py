import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse


def _load_env() -> None:
    env_path = Path(__file__).resolve().parents[1] / ".env"
    if env_path.exists():
        for line in env_path.read_text().splitlines():
            s = line.strip()
            if s and not s.startswith("#") and "=" in s:
                k, v = s.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())


_load_env()  # before the services read PROMPT_VERSION

from .api import routes_health, routes_visits, routes_voice  # noqa: E402

app = FastAPI(title="ClinicFlow Backend")

# The frontend is served from the same origin (Docker) or proxied (Vite), so
# other origins are only allowed when they are listed.
origins = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()]
if origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )

app.include_router(routes_health.router, prefix="/api")
app.include_router(routes_visits.router, prefix="/api")
app.include_router(routes_voice.router, prefix="/api")

# In the Docker image the built frontend sits here, so one container runs it all.
_static = os.environ.get("STATIC_DIR")
if _static:
    STATIC_ROOT = Path(_static).resolve()

    @app.get("/{path:path}", include_in_schema=False)
    async def frontend(path: str):
        if path.startswith("api/"):
            raise HTTPException(status_code=404)
        target = (STATIC_ROOT / path).resolve()
        if target.is_file() and target.is_relative_to(STATIC_ROOT):
            return FileResponse(target)
        return FileResponse(STATIC_ROOT / "index.html")
