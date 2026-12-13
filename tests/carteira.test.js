// Carteira de ações e saldo em conta.
// 1) roda o robô (scripts/ativos.py --teste) com arquivos no formato real da B3/brapi;
// 2) confere no app: preço médio, valor de hoje, proventos pela "data com", entradas automáticas e o saldo em conta.
// Rodar: node tests/carteira.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const carregar = require('./carregar');

let ok = 0, falhas = 0;
// sem tela no teste: as atualizações de fundo (render depois do fetch) não têm onde desenhar
process.on('unhandledRejection', () => {});
const conferir = (nome, cond, extra = '') => { if (cond) ok++; else { falhas++; console.log(`✗ ${nome} ${extra}`); } };
const perto = (a, b, tol = 0.006) => a != null && b != null && Math.abs(a - b) <= tol;

const SAIDA = path.join(__dirname, 'saida', 'ativos');
const FIX = path.join(SAIDA, 'fontes');
fs.rmSync(SAIDA, { recursive: true, force: true });
fs.mkdirSync(FIX, { recursive: true });
const pad = n => String(n).padStart(2, '0');
const hoje = new Date();
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const br = s => s.split('-').reverse().join('/');
const diasAtras = n => iso(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - n));
const diasFrente = n => iso(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + n));

// último pregão (a B3 não abre no fim de semana; o robô só procura o arquivo de dias úteis)
const pregao = (() => { const d = new Date(hoje); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1); return d; })();
// ── arquivos falsos no formato das fontes
// COTAHIST: linhas de largura fixa (245 colunas)
const linha = (bdi, tick, nome, esp, preco, isin) => {
  let l = `01${iso(pregao).replace(/-/g, '')}${bdi}${tick.padEnd(12)}010${nome.padEnd(12)}${esp.padEnd(10)}${''.padEnd(3)}${'R$'.padEnd(4)}`;
  l += '0'.repeat(13 * 4) + String(Math.round(preco * 100)).padStart(13, '0');
  l = l.padEnd(170, '0') + String(Math.round(preco * 1e6) * (tick === 'PETR4' ? 9 : 1)).padStart(18, '0');   // volume
  l = l.padEnd(230, '0') + isin + '100';
  return l;
};
const ativosB3 = [
  ['02', 'PETR4', 'PETROBRAS', 'PN      N2', 42.18, 'BRPETRACNPR6'],
  ['02', 'PETR3', 'PETROBRAS', 'ON      N2', 44.10, 'BRPETRACNOR9'],
  ['12', 'MXRF11', 'FII MAXI REN', 'CI  ER', 8.75, 'BRMXRFCTF008'],
  ['14', 'BOVA11', 'ISHARES BOVA', 'CI', 166.36, 'BRBOVACTF003'],
  ['34', 'AAPL34', 'APPLE', 'DRN', 98.98, 'BRAAPLBDR004'],
  ['02', 'TAEE3', 'TAESA', 'ON      N2', 13.0, 'BRTAEEACNOR9'],
  ['02', 'TAEE4', 'TAESA', 'PN      N2', 12.9, 'BRTAEEACNPR6'],
  ['02', 'TAEE11', 'TAESA', 'UNT     N2', 38.89, 'BRTAEECDAM10'],
];
const cab = '00COTAHIST.2026BOVESPA ' + iso(pregao).replace(/-/g, '');
fs.writeFileSync(path.join(FIX, `COTAHIST_D${pad(pregao.getDate())}${pad(pregao.getMonth() + 1)}${pregao.getFullYear()}.TXT`), [cab, ...ativosB3.map(a => linha(...a)), '99COTAHIST'].join('\n'), 'latin1');
fs.writeFileSync(path.join(FIX, 'hoje.txt'), iso(hoje));
// brapi: preço do pregão (PETR4 caiu hoje) e nomes completos
fs.writeFileSync(path.join(FIX, 'brapi.json'), JSON.stringify({ stocks: [
  { stock: 'PETR4', name: 'PETROBRAS PN', close: 40.62, change: -3.7, type: 'stock', subType: 'stock' },
  { stock: 'MXRF11', name: 'MAXI RENDA FUNDO DE INVESTIMENTO IMOBILIÁRIO - FII - RESPONSABILIDADE LIMITADA', close: 8.72, change: -0.34, type: 'fund', subType: 'fii' },
  { stock: 'BOVA11', name: 'ISHARES IBOVESPA CLASSE DE ÍNDICE - RESPONSABILIDADE LIMITADA', close: 165.01, change: -0.81, type: 'fund', subType: 'etf' },
] }));
// B3: proventos por empresa (datas relativas a hoje para o teste valer em qualquer dia)
const D1 = diasAtras(40), P1 = diasAtras(20);     // dividendo já pago
const D2 = diasAtras(10), P2 = diasFrente(15);    // JCP anunciado, ainda não pago
const D0 = diasAtras(200), P0 = diasAtras(180);   // antes da compra: não conta
fs.writeFileSync(path.join(FIX, 'empresa-PETR.json'), JSON.stringify([{ code: 'PETR', cashDividends: [
  { isinCode: 'BRPETRACNPR6', label: 'DIVIDENDO', rate: '1,21035949000', lastDatePrior: br(D1), paymentDate: br(P1) },
  { isinCode: 'BRPETRACNOR9', label: 'DIVIDENDO', rate: '1,21035949000', lastDatePrior: br(D1), paymentDate: br(P1) },
  { isinCode: 'BRPETRACNPR6', label: 'JRS CAP PROPRIO', rate: '0,50000000000', lastDatePrior: br(D2), paymentDate: br(P2) },
  { isinCode: 'BRPETRACNPR6', label: 'DIVIDENDO', rate: '2,00000000000', lastDatePrior: br(D0), paymentDate: br(P0) },
], stockDividends: [] }]));
fs.writeFileSync(path.join(FIX, 'empresa-MXRF.json'), JSON.stringify([{ code: 'MXRF', cashDividends: [
  { isinCode: 'BRMXRFCTF008', label: 'RENDIMENTO', rate: '0,09500000000', lastDatePrior: br(diasAtras(38)), paymentDate: br(diasAtras(25)) },
  { isinCode: 'BRMXRFCTF008', label: 'RENDIMENTO', rate: '0,10000000000', lastDatePrior: br(diasAtras(8)), paymentDate: br(diasAtras(1)) },
], stockDividends: [] }]));
fs.writeFileSync(path.join(FIX, 'empresa-TAEE.json'), JSON.stringify([{ code: 'TAEE', cashDividends: [
  { isinCode: 'BRTAEEACNOR9', label: 'DIVIDENDO', rate: '0,35000000000', lastDatePrior: br(D1), paymentDate: br(P1) },
  { isinCode: 'BRTAEEACNPR6', label: 'DIVIDENDO', rate: '0,35000000000', lastDatePrior: br(D1), paymentDate: br(P1) },
], stockDividends: [{ isinCode: 'BRTAEEACNOR9', label: 'DESDOBRAMENTO', factor: '200,00000000000', lastDatePrior: br(diasAtras(5)) }] }]));

