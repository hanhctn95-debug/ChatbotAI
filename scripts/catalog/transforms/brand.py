from collections.abc import Iterable


def normalize_brand(product: dict) -> dict[str, str | None] | None:
    brand = product.get("brand")
    if not brand:
        return None

    code = str(brand.get("brandCode") or "").strip()
    name = (brand.get("brandName") or "").strip()
    if not code or not name:
        raise ValueError(f"Missing brand code or name for product {product.get('productCode')}")

    logo_url = (brand.get("image") or "").strip() or None
    return {"source_brand_code": code, "name": name, "logo_url": logo_url}


def collect_brands(products: Iterable[dict]) -> list[dict[str, str | None]]:
    brands_by_code = {}
    for product in products:
        brand = normalize_brand(product)
        if brand is None:
            continue

        code = brand["source_brand_code"]
        existing = brands_by_code.get(code)
        if existing is None:
            brands_by_code[code] = brand
        elif existing["name"] != brand["name"]:
            raise ValueError(f"Conflicting names for brand {code}")
        elif existing["logo_url"] is None:
            existing["logo_url"] = brand["logo_url"]

    return list(brands_by_code.values())
