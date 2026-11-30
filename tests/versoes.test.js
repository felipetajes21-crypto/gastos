// Confere que a versão é a mesma em todos os lugares (index.html, sw.js e cada js/*.js). Rodar: node tests/versoes.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const ler = f => fs.readFileSync(path.join(raiz, f), 'utf8');
const achados = { 'index.html': (ler('index.html').match(/name="versao-app" content="(\d+)"/) || [])[1], 'sw.js': (ler('sw.js').match(/gastos-v(\d+)/) || [])[1] };
const scripts = [...ler('index.html').matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m => m[1]);
for (const s of scripts) {
  const t = ler(s);
  achados[s] = (t.match(/VERSAO_APP = '(\d+)'/) || t.match(/VERSOES_JS\.\w+ = '(\d+)'/) || [])[1];
  if (!ler('sw.js').includes(`'${s}'`)) achados[s + ' (no ASSETS do sw.js)'] = 'faltando';
}
const valores = new Set(Object.values(achados));
if (valores.size === 1 && !valores.has(undefined)) console.log(`versões: todas em ${[...valores][0]} (${Object.keys(achados).length} lugares)`);
else { console.log('versões diferentes:', achados); process.exitCode = 1; }
