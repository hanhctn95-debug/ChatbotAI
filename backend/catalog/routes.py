from flask import Blueprint, jsonify

from backend.catalog.schemas import serialize_category
from backend.catalog.services import list_categories

catalog_bp = Blueprint("catalog", __name__, url_prefix="/api")


@catalog_bp.get("/categories")
def get_categories():
    categories = list_categories()
    return jsonify({"data": [serialize_category(category) for category in categories]})
