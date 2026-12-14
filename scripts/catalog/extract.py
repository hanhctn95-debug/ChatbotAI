import json
from collections.abc import Iterator
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]
RAW_DIR = BASE_DIR / "data" / "raw"


def read_products(raw_dir: Path = RAW_DIR) -> Iterator[dict]:
    files = sorted(raw_dir.glob("products_*_raw.json"))
    if not files:
        raise FileNotFoundError(f"No product files found in {raw_dir}")

    for file_path in files:
        with file_path.open("r", encoding="utf-8") as file:
            products = json.load(file)

        yield from products
