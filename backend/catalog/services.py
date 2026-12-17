from sqlalchemy import select

from backend.catalog.models import Category, Product
from backend.extensions import db


def list_categories() -> list[Category]:
    statement = select(Category).order_by(Category.name, Category.id)
    return list(db.session.scalars(statement))


def get_category_by_code(code: str) -> Category | None:
    return db.session.scalar(select(Category).where(Category.source_category_code == code))


def list_products(page: int, per_page: int, search: str, category: Category | None):
    statement = select(Product).where(Product.is_active.is_(True))
    if category:
        statement = statement.where(Product.category_id == category.id)
    if search:
        statement = statement.where(Product.name.icontains(search, autoescape=True))

    # Keep page boundaries stable when products have the same review count.
    statement = statement.order_by(Product.rating_count.desc(), Product.id)
    return db.paginate(statement, page=page, per_page=per_page, error_out=False)
