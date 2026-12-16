// Antecipar parcelas: as últimas parcelas vão para hoje (fatura aberta), com o desconto dividido, e dá para desfazer.
// Rodar: node tests/antecipar.test.js
'use strict';
const carregar = require('./carregar');
let ok = 0, falhas = 0;
const conferir = (nome, cond, extra = '') => { if (cond) ok++; else { falhas++; console.log(`✗ ${nome} ${extra}`); } };
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const h = new Date(), hoje = iso(h);

const app = carregar({ v: 1, cartao: { nome: 'Nubank', fecha: 5, vence: 12, pagas: {} } });
const st = app.__estado();
const cat = st.categorias.find(c => app.tipoCat(c) === 'gasto').id;
const criadas = app.addExpense({ desc: 'Celular', valor: 1800, data: hoje, cat, metodo: 'credito', parcelas: 12 });
const gr = criadas[0].grupo;
const fut = app.parcelasFuturas(gr);
const fimAberta = app.faturas(st.cartao).aberta.fim;
conferir('futuras = as que caem depois da fatura aberta', fut.length === criadas.filter(g => g.data > fimAberta).length && fut.length >= 10, `${fut.length}`);
conferir('futuras em ordem', fut.every((g, i) => !i || fut[i - 1].data <= g.data));

const ultimas = fut.slice(-3).map(g => g.id);
const r = app.anteciparParcelas(gr, 3, 420);
conferir('antecipa as 3 últimas', r && r.sel.map(g => g.id).join() === ultimas.join(), JSON.stringify(r && r.sel.map(g => g.desc)));
conferir('desconto', r.total === 450 && r.desconto === 30, `${r.total} ${r.desconto}`);
conferir('valores somam o pago', Math.abs(r.sel.reduce((s, g) => s + g.valor, 0) - 420) < 0.001, r.sel.map(g => g.valor).join());
conferir('vão para hoje', r.sel.every(g => g.data === hoje));
conferir('guarda como era', r.sel.every(g => g.ant && g.ant.valor === 150 && g.ant.data > fimAberta));
conferir('saem das futuras', app.parcelasFuturas(gr).length === fut.length - 3);
conferir('desc não muda', r.sel[2].desc === 'Celular (12/12)', r.sel[2].desc);

// não deixa pagar mais que o total
const r2 = app.anteciparParcelas(gr, 1, 9999);
conferir('pago acima do total vira o total', r2.pago === 150 && r2.desconto === 0, `${r2.pago}`);

// desfazer volta tudo
try { app.desfazerAntecipacao(r.ts, true); } catch (e) { /* sem tela no teste */ }
conferir('desfazer volta data e valor', r.sel.every(g => !g.ant && g.valor === 150 && g.data > fimAberta), JSON.stringify(r.sel.map(g => [g.data, g.valor])));

// sem cartão (carnê): futuras = depois de hoje
const c2 = app.addExpense({ desc: 'Geladeira', valor: 1000, data: hoje, cat, metodo: 'boleto', parcelas: 4 });
conferir('sem cartão: 3 por vir', app.parcelasFuturas(c2[0].grupo).length === 3);

console.log(`\nantecipar: ${ok} ok, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
