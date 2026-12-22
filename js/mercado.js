/* Gastos · mercado.js: pesquisar qualquer ação, FII, ETF ou BDR da B3 (ou criptomoeda) e ver preço, gráfico e proventos. */
'use strict';
VERSOES_JS.mercado = '55';

// Fontes (todas grátis, sem chave):
//  - precos/<TICKER>.json: histórico de fechamentos montado pelo robô (scripts/precos.py) com os arquivos da B3;
//  - cotacao.b3.com.br: preço de agora e gráfico do dia (a B3 libera para qualquer site; atraso de ~15 min);
//  - proventos/<TICKER>.json e ativos.json: do robô (scripts/ativos.py);
//  - cripto (negocia 24h, todo dia, sem robô): Binance (dados públicos, par em reais), Mercado Bitcoin e CoinGecko.
const B3_COT = 'https://cotacao.b3.com.br/mds/api/v1/';
const MERC = { precos: {}, provs: {}, vivo: {}, dia: {}, cripto: {} };
const PERIODOS = [['1D', 1], ['1M', 31], ['6M', 183], ['1A', 366], ['5A', 99999]];

async function pegarJson(url, ms = 8000) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const tm = ctl && setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, ctl ? { signal: ctl.signal, cache: 'no-cache' } : { cache: 'no-cache' });
    return r.ok ? await r.json() : r.status === 404 ? null : undefined;
  } catch { return undefined; } finally { if (tm) clearTimeout(tm); }
}
// histórico: { b: '2021-12-08', d: [0, 7, 7, …, 1, 1], c: [..] } → [{ d: '2021-12-08', v: 28.1 }, …]
async function historicoAtivo(t) {
  const cache = MERC.precos[t];
  if (cache && Date.now() - cache.ts < 30 * 60e3) return cache.pts;
  const j = await pegarJson(`precos/${t}.json`, 12000);
  if (!j || !j.c) { if (j === null) MERC.precos[t] = { ts: Date.now(), pts: null }; return cache ? cache.pts : null; }
  const pts = [];
  let d = parseISO(j.b);
  j.d.forEach((n, i) => { d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); pts.push({ d: isoDate(d), v: j.c[i] }); });
  MERC.precos[t] = { ts: Date.now(), pts };
  return pts;
}
async function proventosAtivo(t) {
  if (PROVS[t]) return PROVS[t];
  const c = MERC.provs[t];
  if (c && Date.now() - c.ts < 6 * 3600e3) return c;
  const j = await pegarJson(`proventos/${t}.json`);
  if (j === undefined) return c || null;
  MERC.provs[t] = { e: (j && j.e) || [], s: (j && j.s) || [], ts: Date.now() };
  return MERC.provs[t];
}
// preço de agora direto da B3 (abertura, mínima, máxima, variação)
async function cotacaoAoVivo(t) {
  const c = MERC.vivo[t];
  if (c && Date.now() - c.ts < 60e3) return c;
  const j = await pegarJson(`${B3_COT}instrumentQuotation/${t}`, 6000);
  const q = j && j.Trad && j.Trad[0] && j.Trad[0].scty && j.Trad[0].scty.SctyQtn;
  if (!q || !(q.curPrc > 0)) return c || null;
  MERC.vivo[t] = { ts: Date.now(), preco: q.curPrc, var: q.prcFlcn, abertura: q.opngPric, min: q.minPric, max: q.maxPric, hora: j.Msg && j.Msg.dtTm };
  return MERC.vivo[t];
}
// gráfico do dia, minuto a minuto
async function graficoDoDia(t) {
  const c = MERC.dia[t];
  if (c && Date.now() - c.ts < 60e3) return c;
  const j = await pegarJson(`${B3_COT}DailyFluctuationHistory/${t}`, 8000);
  const l = j && j.TradgFlr && j.TradgFlr.scty && j.TradgFlr.scty.lstQtn;
  if (!l || !l.length) return c || null;
  MERC.dia[t] = { ts: Date.now(), data: j.TradgFlr.date, pts: l.filter(x => x.closPric > 0).map(x => ({ d: String(x.dtTm).slice(0, 5), v: x.closPric })) };
  return MERC.dia[t];
}

