// Rendimento com o histórico do CDI/Selic: cada dia útil rende a taxa daquele dia.
// Monta respostas falsas do Banco Central, roda o robô (scripts/historico.py --teste) e confere as contas do app.
// Rodar: node tests/historico.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const carregar = require('./carregar');

let ok = 0, falhas = 0;
const conferir = (nome, cond, extra = '') => { if (cond) ok++; else { falhas++; console.log(`✗ ${nome} ${extra}`); } };
const perto = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

const SAIDA = path.join(__dirname, 'saida');
fs.mkdirSync(SAIDA, { recursive: true });
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const br = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
const dia = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

// CDI de 10,65% ao ano até maio de 2026 e 14,15% depois (taxa ao dia com 6 casas, como o Banco Central)
const base = carregar();
const aoDia = a => Math.round((Math.pow(1 + a / 100, 1 / 252) - 1) * 100 * 1e6) / 1e6;
const cdiDe = d => (d < dia('2026-06-01') ? 10.65 : 14.15);
const ULTIMO = dia('2026-11-30');   // último dia que o "Banco Central" já publicou
const INICIO = dia('2022-01-01');
const respostas = {}, porData = {};
for (let d = new Date(INICIO); d <= ULTIMO; d.setDate(d.getDate() + 1)) {
  const amanha = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  if (base.diasUteis(d, amanha) !== 1) continue;
  const v = aoDia(cdiDe(d));
  porData[iso(d)] = v;
  for (const nome of ['cdi', 'selic']) (respostas[`${nome}-${d.getFullYear()}`] = respostas[`${nome}-${d.getFullYear()}`] || []).push({ data: br(d), valor: (nome === 'selic' ? v + 0.000384 : v).toFixed(6) });
}
for (let y = 2022; y <= 2026; y++) for (const n of ['cdi', 'selic']) respostas[`${n}-${y}`] = respostas[`${n}-${y}`] || [];
const fixture = path.join(SAIDA, 'bcb-falso.json'), arq = path.join(SAIDA, 'historico.json');
fs.writeFileSync(fixture, JSON.stringify({ hoje: '2026-12-01', inicio: iso(INICIO), respostas }));
execFileSync('python3', [path.join(__dirname, '..', 'scripts', 'historico.py'), arq, '--teste', fixture], { stdio: 'pipe' });
const hist = fs.readFileSync(arq, 'utf8');
const H = JSON.parse(hist);
conferir('robô grava o CDI e a Selic', H.cdi.dias.length === Object.keys(porData).length && H.selic.dias.length === H.cdi.dias.length, `${H.cdi.dias.length}`);
conferir('arquivo pequeno (< 60 KB)', hist.length < 60000, `${hist.length} bytes`);

// robô recusa taxa absurda e não grava nada
{
  const ruim = JSON.parse(JSON.stringify({ hoje: '2026-12-01', inicio: iso(INICIO), respostas }));
  ruim.respostas['cdi-2025'][10].valor = '5.2';
  const f2 = path.join(SAIDA, 'bcb-ruim.json'), a2 = path.join(SAIDA, 'historico-ruim.json');
  fs.writeFileSync(f2, JSON.stringify(ruim));
  if (fs.existsSync(a2)) fs.unlinkSync(a2);
  let saiu = 0;
  try { execFileSync('python3', [path.join(__dirname, '..', 'scripts', 'historico.py'), a2, '--teste', f2], { stdio: 'pipe' }); } catch (e) { saiu = e.status; }
  conferir('robô recusa taxa estranha e não grava', saiu === 1 && !fs.existsSync(a2));
}

const taxasHoje = JSON.stringify({ titulos: [], selic: { valor: 14.25 }, cdi: { valor: 14.15 }, selicOver: { valor: 14.15 } });
const app = carregar(null, undefined, { 'gastos.rates': taxasHoje, 'gastos.historico': hist });
const semHist = carregar(null, undefined, { 'gastos.rates': taxasHoje });

// produto "na mão" dos dias úteis de a (inclusive) até b (exclusive)
const mao = (a, b, pct, hojeAnual = 14.15) => {
  let f = 1;
  for (let d = dia(a); d < dia(b); d.setDate(d.getDate() + 1)) {
    const k = iso(d);
    if (k in porData) f *= 1 + porData[k] / 100 * pct / 100;
    else if (d > ULTIMO && base.diasUteis(d, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) === 1) f *= 1 + (Math.pow(1 + hojeAnual / 100, 1 / 252) - 1) * pct / 100;
  }
  return f;
};
const cdi = pct => ({ ind: 'cdi', pct });

