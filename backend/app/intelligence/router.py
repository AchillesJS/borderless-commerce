from uuid import UUID

from fastapi import APIRouter, HTTPException, Request

from app.schemas import AnalysisStatus, CopilotRequest, CopilotSuggestion, CommerceReadiness

router = APIRouter()


@router.get("/intelligence/status", response_model=CommerceReadiness)
def readiness(request: Request):
    engine = request.app.state.commerce
    provider = engine.provider
    path = request.app.state.settings.commerce_models_dir / "commerce-qwen/model.safetensors"
    return CommerceReadiness(
        provider=provider.name,
        model_present=path.is_file(),
        initialized=getattr(provider, "model", None) is not None,
        pending_calls=len(engine.futures),
        load_ms=getattr(provider, "metrics", {}).get("load_ms"),
    )


@router.post("/intelligence/products/{product_id}/analysis", response_model=AnalysisStatus)
async def start(product_id: UUID, request: Request):
    return await request.app.state.commerce.start_analysis(product_id)


@router.get("/intelligence/products/{product_id}/analysis", response_model=AnalysisStatus | None)
async def analysis(product_id: UUID, request: Request):
    return await request.app.state.commerce.analysis(product_id)


@router.post("/copilot/suggest", response_model=CopilotSuggestion)
async def suggest(body: CopilotRequest, request: Request):
    from app.catalog.repository import CatalogError

    try:
        return await request.app.state.commerce.suggest(body)
    except CatalogError:
        raise
    except Exception as error:
        raise HTTPException(
            503, detail=f"Local commerce inference unavailable: {str(error)[:300]}"
        ) from error
