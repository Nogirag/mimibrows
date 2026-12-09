#!/usr/bin/env python3
"""Refresh data/prices-fallback.json from the published Google Sheet CSV.

Use it when you want a snapshot that survives the sheet being offline
(build-time mode). The site normally reads the CSV live, so this is optional.

    python scripts/sync_prices.py                 # published CSV
    python scripts/sync_prices.py --csv path.csv  # local file
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import re
import sys
import urllib.request
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "prices-fallback.json"
CONFIG = ROOT / "config" / "prices.json"
DEFAULT_CSV = "https://docs.google.com/spreadsheets/d/sheet_id/gviz/tq?tqx=out:csv&gid=0"


def log(message: str) -> None:
    print(f"[prices] {message}", flush=True)


def load_config() -> dict:
    if CONFIG.is_file():
        return json.loads(CONFIG.read_text(encoding="utf-8"))
    return {}


def read_rows(source: str) -> list[list[str]]:
    if source.startswith("http"):
        request = urllib.request.Request(source, headers={"User-Agent": "mimibrows-prices-sync/1.0"})
        with urllib.request.urlopen(request, timeout=45) as response:
            text = response.read().decode("utf-8-sig", errors="replace")
    else:
        text = Path(source).read_text(encoding="utf-8-sig")
    body = re.sub(r"<[^>]+>", " ", text) if text.lstrip().startswith("<") else text
    return list(csv.reader(io.StringIO(body)))


def normalise(value: str) -> str:
    value = re.sub(r"<[^>]+>", " ", value or "")
    value = re.sub(r"[*_~`#]", "", value)
    return re.sub(r"\s+", " ", value.replace("\u00a0", " ")).strip()


def pick(header: list[str], aliases: list[str]) -> int:
    for index, cell in enumerate(header):
        low = cell.lower()
        # A header in another case or ending ("наименования") still names the same column.
        if any(low == alias or low.startswith(alias) or (len(alias) > 5 and low.startswith(alias[:-1])) for alias in aliases):
            return index
    return -1


def main() -> int:
    parser = argparse.ArgumentParser(description="Snapshot the price sheet into prices-fallback.json.")
    parser.add_argument("--csv", default="", help="CSV URL or local file (default: config/prices.json)")
    parser.add_argument("--out", default=str(OUT))
    args = parser.parse_args()

    conf = load_config()
    source = args.csv or conf.get("sheet_csv_url", "")
    if not source or "PASTE" in source:
        source = DEFAULT_CSV
        log("в config/prices.json нет ссылки — используется пример, укажите sheet_csv_url")
    aliases = conf.get("columns", {})
    header_defaults = {
        "category": ["категория", "category", "раздел", "группа"],
        "name": ["услуга", "name", "название", "наименование"],
        "price": ["цена", "price", "стоимость", "прайс"],
        "price2": ["цена с коррекцией", "коррекция", "price2", "сложная"],
        "duration": ["время", "duration", "длительность", "мин"],
    }

    rows = read_rows(source)
    if not rows:
        raise SystemExit("пустая таблица")

    header = [normalise(cell).lower() for cell in rows[0]]
    index = {key: pick(header, aliases.get(key) or header_defaults[key]) for key in header_defaults}
    if index["name"] < 0 or index["price"] < 0:
        raise SystemExit(f"не нашёл колонки услуги/цены в строке заголовков: {header}")

    # Raw grid, header row included: prices.js owns the column mapping, so the
    # snapshot and the live CSV can never be read differently.
    snapshot = [[normalise(cell) for cell in row] for row in rows if any(normalise(cell) for cell in row)]
    # Empty trailing columns come from the sheet's used range, not from the price list.
    width = max((len(row) for row in snapshot), default=0)
    keep = {i for i in range(width) if any(i < len(row) and row[i] for row in snapshot)}
    snapshot = [[cell for i, cell in enumerate(row) if i in keep] for row in snapshot]

    payload = {
        "source": source if source.startswith("http") else "local csv",
        "synced_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "count": len(snapshot) - 1,
        "rows": snapshot,
    }
    Path(args.out).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    log(f"записано {payload['count']} услуг в {Path(args.out).name}")
    return 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    raise SystemExit(main())
