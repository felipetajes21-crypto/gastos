// Carrega o app.js no Node (sem navegador) para testar as funções puras: parser, categorias, contas.
// Uso: const app = require('./carregar')(); app.parseText('mercado 87,90')
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// extra: outras chaves do localStorage já guardadas (ex.: 'gastos.rates', 'gastos.historico')
module.exports = function carregar(dadosSalvos, raiz = path.join(__dirname, '..'), extra = {}) {
  const armazenado = { ...extra };
  if (dadosSalvos) armazenado['gastos.v1'] = JSON.stringify(dadosSalvos);
  const elementoFalso = () => null;
  const ctx = {
    console, Intl, Math, Date, JSON, Promise, Set, Map, Object, Array, String, Number, RegExp, Error,
    parseFloat, parseInt, isFinite, isNaN, structuredClone, setTimeout, clearTimeout, Blob,
    localStorage: {
      getItem: k => (k in armazenado ? armazenado[k] : null),
      setItem: (k, v) => { armazenado[k] = String(v); },
      removeItem: k => { delete armazenado[k]; },
    },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    // sem "window": o app entende que não está no navegador e não inicia a tela
    document: { readyState: 'loading', addEventListener() {}, querySelector: elementoFalso, querySelectorAll: () => [], documentElement: { dataset: {} } },
    addEventListener() {},
    navigator: { userAgent: 'node' },
  };
  vm.createContext(ctx);
  // os scripts na ordem do index.html (versões antigas tinham tudo em app.js)
  const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
  for (const s of scripts.length ? scripts : ['app.js']) vm.runInContext(fs.readFileSync(path.join(raiz, s), 'utf8'), ctx, { filename: s });
  // expõe também as constantes (const/let não viram propriedades do contexto)
  vm.runInContext(`this.__estado = () => state;
    for (const n of ['freshState', 'catById', 'tipoCat', 'tipoOf', 'catsOf', 'METHODS', 'TIPOS', 'money', 'isoDate', 'parseISO', 'sum', 'sumSigned', 'investPositions', 'balanceOf', 'monthKey', 'grow', 'fatorEntre', 'lotesRenda', 'diasUteis', 'rendimentoDoMes', 'posicaoCarteira', 'sincronizarProventos', 'ignorarProvento', 'saldoContaEm', 'contaDoMes', 'provsDoAtivo', 'lerOrdem', 'lancarOrdemTexto', 'contaComoInvest', 'investPositions', 'ehCripto', 'ehTicker', 'sugerirAtivos', 'precoFmt', 'acoesCarteiras', 'criptosCarteiras', 'tipoAtivo', 'parseQtd'])
      try { this[n] = eval(n); } catch { /* não existe nesta versão */ }`, ctx);
  ctx.armazenado = armazenado;
  return ctx;
};
