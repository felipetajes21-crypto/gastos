// Robô do histórico de preços (scripts/precos.py) com arquivos falsos no formato COTAHIST da B3.
// Rodar: node tests/precos.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

let ok = 0, falhas = 0;
const conferir = (nome, cond, extra = '') => { if (cond) ok++; else { falhas++; console.log(`✗ ${nome} ${extra}`); } };

const SAIDA = path.join(__dirname, 'saida', 'precos');
const FIX = path.join(SAIDA, 'fontes'), CACHE = path.join(SAIDA, 'cache');
fs.rmSync(SAIDA, { recursive: true, force: true });
fs.mkdirSync(FIX, { recursive: true });
fs.mkdirSync(path.join(SAIDA, 'proventos'), { recursive: true });
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const HOJE = new Date(2026, 11, 8);   // terça
const linha = (d, tick, preco, fat = 1) => {
  let l = `01${ymd(d)}02${tick.padEnd(12)}010${'EMPRESA'.padEnd(12)}${'PN'.padEnd(10)}${''.padEnd(3)}${'R$'.padEnd(4)}`;
  l += '0'.repeat(13 * 4) + String(Math.round(preco * 100)).padStart(13, '0');
  l = l.padEnd(210, '0') + String(fat).padStart(7, '0');
  return l.padEnd(230, '0') + 'BRXXXXACNPR0' + '100';
};
// preços: PETR4 sobe devagar; desdobramento 1:2 em 2025-06-10 (o preço cai pela metade no dia seguinte)
// ABCD3 cotada por lote de 1000 (fatcot); VELH3 parou de negociar em 2024 (não gera arquivo)
const anos = {};
const add = (d, l) => { (anos[d.getFullYear()] = anos[d.getFullYear()] || []).push(l); };
const SPLIT = new Date(2025, 5, 10);
let dias = 0;
for (let d = new Date(2021, 0, 4); d <= new Date(2026, 11, 2); d.setDate(d.getDate() + 1)) {
  if (d.getDay() === 0 || d.getDay() === 6) continue;
  dias++;
  const base = 20 + dias * 0.01;
  add(new Date(d), linha(d, 'PETR4', d <= SPLIT ? base * 2 : base));
  add(new Date(d), linha(d, 'ABCD3', 5000, 1000));
  if (d.getFullYear() <= 2024) add(new Date(d), linha(d, 'VELH3', 3));
}
for (const [a, ls] of Object.entries(anos)) if (+a < 2026 || true) fs.writeFileSync(path.join(FIX, `COTAHIST_A${a}.TXT`), ['00COTAHIST', ...ls, '99COTAHIST'].join('\n'), 'latin1');
// arquivos de dia depois do anual (o anual de 2026 vai até 02/12): 03, 04, 05 e 08/12
for (const dd of [3, 4, 5, 8]) {
  const d = new Date(2026, 11, dd);
  fs.writeFileSync(path.join(FIX, `COTAHIST_D${pad(dd)}122026.TXT`), ['00COTAHIST', linha(d, 'PETR4', 40 + dd), linha(d, 'ABCD3', 5000, 1000), '99COTAHIST'].join('\n'), 'latin1');
}
fs.writeFileSync(path.join(FIX, 'hoje.txt'), iso(HOJE));
fs.writeFileSync(path.join(SAIDA, 'proventos', 'PETR4.json'), JSON.stringify({ t: 'PETR4', e: [], s: [['2025-06-10', 'S', 100], ['2008-04-25', 'S', 100]] }));

const rodar = () => execFileSync('python3', [path.join(__dirname, '..', 'scripts', 'precos.py'), SAIDA, '--cache', CACHE, '--teste', FIX], { encoding: 'utf8' });
const s1 = rodar();
conferir('rodou e contou os ativos', /precos: 2 ativos/.test(s1), s1);
const P = JSON.parse(fs.readFileSync(path.join(SAIDA, 'precos', 'PETR4.json'), 'utf8'));
const datas = []; let d = new Date(P.b + 'T12:00');
P.d.forEach(n => { d = new Date(d.getTime() + n * 864e5); datas.push(iso(d)); });
conferir('pontos e datas do mesmo tamanho', P.c.length === P.d.length && P.d[0] === 0);
conferir('termina no último pregão (arquivo do dia)', datas[datas.length - 1] === '2026-12-08' && P.c[P.c.length - 1] === 48, datas.slice(-3).join(','));
conferir('começa ~5 anos atrás', datas[0] >= '2021-12-01' && datas[0] <= '2021-12-10', datas[0]);
const diarios = datas.filter(x => x >= '2025-11-04').length;
conferir('último ano: um ponto por pregão', diarios > 250 && diarios < 300, diarios);
const antigos = datas.filter(x => x < '2025-11-01');
const semanas = new Set(antigos.map(x => { const t = new Date(x + 'T12:00'); const j = new Date(t); j.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return iso(j); }));
conferir('antes disso: um ponto por semana', antigos.length === semanas.size && antigos.length > 190, `${antigos.length} pontos, ${semanas.size} semanas`);
const i1 = datas.findIndex(x => x > '2025-06-10'), i0 = i1 - 1;
conferir('desdobramento ajustado: sem degrau no gráfico', i0 > 0 && Math.abs(P.c[i1] / P.c[i0] - 1) < 0.02, `${P.c[i0]} → ${P.c[i1]}`);
const A = JSON.parse(fs.readFileSync(path.join(SAIDA, 'precos', 'ABCD3.json'), 'utf8'));
conferir('fator de cotação (lote de 1000) dividido', A.c.every(v => v === 5), A.c.slice(0, 3));
conferir('ativo que parou de negociar não gera arquivo', !fs.existsSync(path.join(SAIDA, 'precos', 'VELH3.json')));
conferir('anos guardados no cache', fs.existsSync(path.join(CACHE, 'A2024.json.gz')) && fs.existsSync(path.join(CACHE, 'D20261208.json.gz')));
// 2ª execução: tudo do cache, sem ler os arquivos anuais de novo
fs.rmSync(path.join(FIX, 'COTAHIST_A2024.TXT'));
const s2 = rodar();
conferir('2ª vez usa o cache (não precisa do arquivo do ano)', /precos: 2 ativos/.test(s2) && /0 dia\(s\) novo/.test(s2) && !/ano 2024/.test(s2), s2);
const tamanho = fs.statSync(path.join(SAIDA, 'precos', 'PETR4.json')).size;
conferir('arquivo leve (< 8 KB)', tamanho < 8000, tamanho);

console.log(`\npreços: ${ok} ok, ${falhas} falha(s)`);
process.exitCode = falhas ? 1 : 0;
