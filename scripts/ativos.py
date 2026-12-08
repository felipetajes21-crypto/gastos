#!/usr/bin/env python3
"""Ações, FIIs, ETFs e BDRs da B3 para a carteira do app: lista, cotação e proventos.

Gera:
  ativos.json              todos os ativos à vista: nome, tipo, preço e variação do dia (~1 arquivo, leve)
  proventos/<TICKER>.json  proventos de cada ativo (dividendos, JCP, rendimentos, amortizações) e
                           eventos em ações (desdobramento, grupamento, bonificação). O app só baixa
                           os arquivos dos ativos que você tem.

Fontes (gratuitas, sem chave):
  - B3, arquivo COTAHIST do último pregão: lista oficial de ativos, ISIN e preço de fechamento;
  - brapi.dev (/api/quote/list): preço durante o pregão (atraso de ~15 min) e nomes completos;
  - B3, dados das empresas listadas: proventos em dinheiro e em ações, por código da empresa.
Os proventos são atualizados uma vez por dia (a pasta proventos/ fica guardada no cache do GitHub).

Uso: python3 scripts/ativos.py [pasta-de-saída] [--teste pasta-com-respostas] [--forcar-proventos]
Só usa a biblioteca padrão do Python.
"""
import base64
import io
import json
import os
import re
import sys
import time
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
      "Accept": "application/json,text/plain,*/*", "Cache-Control": "no-cache"}
BRT = timezone(timedelta(hours=-3))
COTAHIST = "https://bvmf.bmfbovespa.com.br/InstDados/SerHist/COTAHIST_D{d:%d%m%Y}.ZIP"
BRAPI = "https://brapi.dev/api/quote/list"
B3_EMPRESA = "https://sistemaswebb3-listados.b3.com.br/listedCompaniesProxy/CompanyCall/GetListedSupplementCompany/{}"

# CODBDI do COTAHIST → tipo (TPMERC 010 = mercado à vista)
BDI = {"02": "acao", "07": "acao", "08": "acao", "22": "acao", "12": "fii", "13": "fii", "14": "fundo", "34": "bdr", "35": "bdr", "36": "bdr"}
TIPO_BRAPI = {"fii": "fii", "etf": "etf", "bdr": "bdr", "stock": "acao", "unit": "acao", "fiagro": "fii", "fiinfra": "fundo"}
# composição das units mais negociadas (ON + PN)
UNITS = {"TAEE11": (1, 2), "SANB11": (1, 1), "KLBN11": (1, 4), "ENGI11": (1, 4), "ALUP11": (1, 2), "SAPR11": (1, 4),
         "BPAC11": (1, 2), "TIET11": (1, 4), "AESB11": (1, 4), "CPLE11": (1, 4), "IGTI11": (1, 2), "BRBI11": (1, 2),
         "ENEV11": (1, 0), "RNEW11": (1, 2), "SULA11": (1, 2), "PPLA11": (1, 2), "MULT11": (1, 2)}
TIPO_PROV = {"DIVIDENDO": "D", "JRS CAP PROPRIO": "J", "RENDIMENTO": "R", "AMORTIZACAO": "A", "RESTITUICAO DE CAPITAL": "A",
             "REST CAP DIN": "A", "AMORTIZACAO RF": "A"}
TIPO_EVENTO = {"DESDOBRAMENTO": "S", "GRUPAMENTO": "G", "BONIFICACAO": "B"}


def baixar(url, tentativas=3, timeout=60):
    erro = None
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            erro = e
            time.sleep(2 * (i + 1))
    raise RuntimeError(f"{url[:120]}: {erro}")


def dbr(s):
    """'07/12/2026' → '2026-12-07'"""
    return datetime.strptime(s.strip(), "%d/%m/%Y").date().isoformat()


def num(s):
    return float(str(s).replace(".", "").replace(",", ".")) if isinstance(s, str) else float(s)


def limpar_nome(n):
    # tira os sufixos jurídicos ("... FUNDO DE INVESTIMENTO IMOBILIÁRIO - FII - RESPONSABILIDADE LIMITADA")
    suf = re.compile(r"[\s-]*(RESPONSABILIDADE LIMITADA|FUNDO DE INVESTIMENTO IMOBILI[AÁ]RIO|FUNDO DE [IÍ]NDICE|FII|CLASSE DE [IÍ]NDICE.*|S\.?/?A\.?|EM COTAS.*)[\s-]*$", re.I)
    n = n.strip()
    while True:
        m = suf.sub("", n).strip(" -")
        if m == n or not m:
            break
        n = m
    return n[:48].strip()


