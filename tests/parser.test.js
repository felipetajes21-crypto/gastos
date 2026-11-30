// Testes do leitor de texto/voz com os exemplos do README. Rodar: node tests/parser.test.js
'use strict';
const carregar = require('./carregar');
const app = carregar();

const hoje = new Date();
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const diasAtras = n => iso(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - n));
const ultimo = diaSemana => { let d = (hoje.getDay() - diaSemana + 7) % 7; if (d === 0) d = 7; return diasAtras(d); };
const passado = (dia, mes) => { const d = new Date(hoje.getFullYear(), mes - 1, dia); if (d > hoje) d.setFullYear(d.getFullYear() - 1); return iso(d); };

// Lê o texto como a caixa da tela inicial: vários lançamentos, tipo e categoria automáticos.
function ler(texto) {
  return app.parseMany(texto).map(({ p }) => {
    const cat = app.categorize(p.desc, p.tipo || undefined).cat;
    const tipo = app.tipoCat(app.catById(cat));
    return { valor: p.valor, parcelas: p.parcelas, data: p.data, metodo: p.metodo, cat, tipo, resgate: !!p.resgate, desc: p.desc };
  });
}

const casos = [
  // ── digitando
  ['mercado 87,90', [{ valor: 87.9, cat: 'mercado', data: diasAtras(0), parcelas: 1 }]],
  ['uber 23 ontem pix', [{ valor: 23, cat: 'transporte', data: diasAtras(1), metodo: 'pix' }]],
  ['ifood 45,50 no crédito', [{ valor: 45.5, cat: 'comida', metodo: 'credito' }]],
  ['tênis nike 600 3x', [{ valor: 600, parcelas: 3, cat: 'compras' }]],
  ['conta 3x de 70', [{ valor: 210, parcelas: 3 }]],
  ['gasolina 200 12/10', [{ valor: 200, cat: 'transporte', data: passado(12, 10) }]],
  ['barbearia 50 sábado', [{ valor: 50, cat: 'beleza', data: ultimo(6) }]],
  ['r$ 1.250 aluguel', [{ valor: 1250, cat: 'moradia' }]],
  // ── falando (o texto chega como o reconhecimento de voz escreve)
  ['gastei vinte e três reais no uber ontem', [{ valor: 23, cat: 'transporte', data: diasAtras(1) }]],
  ['café dois e cinquenta no pix', [{ valor: 2.5, metodo: 'pix' }]],
  ['almoço trinta e cinco reais e noventa centavos', [{ valor: 35.9 }]],
  ['comprei um tênis de trezentos em três vezes no cartão', [{ valor: 300, parcelas: 3, metodo: 'credito' }]],
  ['três parcelas de setenta', [{ valor: 210, parcelas: 3 }]],
  ['gasolina duzentos reais dia doze de outubro', [{ valor: 200, data: passado(12, 10) }]],
  ['recebi mil e quinhentos de salário', [{ valor: 1500, tipo: 'entrada', cat: 'salario' }]],
  ['vinte no uber, trinta e cinco no ifood e cento e cinquenta no mercado', [{ valor: 20, cat: 'transporte' }, { valor: 35, cat: 'comida' }, { valor: 150, cat: 'mercado' }]],
  ['12 reais vôlei 40 reais mercado 30 reais lanche', [{ valor: 12, cat: 'lazer' }, { valor: 40, cat: 'mercado' }, { valor: 30, cat: 'comida' }]],
  ['R$ 12 vôlei R$ 40 mercado R$ 30 em outra coisa', [{ valor: 12 }, { valor: 40, cat: 'mercado' }, { valor: 30 }]],
  ['ontem gastei 40 no cinema e 25 de pipoca', [{ valor: 40, data: diasAtras(1), cat: 'lazer' }, { valor: 25, data: diasAtras(1) }]],
  // ── entradas e investimentos
  ['recebi mesada 300', [{ valor: 300, tipo: 'entrada', cat: 'mesada' }]],
  ['salário 1500', [{ valor: 1500, tipo: 'entrada', cat: 'salario' }]],
  ['+50 pix do joão', [{ valor: 50, tipo: 'entrada', metodo: 'pix' }]],
  ['pé de meia 200', [{ valor: 200, tipo: 'entrada', cat: 'bolsa' }]],
  ['recebi bolsa 400', [{ valor: 400, tipo: 'entrada', cat: 'bolsa' }]],
  ['vendi bicicleta 250', [{ valor: 250, tipo: 'entrada', cat: 'vendas' }]],
  ['guardei 100 na caixinha', [{ valor: 100, tipo: 'invest', cat: 'caixinha' }]],
  ['investi 200 no tesouro', [{ valor: 200, tipo: 'invest', cat: 'tesouro' }]],
  // ── coisas que NÃO podem virar valor
  ['uma pizza 40', [{ valor: 40, cat: 'comida' }]],
  ['pão e leite 12', [{ valor: 12, cat: 'mercado' }]],
  ['dois cafés 10 reais', [{ valor: 10 }]],
  ['almoço com dois amigos trinta reais', [{ valor: 30 }]],
  ['netflix 55,90 todo mês', [{ valor: 55.9, cat: 'assinaturas' }]],
  ['almoço 40 #viagem', [{ valor: 40, cat: 'comida' }]],   // #tag não muda a categoria
  ['resgatei 50 da poupança', [{ valor: 50, tipo: 'invest', cat: 'reserva', resgate: true }]],
];

// falaParaTexto: números por extenso viram algarismos
const falas = [
  ['vinte e três reais', /\b23\b/],
  ['mil e quinhentos', /\b1500\b/],
  ['dois e cinquenta', /\b2[.,]50?\b/],
];

let ok = 0, falhas = 0;
for (const [texto, esperado] of casos) {
  const lido = ler(texto);
  const erros = [];
  if (lido.length !== esperado.length) erros.push(`esperava ${esperado.length} lançamento(s), veio ${lido.length}`);
  esperado.forEach((e, i) => {
    const l = lido[i] || {};
    for (const [k, v] of Object.entries(e)) if (l[k] !== v) erros.push(`#${i + 1} ${k}: esperava ${JSON.stringify(v)}, veio ${JSON.stringify(l[k])}`);
  });
  if (erros.length) { falhas++; console.log(`✗ "${texto}"\n    ${erros.join('\n    ')}`); } else ok++;
}
for (const [fala, re] of falas) {
  const t = app.falaParaTexto(fala);
  if (re.test(t)) ok++; else { falhas++; console.log(`✗ falaParaTexto("${fala}") → "${t}"`); }
}
console.log(`\nparser: ${ok} ok, ${falhas} falha(s)`);
process.exitCode = falhas ? 1 : 0;
