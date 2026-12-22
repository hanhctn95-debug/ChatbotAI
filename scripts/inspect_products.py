if __package__:
    from .catalog.extract import read_products
    from .catalog.transforms.brand import collect_brands
    from .catalog.transforms.category import collect_categories
    from .catalog.transforms.common import deduplicate_products
    from .catalog.transforms.product import normalize_highlights, normalize_prices, normalize_specs
else:
    from catalog.extract import read_products
    from catalog.transforms.brand import collect_brands
    from catalog.transforms.category import collect_categories
    from catalog.transforms.common import deduplicate_products
    from catalog.transforms.product import normalize_highlights, normalize_prices, normalize_specs


def main():
    products_by_code, missing_codes, duplicates = deduplicate_products(read_products())
    total_records = len(products_by_code) + missing_codes + duplicates

    print("Total records:", total_records)
    print("Missing or blank codes:", missing_codes)
    print("Unique product codes:", len(products_by_code))
    print("Duplicates skipped:", duplicates)

    categories = collect_categories(products_by_code.values())
    print("Unique categories:", len(categories))

    brands = collect_brands(products_by_code.values())
    print("Unique brands:", len(brands))
    print("Brands without a logo:", sum(brand["logo_url"] is None for brand in brands))

    missing_prices = sum(
        normalize_prices(product)["price"] is None for product in products_by_code.values()
    )
    print("Products without a price:", missing_prices)

    specs = [normalize_specs(product) for product in products_by_code.values()]
    print("Products with specifications:", sum(bool(item) for item in specs))
    print("Phones with RAM:", sum("RAM" in item for item in specs))

    with_highlights = sum(
        bool(normalize_highlights(product)) for product in products_by_code.values()
    )
    print("Products with highlights:", with_highlights)


if __name__ == "__main__":
    main()
