import re


def phone_memory(name: str, version: str) -> dict[str, str]:
    for text in (version, name):
        pair = re.search(r"(\d+)\s*GB\s*/\s*(\d+)\s*(GB|TB)\b", text, re.I)
        if pair:
            ram, storage, unit = pair.groups()
            return {"RAM": f"{ram} GB", "Dung lượng": f"{storage} {unit.upper()}"}

    # A single capacity on an iPhone listing describes storage.
    if name.startswith("iPhone"):
        capacity = re.search(r"(\d+)\s*(GB|TB)\b", name, re.I)
        if capacity:
            size, unit = capacity.groups()
            return {"Dung lượng": f"{size} {unit.upper()}"}

    return {}
