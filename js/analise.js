/* Gastos · analise.js: Análise e gráficos (linha, colunas, barras, tooltip). */
'use strict';
VERSOES_JS.analise = '56';

// ── Análise: três abas (Resumo, Categorias, Futuro). Só a aba aberta é desenhada.
const ABAS_ANALISE = ['resumo', 'categorias', 'futuro'];
function abrirAnalise(aba) { ui.abaAnalise = aba; go('analysis'); }
function renderAnalysis() {
  const aba = ABAS_ANALISE.includes(ui.abaAnalise) ? ui.abaAnalise : 'resumo';
  for (const a of ABAS_ANALISE) {
    const b = $('#abaBtn-' + a);
    $('#aba-' + a).hidden = a !== aba;
    b.classList.toggle('sel', a === aba);
    b.setAttribute('aria-selected', String(a === aba));
    b.tabIndex = a === aba ? 0 : -1;
  }
  const s = monthStats(ui.month);
  const cats = byCategory(s.items);
  // categorias com orçamento mas sem gasto também aparecem
  for (const c of state.categorias) if (+c.orcamento > 0 && !cats.some(x => x.id === c.id)) cats.push({ cat: c, id: c.id, valor: 0 });
  if (aba === 'resumo') renderAbaResumo(s, cats);
  else if (aba === 'categorias') renderAbaCategorias(s, cats);
  else { renderProximos($('#proximosCard')); renderFuturo($('#futuroCard2')); }
}
function renderAbaCategorias(s, cats) {
  $('#catChart').innerHTML = s.items.length ? catPizza(s.items, s.total, { max: 7, completa: true }) : vazio('pizza', 'Sem gastos neste mês.');
  bindCatBars($('#catChart'));
  bindPizza($('#catChart'));

  // Métodos
  const mm = {};
  for (const g of s.items) { const k = g.metodo || ''; mm[k] = (mm[k] || 0) + g.valor; }
  const rows = Object.entries(mm).sort((a, b) => b[1] - a[1]);
  const maxM = rows.length ? rows[0][1] : 1;
  $('#methodTable').innerHTML = rows.length ? `<div class="cat-bars">${rows.map(([k, v]) => `<div class="cat-bar" role="button" tabindex="0" data-metodo="${k}">
      <span class="name"><span class="badge sm" style="--cc:var(--s2)">${ic(ICONE_METODO[k] || 'info', 'ic-sm')}</span>${k && METHODS[k] ? METHODS[k].nome : 'Não informado'}</span>
      <span class="val">${moneyHtml(v, { compacto: true })}<small>${Math.round(v / s.total * 100)}%</small></span>
      <span class="track"><span class="fill" style="display:block;width:${v / maxM * 100}%;background:var(--s2)"></span></span></div>`).join('')}</div>` : vazio('cartao', 'Sem gastos neste mês.');

  $$('#methodTable [data-metodo]').forEach(b => b.onclick = () => { ui.cat = 'm:' + b.dataset.metodo; ui.search = ''; ui.tipoFiltro = 'tudo'; go('list'); });

  const top = [...s.items].sort((a, b) => b.valor - a.valor).slice(0, 5);
  $('#topList').innerHTML = top.length ? top.map(txRow).join('') : vazioLi('trofeu', 'Sem gastos neste mês.');
  bindTx($('#topList'));
}
function renderAbaResumo(s, cats) {
  renderBalance(ui.month, $('#balance'));
  $('#retroT').textContent = `Retrospectiva de ${MONTHS[+ui.month.slice(5) - 1]}`;
  $('#insights').innerHTML = insights(s, cats).map(([i, t, k]) => `<li class="${k || ''}"><span class="ins-ic">${ic(i)}</span><span>${t}</span></li>`).join('') || `<li class="muted"><span class="ins-ic">${ic('ideia')}</span><span>Adicione alguns gastos para ver o que chama atenção.</span></li>`;

  // Diário
  const daily = new Array(s.dim).fill(0);
  for (const g of s.items) daily[+g.data.slice(8) - 1] += g.valor;
  const dLabels = daily.map((_, i) => String(i + 1));
  // acumulado: quanto já tinha gasto no mês até cada dia (e o mesmo no mês passado, para comparar)
  const acum = []; daily.reduce((t, v) => (acum.push(t + v), t + v), 0);
  const prevKey = shiftMonth(ui.month, -1);
  const prevDia = new Array(daysInMonth(prevKey)).fill(0);
  for (const g of inMonth(prevKey)) prevDia[+g.data.slice(8) - 1] += g.valor;
  const prevAcum = []; prevDia.reduce((t, v) => (prevAcum.push(t + v), t + v), 0);
  const comparar = daily.map((_, i) => prevAcum[Math.min(i, prevAcum.length - 1)] || 0);
  const temPrev = prevAcum.length && prevAcum[prevAcum.length - 1] > 0;
  const dTips = daily.map((v, i) => [`até ${i + 1} de ${monthName(ui.month, true)}${v ? ` · ${money(v)} no dia` : ''}${temPrev ? ` · mês passado: ${money(comparar[i])}` : ''}`, acum[i]]);
  $('#dailyChart').innerHTML = s.total ? lineChart(acum, dLabels, dTips, { width: $('#dailyChart').clientWidth, limitTo: s.isCurrent ? s.elapsed : s.dim, labelEvery: 5, cor: 's1', dots: false, comparar: temPrev ? comparar : null, ref: s.budget ? { valor: s.budget, texto: `orçamento ${money(s.budget)}` } : null, titulo: `Gasto acumulado em ${monthName(ui.month)}: ${money(s.total)}` }) : vazio('analise', 'Sem gastos neste mês.');
  $('#dailyLegenda').hidden = !s.total;
  anexarTabela($('#diaDots'), s.total ? tabelaAlt(`Gastos por dia em ${monthName(ui.month)}`, ['Dia', 'No dia', 'Acumulado'], daily.map((v, i) => [String(i + 1), v, acum[i]]).slice(0, s.isCurrent ? s.elapsed : s.dim).filter(l => l[1] > 0)) : '');
  // segundo gráfico (arrastando para o lado): quanto gastou em cada dia
  const tipsDia = daily.map((v, i) => [`${i + 1} de ${monthName(ui.month, true)}`, v]);
  $('#dailyBars').innerHTML = s.total ? columnChart(daily, dLabels, tipsDia, { width: $('#dailyBars').clientWidth || $('#dailyChart').clientWidth, avg: s.avg, limitTo: s.isCurrent ? s.elapsed : s.dim, labelEvery: 5, cls: 's1', titulo: `Gasto por dia em ${monthName(ui.month)}` }) : vazio('analise', 'Sem gastos neste mês.');
  $('#dailyLegenda').innerHTML = `<span><i class="lg-ln" style="background:var(--s1)"></i>este mês</span>${temPrev ? '<span><i class="lg-ln comp"></i>mês passado</span>' : ''}${s.budget ? '<span><i class="lg-ln ref"></i>orçamento</span>' : ''}`;

  // Gastos por mês (com setas)
  renderMesesAnalise();
  const keys = [...Array(6)].map((_, i) => shiftMonth(ui.month, i - 5));

  // Entradas × saídas (6 meses)
  const bal = keys.map(balanceOf);
  const hasFlow = bal.some(b => b.entrou || b.investiu);
  $('#flowCard').hidden = !hasFlow;
  if (hasFlow) {
    // barras lado a lado: entrou / gastou / investiu em cada mês; embaixo, quanto sobrou ou faltou
    const series = [
      { name: 'Entrou', cls: 'in', values: bal.map(b => b.entrou) },
      { name: 'Gastou', cls: 'out', values: bal.map(b => b.gastou) },
      { name: 'Investiu', cls: 'inv', values: bal.map(b => Math.max(0, b.investiu)) },
    ];
    const bAtual = bal[5];
    const resumo = bAtual.entrou || bAtual.gastou || bAtual.investiu
      ? `<p class="fluxo-resumo"><b>${MONTHS[+ui.month.slice(5) - 1]}:</b> entrou ${money(bAtual.entrou)} · saiu ${money(bAtual.gastou + Math.max(0, bAtual.investiu))}${bAtual.entrou ? ` · <span class="${bAtual.sobrou >= 0 ? 'bom' : 'ruim'}">${bAtual.sobrou >= 0 ? 'sobrou' : 'faltou'} ${money(Math.abs(bAtual.sobrou))}</span>` : ''}</p>` : '';
    $('#flowChart').innerHTML = resumo + legendHtml(series) + barrasFluxo(series, keys, bal, { width: $('#flowChart').clientWidth || 320 });
    anexarTabela($('#flowChart'), tabelaAlt('Entradas e saídas por mês', ['Mês', 'Entrou', 'Gastou', 'Investiu', 'Sobrou'], keys.map((k, i) => [monthName(k), bal[i].entrou, bal[i].gastou, Math.max(0, bal[i].investiu), bal[i].sobrou])));
    $('#flowTable').innerHTML = '';
  }
}

