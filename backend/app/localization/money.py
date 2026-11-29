"""SIX metadata subset for ordinary retail currencies; exact integer/rational arithmetic."""

import hashlib
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from fractions import Fraction

from app.schemas import CurrencyMetadata, Money, PriceQuote, RateUse

EXPONENTS = {"CNY": 2, "USD": 2, "RUB": 2, "EUR": 2, "JPY": 0, "KWD": 3}
METADATA = [
    CurrencyMetadata(
        code=code,
        exponent=exponent,
        publication_date=date(2026, 9, 17),
        source_title="SIX ISO 4217 current currency list",
        source_reference="https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml",
    )
    for code, exponent in EXPONENTS.items()
]
STALE_AFTER = timedelta(hours=72)


def revision(product):
    return hashlib.sha256(product.model_dump_json().encode()).hexdigest()


def money(minor, currency):
    exponent = EXPONENTS.get(currency)
    if exponent is None:
        formatted = f"{currency} {minor} minor units (unsupported retail metadata)"
    else:
        whole, frac = divmod(minor, 10**exponent)
        formatted = f"{currency} {whole:,}" + (f".{frac:0{exponent}d}" if exponent else "")
    return Money(currency=currency, minor_units=str(minor), exponent=exponent, formatted=formatted)


def rounded_minor(value):
    # Nonnegative retail amounts: exact HALF_UP, with no floating/repeating-decimal intermediate.
    whole, remainder = divmod(value.numerator, value.denominator)
    return whole + (1 if remainder * 2 >= value.denominator else 0)


def route(snapshot, source, target):
    def leg(a, b):
        for rate in snapshot.rates:
            if rate.base_currency == a and rate.quote_currency == b:
                return rate, False
            if rate.base_currency == b and rate.quote_currency == a:
                return rate, True
        return None

    direct = leg(source, target)
    if direct:
        return [direct]
    base = snapshot.shared_base_currency
    if source == base or target == base:
        return []
    left, right = leg(source, base), leg(base, target)
    return [left, right] if left and right else []


def quote(product, target, quantity, snapshot=None, now=None):
    if target not in EXPONENTS or type(quantity) is not int or not 1 <= quantity <= 99:
        raise ValueError("Unsupported currency or quantity")
    result = dict(
        product_id=product.id,
        product_revision=revision(product),
        quantity=quantity,
        target_currency=target,
        original_unit=None,
        original_total=None,
        estimated_unit=None,
        estimated_total=None,
        rate_snapshot_id=None,
        rates=[],
        stale=False,
        synthetic_rate=False,
        warning=None,
    )
    if product.price_minor is None:
        return PriceQuote(
            **{**result, "status": "unknown_price", "warning": "Canonical price is unknown"}
        )
    result.update(
        original_unit=money(product.price_minor, product.currency),
        original_total=money(product.price_minor * quantity, product.currency),
    )
    if product.currency not in EXPONENTS:
        return PriceQuote(
            **{
                **result,
                "status": "unsupported_currency",
                "warning": "Canonical currency lacks supported retail metadata",
            }
        )
    if target == product.currency:
        return PriceQuote(**result, status="canonical")
    if snapshot:
        result["rate_snapshot_id"] = snapshot.id
    if (
        not snapshot
        or snapshot.verification_status != "verified"
        or (snapshot.synthetic and not product.synthetic)
    ):
        return PriceQuote(
            **{
                **result,
                "status": "unavailable_rate",
                "warning": "No verified eligible rate snapshot; synthetic rates cannot price non-synthetic products",
            }
        )
    legs = route(snapshot, product.currency, target)
    if not legs:
        return PriceQuote(
            **{
                **result,
                "status": "unavailable_rate",
                "warning": "No direct/inverse or declared shared-base rate path",
            }
        )
    factor = Fraction(1)
    for rate, inverse in legs:
        value = Fraction(Decimal(rate.rate))
        factor *= 1 / value if inverse else value
        result["rates"].append(
            RateUse(
                snapshot_id=snapshot.id,
                **rate.model_dump(),
                inverse=inverse,
                effective_at=snapshot.effective_at,
                retrieved_at=snapshot.retrieved_at,
                source_title=snapshot.source_title,
                source_reference=snapshot.source_reference,
                synthetic=snapshot.synthetic,
                verification_status=snapshot.verification_status,
            )
        )
    ratio = factor * Fraction(10 ** EXPONENTS[target], 10 ** EXPONENTS[product.currency])
    result.update(
        estimated_unit=money(rounded_minor(product.price_minor * ratio), target),
        estimated_total=money(rounded_minor(product.price_minor * quantity * ratio), target),
        stale=(now or datetime.now(timezone.utc)) - snapshot.effective_at > STALE_AFTER,
        synthetic_rate=snapshot.synthetic,
    )
    warnings = ["Informational estimate; excludes shipping, taxes and settlement"]
    if result["stale"]:
        warnings.append("Snapshot older than 72 hours; not real-time")
    if snapshot.synthetic:
        warnings.append("SYNTHETIC TEST EXCHANGE RATES")
    result["warning"] = "; ".join(warnings)
    return PriceQuote(**result, status="estimated")
