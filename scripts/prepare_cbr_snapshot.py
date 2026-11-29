"""Explicit preparation of a dated official CBR snapshot. Never run by application startup."""

import argparse
import hashlib
import json
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from decimal import Decimal, localcontext
from pathlib import Path
from uuid import uuid4

parser = argparse.ArgumentParser()
parser.add_argument(
    "--input", type=Path, help="Previously downloaded official XML; otherwise fetch explicitly"
)
parser.add_argument("--output", type=Path, required=True)
parser.add_argument(
    "--verification-notes", help="Only supply after inspecting source provenance/value/date"
)
args = parser.parse_args()
url = "https://www.cbr.ru/scripts/XML_daily.asp"
if args.input:
    raw = args.input.read_bytes()
else:
    with urllib.request.urlopen(url, timeout=30) as response:
        raw = response.read(262144)
root = ET.fromstring(raw)
date = datetime.strptime(root.attrib["Date"], "%d.%m.%Y").replace(tzinfo=timezone.utc)
# CBR effective calendar date uses Moscow time, not a UTC publication instant.

at = date.replace(tzinfo=timezone(timedelta(hours=3)))
rates = []
with localcontext() as context:
    context.prec = 50
    for item in root:
        code = item.findtext("CharCode")
        if code in {"CNY", "USD", "EUR", "JPY", "KWD"}:
            rate = Decimal(item.findtext("Value").replace(",", ".")) / Decimal(
                item.findtext("Nominal")
            )
            rates.append(
                {"base_currency": code, "quote_currency": "RUB", "rate": format(rate, "f")}
            )
snapshot = {
    "id": str(uuid4()),
    "shared_base_currency": "RUB",
    "effective_at": at.isoformat(),
    "retrieved_at": datetime.now(timezone.utc).isoformat(),
    "source_title": "Bank of Russia official daily reference rates",
    "source_reference": url + "?date_req=" + date.strftime("%d/%m/%Y"),
    "synthetic": False,
    "verification_status": "verified" if args.verification_notes else "unverified",
    "verification_notes": args.verification_notes,
    "rates": rates,
}
args.output.parent.mkdir(parents=True, exist_ok=True)
args.output.write_text(json.dumps(snapshot, indent=2, ensure_ascii=False) + "\n")
print(
    json.dumps(
        {
            "effective_at": snapshot["effective_at"],
            "pairs": len(rates),
            "source_xml_sha256": hashlib.sha256(raw).hexdigest(),
            "output": str(args.output),
            "verification": snapshot["verification_status"],
        }
    )
)
