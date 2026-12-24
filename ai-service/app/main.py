import time
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .agents.base import AgentInputError
from .api.dependencies import verify_internal_secret
from .api.routes import agent_routes, chat_routes, classify_routes, summary_routes, workflow_routes, writer_routes
from .config.logging import configure_logging, get_logger
from .config.settings import get_settings
from .services.llm_service import get_llm
from .tools import workflow_tools

settings = get_settings()
configure_logging(settings.log_level)
log = get_logger("main")
STARTED = time.time()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    workflow_tools.engine()  # fail fast if the automation engine cannot be loaded
    log.info("AI service ready (provider: %s)", get_llm().provider)
    yield


app = FastAPI(
    lifespan=lifespan,
    title="MailPilot AI Service",
    version="1.0.0",
    description="Classification, summarization, writing, lead intelligence, inbox assistant and workflow planning for MailPilot.",
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
)

if settings.cors_origins:
    app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in settings.cors_origins.split(",")], allow_methods=["*"], allow_headers=["*"])


@app.exception_handler(AgentInputError)
async def agent_input_error(_request: Request, exc: AgentInputError):
    return JSONResponse(status_code=400, content={"detail": str(exc)})


@app.get("/health")
async def health():
    return {"status": "running", "service": "MailPilot AI"}


@app.get("/api/v1/status", dependencies=[Depends(verify_internal_secret)])
def status():
    try:
        engine_ok = bool(workflow_tools.catalog())
    except Exception as exc:  # pragma: no cover
        log.error("Automation engine unavailable: %s", exc)
        engine_ok = False
    llm = get_llm()
    return {
        "service": "MailPilot AI",
        "provider": llm.provider,
        "llm_enabled": llm.available,
        "automation_engine": engine_ok,
        "uptime_seconds": int(time.time() - STARTED),
    }


for module in (classify_routes, summary_routes, writer_routes, chat_routes, agent_routes, workflow_routes):
    app.include_router(module.router, prefix="/api/v1", dependencies=[Depends(verify_internal_secret)])

