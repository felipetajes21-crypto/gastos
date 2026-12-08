#!/usr/bin/env python3
"""Histórico de preços de todos os ativos à vista da B3, para o gráfico da tela do ativo.

Gera precos/<TICKER>.json: fechamento de cada pregão do último ano e de cada semana dos 5 anos
anteriores, já ajustado por desdobramentos, grupamentos e bonificações (para o gráfico não dar
"degrau"). O app só baixa o arquivo do ativo que você abrir.

Fonte (oficial e grátis): arquivos COTAHIST da B3 — um por ano (COTAHIST_A2025.ZIP, ~90 MB) e um
por dia (COTAHIST_D08122026.ZIP). Os anos são baixados uma vez só e guardados já resumidos na pasta
de cache (actions/cache); depois disso só entram os arquivos de cada dia novo.

Uso: python3 scripts/precos.py [pasta-de-saída] [--cache pasta] [--teste pasta-com-arquivos]
Só usa a biblioteca padrão do Python.
"""
import gzip
import io
import json
import math
import os
import sys
import time
import urllib.request
import zipfile
from datetime import date, datetime, timedelta, timezone

UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"}
BRT = timezone(timedelta(hours=-3))
ANO = "https://bvmf.bmfbovespa.com.br/InstDados/SerHist/COTAHIST_A{a}.ZIP"
DIA = "https://bvmf.bmfbovespa.com.br/InstDados/SerHist/COTAHIST_D{d:%d%m%Y}.ZIP"
ANOS = 5           # quanto de histórico
DIARIO = 400       # últimos dias com um ponto por pregão (antes disso, um por semana)


def baixar(url, timeout=600, tentativas=2):
    erro = None
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            erro = e
        except Exception as e:  # noqa: BLE001
            erro = e
        time.sleep(3 * (i + 1))
    raise RuntimeError(f"{url}: {erro}")


def ler(linhas):
    """Linhas do COTAHIST → {ticker: {aaaammdd: fechamento}} (só mercado à vista)."""
    out = {}
    for ln in linhas:
        if len(ln) < 245 or ln[:2] != "01" or ln[24:27] != "010":
            continue
        t = ln[12:24].strip()
        if not (4 < len(t) < 7) or not t[4:].isdigit():
            continue
        fat = int(ln[210:217] or 1) or 1
        out.setdefault(t, {})[int(ln[2:10])] = round(int(ln[108:121]) / 100 / fat, 4)
    return out


def texto_zip(b):
    z = zipfile.ZipFile(io.BytesIO(b))
    return z.read(z.namelist()[0]).decode("latin-1").splitlines()


class Fontes:
    def __init__(self, teste=None):
        self.teste = teste

    def ano(self, a):
        if self.teste:
            f = os.path.join(self.teste, f"COTAHIST_A{a}.TXT")
            return open(f, encoding="latin-1").read().splitlines() if os.path.exists(f) else None
        b = baixar(ANO.format(a=a))
        return texto_zip(b) if b else None

    def dia(self, d):
        if self.teste:
            f = os.path.join(self.teste, f"COTAHIST_D{d:%d%m%Y}.TXT")
            return open(f, encoding="latin-1").read().splitlines() if os.path.exists(f) else None
        b = baixar(DIA.format(d=d), timeout=60)
        return texto_zip(b) if b else None


def guardar(caminho, dados):
    with gzip.open(caminho, "wt", encoding="utf-8") as fp:
        json.dump(dados, fp, separators=(",", ":"))


def abrir(caminho):
    with gzip.open(caminho, "rt", encoding="utf-8") as fp:
        return json.load(fp)


def juntar(base, novo):
    for t, s in novo.items():
        base.setdefault(t, {}).update({int(k): v for k, v in s.items()})


def ajustar(serie, eventos):
    """Divide os preços de antes de cada desdobramento/grupamento/bonificação pelo fator, para o gráfico
    ficar contínuo. Só aplica quando o salto do preço no dia confirma o evento (os fatores da B3 vêm em
    formatos diferentes para cada tipo)."""
    dias = sorted(serie)
    for dc, tipo, f in eventos:
        if not f:
            continue
        m = 1 + f / 100 if tipo in ("S", "B") else (f if f < 1 else 1 / f)
        lim = int(dc.replace("-", ""))
        antes = [d for d in dias if d <= lim]
        depois = [d for d in dias if d > lim]
        if not antes or not depois or m <= 0 or abs(math.log(m)) < 0.005:
            continue
        r = serie[depois[0]] / serie[antes[-1]] if serie[antes[-1]] else 1
        if abs(math.log(r * m)) < abs(math.log(r)):     # o ajuste aproxima os dois lados: é o evento
            for d in antes:
                serie[d] = serie[d] / m


