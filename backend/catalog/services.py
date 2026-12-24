from sqlalchemy import case, func, select

from backend.catalog.models import Category, Product
from backend.extensions import db

PRODUCT_SORT_OPTIONS = {
    "price_asc" : Product.price.asc(),
    "price_desc" : Product.price.desc(),
    "rating_desc" : Product.rating.desc()
}

def list_categories() -> list[Category]:
    statement = select(Category).order_by(Category.name, Category.id)
    return list(db.session.scalars(statement))


def get_category_by_code(code: str) -> Category | None:
    return db.session.scalar(select(Category).where(Category.source_category_code == code))


def list_products(page: int, per_page: int, search: str, category: Category | None, sort: str):
    statement = select(Product).where(Product.is_active.is_(True))
    if category:
        statement = statement.where(Product.category_id == category.id)
    if search:
        statement = statement.where(Product.name.icontains(search, autoescape=True))
    if sort in ("price_asc", "price_desc"):
        statement = statement.where(Product.price.is_not(None))
    order_by = PRODUCT_SORT_OPTIONS.get(sort, Product.rating_count.desc())
    # Use the product ID to break ties and keep pagination stable.
    statement = statement.order_by(order_by, Product.id)
    return db.paginate(statement, page=page, per_page=per_page, error_out=False)


def get_product_by_code(product_code: str) -> Product | None:
    statement = select(Product).where(
        Product.product_code == product_code,
        Product.is_active.is_(True)
    )
    return db.session.scalar(statement)


def list_related_products(product: Product) -> list[Product]:
    statement = select(Product).where(
        Product.is_active.is_(True),
        Product.category_id == product.category_id,
        Product.id != product.id,
    )

    # Keep other brands available when there are fewer than five matches.
    if product.brand_id is not None:
        same_brand_first = case((Product.brand_id == product.brand_id, 0), else_=1)
        statement = statement.order_by(same_brand_first)

    if product.price is not None:
        price_difference = func.abs(Product.price - product.price)
        statement = statement.order_by(price_difference.asc().nulls_last())

    statement = statement.order_by(Product.rating_count.desc(), Product.id).limit(5)
    return list(db.session.scalars(statement))
