from time import perf_counter

from backend.app import create_app
from backend.extensions import db
from scripts.catalog.extract import read_products
from scripts.catalog.load import (
    get_brand_ids,
    get_category_ids,
    load_brands,
    load_categories,
    load_products,
)
from scripts.catalog.transforms.brand import collect_brands
from scripts.catalog.transforms.category import collect_categories
from scripts.catalog.transforms.common import deduplicate_products
from scripts.catalog.transforms.product import normalize_product


def main():
    started_at = perf_counter()
    products_by_code, _, _ = deduplicate_products(read_products())
    categories = collect_categories(products_by_code.values())
    brands = collect_brands(products_by_code.values())

    app = create_app()
    with app.app_context():
        session = db.session()
        with session.begin():
            load_categories(session, categories)
            load_brands(session, brands)

            category_ids = get_category_ids(session)
            brand_ids = get_brand_ids(session)
            products = [
                normalize_product(product, category_ids, brand_ids)
                for product in products_by_code.values()
            ]
            load_products(session, products)

    print("Categories processed:", len(categories))
    print("Brands processed:", len(brands))
    print("Products processed:", len(products))
    print(f"Elapsed: {perf_counter() - started_at:.2f}s")


if __name__ == "__main__":
    main()