execFileSync('python3', [path.join(__dirname, '..', 'scripts', 'ativos.py'), SAIDA, '--teste', FIX], { stdio: 'pipe' });
const ativosJson = fs.readFileSync(path.join(SAIDA, 'ativos.json'), 'utf8');
const A = JSON.parse(ativosJson);
conferir('robô: lista todos os ativos à vista', Object.keys(A.a).length === ativosB3.length, Object.keys(A.a).join(','));
conferir('robô: preço do pregão (brapi) quando tem', A.a.PETR4[2] === 40.62 && A.a.PETR4[3] === -3.7 && A.aoVivo === true);
conferir('robô: fechamento da B3 quando a brapi não tem', A.a.AAPL34[2] === 98.98 && A.a.AAPL34[1] === 'bdr' && A.a.AAPL34[3] === null);
conferir('robô: tipos (FII, ETF, ação)', A.a.MXRF11[1] === 'fii' && A.a.BOVA11[1] === 'etf' && A.a.PETR4[1] === 'acao', JSON.stringify([A.a.MXRF11, A.a.BOVA11]));
conferir('robô: volume para ordenar a busca', A.a.PETR4[5] > A.a.PETR3[5] && A.a.AAPL34[5] === Math.round(98.98 * 1e4), JSON.stringify([A.a.PETR4, A.a.AAPL34]));
conferir('robô: nome limpo', A.a.MXRF11[0] === 'MAXI RENDA', A.a.MXRF11[0]);
const prov = t => JSON.parse(fs.readFileSync(path.join(SAIDA, 'proventos', `${t}.json`), 'utf8'));
conferir('robô: proventos pelo ISIN certo (PN ≠ ON)', prov('PETR4').e.length === 3 && prov('PETR3').e.length === 1, JSON.stringify(prov('PETR4').e));
conferir('robô: JCP marcado como J', prov('PETR4').e.some(e => e[3] === 'J' && e[2] === 0.5));
conferir('robô: unit soma ON + 2 PN', perto(prov('TAEE11').e[0][2], 0.35 * 3, 1e-9), JSON.stringify(prov('TAEE11').e));
conferir('robô: desdobramento guardado', prov('TAEE3').s.length === 1 && prov('TAEE3').s[0][1] === 'S');
conferir('robô: ativo sem provento não gera arquivo', !fs.existsSync(path.join(SAIDA, 'proventos', 'BOVA11.json')));

