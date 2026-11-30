// Junta os screenshots de antes e depois em imagens lado a lado (para o PR).
// Uso: node tests/comparar.js <pasta-antes> <pasta-depois> <pasta-saída>
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const [ANTES, DEPOIS, SAIDA] = process.argv.slice(2).map(p => path.resolve(p));
const NOMES = { home: 'Início', list: 'Extrato', analysis: 'Análise', invest: 'Investir', settings: 'Ajustes' };
const img = f => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`;

async function folha(pg, titulo, colunas, arquivo) {
  const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;padding:20px;background:#E9E8E3;font:600 15px system-ui,sans-serif;color:#222}
    h1{font-size:20px;margin:0 0 14px} .g{display:flex;gap:16px;align-items:flex-start}
    .c{width:${colunas[0].largura || 300}px} .c b{display:block;margin:0 0 8px} img{width:100%;display:block;border-radius:12px;box-shadow:0 2px 10px rgba(0,0,0,.15)}
  </style><h1>${titulo}</h1><div class="g">${colunas.map(c => `<div class="c" style="width:${c.largura || 300}px"><b>${c.nome}</b><img src="${img(c.arquivo)}"></div>`).join('')}</div>`;
  await pg.setContent(html);
  await pg.waitForTimeout(150);
  await pg.screenshot({ path: arquivo, fullPage: true, type: 'jpeg', quality: 72 });
}

(async () => {
  fs.mkdirSync(SAIDA, { recursive: true });
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1340, height: 800 } });
  for (const [aba, nome] of Object.entries(NOMES)) {
    await folha(pg, `${nome} · antes e depois (412px)`, [
      { nome: 'Antes · escuro', arquivo: path.join(ANTES, `${aba}-412-dark-online.png`) },
      { nome: 'Depois · escuro', arquivo: path.join(DEPOIS, `${aba}-412-dark-online.png`) },
      { nome: 'Antes · claro', arquivo: path.join(ANTES, `${aba}-412-light-online.png`) },
      { nome: 'Depois · claro', arquivo: path.join(DEPOIS, `${aba}-412-light-online.png`) },
    ], path.join(SAIDA, `${aba}.jpg`));
  }
  await pg.setViewportSize({ width: 1600, height: 800 });
  await folha(pg, 'Início em 360, 412 e 768px (escuro) e offline', [
    { nome: '360px', arquivo: path.join(DEPOIS, 'home-360-dark-online.png'), largura: 270 },
    { nome: '412px', arquivo: path.join(DEPOIS, 'home-412-dark-online.png'), largura: 309 },
    { nome: '768px', arquivo: path.join(DEPOIS, 'home-768-dark-online.png'), largura: 576 },
    { nome: 'Investir offline', arquivo: path.join(DEPOIS, 'invest-412-dark-offline.png'), largura: 309 },
  ], path.join(SAIDA, 'tamanhos.jpg'));
  await b.close();
  console.log('ok');
})();