def resumir(serie, hoje):
    """Um ponto por pregão nos últimos DIARIO dias; antes disso, o último pregão de cada semana."""
    lim = int((hoje - timedelta(days=DIARIO)).strftime("%Y%m%d"))
    pts = []
    dias = sorted(serie)
    for i, d in enumerate(dias):
        if d >= lim:
            pts.append(d)
            continue
        dt = date(d // 10000, d // 100 % 100, d % 100)
        prox = dias[i + 1] if i + 1 < len(dias) else None
        sem = dt.isocalendar()[:2]
        if prox is None or prox >= lim or date(prox // 10000, prox // 100 % 100, prox % 100).isocalendar()[:2] != sem:
            pts.append(d)
    if not pts:
        return None
    base = date(pts[0] // 10000, pts[0] // 100 % 100, pts[0] % 100)
    ant, delta = base, []
    for d in pts:
        dt = date(d // 10000, d // 100 % 100, d % 100)
        delta.append((dt - ant).days)
        ant = dt
    casas = 2 if min(serie[d] for d in pts) >= 1 else 4
    return {"b": base.isoformat(), "d": delta, "c": [round(serie[d], casas) for d in pts]}


def main(saida=".", cache="precos-cache", teste=None):
    hoje = datetime.now(BRT).date()
    if teste and os.path.exists(os.path.join(teste, "hoje.txt")):
        hoje = date.fromisoformat(open(os.path.join(teste, "hoje.txt")).read().strip())
    f = Fontes(teste)
    os.makedirs(cache, exist_ok=True)
    inicio = hoje.year - ANOS
    dados = {}
    # 1) anos: baixados uma vez e guardados resumidos no cache
    for a in range(inicio, hoje.year + 1):
        arq = os.path.join(cache, f"A{a}.json.gz")
        if not os.path.exists(arq):
            t0 = time.time()
            try:
                linhas = f.ano(a)
            except Exception as e:  # noqa: BLE001
                print(f"ano {a}: {e}", file=sys.stderr)
                continue
            if linhas is None:
                print(f"ano {a}: não encontrado", file=sys.stderr)
                continue
            guardar(arq, ler(linhas))
            print(f"ano {a}: baixado em {time.time() - t0:.0f} s")
        juntar(dados, abrir(arq))
    if not dados:
        print("nenhum ano de histórico", file=sys.stderr)
        return 1
    # 2) dias depois do último pregão do arquivo do ano (o arquivo anual da B3 atrasa alguns dias)
    ultimo = max(max(s) for s in dados.values())
    d = date(ultimo // 10000, ultimo // 100 % 100, ultimo % 100) + timedelta(days=1)
    novos = 0
    while d <= hoje:
        if d.weekday() < 5:
            arq = os.path.join(cache, f"D{d:%Y%m%d}.json.gz")
            if os.path.exists(arq):
                juntar(dados, abrir(arq))
            else:
                try:
                    linhas = f.dia(d)
                except Exception as e:  # noqa: BLE001
                    linhas = None
                    print(f"dia {d}: {e}", file=sys.stderr)
                if linhas:
                    lido = ler(linhas)
                    guardar(arq, lido)
                    juntar(dados, lido)
                    novos += 1
        d += timedelta(days=1)
    # arquivos de dia que já entraram no arquivo do ano não precisam mais ficar no cache
    for nome in os.listdir(cache):
        if nome.startswith("D") and int(nome[1:9]) <= ultimo:
            os.remove(os.path.join(cache, nome))
    # 3) um arquivo por ativo negociado nos últimos 30 dias
    pasta = os.path.join(saida, "precos")
    os.makedirs(pasta, exist_ok=True)
    recente = int((hoje - timedelta(days=30)).strftime("%Y%m%d"))
    lim = int((hoje - timedelta(days=365 * ANOS + 7)).strftime("%Y%m%d"))
    feitos = 0
    for t, s in dados.items():
        if max(s) < recente:
            continue
        serie = {d: v for d, v in s.items() if d >= lim and v > 0}
        prov = os.path.join(saida, "proventos", f"{t}.json")
        if os.path.exists(prov):
            try:
                ajustar(serie, json.load(open(prov, encoding="utf-8")).get("s", []))
            except Exception:  # noqa: BLE001
                pass
        r = resumir(serie, hoje)
        if not r:
            continue
        r["t"] = t
        with open(os.path.join(pasta, f"{t}.json"), "w", encoding="utf-8") as fp:
            json.dump(r, fp, separators=(",", ":"))
        feitos += 1
    ult = max(max(s) for s in dados.values())
    print(f"precos: {feitos} ativos, último pregão {ult}, {novos} dia(s) novo(s) baixado(s)")
    return 0


if __name__ == "__main__":
    args = sys.argv[1:]
    teste = cache = None
    if "--teste" in args:
        i = args.index("--teste"); teste = args[i + 1]; del args[i:i + 2]
    if "--cache" in args:
        i = args.index("--cache"); cache = args[i + 1]; del args[i:i + 2]
    saida = args[0] if args else "."
    sys.exit(main(saida, cache or os.path.join(saida, "precos-cache"), teste))