// ── App
const PROVS = { PETR4: { ...prov('PETR4'), ts: Date.now() }, MXRF11: { ...prov('MXRF11'), ts: Date.now() } };
const extra = { 'gastos.ativos': ativosJson, 'gastos.proventos': JSON.stringify(PROVS) };
const base = carregar();
const st = base.freshState();
st.categorias.push({ id: 'cart-1', tipo: 'invest', carteira: true, nome: 'Minha carteira', emoji: '📈', palavras: [] });
let n = 0;
const op = (t, q, p, data, venda = false) => ({ id: 'op' + (++n), desc: `${venda ? 'Venda' : 'Compra'} ${t}`, valor: Math.round(q * p * 100) / 100, data, cat: 'cart-1', metodo: '', criado: n, ativo: { t, q, p }, ...(venda ? { resgate: true } : {}) });
st.gastos = [
  op('PETR4', 100, 30, diasAtras(90)),
  op('PETR4', 100, 40, diasAtras(60)),
  op('PETR4', 50, 45, diasAtras(15), true),      // vende 50 depois da data com do dividendo e antes da do JCP
  op('MXRF11', 200, 9.5, diasAtras(30)),          // compra depois da data com do 1º rendimento
  { id: 'sal', desc: 'Salário', valor: 3000, data: diasAtras(12), cat: 'salario', metodo: 'pix', criado: 100 },
  { id: 'mer', desc: 'Mercado', valor: 200, data: diasAtras(3), cat: 'mercado', metodo: 'debito', criado: 101 },
];
const app = carregar(st, undefined, extra);
const cp = app.posicaoCarteira('cart-1');
const petr = cp.lista.find(a => a.t === 'PETR4'), mxrf = cp.lista.find(a => a.t === 'MXRF11');
conferir('preço médio: (100×30 + 100×40) / 200 = 35', perto(petr.pm, 35));
conferir('venda tira pelo preço médio: sobram 150 a PM 35', petr.q === 150 && perto(petr.custo, 5250));
conferir('lucro na venda: 50 × (45 − 35) = 500', perto(petr.realizado, 500));
conferir('valor de hoje = quantidade × cotação', perto(petr.valor, 150 * 40.62) && perto(mxrf.valor, 200 * 8.72));
conferir('resultado da carteira', perto(cp.resultado, 150 * 40.62 + 200 * 8.72 - 5250 - 1900), `${cp.resultado}`);
// proventos: dividendo com 200 ações na data com; JCP (com 150 ações) ainda a receber, com 15% de IR
const pPetr = petr.provs;
conferir('dividendo pela quantidade na data com (200 × 1,21)', pPetr.some(x => x.tipo === 'D' && x.pago && perto(x.valor, Math.round(200 * 1.21035949 * 100) / 100)), JSON.stringify(pPetr));
conferir('provento de antes da compra não conta', !pPetr.some(x => x.dataCom === D0));
conferir('JCP a receber com 150 ações e 15% de IR', pPetr.some(x => x.tipo === 'J' && !x.pago && perto(x.valor, Math.round(150 * 0.5 * 0.85 * 100) / 100)));
conferir('FII: só o rendimento depois da compra', mxrf.provs.length === 1 && perto(mxrf.provs[0].valor, 20) && mxrf.provs[0].pago, JSON.stringify(mxrf.provs));
conferir('total recebido e a receber', perto(cp.recebido, Math.round(200 * 1.21035949 * 100) / 100 + 20) && perto(cp.aReceber, 63.75));

