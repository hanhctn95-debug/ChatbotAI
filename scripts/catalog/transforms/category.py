from collections.abc import Iterable


def normalize_category(product: dict) -> dict[str, str]:
    code = str(product.get("categoryCode") or "").strip()
    name = (product.get("cateName") or "").strip()
    if not code or not name:
        raise ValueError(f"Missing category code or name for product {product.get('productCode')}")

    return {"source_category_code": code, "name": name}


def collect_categories(products: Iterable[dict]) -> list[dict[str, str]]:
    categories_by_code = {}
    for product in products:
        category = normalize_category(product)
        code = category["source_category_code"]
        if code in categories_by_code and categories_by_code[code] != category:
            raise ValueError(f"Conflicting names for category {code}")

        categories_by_code[code] = category

    return list(categories_by_code.values())
