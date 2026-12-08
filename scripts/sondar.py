#!/usr/bin/env python3
"""Sondagem (temporária) 6: robô do histórico de preços de verdade."""
import json, os, subprocess, sys, time
os.makedirs("/tmp/s", exist_ok=True)
t0 = time.time(); subprocess.run([sys.executable, "scripts/ativos.py", "/tmp/s"]); print("ativos", round(time.time() - t0), "s")
t0 = time.time(); subprocess.run([sys.executable, "scripts/precos.py", "/tmp/s", "--cache", "/tmp/c"]); print("precos 1ª", round(time.time() - t0), "s")
t0 = time.time(); subprocess.run([sys.executable, "scripts/precos.py", "/tmp/s", "--cache", "/tmp/c"]); print("precos 2ª", round(time.time() - t0), "s")
fs = os.listdir("/tmp/s/precos"); tot = sum(os.path.getsize("/tmp/s/precos/" + f) for f in fs)
print(len(fs), "arquivos", tot, "bytes; cache", sum(os.path.getsize("/tmp/c/" + f) for f in os.listdir("/tmp/c")), "bytes", sorted(os.listdir("/tmp/c")))
for t in ("PETR4", "MXRF11", "BBAS3", "MGLU3", "ITSA4", "TAEE11", "BOVA11", "AAPL34", "IRBR3"):
    p = f"/tmp/s/precos/{t}.json"
    if os.path.exists(p):
        j = json.load(open(p)); print(t, j["b"], len(j["c"]), "pontos", "início", j["c"][:3], "fim", j["c"][-3:], os.path.getsize(p), "bytes")
        # maiores saltos entre pontos (degraus = ajuste errado)
        sal = sorted(((j["c"][i] / j["c"][i - 1], i) for i in range(1, len(j["c"]))), key=lambda x: -abs(x[0] - 1))[:2]
        print("   saltos", [(round(r, 3), i) for r, i in sal])
    else:
        print(t, "sem arquivo")
for t in ("MGLU3", "IRBR3", "BBAS3"):
    p = f"/tmp/s/proventos/{t}.json"
    if os.path.exists(p): print(t, "eventos", json.load(open(p))["s"][:4])
# rodada 2
