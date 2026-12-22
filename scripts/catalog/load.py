from sqlalchemy import func, or_, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.orm import Session

from backend.catalog.models import Brand, Category, Product


def load_categories(session: Session, categories: list[dict[str, str]]) -> None:
    if not categories:
        return

    statement = insert(Category)
    upsert = statement.on_conflict_do_update(
        index_elements=[Category.source_category_code],
        set_={"name": statement.excluded.name},
        where=Category.name != statement.excluded.name,
    )
    session.execute(upsert, categories)


def load_brands(session: Session, brands: list[dict[str, str | None]]) -> None:
    if not brands:
        return

    statement = insert(Brand)
    # Keep the existing logo when the crawl has no image.
    logo_url = func.coalesce(statement.excluded.logo_url, Brand.logo_url)
    upsert = statement.on_conflict_do_update(
        index_elements=[Brand.source_brand_code],
        set_={"name": statement.excluded.name, "logo_url": logo_url},
        where=or_(
            Brand.name != statement.excluded.name,
            Brand.logo_url.is_distinct_from(logo_url),
        ),
    )
    session.execute(upsert, brands)


def get_category_ids(session: Session) -> dict[str, str]:
    statement = select(Category.source_category_code, Category.id)
    return dict(session.execute(statement).all())


def get_brand_ids(session: Session) -> dict[str, str]:
    statement = select(Brand.source_brand_code, Brand.id)
    return dict(session.execute(statement).all())


def load_products(session: Session, products: list[dict]) -> None:
    statement = insert(Product)
    # Only refresh fields owned by the catalog import.
    fields = (
        "category_id", "brand_id", "name", "model_name", "variant_name",
        "image_url", "price", "original_price", "rating", "rating_count",
        "sold_text", "specifications", "highlights",
    )
    updates = {field: statement.excluded[field] for field in fields}
    changes = [
        getattr(Product, field).is_distinct_from(value) for field, value in updates.items()
    ]
    upsert = statement.on_conflict_do_update(
        index_elements=[Product.product_code],
        set_={**updates, "updated_at": func.now()},
        where=or_(*changes),
    ).execution_options(render_nulls=True)

    batch_size = 500
    for start in range(0, len(products), batch_size):
        batch = products[start:start + batch_size]
        session.execute(upsert, batch)
