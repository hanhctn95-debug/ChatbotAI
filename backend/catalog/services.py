from sqlalchemy import select

from backend.catalog.models import Category
from backend.extensions import db


def list_categories() -> list[Category]:
    statement = select(Category).order_by(Category.name, Category.id)
    return list(db.session.scalars(statement))
