from flask import Blueprint, jsonify, request

from backend.catalog.schemas import serialize_category, serialize_product, serialize_product_detail
from backend.catalog.services import (
    PRODUCT_SORT_OPTIONS,
    get_category_by_code,
    get_product_by_code,
    list_categories,
    list_products,
    list_related_products,
)

catalog_bp = Blueprint("catalog", __name__, url_prefix="/api")


@catalog_bp.get("/categories")
def get_categories():
    categories = list_categories()
    return jsonify({"data": [serialize_category(category) for category in categories]})


@catalog_bp.get("/products")
def get_products():
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)
    if not 1 <= page <= 2**53 - 1 or not 1 <= per_page <= 100:
        return jsonify(error="Thông số phân trang không hợp lệ."), 400

    search = request.args.get("search", "").strip()
    code = request.args.get("category", "").strip()

    sort = request.args.get("sort", "").strip()
    if sort and sort not in PRODUCT_SORT_OPTIONS:
        return jsonify(error="Tham số sắp xếp không hợp lệ."), 400
    
    category = get_category_by_code(code) if code else None
    if code and category is None:
        return jsonify(error="Không tìm thấy danh mục."), 404

    result = list_products(page, per_page, search, category, sort)
    return jsonify(
        data=[serialize_product(product) for product in result.items],
        category=serialize_category(category) if category else None,
        pagination={
            "page": result.page,
            "per_page": result.per_page,
            "total": result.total,
            "pages": result.pages,
        },
    )


@catalog_bp.get("/products/<string:product_code>")
def get_product_detail(product_code: str):
    product = get_product_by_code(product_code)
    if product is None:
        return jsonify(error="Not found"), 404

    related_products = list_related_products(product)
    return jsonify(data=serialize_product_detail(product, related_products))
