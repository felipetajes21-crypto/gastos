// Monta o estado completo (formato gastos.v1) com os dados de exemplo — igual ao que o app faz no modo exemplo.
'use strict';
const path = require('path');
const carregar = require('./carregar');
const dadosExemplo = require('../exemplo.js');
module.exports = function estadoExemplo(hoje = new Date(), raiz = path.join(__dirname, '..')) {
  const app = carregar(null, raiz);
  const ex = dadosExemplo(hoje);
  const s = app.freshState();
  s.gastos = ex.gastos; s.fixos = ex.fixos; s.fixosLancados = ex.fixosLancados;
  for (const c of s.categorias) if (ex.orcamentos[c.id]) c.orcamento = ex.orcamentos[c.id];
  s.categorias.push(...ex.caixinhas);
  s.rend = Object.fromEntries(ex.caixinhas.map(c => [c.id, { ind: 'cdi', pct: 100 }]));
  s.metaInvest = ex.metaInvest; s.cartao = ex.cartao; s.onboarding = 'visto';
  return JSON.parse(JSON.stringify(s));
};