# ── fontes (em modo teste, lidas de arquivos)
class Fontes:
    def __init__(self, teste=None):
        self.teste = teste

    def cotahist(self, hoje):
        for k in range(0, 8):
            d = hoje - timedelta(days=k)
            if d.weekday() >= 5:
                continue
            try:
                if self.teste:
                    f = os.path.join(self.teste, f"COTAHIST_D{d:%d%m%Y}.TXT")
                    if not os.path.exists(f):
                        continue
                    texto = open(f, encoding="latin-1").read()
                else:
                    z = zipfile.ZipFile(io.BytesIO(baixar(COTAHIST.format(d=d), tentativas=1)))
                    texto = z.read(z.namelist()[0]).decode("latin-1")
                return d, texto.splitlines()
            except Exception as e:  # noqa: BLE001
                print(f"COTAHIST {d}: {e}", file=sys.stderr)
        raise RuntimeError("nenhum COTAHIST nos últimos 7 dias")

    def brapi(self):
        if self.teste:
            f = os.path.join(self.teste, "brapi.json")
            return json.load(open(f, encoding="utf-8")) if os.path.exists(f) else None
        return json.loads(baixar(BRAPI, timeout=90))

    def empresa(self, codigo):
        if self.teste:
            f = os.path.join(self.teste, f"empresa-{codigo}.json")
            return json.load(open(f, encoding="utf-8")) if os.path.exists(f) else None
        corpo = baixar(B3_EMPRESA.format(base64.b64encode(json.dumps({"issuingCompany": codigo, "language": "pt-br"}).encode()).decode()), tentativas=2, timeout=20)
        return json.loads(corpo) if corpo.strip() else None


