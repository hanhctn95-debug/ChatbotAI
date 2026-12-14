from collections.abc import Iterable


def deduplicate_products(products: Iterable[dict]) -> tuple[dict[str, dict], int, int]:
    products_by_code = {}
    missing_codes = 0
    duplicates = 0

    for product in products:
        code = product.get("productCode")
        if code is None or not str(code).strip():
            missing_codes += 1
            continue

        # Keep the first occurrence across all source files.
        if code in products_by_code:
            duplicates += 1
            continue

        products_by_code[code] = product

    return products_by_code, missing_codes, duplicates
