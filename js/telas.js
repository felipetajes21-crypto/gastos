/* Gastos · telas.js: Início, Extrato e peças comuns das telas. */
'use strict';
VERSOES_JS.telas = '56';

// ───────────────────────── Renderização ─────────────────────────
function render() {
  const v = $('.view.active').id;
  // em Ajustes o mês não muda nada: o topo mostra só o nome da tela
  const semMes = v === 'view-settings';
  $('#monthLabel').textContent = semMes ? 'Ajustes' : monthName(ui.month);
  $('#prevMonth').style.visibility = semMes ? 'hidden' : 'visible';
  $('#nextMonth').style.visibility = semMes || ui.month >= ultimoMesFuturo() ? 'hidden' : 'visible';
  renderHome();
  if (v === 'view-list') renderList();
  if (v === 'view-analysis') renderAnalysis();
  if (v === 'view-settings') renderSettings();
  if (v === 'view-invest') renderInvest();
}

function monthStats(key) {
  const items = inMonth(key);
  const total = sum(items);
  const isCurrent = key === monthKey(new Date());
  const dim = daysInMonth(key);
  const today = new Date().getDate();
  const elapsed = isCurrent ? today : dim;
  const prevKey = shiftMonth(key, -1);
  const prevItems = inMonth(prevKey);
  // compara com o mesmo período do mês anterior
  const prevSame = isCurrent ? sum(prevItems.filter(g => +g.data.slice(8) <= today)) : sum(prevItems);
  // Previsão: só o gasto "do dia a dia" é extrapolado; fixos, parcelas e compras grandes contam uma vez.
  const vals = items.map(g => g.valor).sort((a, b) => a - b);
  const median = vals.length ? vals[Math.floor(vals.length / 2)] : 0;
  const bigLimit = Math.max(150, median * 4);
  const oneOff = sum(items.filter(g => g.fixo || g.grupo || g.valor >= bigLimit));
  const daily = total - oneOff;
  const pendingFixed = state.fixos.filter(f => tipoCat(catById(f.cat)) === 'gasto' && !state.fixosLancados[`${f.id}@${key}`]).reduce((a, f) => a + f.valor, 0);
  const projection = isCurrent && elapsed > 0 ? Math.round(oneOff + pendingFixed + daily / elapsed * dim) : total;
  const budget = orcamentoMes();
  return { items, total, isCurrent, dim, elapsed, prevSame, prevTotal: sum(prevItems), projection, budget, avg: elapsed ? total / elapsed : 0 };
}

// ───────────────────────── Contas futuras ─────────────────────────
// O que já está comprometido nos próximos meses: parcelas (e gastos com data futura)
// + lançamentos fixos de gasto que ainda vão ser lançados.
const hojeKey = () => monthKey(new Date());
function fixosPrevistos(key) {
  if (key <= hojeKey()) return [];
  return state.fixos.filter(f => tipoCat(catById(f.cat)) === 'gasto' && (!f.inicio || f.inicio <= key) && !state.fixosLancados[`${f.id}@${key}`]);
}
function previsaoMes(key) {
  const itens = inMonth(key);
  const parcelas = sum(itens);
  const fixos = Math.round(fixosPrevistos(key).reduce((s, f) => s + f.valor, 0) * 100) / 100;
  return { key, itens, parcelas, fixos, total: Math.round((parcelas + fixos) * 100) / 100 };
}
// último mês com parcela lançada (para poder navegar até ele)
function ultimoMesFuturo() {
  const hoje = hojeKey();
  let ultimo = hoje;
  for (const g of state.gastos) { const k = g.data.slice(0, 7); if (k > ultimo) ultimo = k; }
  if (state.fixos.some(f => tipoCat(catById(f.cat)) === 'gasto')) { const k6 = shiftMonth(hoje, 6); if (k6 > ultimo) ultimo = k6; }
  return ultimo;
}

// Gastos por mês: 3 meses antes, o mês escolhido e 2 depois. Meses que ainda não chegaram
// mostram o que já está previsto (parcelas + fixos), em barra clara tracejada.
function renderMeses(el, centro = ui.month, nota = null) {
  const hoje = hojeKey();
  const keys = [...Array(6)].map((_, i) => shiftMonth(centro, i - 3));
  const vals = keys.map(k => k > hoje ? previsaoMes(k).total : sum(inMonth(k)));
  const futFrom = keys.findIndex(k => k > hoje);
  const temPrevisto = keys.some((k, i) => k > hoje && vals[i]);
  if (!vals.some(v => v)) { el.innerHTML = vazio('analise', 'Sem gastos nesses meses.'); if (nota) nota.hidden = true; return keys; }
  el.innerHTML = lineChart(vals, keys.map(k => monthName(k, true)),
    keys.map((k, i) => [k > hoje ? `${monthName(k)} · a pagar (previsto)` : monthName(k), vals[i]]),
    { width: el.clientWidth || 320, valueLabels: true, highlight: keys.indexOf(ui.month) < 0 ? -1 : keys.indexOf(ui.month), futureFrom: futFrom < 0 ? null : futFrom, keys, cor: 's1' });
  if (nota) nota.hidden = !temPrevisto;
  anexarTabela(el, tabelaAlt('Gastos por mês', ['Mês', 'Gasto'], keys.map((k, i) => [monthName(k) + (k > hoje ? ' (previsto)' : ''), vals[i]])));
  $$('.hit[data-key]', el).forEach(r => r.addEventListener('click', () => { if (r.dataset.key !== ui.month) { ui.month = r.dataset.key; ui.mesesDesloc = 0; render(); } }));
  return keys;
}