// ── Cripto
const BINANCE = 'https://data-api.binance.vision/api/v3/';
// período → vela da Binance (intervalo, quantidade) e dias no CoinGecko (o grátis vai até 365)
const VELAS = { '1D': ['5m', 288, 1], '1M': ['1h', 720, 30], '6M': ['1d', 183, 180], '1A': ['1d', 365, 365], '5A': ['1w', 261, 365] };
const hhmm = dt => dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
// [ms, preço] → ponto do gráfico; no 1D o rótulo é a hora
const pontoCripto = (ms, v, per) => { const dt = new Date(ms); return per === '1D' ? { d: hhmm(dt), dia: isoDate(dt), v } : { d: isoDate(dt), h: hhmm(dt), v }; };
async function historicoCripto(s, per) {
  const k = s + per, c = MERC.cripto[k];
  if (c && Date.now() - c.ts < 60e3) return c.pts;
  const [iv, n, dias] = VELAS[per];
  const velas = par => pegarJson(`${BINANCE}klines?symbol=${par}&interval=${iv}&limit=${n}`, 10000);
  let pts = null;
  const brl = s === 'BRL' ? null : await velas(s + 'BRL');
  if (Array.isArray(brl) && brl.length > 1) pts = brl.map(x => pontoCripto(x[0], +x[4], per));
  else if (s !== 'USDT') {   // sem par em reais: em dólar (USDT) × cotação do USDT em reais
    const [usd, usdt] = await Promise.all([velas(s + 'USDT'), velas('USDTBRL')]);
    if (Array.isArray(usd) && usd.length > 1 && Array.isArray(usdt) && usdt.length) {
      const m = new Map(usdt.map(x => [x[0], +x[4]]));
      let ult = +usdt[0][4];
      pts = usd.map(x => { ult = m.get(x[0]) || ult; return pontoCripto(x[0], +x[4] * ult, per); });
    }
  }
  const id = !pts && infoAtivo(s) && infoAtivo(s)[6];
  if (id) {
    const j = await pegarJson(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(id)}/market_chart?vs_currency=brl&days=${dias}`, 10000);
    if (j && Array.isArray(j.prices) && j.prices.length > 1) pts = j.prices.map(([ms, v]) => pontoCripto(ms, v, per));
  }
  if (pts) MERC.cripto[k] = { ts: Date.now(), pts };
  return pts || (c ? c.pts : null);
}
// preço de agora, variação e faixa das últimas 24h
async function cotacaoCripto(s) {
  const c = MERC.vivo[s];
  if (c && Date.now() - c.ts < 30e3) return c;
  const j = await pegarJson(`${BINANCE}ticker/24hr?symbol=${s}BRL`, 6000);
  if (j && +j.lastPrice > 0) return (MERC.vivo[s] = { ts: Date.now(), preco: +j.lastPrice, var: +j.priceChangePercent, min: +j.lowPrice, max: +j.highPrice, hora: new Date().toISOString() });
  const mb = await pegarJson(`https://api.mercadobitcoin.net/api/v4/tickers?symbols=${s}-BRL`, 6000);
  const x = Array.isArray(mb) && mb[0];
  if (x && +x.last > 0) return (MERC.vivo[s] = { ts: Date.now(), preco: +x.last, var: +x.open > 0 ? (x.last / x.open - 1) * 100 : null, min: +x.low, max: +x.high, hora: new Date().toISOString() });
  return c || null;
}
const compacto = v => 'R$ ' + v.toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
// mínima/máxima cabem no quadrinho: R$ 395,3 mil
const precoCurto = v => v >= 1e5 ? compacto(v) : precoFmt(v);

// ── Gráfico de preço (escala do mínimo ao máximo, arrastar o dedo mostra o preço de cada dia)
function priceChart(pts, opt = {}) {
  const W = Math.max(260, opt.width || 340), H = 168, padT = 14, padB = 22;
  const vals = pts.map(p => p.v);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (opt.ref != null) { min = Math.min(min, opt.ref); max = Math.max(max, opt.ref); }
  const folga = (max - min) * 0.08 || max * 0.01 || 1;
  min -= folga; max += folga;
  const x = i => pts.length < 2 ? W / 2 : 2 + (W - 4) * i / (pts.length - 1);
  const y = v => padT + (H - padT - padB) * (1 - (v - min) / (max - min));
  const sobe = vals[vals.length - 1] >= (opt.ref ?? vals[0]);
  const cor = sobe ? 'var(--in-ink)' : 'var(--over)';
  const id = 'pc' + (++gradN);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const base = H - padB;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(opt.titulo || 'Gráfico de preço')}" class="preco-svg"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${cor};stop-opacity:.22"/><stop offset="1" style="stop-color:${cor};stop-opacity:0"/></linearGradient></defs>`;
  if (opt.ref != null) svg += `<line class="ref" x1="0" x2="${W}" y1="${y(opt.ref).toFixed(1)}" y2="${y(opt.ref).toFixed(1)}"/>`;
  svg += `<path d="${d}L${x(pts.length - 1).toFixed(1)},${base}L${x(0).toFixed(1)},${base}Z" style="fill:url(#${id})"/>`;
  svg += `<path class="ln-preco" d="${d}" style="stroke:${cor}"/>`;
  const fim = pts.length - 1;
  svg += `<circle class="dot-fim" cx="${x(fim).toFixed(1)}" cy="${y(vals[fim]).toFixed(1)}" r="3.5" style="fill:${cor}"/>`;
  svg += `<text x="2" y="${H - 6}" text-anchor="start">${escapeHtml(opt.rotulo ? opt.rotulo(pts[0]) : pts[0].d)}</text><text x="${W - 2}" y="${H - 6}" text-anchor="end">${escapeHtml(opt.rotulo ? opt.rotulo(pts[fim]) : pts[fim].d)}</text>`;
  svg += `<g class="cursor" hidden><line class="cur-l" y1="${padT - 6}" y2="${base}"/><circle class="cur-p" r="5" style="fill:${cor}"/></g></svg>`;
  return { svg, x, y, W, H };
}
// liga o "arrastar o dedo" do gráfico: mostra preço e data no topo
function ligarCursor(box, pts, g, mostrar, limpar) {
  const svg = $('svg', box);
  if (!svg) return;
  const cur = $('.cursor', svg), l = $('.cur-l', svg), p = $('.cur-p', svg);
  const mover = e => {
    clearTimeout(some);
    const r = svg.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width * g.W;
    const i = Math.max(0, Math.min(pts.length - 1, Math.round((fx - 2) / (g.W - 4) * (pts.length - 1))));
    cur.hidden = false;
    l.setAttribute('x1', g.x(i)); l.setAttribute('x2', g.x(i));
    p.setAttribute('cx', g.x(i)); p.setAttribute('cy', g.y(pts[i].v));
    mostrar(pts[i], i);
  };
  let some = null;
  const sair = () => { clearTimeout(some); cur.hidden = true; if (svg.isConnected) limpar(); };
  svg.addEventListener('pointerdown', e => { mover(e); svg.setPointerCapture && svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) mover(e); });
  // no toque, o preço do ponto fica uns segundos depois de tirar o dedo
  svg.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') sair(); else { clearTimeout(some); some = setTimeout(sair, 4000); } });
  svg.addEventListener('pointercancel', sair);
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') sair(); });
}

// ── Pesquisar
function linhaAtivo(t, a) {
  const v = a && a[3];
  return `<li><button type="button" class="ativo-l" data-ver="${t}">${tkBadge(t)}<span class="ativo-n"><b>${t}</b><small>${escapeHtml(a ? a[0] : '')}${a && TIPO_ATIVO[a[1]] ? ' · ' + TIPO_ATIVO[a[1]] : ''}</small></span><span class="ativo-v"><b class="num">${a ? precoFmt(a[2]) : ''}</b>${v != null ? `<small class="${v >= 0 ? 'delta-down' : 'delta-up'}">${pctTxt(v)}</small>` : ''}</span></button></li>`;
}
function openBuscaAtivo() {
  openSheet(`<h3>${ic('busca')}Pesquisar</h3>
    <div class="field"><label for="bA" class="sr-only">Ação, FII, ETF, BDR ou cripto</label><input id="bA" type="search" placeholder="ex.: PETR4, Itaú, Bitcoin" autocomplete="off" autocapitalize="characters" enterkeyhint="search"></div>
    <div id="bRes" class="busca-res" aria-live="polite"></div>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Fechar</button></div></div>`, () => false);
  const inp = $('#bA'), res = $('#bRes');
  const mostrar = () => {
    if (!ATIVOS && !CRIPTO) { res.innerHTML = `<p class="muted small">${navigator.onLine === false ? 'Sem internet para buscar a lista de ativos.' : 'Carregando a lista de ativos…'}</p>`; return; }
    const q = inp.value.trim();
    let html = '';
    if (q) {
      const r = sugerirAtivos(q, null, 20);
      html = r.length ? `<ul class="ativos">${r.map(x => linhaAtivo(x.t, infoAtivo(x.t))).join('')}</ul>` : `<p class="muted small">Nada encontrado para “${escapeHtml(q)}”.</p>`;
    } else {
      const meus = tickersCarteiras().filter(t => infoAtivo(t));
      if (meus.length) html += `<div class="rotulo">Na sua carteira</div><ul class="ativos">${meus.map(t => linhaAtivo(t, infoAtivo(t))).join('')}</ul>`;
      if (ATIVOS) {
        const top = Object.entries(ATIVOS.a).filter(([t]) => !meus.includes(t)).sort((a, b) => (b[1][5] || 0) - (a[1][5] || 0)).slice(0, 10);
        html += `<div class="rotulo">Mais negociados hoje</div><ul class="ativos">${top.map(([t, a]) => linhaAtivo(t, a)).join('')}</ul>`;
      }
      if (CRIPTO) {
        const cr = Object.entries(CRIPTO.a).filter(([t, a]) => ehCripto(t) && a[7] && !meus.includes(t)).sort((a, b) => (b[1][7] || 0) - (a[1][7] || 0)).slice(0, 8);
        if (cr.length) html += `<div class="rotulo">Cripto · variação em 24h</div><ul class="ativos">${cr.map(([t, a]) => linhaAtivo(t, a)).join('')}</ul>`;
      }
    }
    res.innerHTML = html;
    $$('[data-ver]', res).forEach(b => b.onclick = () => { const t = b.dataset.ver; $('#sheet').close(); setTimeout(() => openCotacao(t), 250); });
  };
  inp.addEventListener('input', mostrar);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const b = $('[data-ver]', res); if (b) b.click(); } });
  mostrar();
  setTimeout(() => inp.focus(), 60);
  if (!ATIVOS || Date.now() - cartState.ultima > 5 * 60e3) carregarAtivos().then(() => { if ($('#bRes')) mostrar(); });
  carregarCripto().then(() => { if ($('#bRes')) mostrar(); });
}

// ── Tela do ativo
function openCotacao(t, periodo = '1A') {
  const a = infoAtivo(t), cr = ehCripto(t);
  const meus = carteiras().map(c => ({ c, q: qtdEm(c.id, t, '9999-12-31') })).filter(x => x.q > 0);
  openSheet(`<div class="cot-top"><h3 class="ativo-h">${tkBadge(t)}<span>${t}<small>${escapeHtml(a ? a[0] : nomeAtivo(t))}${a && TIPO_ATIVO[a[1]] ? ' · ' + TIPO_ATIVO[a[1]] : ''}</small></span></h3></div>
    <div class="cot-preco"><b class="num" id="cPreco">${a ? precoFmt(a[2]) : '—'}</b><span id="cVar"></span><small class="muted" id="cHora"></small></div>
    <div class="periodos" role="group" aria-label="Período do gráfico">${PERIODOS.map(([p]) => `<button type="button" data-per="${p}" class="${p === periodo ? 'sel' : ''}" aria-pressed="${p === periodo}">${p}</button>`).join('')}</div>
    <div class="chart chart-preco" id="cChart"><div class="carregando-g"></div></div>
    <div class="cot-stats" id="cStats"></div>
    <div id="cMeu"></div>
    <div id="cProvs"></div>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Fechar</button><button class="btn solid" value="comprar">${ic('mais', 'ic-sm')}${meus.length ? 'Comprar mais' : 'Comprar'}</button></div></div>`,
    action => {
      if (action !== 'comprar') return;
      const c = carteiraDaOrdem({ t });
      if (c) setTimeout(() => openOrdem(c.id, false, t), 250);
      else setTimeout(() => openCarteira(null, t), 250);
    });
  const est = { per: periodo, hist: undefined, dia: undefined, vivo: null, provs: null, cr: {} };
  const QUANDO = { '1D': cr ? 'em 24h' : 'hoje', '1M': 'em 1 mês', '6M': 'em 6 meses', '1A': 'em 1 ano', '5A': 'em 5 anos' };
  const preco = () => (est.vivo && est.vivo.preco) || (a && a[2]) || null;
  const varDia = () => (est.vivo && est.vivo.var != null ? est.vivo.var : a ? a[3] : null);
  const topo = (ptoSel, iSel) => {
    const el = $('#cPreco');
    if (!el) return;
    if (ptoSel) {
      const pts = serie(), ref = refDe(pts);
      el.textContent = precoFmt(ptoSel.v);
      const dv = ref ? (ptoSel.v / ref - 1) * 100 : null;
      $('#cVar').innerHTML = dv != null ? `<span class="${dv >= 0 ? 'delta-down' : 'delta-up'}">${pctTxt(dv)}</span>` : '';
      $('#cHora').textContent = est.per === '1D' ? `${ptoSel.dia && ptoSel.dia !== isoDate(new Date()) ? 'ontem ' : ''}às ${ptoSel.d}` : parseISO(ptoSel.d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) + (cr && est.per === '1M' && ptoSel.h ? ` às ${ptoSel.h}` : '');
      return;
    }
    el.textContent = preco() != null ? precoFmt(preco()) : '—';
    const pts = serie(), ref = refDe(pts), p = preco();
    const dv = est.per === '1D' ? varDia() : ref && p ? (p / ref - 1) * 100 : null;
    $('#cVar').innerHTML = dv != null ? `<span class="${dv >= 0 ? 'delta-down' : 'delta-up'}">${pctTxt(dv)}</span> <span class="muted">${QUANDO[est.per]}</span>` : '';
    const h = est.vivo && est.vivo.hora ? new Date(est.vivo.hora.replace(' ', 'T')) : null;
    if (cr) { $('#cHora').textContent = `${h && !isNaN(h) ? `agora, ${hhmm(h)}` : CRIPTO && CRIPTO.ts ? `às ${hhmm(new Date(CRIPTO.ts))}` : ''} · cripto negocia 24h, todo dia`; return; }
    $('#cHora').textContent = h && !isNaN(h) ? `${isoDate(h) === isoDate(new Date()) ? 'hoje' : h.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${h.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · B3, atraso de ~15 min` : a ? cotacaoTxt() : '';
  };
  // série do período (o histórico termina no último pregão do robô; o preço de agora entra no fim)
  const serie = () => {
    if (cr) { const p = est.cr[est.per]; return p && p.length > 1 ? p : null; }
    if (est.per === '1D') return est.dia && est.dia.pts && est.dia.pts.length > 1 ? est.dia.pts : null;
    if (!est.hist) return null;
    const dias = PERIODOS.find(x => x[0] === est.per)[1];
    const ini = isoDate(new Date(Date.now() - dias * 864e5));
    const pts = est.hist.filter(p => p.d >= ini);
    const hoje = isoDate(new Date()), p = preco();
    if (p && pts.length && pts[pts.length - 1].d < hoje && (est.vivo || (ATIVOS && ATIVOS.aoVivo && isoDate(new Date(ATIVOS.gerado)) === hoje))) pts.push({ d: hoje, v: p });
    return pts.length > 1 ? pts : null;
  };
  // referência da variação: no 1D, o fechamento de ontem; nos outros, o primeiro ponto
  const refDe = pts => {
    if (!pts) return null;
    if (cr) return pts[0].v;
    if (est.per === '1D') { const p = preco(), v = varDia(); return p && v != null ? p / (1 + v / 100) : pts[0].v; }
    return pts[0].v;
  };
  const desenhar = () => {
    const box = $('#cChart');
    if (!box) return;
    const pts = serie();
    if (!pts) {
      const carregando = cr ? est.cr[est.per] === undefined : est.per === '1D' ? est.dia === undefined : est.hist === undefined;
      box.innerHTML = carregando ? '<div class="carregando-g"></div>' : `<p class="muted small vazio-g">${navigator.onLine !== false && cr ? 'Sem gráfico desta moeda agora. Tente de novo em instantes.' : est.per === '1D' ? 'Sem negócios hoje ainda (o pregão da B3 vai das 10h às 17h).' : navigator.onLine === false ? 'Sem internet para buscar o histórico.' : 'O histórico deste ativo ainda não está disponível.'}</p>`;
      topo(); stats(); return;
    }
    const ref = est.per === '1D' && !cr ? refDe(pts) : null;
    const g = priceChart(pts, { width: box.clientWidth || 340, ref, rotulo: p => est.per === '1D' ? p.d : parseISO(p.d).toLocaleDateString('pt-BR', est.per === '5A' || est.per === '1A' ? { month: 'short', year: '2-digit' } : { day: '2-digit', month: 'short' }), titulo: `Preço de ${t}, ${est.per}` });
    box.innerHTML = g.svg;
    ligarCursor(box, pts, g, p => topo(p), () => topo());
    topo(); stats();
  };
  const stats = () => {
    const el = $('#cStats');
    if (!el) return;
    const pts = serie(), itens = [];
    if (pts) {
      const vs = pts.map(p => p.v);
      itens.push(['Mínima', precoCurto(Math.min(...vs))], ['Máxima', precoCurto(Math.max(...vs))]);
    } else if (est.vivo && est.vivo.min) itens.push([cr ? 'Mínima 24h' : 'Mínima hoje', precoCurto(est.vivo.min)], [cr ? 'Máxima 24h' : 'Máxima hoje', precoCurto(est.vivo.max)]);
    if (cr && a && a[7]) itens.push(['Valor de mercado', compacto(a[7])]);
    // dividend yield: proventos com data com nos últimos 12 meses ÷ preço de hoje
    if (est.provs && preco()) {
      const ini = isoDate(new Date(Date.now() - 365 * 864e5));
      const soma = est.provs.e.filter(([dc, , , tp]) => dc >= ini && tp !== 'A').reduce((s, [, , v, tp]) => s + (tp === 'J' ? v * 0.85 : v), 0);
      itens.push(['Proventos 12m', soma ? `${money(soma)} · ${(soma / preco() * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : 'nenhum']);
    }
    el.innerHTML = itens.map(([k, v]) => `<div><small>${k}</small><b class="num">${v}</b></div>`).join('');
  };
  // você tem (em qualquer carteira)
  if (meus.length) {
    const linhas = meus.map(({ c }) => { const p = posicaoCarteira(c.id).lista.find(x => x.t === t); return p ? `<li><span>${escapeHtml(c.nome)}<small>${qtdFmt(p.q)} × PM ${precoFmt(p.pm)}</small></span><b class="num sensivel ${p.resultado >= 0 ? 'delta-down' : 'delta-up'}">${p.resultado != null ? `${p.resultado >= 0 ? '+' : '−'}${money(Math.abs(p.resultado))}` : ''}</b></li>` : ''; }).join('');
    $('#cMeu').innerHTML = `<div class="rotulo">Você tem</div><ul class="ops">${linhas}</ul>`;
  }
  const provsHtml = () => {
    const el = $('#cProvs');
    if (!el || !est.provs) return;
    const ult = est.provs.e.slice(0, 6);
    el.innerHTML = ult.length ? `<div class="rotulo">Últimos proventos (por cota)</div><ul class="ops provs">${ult.map(([dc, pg, v, tp]) => `<li><span>${NOME_PROV[tp] || 'Provento'}<small>data com ${dataCurta(dc)}/${dc.slice(2, 4)}${pg ? ` · ${pg <= isoDate(new Date()) ? 'pago' : 'paga'} ${dataCurta(pg)}/${pg.slice(2, 4)}` : ''}</small></span><b class="num">${money(tp === 'J' ? v * 0.85 : v).replace(/,(\d\d)$/, ',$1')}${tp === 'J' ? '<small class="muted"> sem IR</small>' : ''}</b></li>`).join('')}</ul>` : '';
  };
  $$('#sheetForm [data-per]').forEach(b => b.onclick = () => {
    est.per = b.dataset.per;
    $$('#sheetForm [data-per]').forEach(x => { x.classList.toggle('sel', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    if (cr && est.cr[est.per] === undefined) { const per = est.per; historicoCripto(t, per).then(p => { est.cr[per] = p; desenhar(); }); }
    else if (!cr && est.per === '1D' && est.dia === undefined) graficoDoDia(t).then(d => { est.dia = d; desenhar(); });
    desenhar();
  });
  topo();
  if (cr) {
    historicoCripto(t, periodo).then(p => { est.cr[periodo] = p; desenhar(); });
    cotacaoCripto(t).then(v => { est.vivo = v; desenhar(); });
    if (!CRIPTO) carregarCripto().then(() => desenhar());
    return;
  }
  historicoAtivo(t).then(h => { est.hist = h; desenhar(); });
  cotacaoAoVivo(t).then(v => { est.vivo = v; desenhar(); });
  proventosAtivo(t).then(p => { est.provs = p; provsHtml(); stats(); });
  if (periodo === '1D') graficoDoDia(t).then(d => { est.dia = d; desenhar(); });
  if (!ATIVOS) carregarAtivos().then(() => desenhar());
}
