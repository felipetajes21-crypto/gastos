#!/usr/bin/env python3
"""Sondagem (temporária) 2: brapi (lista completa, CORS, proventos sem token), FIIs na B3, ritmo da B3, COTAHIST."""
import base64
import collections
import io
import json
import sys
import time
import urllib.request
import zipfile
from datetime import date, timedelta

UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
      "Accept": "application/json,text/plain,*/*", "Cache-Control": "no-cache",
      "Origin": "https://felipetajes21-crypto.github.io", "Referer": "https://felipetajes21-crypto.github.io/"}


def get(url, timeout=40):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, dict(r.headers), r.read()


def tenta(nome, url, mostra=600, cab=False):
    try:
        st, h, corpo = get(url)
        print(f"\n### {nome}: HTTP {st}, {len(corpo)} bytes")
        if cab:
            print({k: v for k, v in h.items() if k.lower().startswith(("access-control", "cache", "age", "x-"))})
        if mostra:
            print(corpo[:mostra].decode("utf-8", "replace"))
        return corpo
    except Exception as e:  # noqa: BLE001
        print(f"\n### {nome}: FALHOU {e}")
        return None


def b64(o):
    return base64.b64encode(json.dumps(o).encode()).decode()


c = tenta("brapi lista completa", "https://brapi.dev/api/quote/list", 0, cab=True)
if c:
    j = json.loads(c)
    s = j.get("stocks", [])
    print("total", len(s), collections.Counter(x.get("type") for x in s))
    for t in ("MXRF11", "HGLG11", "BOVA11", "AAPL34", "BBDC4", "TAEE11", "KNRI11", "IVVB11"):
        print(t, [x for x in s if x.get("stock") == t][:1])
    print([k for k in j.keys()])
c = tenta("brapi lista pag 2 limit 100", "https://brapi.dev/api/quote/list?page=2&limit=100", 300)
tenta("brapi BBDC4 dividends sem token", "https://brapi.dev/api/quote/BBDC4?dividends=true", 1500, cab=True)
tenta("brapi 2 tickers", "https://brapi.dev/api/quote/BBDC4,ITSA4", 300)
tenta("brapi MXRF11 dividends", "https://brapi.dev/api/quote/MXRF11?dividends=true", 1200)

for nome, url in [
    ("fii lista sem language", "https://sistemaswebb3-listados.b3.com.br/fundsProxy/fundsCall/GetListedFundsSIG/" + b64({"typeFund": 7, "pageNumber": 1, "pageSize": 20})),
    ("fii detalhe MXRF", "https://sistemaswebb3-listados.b3.com.br/fundsProxy/fundsCall/GetDetailFundSIG/" + b64({"typeFund": 7, "cnpj": "0", "identifierFund": "MXRF"})),
    ("fii supplement MXRF", "https://sistemaswebb3-listados.b3.com.br/fundsProxy/fundsCall/GetListedSupplementFunds/" + b64({"cnpj": "97521225000125", "identifierFund": "MXRF", "typeFund": 7})),
    ("fii supplement MXRF cnpj0", "https://sistemaswebb3-listados.b3.com.br/fundsProxy/fundsCall/GetListedSupplementFunds/" + b64({"cnpj": "0", "identifierFund": "MXRF", "typeFund": 7})),
    ("company supplement MXRF", "https://sistemaswebb3-listados.b3.com.br/listedCompaniesProxy/CompanyCall/GetListedSupplementCompany/" + b64({"issuingCompany": "MXRF", "language": "pt-br"})),
    ("fii eventos MXRF", "https://sistemaswebb3-listados.b3.com.br/fundsProxy/fundsCall/GetListedCashDividends/" + b64({"cnpj": "97521225000125", "identifierFund": "MXRF", "typeFund": 7, "pageNumber": 1, "pageSize": 20})),
    ("etf lista", "https://sistemaswebb3-listados.b3.com.br/fundsProxy/fundsCall/GetListFundDownload/" + b64({"typeFund": 20, "pageNumber": 1, "pageSize": 20})),
]:
    tenta(nome, url, 900)

# ritmo: 25 empresas seguidas
t0 = time.time(); okn = 0
for emp in "VALE ITUB BBDC BBAS ABEV WEGE MGLU B3SA RENT SUZB GGBR ITSA ELET PRIO RADL RAIL HAPV TAEE CMIG SANB KLBN EGIE CPLE SBSP VIVT".split():
    try:
        st, h, corpo = get("https://sistemaswebb3-listados.b3.com.br/listedCompaniesProxy/CompanyCall/GetListedSupplementCompany/" + b64({"issuingCompany": emp, "language": "pt-br"}))
        j = json.loads(corpo); okn += 1
        if emp in ("TAEE", "ITSA"):
            cd = j[0].get("cashDividends", []); print(emp, len(cd), cd[:2], "stock", j[0].get("stockDividends", [])[:2])
    except Exception as e:  # noqa: BLE001
        print(emp, "falhou", e)
print(f"\n25 empresas: {okn} ok em {time.time() - t0:.1f}s")

for k in range(1, 6):
    d = date.today() - timedelta(days=k)
    if d.weekday() >= 5:
        continue
    st, h, corpo = get(f"https://bvmf.bmfbovespa.com.br/InstDados/SerHist/COTAHIST_D{d:%d%m%Y}.ZIP")
    z = zipfile.ZipFile(io.BytesIO(corpo))
    linhas = z.read(z.namelist()[0]).decode("latin-1").splitlines()
    cont = collections.Counter()
    ex = {}
    for ln in linhas[1:-1]:
        cont[(ln[10:12], ln[24:27])] += 1
        tick = ln[12:24].strip()
        if tick in ("PETR4", "MXRF11", "BOVA11", "AAPL34", "TAEE11", "HGLG11", "IVVB11", "KNRI11", "PETR4F"):
            ex[tick] = (ln[10:12], ln[24:27], ln[27:39].strip(), ln[39:49].strip(), int(ln[108:121]) / 100, ln[230:242])
    print("\nCOTAHIST", d, "CODBDI/TPMERC:", cont.most_common(25))
    for k2, v in ex.items():
        print(k2, v)
    break
sys.exit(0)