// entradas automáticas
const s0 = app.__estado();
conferir('sincroniza: cria as entradas dos proventos pagos', app.sincronizarProventos() === true);
const autos = () => app.__estado().gastos.filter(g => g.auto === 'provento');
conferir('2 entradas (dividendo PETR4 e rendimento MXRF11) na data do pagamento', autos().length === 2 && autos().every(g => g.cat === 'proventos' && app.tipoOf(g) === 'entrada') && autos().some(g => g.data === P1 && g.desc === 'Dividendos PETR4'), JSON.stringify(autos()));
conferir('sincronizar de novo não duplica', app.sincronizarProventos() === false && autos().length === 2);
conferir('categoria Proventos criada', app.catById('proventos').tipo === 'entrada');
// apagar a compra de MXRF11 tira o rendimento (que não foi editado)
s0.gastos = s0.gastos.filter(g => !(g.ativo && g.ativo.t === 'MXRF11'));
app.sincronizarProventos();
conferir('apagou a compra: o rendimento automático sai', autos().length === 1);
// apagar um provento à mão: não volta mais
const dv = autos()[0];
s0.gastos = s0.gastos.filter(g => g !== dv); app.ignorarProvento(dv);
conferir('provento apagado não volta sozinho', app.sincronizarProventos() === false && autos().length === 0);
app.ignorarProvento(dv, false);
app.sincronizarProventos();
conferir('desfazer traz de volta', autos().length === 1);

// ── Saldo em conta
// informado há 20 dias (antes do salário); compras de ações saem, venda e proventos voltam
s0.conta = { valor: 1000, data: diasAtras(20), ts: 50 };
const esperado = 1000 + 3000 - 200 + 50 * 45 /* venda */ + Math.round(200 * 1.21035949 * 100) / 100 /* dividendo pago há 20 dias */;
const temAgora = app.saldoContaEm(iso(hoje));
// o dividendo foi pago exatamente no dia do saldo informado, mas anotado depois (criado agora): entra
conferir('saldo de hoje = informado + entradas − gastos + venda + proventos', perto(temAgora, esperado), `${temAgora} vs ${esperado}`);
const antes = app.saldoContaEm(diasAtras(25));
conferir('saldo de antes (para trás pela data)', perto(antes, 1000 - 50 * 45 * 0 - Math.round(200 * 1.21035949 * 100) / 100 * 0 + 0), `${antes}`);
// crédito com cartão configurado só sai na fatura paga
s0.cartao = { nome: 'Cartão', fecha: 25, vence: 5, pagas: {} };
s0.gastos.push({ id: 'cred', desc: 'Tênis', valor: 300, data: diasAtras(2), cat: 'compras', metodo: 'credito', criado: 200 });
conferir('compra no crédito não sai da conta na hora', perto(app.saldoContaEm(iso(hoje)), esperado));
s0.cartao.pagas['x'] = { valor: 300, data: iso(hoje), ts: Date.now() };
conferir('fatura paga sai da conta', perto(app.saldoContaEm(iso(hoje)), esperado - 300));
// sem cartão: crédito sai na hora
delete s0.cartao;
conferir('sem cartão configurado, o crédito sai na hora', perto(app.saldoContaEm(iso(hoje)), esperado - 300));
// o mês seguinte começa com o que sobrou
const mk = app.monthKey(hoje);
const cm = app.contaDoMes(mk);
conferir('mês atual: fim = saldo de hoje', perto(cm.fim, app.saldoContaEm(iso(hoje))) && cm.atual);
const ultimoDiaAnt = iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0));
conferir('mês começa com o saldo do fim do mês anterior', perto(cm.ini, app.saldoContaEm(ultimoDiaAnt)));
// carteira no total investido
const pos = app.investPositions().find(p => p.c.id === 'cart-1');
conferir('carteira aparece em Meus investimentos com o valor das cotações', pos && pos.carteira && perto(pos.atual, Math.round(150 * 40.62 * 100) / 100), JSON.stringify(pos && { atual: pos.atual, aportado: pos.aportado }));

