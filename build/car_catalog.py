"""Optional static vehicle catalogue for previews without a /findcar backend."""
import csv
import gzip
import json
import re
from collections import defaultdict
from pathlib import Path


def _rows(folder, table):
    with gzip.open(Path(folder) / f"exist_{table}.tsv.gz", "rt", encoding="utf-8") as file:
        yield from csv.DictReader(file, delimiter="\t", quoting=csv.QUOTE_NONE)


def export_catalog(folder, dest, brands):
    """Export just public vehicle specifications from the emulator reference tables."""
    dest.mkdir(parents=True, exist_ok=True)
    by_brand = defaultdict(list)
    by_model = {}
    for row in _rows(folder, "models"):
        model = {k: row[k] for k in ("id", "name", "year_start", "year_end")}
        model["types"] = []
        by_brand[row["parent_id"]].append(model)
        by_model[row["id"]] = model
    for row in _rows(folder, "modifications"):
        model = by_model.get(row["parent_id"])
        if model is None:
            continue
        spec = json.loads(row["json"]) or {}
        years = re.findall(r"\b\d{4}\b", spec.get("Даты выпуска", ""))
        power = spec.get("Мощность, л.с.", "").strip()
        name = row["name"] + (f" · {power} л.с." if power else "")
        model["types"].append({"id": row["id"], "name": name, "years": years})
    for brand in brands:
        key = str(int(brand["id"]))
        models = sorted(by_brand[key], key=lambda m: int(m["year_start"]) if m["year_start"].isdigit() else 0, reverse=True)
        (dest / f"{key}.json").write_text(json.dumps(models, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
