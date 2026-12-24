from backend.catalog.models import Category, Product, Brand


def serialize_category(category: Category) -> dict[str, str]:
    return {
        "id": category.id,
        "code": category.source_category_code,
        "name": category.name,
    }


def serialize_product(product: Product) -> dict:
    return {
        "id": product.id,
        "product_code": product.product_code,
        "name": product.name,
        "variant_name": product.variant_name,
        "image_url": product.image_url,
        "price": product.price,
        "original_price": product.original_price,
        "rating": product.rating,
        "sold_text": product.sold_text,
    }


def serialize_brand(brand: Brand) -> dict[str, str]:
    return {
    "id": brand.id,
    "code": brand.source_brand_code,
    "name": brand.name
    }


def serialize_product_detail(product: Product, related_products: list[Product]) -> dict:
    return {
        **serialize_product(product),
        "model_name": product.model_name,
        "rating_count": product.rating_count,
        "specifications": product.specifications,
        "highlights": product.highlights,
        "category": serialize_category(product.category),
        "brand": serialize_brand(product.brand) if product.brand else None,
        "related_products": [serialize_product(item) for item in related_products],
    }
