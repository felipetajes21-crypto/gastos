#!/usr/bin/env python3
"""Sondagem (temporária) 5: histórico de preços (COTAHIST anual) e gráfico do dia (B3)."""
import io, json, time, urllib.request, zipfile
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36"}
def get(u, h=None, timeout=120):
    t = time.time()
    r = urllib.request.urlopen(urllib.request.Request(u, headers={**UA, **(h or {})}), timeout=timeout)
    b = r.read()
    return r, b, round(time.time() - t, 1)
for ano in (2026, 2025, 2021):
    u = f"https://bvmf.bmfbovespa.com.br/InstDados/SerHist/COTAHIST_A{ano}.ZIP"
    try:
        r, b, dt = get(u, timeout=300)
        z = zipfile.ZipFile(io.BytesIO(b)); n = z.namelist()[0]
        t = time.time(); txt = z.read(n).decode("latin1").splitlines()
        vista = [l for l in txt if l[:2] == "01" and l[24:27] == "010"]
        petr = [l for l in vista if l[12:24].strip() == "PETR4"]
        print(ano, "zip", len(b), "bytes em", dt, "s; linhas", len(txt), "à vista", len(vista), "PETR4", len(petr), "primeira", petr[0][2:10] if petr else None, "última", petr[-1][2:10] if petr else None, "ler", round(time.time() - t, 1), "s")
        if petr:
            l = petr[-1]; print("  abert", int(l[56:69]) / 100, "max", int(l[69:82]) / 100, "min", int(l[82:95]) / 100, "fech", int(l[108:121]) / 100, "fatcot", l[210:217])
    except Exception as e:
        print(ano, "FALHOU", e)
for u in ("https://cotacao.b3.com.br/mds/api/v1/DailyFluctuationHistory/PETR4",
          "https://cotacao.b3.com.br/mds/api/v1/instrumentQuotation/PETR4",
          "https://query1.finance.yahoo.com/v8/finance/chart/PETR4.SA?range=1d&interval=5m",
          "https://brapi.dev/api/quote/PETR4?range=1d&interval=5m",
          "https://brapi.dev/api/quote/list?search=PETR4&limit=1"):
    try:
        r, b, dt = get(u, {"Origin": "https://felipetajes21-crypto.github.io"}, 30)
        print(u, r.status, "CORS:", r.headers.get("Access-Control-Allow-Origin"), "cache:", r.headers.get("Cache-Control"), dt, "s", b[:400])
    except Exception as e:
        print(u, "FALHOU", e, getattr(e, "headers", {}) and e.headers.get("Access-Control-Allow-Origin"))
