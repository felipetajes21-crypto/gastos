#!/usr/bin/env python3
"""Troca a versão do site em todos os lugares de uma vez.
Uso: python3 scripts/versao.py 41
Lugares: <meta name="versao-app"> no index.html, CACHE no sw.js, VERSAO_APP em js/dados.js
e VERSOES_JS.<arquivo> no começo de cada js/*.js."""
import re, sys, pathlib
raiz = pathlib.Path(__file__).resolve().parent.parent
nova = sys.argv[1] if len(sys.argv) > 1 else None
if not nova or not nova.isdigit():
    sys.exit('uso: python3 scripts/versao.py <número>')
trocas = [
    ('index.html', r'(<meta name="versao-app" content=")\d+(">)'),
    ('sw.js', r"(const CACHE = 'gastos-v)\d+(';)"),
    ('js/dados.js', r"(const VERSAO_APP = ')\d+(';)"),
] + [(f'js/{p.name}', r"(VERSOES_JS\.\w+ = ')\d+(';)") for p in sorted((raiz / 'js').glob('*.js')) if p.name != 'dados.js']
for arq, padrao in trocas:
    f = raiz / arq
    t = f.read_text()
    t2, n = re.subn(padrao, rf'\g<1>{nova}\g<2>', t)
    if n != 1:
        sys.exit(f'{arq}: esperava 1 ocorrência, achei {n}')
    f.write_text(t2)
print(f'versão {nova} em {len(trocas)} arquivos')