// ── Compra e venda digitadas na entrada rápida
const o1 = app.lerOrdem('comprei 10 petr4 a 38,50');
conferir('lê "comprei 10 petr4 a 38,50"', o1 && !o1.venda && o1.t === 'PETR4' && o1.q === 10 && o1.p === 38.5 && o1.data === iso(hoje), JSON.stringify(o1));
const o2 = app.lerOrdem('vendi 5 cotas do mxrf11 por 10 ontem');
conferir('lê "vendi 5 cotas do mxrf11 por 10 ontem"', o2 && o2.venda && o2.t === 'MXRF11' && o2.q === 5 && o2.p === 10 && o2.data === diasAtras(1), JSON.stringify(o2));
const o3 = app.lerOrdem('compra 100 bova11');
conferir('sem preço usa a cotação', o3 && o3.p === 165.01 && !o3.precoInformado, JSON.stringify(o3));
conferir('não confunde com gasto comum', app.lerOrdem('comprei pão 10') === null && app.lerOrdem('mercado 150') === null && app.lerOrdem('uber 20') === null);
const antesN = s0.gastos.length;
const r1 = app.lancarOrdemTexto(o1);
conferir('lança a compra na carteira', r1 && s0.gastos.length === antesN + 1 && r1.g.cat === 'cart-1' && r1.g.valor === 385 && r1.g.ativo.q === 10);
conferir('carteira soma a compra digitada', app.posicaoCarteira('cart-1').lista.find(a => a.t === 'PETR4').q === 160);

// ── "Já tenho" (sem data): não sai da conta, não conta como investido no mês, recebe proventos ainda não pagos
const o4 = app.lerOrdem('tenho 100 petr4 a 30');
conferir('lê "tenho 100 petr4 a 30"', o4 && o4.jaTinha && o4.q === 100 && o4.p === 30 && o4.data === iso(hoje), JSON.stringify(o4));
s0.categorias.push({ id: 'cart-2', tipo: 'invest', carteira: true, nome: 'Antiga', emoji: '📈', palavras: [] });
const contaAntes = app.saldoContaEm(iso(hoje));
s0.gastos.push({ id: 'ja1', desc: 'Já tinha PETR4', valor: 3000, data: iso(hoje), cat: 'cart-2', metodo: '', criado: Date.now(), ativo: { t: 'PETR4', q: 100, p: 30 }, jaTinha: true });
s0.gastos.push({ id: 'ja2', desc: 'Já tinha em Caixinha', valor: 800, data: iso(hoje), cat: 'caixinha', metodo: '', criado: Date.now(), jaTinha: true });
conferir('"já tenho" não mexe no saldo em conta', perto(app.saldoContaEm(iso(hoje)), contaAntes));
conferir('"já tenho" não conta como investido no mês', !app.__estado().gastos.filter(g => g.jaTinha).some(g => app.contaComoInvest(g)));
const pj = app.posicaoCarteira('cart-2').lista.find(a => a.t === 'PETR4');
conferir('"já tenho": recebe o JCP anunciado (pago depois de hoje), não o dividendo antigo', pj.provs.length === 1 && pj.provs[0].tipo === 'J' && !pj.provs[0].pago, JSON.stringify(pj.provs));
const cx = app.investPositions().find(p => p.c.id === 'caixinha');
conferir('"já tenho" na caixinha: entra no total sem rendimento inventado', cx && perto(cx.aportado, 800) && Math.abs((cx.atual ?? cx.aportado) - 800) < 1, JSON.stringify(cx && { a: cx.aportado, at: cx.atual }));
// ordem dos investimentos
const ids0 = app.investPositions().map(p => p.c.id);
s0.ordemInvest = [ids0[ids0.length - 1]];
conferir('ordem escolhida: o escolhido vem primeiro, o resto na ordem de antes', app.investPositions().map(p => p.c.id).join() === [ids0[ids0.length - 1], ...ids0.slice(0, -1)].join());