function insights(s, cats) {
  const out = [];
  const b = balanceOf(ui.month);
  if (b.entrou > 0) {
    if (b.sobrou < 0) out.push(['alerta', `Saiu <b>${money(-b.sobrou)}</b> a mais do que entrou neste mês.`, 'ruim']);
    else if (b.investiu > 0) out.push(['investir', `Você investiu <b>${Math.round(b.investiu / b.entrou * 100)}%</b> do que entrou (${money(b.investiu)}).`, 'ouro']);
    else if (b.sobrou > 0) out.push(['ideia', `Sobraram <b>${money(b.sobrou)}</b> — que tal guardar uma parte? Digite “guardei ${Math.max(10, Math.round(b.sobrou / 2 / 10) * 10)} na caixinha”.`, 'bom']);
  }
  if (!s.items.length) return out;
  const prevCats = Object.fromEntries(byCategory(inMonth(shiftMonth(ui.month, -1))).map(c => [c.id, c.valor]));
  if (cats[0] && cats[0].valor) out.push(['trofeu', `<b>${escapeHtml(cats[0].cat.nome)}</b> é onde mais vai seu dinheiro: ${money(cats[0].valor)} (${Math.round(cats[0].valor / s.total * 100)}% do mês).`]);
  if (s.budget > 0 && s.total >= s.budget * 0.8 && s.total <= s.budget) out.push(['alvo', `Você já usou <b>${Math.round(s.total / s.budget * 100)}%</b> do orçamento do mês (${money(s.budget)}).`, '']);
  if (s.budget > 0 && s.total > s.budget) out.push(['alerta', `Passou <b>${money(s.total - s.budget)}</b> do orçamento do mês.`, 'ruim']);
  if (s.isCurrent && s.elapsed >= 3) out.push(['relogio', `No ritmo atual, o mês deve fechar em <b>${money(s.projection)}</b>${s.budget ? (s.projection > s.budget ? ` — <b>${money(s.projection - s.budget)}</b> acima do orçamento.` : `, dentro do orçamento.`) : '.'}`]);
  // maiores variações por categoria (meses fechados comparam total; mês atual compara proporcionalmente)
  const factor = s.isCurrent ? s.elapsed / s.dim : 1;
  const changes = cats.filter(c => c.valor > 0 && prevCats[c.id] > 0).map(c => ({ c, d: c.valor - prevCats[c.id] * factor, p: (c.valor - prevCats[c.id] * factor) / (prevCats[c.id] * factor) }))
    .filter(x => Math.abs(x.d) > 30 && Math.abs(x.p) > 0.25).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 2);
  for (const x of changes) out.push([x.d > 0 ? 'saida' : 'entrada', `<b>${escapeHtml(x.c.cat.nome)}</b> está ${Math.round(Math.abs(x.p) * 100)}% ${x.d > 0 ? 'acima' : 'abaixo'} do ${s.isCurrent ? 'ritmo do' : ''} mês passado.`, x.d > 0 ? '' : 'bom']);
  for (const c of cats) if (+c.cat.orcamento > 0 && c.valor > c.cat.orcamento) out.push(['alerta', `Estourou o orçamento de <b>${escapeHtml(c.cat.nome)}</b> em ${money(c.valor - c.cat.orcamento)}.`, 'ruim']);
  // gastos frequentes pequenos
  const freq = {};
  for (const g of s.items) { const k = norm(g.desc).replace(/\s*\(\d+\/\d+\)$/, ''); (freq[k] || (freq[k] = { n: 0, v: 0, d: g.desc })).n++; freq[k].v += g.valor; }
  const habit = Object.values(freq).filter(f => f.n >= 4).sort((a, b) => b.v - a.v)[0];
  if (habit) out.push(['repetir', `<b>${escapeHtml(habit.d)}</b> apareceu ${habit.n}× este mês, somando ${money(habit.v)}.`]);
  const weekend = s.items.filter(g => [0, 6].includes(parseISO(g.data).getDay()));
  if (s.items.length >= 10 && weekend.length) {
    const share = sum(weekend) / s.total;
    if (share > 0.4) out.push(['calendario', `${Math.round(share * 100)}% dos gastos foram em fins de semana.`]);
  }
  const uncategorized = s.items.filter(g => isOutros(g.cat));
  if (uncategorized.length >= 3) out.push(['etiqueta', `${uncategorized.length} gastos estão em “Outros”. Toque neles e escolha a categoria — eu aprendo para as próximas vezes.`]);
  return out;
}

