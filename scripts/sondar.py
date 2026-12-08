#!/usr/bin/env python3
"""Sondagem (temporária): testa quais fontes gratuitas de cotação e proventos da B3 respondem do GitHub."""
import base64
import io
import json
import sys
import urllib.request
import zipfile
from datetime import date, timedelta

UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
      "Accept": "application/json,text/plain,*/*", "Cache-Control": "no-cache"}


def get(url, timeout=40):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


def tenta(nome, url, mostra=600, binario=False):
    try:
        st, corpo = get(url)
        print(f"\n### {nome}: HTTP {st}, {len(corpo)} bytes")
        if not binario:
            print(corpo[:mostra].decode("utf-8", "replace"))
        return corpo
    except Exception as e:  # noqa: BLE001
        print(f"\n### {nome}: FALHOU {e}")
        return None


def b64(o):
    return base64.b64encode(json.dumps(o).encode()).decode()


tenta("brapi lista (sem token)", "https://brapi.dev/api/quote/list?limit=5")
tenta("brapi quote PETR4 (sem token)", "https://brapi.dev/api/quote/PETR4?dividends=true")
tenta("brapi available", "https://brapi.dev/api/available", 300)
tenta("yahoo chart PETR4 div", "https://query1.finance.yahoo.com/v8/finance/chart/PETR4.SA?range=2y&interval=1mo&events=div%2Csplit", 1500)
tenta("yahoo chart MXRF11 div", "https://query2.finance.yahoo.com/v8/finance/chart/MXRF11.SA?range=1y&interval=1mo&events=div", 1200)
tenta("yahoo spark 3", "https://query1.finance.yahoo.com/v7/finance/spark?symbols=PETR4.SA,VALE3.SA,ITUB4.SA&range=1d&interval=1d", 800)
tenta("yahoo spark 20", "https://query1.finance.yahoo.com/v7/finance/spark?symbols=" + ",".join(f"{t}.SA" for t in "PETR4 VALE3 ITUB4 BBDC4 BBAS3 ABEV3 WEGE3 MGLU3 B3SA3 RENT3 SUZB3 GGBR4 ITSA4 ELET3 PRIO3 RADL3 RAIL3 HAPV3 MXRF11 HGLG11".split()) + "&range=1d&interval=1d", 400)
tenta("b3 cotacao PETR4", "https://cotacao.b3.com.br/mds/api/v1/instrumentQuotation/PETR4", 800)
tenta("b3 flutuacao PETR4", "https://cotacao.b3.com.br/mds/api/v1/DailyFluctuationHistory/PETR4", 500)
tenta("b3 empresas pag1", "https://sistemaswebb3-listados.b3.com.br/listedCompaniesProxy/CompanyCall/GetInitialCompanies/" + b64({"language": "pt-br", "pageNumber": 1, "pageSize": 20}), 800)
tenta("b3 proventos PETR", "https://sistemaswebb3-listados.b3.com.br/listedCompaniesProxy/CompanyCall/GetListedSupplementCompany/" + b64({"issuingCompany": "PETR", "language": "pt-br"}), 2000)
tenta("b3 fii lista", "https://sistemaswebb3-listados.b3.com.br/fundsProxy/fundsCall/GetListedFundsSIG/" + b64({"language": "pt-br", "typeFund": 7, "pageNumber": 1, "pageSize": 20}), 800)
tenta("b3 fii proventos MXRF", "https://sistemaswebb3-listados.b3.com.br/fundsProxy/fundsCall/GetListedCashDividends/" + b64({"cnpj": "97521225000125", "identifierFund": "MXRF", "language": "pt-br", "pageNumber": 1, "pageSize": 20, "typeFund": 7}), 1200)
# COTAHIST diário (preço de fechamento de TODOS os ativos)
for k in range(1, 6):
    d = date.today() - timedelta(days=k)
    if d.weekday() >= 5:
        continue
    corpo = tenta(f"COTAHIST {d}", f"https://bvmf.bmfbovespa.com.br/InstDados/SerHist/COTAHIST_D{d:%d%m%Y}.ZIP", binario=True)
    if corpo:
        try:
            z = zipfile.ZipFile(io.BytesIO(corpo))
            linhas = z.read(z.namelist()[0]).decode("latin-1").splitlines()
            print(len(linhas), "linhas")
            vistos = 0
            for ln in linhas[1:]:
                if ln[10:12] == "02" and ln[24:27] in ("010", "020"):
                    tick = ln[12:24].strip()
                    if tick in ("PETR4", "MXRF11", "VALE3", "BOVA11", "AAPL34") or vistos < 3:
                        print(tick, ln[39:49].strip(), ln[27:39].strip(), "esp", ln[49:52], "fech", int(ln[108:121]) / 100)
                        vistos += 1
        except Exception as e:  # noqa: BLE001
            print("zip:", e)
        break
sys.exit(0)
