from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Body, Depends, Query, Request
from fastapi.responses import JSONResponse

from app.catalog.imports import parse_reviews
from app.catalog.repository import Catalog, CatalogError
from app.schemas import (
    CulturalKnowledge,
    ImportResult,
    Product,
    ProductCompliance,
    ProductDetail,
    ProductEvidence,
    ProductSummary,
    Review,
)

router = APIRouter()


def catalog(request: Request) -> Catalog:
    return Catalog(request.app.state.database)


async def catalog_error(request: Request, error: CatalogError):
    return JSONResponse(
        status_code=error.status, content={"detail": {"code": error.code, "message": error.message}}
    )


Store = Annotated[Catalog, Depends(catalog)]


@router.get("/products", response_model=list[ProductSummary])
def list_products(
    store: Store, limit: int = Query(100, ge=1, le=500), offset: int = Query(0, ge=0)
):
    return store.list_products(limit, offset)


@router.post("/products", response_model=Product, status_code=201)
def create_product(product: Product, store: Store):
    store.insert_many("products", [product])
    return product


@router.get("/products/{product_id}", response_model=ProductDetail)
def product_detail(product_id: UUID, store: Store):
    return store.detail(product_id)


@router.put("/products/{product_id}", response_model=Product)
def update_product(product_id: UUID, product: Product, store: Store):
    return store.update_product(product_id, product)


@router.get("/products/{product_id}/evidence", response_model=list[ProductEvidence])
def evidence(product_id: UUID, store: Store):
    return store.get_related("evidence", ProductEvidence, product_id)


@router.get("/products/{product_id}/culture", response_model=CulturalKnowledge)
def culture(product_id: UUID, store: Store):
    return store.get_single("culture", CulturalKnowledge, product_id)


@router.put("/products/{product_id}/culture", response_model=CulturalKnowledge)
def put_culture(product_id: UUID, record: CulturalKnowledge, store: Store):
    return store.put_single("culture", product_id, record)


@router.get("/products/{product_id}/compliance", response_model=ProductCompliance)
def compliance(product_id: UUID, store: Store):
    return store.get_single("compliance", ProductCompliance, product_id)


@router.put("/products/{product_id}/compliance", response_model=ProductCompliance)
def put_compliance(product_id: UUID, record: ProductCompliance, store: Store):
    return store.put_single("compliance", product_id, record)


@router.get("/products/{product_id}/reviews", response_model=list[Review])
def reviews(product_id: UUID, store: Store):
    return store.get_related("reviews", Review, product_id)


@router.post("/imports/products", response_model=ImportResult, status_code=201)
def import_products(
    records: Annotated[list[Product], Body(min_length=1, max_length=1000)], store: Store
):
    return store.insert_many("products", records)


@router.post("/imports/evidence", response_model=ImportResult, status_code=201)
def import_evidence(
    records: Annotated[list[ProductEvidence], Body(min_length=1, max_length=1000)], store: Store
):
    return store.insert_many("evidence", records)


@router.post("/imports/reviews", response_model=ImportResult, status_code=201)
def import_reviews(store: Store, content: Annotated[str, Body(media_type="text/csv")]):
    return store.insert_many("reviews", parse_reviews(content))
