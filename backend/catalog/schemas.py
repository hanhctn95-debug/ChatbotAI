from backend.catalog.models import Category, Product


def serialize_category(category: Category) -> dict[str, str]:
    return {
        "id": category.id,
        "code": category.source_category_code,
        "name": category.name,
    }


def serialize_product(product: Product) -> dict:
    return {
        "id": product.id,
        "name": product.name,
        "variant_name": product.variant_name,
        "image_url": product.image_url,
        "price": product.price,
        "original_price": product.original_price,
        "rating": product.rating,
        "sold_text": product.sold_text,
    }