// 1. abril → dezembro: cada dia com a sua taxa
const f1 = app.fatorEntre('2026-04-01', '2026-12-01', cdi(100));
conferir('abril a dezembro: dia a dia com a taxa de cada dia', perto(f1, mao('2026-04-01', '2026-12-01', 100)), `${f1} vs ${mao('2026-04-01', '2026-12-01', 100)}`);
const plano = semHist.fatorEntre('2026-04-01', '2026-12-01', cdi(100));
conferir('sem histórico continua igual ao jeito antigo (taxa de hoje)', perto(plano, Math.pow(1.1415, base.diasUteis(dia('2026-04-01'), dia('2026-12-01')) / 252), 1e-12));
conferir('com histórico rende menos quando a taxa era mais baixa antes', f1 < plano, `${f1} < ${plano}`);
console.log(`  R$ 1.000 de 01/04 a 01/12: com histórico R$ ${(1000 * f1).toFixed(2)} · só taxa de hoje R$ ${(1000 * plano).toFixed(2)}`);

// 2. percentual do CDI: taxa do dia × percentual
const f110 = app.fatorEntre('2025-01-02', '2026-11-03', cdi(110));
conferir('110% do CDI: taxa do dia × 1,1', perto(f110, mao('2025-01-02', '2026-11-03', 110), 1e-9), `${f110}`);

// 3. dias que o Banco Central ainda não publicou usam a taxa de hoje
const f3 = app.fatorEntre('2026-11-20', '2026-12-05', cdi(100));
conferir('últimos dias sem histórico usam a taxa de hoje', perto(f3, mao('2026-11-20', '2026-12-05', 100), 1e-12), `${f3} vs ${mao('2026-11-20', '2026-12-05', 100)}`);
const f4 = app.fatorEntre('2026-12-01', '2026-12-05', cdi(100));
conferir('período todo depois do histórico = taxa de hoje', perto(f4, Math.pow(1.1415, 4 / 252), 1e-12), `${f4}`);

// 4. antes do histórico usa a taxa de hoje; período vazio rende nada
const f5 = app.fatorEntre('2021-12-27', '2022-01-10', cdi(100));
conferir('dias antes do histórico usam a taxa de hoje', perto(f5, Math.pow(1.1415, base.diasUteis(dia('2021-12-27'), dia('2022-01-01')) / 252) * mao('2022-01-01', '2022-01-10', 100), 1e-12));
conferir('mesmo dia rende 1', app.fatorEntre('2026-05-05', '2026-05-05', cdi(100)) === 1);

// 5. Selic usa a série da Selic; prefixado e número continuam como antes
const fs1 = app.fatorEntre('2026-03-02', '2026-09-01', { ind: 'selic', pct: 100 });
conferir('Selic usa a própria série', fs1 > f1 * 0 && !perto(fs1, app.fatorEntre('2026-03-02', '2026-09-01', cdi(100)), 1e-9));
conferir('prefixado ignora o histórico', perto(app.fatorEntre('2026-01-05', '2026-07-01', { ind: 'pre', pct: 12 }), Math.pow(1.12, base.diasUteis(dia('2026-01-05'), dia('2026-07-01')) / 252), 1e-12));
conferir('taxa em número continua funcionando', perto(app.fatorEntre('2026-01-05', '2026-07-01', 12), Math.pow(1.12, base.diasUteis(dia('2026-01-05'), dia('2026-07-01')) / 252), 1e-12));

// 6. a caixinha na tela de Investir usa o histórico
{
  const hoje = new Date(), h = iso(hoje);
  const st = app.freshState();
  st.categorias.push({ id: 'cx', tipo: 'invest', caixinha: true, nome: 'Reserva', emoji: '💰' });
  st.rend = { cx: { ind: 'cdi', pct: 100 } };
  st.gastos = [{ id: 'a', desc: 'Reserva', valor: 1000, data: '2026-04-01', cat: 'cx', metodo: 'pix', criado: 1 }];
  const a2 = carregar(st, undefined, { 'gastos.rates': taxasHoje, 'gastos.historico': hist });
  const p = a2.investPositions().find(x => x.c.id === 'cx');
  const esperado = Math.round(1000 * a2.fatorEntre('2026-04-01', h, cdi(100)) * 100) / 100;
  conferir('caixinha de abril: valor de hoje com o histórico', p && Math.abs(p.atual - esperado) < 0.006, JSON.stringify(p && { atual: p.atual, esperado }));
  const s2 = carregar(st, undefined, { 'gastos.rates': taxasHoje });
  const p2 = s2.investPositions().find(x => x.c.id === 'cx');
  conferir('caixinha: histórico muda o valor em relação à taxa de hoje', p && p2 && p.atual < p2.atual, `${p && p.atual} vs ${p2 && p2.atual}`);
}

console.log(`\nhistórico: ${ok} ok, ${falhas} falha(s)`);
process.exitCode = falhas ? 1 : 0;