// ── Cripto: preço do app (CoinGecko/Binance), sem proventos, quantidade fracionada
conferir('BTC, ETH e 1INCH são cripto; PETR4 e MXRF11 não', app.ehCripto('BTC') && app.ehCripto('ETH') && app.ehCripto('1INCH') && !app.ehCripto('PETR4') && !app.ehCripto('MXRF11') && !app.ehCripto('123'));
const cripto = { ts: Date.now(), a: { BTC: ['Bitcoin', 'cripto', 500000, 2.5, null, 9e10, 'bitcoin', 1e13], ETH: ['Ethereum', 'cripto', 20000, -1.2, null, 5e10, 'ethereum', 2e12], PEPE: ['Pepe', 'cripto', 0.0000612, 4, null, 1e9, 'pepe', 1e10] } };
const st2 = base.freshState();
st2.categorias.push({ id: 'cart-c', tipo: 'invest', carteira: true, nome: 'Cripto', emoji: '📈', palavras: [] });
st2.gastos = [
  { id: 'c1', desc: 'Compra BTC', valor: 400, data: diasAtras(20), cat: 'cart-c', metodo: '', criado: 1, ativo: { t: 'BTC', q: 0.001, p: 400000 } },
  { id: 'c2', desc: 'Compra PETR4', valor: 300, data: diasAtras(20), cat: 'cart-c', metodo: '', criado: 2, ativo: { t: 'PETR4', q: 10, p: 30 } },
];
const appC = carregar(st2, undefined, { ...extra, 'gastos.cripto': JSON.stringify(cripto) });
const btc = appC.posicaoCarteira('cart-c').lista.find(a => a.t === 'BTC');
conferir('cripto na carteira: 0,001 BTC × R$ 500 mil = R$ 500, lucro de R$ 100', btc && perto(btc.valor, 500) && perto(btc.resultado, 100) && btc.varDia === 2.5, JSON.stringify(btc && { v: btc.valor, r: btc.resultado, vd: btc.varDia }));
conferir('cripto não tem proventos', btc && !btc.provs.length);
conferir('proventos e robô só para os da B3', appC.acoesCarteiras().join() === 'PETR4' && appC.criptosCarteiras().join() === 'BTC');
conferir('tipo do ativo: Cripto', appC.tipoAtivo('BTC') === 'cripto' && appC.tipoAtivo('ETH') === 'cripto');
const sb = appC.sugerirAtivos('bitcoin', null), se = appC.sugerirAtivos('eth', null), sp = appC.sugerirAtivos('petr', null);
conferir('pesquisa acha cripto pelo nome e pelo código, e as ações continuam', sb[0] && sb[0].t === 'BTC' && se[0] && se[0].t === 'ETH' && sp[0] && sp[0].t === 'PETR4', JSON.stringify([sb[0], se[0], sp[0]]));
conferir('preço de moeda barata não vira R$ 0,00', /0,00006/.test(appC.precoFmt(0.0000612)) && appC.precoFmt(38.5).includes('38,50'), appC.precoFmt(0.0000612));
const oc1 = appC.lerOrdem('comprei 0,01 btc a 480000');
conferir('lê "comprei 0,01 btc a 480000"', oc1 && !oc1.venda && oc1.t === 'BTC' && oc1.q === 0.01 && oc1.p === 480000, JSON.stringify(oc1));
const oc2 = appC.lerOrdem('comprei 200 reais de bitcoin');
conferir('lê "comprei 200 reais de bitcoin": quantidade pelo preço de agora', oc2 && oc2.t === 'BTC' && perto(oc2.q, 0.0004, 1e-9) && oc2.p === 500000 && !oc2.precoInformado, JSON.stringify(oc2));
const oc3 = appC.lerOrdem('tenho 0,5 ethereum');
conferir('lê "tenho 0,5 ethereum"', oc3 && oc3.jaTinha && oc3.t === 'ETH' && oc3.q === 0.5 && oc3.p === 20000, JSON.stringify(oc3));
const oc4 = appC.lerOrdem('vendi 0,0005 btc ontem');
conferir('lê "vendi 0,0005 btc ontem"', oc4 && oc4.venda && oc4.q === 0.0005 && oc4.data === diasAtras(1), JSON.stringify(oc4));
conferir('palavras comuns não viram cripto', appC.lerOrdem('comprei 2 sol') === null && appC.lerOrdem('comprei 1 dot') === null && appC.lerOrdem('comprei 10 de pão') === null && appC.lerOrdem('comprei 5 one') === null);
conferir('quantidade com muitas casas; "1.000" continua mil', appC.parseQtd('0,00045') === 0.00045 && appC.parseQtd('1.000') === 1000 && appC.parseQtd('38,50') === 38.5 && appC.parseQtd('0.5') === 0.5 && appC.parseQtd('1.234,56') === 1234.56);
const rc = appC.lancarOrdemTexto(oc1);
conferir('lança a compra de cripto', rc && rc.g.ativo.t === 'BTC' && rc.g.valor === 4800 && appC.posicaoCarteira('cart-c').lista.find(a => a.t === 'BTC').q === 0.011, JSON.stringify(rc && rc.g));