def ler_cotahist(linhas):
    ativos = {}
    for ln in linhas[1:]:
        if len(ln) < 245 or ln[:2] != "01" or ln[24:27] != "010":
            continue
        bdi = ln[10:12]
        if bdi not in BDI:
            continue
        t = ln[12:24].strip()
        if not re.fullmatch(r"[A-Z0-9]{4}\d{1,2}", t):
            continue
        espec = ln[39:49].split()
        ativos[t] = {"nome": ln[27:39].strip(), "espec": espec[0] if espec else "", "tipo": BDI[bdi],
                     "fech": int(ln[108:121]) / 100, "isin": ln[230:242],
                     "vol": int(ln[170:188] or 0) // 100}   # volume financeiro do dia (R$), para ordenar a busca
    return ativos


def montar_ativos(f, hoje):
    dia, linhas = f.cotahist(hoje)
    ativos = ler_cotahist(linhas)
    print(f"COTAHIST {dia}: {len(ativos)} ativos à vista")
    ao_vivo = {}
    try:
        b = f.brapi()
        for s in (b or {}).get("stocks", []):
            if s.get("stock") and s.get("close") is not None:
                ao_vivo[s["stock"]] = s
        print(f"brapi: {len(ao_vivo)} cotações")
    except Exception as e:  # noqa: BLE001
        print(f"brapi falhou ({e}); usando só o fechamento", file=sys.stderr)
    out = {}
    for t, a in sorted(ativos.items()):
        v = ao_vivo.get(t, {})
        tipo = TIPO_BRAPI.get(v.get("subType") or "", a["tipo"])
        if tipo == "fundo" and a["tipo"] == "fii":
            tipo = "fii"
        nome = limpar_nome(v["name"]) if v.get("name") and v["name"] != t else f"{a['nome'].title()} {a['espec']}".strip()
        preco = float(v["close"]) if v.get("close") else a["fech"]
        var = round(float(v["change"]), 2) if v.get("change") is not None and v.get("close") else None
        vol = int(v["volume"] * preco) if isinstance(v.get("volume"), (int, float)) and v["volume"] > 0 else a["vol"]
        out[t] = [nome, tipo, round(preco, 4), var, a["fech"], vol]
    return dia, ativos, out, bool(ao_vivo)


def proventos(f, ativos, pasta, hoje):
    """Um arquivo por ativo. Ativos com o mesmo ISIN (ex.: PETR4 e PETR4F) não existem aqui: só mercado à vista."""
    por_isin = {}
    for t, a in ativos.items():
        por_isin.setdefault(a["isin"], []).append(t)
    codigos = sorted({t[:4] for t in ativos})
    os.makedirs(pasta, exist_ok=True)
    feitos = falhas = 0
    # várias empresas ao mesmo tempo (uma por vez levaria uns 15 minutos)
    def pega(cod):
        try:
            return cod, f.empresa(cod), None
        except Exception as e:  # noqa: BLE001
            return cod, None, e
    with ThreadPoolExecutor(max_workers=1 if f.teste else 8) as ex:
        respostas = list(ex.map(pega, codigos))
    for i, (cod, j, erro) in enumerate(respostas):
        if erro:
            falhas += 1
            if falhas <= 5:
                print(f"  {cod}: {erro}", file=sys.stderr)
            continue
        if not j:
            continue
        info = j[0] if isinstance(j, list) else j
        ev_isin = {}
        for c in info.get("cashDividends") or []:
            try:
                tipo = TIPO_PROV.get((c.get("label") or "").strip().upper(), "O")
                ev_isin.setdefault(c["isinCode"], []).append((dbr(c["lastDatePrior"]), dbr(c["paymentDate"]) if c.get("paymentDate") else "", round(num(c["rate"]), 10), tipo))
            except Exception:  # noqa: BLE001
                continue
        acoes_isin = {}
        for c in info.get("stockDividends") or []:
            try:
                tipo = TIPO_EVENTO.get((c.get("label") or "").strip().upper())
                if tipo:
                    acoes_isin.setdefault(c["isinCode"], []).append((dbr(c["lastDatePrior"]), tipo, round(num(c["factor"]), 10)))
            except Exception:  # noqa: BLE001
                continue
        tickers = [t for t in ativos if t[:4] == cod]
        for t in tickers:
            ev = list(ev_isin.get(ativos[t]["isin"], []))
            st = list(acoes_isin.get(ativos[t]["isin"], []))
            if not ev and t in UNITS:
                # unit: soma ON × a + PN × b do mesmo evento
                on, pn = UNITS[t]
                isin_on = next((ativos[x]["isin"] for x in tickers if x.endswith("3")), None)
                isin_pn = next((ativos[x]["isin"] for x in tickers if x.endswith("4")), None)
                soma = {}
                for isin, qtd in ((isin_on, on), (isin_pn, pn)):
                    for (dc, pg, v, tp) in ev_isin.get(isin, []) if isin and qtd else []:
                        soma[(dc, pg, tp)] = soma.get((dc, pg, tp), 0) + v * qtd
                ev = [(dc, pg, round(v, 10), tp) for (dc, pg, tp), v in soma.items()]
            if not ev and not st:
                continue
            with open(os.path.join(pasta, f"{t}.json"), "w", encoding="utf-8") as fp:
                json.dump({"t": t, "e": sorted(set(ev), reverse=True), "s": sorted(set(st), reverse=True)}, fp, separators=(",", ":"))
            feitos += 1
    with open(os.path.join(pasta, "_gerado.txt"), "w") as fp:
        fp.write(hoje.isoformat())
    print(f"proventos: {feitos} ativos com proventos/eventos ({len(codigos)} empresas, {falhas} falharam)")
    if falhas > len(codigos) / 2:
        raise RuntimeError("a maioria das empresas falhou")


def main(saida=".", teste=None, forcar=False):
    hoje = datetime.now(BRT).date()
    if teste and os.path.exists(os.path.join(teste, "hoje.txt")):
        hoje = date.fromisoformat(open(os.path.join(teste, "hoje.txt")).read().strip())
    f = Fontes(teste)
    try:
        dia, ativos, lista, ao_vivo = montar_ativos(f, hoje)
    except Exception as e:  # noqa: BLE001
        print(f"Ativos falharam: {e}", file=sys.stderr)
        return 1
    out = {"gerado": datetime.now(BRT).isoformat(timespec="minutes"), "fechamento": dia.isoformat(), "aoVivo": ao_vivo,
           "campos": ["nome", "tipo", "preço", "variação do dia %", "fechamento do último pregão", "volume R$"], "a": lista}
    with open(os.path.join(saida, "ativos.json"), "w", encoding="utf-8") as fp:
        json.dump(out, fp, ensure_ascii=False, separators=(",", ":"))
    print(f"ativos.json: {len(lista)} ativos · preços {'do pregão (brapi)' if ao_vivo else f'de fechamento ({dia})'}")
    pasta = os.path.join(saida, "proventos")
    marca = os.path.join(pasta, "_gerado.txt")
    if forcar or not os.path.exists(marca) or open(marca).read().strip() != hoje.isoformat():
        try:
            proventos(f, ativos, pasta, hoje)
        except Exception as e:  # noqa: BLE001
            print(f"Proventos falharam: {e} (fica a versão anterior)", file=sys.stderr)
    else:
        print("proventos: já atualizados hoje")
    return 0


if __name__ == "__main__":
    args = sys.argv[1:]
    teste = None
    forcar = "--forcar-proventos" in args
    args = [a for a in args if a != "--forcar-proventos"]
    if "--teste" in args:
        i = args.index("--teste"); teste = args[i + 1]; del args[i:i + 2]
    sys.exit(main(args[0] if args else ".", teste, forcar))
