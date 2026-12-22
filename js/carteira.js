/* Gastos · carteira.js: saldo em conta e carteira de ações (ações, FIIs, ETFs e BDRs da B3). */
'use strict';
VERSOES_JS.carteira = '55';

// ───────────────────────── Saldo em conta ─────────────────────────
// Você informa quanto tem na conta em um momento (state.conta = { valor, data, ts }).
// Daí em diante: entradas somam; gastos, aportes e faturas pagas tiram; resgates e proventos voltam.
// Compras no crédito (com o cartão configurado) só saem quando a fatura é paga.
// O que sobra (ou falta) num mês fica na conta e o mês seguinte começa com ele.
const contaAtiva = () => !!(state.conta && typeof state.conta.valor === 'number' && state.conta.data);
function efeitoNaConta(g) {
  if (g.jaTinha) return 0;   // "já tenho": o dinheiro já estava aplicado, não sai da conta
  const t = tipoOf(g);
  if (t === 'entrada') return g.valor;
  if (t === 'gasto') return state.cartao && g.metodo === 'credito' ? 0 : -g.valor;
  if (t === 'invest') return g.resgate ? g.valor : -g.valor;
  return 0;
}
function movimentosConta() {
  const out = [];
  for (const g of state.gastos) { const v = efeitoNaConta(g); if (v) out.push({ data: g.data, criado: g.criado || 0, v }); }
  for (const c of typeof cartoes === 'function' ? cartoes() : [state.cartao].filter(Boolean)) for (const p of Object.values(c.pagas || {})) if (p && +p.valor) out.push({ data: p.data, criado: p.ts || 0, v: -p.valor });
  return out;
}
// Saldo no fim do dia `dia` (yyyy-mm-dd). O valor informado já inclui tudo o que aconteceu até aquele
// dia e foi anotado antes de informar; o resto entra (ou sai, para trás) pela data.
function saldoContaEm(dia) {
  if (!contaAtiva()) return null;
  const a = state.conta;
  let s = a.valor;
  for (const m of movimentosConta()) {
    const depois = m.data > a.data || (m.data === a.data && m.criado > a.ts);
    if (depois && m.data <= dia) s += m.v;
    else if (!depois && m.data > dia) s -= m.v;
  }
  return Math.round(s * 100) / 100;
}
const saldoContaHoje = () => saldoContaEm(isoDate(new Date()));
// Início e fim de um mês: começou com o que ficou do mês anterior
function contaDoMes(key) {
  if (!contaAtiva()) return null;
  const hoje = isoDate(new Date());
  const ini = saldoContaEm(isoDate(new Date(+key.slice(0, 4), +key.slice(5, 7) - 1, 0)));
  const ultimo = `${key}-${pad(daysInMonth(key))}`;
  const fim = saldoContaEm(ultimo < hoje ? ultimo : hoje);
  return { ini, fim, futuro: key > hojeKey(), atual: key === hojeKey() };
}
function openConta() {
  const tem = contaAtiva() ? saldoContaHoje() : null;
  const v0 = Math.abs(tem ?? 0);
  openSheet(`<h3>${ic('carteira')}Saldo em conta</h3>
    <p class="muted small">Quanto você tem na conta <b>agora</b>? Daqui para frente o app soma o que entra, tira o que você gasta e investe e põe de volta o que você resgata (e os proventos das ações). O que sobra num mês passa para o próximo.${state.cartao ? ' Compras no crédito saem da conta quando você marca a fatura como paga.' : ''}</p>
    <div class="valor-grande"><span>R$</span><input name="valor" inputmode="numeric" value="${v0.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}" aria-label="Saldo da conta em reais" data-moeda></div>
    <label class="check"><input type="checkbox" name="negativo" ${tem != null && tem < 0 ? 'checked' : ''}> Estou no negativo</label>
    <div class="sheet-actions">${contaAtiva() ? `<button class="btn ghost" value="delete" formnovalidate>Parar de acompanhar</button>` : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') { const antes = state.conta; delete state.conta; save(); render(); toast('Saldo em conta desligado', 'desfazer', () => { state.conta = antes; save(); render(); }); return; }
      let v = parseAmount(String(fd.get('valor')).trim());
      if (v == null) { toast('Valor inválido'); return false; }
      if (fd.get('negativo')) v = -v;
      const antes = state.conta;
      state.conta = { valor: v, data: isoDate(new Date()), ts: Date.now() };
      save(); render();
      toast(`Na conta: ${money(v)}`, antes ? 'desfazer' : null, antes ? () => { state.conta = antes; save(); render(); } : null, 'carteira');
    });
  bindMoeda($('#sheetForm [data-moeda]'));
}

// ───────────────────────── Carteira de ações ─────────────────────────
// Uma carteira é uma categoria de investimento com `carteira: true`. Cada compra/venda é um lançamento
// de investimento com `ativo: { t: 'PETR4', q: 10, p: 38.5 }` (venda = resgate). Assim o saldo em conta,
// o "investiu no mês" e o total investido já contam as compras e vendas sem nada especial.
// Cotações e proventos vêm do robô (scripts/ativos.py): ativos.json e proventos/<TICKER>.json.
// Os proventos pagos viram entradas automáticas (categoria Proventos) e caem no saldo em conta.
let ATIVOS = null;
try { ATIVOS = JSON.parse(localStorage.getItem('gastos.ativos')); if (ATIVOS && !ATIVOS.a) ATIVOS = null; } catch { ATIVOS = null; }
let PROVS = {};
try { PROVS = JSON.parse(localStorage.getItem('gastos.proventos')) || {}; } catch { PROVS = {}; }
// Criptomoedas: as 250 maiores (CoinGecko, preço em reais). Funcionam 24 h: o app busca direto, sem o robô.
// formato: { ts, a: { BTC: [nome, 'cripto', preço, variação 24h %, null, volume 24h R$, id do CoinGecko, valor de mercado R$] } }
let CRIPTO = null;
try { CRIPTO = JSON.parse(localStorage.getItem('gastos.cripto')); if (CRIPTO && !CRIPTO.a) CRIPTO = null; } catch { CRIPTO = null; }
const cartState = { buscando: false, ultima: 0, cripto: 0, buscandoCripto: false };
const TIPO_ATIVO = { acao: 'Ação', fii: 'FII', etf: 'ETF', bdr: 'BDR', fundo: 'Fundo', cripto: 'Cripto' };
const NOME_PROV = { D: 'Dividendos', J: 'JCP', R: 'Rendimentos', A: 'Amortização', O: 'Proventos' };
const NOME_EVENTO = { S: 'desdobramento', G: 'grupamento', B: 'bonificação' };
const carteiras = () => state.categorias.filter(c => c.carteira && c.tipo === 'invest');
const temCarteira = () => carteiras().length > 0;
const ehTicker = t => /^[A-Z0-9]{4}\d{1,2}$/.test(t || '');
// cripto: símbolo de 2 a 10 letras/números que não tem cara de código da B3 (BTC, ETH, SOL, 1INCH…)
const ehCripto = t => !ehTicker(t) && /^[A-Z0-9]{2,10}$/.test(t || '') && /[A-Z]/.test(t || '');
const ehAtivo = t => ehTicker(t) || ehCripto(t);
const infoAtivo = t => (ehCripto(t) ? CRIPTO && CRIPTO.a[t] : ATIVOS && ATIVOS.a[t]) || null;
const precoAtivo = t => { const a = infoAtivo(t); return a ? a[2] : null; };
const nomeAtivo = t => { const a = infoAtivo(t); return a ? a[0] : ''; };
const tipoAtivo = t => { const a = infoAtivo(t); return a ? a[1] : ehCripto(t) ? 'cripto' : /11$/.test(t) ? 'fii' : /3[2-5]$/.test(t) ? 'bdr' : 'acao'; };
const precoFmt = v => v > 0 && v < 1 ? 'R$ ' + v.toLocaleString('pt-BR', { maximumSignificantDigits: 4 }) : money(v);
const precoCampo = v => (v > 0 && v < 1 ? String(+v.toPrecision(4)) : v.toFixed(2)).replace('.', ',');
// quantidade/preço com muitas casas (0,00045 BTC; PEPE a 0,0000612). "1.000" continua sendo mil.
const parseQtd = x => {
  const s = String(x || '').trim().replace(/^r\$\s*/i, '');
  const dec = /^\d+,\d+$/.test(s) ? s.replace(',', '.') : /^\d+\.\d+$/.test(s) && !/^\d{1,3}\.\d{3}$/.test(s) ? s : null;
  if (dec == null) return parseAmount(s);
  const v = Math.round(parseFloat(dec) * 1e8) / 1e8;
  return v > 0 ? v : null;
};
const qtdFmt = q => q.toLocaleString('pt-BR', { maximumFractionDigits: 8 });
const quandoVar = t => ehCripto(t) ? 'em 24h' : 'hoje';
const pctTxt = (v, sinal = true) => `${sinal && v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const negociacoes = catId => state.gastos.filter(g => g.cat === catId && g.ativo && ehAtivo(g.ativo.t)).sort((a, b) => a.data.localeCompare(b.data) || (a.criado || 0) - (b.criado || 0));
const tickersDe = catId => [...new Set(negociacoes(catId).map(g => g.ativo.t))];
const tickersCarteiras = () => [...new Set(carteiras().flatMap(c => tickersDe(c.id)))];
const acoesCarteiras = () => tickersCarteiras().filter(ehTicker);     // só B3 (proventos, robô)
const criptosCarteiras = () => tickersCarteiras().filter(ehCripto);

function guardarAtivos() { try { localStorage.setItem('gastos.ativos', JSON.stringify(ATIVOS)); } catch { /* cheio */ } }
function guardarProvs() { try { localStorage.setItem('gastos.proventos', JSON.stringify(PROVS)); } catch { /* cheio */ } }
async function carregarAtivos(forcar = false) {
  if (cartState.buscando || (!forcar && ATIVOS && Date.now() - cartState.ultima < 5 * 60000)) return !!ATIVOS;
  cartState.buscando = true; cartState.ultima = Date.now();
  try {
    const r = await fetch('ativos.json', { cache: 'no-cache' });
    if (r.ok) { const j = await r.json(); if (j && j.a) { ATIVOS = j; guardarAtivos(); } }
  } catch { /* offline: fica com a última lista */ }
  await cotacoesDiretas();
  cartState.buscando = false;
  return !!ATIVOS;
}
function guardarCripto() { try { localStorage.setItem('gastos.cripto', JSON.stringify(CRIPTO)); } catch { /* cheio */ } }
const pegar = async (url, ms = 8000) => {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const tm = ctl && setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, ctl ? { signal: ctl.signal } : {}); return r.ok ? await r.json() : null; } catch { return null; } finally { if (tm) clearTimeout(tm); }
};
// Lista e preços das criptos (a cada 2 min no máximo). Se o CoinGecko recusar (limite de pedidos),
// as moedas da carteira são atualizadas pela Binance (dados públicos) e, se faltar, pelo Mercado Bitcoin.
async function carregarCripto(forcar = false) {
  if (cartState.buscandoCripto || (!forcar && CRIPTO && Date.now() - cartState.cripto < 2 * 60e3)) return !!CRIPTO;
  cartState.buscandoCripto = true; cartState.cripto = Date.now();
  const j = await pegar('https://api.coingecko.com/api/v3/coins/markets?vs_currency=brl&order=market_cap_desc&per_page=250&page=1', 10000);
  if (Array.isArray(j) && j.length) {
    const a = {};
    for (const m of j) {
      const s = String(m.symbol || '').toUpperCase();
      if (!ehCripto(s) || a[s] || !(m.current_price > 0)) continue;   // símbolo repetido: fica o de maior valor de mercado
      a[s] = [m.name, 'cripto', m.current_price, m.price_change_percentage_24h != null ? Math.round(m.price_change_percentage_24h * 100) / 100 : null, null, Math.round(m.total_volume || 0), m.id, Math.round(m.market_cap || 0)];
    }
    CRIPTO = { ts: Date.now(), fonte: 'CoinGecko', a: { ...((CRIPTO && CRIPTO.a) || {}), ...a } };
  }
  // as da carteira: preço de agora na Binance (par em reais)
  const minhas = criptosCarteiras();
  if (minhas.length) {
    const pares = minhas.map(s => s + 'BRL');
    let tk = await pegar(`https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(pares))}`);
    if (!Array.isArray(tk)) tk = (await Promise.all(pares.map(p => pegar(`https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${p}`)))).filter(Boolean);
    CRIPTO = CRIPTO || { ts: Date.now(), a: {} };
    const faltam = new Set(minhas);
    for (const x of tk) {
      const s = x.symbol.replace(/BRL$/, ''), v = CRIPTO.a[s] || (CRIPTO.a[s] = [s, 'cripto', 0, null, null, 0, null, 0]);
      if (+x.lastPrice > 0) { v[2] = +x.lastPrice; v[3] = Math.round(+x.priceChangePercent * 100) / 100; faltam.delete(s); }
    }
    if (faltam.size) {
      const mb = await pegar(`https://api.mercadobitcoin.net/api/v4/tickers?symbols=${[...faltam].map(s => s + '-BRL').join(',')}`);
      for (const x of Array.isArray(mb) ? mb : []) {
        const s = x.pair.replace(/-BRL$/, ''), v = CRIPTO.a[s] || (CRIPTO.a[s] = [s, 'cripto', 0, null, null, 0, null, 0]);
        if (+x.last > 0) { v[2] = +x.last; if (+x.open > 0) v[3] = Math.round((x.last / x.open - 1) * 1e4) / 100; }
      }
    }
    CRIPTO.ts = Date.now();
  }
  if (CRIPTO) guardarCripto();
  cartState.buscandoCripto = false;
  return !!CRIPTO;
}
// O robô atualiza a lista a cada ~30 min. Para os ativos da carteira, o app pergunta direto à brapi.dev
// (grátis, sem chave; atraso de ~15 min da B3) e guarda a hora da cotação.
async function cotacoesDiretas() {
  const ts = acoesCarteiras().slice(0, 25);
  if (!ts.length || typeof fetch !== 'function') return;
  const vivos = {};
  await Promise.all(ts.map(async t => {
    try {
      const ctl = typeof AbortController === 'function' ? new AbortController() : null;
      const tm = ctl && setTimeout(() => ctl.abort(), 8000);
      const r = await fetch(`https://brapi.dev/api/quote/list?search=${encodeURIComponent(t)}&limit=5`, ctl ? { signal: ctl.signal } : {});
      if (tm) clearTimeout(tm);
      if (!r.ok) return;
      const j = await r.json();
      const a = (j.stocks || []).find(x => x.stock === t);
      if (a && +a.close > 0) vivos[t] = a;
    } catch { /* sem internet ou a brapi fora: fica com o preço do robô */ }
  }));
  if (!Object.keys(vivos).length) return;
  ATIVOS = ATIVOS || { gerado: null, fechamento: null, aoVivo: false, a: {} };
  for (const [t, a] of Object.entries(vivos)) {
    const v = ATIVOS.a[t];
    if (v) { v[2] = +a.close; v[3] = a.change != null ? Math.round(a.change * 100) / 100 : v[3]; }
    else ATIVOS.a[t] = [a.name || t, tipoAtivo(t), +a.close, a.change != null ? Math.round(a.change * 100) / 100 : null, null];
  }
  ATIVOS.direto = new Date().toISOString();
  guardarAtivos();
}
async function carregarProventos(tickers, forcar = false) {
  let mudou = false;
  await Promise.all(tickers.map(async t => {
    const p = PROVS[t];
    if (!forcar && p && Date.now() - (p.ts || 0) < 6 * 3600e3) return;
    try {
      const r = await fetch(`proventos/${t}.json`, { cache: 'no-cache' });
      if (r.ok) { const j = await r.json(); PROVS[t] = { e: j.e || [], s: j.s || [], ts: Date.now() }; mudou = true; }
      else if (r.status === 404) { PROVS[t] = { e: [], s: [], ts: Date.now() }; mudou = true; }   // ativo sem proventos
    } catch { /* offline */ }
  }));
  for (const t of Object.keys(PROVS)) if (!tickers.includes(t)) { delete PROVS[t]; mudou = true; }
  if (mudou) guardarProvs();
  return mudou;
}
// Busca cotações e proventos dos ativos da carteira (quando há carteira) e atualiza as entradas de proventos
async function atualizarCarteira(forcar = false) {
  if (!temCarteira()) return;
  await carregarAtivos(forcar);
  if (criptosCarteiras().length) await carregarCripto(forcar);
  await carregarProventos(acoesCarteiras(), forcar);
  if (sincronizarProventos()) save();
  if ($('#view-invest') && $('#view-invest').classList.contains('active')) renderInvest();
  else render();
}

// quantidade de um ativo na carteira no fim do dia `dia` (a "data com" do provento)
// "Já tenho" (sem data): conta para os proventos pagos a partir do dia em que foi informado
function qtdEm(catId, t, dia, pag = '') {
  let q = 0;
  for (const g of negociacoes(catId)) {
    if (g.ativo.t !== t) continue;
    if (g.data <= dia || (g.jaTinha && !g.resgate && (!pag || pag >= g.data))) q += g.resgate ? -g.ativo.q : g.ativo.q;
  }
  return Math.max(0, Math.round(q * 1e8) / 1e8);
}
// Posição de cada ativo: quantidade, preço médio, custo, valor de hoje, lucro realizado nas vendas
function posicaoCarteira(catId) {
  const por = {};
  for (const g of negociacoes(catId)) {
    const t = g.ativo.t, p = por[t] || (por[t] = { t, q: 0, custo: 0, realizado: 0, compras: 0, ops: [] });
    p.ops.push(g);
    if (!g.resgate) { p.q += g.ativo.q; p.custo += g.valor; p.compras += g.valor; }
    else {
      const pm = p.q > 0 ? p.custo / p.q : 0, qv = Math.min(g.ativo.q, p.q);
      p.realizado += g.valor - pm * qv; p.custo -= pm * qv; p.q -= qv;
    }
  }
  const hoje = isoDate(new Date());
  const lista = Object.values(por).map(p => {
    p.q = Math.round(p.q * 1e8) / 1e8;
    if (p.q <= 1e-9) { p.q = 0; p.custo = 0; }
    p.pm = p.q ? p.custo / p.q : 0;
    p.preco = precoAtivo(p.t);
    const inf = infoAtivo(p.t);
    p.varDia = inf ? inf[3] : null;
    p.valor = p.q && p.preco != null ? p.q * p.preco : p.q ? null : 0;
    p.resultado = p.valor != null ? p.valor - p.custo : null;
    // proventos
    p.provs = provsDoAtivo(catId, p.t);
    p.recebido = p.provs.filter(x => x.pago).reduce((a, x) => a + x.valor, 0);
    p.aReceber = p.provs.filter(x => !x.pago).reduce((a, x) => a + x.valor, 0);
    // eventos em ações (desdobramento, grupamento, bonificação) depois da 1ª compra: o app avisa para conferir
    const prim = p.ops[0] ? p.ops[0].data : hoje;
    p.eventos = ((PROVS[p.t] || {}).s || []).filter(([dc]) => dc >= prim && dc <= hoje).map(([dc, tp, f]) => ({ data: dc, tipo: tp, fator: f }));
    return p;
  });
  const abertas = lista.filter(p => p.q > 0).sort((a, b) => (b.valor ?? b.custo) - (a.valor ?? a.custo));
  const valor = abertas.every(p => p.valor != null) ? abertas.reduce((a, p) => a + p.valor, 0) : null;
  const custo = abertas.reduce((a, p) => a + p.custo, 0);
  const recebido = lista.reduce((a, p) => a + p.recebido, 0);
  const aReceber = lista.reduce((a, p) => a + p.aReceber, 0);
  const realizado = lista.reduce((a, p) => a + p.realizado, 0);
  const mk = hojeKey();
  const doMes = lista.reduce((a, p) => a + p.provs.filter(x => x.pago && x.pag.startsWith(mk)).reduce((s, x) => s + x.valor, 0), 0);
  return { lista, abertas, valor, custo, recebido, aReceber, realizado, doMes, resultado: valor != null ? valor - custo : null };
}
// Proventos de um ativo para quem tinha ações na "data com". JCP já vem com os 15% de IR descontados.
function provsDoAtivo(catId, t) {
  const hoje = isoDate(new Date()), out = [];
  for (const [dc, pg, v, tp] of (PROVS[t] || {}).e || []) {
    const q = qtdEm(catId, t, dc, pg);
    if (q <= 0) continue;
    const liq = tp === 'J' ? v * 0.85 : v;
    out.push({ t, dataCom: dc, pag: pg || '', tipo: tp, porCota: liq, q, valor: Math.round(q * liq * 100) / 100, pago: !!pg && pg <= hoje, chave: `${catId}|${t}|${dc}|${pg}|${tp}|${v}` });
  }
  return out.filter(x => x.valor >= 0.01).sort((a, b) => (b.pag || '9').localeCompare(a.pag || '9'));
}
// Categoria de entrada "Proventos" (criada na primeira vez)
function catProventos() {
  let c = state.categorias.find(x => x.id === 'proventos');
  if (!c) { c = { id: 'proventos', tipo: 'entrada', nome: 'Proventos', emoji: '💰', palavras: ['dividendo', 'dividendos', 'jcp', 'juros sobre capital', 'proventos', 'rendimento do fii'] }; state.categorias.push(c); }
  return c.id;
}
// Cria/atualiza/apaga as entradas automáticas dos proventos já pagos. Devolve true se mudou algo.
function sincronizarProventos() {
  const ign = state.provIgnorados || {};
  const esperado = new Map();
  for (const c of carteiras()) for (const t of tickersDe(c.id)) for (const p of provsDoAtivo(c.id, t)) if (p.pago && !ign[p.chave]) esperado.set(p.chave, { ...p, cat: c.id });
  let mudou = false;
  const existentes = new Map();
  state.gastos = state.gastos.filter(g => {
    if (g.auto !== 'provento' || !g.prov) return true;
    if (esperado.has(g.prov.k) && !existentes.has(g.prov.k)) { existentes.set(g.prov.k, g); return true; }
    if (g.prov.manual) return true;   // você editou: fica como está
    mudou = true; return false;      // não vale mais (ex.: apagou a compra)
  });
  for (const [k, p] of esperado) {
    const g = existentes.get(k);
    if (g) { if (!g.prov.manual && Math.abs(g.valor - p.valor) > 0.004) { g.valor = p.valor; mudou = true; } continue; }
    state.gastos.push({ id: uid(), desc: `${NOME_PROV[p.tipo] || 'Proventos'} ${p.t}`, valor: p.valor, data: p.pag, cat: catProventos(), metodo: '', criado: Date.now(), auto: 'provento', prov: { k, t: p.t, c: p.cat } });
    mudou = true;
  }
  return mudou;
}
// apagar uma entrada de provento: não volta mais sozinha (desfazer devolve)
function ignorarProvento(g, sim = true) {
  if (!g || g.auto !== 'provento' || !g.prov) return;
  state.provIgnorados = state.provIgnorados || {};
  if (sim) state.provIgnorados[g.prov.k] = true; else delete state.provIgnorados[g.prov.k];
}

// ── Telas
function tkBadge(t) {
  let h = 0; for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const cor = CORES_CAT[h % CORES_CAT.length];
  return `<span class="tk" style="--tk:${cor}" aria-hidden="true">${escapeHtml(t.slice(0, 4))}</span>`;
}
function cotacaoTxt() {
  if (!ATIVOS) return 'sem cotações ainda';
  const dir = new Date(ATIVOS.direto || '');
  if (!isNaN(dir) && Date.now() - dir < 6 * 3600e3 && (!ATIVOS.gerado || dir > new Date(ATIVOS.gerado))) return `cotações de ${isoDate(dir) === isoDate(new Date()) ? 'hoje ' : ''}${dir.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} (B3, atraso de ~15 min)`;
  const g = new Date(ATIVOS.gerado || '');
  const quando = isNaN(g) ? '' : isoDate(g) === isoDate(new Date()) ? `hoje ${g.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : g.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return ATIVOS.aoVivo ? `cotações de ${quando} (B3, atraso de ~15 a 45 min)` : `preços de fechamento de ${dataCurta(ATIVOS.fechamento)}`;
}
// B3 (robô, só em dias úteis) e cripto (app, a qualquer hora)
function cotacaoTag(cp) {
  const cr = cp.abertas.filter(x => ehCripto(x.t)).length;
  if (!cr) return cotacaoTxt();
  const crTxt = CRIPTO && CRIPTO.ts ? `cripto às ${new Date(CRIPTO.ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} (24h, todo dia)` : 'buscando preço das criptos';
  return cr === cp.abertas.length ? crTxt : `${cotacaoTxt()} · ${crTxt}`;
}
// card da carteira dentro de "Meus investimentos"
function carteiraHtml(p) {
  const cp = p.carteira, r = cp.resultado;
  const ativos = cp.abertas.map(a => {
    const peso = cp.valor ? (a.valor || 0) / cp.valor * 100 : 0;
    const res = a.resultado != null && a.custo > 0 ? a.resultado / a.custo * 100 : null;
    return `<li><button type="button" class="ativo-l" data-ativo="${a.t}">${tkBadge(a.t)}<span class="ativo-n"><b>${a.t}</b><small>${qtdFmt(a.q)} × PM ${precoFmt(a.pm)}${a.varDia != null ? ` · <span class="${a.varDia >= 0 ? 'delta-down' : 'delta-up'}">${pctTxt(a.varDia)} ${quandoVar(a.t)}</span>` : ''}</small></span><span class="ativo-v"><b class="num sensivel">${a.valor != null ? money(a.valor) : money(a.custo)}</b><small>${res != null ? `<span class="${res >= 0 ? 'delta-down' : 'delta-up'}">${pctTxt(res)}</span>` : 'sem cotação'}${peso ? ` · ${Math.round(peso)}%` : ''}</small></span></button></li>`;
  }).join('');
  const resumo = [
    `<div><small>Investido</small><b class="num sensivel">${money(cp.custo)}</b></div>`,
    `<div><small>Resultado</small><b class="num sensivel ${r == null ? '' : r >= 0 ? 'delta-down' : 'delta-up'}">${r == null ? '—' : `${r >= 0 ? '+' : '−'}${money(Math.abs(r))}`}</b>${r != null && cp.custo > 0 ? `<small class="${r >= 0 ? 'delta-down' : 'delta-up'}">${pctTxt(r / cp.custo * 100)}</small>` : ''}</div>`,
    `<div><small>Proventos recebidos</small><b class="num sensivel delta-down">${money(cp.recebido)}</b>${cp.doMes > 0 ? `<small>${money(cp.doMes)} este mês</small>` : ''}</div>`,
  ].join('');
  const avisos = cp.abertas.filter(a => a.eventos.length).map(a => `<p class="aviso-ev small">${ic('alerta', 'ic-sm')} ${a.t}: teve ${a.eventos.map(e => `${NOME_EVENTO[e.tipo]} em ${dataCurta(e.data)}`).join(', ')} depois da sua compra. Confira a quantidade na corretora e ajuste se precisar.</p>`).join('');
  return `<div class="cart-resumo">${resumo}</div>
    ${cp.aReceber > 0 ? `<p class="small cart-receber">${ic('calendario', 'ic-sm')} A receber: <b class="sensivel">${money(cp.aReceber)}</b> em proventos já anunciados</p>` : ''}
    ${avisos}
    ${ativos ? `<ul class="ativos">${ativos}</ul>` : `<p class="muted small">Nenhum ativo ainda. Toque em <b>Comprar</b> e escolha a ação, o FII, o ETF ou a cripto.</p>`}
    <p class="muted small cot-tag">${ic('relogio', 'ic-sm')} ${escapeHtml(cotacaoTag(cp))}${cp.realizado ? ` · lucro nas vendas: <span class="sensivel">${cp.realizado >= 0 ? '+' : '−'}${money(Math.abs(cp.realizado))}</span>` : ''}</p>
    <div class="pos-actions">
      <button type="button" class="btn small solid" data-cart="comprar">${ic('mais', 'ic-sm')}Comprar</button>
      <button type="button" class="btn small" data-cart="vender" ${cp.abertas.length ? '' : 'disabled'}>${ic('menos', 'ic-sm')}Vender</button>
      <button type="button" class="btn small ghost" data-cart="proventos">${ic('calendario', 'ic-sm')}Proventos</button>
      <button type="button" class="btn small ghost" data-cart="editar">${ic('editar', 'ic-sm')}Editar</button>
    </div>`;
}
function bindCarteira(el, catId) {
  $$('[data-ativo]', el).forEach(b => b.onclick = () => openAtivo(catId, b.dataset.ativo));
  const on = (k, f) => { const b = $(`[data-cart=${k}]`, el); if (b) b.onclick = f; };
  on('comprar', () => openOrdem(catId, false));
  on('vender', () => openOrdem(catId, true));
  on('proventos', () => openProventos(catId));
  on('editar', () => openCarteira(catId));
}
function openCarteira(id, tComprar = '') {
  const c = id ? catById(id) : { nome: carteiras().length ? '' : 'Minha carteira', emoji: '📈' };
  const n = id ? negociacoes(id).length : 0;
  openSheet(`<h3>${ic('investir')}${id ? 'Editar carteira' : 'Nova carteira de ações'}</h3>
    <p class="muted small">${id ? '' : 'Coloque aqui as ações, FIIs, ETFs, BDRs e criptomoedas que você comprou. O app acompanha a cotação, calcula o preço médio e soma os proventos (que entram no seu saldo em conta).'}</p>
    <div class="field"><label>Nome</label><input name="nome" value="${escapeHtml(c.nome)}" placeholder="ex.: Dividendos, Longo prazo" required maxlength="40"></div>
    <div class="sheet-actions">${id ? `<button class="btn danger" value="delete" formnovalidate>${ic('lixo', 'ic-sm')}Apagar</button>` : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">${id ? 'Salvar' : 'Criar'}</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') {
        if (n && !confirm(`Apagar a carteira e as ${n} compras/vendas dela? Os proventos já recebidos continuam nas entradas.`)) return false;
        const cat = catById(id), idx = state.categorias.indexOf(cat), removidos = state.gastos.filter(g => g.cat === id);
        state.categorias = state.categorias.filter(x => x !== cat);
        state.gastos = state.gastos.filter(g => g.cat !== id);
        for (const g of state.gastos) if (g.auto === 'provento' && g.prov && g.prov.c === id) g.prov.manual = true;   // ficam como entradas normais
        save(); render();
        toast('Carteira apagada', 'desfazer', () => { state.categorias.splice(idx, 0, cat); state.gastos.push(...removidos); save(); render(); });
        return;
      }
      const nome = String(fd.get('nome')).trim();
      if (!nome) return false;
      if (id) { catById(id).nome = nome; save(); render(); return; }
      const nova = { id: 'cart-' + uid().slice(0, 8), tipo: 'invest', carteira: true, nome, emoji: '📈', palavras: [] };
      state.categorias.push(nova);
      ui.posAberta = ui.posAberta || {}; ui.posAberta[nova.id] = true;
      save(); render();
      carregarAtivos();
      toast(`Carteira “${nome}” criada`, null, null, 'investir');
      setTimeout(() => openOrdem(nova.id, false, tComprar), 350);
    });
}
// sugestões de ativos enquanto digita (código ou nome)
function sugerirAtivos(q, so, limite = 7) {
  if (!ATIVOS && !CRIPTO) return [];
  const Q = norm(q).toUpperCase().replace(/\s+/g, '');
  if (!Q) return [];
  const out = [], nq = norm(q);
  const todos = [...Object.entries((ATIVOS && ATIVOS.a) || {}), ...Object.entries((CRIPTO && CRIPTO.a) || {}).filter(([t]) => ehCripto(t))];
  for (const [t, a] of todos) {
    if (so && !so.includes(t)) continue;
    const s = t === Q ? -1 : t.startsWith(Q) ? 0 : t.includes(Q) ? 1 : norm(a[0]).startsWith(nq) ? 1 : norm(a[0]).includes(nq) ? 2 : -9;
    if (s > -9) out.push([s, t, a]);
  }
  // mais negociados primeiro (PETR4 antes de PETR3), depois o mais curto
  return out.sort((x, y) => x[0] - y[0] || (y[2][5] || 0) - (x[2][5] || 0) || x[1].length - y[1].length || x[1].localeCompare(y[1])).slice(0, limite).map(([, t, a]) => ({ t, nome: a[0], tipo: a[1], preco: a[2] }));
}
// Comprar / vender (ou editar uma negociação)
// ── Compra e venda digitadas ou faladas na entrada rápida: "comprei 10 petr4 a 38,50", "vendi 5 mxrf11"
const RX_ORDEM = /^\s*(comprei|compra|comprar|vendi|venda|vender|j[aá] tenho|tenho)\s+(\d+(?:[.,]\d+)?)\s+(?:(?:a[çc][õo]es|cotas?|pap[eé]is)\s+(?:d[aeo]s?\s+)?)?([a-z0-9]{4}\s?\d{1,2})\b(?:\s+(?:a|por|de|@|cada|pagando)\s*(?:r\$\s*)?(\d+(?:[.,]\d+)?))?(?:\s+(?:cada|a cota|a a[çc][ãa]o|por cota|por a[çc][ãa]o))?(.*)$/i;
// Cripto: só nomes e símbolos conhecidos (palavras como "sol", "uni" ou "dot" ficam de fora para não confundir)
const CRIPTO_NOMES = { bitcoin: 'BTC', btc: 'BTC', bitcoins: 'BTC', ethereum: 'ETH', eth: 'ETH', ether: 'ETH', solana: 'SOL', cardano: 'ADA', ripple: 'XRP', xrp: 'XRP', dogecoin: 'DOGE', doge: 'DOGE', tether: 'USDT', usdt: 'USDT', usdc: 'USDC', bnb: 'BNB', litecoin: 'LTC', ltc: 'LTC', polkadot: 'DOT', chainlink: 'LINK', avalanche: 'AVAX', avax: 'AVAX', tron: 'TRX', trx: 'TRX', shiba: 'SHIB', shib: 'SHIB', pepe: 'PEPE', toncoin: 'TON', stellar: 'XLM', xlm: 'XLM', uniswap: 'UNI', 'bitcoin cash': 'BCH', bch: 'BCH', polygon: 'POL', monero: 'XMR', xmr: 'XMR', sui: 'SUI', aave: 'AAVE', near: 'NEAR' };
const RX_CRIPTO_NOME = Object.keys(CRIPTO_NOMES).sort((a, b) => b.length - a.length).join('|');
const RX_ORDEM_CRIPTO = new RegExp(`^\\s*(comprei|compra|comprar|vendi|venda|vender|j[aá] tenho|tenho)\\s+(?:(r\\$\\s*)?(\\d+(?:[.,]\\d+)*)\\s*(reais|conto|r\\$)?\\s+(?:de|em)\\s+|(\\d+(?:[.,]\\d+)?)\\s+)(${RX_CRIPTO_NOME})\\b(?:\\s+(?:a|por|@|cada|pagando)\\s*(?:r\\$\\s*)?(\\d+(?:[.,]\\d+)*))?(?:\\s+(?:cada|a unidade|por unidade))?(.*)$`, 'i');
function lerOrdemCripto(text) {
  const m = RX_ORDEM_CRIPTO.exec(String(text || ''));
  if (!m) return null;
  const t = CRIPTO_NOMES[m[6].toLowerCase()];
  const venda = /^vend/i.test(m[1]), jaTinha = /tenho/i.test(m[1]);
  const pInf = m[7] ? parseQtd(m[7]) : null, p = pInf || precoAtivo(t);
  let q;
  if (m[3] != null) {   // "200 reais de bitcoin": a quantidade sai do preço
    if (!m[2] && !m[4]) return null;
    const v = parseAmount(m[3]);
    q = p ? Math.round(v / p * 1e8) / 1e8 : 0;
  } else q = parseQtd(m[5]);
  const resto = parseText(m[8] || '');
  return { venda, t, q, p, precoInformado: !!pInf, data: jaTinha ? isoDate(new Date()) : resto.data, jaTinha };
}
function lerOrdem(text) {
  const m = RX_ORDEM.exec(String(text || ''));
  if (!m) return lerOrdemCripto(text);
  const t = m[3].toUpperCase().replace(/\s+/g, '');
  if (!ehTicker(t)) return lerOrdemCripto(text);
  const venda = /^vend/i.test(m[1]), jaTinha = /tenho/i.test(m[1]);
  const q = parseAmount(m[2]), pInf = m[4] ? parseAmount(m[4]) : null;
  const p = pInf || precoAtivo(t);
  const resto = parseText(m[5] || '');
  return { venda, t, q, p, precoInformado: !!pInf, data: jaTinha ? isoDate(new Date()) : resto.data, jaTinha };
}
// carteira onde a ordem entra: a venda sai de quem tem o ativo; a compra vai para quem já tem, senão a primeira
function carteiraDaOrdem(o) {
  const cs = carteiras();
  if (!cs.length) return null;
  const com = cs.map(c => ({ c, q: qtdEm(c.id, o.t, '9999-12-31') })).sort((a, b) => b.q - a.q);
  return (com[0].q > 0 ? com[0].c : cs[0]);
}
// Resumo para a prévia da entrada rápida
function ordemPrevia(o) {
  const c = carteiraDaOrdem(o);
  if (!c) return `<span class="chip">${ic('investir', 'ic-sm')} Crie uma carteira em Investir para registrar ações</span>`;
  const tem = qtdEm(c.id, o.t, '9999-12-31');
  return [
    `<span class="chip value invest">${o.p ? money(o.q * o.p) : 'sem preço'}</span>`,
    `<span class="chip">${ic(o.venda ? 'menos' : 'mais', 'ic-sm')} ${o.jaTinha ? 'Já tenho' : o.venda ? 'Venda' : 'Compra'} · ${qtdFmt(o.q)} ${tkBadge(o.t)} ${o.p ? `${o.jaTinha ? 'PM' : 'a'} ${precoFmt(o.p)}${o.precoInformado ? '' : ' (cotação)'}` : ''}</span>`,
    `<span class="chip">${badge(c, 'xs')}${escapeHtml(c.nome)}</span>`,
    o.jaTinha ? `<span class="chip">não sai do saldo em conta</span>` : `<span class="chip">${ic('calendario', 'ic-sm')} ${relDay(o.data)}</span>`,
    o.venda && o.q > tem + 1e-9 ? `<span class="chip aviso">você tem ${qtdFmt(tem)} ${o.t}</span>` : '',
  ].join('');
}
// Salva a ordem digitada; se faltar algo (preço, quantidade a vender), abre a tela de compra/venda já preenchida
function lancarOrdemTexto(o) {
  const c = carteiraDaOrdem(o);
  if (!c) { toast('Crie uma carteira em Investir primeiro'); return null; }
  const hoje = isoDate(new Date());
  const tem = qtdEm(c.id, o.t, '9999-12-31');
  if (!o.p || !o.q || o.data > hoje || (o.venda && o.q > tem + 1e-9)) {
    openOrdem(c.id, o.venda, o.t, null, { q: o.q ? String(o.q).replace('.', ',') : '', p: o.p ? precoCampo(o.p) : '', data: o.data, jaTinha: o.jaTinha });
    return null;
  }
  const valor = Math.round(o.q * o.p * 100) / 100;
  const g = lancarInterno({ desc: `${o.jaTinha ? 'Já tinha' : o.venda ? 'Venda' : 'Compra'} ${o.t}`, valor, data: o.data, cat: c.id, resgate: o.venda, ativo: { t: o.t, q: o.q, p: o.p < 1 ? +o.p.toPrecision(6) : Math.round(o.p * 1e4) / 1e4 }, ...(o.jaTinha ? { jaTinha: true } : {}) });
  sincronizarProventos(); save();
  carregarProventos(acoesCarteiras()).then(m => { if (m && sincronizarProventos()) save(); render(); });
  return { g, msg: `${o.jaTinha ? 'Adicionou' : o.venda ? 'Vendeu' : 'Comprou'} ${qtdFmt(o.q)} ${o.t} · ${money(valor)}` };
}