// Análise: mesmo gráfico, com ‹ › para voltar (ou avançar) de 6 em 6 meses
function renderMesesAnalise() {
  ui.mesesDesloc = ui.mesesDesloc || 0;
  const centro = shiftMonth(ui.month, ui.mesesDesloc);
  const keys = renderMeses($('#trendChart'), centro, $('#trendNota'));
  const ini = keys[0], fim = keys[keys.length - 1];
  const nome = k => `${MONTHS_SHORT[+k.slice(5) - 1]}/${k.slice(2, 4)}`;
  $('#trendRange').textContent = `${nome(ini)} – ${nome(fim)}`;
  $('#trendNext').disabled = fim >= ultimoMesFuturo();
  $('#trendHoje').hidden = !ui.mesesDesloc;
}

// Rosca das categorias: cada fatia na cor da categoria, ponta arredondada e o total no meio.
// Início: as 5 maiores + "Outras" (toque para abrir). Análise: as 7 maiores e, embaixo, a lista completa com orçamento.
const COR_OUTRAS = 'var(--s-outros)';
function catPizza(items, total, opt = {}) {
  const todas = byCategory(items);
  const max = todas.length === (opt.max || 5) + 1 ? todas.length : (opt.max || 5);
  const fatias = todas.slice(0, max);
  const resto = todas.slice(max);
  const pedacos = fatias.map(f => ({ ...f, cor: corCat(f.cat) }));
  if (resto.length) pedacos.push({ id: '', outras: true, cor: COR_OUTRAS, cat: { nome: `Outras ${resto.length} categoria${resto.length > 1 ? 's' : ''}` }, valor: Math.round(resto.reduce((s, c) => s + c.valor, 0) * 100) / 100 });
  const R = 60, SW = 16, C = 2 * Math.PI * R, varios = pedacos.length > 1;
  // ponta reta e um respiro fixo entre as fatias: cada fatia ocupa exatamente o seu pedaço do anel,
  // e as pequenas (1%, 2%) continuam visíveis como um tracinho, sem virar bolinha nem invadir a vizinha
  const RESPIRO = varios ? 2.4 : 0, MIN = 1.6;
  const lens = pedacos.map(f => (total ? f.valor / total * C : 0));
  // garante o mínimo visível tirando o espaço das fatias grandes
  const faltam = lens.reduce((a, l) => a + Math.max(0, MIN + RESPIRO - l), 0);
  const grandes = lens.reduce((a, l) => a + (l > MIN + RESPIRO ? l : 0), 0) || 1;
  const ajust = lens.map(l => (l > MIN + RESPIRO ? l - faltam * l / grandes : MIN + RESPIRO));
  let acc = 0;
  const segs = pedacos.map((f, i) => {
    const dash = varios ? ajust[i] - RESPIRO : C;
    const off = acc + RESPIRO / 2;
    acc += ajust[i];
    return `<circle class="hit seg" cx="80" cy="80" r="${R}" fill="none" stroke="${f.cor}" stroke-width="${SW}" stroke-linecap="butt" stroke-dasharray="${dash.toFixed(2)} ${(C - dash).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 80 80)" ${f.outras ? 'data-outras="1"' : `data-cat="${f.id}"`} data-tip="${escapeHtml(f.cat.nome)} · ${total ? Math.round(f.valor / total * 100) : 0}%" data-val="${f.valor}"/>`;
  }).join('');
  const resumo = pedacos.map(f => `${f.cat.nome}: ${money(f.valor)}`).join('; ');
  const svg = `<div class="chart pizza"><svg viewBox="0 0 160 160" role="img" aria-label="Gastos por categoria. Total ${money(total)}. ${escapeHtml(resumo)}">
    ${segs}
    <text x="80" y="74" text-anchor="middle" class="pz-k">total</text><text x="80" y="96" text-anchor="middle" class="pz-v">${escapeHtml(moneyShort(total))}</text></svg></div>`;
  const linha = f => {
    const pct = total ? Math.round(f.valor / total * 100) : 0;
    return `<button class="cat-bar" data-cat="${f.id}" aria-label="${escapeHtml(f.cat.nome)}: ${money(f.valor)}, ${pct}%">
      <span class="name">${badge(f.cat, 'sm')}${escapeHtml(f.cat.nome)}</span>
      <span class="val">${moneyHtml(f.valor, { compacto: true })}<small>${pct}%</small></span></button>`;
  };
  let lista;
  if (opt.completa) {
    // Análise: todas as categorias (com orçamento), cada uma na sua cor
    const cats = todas.slice();
    for (const c of state.categorias) if (+c.orcamento > 0 && tipoCat(c) === 'gasto' && !cats.some(x => x.id === c.id)) cats.push({ cat: c, id: c.id, valor: 0 });
    const cores = Object.fromEntries(cats.map(c => [c.id, corCat(c.cat)]));
    lista = `<div class="pizza-lista">${catBars(cats, total, true, cores)}</div>`;
  } else {
    const outras = pedacos[pedacos.length - 1];
    lista = '<div class="cat-bars pizza-lista">' + fatias.map(linha).join('') +
      (resto.length ? `<button type="button" class="pz-mais" data-outras="1" aria-expanded="false"><span class="name"><span class="badge sm" style="--cc:var(--muted)">${ic('mais', 'ic-sm')}</span>Outras ${resto.length} categoria${resto.length > 1 ? 's' : ''} <span class="pz-seta">${ic('baixo', 'ic-sm')}</span></span><span class="val">${moneyHtml(outras.valor, { compacto: true })}<small>${total ? Math.round(outras.valor / total * 100) : 0}%</small></span></button>
        <div class="pz-outras" hidden>${resto.map(linha).join('')}</div>` : '') + '</div>';
  }
  return `<div class="pizza-wrap">${svg}${lista}</div>`;
}
// toque na fatia abre o Extrato da categoria; "Outras" abre a lista escondida
function bindPizza(el) {
  const abrirOutras = () => {
    const box = $('.pz-outras', el), b = $('.pz-mais', el);
    if (!box) return;
    box.hidden = !box.hidden;
    b.setAttribute('aria-expanded', String(!box.hidden));
    b.classList.toggle('aberto', !box.hidden);
  };
  $$('.pz-mais', el).forEach(b => b.onclick = abrirOutras);
  $$('.seg[data-outras]', el).forEach(s => s.addEventListener('click', abrirOutras));
  $$('.seg[data-cat]', el).forEach(s => s.addEventListener('click', () => { ui.cat = s.dataset.cat; ui.search = ''; ui.tipoFiltro = 'tudo'; go('list'); }));
}

