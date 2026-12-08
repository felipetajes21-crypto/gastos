#!/usr/bin/env python3
"""Sondagem (temporária) 4: roda o robô de ativos de verdade e mostra o resultado."""
import gzip, json, os, subprocess, sys, urllib.request
os.makedirs("/tmp/s", exist_ok=True)
import time; t0 = time.time(); subprocess.run([sys.executable, "scripts/ativos.py", "/tmp/s"], check=False); print("TEMPO", round(time.time() - t0), "s")
a = json.load(open("/tmp/s/ativos.json", encoding="utf-8"))
raw = open("/tmp/s/ativos.json", "rb").read()
print("ativos.json", len(raw), "bytes, gzip", len(gzip.compress(raw)), "fechamento", a["fechamento"], "aoVivo", a["aoVivo"])
from collections import Counter
print(Counter(v[1] for v in a["a"].values()))
for t in ("PETR4", "VALE3", "TAEE11", "MXRF11", "BOVA11", "AAPL34", "ITSA4", "KLBN11", "HGLG11", "SANB11", "BBAS3"):
    print(t, a["a"].get(t))
fs = os.listdir("/tmp/s/proventos")
print("proventos:", len(fs), "arquivos, total", sum(os.path.getsize("/tmp/s/proventos/" + f) for f in fs), "bytes")
for t in ("PETR4", "TAEE11", "MXRF11", "ITSA4", "BBAS3", "KLBN11", "BOVA11", "AAPL34"):
    p = f"/tmp/s/proventos/{t}.json"
    if os.path.exists(p):
        j = json.load(open(p)); print(t, len(j["e"]), "eventos", j["e"][:4], "ações:", j["s"][:3])
    else:
        print(t, "sem arquivo")
for u in ("https://brapi.dev/api/quote/list?search=PETR4&limit=3", "https://brapi.dev/api/quote/list?search=MXRF11&limit=3&sortBy=volume"):
    try:
        print(u, urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0", "Origin": "https://felipetajes21-crypto.github.io"}), timeout=30).read()[:300])
    except Exception as e:
        print(u, "FALHOU", e)
