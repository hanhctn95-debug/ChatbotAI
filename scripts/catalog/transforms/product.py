from .brand import normalize_brand
from .category import normalize_category
from .phone import phone_memory


def normalize_prices(product: dict) -> dict[str, int | None]:
    # Scenario 0 is the only price entry shared by all priced products in this crawl.
    for offer in product.get("productPrices") or []:
        if offer.get("scenario") == 0:
            return {
                "price": int(offer["price"]),
                "original_price": int(offer["sysPrice"]),
            }

    return {"price": None, "original_price": None}


def normalize_specs(product: dict) -> dict[str, str]:
    specs = {}
    code = product["productCode"]
    for group in product.get("lstFilter") or []:
        label = group["label"].removesuffix(" master").strip()
        for option in group.get("values") or []:
            if code in (option.get("productCodes") or []):
                specs[label] = option["name"].strip()
                break

    if product.get("categoryCode") == "13":
        memory = phone_memory(product["name"], specs.get("Phiên bản", ""))
        specs.update(memory)

    return specs


def normalize_highlights(product: dict) -> list[str]:
    highlights = []
    for item in product.get("lstKeySellingPoint") or []:
        label = item.get("label") or ""
        for part in label.split(";"):
            text = part.strip()
            if text and text not in highlights:
                highlights.append(text)

    return highlights


def normalize_product(
    product: dict,
    category_ids: dict[str, str],
    brand_ids: dict[str, str],
) -> dict:
    category = normalize_category(product)
    brand = normalize_brand(product)
    category_id = category_ids[category["source_category_code"]]
    brand_id = brand_ids[brand["source_brand_code"]] if brand else None

    return {
        "product_code": product["productCode"],
        "category_id": category_id,
        "brand_id": brand_id,
        "name": product["name"].strip(),
        "model_name": (product.get("modelName") or "").strip() or None,
        "variant_name": (product.get("variantName") or "").strip() or None,
        "image_url": product["avatar"].strip(),
        **normalize_prices(product),
        "rating": float(product.get("rate") or 0),
        "rating_count": int(product.get("totalRate") or 0),
        "sold_text": (product.get("totalSold") or "").strip() or None,
        "specifications": normalize_specs(product),
        "highlights": normalize_highlights(product),
    }