function openOrdem(catId, venda, tSel = '', editar = null, pre = null) {
  const cp = posicaoCarteira(catId);
  const tem = t => { const a = cp.lista.find(x => x.t === t); return a ? a.q + (editar && editar.resgate && editar.ativo.t === t ? editar.ativo.q : 0) : 0; };
  const so = venda ? cp.abertas.map(a => a.t).concat(editar ? [editar.ativo.t] : []) : null;
  const g0 = editar ? editar.ativo : { t: tSel, q: (pre && pre.q) || '', p: (pre && pre.p) || '' };
  const hoje = isoDate(new Date());
  openSheet(`<h3>${ic(venda ? 'menos' : 'mais')}${editar ? 'Editar ' + (venda ? 'venda' : 'compra') : venda ? 'Vender' : 'Comprar'}</h3>
    <div class="field ativo-busca"><label for="oT">Ativo</label><input id="oT" name="t" value="${escapeHtml(g0.t)}" placeholder="${venda ? 'qual ativo?' : 'ex.: PETR4, MXRF11, Itaú, Bitcoin'}" autocomplete="off" autocapitalize="characters" required ${editar ? 'readonly' : ''}><div class="sug" id="oSug" role="listbox"></div><small id="oInfo" class="muted"></small></div>
    <div class="field-row"><div class="field"><label for="oQ">Quantidade</label><input id="oQ" name="q" inputmode="decimal" value="${g0.q ? String(g0.q).replace('.', ',') : ''}" placeholder="ex.: 10" required></div>
    <div class="field"><label for="oP">Preço por cota (R$)</label><input id="oP" name="p" inputmode="decimal" value="${g0.p ? String(g0.p).replace('.', ',') : ''}" placeholder="ex.: 38,50" required></div></div>
    <div class="field" id="oVField" hidden><label for="oV">Ou o valor que investiu (R$)</label><input id="oV" inputmode="decimal" placeholder="ex.: 200" autocomplete="off"><small class="muted">A quantidade é calculada pelo preço.</small></div>
    ${venda ? '' : `<label class="check"><input type="checkbox" name="jaTinha" id="oJa" ${(editar && editar.jaTinha) || (pre && pre.jaTinha) ? 'checked' : ''}> Já tenho (não lembro quando comprei)</label>`}
    <div class="field" id="oDField"><label for="oD">Data</label><input id="oD" type="date" name="data" value="${editar ? editar.data : (pre && pre.data && pre.data <= hoje ? pre.data : hoje)}" max="${hoje}" required></div>
    <p class="small ordem-total" id="oTot"></p>
    <p class="muted small" id="oNota">${venda ? 'O valor da venda volta para o seu saldo em conta.' : 'O valor sai do seu saldo em conta e entra na carteira.'} Taxas da corretora: some no preço, se quiser.</p>
    <div class="sheet-actions">${editar ? `<button class="btn danger" value="delete" formnovalidate>${ic('lixo', 'ic-sm')}Excluir</button>` : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">${editar ? 'Salvar' : venda ? 'Vender' : 'Comprar'}</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') { apagarLancamento(editar.id); return; }
      const t = String(fd.get('t')).trim().toUpperCase().replace(/\s+/g, '');
      const ja = !venda && !!fd.get('jaTinha');
      const q = parseQtd(fd.get('q')), p = parseQtd(fd.get('p'));
      const data = ja ? (editar && editar.jaTinha ? editar.data : hoje) : String(fd.get('data'));
      if (!ehAtivo(t)) { toast('Escolha um ativo da lista (ex.: PETR4, BTC)'); return false; }
      if ((ehCripto(t) ? CRIPTO : ATIVOS) && !infoAtivo(t) && !confirm(`${t} não está na lista ${ehCripto(t) ? 'de criptomoedas' : 'da B3'}. Salvar mesmo assim?`)) return false;
      if (!q || q <= 0) { toast('Quantidade inválida'); return false; }
      if (!p || p <= 0) { toast('Preço inválido'); return false; }
      if (data > hoje) { toast('A data não pode ser no futuro'); return false; }
      if (venda && q > tem(t) + 1e-9) { toast(`Você tem ${qtdFmt(tem(t))} ${t}`); return false; }
      const valor = Math.round(q * p * 100) / 100;
      if (editar) {
        Object.assign(editar, { valor, data, desc: `${ja ? 'Já tinha' : venda ? 'Venda' : 'Compra'} ${t}` }); editar.ativo = { t, q, p };
        if (ja) editar.jaTinha = true; else delete editar.jaTinha;
        sincronizarProventos(); save(); render(); carregarProventos(acoesCarteiras()).then(m => { if (m && sincronizarProventos()) save(); render(); });
        toast('Salvo'); return;
      }
      const g = lancarInterno({ desc: `${ja ? 'Já tinha' : venda ? 'Venda' : 'Compra'} ${t}`, valor, data, cat: catId, resgate: venda, ativo: { t, q, p }, ...(ja ? { jaTinha: true } : {}) });
      sincronizarProventos(); save(); render();
      carregarProventos(acoesCarteiras()).then(m => { if (m && sincronizarProventos()) save(); render(); });
      toast(`${ja ? 'Adicionou' : venda ? 'Vendeu' : 'Comprou'} ${qtdFmt(q)} ${t} · ${money(valor)}`, 'desfazer', () => { state.gastos = state.gastos.filter(x => x !== g); sincronizarProventos(); save(); render(); }, venda ? 'menos' : 'mais');
    });
  const iT = $('#oT'), iQ = $('#oQ'), iP = $('#oP'), sug = $('#oSug'), info = $('#oInfo'), tot = $('#oTot');
  const ja = $('#oJa');
  const iV = $('#oV');
  const modoJa = () => {
    const on = !!(ja && ja.checked), cr = ehCripto(iT.value.trim().toUpperCase());
    $('#oDField').hidden = on; $('#oD').required = !on;
    $('label[for=oP]').textContent = on ? 'Preço médio (R$)' : cr ? 'Preço por unidade (R$)' : 'Preço por cota (R$)';
    $('#oVField').hidden = !cr || venda;
    $('#oNota').textContent = on ? 'Entra na carteira a partir de hoje e não sai do saldo em conta (o dinheiro já estava investido). O preço médio está na corretora.' : 'O valor sai do seu saldo em conta e entra na carteira. Taxas da corretora: some no preço, se quiser.';
  };
  if (ja) ja.onchange = modoJa;
  modoJa();
  iV.oninput = () => {
    const v = parseAmount(iV.value.trim() || '0') || 0, p = parseQtd(iP.value) || 0;
    if (v > 0 && p > 0) iQ.value = qtdFmt(Math.round(v / p * 1e8) / 1e8).replace(/\./g, '');
    mostrarInfo();
  };
  const mostrarInfo = () => {
    const t = iT.value.trim().toUpperCase(), a = infoAtivo(t);
    info.innerHTML = a ? `${escapeHtml(a[0])} · ${TIPO_ATIVO[a[1]] || ''} · agora ${precoFmt(a[2])}${venda ? ` · você tem ${qtdFmt(tem(t))}` : ''}` : '';
    modoJa();
    const q = parseQtd(iQ.value) || 0, p = parseQtd(iP.value) || 0;
    tot.innerHTML = q && p ? `Total: <b>${money(q * p)}</b>` : '';
  };
  const escolher = t => {
    iT.value = t; sug.innerHTML = '';
    if (!iP.value && precoAtivo(t) != null) iP.value = precoCampo(precoAtivo(t));
    if (venda && !iQ.value) iQ.value = qtdFmt(tem(t));
    mostrarInfo(); iQ.focus();
  };
  iT.oninput = () => {
    const lista = sugerirAtivos(iT.value, so);
    sug.innerHTML = lista.map(s => `<button type="button" role="option" data-t="${s.t}">${tkBadge(s.t)}<span><b>${s.t}</b><small>${escapeHtml(s.nome)} · ${TIPO_ATIVO[s.tipo] || ''}</small></span><span class="num">${precoFmt(s.preco)}</span></button>`).join('');
    $$('[data-t]', sug).forEach(b => b.onclick = () => escolher(b.dataset.t));
    mostrarInfo();
  };
  iQ.oninput = mostrarInfo;
  iP.oninput = () => { if (iV.value.trim()) iV.oninput(); else mostrarInfo(); };
  carregarCripto().then(ok => { if (ok && document.activeElement === iT && iT.value) iT.oninput(); else if (ok && document.body.contains(iT)) mostrarInfo(); });
  if (!ATIVOS) carregarAtivos().then(ok => { if (ok && document.body.contains(iT)) { iT.oninput(); } else if (!ok) info.textContent = 'Sem a lista de ativos agora (sem internet?). Dá para digitar o código.'; });
  if (venda && !g0.t && cp.abertas.length === 1) escolher(cp.abertas[0].t);
  else if (g0.t) { mostrarInfo(); if (!editar && tSel) escolher(tSel); }
  else if (!venda && !editar) setTimeout(() => iT.focus(), 50);
}
// Detalhe de um ativo: posição, negociações e proventos
function openAtivo(catId, t) {
  const cp = posicaoCarteira(catId), a = cp.lista.find(x => x.t === t);
  if (!a) return;
  const res = a.resultado;
  const ops = [...a.ops].reverse().map(g => `<li><button type="button" class="op-l" data-op="${g.id}"><span>${g.resgate ? 'Venda' : 'Compra'} · ${dataCurta(g.data)}/${g.data.slice(2, 4)}<small>${qtdFmt(g.ativo.q)} × ${money(g.ativo.p)}</small></span><b class="num sensivel ${g.resgate ? 'delta-down' : ''}">${g.resgate ? '+' : ''}${money(g.valor)}</b></button></li>`).join('');
  const provs = a.provs.slice(0, 12).map(x => `<li><span>${NOME_PROV[x.tipo] || 'Provento'} · ${x.pag ? (x.pago ? 'pago ' : 'paga ') + dataCurta(x.pag) : 'data a definir'}<small>data com ${dataCurta(x.dataCom)} · ${qtdFmt(x.q)} × ${money(x.porCota).replace(/(\d)$/, '$1')}${x.tipo === 'J' ? ' (já sem IR)' : ''}</small></span><b class="num sensivel ${x.pago ? 'delta-down' : 'muted'}">${x.pago ? '+' : ''}${money(x.valor)}</b></li>`).join('');
  openSheet(`<h3 class="ativo-h">${tkBadge(t)}<span>${t}<small>${escapeHtml(nomeAtivo(t))}${infoAtivo(t) ? ' · ' + TIPO_ATIVO[tipoAtivo(t)] : ''}</small></span></h3>
    <div class="cart-resumo">
      <div><small>Cotação</small><b class="num">${a.preco != null ? money(a.preco) : '—'}</b>${a.varDia != null ? `<small class="${a.varDia >= 0 ? 'delta-down' : 'delta-up'}">${pctTxt(a.varDia)} ${quandoVar(t)}</small>` : ''}</div>
      <div><small>Você tem</small><b class="num sensivel">${qtdFmt(a.q)}</b><small>PM ${money(a.pm)}</small></div>
      <div><small>Valor hoje</small><b class="num sensivel">${a.valor != null ? money(a.valor) : '—'}</b>${res != null && a.custo > 0 ? `<small class="${res >= 0 ? 'delta-down' : 'delta-up'}">${res >= 0 ? '+' : '−'}${money(Math.abs(res))} (${pctTxt(res / a.custo * 100)})</small>` : ''}</div>
    </div>
    <p class="small">Proventos recebidos: <b class="sensivel delta-down">${money(a.recebido)}</b>${a.aReceber > 0 ? ` · a receber: <b class="sensivel">${money(a.aReceber)}</b>` : ''}${a.realizado ? ` · lucro nas vendas: <b class="sensivel">${a.realizado >= 0 ? '+' : '−'}${money(Math.abs(a.realizado))}</b>` : ''}</p>
    ${a.eventos.length ? `<p class="aviso-ev small">${ic('alerta', 'ic-sm')} Teve ${a.eventos.map(e => `${NOME_EVENTO[e.tipo]} em ${dataCurta(e.data)}/${e.data.slice(2, 4)}`).join(', ')} depois da sua compra. A quantidade pode ter mudado: confira na corretora e ajuste a compra se precisar.</p>` : ''}
    <div class="rotulo">Compras e vendas</div><ul class="ops">${ops}</ul>
    ${provs ? `<div class="rotulo">Proventos</div><ul class="ops provs">${provs}</ul>` : `<p class="muted small">${PROVS[t] ? 'Nenhum provento desde a sua primeira compra.' : 'Os proventos aparecem quando o app conseguir baixar os dados (precisa de internet).'}</p>`}
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Fechar</button><button class="btn" value="grafico">${ic('analise', 'ic-sm')}Gráfico</button><button class="btn" value="vender" ${a.q ? '' : 'disabled'}>Vender</button><button class="btn solid" value="comprar">Comprar</button></div></div>`,
    action => {
      if (action === 'comprar') setTimeout(() => openOrdem(catId, false, t), 300);
      if (action === 'vender') setTimeout(() => openOrdem(catId, true, t), 300);
      if (action === 'grafico') setTimeout(() => openCotacao(t), 300);
    });
  $$('#sheetForm [data-op]').forEach(b => b.onclick = () => { const g = state.gastos.find(x => x.id === b.dataset.op); $('#sheet').close(); if (g) setTimeout(() => openOrdem(catId, !!g.resgate, g.ativo.t, g), 300); });
}
// Proventos da carteira: por mês, recebidos e a receber
function openProventos(catId) {
  const cp = posicaoCarteira(catId);
  const todos = cp.lista.flatMap(a => a.provs).sort((a, b) => (b.pag || '9').localeCompare(a.pag || '9'));
  const futuros = todos.filter(x => !x.pago), pagos = todos.filter(x => x.pago);
  const porMes = {};
  for (const x of pagos) porMes[x.pag.slice(0, 7)] = (porMes[x.pag.slice(0, 7)] || 0) + x.valor;
  const meses = [...Array(12)].map((_, i) => shiftMonth(hojeKey(), i - 11));
  const vals = meses.map(k => Math.round((porMes[k] || 0) * 100) / 100);
  const linha = x => `<li><span>${tkBadge(x.t)}${x.t} · ${NOME_PROV[x.tipo] || 'Provento'}<small>${x.pag ? (x.pago ? 'pago ' : 'paga ') + dataCurta(x.pag) + '/' + x.pag.slice(2, 4) : 'data a definir'} · ${qtdFmt(x.q)} cotas</small></span><b class="num sensivel ${x.pago ? 'delta-down' : 'muted'}">${x.pago ? '+' : ''}${money(x.valor)}</b></li>`;
  openSheet(`<h3>${ic('calendario')}Proventos · ${escapeHtml(catById(catId).nome)}</h3>
    <div class="cart-resumo"><div><small>Recebidos</small><b class="num sensivel delta-down">${money(cp.recebido)}</b></div><div><small>Este mês</small><b class="num sensivel">${money(cp.doMes)}</b></div><div><small>A receber</small><b class="num sensivel">${money(cp.aReceber)}</b></div></div>
    <div id="provChart" class="chart"></div>
    <p class="muted small">Os proventos pagos entram sozinhos como <b>entradas</b> (categoria Proventos) na data do pagamento e somam no saldo em conta. JCP aparece já com os 15% de imposto descontados.</p>
    ${futuros.length ? `<div class="rotulo">A receber</div><ul class="ops provs">${futuros.map(linha).join('')}</ul>` : ''}
    <div class="rotulo">Recebidos</div>${pagos.length ? `<ul class="ops provs">${pagos.slice(0, 40).map(linha).join('')}</ul>` : '<p class="muted small">Nenhum ainda.</p>'}
    <div class="sheet-actions"><span></span><div class="right"><button class="btn solid" value="cancel" formnovalidate>Fechar</button></div></div>`, () => {});
  const ch = $('#provChart');
  if (vals.some(v => v)) ch.innerHTML = columnChart(vals, meses.map(k => monthName(k, true)), meses.map((k, i) => [`proventos em ${monthName(k)}`, vals[i]]), { width: ch.clientWidth || 320, valueLabels: true, cls: 's3', titulo: 'Proventos por mês' });
  else ch.remove();
}
