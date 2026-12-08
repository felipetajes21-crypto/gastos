#!/usr/bin/env python3
"""Baixa do Banco Central a taxa de CADA DIA ÚTIL do CDI e da Selic e grava historico.json para o app.

Com isso o app faz cada dia render com a taxa que valia naquele dia (como os bancos fazem),
em vez de usar a taxa de hoje para o período inteiro.

Séries do SGS (Banco Central), em % ao dia:
  12 = CDI   ·   11 = Selic (over)

Formato (pequeno): datas guardadas como "dias desde o início".
  {"gerado": "...", "inicio": "2022-01-01",
   "cdi":   {"dias": [2, 3, ...], "taxas": [0.034749, ...]},
   "selic": {"dias": [...],     "taxas": [...]}}

Uso: python3 scripts/historico.py historico.json [--teste arquivo-com-respostas.json]
Só usa a biblioteca padrão do Python. Se o Banco Central não responder, não grava nada
(o app continua com o histórico que já tinha guardado).
"""
import json
import sys
import time
import urllib.request
from datetime import date, datetime, timedelta, timezone

UA = {"User-Agent": "Mozilla/5.0 (gastos-app; +https://github.com/felipetajes21-crypto/gastos)", "Accept": "application/json",
      "Cache-Control": "no-cache", "Pragma": "no-cache"}   # sem isso o Banco Central às vezes responde 304 sem conteúdo
BRT = timezone(timedelta(hours=-3))
URL = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.{serie}/dados?formato=json&dataInicial={de}&dataFinal={ate}"
ULTIMOS = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.{serie}/dados/ultimos/20?formato=json"
SERIES = {"cdi": 12, "selic": 11}
ANOS = 5   # do começo de (ano atual − 4) até hoje


def baixar(url, tentativas=3):
    erro = None
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001
            erro = e
            time.sleep(5 * (i + 1))
            url = url.split("&_=")[0] + f"&_={int(time.time())}"   # nova tentativa com endereço diferente (fura cache)
    raise RuntimeError(f"{url}: {erro}")


def serie(nome, codigo, inicio, hoje, respostas=None):
    """Busca ano a ano (o Banco Central limita o tamanho de cada consulta)."""
    pontos = {}
    for ano in range(inicio.year, hoje.year + 1):
        de = max(inicio, date(ano, 1, 1)); ate = min(hoje, date(ano, 12, 31))
        if respostas is not None:
            dados = respostas[f"{nome}-{ano}"]
        else:
            try:
                dados = baixar(URL.format(serie=codigo, de=de.strftime("%d/%m/%Y"), ate=ate.strftime("%d/%m/%Y")))
            except Exception as e:  # noqa: BLE001
                # o Banco Central às vezes recusa o ano inteiro (ex.: "304"): tenta mês a mês
                print(f"  {nome} {ano}: {e} · tentando mês a mês", file=sys.stderr)
                dados = []
                for mes in range(de.month, ate.month + 1):
                    m0 = max(de, date(ano, mes, 1))
                    m1 = min(ate, date(ano + (mes == 12), mes % 12 + 1, 1) - timedelta(days=1))
                    try:
                        dados += baixar(URL.format(serie=codigo, de=m0.strftime("%d/%m/%Y"), ate=m1.strftime("%d/%m/%Y")))
                    except Exception:  # noqa: BLE001
                        if (hoje - m1).days > 7:
                            raise
                        # só o mês atual falhou: os últimos dias vêm do endereço "últimos 20"
                        dados += [p for p in baixar(ULTIMOS.format(serie=codigo))
                                  if datetime.strptime(p["data"], "%d/%m/%Y").date() >= m0]
        for p in dados:
            d = datetime.strptime(p["data"], "%d/%m/%Y").date()
            v = float(str(p["valor"]).replace(",", "."))
            if not (0 <= v < 0.2):
                raise RuntimeError(f"{nome} {d}: taxa estranha {v}")
            pontos[d] = v
    if len(pontos) < 100:
        raise RuntimeError(f"{nome}: só {len(pontos)} dias")
    return pontos


def main(path, teste=None):
    hoje = datetime.now(BRT).date()
    inicio = date(hoje.year - (ANOS - 1), 1, 1)
    respostas = None
    if teste:
        with open(teste, encoding="utf-8") as f:
            t = json.load(f)
        respostas, hoje, inicio = t["respostas"], date.fromisoformat(t["hoje"]), date.fromisoformat(t["inicio"])
    out = {"gerado": datetime.now(BRT).isoformat(timespec="minutes"), "fonte": "Banco Central (SGS 12 e 11)", "inicio": inicio.isoformat()}
    for nome, codigo in SERIES.items():
        try:
            pts = serie(nome, codigo, inicio, hoje, respostas)
        except Exception as e:  # noqa: BLE001
            print(f"Histórico do {nome} falhou: {e}", file=sys.stderr)
            return 1
        dias = sorted(pts)
        out[nome] = {"dias": [(d - inicio).days for d in dias], "taxas": [pts[d] for d in dias]}
        print(f"OK {nome}: {len(dias)} dias, de {dias[0]} a {dias[-1]} (último {pts[dias[-1]]}% ao dia)")
        # resumo para conferir no registro do robô: taxa média de cada mês, em % ao ano
        meses = {}
        for d in dias:
            meses.setdefault(d.strftime("%Y-%m"), []).append(pts[d])
        print("  " + " ".join(f"{m}:{((1 + sum(v) / len(v) / 100) ** 252 - 1) * 100:.2f}" for m, v in sorted(meses.items())[-14:]))
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    return 0


if __name__ == "__main__":
    args = sys.argv[1:]
    teste = None
    if "--teste" in args:
        i = args.index("--teste"); teste = args[i + 1]; del args[i:i + 2]
    sys.exit(main(args[0] if args else "historico.json", teste))
