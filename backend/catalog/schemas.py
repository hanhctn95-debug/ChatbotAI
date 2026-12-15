from backend.catalog.models import Category


def serialize_category(category: Category) -> dict[str, str]:
    return {
        "id": category.id,
        "code": category.source_category_code,
        "name": category.name,
    }
