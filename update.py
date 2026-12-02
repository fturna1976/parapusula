#!/usr/bin/env python3
"""Getiri Karnesi veri güncelleyici.
Kullanım: python3 update.py data.json
- npm'deki @fawazahmed0/currency-api paketinin, data.json'daki son tarihten yeni
  günlük sürümlerini indirir; USD, EUR, BTC (TL) ve gram altın (TL) satırlarını ekler.
- tufe / enag / policy alanlarına dokunmaz (onlar elle, aylık eklenir).
"""
import json, re, sys, io, tarfile, urllib.request

REG = "https://registry.npmjs.org/@fawazahmed0/currency-api"
path = sys.argv[1]
D = json.load(open(path))
last = D["fx"][-1][0]

reg = json.load(urllib.request.urlopen(REG, timeout=60))
vers = [v for v in reg["versions"] if re.match(r"^\d{4}\.\d+\.\d+$", v)]
def iso(v):
    y, m, d = map(int, v.split("."))
    return f"{y:04d}-{m:02d}-{d:02d}"
new = sorted((iso(v), v) for v in vers if iso(v) > last)

added = 0
for day, v in new:
    url = f"{REG}/-/currency-api-{v}.tgz"
    try:
        raw = urllib.request.urlopen(url, timeout=90).read()
        with tarfile.open(fileobj=io.BytesIO(raw)) as tf:
            j = json.load(tf.extractfile("package/v1/currencies/try.min.json"))
        t = j["try"]
        row = [j["date"], round(1 / t["usd"], 4), round(1 / t["eur"], 4),
               round(1 / t["btc"], 0), round(1 / t["xau"] / 31.1034768, 2)]
    except Exception as e:
        print("atlandı", v, e)
        continue
    prev = D["fx"][-1]
    if row[0] <= prev[0]:
        continue
    if any(abs(row[k] / prev[k] - 1) > 0.25 for k in range(1, 5)):
        print("şüpheli sıçrama, atlandı", row)
        continue
    D["fx"].append(row)
    added += 1

# Haftalık TL mevduat faizi (TCMB EVDS TP.TRY.MT02, Endeks24 derlemesi)
try:
    csv = urllib.request.urlopen("https://www.endeks24.com/gostergeler/mevduat-faizi.csv", timeout=60).read().decode("utf-8")
    rows = []
    for line in csv.splitlines():
        parts = line.strip().split(",")
        if len(parts) == 2 and re.match(r"^\d{4}-\d{2}-\d{2}$", parts[0]) and parts[0] >= "2024-01-01":
            v = float(parts[1])
            if 5 < v < 150:
                rows.append([parts[0], v])
    if len(rows) >= len(D.get("dep", [])):
        D["dep"] = rows
        print("mevduat faizi son:", rows[-1])
except Exception as e:
    print("mevduat faizi alınamadı", e)

# Haftalık TCMB serileri (Endeks24 derlemesi, kaynak TCMB EVDS): brüt rezerv ve yerleşik döviz mevduatı (milyar $)
for key, url, start in [("res", "https://www.endeks24.com/gostergeler/rezervler.csv", "2023-01-01"),
                        ("dth", "https://www.endeks24.com/gostergeler/doviz-mevduati.csv", "2024-01-01")]:
    try:
        csv = urllib.request.urlopen(url, timeout=60).read().decode("utf-8")
        rows = []
        for line in csv.splitlines():
            parts = line.strip().split(",")
            if len(parts) == 2 and re.match(r"^\d{4}-\d{2}-\d{2}$", parts[0]) and parts[0] >= start:
                rows.append([parts[0], round(float(parts[1]), 3)])
        if len(rows) >= len(D.get(key, [])):
            D[key] = rows
            print(key, "son:", rows[-1])
    except Exception as e:
        print(key, "alınamadı", e)

D["updated"] = D["fx"][-1][0]
json.dump(D, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
print("eklenen gün:", added, "son tarih:", D["updated"])
