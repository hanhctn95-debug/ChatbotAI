import requests
import time
import json
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BASE_DIR / "data" / "raw"
RAW_DIR.mkdir(parents=True, exist_ok=True)


category_list = [
    "dtdd", 
    "laptop", 
    "phu-kien", 
    "dong-ho-thong-minh-ldp", 
    "dong-ho", 
    "may-tinh-bang", 
    "pc-may-in",
]

url = "https://api.thegioididong.com/gw/bus-tgdd-tmdt/api/Cate/GetproductCateV2"
headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
}

for category in category_list:
    file_path = RAW_DIR / f"products_{category}_raw.json"
    payload = {
        "pageIndex": 0,
        "pageSize": 50,
        "provinceId": 1027,
        "urlCate": category,
        "filters": [
            {
                "filterId": 1,
                "filterTypeId": 6,
                "sortName": "FEATURED_PRODUCTS",
                "url": ""
            }
        ]
    }

    all_products = []
    page = 0

    while True:
        payload["pageIndex"] = page
        for attempt in range(3):
            try:
                response = requests.post(url, json=payload, headers=headers, timeout=(10, 60))
                response.raise_for_status()
                break
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as e:
                print(f"Lỗi kết nối lần {attempt + 1} : {e}")
                if attempt == 2:
                    raise
                time.sleep(5)
                

        data = response.json()["data"]
        products = data["products"]

        all_products.extend(products)

        print(f"----{category}-----Trang {page}: {len(products)} sản phẩm")

        if data["remainingQuantity"] == 0 or not products:
            break

        page += 1
        time.sleep(1)

    print("Tổng số sản phẩm:", len(all_products))
    with open(file_path, "w", encoding="utf-8") as f:
        json.dump(all_products, f, ensure_ascii=False, indent=4)
