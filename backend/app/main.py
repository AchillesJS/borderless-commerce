from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.catalog.repository import CatalogError
from app.catalog.router import catalog_error, router as catalog_router
from app.config import Settings
from app.database import Database
from app.modules.live.sessions import Sessions
from app.modules.live.router import router as live_router
from app.schemas import Health


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    database = Database(settings.database_path)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        database.initialize()
        yield

    application = FastAPI(title="Borderless Commerce", version="0.1.0", lifespan=lifespan)
    application.state.settings = settings
    application.state.database = database
    application.state.sessions = Sessions()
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
    application.include_router(live_router, prefix="/api/live", tags=["live"])
    return application


app = create_app()
