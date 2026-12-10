#!/usr/bin/env python3
"""Sondagem (temporária) 8: fontes grátis de preço de cripto (sem chave)."""
import json, time, urllib.request
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36", "Origin": "https://felipetajes21-crypto.github.io", "Accept": "application/json"}
def get(u):
    t = time.time()
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30)
        b = r.read()
        print(f"OK {r.status} {round(time.time()-t,1)}s CORS={r.headers.get('Access-Control-Allow-Origin')} cache={r.headers.get('Cache-Control')} {len(b)}B {u}")
        return b
    except Exception as e:
        h = getattr(e, "headers", None)
        print(f"FALHOU {u}: {e} CORS={h and h.get('Access-Control-Allow-Origin')} corpo={getattr(e, 'read', lambda: b'')()[:200]}")
        return None
b = get("https://api.coingecko.com/api/v3/coins/markets?vs_currency=brl&order=market_cap_desc&per_page=250&page=1&price_change_percentage=24h")
if b:
    j = json.loads(b); print("  ", len(j), "moedas;", [(x["symbol"], x["id"], x["current_price"], x.get("price_change_percentage_24h")) for x in j[:6]])
    print("  chaves:", list(j[0].keys()))
for d in ("1", "30", "365", "1825", "max"):
    b = get(f"https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=brl&days={d}")
    if b:
        p = json.loads(b).get("prices", []); print("   days", d, len(p), "pontos", p[:1], p[-1:])
    time.sleep(2)
get("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=brl&include_24hr_change=true")
for u in ("https://data-api.binance.vision/api/v3/ticker/24hr?symbols=%5B%22BTCBRL%22,%22ETHBRL%22%5D",
          "https://data-api.binance.vision/api/v3/klines?symbol=BTCBRL&interval=1w&limit=300",
          "https://data-api.binance.vision/api/v3/klines?symbol=BTCBRL&interval=5m&limit=288",
          "https://api.binance.com/api/v3/ticker/price?symbol=BTCBRL",
          "https://api.mercadobitcoin.net/api/v4/tickers?symbols=BTC-BRL,ETH-BRL",
          "https://api.mercadobitcoin.net/api/v4/candles?symbol=BTC-BRL&resolution=1d&countback=10&to=" + str(int(time.time())),
          "https://api.coinbase.com/v2/exchange-rates?currency=BTC"):
    b = get(u)
    if b: print("   ", b[:300])