// Degradê das barras: a cor da série em cima, um pouco mais transparente embaixo
const corSerie = cls => ({ in: 'var(--s-in)', out: 'var(--s-out)', inv: 'var(--s-inv)' })[cls] || `var(--${cls || 's1'})`;
function gradBarras(classes) {
  const ids = {};
  const defs = [...new Set(classes)].map(cls => {
    const id = 'gb' + (++gradN);
    ids[cls] = id;
    return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${corSerie(cls)}"/><stop offset="1" style="stop-color:${corSerie(cls)};stop-opacity:.45"/></linearGradient>`;
  }).join('');
  return { defs: `<defs>${defs}</defs>`, fill: cls => `style="fill:url(#${ids[cls]})"` };
}
// Gráfico de colunas em SVG (um tom, dados ancorados na linha de base, com tooltip).
function columnChart(values, labels, tips, opt = {}) {
  const W = Math.max(260, opt.width || 600), H = 170, padL = 4, padR = 4, padT = opt.valueLabels ? 22 : 10, padB = 22;
  const n = values.length;
  const max = Math.max(...values, opt.avg || 0, 1);
  const step = (W - padL - padR) / n;
  const bw = Math.max(2, Math.min(step - 2, opt.valueLabels ? 40 : 12));
  const y = v => padT + (H - padT - padB) * (1 - v / max);
  const gb = gradBarras([opt.cls || 's1']);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(opt.titulo || 'Gráfico de colunas')}">${gb.defs}`;
  // grade recessiva
  for (const f of [0.5, 1]) svg += `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${y(max * f)}" y2="${y(max * f)}"/>`;
  values.forEach((v, i) => {
    const cx = padL + step * i + step / 2;
    const h = H - padB - y(v);
    const dim = (opt.highlight != null && i !== opt.highlight) || (opt.limitTo != null && i >= opt.limitTo);
    const fut = opt.futureFrom != null && i >= opt.futureFrom;
    if (v > 0) {
      const r = Math.min(4, bw / 2, h);
      const x0 = cx - bw / 2, yb = H - padB, yt = y(v);
      svg += `<path class="bar ${opt.cls ? 'cor ' + opt.cls : ''} ${fut ? 'fut' : dim ? 'dim' : ''}" ${fut ? '' : gb.fill(opt.cls || 's1')} d="M${x0},${yb} V${yt + r} Q${x0},${yt} ${x0 + r},${yt} H${x0 + bw - r} Q${x0 + bw},${yt} ${x0 + bw},${yt + r} V${yb} Z"/>`;
    }
    svg += `<rect class="hit" x="${padL + step * i}" y="${padT}" width="${step}" height="${H - padT}" data-tip="${escapeHtml(tips[i][0])}" data-val="${tips[i][1]}"${opt.keys ? ` data-key="${opt.keys[i]}"` : ''} tabindex="-1"/>`;
    if (!opt.labelEvery || i === 0 || (i + 1) % opt.labelEvery === 0) svg += `<text x="${cx}" y="${H - 6}" text-anchor="middle">${escapeHtml(labels[i])}</text>`;
    if (opt.valueLabels && v > 0) svg += `<text class="lbl" x="${cx}" y="${y(v) - 6}" text-anchor="middle">${Math.round(v).toLocaleString('pt-BR')}</text>`;
  });
  if (opt.avg) svg += `<line class="avg" x1="${padL}" x2="${W - padR}" y1="${y(opt.avg)}" y2="${y(opt.avg)}"/><text x="${W - padR}" y="${Math.max(10, y(opt.avg) - 4)}" text-anchor="end">média/dia ${escapeHtml(money(opt.avg))}</text>`;
  svg += `<line class="base" x1="${padL}" x2="${W - padR}" y1="${H - padB}" y2="${H - padB}"/></svg>`;
  return svg;
}
// Gráfico de linha curva: sem grade, valores em cima, anel no ponto escolhido, mês escolhido numa pílula,
// linhas finas ligando cada ponto ao eixo e parte futura tracejada.
let gradN = 0;
// curva suave que não "passa do ponto" (monotônica): segmentos Bézier entre os pontos
function curvaSegmentos(p) {
  const n = p.length;
  if (n < 2) return [];
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const aa = m[i] / d[i], bb = m[i + 1] / d[i], s = aa * aa + bb * bb;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * aa * d[i]; m[i + 1] = t * bb * d[i]; }
  }
  const seg = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = p[i + 1][0] - p[i][0];
    seg.push(`C${(p[i][0] + dx / 3).toFixed(1)},${(p[i][1] + m[i] * dx / 3).toFixed(1)} ${(p[i + 1][0] - dx / 3).toFixed(1)},${(p[i + 1][1] - m[i + 1] * dx / 3).toFixed(1)} ${p[i + 1][0].toFixed(1)},${p[i + 1][1].toFixed(1)}`);
  }
  return seg;
}
function lineChart(values, labels, tips, opt = {}) {
  const denso = opt.dots === false; // gráfico de dias: muitos pontos, sem valores em cima
  const W = Math.max(260, opt.width || 600), H = denso ? 170 : 210;
  const padL = 8, padR = 8, padT = opt.valueLabels ? 46 : 16, padB = denso ? 24 : 34;
  const n = values.length;
  const max = Math.max(...values, ...(opt.comparar || []), opt.avg || 0, opt.ref ? opt.ref.valor : 0, 1);
  const step = (W - padL - padR) / n;
  const x = i => padL + step * i + step / 2;
  const y = v => padT + (H - padT - padB) * (1 - v / max) * 0.92 + (H - padT - padB) * 0.04;
  const cor = `var(--${opt.cor || 's1'})`;
  const ultimo = Math.min(n, opt.limitTo != null ? opt.limitTo : n);               // depois disso não desenha (dias que não chegaram)
  const fimReal = Math.min(ultimo, opt.futureFrom != null ? opt.futureFrom : n);   // depois disso é previsão (tracejado)
  const id = 'g' + (++gradN);
  const base = H - padB;
  const pts = values.slice(0, ultimo).map((v, i) => [x(i), y(v)]);
  const seg = curvaSegmentos(pts);
  const descr = opt.titulo || `Gráfico de linha: ${labels.map((l, i) => i < ultimo ? `${l} ${money(values[i])}` : '').filter(Boolean).join(', ')}`;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(descr)}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${cor};stop-opacity:.30"/><stop offset=".75" style="stop-color:${cor};stop-opacity:.04"/><stop offset="1" style="stop-color:${cor};stop-opacity:0"/></linearGradient></defs>`;
  // linhas finas do ponto até o eixo
  if (!denso) pts.forEach(([px, py], i) => { svg += `<line class="drop ${opt.highlight === i ? 'sel' : ''}" x1="${px.toFixed(1)}" x2="${px.toFixed(1)}" y1="${py.toFixed(1)}" y2="${base}"/>`; });
  if (pts.length > 1 && fimReal > 0) {
    const real = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} ${seg.slice(0, fimReal - 1).join(' ')}`;
    svg += `<path class="area" d="${real} L${pts[fimReal - 1][0].toFixed(1)},${base} L${pts[0][0].toFixed(1)},${base} Z" style="fill:url(#${id})"/>`;
    if (fimReal > 1) svg += `<path class="ln desenha" pathLength="1" d="${real}" style="stroke:${cor}"/>`;
    if (fimReal < pts.length) svg += `<path class="ln fut" d="M${pts[fimReal - 1][0].toFixed(1)},${pts[fimReal - 1][1].toFixed(1)} ${seg.slice(fimReal - 1).join(' ')}" style="stroke:${cor}"/>`;
  }
  if (opt.comparar) {
    const cp = opt.comparar.map((v, i) => [x(i), y(v)]);
    svg += `<path class="ln comp" d="M${cp[0][0].toFixed(1)},${cp[0][1].toFixed(1)} ${curvaSegmentos(cp).join(' ')}"/>`;
  }
  if (opt.ref) svg += `<line class="ref" x1="${padL}" x2="${W - padR}" y1="${y(opt.ref.valor)}" y2="${y(opt.ref.valor)}"/><text class="ref-t" x="${padL + 2}" y="${Math.max(10, y(opt.ref.valor) - 6)}" text-anchor="start">${escapeHtml(opt.ref.texto)}</text>`;
  if (opt.avg) svg += `<line class="avg" x1="${padL}" x2="${W - padR}" y1="${y(opt.avg)}" y2="${y(opt.avg)}"/><text x="${W - padR}" y="${Math.max(10, y(opt.avg) - 5)}" text-anchor="end">média/dia ${escapeHtml(money(opt.avg))}</text>`;
  values.forEach((v, i) => {
    const sel = opt.highlight === i;
    const futuro = i >= fimReal && i < ultimo;
    const cx = x(i);
    if (i < ultimo && (!denso || sel || i === ultimo - 1)) {
      const cy = pts[i][1];
      if (sel) svg += `<circle class="halo" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="12" style="fill:${cor}"/>`;
      svg += `<circle class="dot ${futuro ? 'fut' : ''} ${sel ? 'sel' : ''}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${sel ? 6 : 4.5}" style="${futuro ? `stroke:${cor}` : `fill:${cor}`}"/>`;
    }
    if (opt.valueLabels && i < ultimo) svg += `<text class="topo ${sel ? 'sel' : ''} ${futuro ? 'fut' : ''}" x="${cx.toFixed(1)}" y="22" text-anchor="middle">${v > 0 ? Math.round(v).toLocaleString('pt-BR') : '–'}</text>`;
    if (!opt.labelEvery || i === 0 || (i + 1) % opt.labelEvery === 0) {
      if (sel && !denso) svg += `<rect class="pilula" x="${(cx - 23).toFixed(1)}" y="${H - 27}" width="46" height="22" rx="11" style="fill:${cor}"/><text class="pilula-t" x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle">${escapeHtml(labels[i])}</text>`;
      else svg += `<text x="${cx.toFixed(1)}" y="${H - (denso ? 6 : 12)}" text-anchor="middle">${escapeHtml(labels[i])}</text>`;
    }
    svg += `<rect class="hit" x="${(padL + step * i).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}" data-tip="${escapeHtml(tips[i][0])}" data-val="${tips[i][1]}"${opt.keys ? ` data-key="${opt.keys[i]}"` : ''} tabindex="-1"/>`;
  });
  svg += `</svg>`;
  return svg;
}
function legendHtml(series) {
  return `<div class="legend">${series.map(s => `<span><i class="sw ${s.cls}"></i>${escapeHtml(s.name)}</span>`).join('')}</div>`;
}
// Colunas agrupadas (até 3 séries, cores fixas por série), tooltip mostra todas as séries do mês.
function groupedChart(series, labels, fullLabels, opt = {}) {
  const W = Math.max(260, opt.width || 600), H = 170, padL = 4, padR = 4, padT = 10, padB = 22;
  const n = labels.length, k = series.length;
  const max = Math.max(1, ...series.flatMap(s => s.values));
  const step = (W - padL - padR) / n;
  const gap = 2;
  const bw = Math.max(3, Math.min(18, (step - 12) / k - gap));
  const y = v => padT + (H - padT - padB) * (1 - v / max);
  const gb = gradBarras(series.map(s => s.cls));
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Entradas, gastos e investimentos por mês">${gb.defs}`;
  for (const f of [0.5, 1]) svg += `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${y(max * f)}" y2="${y(max * f)}"/>`;
  for (let i = 0; i < n; i++) {
    const cx = padL + step * i + step / 2;
    const x0 = cx - (k * bw + (k - 1) * gap) / 2;
    series.forEach((s, j) => {
      const v = s.values[i];
      if (v <= 0) return;
      const x = x0 + j * (bw + gap), yt = y(v), yb = H - padB, r = Math.min(3, bw / 2, yb - yt);
      svg += `<path class="bar ${s.cls}" ${gb.fill(s.cls)} d="M${x},${yb} V${yt + r} Q${x},${yt} ${x + r},${yt} H${x + bw - r} Q${x + bw},${yt} ${x + bw},${yt + r} V${yb} Z"/>`;
    });
    const rows = JSON.stringify(series.map(s => [s.name, s.values[i], s.cls]));
    svg += `<rect class="hit" x="${padL + step * i}" y="${padT}" width="${step}" height="${H - padT}" data-tip="${escapeHtml(fullLabels[i])}" data-rows="${escapeHtml(rows)}"/>`;
    svg += `<text x="${cx}" y="${H - 6}" text-anchor="middle">${escapeHtml(labels[i])}</text>`;
  }
  svg += `<line class="base" x1="${padL}" x2="${W - padR}" y1="${H - padB}" y2="${H - padB}"/></svg>`;
  return svg;
}
// Várias linhas curvas no mesmo gráfico (uma cor por série); o toque mostra todas as séries do mês.
function multiLineChart(series, labels, fullLabels, opt = {}) {
  const W = Math.max(260, opt.width || 600), H = 190, padL = 8, padR = 8, padT = 14, padB = 34;
  const n = labels.length;
  const max = Math.max(1, ...series.flatMap(s => s.values));
  const step = (W - padL - padR) / n;
  const x = i => padL + step * i + step / 2;
  const y = v => padT + (H - padT - padB) * (1 - v / max) * 0.92 + (H - padT - padB) * 0.04;
  const base = H - padB;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(opt.titulo || 'Gráfico de linhas')}">`;
  for (let i = 0; i < n; i++) svg += `<line class="drop ${opt.highlight === i ? 'sel' : ''}" x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="${padT}" y2="${base}"/>`;
  for (const s of series) {
    const pts = s.values.map((v, i) => [x(i), y(v)]);
    if (pts.length > 1) svg += `<path class="ln desenha" pathLength="1" d="M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} ${curvaSegmentos(pts).join(' ')}" style="stroke:var(--${s.cls})"/>`;
    pts.forEach(([px, py], i) => { svg += `<circle class="dot ${opt.highlight === i ? 'sel' : ''}" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${opt.highlight === i ? 5 : 3.5}" style="fill:var(--${s.cls})"/>`; });
  }
  for (let i = 0; i < n; i++) {
    const cx = x(i), sel = opt.highlight === i;
    if (sel) svg += `<rect class="pilula" x="${(cx - 23).toFixed(1)}" y="${H - 27}" width="46" height="22" rx="11" style="fill:var(--accent)"/><text class="pilula-t" x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle">${escapeHtml(labels[i])}</text>`;
    else svg += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle">${escapeHtml(labels[i])}</text>`;
    const rows = JSON.stringify(series.map(s => [s.name, s.values[i], s.cls]));
    svg += `<rect class="hit" x="${(padL + step * i).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}" data-tip="${escapeHtml(fullLabels[i])}" data-rows="${escapeHtml(rows)}"/>`;
  }
  return svg + '</svg>';
}
// Barras agrupadas por mês, no estilo novo: cantos redondos, sem grade, mês atual em destaque (os outros
// mais apagados), nome do mês atual numa pílula e, embaixo de cada mês, quanto sobrou (+) ou faltou (−).
function barrasFluxo(series, keys, bal, opt = {}) {
  const W = Math.max(260, opt.width || 600), H = 220, padL = 4, padR = 4, padT = 10, padB = 52;
  const n = keys.length, k = series.length;
  const max = Math.max(1, ...series.flatMap(s => s.values));
  const step = (W - padL - padR) / n, gap = 3;
  const bw = Math.max(5, Math.min(16, (step - 14) / k - gap));
  const base = H - padB;
  const y = v => padT + (base - padT) * (1 - v / max);
  const atual = keys.indexOf(ui.month);
  const gb = gradBarras(series.map(s => s.cls));
  const resumo = keys.map((k, i) => `${monthName(k)}: ${series.map(s => `${s.name.toLowerCase()} ${money(s.values[i])}`).join(', ')}`).join('; ');
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Entradas, gastos e investimentos por mês. ${escapeHtml(resumo)}">${gb.defs}`;
  for (let i = 0; i < n; i++) {
    const cx = padL + step * i + step / 2;
    const x0 = cx - (k * bw + (k - 1) * gap) / 2;
    const apagado = atual >= 0 && i !== atual;
    series.forEach((s, j) => {
      const v = s.values[i];
      if (v <= 0) return;
      const x = x0 + j * (bw + gap), yt = y(v), r = Math.min(bw / 2, base - yt);
      svg += `<path class="bar cor ${s.cls} ${apagado ? 'apagado' : ''}" ${gb.fill(s.cls)} d="M${x},${base} V${yt + r} Q${x},${yt} ${x + r},${yt} H${x + bw - r} Q${x + bw},${yt} ${x + bw},${yt + r} V${base} Z"/>`;
    });
    // nome do mês (o atual numa pílula) e sobrou/faltou embaixo
    if (i === atual) svg += `<rect class="pilula" x="${(cx - 23).toFixed(1)}" y="${base + 6}" width="46" height="22" rx="11" style="fill:var(--accent)"/><text class="pilula-t" x="${cx.toFixed(1)}" y="${base + 21}" text-anchor="middle">${escapeHtml(monthName(keys[i], true))}</text>`;
    else svg += `<text x="${cx.toFixed(1)}" y="${base + 21}" text-anchor="middle">${escapeHtml(monthName(keys[i], true))}</text>`;
    const b = bal[i];
    if (b.entrou) svg += `<text class="saldo-mes ${b.sobrou >= 0 ? 'bom' : 'ruim'}" x="${cx.toFixed(1)}" y="${base + 44}" text-anchor="middle">${b.sobrou >= 0 ? '+' : '−'}${Math.round(Math.abs(b.sobrou)).toLocaleString('pt-BR')}</text>`;
    const rows = JSON.stringify([...series.map(s => [s.name, s.values[i], s.cls]), ...(b.entrou ? [[b.sobrou >= 0 ? 'Sobrou' : 'Faltou', Math.abs(b.sobrou), b.sobrou >= 0 ? 'bom' : 'ruim']] : [])]);
    svg += `<rect class="hit" x="${(padL + step * i).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}" data-tip="${escapeHtml(monthName(keys[i]))}" data-rows="${escapeHtml(rows)}"/>`;
  }
  svg += `<line class="base" x1="${padL}" x2="${W - padR}" y1="${base}" y2="${base}"/></svg>`;
  return svg;
}
// Valor de cada ponto dos gráficos. No celular: um toque mostra e o valor fica na tela depois de tirar o dedo;
// arrastar (ou segurar e arrastar) passa de ponto em ponto. Some ao tocar fora, ao rolar ou depois de uns segundos.
// Um só ouvinte para a página toda: vale também para gráfico dentro de folha e para o que for redesenhado.
let dicaT = null;
function mostrarDicaGrafico(r) {
  const tip = $('#tooltip');
  clearTimeout(dicaT);
  $$('.chart .hit.on').forEach(x => x.classList.remove('on'));
  r.classList.add('on');
  if (r.dataset.rows) {
    tip.innerHTML = `<span class="tt-h">${escapeHtml(r.dataset.tip)}</span>` + JSON.parse(r.dataset.rows).map(([name, v, cls]) => `<span class="tt-row"><i class="key ${cls}"></i><b>${money(v)}</b> ${escapeHtml(name)}</span>`).join('');
  } else tip.innerHTML = `<b>${money(+r.dataset.val)}</b>${escapeHtml(r.dataset.tip)}`;
  tip.hidden = false;
  // na camada de cima do navegador, para aparecer também por cima de uma folha aberta
  if (tip.showPopover) { try { tip.hidePopover(); tip.showPopover(); } catch { /* sem popover: fica no z-index */ } }
  const box = r.getBoundingClientRect(), half = tip.offsetWidth / 2 + 8;
  tip.style.left = Math.max(half, Math.min(innerWidth - half, box.left + box.width / 2)) + 'px';
  tip.style.top = Math.max(tip.offsetHeight + 18, r.closest('svg').getBoundingClientRect().top + 8) + 'px';
}
function esconderDicaGrafico() {
  clearTimeout(dicaT);
  const tip = $('#tooltip');
  if (tip.hidden) return;
  if (tip.hidePopover) { try { tip.hidePopover(); } catch { /* ok */ } }
  tip.hidden = true;
  $$('.chart .hit.on').forEach(x => x.classList.remove('on'));
}
function ligarDicasGraficos() {
  const doPonto = (x, y, chart) => { const e = document.elementFromPoint(x, y), h = e && e.closest('.chart .hit'); return h && (!chart || chart.contains(h)) ? h : null; };
  // mouse: passar por cima
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const h = e.target.closest && e.target.closest('.chart .hit');
    if (h) mostrarDicaGrafico(h); else esconderDicaGrafico();
  });
  let t = null;   // toque em andamento: { chart, rolavel, x, y, lendo, espera }
  let soltouEm = -1e4;
  const largar = () => { if (t) clearTimeout(t.espera); t = null; };
  document.addEventListener('touchstart', e => {
    largar();
    const h = e.target.closest && e.target.closest('.chart .hit');
    if (!h || e.touches.length > 1) { esconderDicaGrafico(); return; }
    const chart = h.closest('.chart'), p = e.touches[0];
    mostrarDicaGrafico(h);
    t = { chart, rolavel: !!chart.closest('.rola, .carrossel'), x: p.clientX, y: p.clientY, lendo: false };
    t.espera = setTimeout(() => { if (t) t.lendo = true; }, 220);   // segurou: agora arrastar lê os valores em vez de rolar
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!t) return;
    const p = e.touches[0], dx = Math.abs(p.clientX - t.x), dy = Math.abs(p.clientY - t.y);
    if (!t.lendo) {
      if (Math.max(dx, dy) < 8) return;
      if (t.rolavel || dy > dx) { largar(); esconderDicaGrafico(); return; }   // está rolando a tela (ou o gráfico)
      t.lendo = true;
    }
    if (e.cancelable) e.preventDefault();
    const r = t.chart.getBoundingClientRect();
    const h = doPonto(p.clientX, Math.max(r.top + 4, Math.min(r.bottom - 4, p.clientY)), t.chart) || doPonto(p.clientX, t.y, t.chart);
    if (h && !h.classList.contains('on')) mostrarDicaGrafico(h);
  }, { passive: false });
  document.addEventListener('touchend', e => {
    if (!t) return;
    if (t.lendo && e.cancelable) e.preventDefault();   // estava lendo os valores: soltar não conta como toque (não troca de mês)
    soltouEm = performance.now();
    largar(); clearTimeout(dicaT); dicaT = setTimeout(esconderDicaGrafico, 5000);
  }, { passive: false });
  document.addEventListener('touchcancel', () => { if (t) { largar(); esconderDicaGrafico(); } });
  // segurar o dedo no gráfico não abre o menu de copiar/selecionar do celular
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.chart') && !e.target.closest('.tab-alt')) e.preventDefault(); });
  // tocar num mês redesenha a tela e o navegador ajusta a rolagem sozinho: isso não é a pessoa rolando
  document.addEventListener('scroll', () => { if (performance.now() - soltouEm > 350) esconderDicaGrafico(); }, { passive: true, capture: true });
}
if (typeof window !== 'undefined') ligarDicasGraficos();
let resizeT; addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if ($('#view-analysis').classList.contains('active')) renderAnalysis(); if ($('#view-invest').classList.contains('active')) renderInvest(); }, 150); });