function renderFuturo(el) {
  const hoje = hojeKey();
  const futurasParcelas = state.gastos.filter(g => g.data.slice(0, 7) > hoje && tipoOf(g) === 'gasto');
  // vai até o mês da última parcela (no mínimo 6 meses; no máximo 5 anos, para não ficar infinito)
  const ultimaKey = futurasParcelas.reduce((m, g) => g.data.slice(0, 7) > m ? g.data.slice(0, 7) : m, hoje);
  const nMeses = Math.min(60, Math.max(6, (+ultimaKey.slice(0, 4) - +hoje.slice(0, 4)) * 12 + (+ultimaKey.slice(5) - +hoje.slice(5))));
  const meses = [...Array(nMeses)].map((_, i) => previsaoMes(shiftMonth(hoje, i + 1)));
  const temFixo = meses.some(m => m.fixos);
  if (!futurasParcelas.length && !temFixo) { el.hidden = true; return; }
  el.hidden = false;
  const restante = sum(futurasParcelas);
  const fim = futurasParcelas.reduce((m, g) => g.data > m ? g.data : m, '');
  const series = [{ name: 'Parcelas', cls: 's7', values: meses.map(m => m.parcelas) }];
  // com muitos meses o gráfico fica mais largo e rola para o lado
  const larg = el.clientWidth ? el.clientWidth - 40 : 320, W = Math.max(larg, nMeses * 54), rola = W > larg;
  const rot = m => monthName(m.key, true) + (m.key.slice(0, 4) !== hoje.slice(0, 4) && m.key.slice(5) === '01' ? '/' + m.key.slice(2, 4) : '');
  if (temFixo) series.push({ name: 'Fixos (previsto)', cls: 's4', values: meses.map(m => m.fixos) });
  el.innerHTML = `<div class="card-head"><h2>${ic('parcelas')}A pagar nos próximos meses</h2></div>
    ${restante ? `<p class="muted small" style="margin:-6px 0 10px">Faltam <b>${money(restante)}</b> em parcelas${fim ? ` · a última é em ${monthName(fim.slice(0, 7), true)}/${fim.slice(2, 4)}` : ''}.</p>` : ''}
    ${temFixo ? legendHtml(series) : ''}<div class="chart${rola ? ' rola' : ''}"${rola ? ' tabindex="0" aria-label="Gráfico, arraste para o lado para ver os outros meses"' : ''}><div style="${rola ? `width:${W}px` : ''}">${temFixo
      ? multiLineChart(series, meses.map(rot), meses.map(m => monthName(m.key)), { width: W, titulo: 'A pagar nos próximos meses' })
      : lineChart(meses.map(m => m.total), meses.map(rot), meses.map(m => [monthName(m.key), m.total]), { width: W, valueLabels: true, cor: 's7' })}</div></div>
    ${rola ? `<p class="muted small rola-dica">Arraste o gráfico para o lado para ver até ${monthName(meses[meses.length - 1].key)}.</p>` : ''}
    <ul class="futuro">${meses.filter(m => m.total).map(m => {
      const partes = [m.itens.length ? `${m.itens.length} parcela${m.itens.length > 1 ? 's' : ''}` : '', m.fixos ? `${money(m.fixos)} em fixos` : ''].filter(Boolean).join(' · ');
      return `<li><button type="button" data-mes="${m.key}"><span><b>${monthName(m.key)}</b><small>${partes}</small></span><span class="num">${moneyHtml(m.total, { compacto: true })}${ic('dir', 'ic-sm')}</span></button></li>`;
    }).join('')}</ul>
    ${futurasParcelas.some(g => g.grupo) ? `<button type="button" class="btn antecipar-btn" id="antEscolher">${ic('parcelas', 'ic-sm')}Antecipar parcelas</button>` : ''}`;
  const ae = $('#antEscolher', el);
  if (ae) ae.onclick = openEscolherAntecipar;
  $$('[data-mes]', el).forEach(b => b.onclick = () => { ui.month = b.dataset.mes; go('home'); render(); scrollTo({ top: 0, behavior: 'smooth' }); });
}

