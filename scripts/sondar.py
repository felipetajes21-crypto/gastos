#!/usr/bin/env python3
"""Sondagem (temporária) 7: degrau no fim de outubro no COTAHIST 2026."""
import sys
sys.path.insert(0, "scripts")
import precos
linhas = precos.Fontes().ano(2026)
for t in ("BOVA11", "MGLU3", "BBAS3"):
    ls = [l for l in linhas if l[:2] == "01" and l[24:27] == "010" and l[12:24].strip() == t]
    datas = [l[2:10] for l in ls]
    print(t, len(ls), "linhas,", len(set(datas)), "datas")
    for l in ls:
        if "20261001" <= l[2:10] <= "20261110":
            print("  ", l[2:10], l[10:12], repr(l[24:27]), repr(l[39:49]), "prazo", repr(l[49:52]), "abert", int(l[56:69]) / 100, "fech", int(l[108:121]) / 100, "neg", int(l[147:152]), "fat", l[210:217], "dist", l[242:245])