// ── Vários cartões: cada compra no crédito vai para a fatura do seu cartão
const st3 = base.freshState();
st3.cartao = { nome: 'Nubank', banco: 'nubank', fecha: 25, vence: 5, pagas: {} };
st3.cartoesExtra = [{ id: 'cx1', nome: 'Inter', banco: 'inter', fecha: 25, vence: 5, pagas: {} }];
st3.conta = { valor: 1000, data: diasAtras(40), ts: 0 };
st3.gastos = [
  { id: 'k1', desc: 'Mercado', valor: 100, data: diasAtras(1), cat: 'mercado', metodo: 'credito', criado: 1 },
  { id: 'k2', desc: 'Ifood', valor: 40, data: diasAtras(1), cat: 'restaurante', metodo: 'credito', cartao: 'cx1', criado: 2 },
];
const appK = carregar(st3);
const sK = appK.__estado();
const fN = appK.faturas(sK.cartao), fI = appK.faturas(sK.cartoesExtra[0]);
const somaF = f => [f.aberta, f.fechada].reduce((t, x) => t + x.valor, 0);
conferir('compra sem cartão vai para o principal; com cartão, para o dele', somaF(fN) === 100 && somaF(fI) === 40, `${somaF(fN)} ${somaF(fI)}`);
const pk = appK.parseText('ifood 45 no inter');
conferir('"ifood 45 no inter": crédito no Inter, sem o nome na descrição', pk.metodo === 'credito' && pk.cartao === 'cx1' && pk.desc === 'Ifood', JSON.stringify(pk));
const pk2 = appK.parseText('uber 20 nubank');
conferir('"uber 20 nubank": crédito no principal', pk2.metodo === 'credito' && pk2.cartao === 'c1' && pk2.desc === 'Uber', JSON.stringify(pk2));
conferir('"inter" sem "no" na frente não vira cartão (palavra comum)', !appK.parseText('curso inter 200').cartao && !appK.parseText('caixa de som 80').cartao);
conferir('cada cartão tem a sua cor', appK.bancoDe(sK.cartao) === 'nubank' && appK.bancoDe(sK.cartoesExtra[0]) === 'inter' && appK.bancoDe({ nome: 'Meu Itaú Click' }) === 'itau');
const contaK0 = appK.saldoContaEm(iso(hoje));
sK.cartoesExtra[0].pagas[fI.fechada.fim] = { valor: 40, data: iso(hoje), ts: Date.now() };
conferir('fatura paga de outro cartão também sai da conta', perto(appK.saldoContaEm(iso(hoje)), contaK0 - 40));

console.log(`\ncarteira: ${ok} ok, ${falhas} falha(s)`);
process.exitCode = falhas ? 1 : 0;
