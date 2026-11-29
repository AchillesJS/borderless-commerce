import re
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import FileResponse

from app.catalog.repository import Catalog
from app.localization.money import METADATA, quote
from app.schemas import (
    CurrencyMetadata,
    ExchangeRateSnapshot,
    LocalizedProduct,
    LocalizedText,
    RetailCurrency,
)

router = APIRouter()
ASSET = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,100}\.(png|jpg|jpeg|webp)$", re.I)


def local_asset(reference, root):
    prefix = "/api/assets/products/"
    if not reference.startswith(prefix):
        return None
    name = reference[len(prefix) :]
    if not ASSET.fullmatch(name):
        return None
    path = (root / name).resolve()
    if (
        not path.is_relative_to(root.resolve())
        or not path.is_file()
        or path.stat().st_size > 5_000_000
    ):
        return None
    with path.open("rb") as file:
        header = file.read(16)
    suffix = path.suffix.lower()
    valid = (
        (suffix == ".png" and header.startswith(b"\x89PNG\r\n\x1a\n"))
        or (suffix in (".jpg", ".jpeg") and header.startswith(b"\xff\xd8\xff"))
        or (suffix == ".webp" and header.startswith(b"RIFF") and header[8:12] == b"WEBP")
    )
    return path if valid else None


def localized(values, original, language):
    return LocalizedText(
        text=values.get(language) or original,
        requested_language=language,
        used_language=language if values.get(language) else None,
        fallback=not bool(values.get(language)),
    )


@router.get("/localization/currencies", response_model=list[CurrencyMetadata])
def currencies():
    return METADATA


@router.get("/localization/exchange-rates", response_model=ExchangeRateSnapshot | None)
def snapshot(request: Request):
    return request.app.state.rates.get()


@router.post("/imports/exchange-rates", response_model=ExchangeRateSnapshot)
def import_rates(record: ExchangeRateSnapshot, request: Request):
    return request.app.state.rates.replace(record)


@router.get("/localization/products/{product_id}", response_model=LocalizedProduct)
def product(
    product_id: UUID,
    request: Request,
    currency: RetailCurrency = "CNY",
    language: Literal["en", "zh-CN"] = "zh-CN",
    quantity: int = Query(1, ge=1, le=99),
):
    detail = Catalog(request.app.state.database).detail(product_id)
    p = detail.product
    image = next(
        (
            ref
            for ref in p.media_assets
            if local_asset(ref, request.app.state.settings.product_assets_dir)
        ),
        None,
    )
    return LocalizedProduct(
        detail=detail,
        name=localized(p.localized_names, p.name, language),
        description=localized(p.localized_descriptions, p.description, language),
        image_url=image,
        price=quote(p, currency, quantity, request.app.state.rates.get()),
    )


@router.get("/assets/products/{name}")
def image(name: str, request: Request):
    path = local_asset(
        "/api/assets/products/" + name, request.app.state.settings.product_assets_dir
    )
    if path is None:
        raise HTTPException(404, "Local product image not found")
    return FileResponse(path, headers={"X-Content-Type-Options": "nosniff"})
