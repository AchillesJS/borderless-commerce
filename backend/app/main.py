from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.catalog.repository import CatalogError
from app.catalog.router import catalog_error, router as catalog_router
from app.config import Settings
from app.database import Database
from app.modules.live.sessions import Sessions
from app.modules.live.router import router as live_router
from app.intelligence.chat import LiveChat
from app.intelligence.engine import CommerceEngine
from app.intelligence.providers import LocalCommerce
from app.intelligence.router import router as intelligence_router
from app.schemas import Health
from app.localization.registry import RateRegistry
from app.localization.router import router as localization_router
from app.modules.speech.pipeline import SpeechPipeline
from app.modules.speech.providers import LocalProviders
from app.modules.speech.router import router as speech_router


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    database = Database(settings.database_path)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        database.initialize()
        yield
        await application.state.commerce.close()
        await application.state.speech.close()

    application = FastAPI(title="Borderless Commerce", version="0.1.0", lifespan=lifespan)
    application.state.settings = settings
    application.state.database = database
    application.state.rates = RateRegistry(settings.rate_snapshot_path)
    application.state.sessions = Sessions()
    application.state.sessions.rates = application.state.rates
    application.state.sessions.database = database
    application.state.speech = SpeechPipeline(
        application.state.sessions, LocalProviders(settings.speech_models_dir), settings
    )
    application.state.sessions.speech = application.state.speech
    application.state.commerce = CommerceEngine(
        database, LocalCommerce(settings.commerce_models_dir)
    )
    application.state.sessions.chat = LiveChat(
        application.state.sessions, application.state.commerce
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_methods=["GET", "POST", "PUT"],
        allow_headers=["Content-Type"],
    )

    @application.get("/api/health", response_model=Health)
    def health():
        try:
            database.check()
        except Exception as exc:
            raise HTTPException(status_code=503, detail="Database unavailable") from exc
        return Health(status="ok", database="ok")

    application.add_exception_handler(CatalogError, catalog_error)
    application.include_router(catalog_router, prefix="/api", tags=["catalog"])
    application.include_router(localization_router, prefix="/api", tags=["localization"])
    application.include_router(intelligence_router, prefix="/api", tags=["intelligence"])
    application.include_router(speech_router, prefix="/api/speech", tags=["speech"])
    application.include_router(live_router, prefix="/api/live", tags=["live"])
    return application


app = create_app()