function byCategory(items) {
  const m = {};
  for (const g of items) m[g.cat] = (m[g.cat] || 0) + g.valor;
  return Object.entries(m).map(([id, v]) => ({ cat: catById(id), id, valor: Math.round(v * 100) / 100 })).sort((a, b) => b.valor - a.valor);
}

// Anel de progresso (orçamento, metas das caixinhas)
function anel(frac, cls = '', rotulo) {
  const R = 21, C = 2 * Math.PI * R, f = Math.max(0, Math.min(1, frac || 0));
  return `<span class="anel ${cls}" role="img" aria-label="${Math.round((frac || 0) * 100)}%"><svg viewBox="0 0 52 52"><circle class="trilho" cx="26" cy="26" r="${R}"/>${f > 0 ? `<circle class="prog" cx="26" cy="26" r="${R}" stroke-dasharray="${(f * C).toFixed(1)} ${C.toFixed(1)}"/>` : ''}</svg><b>${rotulo ?? Math.round((frac || 0) * 100) + '%'}</b></span>`;
}

// Mini-gráfico do hero: quanto já gastou até cada dia (e o mês passado tracejado, para comparar)
function sparkline(s, largura) {
  const W = Math.max(200, largura || 320), H = 46;
  const acumular = (key, dias, itens) => { const d = new Array(dias).fill(0); for (const g of itens) d[+g.data.slice(8) - 1] += g.valor; const a = []; d.reduce((t, v) => (a.push(t + v), t + v), 0); return a; };
  const ac = acumular(ui.month, s.dim, s.items);
  const prevKey = shiftMonth(ui.month, -1);
  const pac = acumular(prevKey, daysInMonth(prevKey), inMonth(prevKey));
  const temComp = pac.length && pac[pac.length - 1] > 0;
  const comp = ac.map((_, i) => pac[Math.min(i, pac.length - 1)] || 0);
  const ate = Math.max(1, s.isCurrent ? s.elapsed : s.dim);
  const max = Math.max(...ac.slice(0, ate), ...(temComp ? comp : []), 1);
  const x = i => 4 + i / Math.max(1, s.dim - 1) * (W - 8), y = v => H - 4 - (H - 10) * v / max;
  const pts = ac.slice(0, ate).map((v, i) => [x(i), y(v)]);
  const id = 'sp' + (++gradN);
  const caminho = p => p.length > 1 ? `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)} ${curvaSegmentos(p).join(' ')}` : '';
  const ult = pts[pts.length - 1];
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--accent);stop-opacity:.26"/><stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/></linearGradient></defs>
    ${temComp ? `<path class="sp-comp" d="${caminho(comp.map((v, i) => [x(i), y(v)]))}"/>` : ''}
    ${pts.length > 1 ? `<path d="${caminho(pts)} L${ult[0].toFixed(1)},${H} L${pts[0][0].toFixed(1)},${H} Z" style="fill:url(#${id})"/><path class="sp-ln ln desenha" pathLength="1" d="${caminho(pts)}"/>` : ''}
    <circle class="sp-dot" cx="${ult[0].toFixed(1)}" cy="${ult[1].toFixed(1)}" r="4"/></svg>`;
}

function renderHome() {
  const s = monthStats(ui.month);
  const futuro = ui.month > hojeKey();
  const nomeMes = MONTHS[+ui.month.slice(5) - 1];
  $('#heroLabel').textContent = futuro ? `A pagar em ${nomeMes}` : s.isCurrent ? 'Gasto no mês' : `Gasto em ${nomeMes}`;
  $('#stats').hidden = futuro;
  renderCartao();
  renderAvisoBackup();
  renderCompras();
  if (futuro) {
    const p = previsaoMes(ui.month);
    animarValor($('#heroTotal'), p.total);
    $('#heroSub').innerHTML = `<span>${[p.parcelas ? `${money(p.parcelas)} em parcelas` : '', p.fixos ? `${money(p.fixos)} em fixos (${fixosPrevistos(ui.month).map(f => escapeHtml(f.desc)).join(', ')})` : ''].filter(Boolean).join(' · ') || 'Nada a pagar ainda neste mês.'}</span>`;
    $('#heroBudget').innerHTML = '';
    $('#heroSpark').innerHTML = '';
    $('#homeCats').innerHTML = s.items.length ? catPizza(s.items, s.total) : vazio('parcelas', 'Sem parcelas neste mês.');
    bindCatBars($('#homeCats'));
    bindPizza($('#homeCats'));
    const lista = [...allMonth(ui.month)].sort((a, b) => a.data.localeCompare(b.data));
    $('#recentList').innerHTML = lista.length ? lista.map(txRow).join('') : vazioLi('parcelas', 'Nenhuma parcela neste mês.');
    bindTx($('#recentList'));
    return;
  }
  animarValor($('#heroTotal'), s.total);
  $('#quickHint').hidden = !mostrarDica() || !!$('#quickInput').value.trim();
  // variação contra o mês passado (no mês atual, compara o mesmo período)
  if (s.prevSame > 0) {
    const pct = Math.round((s.total - s.prevSame) / s.prevSame * 100);
    $('#heroSub').innerHTML = `<span class="variacao ${pct > 0 ? 'subiu' : pct < 0 ? 'caiu' : ''}">${ic(pct > 0 ? 'saida' : 'entrada', 'ic-sm')}${Math.abs(pct)}%</span><span>vs ${s.isCurrent ? 'mesmo período de ' : ''}${monthName(shiftMonth(ui.month, -1), true)} · <span class="sensivel">${money(s.prevSame)}</span></span>`;
  } else $('#heroSub').innerHTML = `<span>${s.items.length ? `${s.items.length} gasto${s.items.length > 1 ? 's' : ''} no mês` : 'Nenhum gasto ainda neste mês.'}</span>`;
  $('#heroSpark').innerHTML = s.total ? sparkline(s, $('#heroSpark').clientWidth) : '';

  // orçamento: anel + quanto ainda pode gastar por dia
  const hb = $('#heroBudget');
  if (s.budget > 0) {
    const over = s.total > s.budget, left = Math.max(0, s.budget - s.total), daysLeft = s.dim - s.elapsed + 1;
    const txt = over ? `<strong class="estouro sensivel">Passou ${money(s.total - s.budget)}</strong>do orçamento de <span class="sensivel">${money(s.budget)}</span>`
      : s.isCurrent ? `<strong class="sensivel">Pode gastar ${money(left / daysLeft)} por dia</strong>sobram <span class="sensivel">${money(left)}</span> de ${money(s.budget)}`
      : `<strong class="sensivel">Sobraram ${money(left)}</strong>do orçamento de ${money(s.budget)}`;
    hb.innerHTML = `<div class="orc">${anel(s.total / s.budget, over ? 'estourou' : '')}<div class="orc-t">${txt}</div></div>`;
  } else if (s.items.length) {
    hb.innerHTML = `<div class="orc"><span class="anel"><svg viewBox="0 0 52 52"><circle class="trilho" cx="26" cy="26" r="21"/></svg><b>${ic('relogio', 'ic-sm')}</b></span><div class="orc-t"><strong class="sensivel">${money(s.avg)} por dia</strong>${s.isCurrent && s.elapsed >= 3 ? `no ritmo atual, o mês fecha em <span class="sensivel">${money(s.projection)}</span>` : 'em média'}</div></div>`;
  } else hb.innerHTML = '';

  // embaixo do total: entrou · sobrou (ou quanto tem na conta, ou quanto investiu)
  const bal = balanceOf(ui.month);
  const cm = contaDoMes(ui.month);
  const minis = [
    ['entrou', 'entrada', 'Entrou', bal.entrou, bal.entrou ? `${ofType(ui.month, 'entrada').length} entrada${ofType(ui.month, 'entrada').length === 1 ? '' : 's'}` : 'nada ainda', 'entrada'],
    contaAtiva() && !cm.futuro
      ? [cm.fim >= 0 ? 'conta' : 'conta faltou', 'carteira', cm.atual ? 'Na conta' : 'Ficou na conta', cm.fim, `${bal.sobrou >= 0 ? 'sobrou' : 'faltou'} ${moneyShort(Math.abs(bal.sobrou))} no mês`, 'conta']
      : bal.entrou > 0
      ? [bal.sobrou >= 0 ? 'sobrou' : 'faltou', bal.sobrou >= 0 ? 'ok' : 'alerta', bal.sobrou >= 0 ? 'Sobrou' : 'Faltou', Math.abs(bal.sobrou), bal.investiu > 0 ? `investiu ${moneyShort(bal.investiu)}` : 'nada investido', '']
      : ['investiu', 'investir', 'Investiu', Math.max(0, bal.investiu), 'no mês', 'invest'],
  ];
  $('#stats').innerHTML = minis.map(([cls, i, k, v, sub, tipo]) => `<button type="button" class="mini ${cls}" ${tipo ? `data-tipo="${tipo}"` : 'data-goto-mini="analysis"'} aria-label="${k}: ${money(v)}"><div class="k"><i>${ic(i)}</i>${k}</div><div class="v">${moneyHtml(v, { compacto: true, semCentavos: Math.abs(v) >= 1000 })}</div><div class="sub">${escapeHtml(sub)}</div></button>`).join('');
  $$('#stats .mini').forEach(b => b.onclick = () => { ui.cat = ''; ui.search = ''; if (b.dataset.tipo === 'conta') abrirAnalise('resumo'); else if (b.dataset.tipo) { ui.tipoFiltro = b.dataset.tipo; go('list'); } else abrirAnalise('resumo'); });

  $('#homeCats').innerHTML = s.items.length ? catPizza(s.items, s.total) : vazio('pizza', 'Seus gastos por categoria aparecem aqui.');
  bindCatBars($('#homeCats'));
  bindPizza($('#homeCats'));

  const recent = [...allMonth(ui.month)].sort((a, b) => b.data.localeCompare(a.data) || b.criado - a.criado).slice(0, 5);
  $('#recentList').innerHTML = recent.length ? recent.map(txRow).join('') : vazioLi('extrato', 'Digite seu primeiro gasto na caixa lá em cima.');
  bindTx($('#recentList'));
}

function balanceOf(key) {
  const entrou = sum(ofType(key, 'entrada'));
  const gastou = sum(inMonth(key));
  const investiu = sumSigned(ofType(key, 'invest').filter(contaComoInvest));
  return { entrou, gastou, investiu, sobrou: Math.round((entrou - gastou - investiu) * 100) / 100 };
}

// Balanço do mês: quanto entrou, para onde foi (gasto / investido) e o que sobrou.
function investedTotal() { return Math.max(0, investPositions().filter(p => !p.c.reserva).reduce((a, p) => a + (p.atual ?? p.aportado), 0)); }
function renderBalance(key, el) {
  const b = balanceOf(key);
  const inv = investedTotal();
  const invLine = inv > 0 ? `<button type="button" class="inv-link" onclick="go('invest')"><span>Você tem <b>${moneyHtml(inv, { compacto: true })}</b> investido</span>${ic('dir', 'ic-sm')}</button>` : '';
  const titulo = `<div class="card-head"><h2>${ic('carteira')}Balanço do mês</h2><button type="button" class="link" id="contaBtnBal">${contaAtiva() ? 'ajustar saldo' : 'saldo em conta'}</button></div>`;
  const cm = contaDoMes(key);
  const contaHtml = cm && !cm.futuro ? `<div class="conta-box">
      <div class="bal-row"><span>Começou o mês com</span><span class="num">${moneyHtml(cm.ini, { compacto: true })}</span></div>
      <div class="bal-row conta-fim"><span>${cm.atual ? 'Na conta agora' : 'Ficou na conta'}</span><span class="num ${cm.fim >= 0 ? 'in' : 'out'}">${moneyHtml(cm.fim, { compacto: true })}</span></div>
      <p class="muted small" style="margin:6px 0 0">${cm.atual ? 'O que sobrar (ou faltar) neste mês fica na conta e o próximo mês começa com ele.' : 'O mês seguinte começou com esse valor.'}</p></div>`
    : !contaAtiva() ? `<button type="button" class="inv-link" id="contaConvite"><span>${ic('carteira', 'ic-sm')} Informe quanto tem na conta para o que sobra passar para o próximo mês</span>${ic('dir', 'ic-sm')}</button>` : '';
  const ligar = () => { const a = el.querySelector('#contaBtnBal'), c = el.querySelector('#contaConvite'); if (a) a.onclick = openConta; if (c) c.onclick = openConta; };
  if (!b.entrou && !b.investiu) {
    el.innerHTML = `${titulo}<p class="muted small">Anote também o que <b>entra</b> e o que você <b>investe</b> para ver quanto sobra. Ex.: <b>recebi mesada 300</b>, <b>salário 1500</b>, <b>guardei 100 na caixinha</b>.</p>${contaHtml}${invLine}`;
    ligar();
    return;
  }
  const base = Math.max(b.entrou, b.gastou + Math.max(0, b.investiu), 1);
  const pctG = b.gastou / base * 100, pctI = Math.max(0, b.investiu) / base * 100;
  const rate = b.entrou > 0 ? Math.round(Math.max(0, b.investiu) / b.entrou * 100) : null;
  const row = (sw, label, val, cls = '') => `<div class="bal-row"><span>${sw ? `<i class="sw ${sw}"></i>` : ''}${label}</span><span class="num ${cls}">${val}</span></div>`;
  el.innerHTML = `${titulo}
    <div class="bal-bar" role="img" aria-label="Gastos ${Math.round(pctG)}% e investimentos ${Math.round(pctI)}% do que entrou">
      ${pctG ? `<span class="seg-g" style="width:${pctG}%"></span>` : ''}${pctI ? `<span class="seg-i" style="width:${pctI}%"></span>` : ''}
    </div>
    ${row('', 'Entrou', moneyHtml(b.entrou, { mais: true, compacto: true }), 'in')}
    ${row('g', 'Gastou', moneyHtml(-b.gastou, { compacto: true }))}
    ${row('i', b.investiu < 0 ? 'Resgatou' : 'Investiu', moneyHtml(-b.investiu, { mais: true, compacto: true }))}
    ${b.entrou ? `<div class="bal-total">${row('', b.sobrou >= 0 ? 'Sobrou' : 'Faltou', moneyHtml(Math.abs(b.sobrou), { compacto: true }), b.sobrou >= 0 ? 'in' : 'out')}</div>` : `<p class="muted small" style="margin:8px 0 0">Anote o que entra (ex.: <b>recebi mesada 300</b>) para ver quanto sobra.</p>`}
    ${rate !== null ? `<p class="muted small" style="margin:10px 0 0">${b.sobrou < 0 ? 'Saiu mais do que entrou neste mês.' : rate > 0 ? `Você investiu <b>${rate}%</b> do que entrou.` : 'Nada investido ainda neste mês.'}</p>` : ''}${contaHtml}${invLine}`;
  ligar();
}

function catBars(cats, total, withBudget, cores) {
  const max = Math.max(...cats.map(c => Math.max(c.valor, withBudget ? (+c.cat.orcamento || 0) : 0)), 1);
  return '<div class="cat-bars">' + cats.map(c => {
    const b = +c.cat.orcamento || 0;
    const over = withBudget && b > 0 && c.valor > b;
    const pct = total ? Math.round(c.valor / total * 100) : 0;
    const cor = cores ? cores[c.id] : corCat(c.cat);
    let note = '';
    if (withBudget && b > 0) note = over ? `<div class="note over">${ic('alerta', 'ic-sm')} ${money(c.valor - b)} acima do orçamento (${money(b)})</div>` : `<div class="note">${Math.round(c.valor / b * 100)}% de ${money(b)}</div>`;
    return `<button class="cat-bar" data-cat="${c.id}" aria-label="${escapeHtml(c.cat.nome)}: ${money(c.valor)}">
      <span class="name">${badge(c.cat, 'sm')}${escapeHtml(c.cat.nome)}</span>
      <span class="val">${moneyHtml(c.valor, { compacto: true })}<small>${pct}%</small></span>
      <span class="track"><span class="fill ${over ? 'over' : ''}" style="display:block;width:${c.valor / max * 100}%;background:${cor}"></span>${withBudget && b > 0 ? `<span class="mark" style="left:calc(${b / max * 100}% - 1px)"></span>` : ''}</span>
      ${note}
    </button>`;
  }).join('') + '</div>';
}
function bindCatBars(el) {
  $$('.cat-bar', el).forEach(b => b.onclick = () => { ui.cat = b.dataset.cat; ui.search = ''; ui.tipoFiltro = 'tudo'; go('list'); });
}

function amountHtml(g) {
  const t = tipoOf(g);
  if (t === 'entrada') return `<div class="amt in">${moneyHtml(g.valor, { mais: true, compacto: true })}</div>`;
  if (t === 'invest') return `<div class="amt inv">${moneyHtml(g.resgate ? -g.valor : g.valor, { compacto: true })}<span class="tag">${g.resgate ? 'resgate' : 'investido'}</span></div>`;
  return `<div class="amt">${moneyHtml(g.valor, { compacto: true })}</div>`;
}
// opt.semData: no Extrato a data já está no título do dia
function txRow(g, i = 0, opt = {}) {
  const c = catById(g.cat);
  const t = tipoOf(g);
  const nomeCat = norm(c.nome) === norm(g.desc) && (g.metodo || g.fixo) ? '' : c.nome;   // "Mercado" não precisa repetir "Mercado" embaixo
  const meta = [opt.semData ? '' : relDay(g.data), g.rend ? `${c.nome} · ${rendTexto(g.rend, false)}` : g.titulo ? [g.titulo === g.desc ? c.nome : g.titulo, g.taxa != null ? taxaTexto(tipoTitulo(g.titulo), g.taxa) : ''].filter(Boolean).join(' · ') : nomeCat, g.metodo && METHODS[g.metodo] ? METHODS[g.metodo].nome : '', g.fixo ? 'fixo' : '', g.data > isoDate(new Date()) ? 'a pagar' : ''].filter(Boolean).join(' · ');
  return `<li class="tx" data-id="${g.id}" style="--i:${Math.min(+i || 0, 12)}"><div class="tx-bg" aria-hidden="true"><span class="b-edit">${ic('editar', 'ic-sm')}Editar</span><span class="b-del">Apagar${ic('lixo', 'ic-sm')}</span></div><div class="tx-row">${badge(c)}<div class="info"><div class="d">${escapeHtml(g.desc)}</div><div class="meta">${escapeHtml(meta)}</div></div>${amountHtml(g)}</div></li>`;
}
// Toque abre a edição. No Extrato dá para arrastar: para a esquerda apaga (com desfazer), para a direita edita.
function bindTx(el, arrastar = false) {
  $$('.tx', el).forEach(li => {
    li.onclick = () => { if (li.dataset.arrastou) return; openExpense(li.dataset.id); };
    if (arrastar) bindArrastar(li);
  });
}
function bindArrastar(li) {
  const row = $('.tx-row', li);
  let x0 = null, y0 = 0, dx = 0, ativo = false;
  row.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; x0 = e.clientX; y0 = e.clientY; dx = 0; ativo = false; });
  row.addEventListener('pointermove', e => {
    if (x0 == null) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (!ativo) {
      if (Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.5) { ativo = true; try { row.setPointerCapture(e.pointerId); } catch { /* ok */ } li.classList.add('arrastando'); }
      else { if (Math.abs(my) > 10) x0 = null; return; }
    }
    dx = mx;
    li.classList.toggle('para-esq', dx < 0); li.classList.toggle('para-dir', dx > 0);
    row.style.transition = 'none';
    row.style.transform = `translateX(${dx}px)`;
  });
  const fim = () => {
    if (x0 == null) return;
    x0 = null;
    if (!ativo) return;
    li.dataset.arrastou = '1';
    setTimeout(() => delete li.dataset.arrastou, 80);
    row.style.transition = 'transform .25s cubic-bezier(.2,.8,.2,1)';
    const lim = Math.min(110, li.clientWidth * 0.3);
    if (dx < -lim) { row.style.transform = 'translateX(-110%)'; setTimeout(() => apagarLancamento(li.dataset.id), 180); }
    else {
      row.style.transform = '';
      setTimeout(() => li.classList.remove('arrastando', 'para-esq', 'para-dir'), 250);
      if (dx > lim) openExpense(li.dataset.id);
    }
  };
  row.addEventListener('pointerup', fim);
  row.addEventListener('pointercancel', fim);
}
function apagarLancamento(id) {
  const g = state.gastos.find(x => x.id === id);
  if (!g) return;
  state.gastos = state.gastos.filter(x => x !== g);
  ignorarProvento(g);
  if (g.ativo) sincronizarProventos();
  save(); render();
  if (navigator.vibrate) navigator.vibrate(10);
  toast(`“${g.desc}” apagado`, 'desfazer', () => { ignorarProvento(g, false); state.gastos.push(g); if (g.ativo) sincronizarProventos(); save(); render(); }, 'lixo');
}

// formas de pagamento no filtro do Extrato (valor "m:pix", "m:credito"… e "m:" = não informado)
const ICONE_METODO = { pix: 'pix', credito: 'cartao', debito: 'debito', dinheiro: 'dinheiro', vale: 'vale', boleto: 'boleto', '': 'info' };
const metodoOpts = () => `<optgroup label="Forma de pagamento">${[...Object.keys(METHODS), ''].map(k => `<option value="m:${k}">${k ? METHODS[k].nome : 'Não informado'}</option>`).join('')}</optgroup>`;
function renderList() {
  const sel = $('#catFilter');
  const tf = ui.tipoFiltro;
  $$('#listSeg button').forEach(b => { b.classList.toggle('sel', b.dataset.tipo === tf); b.setAttribute('aria-pressed', String(b.dataset.tipo === tf)); });
  sel.innerHTML = '<option value="">Todas categorias</option>' + (tf === 'tudo' ? catOptgroups() : `<optgroup label="${TIPOS[tf].plural}">${catsOf(tf).map(c => `<option value="${c.id}">${c.emoji} ${escapeHtml(c.nome)}</option>`).join('')}</optgroup>`) + metodoOpts();
  sel.value = ui.cat;
  if (sel.value !== ui.cat) ui.cat = '';
  sel.closest('.chip-select').classList.toggle('ativo', !!ui.cat);
  const per = ui.periodo || 'mes';
  $('#periodoFilter').value = per;
  $('#periodoFilter').closest('.chip-select').classList.toggle('ativo', per !== 'mes');
  $('#searchInput').value = ui.search;
  const q = norm(ui.search);
  // período: o mês escolhido, os últimos 3 ou 12 meses, ou tudo. Com busca no "mês escolhido", procura em todos os meses.
  let items;
  const fx = ui.filtro || {};
  if (per === 'custom') items = state.gastos.filter(g => (!fx.de || g.data >= fx.de) && (!fx.ate || g.data <= fx.ate));
  else if (per === 'tudo' || (q && per === 'mes')) items = state.gastos;
  else if (per === 'mes') items = allMonth(ui.month);
  else {
    const ini = shiftMonth(ui.month, per === '3m' ? -2 : -11);
    items = state.gastos.filter(g => { const k = g.data.slice(0, 7); return k >= ini && k <= ui.month; });
  }
  if (tf !== 'tudo') items = items.filter(g => tipoOf(g) === tf);
  if (ui.cat && ui.cat.startsWith('m:')) { const m = ui.cat.slice(2); items = items.filter(g => (g.metodo || '') === m); }
  else if (ui.cat) items = items.filter(g => g.cat === ui.cat);
  if (q) items = items.filter(g => norm(g.desc).includes(q) || norm(catById(g.cat).nome).includes(q) || norm(g.nota).includes(q) || String(g.valor).includes(q.replace(',', '.')));
  if (fx.min != null) items = items.filter(g => g.valor >= fx.min);
  if (fx.max != null) items = items.filter(g => g.valor <= fx.max);
  if (fx.tag) items = items.filter(g => tagsDe(g).some(t => t.toLowerCase() === fx.tag));
  items = [...items].sort((a, b) => b.data.localeCompare(a.data) || b.criado - a.criado);
  ui.listaAtual = items;
  const nf = filtroAtivo();
  $('#maisFiltrosT').textContent = nf ? `Filtros · ${nf}` : 'Filtros';
  $('#maisFiltros').classList.toggle('ativo', nf > 0);
  $('#exportFiltro').hidden = !items.length || (!nf && !q && !ui.cat && per === 'mes');
  if (per === 'custom' && !$('#periodoFilter').value) $('#periodoFilter').value = 'custom';
  const byT = t => items.filter(g => tipoOf(g) === t);
  const parts = [];   // [rótulo, valor, classe]
  if (byT('gasto').length) parts.push(['Gastos', moneyHtml(sum(byT('gasto')), { compacto: true }), '']);
  if (byT('entrada').length) parts.push(['Entradas', moneyHtml(sum(byT('entrada')), { compacto: true, mais: true }), 'in']);
  if (byT('invest').length) parts.push(['Investido', moneyHtml(sumSigned(byT('invest')), { compacto: true }), 'inv']);
  const rotPer = per === 'custom' ? ` (${fx.de ? dataCurta(fx.de) : 'início'} a ${fx.ate ? dataCurta(fx.ate) : 'hoje'})` : q && per === 'mes' ? ' (todos os meses)' : '';
  $('#listTotal').textContent = items.length ? `${items.length} lançamento${items.length > 1 ? 's' : ''}${rotPer}` : '';
  $('#listSoma').hidden = !items.length;
  $('#listSoma').innerHTML = parts.map(([k, v, cls]) => `<div class="${cls}"><small>${k}</small><b class="num">${v}</b></div>`).join('');
  const groups = {};
  for (const g of items) (groups[g.data] || (groups[g.data] = [])).push(g);
  let n = 0;
  $('#fullList').innerHTML = items.length ? Object.entries(groups).map(([d, gs]) => {
    const dt = parseISO(d);
    const label = `${relDay(d)}${relDay(d).length < 6 ? ', ' + dt.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '') : ''}`;
    const g1 = gs.filter(g => tipoOf(g) === 'gasto'), e1 = gs.filter(g => tipoOf(g) === 'entrada');
    // com um lançamento só, o total do dia seria o mesmo número repetido
    const head = gs.length < 2 ? '' : [g1.length ? money(sum(g1)) : '', e1.length ? '+' + money(sum(e1)) : ''].filter(Boolean).join(' · ');
    return `<div class="day-group"><div class="day-head"><span>${label}</span><span class="num sensivel">${head}</span></div><ul class="tx-list">${gs.map(g => txRow(g, n++, { semData: true })).join('')}</ul></div>`;
  }).join('') : (q || ui.cat ? vazio('busca', 'Nada encontrado com esses filtros.') : vazio('extrato', 'Nenhum lançamento neste período.<br>Digite um gasto na tela de início.'));
  bindTx($('#fullList'), true);
}
