/* Gastos · investir.js: Investimentos: Tesouro, rentabilidade, IR/IOF, caixinhas e cartão de crédito. */
'use strict';
VERSOES_JS.investir = '52';

// ── Tesouro Direto
// rates.json é gerado pelo robô (scripts/tesouro.py) a cada publicação / 2h em dias úteis.
// A tela abre na hora com a última taxa guardada; a busca na internet roda depois, em segundo plano,
// com limite de 8 s. Sem internet, os rendimentos usam a última taxa guardada.
let TESOURO = null;
try { TESOURO = JSON.parse(localStorage.getItem('gastos.rates')); if (TESOURO && !Array.isArray(TESOURO.titulos)) TESOURO = null; } catch { TESOURO = null; }
const taxas = { buscando: false, falhou: false, ultima: 0, voltouInternet: false };
// historico.json: a taxa de cada dia útil do CDI e da Selic (Banco Central), para os rendimentos
// usarem a taxa que valia em cada dia em vez da taxa de hoje para o período todo.
let HISTORICO = null;
try { HISTORICO = JSON.parse(localStorage.getItem('gastos.historico')); if (HISTORICO && !HISTORICO.inicio) HISTORICO = null; } catch { HISTORICO = null; }
async function loadHistorico(sinal) {
  try {
    const r = await fetch('historico.json', { cache: 'no-cache', signal: sinal });
    if (!r.ok) return false;
    const j = await r.json();
    if (!j || !j.inicio || !(j.cdi && j.cdi.dias && j.cdi.dias.length)) return false;
    if (HISTORICO && HISTORICO.gerado === j.gerado) return false;
    HISTORICO = j; for (const k in _hist) delete _hist[k];
    try { localStorage.setItem('gastos.historico', JSON.stringify(j)); } catch { /* cheio */ }
    return true;
  } catch { return false; }
}
async function loadRates(forcar = false) {
  if (taxas.buscando || (!forcar && Date.now() - taxas.ultima < 5 * 60000)) return;
  taxas.buscando = true; taxas.ultima = Date.now();
  marcarTaxas();
  let ok = false;
  try {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const limite = setTimeout(() => ctrl && ctrl.abort(), 8000);
    const hist = loadHistorico(ctrl ? ctrl.signal : undefined);
    const r = await fetch('rates.json', { cache: 'no-cache', signal: ctrl ? ctrl.signal : undefined });
    await hist;
    clearTimeout(limite);
    if (r.ok) {
      const j = await r.json();
      if (j && Array.isArray(j.titulos)) { TESOURO = j; ok = true; try { localStorage.setItem('gastos.rates', JSON.stringify(j)); } catch { /* cheio */ } }
    }
  } catch { /* offline ou demorou: fica com a última taxa guardada */ }
  taxas.buscando = false;
  if (typeof atualizarCarteira === 'function') atualizarCarteira(forcar);
  taxas.falhou = !ok || (typeof navigator !== 'undefined' && navigator.onLine === false);
  taxas.voltouInternet = false;
  marcarTaxas();
  if ($('#view-invest').classList.contains('active')) renderInvest();
}
// brilho (skeleton) só nos valores que dependem de taxa, e só quando ainda não há taxa ou a internet acabou de voltar
function marcarTaxas() {
  const v = $('#view-invest');
  if (v) v.classList.toggle('atualizando', taxas.buscando && (!TESOURO || taxas.voltouInternet));
  renderTaxasTag();
}
// Etiqueta discreta: "taxas de hoje 14:02" · "offline · taxas de ontem"
function renderTaxasTag() {
  const el = $('#taxasTag');
  if (!el) return;
  const off = (typeof navigator !== 'undefined' && navigator.onLine === false) || (taxas.falhou && !taxas.buscando);
  if (!TESOURO) {
    el.className = 'taxas-tag ' + (taxas.buscando ? 'buscando' : 'off');
    el.innerHTML = `<i class="pt"></i>${taxas.buscando ? 'buscando taxas…' : off ? 'offline · sem taxas ainda' : 'sem taxas ainda'}`;
    return;
  }
  let quando = new Date(TESOURO.buscado || '');
  if (isNaN(quando)) quando = /^\d{4}-\d{2}-\d{2}/.test(TESOURO.atualizado || '') ? parseISO(TESOURO.atualizado.slice(0, 10)) : new Date(0);
  const dias = Math.round((parseISO(isoDate(new Date())) - parseISO(isoDate(quando))) / 864e5);
  const hora = quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const txt = dias <= 0 ? `taxas de hoje ${hora}` : dias === 1 ? 'taxas de ontem' : `taxas de ${quando.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
  el.className = 'taxas-tag' + (off ? ' off' : '') + (taxas.buscando ? ' buscando' : '');
  el.innerHTML = `<i class="pt"></i>${off ? 'offline · ' : ''}${txt}`;
  el.title = `CDI, Selic, IPCA e Tesouro Direto${TESOURO.fonte ? ' · ' + TESOURO.fonte : ''}`;
}
// Quanto os investimentos renderam neste mês (CDI/Selic com a taxa de cada dia; o Tesouro fica de fora)
function rendimentoDoMes(posicoes) {
  const ini = parseISO(hojeKey() + '-01'), hoje = new Date();
  let r = 0;
  for (const p of posicoes) {
    if (p.titulos || p.atual == null) continue;
    if (p.impostos && p.impostos.lotes) {
      for (const l of p.impostos.lotes) {
        if (l.rate == null) continue;
        const de = parseISO(l.data) > ini ? parseISO(l.data) : ini;
        r += l.valor - l.valor / fatorEntre(de, hoje, l.rate);
      }
    } else if (p.rend) {
      if (annualRate(p.rend) == null) continue;
      const de = p.saldo && parseISO(p.saldo.data) > ini ? parseISO(p.saldo.data) : ini;
      r += p.atual - p.atual / fatorEntre(de, hoje, p.rend);
    }
  }
  return Math.max(0, Math.round(r * 100) / 100);
}
const TES_TIPOS = {
  selic: { nome: 'Tesouro Selic', sobre: 'Rende a Selic, quase sem oscilar. Bom para reserva de emergência.' },
  prefixado: { nome: 'Prefixado', sobre: 'Taxa fixa: você já sabe quanto recebe no vencimento. Se vender antes, o valor pode variar.' },
  'prefixado-semestral': { nome: 'Prefixado com juros semestrais', sobre: 'Taxa fixa, pagando juros a cada 6 meses.' },
  ipca: { nome: 'IPCA+', sobre: 'Inflação + uma taxa fixa. Protege seu dinheiro da alta dos preços; ideal para longo prazo.' },
  'ipca-semestral': { nome: 'IPCA+ com juros semestrais', sobre: 'Inflação + taxa, pagando juros a cada 6 meses.' },
  renda: { nome: 'Renda+ (aposentadoria)', sobre: 'Junta dinheiro até o ano do título e depois paga uma renda mensal por 20 anos, corrigida pela inflação.' },
  educa: { nome: 'Educa+ (estudos)', sobre: 'Junta dinheiro até o ano do título e depois paga mensalmente por 5 anos, para faculdade/cursos.' },
  igpm: { nome: 'IGP-M+', sobre: 'Corrigido pelo IGP-M + taxa.' },
  outro: { nome: 'Outros', sobre: '' },
};
const pctFmt = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
function taxaTexto(tipo, taxa) {
  if (taxa == null || isNaN(taxa)) return '';
  if (tipo === 'selic') return `Selic + ${pctFmt(taxa)}%`;
  if (['ipca', 'ipca-semestral', 'renda', 'educa'].includes(tipo)) return `IPCA + ${pctFmt(taxa)}%`;
  if (tipo === 'igpm') return `IGP-M + ${pctFmt(taxa)}%`;
  return `${pctFmt(taxa)}% ao ano`;
}
function tipoTitulo(nome) {
  const n = norm(nome);
  if (/renda/.test(n)) return 'renda';
  if (/educa/.test(n)) return 'educa';
  if (/igp/.test(n)) return 'igpm';
  if (/selic/.test(n)) return 'selic';
  if (/ipca/.test(n)) return /semestr/.test(n) ? 'ipca-semestral' : 'ipca';
  if (/pre(fixado)?\b/.test(n)) return /semestr/.test(n) ? 'prefixado-semestral' : 'prefixado';
  return null;
}
const isTesouroCat = id => id === 'tesouro' || /tesouro/.test(norm(catById(id).nome));
const tesouroByName = nome => TESOURO && TESOURO.titulos.find(t => norm(t.nome) === norm(nome || ''));
const titulosAVenda = () => TESOURO ? TESOURO.titulos.filter(t => t.aVenda) : [];
// "tesouro prefixado 2031", "ipca 2035", "renda+ 2065", "selic"
function matchTitulo(text) {
  if (!TESOURO) return null;
  const kind = tipoTitulo(text);
  if (!kind) return null;
  const year = (norm(text).match(/\b(20\d\d)\b/) || [])[1];
  const pool = TESOURO.titulos.filter(t => t.tipo === kind);
  const venda = pool.filter(t => t.aVenda);
  if (year) return pool.find(t => t.nome.includes(year)) || null;
  return venda[0] || pool[0] || null;
}
// Preço de um título = pagamentos futuros descontados pela taxa: (1 + taxa)^(−dias úteis/252).
// Com a taxa e a data da compra, reconstruímos o preço pago (e a quantidade de títulos);
// o valor de hoje é quantidade × preço oficial de venda de hoje (marcação a mercado).
// Dias úteis (calendário dos bancos/B3): sem sábados, domingos e feriados nacionais.
function pascoa(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mes - 1, dia);
}
const _feriados = {};
function feriados(y) {
  if (_feriados[y]) return _feriados[y];
  const fixos = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '12-25'].concat(y >= 2024 ? ['11-20'] : []);
  const p = pascoa(y), out = fixos.map(md => parseISO(`${y}-${md}`));
  for (const n of [-48, -47, -2, 60]) out.push(new Date(y, p.getMonth(), p.getDate() + n));   // Carnaval (seg e ter), Sexta-feira Santa, Corpus Christi
  return (_feriados[y] = out.filter(d => d.getDay() % 6));   // só os que caem em dia de semana
}
// Quantos dias úteis de a (inclusive) até b (exclusive): dinheiro que entrou na segunda e é olhado na quarta rendeu 2 dias.
function diasUteis(a, b) {
  const d0 = new Date(a.getFullYear(), a.getMonth(), a.getDate()), d1 = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  if (d1 <= d0) return 0;
  const total = Math.round((d1 - d0) / 864e5), semanas = Math.floor(total / 7);
  let n = semanas * 5;
  for (let i = semanas * 7; i < total; i++) { const wd = (d0.getDay() + i) % 7; if (wd % 6) n++; }
  for (let y = d0.getFullYear(); y <= d1.getFullYear(); y++) for (const f of feriados(y)) if (f >= d0 && f < d1) n--;
  return n;
}
const duEntre = (a, b) => diasUteis(a, b);
function tesFlows(t) {
  const v = parseISO(t.vencimento), out = [], tp = t.tipo;
  if (tp === 'prefixado-semestral' || tp === 'ipca-semestral' || tp === 'igpm') {
    const c = tp === 'prefixado-semestral' ? Math.sqrt(1.10) - 1 : Math.sqrt(1.06) - 1;   // 10% a.a. ou 6% a.a., pagos a cada 6 meses
    for (let k = 0; k < 120; k++) out.push({ d: new Date(v.getFullYear(), v.getMonth() - 6 * k, v.getDate()), a: c + (k === 0 ? 1 : 0), cupom: c });
  } else if (tp === 'renda' || tp === 'educa') {
    const n = tp === 'renda' ? 240 : 60, y0 = v.getFullYear() - (tp === 'renda' ? 19 : 4);   // renda mensal por 20 / 5 anos
    for (let k = 0; k < n; k++) out.push({ d: new Date(y0, k, 15), a: 1 / n, cupom: 1 / n });
  } else out.push({ d: v, a: 1 });
  return out;
}
const priceFactor = (fl, taxa, from) => fl.reduce((s, f) => f.d > from ? s + f.a * Math.pow(1 + taxa / 100, -duEntre(from, f.d) / 252) : s, 0);
function indexGrowth(tipo, from, to) {          // quanto o valor nominal corrigiu entre as datas
  const m = mercado(), anos = Math.max(0, (to - from) / 864e5) / 365;
  if (tipo.startsWith('prefixado')) return 1;
  if (tipo === 'selic') return m.selicOver != null ? Math.pow(1 + m.selicOver / 100, anos) : null;
  return m.ipca != null ? Math.pow(1 + m.ipca / 100, anos) : null;   // IPCA+, Renda+, Educa+, IGP-M (aprox. pelo IPCA)
}
function puNaData(t, data, taxa) {
  if (!t || !t.puVenda || t.taxaVenda == null || taxa == null || isNaN(taxa)) return null;
  const now = new Date(), d = parseISO(data), fl = tesFlows(t);
  const g = indexGrowth(t.tipo, d, now), ph = priceFactor(fl, t.taxaVenda, now), pc = priceFactor(fl, taxa, d);
  return g && ph && pc ? t.puVenda / g * pc / ph : null;
}
function cuponsDesde(t, data) {                 // juros/renda já pagos entre a compra e hoje, por título
  if (!t || !t.puVenda || t.taxaVenda == null) return 0;
  const now = new Date(), d = parseISO(data), fl = tesFlows(t), ph = priceFactor(fl, t.taxaVenda, now);
  if (!ph) return 0;
  const nominalHoje = t.puVenda / ph;
  return fl.filter(f => f.cupom && f.d > d && f.d <= now).reduce((s, f) => s + f.cupom, 0) * nominalHoje;
}
// quantos títulos um lançamento representa
const cotasFmt = q => `${q.toLocaleString('pt-BR', { maximumFractionDigits: q < 10 ? 2 : 1 })} ${Math.abs(q - 1) < 0.005 ? 'cota' : 'cotas'}`;
function qtdOf(g, t) {
  if (g.cotas) return g.cotas;                                      // cotas informadas
  if (g.pu) return g.valor / g.pu;                                  // preço pago informado
  if (g.qtd) return g.qtd;                                          // comprado hoje, preço oficial do dia
  const taxa = g.resgate ? (t && t.taxaVenda) : g.taxa;
  const pu = puNaData(t, g.data, taxa);
  return pu ? g.valor / pu : null;
}

// Posição por título dentro do Tesouro. Se toda compra/venda guardou a quantidade
// (valor ÷ preço do dia), o valor de hoje é estimado pelo preço de venda atual.
function tesouroHoldings(items) {
  const m = {};
  for (const g of items) {
    const k = g.titulo || 'Título não informado';
    const h = m[k] || (m[k] = { nome: k, aportado: 0, qtd: 0, qtdOk: true, tw: 0, w: 0, cupons: 0, semTaxa: null });
    const t = tesouroByName(g.titulo);
    h.aportado += signed(g);
    const q = qtdOf(g, t);
    if (q == null) { h.qtdOk = false; if (!g.resgate && g.taxa == null && !g.pu && !h.semTaxa) h.semTaxa = g.id; }
    else { h.qtd += g.resgate ? -q : q; if (!g.resgate) h.cupons += q * cuponsDesde(t, g.data); }
    if (!g.resgate && g.taxa != null) { h.tw += g.taxa * g.valor; h.w += g.valor; }
  }
  return Object.values(m).map(h => {
    const t = tesouroByName(h.nome);
    const estimado = h.qtdOk && t && t.puVenda ? Math.round((Math.max(0, h.qtd) * t.puVenda + h.cupons) * 100) / 100 : null;
    return { ...h, aportado: Math.round(h.aportado * 100) / 100, taxa: h.w ? h.tw / h.w : null, tipo: (t && t.tipo) || tipoTitulo(h.nome), t, estimado };
  }).filter(h => h.qtdOk ? (h.estimado != null ? h.estimado >= 0.01 : h.qtd > 1e-6) : h.aportado > 0.004);
}
const holdingValue = h => Math.max(0, h.estimado ?? h.aportado);

// ── Rentabilidade dos investimentos (exceto Tesouro, que usa o preço oficial)
const REND_TIPOS = {
  cdi: { nome: '% do CDI', curto: 'do CDI', pct: 100, label: 'Quantos % do CDI?', ex: 'Caixinha e CDB costumam render 100% a 120% do CDI' },
  selic: { nome: '% da Selic', curto: 'da Selic', pct: 100, label: 'Quantos % da Selic?', ex: '' },
  pre: { nome: 'Prefixado (% ao ano)', curto: 'ao ano', pct: 12, label: 'Taxa ao ano (%)', ex: 'Ex.: CDB prefixado de 13% ao ano' },
  ipca: { nome: 'IPCA + %', curto: '', pct: 6, label: 'IPCA + quantos %?', ex: 'Ex.: CDB IPCA + 6%' },
  poupanca: { nome: 'Poupança', curto: '', pct: 100, label: '', ex: 'Rende 0,5% ao mês + TR quando a Selic está acima de 8,5%; senão, 70% da Selic' },
  nenhum: { nome: 'Não calcular (ações, cripto…)', curto: '', pct: 0, label: '', ex: 'Renda variável: use Saldo para informar quanto tem' },
};
const DEFAULT_REND = { caixinha: { ind: 'cdi', pct: 100 }, reserva: { ind: 'poupanca', pct: 100, isento: true } };
function catRend(catId) {
  const r = (state.rend && state.rend[catId]) || DEFAULT_REND[catId];
  return r ? { isento: false, ...r } : { ind: 'nenhum', pct: 0 };
}
function mercado() {
  const m = TESOURO || {};
  const selic = m.selic ? m.selic.valor : null;
  const selicOver = m.selicOver ? m.selicOver.valor : selic != null ? selic - 0.1 : null;
  const cdi = m.cdi ? m.cdi.valor : selicOver;
  return { selic, selicOver, cdi, ipca: m.ipca12m ? m.ipca12m.valor : null };
}
// taxa anual (%) que o investimento rende hoje; null = não dá para calcular
function annualRate(r) {
  if (!r) return null;
  const m = mercado();
  switch (r.ind) {
    case 'cdi': return m.cdi != null ? m.cdi * r.pct / 100 : null;
    case 'selic': return m.selicOver != null ? m.selicOver * r.pct / 100 : null;
    case 'pre': return r.pct;
    case 'ipca': return m.ipca != null ? ((1 + m.ipca / 100) * (1 + r.pct / 100) - 1) * 100 : null;
    case 'poupanca': return m.selic == null ? null : m.selic > 8.5 ? (Math.pow(1.005, 12) - 1) * 100 : m.selic * 0.7;
    default: return null;
  }
}
function rendTexto(r, comTaxa = true) {
  if (!r || r.ind === 'nenhum') return '';
  const t = annualRate(r);
  const base = r.ind === 'cdi' || r.ind === 'selic' ? `${pctFmt(r.pct).replace(/,00$/, '')}% ${REND_TIPOS[r.ind].curto}`
    : r.ind === 'pre' ? `${pctFmt(r.pct)}% ao ano` : r.ind === 'ipca' ? `IPCA + ${pctFmt(r.pct)}%` : 'Poupança';
  return base + (comTaxa && t != null && r.ind !== 'pre' ? ` (≈ ${pctFmt(Math.round(t * 100) / 100)}% ao ano)` : '');
}
const daysSince = iso => Math.max(0, Math.round((Date.now() - parseISO(iso).getTime()) / 864e5));
// Rende por dia útil, como os bancos. Para CDI e Selic, cada dia rende a taxa daquele dia
// (historico.json, do Banco Central) × o percentual do investimento; os dias que ainda não estão
// no histórico (os mais recentes, ou antes dele) usam a taxa de hoje. Os demais rendem a taxa
// ao ano em base 252. `taxa` pode ser um número (% ao ano) ou o rendimento ({ind, pct}).
const _hist = {};
function histSerie(ind, pct) {
  const s = HISTORICO && HISTORICO[ind];
  if (!s || !Array.isArray(s.dias) || !s.dias.length || s.dias.length !== (s.taxas || []).length) return null;
  const k = ind + ':' + pct;
  if (_hist[k]) return _hist[k];
  const i0 = parseISO(HISTORICO.inicio);
  const t = s.dias.map(d => new Date(i0.getFullYear(), i0.getMonth(), i0.getDate() + d).getTime());
  const acum = new Float64Array(t.length + 1);   // soma dos log(1 + taxa do dia × percentual)
  for (let i = 0; i < t.length; i++) acum[i + 1] = acum[i] + Math.log(1 + s.taxas[i] / 100 * pct / 100);
  const u = new Date(t[t.length - 1]);
  return (_hist[k] = { t, acum, ini: t[0], fim: new Date(u.getFullYear(), u.getMonth(), u.getDate() + 1).getTime() });
}
const _antes = (t, x) => { let lo = 0, hi = t.length; while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] < x) lo = m + 1; else hi = m; } return lo; };
const _dia = d => { const x = typeof d === 'string' ? parseISO(d) : d; return new Date(x.getFullYear(), x.getMonth(), x.getDate()); };
function fatorEntre(a, b, taxa) {
  if (taxa == null) return 1;
  const A = _dia(a), B = _dia(b);
  if (B <= A) return 1;
  if (typeof taxa === 'number') return Math.pow(1 + taxa / 100, diasUteis(A, B) / 252);
  const r = taxa, m = mercado(), indice = r.ind === 'cdi' || r.ind === 'selic';
  let porDia = null;   // quanto rende um dia útil fora do histórico
  if (indice) { const base = r.ind === 'cdi' ? m.cdi : m.selicOver; if (base != null) porDia = (Math.pow(1 + base / 100, 1 / 252) - 1) * r.pct / 100; }
  else { const an = annualRate(r); if (an != null) porDia = Math.pow(1 + an / 100, 1 / 252) - 1; }
  const fora = (x, y) => (y > x && porDia != null ? Math.pow(1 + porDia, diasUteis(new Date(x), new Date(y))) : 1);
  const h = indice ? histSerie(r.ind, r.pct) : null;
  if (!h) return fora(+A, +B);
  let f = 1;
  if (+A < h.ini) f *= fora(+A, Math.min(+B, h.ini));          // antes do histórico
  if (+B > h.fim) f *= fora(Math.max(+A, h.fim), +B);          // dias que o Banco Central ainda não publicou
  const x = Math.max(+A, h.ini), y = Math.min(+B, h.fim);
  if (y > x) f *= Math.exp(h.acum[_antes(h.t, y)] - h.acum[_antes(h.t, x)]);
  return f;
}
const grow = (iso, taxa) => fatorEntre(iso, new Date(), taxa);
// IR regressivo sobre o lucro (CDB, caixinha…): até 180 dias 22,5%; até 360, 20%; até 720, 17,5%; depois 15%
const aliquotaIR = d => d <= 180 ? 0.225 : d <= 360 ? 0.20 : d <= 720 ? 0.175 : 0.15;
const isentoIR = (r, c) => !!(r && (r.isento || r.ind === 'poupanca')) || /\b(lci|lca|poupanca)\b/.test(norm(c.nome));
// IOF sobre o rendimento de quem tira antes de 30 dias (tabela regressiva da Receita: dia 1 = 96% … dia 30 = 0%)
const TABELA_IOF = [96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16, 13, 10, 6, 3, 0];
const aliquotaIOF = d => d >= 30 ? 0 : TABELA_IOF[Math.max(0, d - 1)] / 100;
const diasEntre = (a, b) => Math.max(0, Math.round((parseISO(b) - parseISO(a)) / 864e5));
// Cada depósito é um "lote" com o seu próprio relógio (IOF e IR contam a partir dele).
// Um resgate tira primeiro dos depósitos mais antigos; os que sobram continuam com o tempo que já tinham.
function lotesRenda(flows, rateOf, isento) {
  const ord = [...flows].sort((a, b) => a.data.localeCompare(b.data) || (a.criado || 0) - (b.criado || 0));
  const lotes = [];
  for (const g of ord) {
    if (!g.resgate) { lotes.push({ data: g.data, principal: g.valor, rate: rateOf(g) }); continue; }
    let resta = g.valor;
    for (const l of lotes) {
      if (resta <= 0.001) break;
      if (l.principal <= 0.001) continue;
      const f = fatorEntre(l.data, g.data, l.rate);
      const tira = Math.min(resta, l.principal * f);
      l.principal -= tira / f;
      resta -= tira;
    }
  }
  const hoje = isoDate(new Date());
  let bruto = 0, principal = 0, iof = 0, ir = 0, emIOF = 0;
  const vivos = [];
  for (const l of lotes) {
    if (l.principal <= 0.005) continue;
    const v = l.principal * fatorEntre(l.data, hoje, l.rate);
    const ganho = Math.max(0, v - l.principal), d = daysSince(l.data);
    const i = isento ? 0 : ganho * aliquotaIOF(d);
    const r = isento ? 0 : (ganho - i) * aliquotaIR(d);
    bruto += v; principal += l.principal; iof += i; ir += r;
    if (i > 0) emIOF += v;
    vivos.push({ ...l, valor: v, dias: d, aliqIR: isento ? 0 : aliquotaIR(d) });
  }
  const r2 = x => Math.round(x * 100) / 100;
  return { bruto: r2(bruto), principal: r2(principal), iof: r2(iof), ir: r2(ir), liquido: r2(bruto - iof - ir), emIOF: r2(emIOF), lotes: vivos };
}
// Texto da faixa do IR de acordo com quantos dias o dinheiro está aplicado
const faixaIR = d => d <= 180 ? '22,5% (até 6 meses)' : d <= 360 ? '20% (6 meses a 1 ano)' : d <= 720 ? '17,5% (1 a 2 anos)' : '15% (mais de 2 anos)';

// ── Investimentos
// Patrimônio por destino: aportado (aportes − resgates) e, se você informou, o saldo atual
// (saldo informado + movimentações depois dele) → rendimento.
function investPositions() {
  const all = state.gastos.filter(g => tipoOf(g) === 'invest');
  const out = [];
  for (const c of sortedCats('invest')) {
    const items = all.filter(g => g.cat === c.id);
    if (c.carteira) {
      const cp = posicaoCarteira(c.id);
      out.push({ c, aportado: Math.round(cp.custo * 100) / 100, atual: cp.valor != null ? Math.round(cp.valor * 100) / 100 : null, saldo: null, n: items.length, titulos: null, estimado: cp.valor != null, liquido: null, rend: null, impostos: null, carteira: cp });
      continue;
    }
    const saldo = state.saldos && state.saldos[c.id];
    if (!items.length && !saldo && !c.caixinha && !c.reserva) continue;
    const aportado = sumSigned(items);
    let atual = saldo ? Math.round((saldo.valor + sumSigned(items.filter(g => g.criado > saldo.ts))) * 100) / 100 : null;
    let titulos = null, estimado = false, liquido = null, rend = null, impostos = null;
    if (!isTesouroCat(c.id)) {
      // Estima o valor de hoje: cada aporte/resgate rende desde a sua data (CDI/Selic com a taxa de cada dia).
      rend = catRend(c.id);
      const flows = saldo ? items.filter(g => g.criado > saldo.ts) : items;
      const rateOf = g => { const r = g.rend || rend; return annualRate(r) != null ? r : null; };
      if (!saldo && flows.some(g => rateOf(g) != null)) {
        impostos = lotesRenda(flows, rateOf, isentoIR(rend, c));
        atual = impostos.bruto; estimado = true;
        if (impostos.iof + impostos.ir > 0.004) liquido = impostos.liquido;
      } else if ((saldo && annualRate(rend) != null) || flows.some(g => rateOf(g) != null)) {
        let v = saldo ? saldo.valor * grow(saldo.data, annualRate(rend) != null ? rend : null) : 0, gross = 0, ir = 0;
        for (const g of flows) {
          const f = grow(g.data, rateOf(g));
          v += signed(g) * f;
          if (!g.resgate) { gross += g.valor * f; ir += g.valor * (f - 1) * aliquotaIR(daysSince(g.data)); }
        }
        atual = Math.round(v * 100) / 100; estimado = true;
        if (!isentoIR(rend, c) && gross > 0 && !saldo) liquido = Math.round((v - ir * Math.max(0, v) / gross) * 100) / 100;
      }
    }
    if (isTesouroCat(c.id)) {
      titulos = tesouroHoldings(items);
      if (!saldo && titulos.length && titulos.every(h => h.estimado != null)) {
        atual = Math.round(titulos.reduce((a, h) => a + h.estimado, 0) * 100) / 100; estimado = true;
      }
    }
    out.push({ c, aportado, atual, saldo, n: items.length, titulos, estimado, liquido, rend, impostos });
  }
  return ordenarInvest(out);
}
// ordem escolhida pela pessoa (Organizar); o que não está na lista fica no fim, na ordem de antes
function ordenarInvest(lista) {
  const ord = state.ordemInvest || [];
  const pos = id => { const i = ord.indexOf(id); return i < 0 ? 1e6 : i; };
  return lista.map((p, i) => [p, i]).sort((a, b) => pos(a[0].c.id) - pos(b[0].c.id) || a[1] - b[1]).map(x => x[0]);
}
function moverInvest(id, dir) {
  const ids = investPositions().map(p => p.c.id);
  const i = ids.indexOf(id), j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  state.ordemInvest = ids;
  save(); renderInvest();
  const b = document.querySelector(`#invPos .pos[data-id="${id}"] [data-ord="${dir}"]`) || document.querySelector(`#invPos .pos[data-id="${id}"] [data-ord]:not([disabled])`);
  if (b) b.focus();
}
// "+": nova caixinha ou nova carteira de ações
function openNovoInvest() {
  openSheet(`<h3>${ic('mais')}Novo</h3>
    <div class="escolhas">
      <button type="button" class="escolha" data-novo="caixinha"><span class="escolha-ic">${ic('alvo')}</span><span>Caixinha<small>Separar dinheiro para um objetivo. Rende como a sua caixinha principal.</small></span></button>
      <button type="button" class="escolha" data-novo="carteira"><span class="escolha-ic">${ic('analise')}</span><span>Carteira de ações e cripto<small>Ações, FIIs e ETFs da B3 e criptomoedas, com cotação e proventos.</small></span></button>
    </div>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button></div></div>`, () => {});
  $$('#sheetForm [data-novo]').forEach(b => b.onclick = () => { $('#sheet').close(); setTimeout(() => b.dataset.novo === 'caixinha' ? openCaixinha(null) : openCarteira(), 250); });
}
// Mais opções de um investimento (deixa o card só com o essencial)
function openOpcoesInvest(id) {
  const c = catById(id), p = investPositions().find(x => x.c.id === id) || {};
  const tem = Math.max(0, p.atual ?? p.aportado ?? 0);
  const op = (acao, icone, t, sub, cls = '') => `<button type="button" class="escolha ${cls}" data-op-inv="${acao}"><span class="escolha-ic">${ic(icone)}</span><span>${t}${sub ? `<small>${sub}</small>` : ''}</span></button>`;
  openSheet(`<h3>${badge(c, 'xs')} ${escapeHtml(c.nome)}</h3>
    <div class="escolhas">
      ${op('saldo', 'atualizar', 'Informar saldo de hoje', 'O rendimento passa a contar dele')}
      ${!isTesouroCat(id) ? op('jatinha', 'mais', 'Já tinha dinheiro aqui', 'Sem precisar da data') : ''}
      ${tem && !isTesouroCat(id) ? op('mover', 'mover', 'Mover para outra caixinha', '') : ''}
      ${p.rend ? op('rend', 'investir', 'Quanto rende', escapeHtml(rendTexto(p.rend, false))) : ''}
      ${c.caixinha ? op('editar', 'editar', 'Nome, emoji e objetivo', '') : ''}
      ${op('excluir', 'lixo', 'Excluir', p.n ? `Apaga também ${p.n} movimentaç${p.n === 1 ? 'ão' : 'ões'} (dá para desfazer).` : '', 'perigo')}
    </div>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Fechar</button></div></div>`, () => {});
  const acoes = { saldo: () => openSaldo(id), jatinha: () => openMove(id, false, null, true), mover: () => openMover(id), rend: () => openRend(id), editar: () => openCaixinha(id), excluir: () => excluirInvest(id) };
  $$('#sheetForm [data-op-inv]').forEach(b => b.onclick = () => { $('#sheet').close(); setTimeout(acoes[b.dataset.opInv], 250); });
}
// Apaga um investimento (caixinha, caixinha do cartão, reserva…) e as movimentações dele, com desfazer
function excluirInvest(id) {
  const c = catById(id);
  const itens = state.gastos.filter(g => g.cat === id);
  if (itens.length && !confirm(`Excluir ${c.nome} e ${itens.length} movimentaç${itens.length === 1 ? 'ão' : 'ões'}?`)) return;
  const antes = { cats: state.categorias.slice(), gastos: state.gastos.slice(), saldo: state.saldos && state.saldos[id], rend: state.rend && state.rend[id], cartoes: JSON.stringify({ c: state.cartao || null, x: state.cartoesExtra || null }), removidas: (state.removidas || []).slice() };
  state.categorias = state.categorias.filter(x => x.id !== id);
  state.gastos = state.gastos.filter(g => g.cat !== id);
  if (state.saldos) delete state.saldos[id];
  if (state.rend) delete state.rend[id];
  for (const cc of cartoes()) if (cc.reserva === id) { delete cc.reserva; cc.auto = false; }
  if (DEFAULT_CATEGORIES.some(x => x.id === id)) state.removidas = [...new Set([...(state.removidas || []), id])];
  save(); render();
  toast(`${c.nome} excluída`, 'desfazer', () => {
    state.categorias = antes.cats; state.gastos = antes.gastos; state.removidas = antes.removidas;
    if (antes.saldo) (state.saldos = state.saldos || {})[id] = antes.saldo;
    if (antes.rend) (state.rend = state.rend || {})[id] = antes.rend;
    const cs = JSON.parse(antes.cartoes);
    if (cs.c) state.cartao = cs.c;
    if (cs.x) state.cartoesExtra = cs.x;
    save(); render();
  }, 'lixo');
}
function renderInvest() {
  const pos = investPositions();
  const posInv = pos.filter(p => !p.c.reserva);
  const total = posInv.reduce((a, p) => a + (p.atual ?? p.aportado), 0);
  const aportado = posInv.reduce((a, p) => a + p.aportado, 0);
  const comSaldo = posInv.filter(p => p.atual != null);
  const reservaPos = pos.find(p => p.c.reserva);
  const guardadoFatura = reservaPos ? Math.max(0, reservaPos.atual ?? reservaPos.aportado) : 0;
  const rend = comSaldo.reduce((a, p) => a + p.atual - p.aportado, 0);
  const baseRend = comSaldo.reduce((a, p) => a + p.aportado, 0);
  animarValor($('#invTotal'), Math.max(0, total));
  const rMes = rendimentoDoMes(posInv);
  $('#invSub').innerHTML = !pos.length ? '<span>Nenhum investimento ainda.</span>' : comSaldo.length
    ? `<span class="sensivel">${money(aportado)} aplicados</span><span class="variacao ${rend >= 0 ? 'caiu' : 'subiu'} dep-taxa">${ic(rend >= 0 ? 'saida' : 'entrada', 'ic-sm')}${rend >= 0 ? '+' : '−'}<span class="sensivel">${money(Math.abs(rend))}</span>${baseRend > 0 ? ` · ${Math.abs(rend / baseRend * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : ''}</span>${rMes > 0.004 ? `<span class="dep-taxa">≈ <b class="sensivel">+${money(rMes)}</b> este mês</span>` : ''}`
    : `<span class="sensivel">${money(aportado)} aplicados</span>`;
  if (guardadoFatura > 0) $('#invSub').innerHTML += `<span class="muted">+ <span class="sensivel">${money(guardadoFatura)}</span> guardados para a fatura do cartão</span>`;
  renderTaxasTag();

  const mes = ofType(ui.month, 'invest');
  const keys = [...Array(6)].map((_, i) => shiftMonth(ui.month, i - 5));
  const aportes = keys.map(aportesDoMes);
  const mediaAporte = aportes.reduce((a, b) => a + b, 0) / 6;
  renderMetaInvest(aportes[5], mediaAporte);

  $('#invPos').innerHTML = pos.length ? pos.map(p => {
    const tem = Math.max(0, p.atual ?? p.aportado);
    const r = p.atual != null ? p.atual - p.aportado : null;
    const det = [`${money(Math.max(0, p.aportado))} colocados`];
    if (r != null) det.push(`<span class="${r >= 0 ? 'delta-down' : 'delta-up'}">${r >= 0 ? 'rendeu +' : (p.estimado ? 'por enquanto −' : 'perdeu −')}${money(Math.abs(r))}</span>`);
    if (p.estimado) det.push(p.titulos ? 'valor se vendesse hoje' : 'estimado');
    const rendLine = p.rend ? `<button type="button" class="rend-line" data-act="rend"><span>${p.rend.ind === 'nenhum' ? `${ic('analise', 'ic-sm')} Renda variável: toque para dizer quanto rende, ou use Saldo` : `${ic('investir', 'ic-sm')} Rende <b>${escapeHtml(rendTexto(p.rend))}</b>${isentoIR(p.rend, p.c) ? ' · isento de IR' : ''}`}</span>${ic('editar', 'ic-sm')}</button>${impostosHtml(p)}` : '';
    const subs = p.titulos && p.titulos.length ? `<ul class="tes-holds">${p.titulos.map(h => {
      const val = h.estimado != null ? h.estimado - h.aportado : null;
      const hoje = h.t && h.t.taxaVenda != null ? h.t.taxaVenda : null;
      const tc = h.t && h.t.taxaCompra != null ? h.t.taxaCompra : null;
      const linha1 = [h.taxa != null ? `você comprou a ${taxaTexto(h.tipo, h.taxa)}` : '', hoje != null ? `hoje: ${tc != null ? `${taxaTexto(h.tipo, tc)} para comprar · ` : ''}${taxaTexto(h.tipo, hoje)} para vender` : ''].filter(Boolean).join('<br>');
      const linha2 = [h.qtdOk && h.qtd > 1e-6 ? cotasFmt(h.qtd) : '', `${money(Math.max(0, h.aportado))} colocados`, val != null ? `<span class="${val >= 0 ? 'delta-down' : 'delta-up'}">${val >= 0 ? 'valorizou +' : 'desvalorizou −'}${money(Math.abs(val))}${h.aportado > 0 ? ` (${val >= 0 ? '+' : '−'}${pctFmt(Math.round(Math.abs(val / h.aportado) * 1000) / 10)}%)` : ''}</span>` : ''].filter(Boolean).join(' · ');
      const falta = h.semTaxa ? `<button type="button" class="link small-link" data-lot="${h.semTaxa}">informe a taxa da compra para ver a valorização</button>` : '';
      return `<li><span>${escapeHtml(h.nome.replace(/^Tesouro /, ''))}<small>${linha1}</small><small>${linha2}</small>${falta}</span><b class="num">${money(holdingValue(h))}</b></li>`;
    }).join('')}</ul>${p.estimado && r != null && r < 0 && Math.abs(r) <= p.aportado * 0.03 ? '<p class="muted small" style="margin:6px 0 0">Logo depois de comprar o valor fica um pouco abaixo: o Tesouro paga um pouco menos na venda do que cobra na compra. Com o tempo, os juros cobrem essa diferença.</p>' : ''}${p.titulos.some(h => h.estimado != null && h.taxa != null) ? '<p class="muted small" style="margin:6px 0 0">Valor se vendesse hoje (usa a taxa <b>para vender</b>, que é um pouco maior que a de compra). Quando a taxa de hoje está <b>abaixo</b> da que você pegou, o título valoriza; <b>acima</b>, desvaloriza — mas no vencimento você recebe a taxa combinada.</p>' : ''}` : '';
    const obj = +p.c.objetivo > 0 ? tem / p.c.objetivo : null;
    if (p.carteira) {
      const cp = p.carteira, rr = cp.resultado;
      return `<div class="pos carteira ${tem || cp.abertas.length ? '' : 'zero'}" data-id="${p.c.id}">
      <button type="button" class="pos-top" aria-expanded="false">${badge(p.c)}<span class="pos-name">${escapeHtml(p.c.nome)}<small>${rr != null && cp.custo > 0 ? `<span class="${rr >= 0 ? 'delta-down' : 'delta-up'} sensivel">${rr >= 0 ? '+' : '−'}${money(Math.abs(rr))}</span> · ${pctTxt(rr / cp.custo * 100)} · ` : ''}${cp.abertas.length} ativo${cp.abertas.length === 1 ? '' : 's'}${cp.recebido > 0 ? ` · <span class="sensivel">${money(cp.recebido)}</span> em proventos` : ''}</small></span><span class="pos-val num">${moneyHtml(Math.max(0, p.atual ?? p.aportado), { compacto: true })}</span><span class="pos-seta">${ic('baixo', 'ic-sm')}</span></button>
      <div class="pos-det">${carteiraHtml(p)}</div></div>`;
    }
    return `<div class="pos ${tem ? '' : 'zero'}" data-id="${p.c.id}">
      <button type="button" class="pos-top" aria-expanded="false">${badge(p.c)}<span class="pos-name">${escapeHtml(p.c.nome)}${p.c.reserva ? '<small class="tag-reserva">para pagar a fatura · não conta como investimento</small>' : ''}<small>${r != null ? `<span class="${r >= 0 ? 'delta-down' : 'delta-up'} sensivel">${r >= 0 ? '+' : '−'}${money(Math.abs(r))}</span> · ` : ''}${obj != null ? `<span class="sensivel">meta ${money(p.c.objetivo)}</span>` : p.rend && p.rend.ind !== 'nenhum' ? escapeHtml(rendTexto(p.rend, false)) : p.titulos ? `${p.titulos.length} título${p.titulos.length > 1 ? 's' : ''}` : 'toque para ver'}</small></span><span class="pos-val num ${p.estimado ? 'dep-taxa' : ''}">${tem ? moneyHtml(tem, { compacto: true }) : (p.c.caixinha || p.c.reserva) && !p.n ? moneyHtml(0, { compacto: true }) : 'zerado'}</span>${obj != null ? anel(obj) : `<span class="pos-seta">${ic('baixo', 'ic-sm')}</span>`}</button>
      <div class="pos-det">${p.c.reserva ? '<p class="muted small pos-resumo">Dinheiro guardado para pagar a fatura do cartão. Não conta como investimento.</p>' : ''}${obj != null ? `<p class="small pos-resumo"><b class="sensivel">${money(tem)}</b> de <span class="sensivel">${money(p.c.objetivo)}</span> · faltam <span class="sensivel">${money(Math.max(0, p.c.objetivo - tem))}</span></p>` : ''}<p class="muted small pos-resumo">${det.join(' · ')}</p>${rendLine}${subs}
      <div class="pos-actions">
        <button type="button" class="btn small" data-act="add">${ic('mais', 'ic-sm')}Colocar</button>
        <button type="button" class="btn small" data-act="take" ${tem ? '' : 'disabled'}>${ic('menos', 'ic-sm')}Tirar</button>
        <button type="button" class="btn small ghost btn-mais" data-act="mais" aria-label="Mais opções: saldo, já tinha, mover, excluir">${ic('mais-op', 'ic-sm')}</button>
      </div></div>
    </div>`;
  }).join('') : vazio('investir', 'Você ainda não tem nada investido.<br>Toque em <b>Investir</b> acima, ou digite na tela de início:<br><b>guardei 100 na caixinha</b> · <b>investi 200 no tesouro</b>');
  $('#invPos').classList.toggle('organizando', !!ui.organizando);
  $('#organizarInv').setAttribute('aria-pressed', String(!!ui.organizando));
  $('#organizarInv').classList.toggle('sel', !!ui.organizando);
  if (ui.organizando) {
    const n = $$('#invPos .pos').length;
    $$('#invPos .pos').forEach((el, i) => {
      const id = el.dataset.id;
      el.classList.remove('aberto');
      const top = $('.pos-top', el);
      top.disabled = true; top.removeAttribute('aria-expanded');
      el.insertAdjacentHTML('beforeend', `<div class="ord-btns"><button type="button" class="btn-ic" data-ord="-1" aria-label="Subir ${escapeHtml(catById(id).nome)}" ${i ? '' : 'disabled'}>${ic('baixo', 'cima')}</button><button type="button" class="btn-ic" data-ord="1" aria-label="Descer ${escapeHtml(catById(id).nome)}" ${i < n - 1 ? '' : 'disabled'}>${ic('baixo')}</button></div>`);
      $$('[data-ord]', el).forEach(b => b.onclick = () => moverInvest(id, +b.dataset.ord));
    });
    if (!$('#ordPronto')) $('#invPos').insertAdjacentHTML('afterend', `<button type="button" class="btn solid ord-pronto" id="ordPronto">${ic('ok', 'ic-sm')}Pronto</button>`);
    $('#ordPronto').onclick = () => { ui.organizando = false; renderInvest(); };
  } else if ($('#ordPronto')) $('#ordPronto').remove();
  if (!ui.organizando) $$('#invPos .pos').forEach(el => {
    const id = el.dataset.id;
    if (ui.posAberta && ui.posAberta[id]) { el.classList.add('aberto'); $('.pos-top', el).setAttribute('aria-expanded', 'true'); }
    $('.pos-top', el).onclick = () => {
      const aberto = el.classList.toggle('aberto');
      $('.pos-top', el).setAttribute('aria-expanded', String(aberto));
      ui.posAberta = ui.posAberta || {}; ui.posAberta[id] = aberto;
    };
    if (el.classList.contains('carteira')) { bindCarteira(el, id); return; }
    $('[data-act=add]', el).onclick = () => openMove(id, false);
    $('[data-act=take]', el).onclick = () => openMove(id, true);
    $('[data-act=mais]', el).onclick = () => openOpcoesInvest(id);
    const rl = $('[data-act=rend]', el); if (rl) rl.onclick = () => openRend(id);
    $$('[data-lot]', el).forEach(b => b.onclick = () => openExpense(b.dataset.lot));
  });

  renderTesouroHoje();

  const meta = +state.metaInvest || 0;
  $('#invChart').innerHTML = aportes.some(v => v) ? lineChart(aportes, keys.map(k => monthName(k, true)), keys.map((k, i) => [`investido em ${monthName(k)}${meta ? (aportes[i] >= meta ? ' · bateu a meta' : ` · faltaram ${money(meta - aportes[i])} para a meta`) : ''}`, aportes[i]]), { width: $('#invChart').clientWidth, highlight: 5, valueLabels: true, cor: 's3', ref: meta ? { valor: meta, texto: `meta ${money(meta)}` } : null, titulo: 'Quanto você investiu por mês' }) : vazio('investir', 'Quando você investir, cada mês aparece aqui.');
  bindTips();

  const recent = state.gastos.filter(g => tipoOf(g) === 'invest').sort((a, b) => b.data.localeCompare(a.data) || b.criado - a.criado).slice(0, 5);
  anexarTabela($('#invChart'), aportes.some(v => v) ? tabelaAlt('Investido por mês', ['Mês', 'Investido'], keys.map((k, i) => [monthName(k), aportes[i]])) : '');
  $('#invList').innerHTML = recent.length ? recent.map(txRow).join('') : vazioLi('repetir', 'Nenhuma movimentação ainda.');
  bindTx($('#invList'));
}
// ───────────────────────── Caixinhas e cartão de crédito ─────────────────────────
// Reserva do cartão (dinheiro guardado para pagar a fatura) e transferências entre caixinhas
// não contam como "investiu" no balanço: a compra no crédito já contou como gasto.
const contaComoInvest = g => !g.transf && !g.jaTinha && !catById(g.cat).reserva;
const aportesDoMes = k => sum(ofType(k, 'invest').filter(g => !g.resgate && contaComoInvest(g)));

// lançamento feito pelo próprio app (não ensina a categorização com ele)
function lancarInterno({ desc, valor, data, cat, resgate = false, ...extra }) {
  const g = { id: uid(), desc, valor: Math.round(valor * 100) / 100, data, cat, metodo: '', criado: Date.now(), ...extra };
  if (resgate) g.resgate = true;
  state.gastos.push(g);
  return g;
}
function saldoDe(catId) {
  const p = investPositions().find(x => x.c.id === catId);
  return p ? Math.max(0, Math.round((p.atual ?? p.aportado) * 100) / 100) : 0;
}

// Nova caixinha (ou editar): rende igual à caixinha principal, só separa o dinheiro; objetivo opcional.
function openCaixinha(id) {
  const c = id ? catById(id) : { nome: '', emoji: '🎯', objetivo: '' };
  const nomeCurto = id ? c.nome.replace(/^Caixinha\s+/i, '') : '';
  openSheet(`<h3>${id ? ic('editar') + 'Editar caixinha' : ic('mais') + 'Nova caixinha'}</h3>
    <p class="muted small">Rende igual à sua caixinha principal (${escapeHtml(rendTexto(catRend('caixinha'), false))}), só separa o dinheiro para cada coisa.</p>
    <div class="field-row"><div class="field" style="flex:0 0 70px"><label>Emoji</label><input name="emoji" value="${escapeHtml(c.emoji)}" maxlength="4" style="text-align:center;font-size:20px"></div>
    <div class="field"><label>Para quê?</label><input name="nome" value="${escapeHtml(nomeCurto)}" placeholder="ex.: Viagem, Celular, Presente" required></div></div>
    <div class="field"><label>Objetivo (R$, opcional)</label><input name="objetivo" inputmode="decimal" value="${+c.objetivo ? String(c.objetivo).replace('.', ',') : ''}" placeholder="ex.: 1000"></div>
    ${id ? '' : `<div class="field"><label>Quanto já tem nela (R$, opcional)</label><input name="jaTem" inputmode="decimal" placeholder="ex.: 500 — rende a partir de hoje"></div>`}
    <div class="sheet-actions">${id ? '<button class="btn danger" value="delete" formnovalidate>Excluir</button>' : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') { setTimeout(() => excluirInvest(id), 250); return; }
      const jaTxt = String(fd.get('jaTem') || '').trim(), jaTem = jaTxt ? parseAmount(jaTxt) : null;
      if (jaTxt && !(jaTem > 0)) { toast('Valor inválido'); return false; }
      const nome = String(fd.get('nome')).trim();
      if (!nome) { toast('Dê um nome para a caixinha'); return false; }
      const objTxt = String(fd.get('objetivo') || '').trim();
      const objetivo = objTxt ? parseAmount(objTxt) : null;
      if (objTxt && objetivo == null) { toast('Objetivo inválido'); return false; }
      const n = norm(nome);
      const dados = { nome: `Caixinha ${nome}`, emoji: String(fd.get('emoji')).trim() || '🎯', objetivo: objetivo || null, palavras: [`caixinha ${n}`, `caixinha da ${n}`, `caixinha do ${n}`, `caixinha de ${n}`, n] };
      if (id) Object.assign(state.categorias.find(x => x.id === id), dados);
      else {
        const novo = { id: 'cx-' + uid(), tipo: 'invest', caixinha: true, ...dados };
        state.categorias.push(novo);
        state.rend = state.rend || {};
        state.rend[novo.id] = { ...catRend('caixinha') };
        ui.posAberta = ui.posAberta || {}; ui.posAberta[novo.id] = true;
        if (jaTem > 0) lancarInterno({ desc: `Já tinha em Caixinha ${nome}`, valor: jaTem, data: isoDate(new Date()), cat: novo.id, jaTinha: true });
        id = null; setTimeout(() => { const el = document.querySelector(`#invPos .pos[data-id="${novo.id}"]`); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('pisca'); } }, 80);
      }
      save(); render();
      toast(id ? 'Caixinha atualizada' : `Caixinha ${nome} criada — para guardar nela: “guardei 50 na caixinha ${nome.toLowerCase()}”`);
    });
}

// Mover dinheiro de uma caixinha/investimento para outra (não conta como investir nem tirar)
function openMover(deId) {
  const de = catById(deId), tem = saldoDe(deId);
  const destinos = sortedCats('invest').filter(c => c.id !== deId && !isTesouroCat(c.id) && !c.carteira);
  openSheet(`<h3>${ic('mover')}Mover dinheiro</h3>
    <p class="muted small">De <b>${de.emoji} ${escapeHtml(de.nome)}</b> (tem ${money(tem)}). Não conta como investir nem como tirar: o dinheiro só muda de lugar.</p>
    <div class="field"><label>Para</label><select name="para">${destinos.map(c => `<option value="${c.id}">${c.emoji} ${escapeHtml(c.nome)}</option>`).join('')}</select></div>
    <div class="field"><label>Quanto (R$)</label><input name="valor" inputmode="decimal" placeholder="até ${escapeHtml(money(tem))}" required></div>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Mover</button></div></div>`,
    (action, fd) => {
      const v = parseAmount(String(fd.get('valor')).trim());
      if (v == null) { toast('Valor inválido'); return false; }
      if (v > tem + 0.005) { toast(`Só tem ${money(tem)} aí`); return false; }
      const para = catById(fd.get('para')), t = uid(), hoje = isoDate(new Date());
      const a = lancarInterno({ desc: `Movido para ${para.nome}`, valor: v, data: hoje, cat: deId, resgate: true, transf: t });
      const b = lancarInterno({ desc: `Movido de ${de.nome}`, valor: v, data: hoje, cat: para.id, transf: t });
      save(); render();
      toast(`${money(v)} movidos para ${para.nome}`, 'desfazer', () => { state.gastos = state.gastos.filter(g => g !== a && g !== b); save(); render(); }, 'mover');
    });
}

// ── Cartões de crédito: fatura aberta/fechada, caixinha do cartão e "paguei a fatura" ──
// O principal fica em state.cartao (como nas versões antigas); os outros em state.cartoesExtra.
// Cada compra no crédito guarda o cartão em g.cartao (sem isso, é do principal).
const dataCurta = iso => parseISO(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
// Bancos: nome, cores do cartão (degradê) e cor do texto. Só cores e o nome escrito, sem logotipos.
const BANCOS = {
  nubank: ['Nubank', '#A238E8', '#5A0B9E', '#fff', ['nubank', 'roxinho']],
  inter: ['Inter', '#FF8A00', '#FF5A00', '#fff', ['inter']],
  itau: ['Itaú', '#F28C00', '#D94F00', '#fff', ['itau']],
  bradesco: ['Bradesco', '#E1173F', '#9E0B2B', '#fff', ['bradesco']],
  santander: ['Santander', '#F11B1B', '#A50000', '#fff', ['santander']],
  bb: ['Banco do Brasil', '#FCE33C', '#F2C200', '#23399B', ['banco do brasil', 'ourocard', 'bb']],
  caixa: ['Caixa', '#1E6FC4', '#0B3F7E', '#fff', ['caixa']],
  c6: ['C6 Bank', '#3A3A3C', '#0E0E10', '#fff', ['c6 bank', 'c6']],
  picpay: ['PicPay', '#2BD36A', '#0F9E48', '#fff', ['picpay']],
  mercadopago: ['Mercado Pago', '#20C4F4', '#0090D0', '#fff', ['mercado pago', 'mercadopago']],
  xp: ['XP', '#2E2E2E', '#050505', '#fff', ['xp']],
  btg: ['BTG Pactual', '#16407A', '#071E3D', '#fff', ['btg']],
  neon: ['Neon', '#1AE0FF', '#00A0E0', '#062A3A', ['neon']],
  will: ['Will Bank', '#FFE94D', '#FFD000', '#1A1A1A', ['will bank', 'will']],
  pagbank: ['PagBank', '#3BCB8F', '#0F9D68', '#fff', ['pagbank', 'pagseguro']],
  next: ['Next', '#25E07A', '#08A955', '#0A2A18', ['next']],
  sicredi: ['Sicredi', '#5DBB2E', '#2F7D12', '#fff', ['sicredi']],
  sicoob: ['Sicoob', '#0B5B63', '#003641', '#fff', ['sicoob']],
  original: ['Original', '#2CC36B', '#008C45', '#fff', ['banco original', 'original']],
  porto: ['Porto Bank', '#1E6FD9', '#0B3E91', '#fff', ['porto bank', 'porto']],
  outro: ['Outro', '#6B7280', '#374151', '#fff', []],
};
// nomes que também são palavras comuns: só contam com "no/na/pelo…" antes (ex.: "no inter", "na caixa")
const BANCO_AMBIGUO = new Set(['inter', 'caixa', 'xp', 'neon', 'will', 'next', 'original', 'porto', 'bb']);
// cor do cartão (Black, Platinum…): por cima da cor do banco
const CORES_CC = {
  banco: null,
  preto: ['Preto', '#3A3A3E', '#0B0B0D', '#fff'],
  prata: ['Prata', '#EEF0F3', '#A3AAB5', '#1B1F24'],
  dourado: ['Dourado', '#F1D27A', '#B8892B', '#2A1E05'],
  azul: ['Azul', '#3B82F6', '#1E3A8A', '#fff'],
  verde: ['Verde', '#34D399', '#047857', '#fff'],
  roxo: ['Roxo', '#A78BFA', '#5B21B6', '#fff'],
  rosa: ['Rosa', '#F9A8D4', '#BE185D', '#fff'],
};
const BANDEIRAS = { visa: 'Visa', master: 'Mastercard', elo: 'Elo', amex: 'Amex', hiper: 'Hipercard' };
const bandeiraHtml = c => c && BANDEIRAS[c.bandeira] ? `<span class="cc-band cc-band-${c.bandeira}">${BANDEIRAS[c.bandeira]}</span>` : '';
function cartoes() { return state.cartao ? [state.cartao, ...(state.cartoesExtra || [])] : []; }
const idCartao = c => (c && c.id) || 'c1';   // o principal das versões antigas não tem id
const cartaoById = id => cartoes().find(c => idCartao(c) === (id || 'c1')) || state.cartao || null;
const nomeCartao = c => (c && c.nome) || 'Cartão de crédito';
function bancoDe(c) {
  if (c && c.banco && BANCOS[c.banco]) return c.banco;
  const n = ' ' + norm((c && c.nome) || '') + ' ';
  for (const [k, b] of Object.entries(BANCOS)) if (b[4].some(a => n.includes(' ' + a + ' '))) return k;
  return 'outro';
}
function coresCartao(c) {
  const v = c && c.cor && CORES_CC[c.cor];
  const b = BANCOS[bancoDe(c)];
  return v ? [v[1], v[2], v[3]] : [b[1], b[2], b[3]];
}
// Desenho do cartão: tam 'xs' (chips), 'sm' (cabeçalho), 'lg' (tela do cartão)
function cartaoImg(c, tam = 'sm') {
  const [c1, c2, ink] = coresCartao(c), b = bancoDe(c);
  const rot = b === 'outro' ? ((c && c.nome) || 'Cartão') : BANCOS[b][0];
  return `<span class="cc-img cc-${tam} cc-b-${b}${c && c.cor ? ' cc-cor-' + c.cor : ''}" style="--cc1:${c1};--cc2:${c2};--cc-ink:${ink}" aria-hidden="true"><span class="cc-dec"></span>${tam === 'xs' ? '' : `<span class="cc-banco">${escapeHtml(rot)}</span>`}<span class="cc-chip"></span>${tam === 'lg' ? `<span class="cc-nome">${c && c.final ? `•••• ${escapeHtml(c.final)}` : escapeHtml(nomeCartao(c))}</span>${bandeiraHtml(c)}` : ''}</span>`;
}
// "ifood 45 nubank", "uber 20 no inter": acha o cartão pelo nome (n = palavras normalizadas do texto)
const LIGA_CARTAO = ['no', 'na', 'pelo', 'pela', 'cartao', 'credito', 'com', 'do', 'da'];
function cartaoNoTexto(n, keep) {
  const cs = cartoes();
  if (!cs.length) return null;
  for (const c of cs) {
    const b = bancoDe(c);
    const nomes = [...new Set([norm(c.nome || ''), ...(BANCOS[b] ? BANCOS[b][4] : [])].filter(x => x && x.length >= 2))].sort((x, y) => y.length - x.length);
    for (const nome of nomes) {
      const parts = nome.split(' ');
      for (let i = 0; i + parts.length <= n.length; i++) {
        if (!parts.every((w, k) => n[i + k] === w && keep[i + k])) continue;
        const liga = i > 0 && LIGA_CARTAO.includes(n[i - 1]);
        if (!liga && (i === 0 || (parts.length === 1 && BANCO_AMBIGUO.has(nome)))) continue;
        for (let k = 0; k < parts.length; k++) keep[i + k] = false;
        if (liga && ['no', 'na', 'pelo', 'pela', 'com', 'do', 'da'].includes(n[i - 1])) keep[i - 1] = false;
        return idCartao(c);
      }
    }
  }
  return null;
}
const reservaDe = c => c && c.reserva && catsOf('invest').some(x => x.id === c.reserva) ? c.reserva : null;
// fatura que fecha no mês "fechaKey": compras do dia seguinte ao fechamento anterior até o fechamento
function cicloFatura(fechaKey, c = state.cartao) {
  const F = +c.fecha || 1, V = +c.vence || 10, id = idCartao(c);
  const fim = `${fechaKey}-${pad(Math.min(F, daysInMonth(fechaKey)))}`;
  const ant = shiftMonth(fechaKey, -1);
  const fAnt = parseISO(`${ant}-${pad(Math.min(F, daysInMonth(ant)))}`);
  const ini = isoDate(new Date(fAnt.getFullYear(), fAnt.getMonth(), fAnt.getDate() + 1));
  const vMes = V > F ? fechaKey : shiftMonth(fechaKey, 1);
  const vence = `${vMes}-${pad(Math.min(V, daysInMonth(vMes)))}`;
  const itens = state.gastos.filter(g => g.metodo === 'credito' && tipoOf(g) === 'gasto' && g.data >= ini && g.data <= fim && idCartao(cartaoById(g.cartao)) === id);
  return { key: fechaKey, ini, fim, vence, itens, valor: sum(itens), paga: (c.pagas || {})[fim], cartao: c };
}
// Nome da fatura como o banco chama: o mês em que ela vence. A que vai de 06/12 a 05/01 e vence 12/01
// é a "fatura de janeiro", mesmo com as compras sendo de dezembro.
function nomeFatura(f, ano = true) {
  const k = f.vence.slice(0, 7);
  return MONTHS[+k.slice(5) - 1] + (ano && k.slice(0, 4) !== hojeKey().slice(0, 4) ? ' de ' + k.slice(0, 4) : '');
}
function faturas(c = state.cartao) {
  const mk = hojeKey(), F = +c.fecha || 1;
  const abertaKey = new Date().getDate() <= Math.min(F, daysInMonth(mk)) ? mk : shiftMonth(mk, 1);
  return { aberta: cicloFatura(abertaKey, c), fechada: cicloFatura(shiftMonth(abertaKey, -1), c) };
}
// Quanto do limite está usado: compras no crédito ainda não pagas (fatura fechada em aberto, a aberta
// e as parcelas futuras). Faturas mais antigas que a fechada contam como pagas.
function limiteUsado(c) {
  const { aberta, fechada } = faturas(c), id = idCartao(c);
  let ini = fechada.ini;
  if (fechada.paga) ini = aberta.ini;
  if (fechada.paga && aberta.paga) { const d = parseISO(aberta.fim); ini = isoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)); }
  const usado = state.gastos.filter(g => g.metodo === 'credito' && tipoOf(g) === 'gasto' && g.data >= ini && idCartao(cartaoById(g.cartao)) === id).reduce((s, g) => s + g.valor, 0);
  return Math.round(usado * 100) / 100;
}
// O quadrado do cartão no Início: o próprio cartão, com a fatura e o limite que sobra
function cartaoBloco(c) {
  const id = idCartao(c), { aberta, fechada } = faturas(c);
  const pendente = fechada.valor > 0 && !fechada.paga ? fechada : null;
  const aPagar = (pendente ? pendente.valor : 0) + (aberta.paga ? 0 : aberta.valor);
  const dias = Math.max(0, Math.round((parseISO(aberta.fim) - parseISO(isoDate(new Date()))) / 864e5));
  const [c1, c2, ink] = coresCartao(c), b = bancoDe(c);
  const reserva = reservaDe(c);
  const guardado = reserva ? saldoDe(reserva) : 0;
  const falta = Math.max(0, Math.round((aPagar - guardado) * 100) / 100);
  const lim = +c.limite || 0, usado = lim ? limiteUsado(c) : 0, livre = Math.round((lim - usado) * 100) / 100;
  const pctUso = lim ? Math.max(0, Math.min(100, usado / lim * 100)) : 0;
  const cartao = `<div class="cc-cartao cc-b-${b}${c.cor ? ' cc-cor-' + c.cor : ''}" style="--cc1:${c1};--cc2:${c2};--cc-ink:${ink}"><span class="cc-dec" aria-hidden="true"></span>
    <div class="cc-c-topo"><span class="cc-c-banco">${escapeHtml(b === 'outro' ? nomeCartao(c) : BANCOS[b][0])}</span><button type="button" class="cc-c-pagar" data-pagar="${id}">Paguei a fatura</button></div>
    <span class="cc-c-chip" aria-hidden="true"></span>
    <button type="button" class="cc-c-fatura" data-fatura="${id}|${aberta.key}"><small>Fatura de ${nomeFatura(aberta, false)} · fecha ${dataCurta(aberta.fim)}${aberta.paga ? '' : dias ? ` · em ${dias} dia${dias > 1 ? 's' : ''}` : ' · hoje'}</small><b class="num sensivel">${moneyHtml(aberta.valor, { compacto: true })}</b><small>${nCompras(aberta)} · ${aberta.paga ? `paga em ${dataCurta(aberta.paga.data)}` : `vence ${dataCurta(aberta.vence)}`}</small></button>
    ${pendente ? `<button type="button" class="cc-c-linha" data-fatura="${id}|${pendente.key}"><span>Fatura de ${nomeFatura(pendente, false)} · vence ${dataCurta(pendente.vence)}</span><b class="num sensivel">${money(pendente.valor)}</b></button>` : ''}
    ${lim ? `<div class="cc-c-limite"><div class="cc-c-lim-t"><span>Limite disponível</span><b class="num sensivel">${livre < 0 ? '−' : ''}${money(Math.abs(livre))}</b></div><div class="cc-c-barra" role="img" aria-label="${Math.round(pctUso)}% do limite usado"><div style="width:${pctUso}%"></div></div><small>usado ${money(usado)} de ${money(lim)}</small></div>`
      : `<button type="button" class="cc-c-linha cc-c-semlim" data-editcc="${id}"><span>Colocar o limite do cartão</span>${ic('mais', 'ic-sm')}</button>`}
    <div class="cc-c-pe"><span>${escapeHtml(nomeCartao(c))}${c.final ? ` <span class="cc-c-num">•••• ${escapeHtml(c.final)}</span>` : ''}</span>${bandeiraHtml(c)}</div>
  </div>`;
  const caixa = reserva ? `<div class="cc-caixa"><div class="cc-caixa-t"><span>Guardado para a fatura</span><b class="num sensivel">${money(guardado)}</b><small class="sensivel">${aPagar === 0 ? 'nada a pagar agora' : falta === 0 ? 'cobre tudo' : `falta ${money(falta)}`}</small></div>
      <div class="meta-barra"><div class="meta-fill ${falta === 0 && aPagar > 0 ? 'ok' : ''}" style="width:${aPagar ? Math.min(100, guardado / aPagar * 100) : 0}%"></div></div>
      <div class="row fat-botoes"><button type="button" class="btn small" data-guardar="${id}" data-falta="${falta}">${ic('mais', 'ic-sm')}Guardar</button>${guardado > 0 ? `<button type="button" class="btn small ghost" data-tirar="${id}">${ic('menos', 'ic-sm')}Tirar</button>` : ''}</div></div>` : '';
  return `<div class="cc-bloco" data-cc="${id}">${cartao}${caixa}</div>`;
}
function renderCartao() {
  const el = $('#cartaoCard');
  if (!el) return;
  const cs = cartoes();
  if (!cs.length) { el.hidden = true; return; }
  el.hidden = false;
  el.classList.remove('card'); el.classList.add('cc-wrap');   // o quadrado é o próprio cartão
  el.innerHTML = cs.map(cartaoBloco).join('');
  $$('[data-editcc]', el).forEach(b => b.onclick = () => openCartao(b.dataset.editcc));
  $$('[data-pagar]', el).forEach(b => b.onclick = () => {
    const c = cartaoById(b.dataset.pagar), { aberta, fechada } = faturas(c);
    openPagarFatura(fechada.valor > 0 && !fechada.paga ? fechada : aberta);
  });
  $$('[data-fatura]', el).forEach(b => { b.onclick = () => openFatura(b.dataset.fatura); b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.onclick(); } }; });
  $$('[data-guardar]', el).forEach(b => b.onclick = () => openGuardarFatura(reservaDe(cartaoById(b.dataset.guardar)), +b.dataset.falta, false));
  $$('[data-tirar]', el).forEach(b => b.onclick = () => { const r = reservaDe(cartaoById(b.dataset.tirar)); openGuardarFatura(r, saldoDe(r), true); });
}
const nCompras = f => `${f.itens.length} compra${f.itens.length === 1 ? '' : 's'}`;
// Compras de uma fatura (toque numa compra para editar); dá para ir para a fatura anterior e a próxima.
// ref: "idDoCartão|AAAA-MM" (ou só "AAAA-MM", do cartão principal)
function openFatura(ref) {
  const [cid, key] = ref.includes('|') ? ref.split('|') : ['', ref];
  const c = cartaoById(cid);
  if (!c) return;
  const f = cicloFatura(key, c), { aberta } = faturas(c), id = idCartao(c);
  const hoje = isoDate(new Date());
  const status = f.paga ? `paga em ${dataCurta(f.paga.data)} (${money(f.paga.valor)})` : f.fim >= hoje ? 'em aberto' : f.vence >= hoje ? `fechada · vence ${dataCurta(f.vence)}` : `venceu ${dataCurta(f.vence)}`;
  const itens = [...f.itens].sort((a, b) => b.data.localeCompare(a.data) || (b.criado || 0) - (a.criado || 0));
  const porCat = {};
  for (const g of itens) porCat[g.cat] = (porCat[g.cat] || 0) + g.valor;
  const cats = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
  openSheet(`<div class="fat-topo">${cartaoImg(c, 'lg')}<div><h3>Fatura de ${nomeFatura(f)}</h3>
    <p class="muted small">${escapeHtml(nomeCartao(c))}<br>Compras de ${dataCurta(f.ini)} a ${dataCurta(f.fim)} · vence ${dataCurta(f.vence)}<br>${f.paga ? ic('ok', 'ic-sm') + ' ' : ''}${status}</p>${f.paga ? `<button type="button" class="btn small ghost" data-despagar="${id}|${f.fim}">Desfazer pagamento</button>` : ''}</div></div>
    <div class="meta-num"><b class="num">${moneyHtml(f.valor, { compacto: true })}</b> <span class="muted">${nCompras(f)}</span></div>
    ${cats.length > 1 ? `<div class="fat-cats">${cats.slice(0, 6).map(([cat, v]) => { const k = catById(cat); return `<span class="chip">${badge(k, 'xs')}${escapeHtml(k.nome)} <b class="sensivel">${money(v)}</b></span>`; }).join('')}</div>` : ''}
    ${itens.length ? `<ul class="ops fat-itens">${itens.map(g => { const k = catById(g.cat); return `<li><button type="button" class="op-l" data-g="${g.id}">${badge(k, 'xs')}<span class="fat-item">${escapeHtml(g.desc)}<small>${dataCurta(g.data)} · ${escapeHtml(k.nome)}${g.data > hoje ? ' · a cobrar' : ''}</small></span><b class="num sensivel">${money(g.valor)}</b></button></li>`; }).join('')}</ul>` : '<p class="muted small">Nenhuma compra no crédito nesta fatura.</p>'}
    <div class="sheet-actions"><button class="btn small ghost" value="ant" formnovalidate>Anterior</button><div class="right">${key < aberta.key ? `<button class="btn small ghost" value="prox" formnovalidate>Próxima</button>` : ''}<button class="btn" value="cancel" formnovalidate>Fechar</button></div></div>`,
    action => {
      if (action === 'ant') setTimeout(() => openFatura(`${id}|${shiftMonth(key, -1)}`), 250);
      if (action === 'prox') setTimeout(() => openFatura(`${id}|${shiftMonth(key, 1)}`), 250);
    });
  $$('#sheetForm [data-g]').forEach(b => b.onclick = () => { $('#sheet').close(); setTimeout(() => openExpense(b.dataset.g), 250); });
  $$('#sheetForm [data-despagar]').forEach(b => b.onclick = () => { $('#sheet').close(); setTimeout(() => desfazerPagamento(b.dataset.despagar), 250); });
}
// lançamento que saiu da caixinha do cartão junto com o pagamento (guardado em gId; nos antigos, procura pela descrição e data)
function saidaDoPagamento(p, c) {
  const res = c && c.reserva;
  return state.gastos.find(g => p.gId ? g.id === p.gId : g.cat === res && g.resgate && g.data === p.data && /^Pagamento da fatura/.test(g.desc || '')) || null;
}
// Desfaz "paguei a fatura": a fatura volta a ficar em aberto, o valor volta para o saldo em conta
// e o que tinha saído da caixinha do cartão volta para ela. ref: "idDoCartão|fim" (ou só "fim")
function desfazerPagamento(ref) {
  const [cid, fim] = ref.includes('|') ? ref.split('|') : ['', ref];
  const c = cartaoById(cid);
  const pagas = (c && c.pagas) || {}, p = pagas[fim];
  if (!p) return;
  const g = saidaDoPagamento(p, c);
  if (!confirm(`Desfazer o pagamento de ${money(p.valor)} (marcado em ${dataCurta(p.data)})? A fatura volta a ficar em aberto${g ? ` e ${money(g.valor)} voltam para a caixinha do cartão` : ''}.`)) return;
  delete pagas[fim];
  const i = g ? state.gastos.indexOf(g) : -1;
  if (i >= 0) state.gastos.splice(i, 1);
  save(); render();
  toast('Pagamento da fatura desfeito', 'refazer', () => { pagas[fim] = p; if (i >= 0) state.gastos.splice(i, 0, g); save(); render(); }, 'cartao');
}
// Guardar (ou tirar) na caixinha do cartão o valor que quiser — dá para ir guardando aos poucos
function openGuardarFatura(reserva, sugerido, tirar) {
  if (!reserva) return;
  const tem = saldoDe(reserva), nome = catById(reserva).nome || 'caixinha do cartão';
  openSheet(`<h3>${tirar ? ic('menos') + 'Tirar da ' + escapeHtml(nome.toLowerCase()) : ic('mais') + 'Guardar na ' + escapeHtml(nome.toLowerCase())}</h3>
    <p class="muted small">${tirar ? `Tem ${money(tem)} guardado.` : `Guarde o quanto quiser agora e vá completando aos poucos.${sugerido > 0 ? ` Falta ${money(sugerido)} para cobrir a fatura.` : ''}`} Não conta como investimento: é o dinheiro da fatura.</p>
    <div class="field"><label>Quanto (R$)</label><input name="valor" inputmode="decimal" placeholder="${tirar ? `até ${escapeHtml(money(tem))}` : 'ex.: 50'}" required autofocus></div>
    ${!tirar && sugerido > 0 ? `<div class="chips-valor">${[...new Set([20, 50, 100].filter(v => v < sugerido).concat([Math.round(sugerido * 100) / 100]))].map(v => `<button type="button" class="chip" data-v="${v}">${v === Math.round(sugerido * 100) / 100 ? 'tudo · ' : ''}${money(v)}</button>`).join('')}</div>` : ''}
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">${tirar ? 'Tirar' : 'Guardar'}</button></div></div>`,
    (action, fd) => {
      const v = parseAmount(String(fd.get('valor')).trim());
      if (v == null) { toast('Valor inválido'); return false; }
      if (tirar && v > tem + 0.005) { toast(`Só tem ${money(tem)} guardado`); return false; }
      const g = lancarInterno({ desc: tirar ? 'Tirado da caixinha do cartão' : 'Guardado para a fatura', valor: v, data: isoDate(new Date()), cat: reserva, resgate: tirar });
      save(); render();
      toast(`${money(v)} ${tirar ? 'tirados da' : 'guardados na'} caixinha do cartão`, 'desfazer', () => { state.gastos = state.gastos.filter(x => x !== g); save(); render(); }, 'cartao');
    });
  $$('#sheetForm .chips-valor [data-v]').forEach(b => b.onclick = () => { $('#sheetForm input[name=valor]').value = String(b.dataset.v).replace('.', ','); });
}
function openPagarFatura(f) {
  const c = f.cartao, reserva = reservaDe(c);
  const guardado = reserva ? saldoDe(reserva) : 0;
  openSheet(`<h3 class="cc-h">${cartaoImg(c)}<span>Paguei a fatura<small>${escapeHtml(nomeCartao(c))}</small></span></h3>
    <p class="muted small">Fatura de ${nomeFatura(f)}, que fecha em ${dataCurta(f.fim)} (compras de ${dataCurta(f.ini)} a ${dataCurta(f.fim)}): <b>${money(f.valor)}</b>.<br>As compras já contaram como gasto quando você anotou — pagar a fatura <b>não conta de novo</b>.</p>
    <div class="field"><label>Quanto pagou (R$)</label><input name="valor" inputmode="decimal" value="${String(f.valor.toFixed(2)).replace('.', ',')}" required></div>
    ${guardado > 0 ? `<label class="check"><input type="checkbox" name="tirar" checked> Tirar da caixinha do cartão (tem ${money(guardado)})</label>` : ''}
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Confirmar</button></div></div>`,
    (action, fd) => {
      const v = parseAmount(String(fd.get('valor')).trim());
      if (v == null) { toast('Valor inválido'); return false; }
      const hoje = isoDate(new Date());
      c.pagas = c.pagas || {};
      let g = null;
      if (fd.get('tirar') && guardado > 0) g = lancarInterno({ desc: `Pagamento da fatura de ${nomeFatura(f)}`, valor: Math.min(v, guardado), data: hoje, cat: reserva, resgate: true });
      c.pagas[f.fim] = { valor: v, data: hoje, ts: Date.now(), ...(g ? { gId: g.id } : {}) };
      save(); render();
      toast(`Fatura paga${g ? ` · ${money(g.valor)} saíram da caixinha do cartão` : ''}`, 'desfazer', () => { delete c.pagas[f.fim]; if (g) state.gastos = state.gastos.filter(x => x !== g); save(); render(); });
    });
}
// Ajustes → Cartões de crédito
function renderCartaoAjustes() {
  const el = $('#cartaoAjustes');
  if (!el) return;
  const cs = cartoes();
  el.innerHTML = cs.length
    ? `<ul class="ops cc-lista">${cs.map(c => `<li><button type="button" class="op-l" data-editcc="${idCartao(c)}">${cartaoImg(c)}<span class="fat-item">${escapeHtml(nomeCartao(c))}${c.final ? ` · final ${escapeHtml(c.final)}` : ''}<small>${c.limite ? `limite ${money(c.limite)} · ` : ''}fecha dia ${c.fecha} · vence dia ${c.vence}${reservaDe(c) ? ' · com caixinha' : ''}${c.auto ? ' · guarda cada compra' : ''}</small></span>${ic('editar', 'ic-sm')}</button></li>`).join('')}</ul>
      ${pagasHtml()}<button type="button" class="btn" id="cartaoNovo">${ic('mais', 'ic-sm')}Adicionar outro cartão</button>`
    : `<p class="muted small">Coloque o banco e o dia em que a fatura fecha e vence. As compras no crédito vão somando na fatura, e você pode ir guardando o dinheiro numa <b>caixinha do cartão</b> (rende, mas não conta como investimento). Na hora de pagar, é só tocar em <b>Paguei a fatura</b>. Dá para ter mais de um cartão.</p><button type="button" class="btn solid" id="cartaoNovo">Configurar cartão</button>`;
  $('#cartaoNovo').onclick = () => openCartao(null);
  $$('[data-editcc]', el).forEach(b => b.onclick = () => openCartao(b.dataset.editcc));
  $$('[data-despagar]', el).forEach(b => b.onclick = () => desfazerPagamento(b.dataset.despagar));
}
// Histórico de faturas pagas de todos os cartões (é aqui que dá para desfazer um "paguei" marcado sem querer)
function pagasHtml() {
  const l = cartoes().flatMap(c => Object.entries(c.pagas || {}).filter(([, p]) => p).map(([fim, p]) => ({ c, fim, p }))).sort((a, b) => b.fim.localeCompare(a.fim)).slice(0, 12);
  if (!l.length) return '';
  const varios = cartoes().length > 1;
  return `<div class="rotulo">Histórico de faturas pagas</div><ul class="ops">${l.map(({ c, fim, p }) => { const f = cicloFatura(fim.slice(0, 7), c); return `<li><span>${varios ? escapeHtml(nomeCartao(c)) + ': f' : 'F'}atura de ${nomeFatura(f)}<small>${money(p.valor)} pagos em ${dataCurta(p.data)} · fechou ${dataCurta(fim)}</small></span><button type="button" class="btn small ghost" data-despagar="${idCartao(c)}|${fim}">Desfazer</button></li>`; }).join('')}</ul>`;
}
// Criar ou editar um cartão (id null = novo)
function openCartao(id) {
  const existente = id ? cartaoById(id) : null;
  const principal = !state.cartao || existente === state.cartao;
  const c = existente || { nome: '', banco: state.cartao ? '' : 'nubank', fecha: '', vence: '', reserva: null, auto: false };
  const b0 = existente ? bancoDe(c) : (c.banco || 'nubank');
  openSheet(`<h3>${ic('cartao')}${existente ? 'Editar cartão' : state.cartao ? 'Novo cartão' : 'Cartão de crédito'}</h3>
    <div class="cc-preview" id="ccPrev"></div>
    <div class="rotulo">Banco</div>
    <div class="cc-bancos" role="radiogroup" aria-label="Banco">${Object.entries(BANCOS).map(([k, b]) => `<label><input type="radio" name="banco" value="${k}" ${k === b0 ? 'checked' : ''}>${cartaoImg({ banco: k, nome: b[0] }, 'xs')}<span>${b[0]}</span></label>`).join('')}</div>
    <div class="rotulo">Cor do cartão</div>
    <div class="cc-cores" role="radiogroup" aria-label="Cor do cartão">${Object.entries(CORES_CC).map(([k, v]) => `<label title="${v ? v[0] : 'Cor do banco'}"><input type="radio" name="cor" value="${k}" ${(c.cor || 'banco') === k ? 'checked' : ''}><span class="cc-cor" style="${v ? `--cc1:${v[1]};--cc2:${v[2]}` : ''}" data-cor="${k}"></span><span class="sr-only">${v ? v[0] : 'Cor do banco'}</span></label>`).join('')}</div>
    <div class="field-row"><div class="field"><label for="ccNome">Nome</label><input id="ccNome" name="nome" value="${escapeHtml(c.nome || '')}" placeholder="${escapeHtml(BANCOS[b0][0])}" maxlength="30"></div>
    <div class="field"><label for="ccFinal">Final (opcional)</label><input id="ccFinal" name="final" value="${escapeHtml(c.final || '')}" inputmode="numeric" maxlength="4" placeholder="1234"></div></div>
    <div class="rotulo">Bandeira</div>
    <div class="chips-escolha" role="radiogroup" aria-label="Bandeira"><label class="chip"><input type="radio" name="bandeira" value="" ${c.bandeira ? '' : 'checked'}>Nenhuma</label>${Object.entries(BANDEIRAS).map(([k, v]) => `<label class="chip"><input type="radio" name="bandeira" value="${k}" ${c.bandeira === k ? 'checked' : ''}>${v}</label>`).join('')}</div>
    <div class="field"><label for="ccLim">Limite do cartão (R$, opcional)</label><input id="ccLim" name="limite" inputmode="decimal" value="${c.limite ? String(c.limite.toFixed(2)).replace('.', ',') : ''}" placeholder="ex.: 5.000"></div>
    <div class="field-row"><div class="field"><label>Fatura fecha dia</label><input name="fecha" type="number" min="1" max="31" value="${c.fecha}" required></div>
    <div class="field"><label>Vence dia</label><input name="vence" type="number" min="1" max="31" value="${c.vence}" required></div></div>
    <label class="check"><input type="checkbox" name="reserva" ${(!existente && !state.cartao) || c.reserva ? 'checked' : ''}> Ter uma caixinha para guardar o dinheiro da fatura</label>
    <label class="check"><input type="checkbox" name="auto" ${c.auto ? 'checked' : ''}> Guardar automaticamente cada compra no crédito nessa caixinha</label>
    <p class="muted small" id="ccDica"></p>
    <div class="sheet-actions">${existente ? '<button class="btn danger" value="delete" formnovalidate>Remover</button>' : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') { removerCartao(existente); return; }
      const fecha = Math.round(+fd.get('fecha')), vence = Math.round(+fd.get('vence'));
      if (!(fecha >= 1 && fecha <= 31 && vence >= 1 && vence <= 31)) { toast('Dias inválidos'); return false; }
      const banco = String(fd.get('banco') || 'outro'), cor = String(fd.get('cor') || 'banco');
      const final = String(fd.get('final') || '').replace(/\D/g, '').slice(-4);
      const nome = String(fd.get('nome')).trim() || (banco === 'outro' ? 'Cartão de crédito' : BANCOS[banco][0]);
      const novo = { ...c, id: existente ? idCartao(c) : principal ? 'c1' : 'c' + uid().slice(0, 6), nome, banco, fecha, vence, auto: !!fd.get('auto') && !!fd.get('reserva'), pagas: c.pagas || {} };
      if (cor === 'banco') delete novo.cor; else novo.cor = cor;
      if (final) novo.final = final; else delete novo.final;
      const band = String(fd.get('bandeira') || '');
      if (BANDEIRAS[band]) novo.bandeira = band; else delete novo.bandeira;
      const limite = parseAmount(String(fd.get('limite') || '').trim());
      if (limite > 0) novo.limite = limite; else delete novo.limite;
      if (fd.get('reserva')) {
        // a do principal é a "Caixinha do cartão" de sempre; as dos outros levam o nome do cartão
        let cat = principal ? state.categorias.find(x => x.reserva && !x.cartaoId) : state.categorias.find(x => x.reserva && x.cartaoId === novo.id);
        if (!cat) {
          cat = principal
            ? { id: 'cartao-reserva', tipo: 'invest', reserva: true, nome: 'Caixinha do cartão', emoji: '💳', palavras: ['caixinha do cartao', 'caixinha cartao', 'caixinha da fatura', 'reserva do cartao', 'reserva da fatura', 'dinheiro da fatura'] }
            : { id: 'cartao-reserva-' + novo.id, tipo: 'invest', reserva: true, cartaoId: novo.id, nome: `Caixinha do ${nome}`, emoji: '💳', palavras: [`caixinha do ${norm(nome)}`] };
          state.categorias.push(cat);
          state.rend = state.rend || {};
          state.rend[cat.id] = { ...catRend('caixinha') };
        }
        novo.reserva = cat.id;
      } else novo.reserva = null;
      if (principal) state.cartao = novo;
      else if (existente) state.cartoesExtra[state.cartoesExtra.indexOf(existente)] = novo;
      else (state.cartoesExtra = state.cartoesExtra || []).push(novo);
      save(); render(); toast('Cartão salvo', null, null, 'ok');
    });
  // prévia do cartão ao vivo
  const form = $('#sheetForm');
  const prev = () => {
    const fd = new FormData(form), banco = String(fd.get('banco') || 'outro');
    const nome = String(fd.get('nome') || '').trim() || (banco === 'outro' ? 'Cartão de crédito' : BANCOS[banco][0]);
    const cor = String(fd.get('cor') || 'banco');
    $('#ccPrev').innerHTML = cartaoImg({ banco, nome, final: String(fd.get('final') || '').replace(/\D/g, '').slice(-4), bandeira: String(fd.get('bandeira') || ''), ...(cor !== 'banco' ? { cor } : {}) }, 'lg');
    $('#ccNome').placeholder = banco === 'outro' ? 'ex.: Cartão da loja' : BANCOS[banco][0];
    const cb = $('.cc-cor[data-cor=banco]', form);
    if (cb) { const b = BANCOS[banco]; cb.style.setProperty('--cc1', b[1]); cb.style.setProperty('--cc2', b[2]); }
    const palavra = norm(nome).split(' ')[0];
    $('#ccDica').innerHTML = `Compras no crédito: digite com “crédito” ou com o nome do cartão (ex.: <b>ifood 45 crédito</b>${cartoes().length > 1 || state.cartao && existente !== state.cartao || !existente && state.cartao ? `, <b>ifood 45 no ${escapeHtml(palavra)}</b>` : ''}).`;
  };
  $$('input', form).forEach(i => { i.addEventListener('input', prev); i.addEventListener('change', prev); });   // nos campos: o formulário é reaproveitado pelas outras telas
  prev();
}
// Remove um cartão; as compras dele passam para o principal (ou, se for o principal, para o próximo)
function removerCartao(c) {
  const antes = { cartao: state.cartao, extra: (state.cartoesExtra || []).slice() };
  const n = state.gastos.filter(g => g.metodo === 'credito' && idCartao(cartaoById(g.cartao)) === idCartao(c)).length;
  if (n && !confirm(`Remover ${nomeCartao(c)}? As ${n} compras no crédito continuam nos gastos${cartoes().length > 1 ? ' e passam para o outro cartão' : ''}.`)) return;
  if (c === state.cartao) {
    const prox = (state.cartoesExtra || []).shift();
    if (prox) state.cartao = prox; else delete state.cartao;
  } else state.cartoesExtra = state.cartoesExtra.filter(x => x !== c);
  if (state.cartoesExtra && !state.cartoesExtra.length) delete state.cartoesExtra;
  save(); render();
  toast('Cartão removido', 'desfazer', () => { state.cartao = antes.cartao; if (antes.extra.length) state.cartoesExtra = antes.extra; save(); render(); });
}

// Detalhe do que é descontado se tirar hoje: IR (faixa de cada depósito) e IOF (depósitos com menos de 30 dias)
function impostosHtml(p) {
  const im = p.impostos;
  if (!im) return p.liquido != null && p.atual > p.aportado ? `<p class="muted small liq">≈ ${money(p.liquido)} se tirar hoje, já descontado o imposto de renda</p>` : '';
  const ganho = Math.round((im.bruto - im.principal) * 100) / 100;
  if (ganho <= 0.004) return '';
  if (im.iof + im.ir <= 0.004) return `<p class="muted small liq">Rendeu <b>${money(ganho)}</b> · isento de imposto</p>`;
  // faixas de IR em que está o dinheiro (do depósito mais antigo ao mais novo)
  const faixas = [...new Set(im.lotes.map(l => faixaIR(l.dias)))];
  const maisNovo = im.lotes.reduce((m, l) => Math.min(m, l.dias), Infinity);
  const proxIOF = maisNovo < 30 ? 30 - maisNovo : 0;
  return `<div class="impostos small">
    <div class="imp-l"><span>Rendimento que está aplicado<small>sem contar o que já saiu em resgates</small></span><b class="num">+${money(ganho)}</b></div>
    <div class="imp-l"><span>Imposto de renda<small>${faixas.join(' · ')}</small></span><b class="num">−${money(im.ir)}</b></div>
    ${im.iof > 0.004 ? `<div class="imp-l"><span>IOF<small>${money(im.emIOF)} com menos de 30 dias · zera em ${proxIOF} dia${proxIOF > 1 ? 's' : ''}</small></span><b class="num">−${money(im.iof)}</b></div>` : ''}
    <div class="imp-l tot"><span>Se tirar tudo hoje</span><b class="num">${money(im.liquido)}</b></div>
    <p class="muted">Cada depósito conta o próprio prazo: o IOF zera depois de 30 dias e o IR cai com o tempo. Quando você tira, sai primeiro do dinheiro mais antigo.</p>
  </div>`;
}

// Meta: quanto a pessoa quer investir por mês; a barra enche conforme ela coloca dinheiro.
function renderMetaInvest(investidoMes, media) {
  const el = $('#metaCard');
  if (!el) return;
  const meta = +state.metaInvest || 0;
  const nomeMes = MONTHS[+ui.month.slice(5) - 1];
  if (!meta) {
    el.innerHTML = `<h2>${ic('alvo')}Meta de investimento</h2>
      <p class="muted small">Quanto você quer investir por mês? A barra vai enchendo conforme você coloca dinheiro.${media > 0 ? ` Nos últimos 6 meses você investiu em média <b>${money(media)}</b> por mês.` : ''}</p>
      <button type="button" class="btn solid" id="metaDefinir">Definir meta</button>`;
  } else {
    const pct = Math.min(100, investidoMes / meta * 100);
    const falta = Math.max(0, meta - investidoMes);
    const atual = ui.month === hojeKey();
    const diasRest = atual ? daysInMonth(ui.month) - new Date().getDate() + 1 : 0;
    // quantos meses seguidos (antes deste) bateram a meta
    let seguidos = 0;
    for (let k = shiftMonth(ui.month, -1); seguidos < 24; k = shiftMonth(k, -1)) {
      if (aportesDoMes(k) >= meta) seguidos++; else break;
    }
    const bateu = investidoMes >= meta;
    el.innerHTML = `<div class="card-head"><h2>${ic('alvo')}Meta de ${nomeMes}</h2><button type="button" class="link" id="metaDefinir">mudar</button></div>
      <div class="meta-num"><b class="num">${moneyHtml(investidoMes, { compacto: true })}</b> <span class="sensivel">de ${money(meta)}</span><span class="meta-pct ${bateu ? 'ok' : ''}">${Math.round(investidoMes / meta * 100)}%</span></div>
      <div class="meta-barra"><div class="meta-fill ${bateu ? 'ok' : ''}" style="width:${pct}%"></div></div>
      <p class="small meta-txt">${bateu ? `${ic('ok', 'ic-sm')} <b>Meta batida!</b>${investidoMes > meta ? ` Você passou ${money(investidoMes - meta)}.` : ''}` : atual ? `Faltam <b>${money(falta)}</b>${diasRest > 7 ? ` — uns ${money(falta / Math.ceil(diasRest / 7))} por semana até o fim do mês` : ''}.` : `Faltaram ${money(falta)} neste mês.`}${seguidos >= 2 ? ` · ${seguidos} meses seguidos batendo a meta` : ''}</p>`;
  }
  $('#metaDefinir').onclick = openMetaInvest;
}
function openMetaInvest() {
  const meta = +state.metaInvest || 0;
  openSheet(`<h3>${ic('alvo')}Meta de investimento</h3>
    <p class="muted small">Quanto você quer investir (guardar) todo mês? Conta tudo o que você coloca em investimentos no mês (o que você tira não desconta).</p>
    <div class="field"><label>Meta por mês (R$)</label><input name="valor" inputmode="decimal" value="${meta ? String(meta).replace('.', ',') : ''}" placeholder="ex.: 200" required></div>
    <div class="sheet-actions">${meta ? '<button class="btn danger" value="delete" formnovalidate>Tirar meta</button>' : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') { delete state.metaInvest; save(); render(); return; }
      const v = parseAmount(String(fd.get('valor')).trim());
      if (v == null) { toast('Valor inválido'); return false; }
      state.metaInvest = v; save(); render(); toast(`Meta de ${money(v)} por mês salva`, null, null, 'alvo');
    });
}

// Colocar dinheiro num investimento ou tirar dele (resgate). Não deixa tirar mais do que tem.
function renderTesouroHoje() {
  const el = $('#tesHoje');
  if (!TESOURO) { el.innerHTML = '<p class="muted small">Buscando as taxas do Tesouro… (precisa de internet na primeira vez)</p>'; return; }
  const list = titulosAVenda();
  const groups = {};
  for (const t of list) (groups[t.tipo] || (groups[t.tipo] = [])).push(t);
  const when = (() => {
    const a = String(TESOURO.atualizado || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(a)) return 'fechamento de ' + parseISO(a).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    const d = new Date(a); return isNaN(d) ? a : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  })();
  const ref = [TESOURO.selic ? `Selic hoje <b>${pctFmt(TESOURO.selic.valor)}%</b> ao ano` : '', TESOURO.cdi ? `CDI <b>${pctFmt(TESOURO.cdi.valor)}%</b>` : '', TESOURO.ipca12m ? `inflação (IPCA) 12 meses <b>${pctFmt(TESOURO.ipca12m.valor)}%</b>` : ''].filter(Boolean).join(' · ');
  el.innerHTML = (ref ? `<p class="small tes-ref">${ref}</p>` : '') + Object.entries(groups).map(([tipo, ts]) => `
    <details class="tes-group" ${tipo === 'selic' || tipo === 'prefixado' || tipo === 'ipca' ? 'open' : ''}>
      <summary><span>${escapeHtml(TES_TIPOS[tipo].nome)}</span><span class="muted small">${ts.length} título${ts.length > 1 ? 's' : ''}</span></summary>
      <p class="muted small">${escapeHtml(TES_TIPOS[tipo].sobre)}</p>
      <ul class="tes-list">${ts.map(t => `<li data-nome="${escapeHtml(t.nome)}"><span>${escapeHtml(t.nome.replace(/^Tesouro /, ''))}<small>vence ${parseISO(t.vencimento).toLocaleDateString('pt-BR')}${t.minimo ? ` · mínimo ${money(t.minimo)}` : ''}${t.taxaVenda != null ? ` · para vender: ${pctFmt(t.taxaVenda)}%` : ''}</small></span><b>${taxaTexto(t.tipo, t.taxaCompra)}</b></li>`).join('')}</ul>
    </details>`).join('') + `<p class="muted small tes-src">Taxa para comprar (em destaque) e para vender antes do vencimento · dados oficiais do ${when}, por isso podem diferir um pouco do app do banco durante o dia · ${escapeHtml(TESOURO.fonte || 'Tesouro')}. Toque num título para investir nele.</p>`;
  $$('#tesHoje li[data-nome]').forEach(li => li.onclick = () => openMove('tesouro', false, li.dataset.nome));
}

function openMove(catId, resgate, tituloSel, jaTinha = false) {
  const pos = investPositions();
  const has = id => { const p = pos.find(x => x.c.id === id); return p ? Math.max(0, Math.round((p.atual ?? p.aportado) * 100) / 100) : 0; };
  const tesPos = pos.find(x => isTesouroCat(x.c.id) && x.titulos);
  const held = tesPos ? tesPos.titulos : [];
  const hasTit = nome => { const h = held.find(x => x.nome === nome); return h ? Math.round(holdingValue(h) * 100) / 100 : 0; };
  const tituloOpts = () => {
    if (resgate) return held.map(h => `<option value="${escapeHtml(h.nome)}" ${h.nome === tituloSel ? 'selected' : ''}>${escapeHtml(h.nome)} — tem ${money(holdingValue(h))}</option>`).join('');
    const vend = titulosAVenda();
    const byTipo = {};
    for (const t of vend) (byTipo[t.tipo] || (byTipo[t.tipo] = [])).push(t);
    const antigos = TESOURO ? TESOURO.titulos.filter(t => !t.aVenda && t.puVenda) : [];
    return Object.entries(byTipo).map(([tp, ts]) => `<optgroup label="${escapeHtml(TES_TIPOS[tp].nome)}">${ts.map(t => `<option value="${escapeHtml(t.nome)}" ${t.nome === tituloSel ? 'selected' : ''}>${escapeHtml(t.nome.replace(/^Tesouro /, ''))} · hoje ${taxaTexto(t.tipo, t.taxaCompra)}</option>`).join('')}</optgroup>`).join('')
      + (antigos.length ? `<optgroup label="Não estão mais à venda (compras antigas)">${antigos.map(t => `<option value="${escapeHtml(t.nome)}" ${t.nome === tituloSel ? 'selected' : ''}>${escapeHtml(t.nome.replace(/^Tesouro /, ''))}</option>`).join('')}</optgroup>` : '')
      + `<option value="__outro">Outro título (digitar)</option>`;
  };
  const options = (resgate ? sortedCats('invest').filter(c => has(c.id) > 0) : sortedCats('invest')).filter(c => !c.carteira);
  if (!options.length) { toast('Você ainda não tem nada investido para tirar'); return; }
  const sel = catId && options.some(c => c.id === catId) ? catId : options[0].id;
  openSheet(`<h3>${resgate ? ic('menos') + 'Tirar do investimento' : ic('mais') + 'Colocar no investimento'}</h3>
    <div class="field"><label>${resgate ? 'De onde' : 'Para onde'}</label><select name="cat">${options.map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${c.emoji} ${escapeHtml(c.nome)}${resgate ? ` — tem ${money(has(c.id))}` : ''}</option>`).join('')}</select></div>
    <div class="field-row">
      <div class="field"><label>Valor (R$)</label><input name="valor" inputmode="decimal" required placeholder="ex.: 100" autofocus></div>
      <div class="field" id="mvData"><label>Data</label><input name="data" type="date" value="${isoDate(new Date())}" required></div>
    </div>
    ${resgate ? '' : `<label class="check" id="mvJaBox"><input type="checkbox" name="jaTinha" id="mvJa" ${jaTinha ? 'checked' : ''}> Já estava aplicado (não lembro a data)</label>`}
    ${resgate ? '' : `<div id="rendBox" hidden>${rendFields({ ind: 'cdi', pct: 100 }, 'r_')}</div>`}
    <div id="tesBox" hidden>
      <div class="field"><label>Título do Tesouro</label><select name="titulo">${tituloOpts()}</select></div>
      <div class="field" id="tesOutro" hidden><label>Nome do título</label><input name="tituloNome" placeholder="ex.: Tesouro IPCA+ 2035"></div>
      ${resgate ? '' : `<div class="field"><label id="taxaLbl">Taxa da compra (%)</label><input name="taxa" inputmode="decimal" placeholder="ex.: 13,45"></div>
      <div class="field-row"><div class="field"><label>Cotas compradas (opcional)</label><input name="cotas" inputmode="decimal" placeholder="ex.: 0,27"></div><div class="field" id="puField"><label>Preço por cota (opcional)</label><input name="pu" inputmode="decimal" placeholder="ex.: 512,30"></div></div>
      <p class="muted small" id="cotasInfo"></p>`}
      <p class="muted small" id="tesInfo"></p>
    </div>
    ${resgate ? `<div class="move-info"><span id="moveHas"></span><button type="button" class="link" id="moveAll">tirar tudo</button></div>` : ''}
    <p class="muted small">${resgate ? 'O valor tirado volta para o seu dinheiro do mês (aparece no Balanço como “Resgatou”).' : 'Sai do seu dinheiro do mês e entra no total investido.'}</p>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">${resgate ? 'Tirar' : 'Colocar'}</button></div></div>`,
    (action, fd) => {
      const cat = fd.get('cat');
      const valor = parseAmount(String(fd.get('valor')).trim());
      if (!valor) { toast('Digite o valor'); return false; }
      const tes = isTesouroCat(cat);
      let titulo = tes ? fd.get('titulo') : null;
      if (titulo === '__outro') titulo = String(fd.get('tituloNome') || '').trim() || null;
      if (resgate && tes && titulo && held.length) {
        if (valor > hasTit(titulo) + 0.005) { toast(`Você só tem ${money(hasTit(titulo))} em ${titulo}`); return false; }
      } else if (resgate && valor > has(cat) + 0.005) { toast(`Você só tem ${money(has(cat))} em ${catById(cat).nome}`); return false; }
      const c = catById(cat);
      const ja = !resgate && !tes && !!fd.get('jaTinha');
      const created = addExpense({ desc: ja ? `Já tinha em ${c.nome}` : titulo || c.nome, valor, data: ja ? isoDate(new Date()) : fd.get('data'), cat, metodo: '', resgate });
      if (ja) created[0].jaTinha = true;
      if (!resgate && !tes && readRend) {
        const r = readRend(), base = catRend(cat);
        state.rend = state.rend || {};
        if (!state.rend[cat] && !DEFAULT_REND[cat]) state.rend[cat] = { ...r, isento: false }; // primeira vez: vira o padrão
        else if (r.ind !== base.ind || r.pct !== base.pct) created[0].rend = r;             // taxa diferente só neste aporte
        save();
      }
      if (tes && titulo) {
        const g = created[0], t = tesouroByName(titulo);
        g.titulo = titulo;
        const tx = resgate ? null : parseFloat(String(fd.get('taxa') || '').replace(',', '.'));
        if (tx != null && !isNaN(tx)) g.taxa = tx;
        const puPago = resgate ? null : parseAmount(String(fd.get('pu') || '').trim());
        const cotas = resgate ? null : parseFloat(String(fd.get('cotas') || '').replace(/\./g, '').replace(',', '.'));
        if (cotas > 0) g.cotas = cotas;
        if (puPago) g.pu = puPago;
        const pu = t && (resgate ? t.puVenda : t.puCompra);
        // quantidade de títulos: operação de hoje usa o preço oficial do dia; datas passadas usam a taxa informada
        if (!puPago && !g.cotas && pu && g.data === isoDate(new Date())) g.qtd = Math.round(valor / pu * 1e6) / 1e6;
        save();
        if (!resgate && g.data !== isoDate(new Date()) && g.taxa == null && !g.pu && !g.cotas) setTimeout(() => toast('Sem a taxa da compra não dá para calcular a valorização — dá para completar depois no Extrato'), 3200);
      }
      render();
      toast(resgate ? `${money(valor)} tirado de ${c.nome}` : ja ? `${money(valor)} adicionados a ${c.nome}, rendendo a partir de hoje` : `${money(valor)} colocado em ${c.nome}`, 'desfazer', () => {
        state.gastos = state.gastos.filter(g => g.id !== created[0].id); save(); render();
      });
    });
  const s = $('#sheetForm select[name=cat]'), v = $('#sheetForm input[name=valor]');
  const ts = $('#sheetForm select[name=titulo]'), tx = $('#sheetForm input[name=taxa]');
  let readRend = null;
  if (!resgate) {
    readRend = bindRendFields($('#rendBox'), 'r_');
    const setRend = () => {
      const r = catRend(s.value), box = $('#rendBox');
      box.hidden = isTesouroCat(s.value);
      $('select[name=r_ind]', box).value = r.ind;
      $('input[name=r_pct]', box).value = r.pct ? String(r.pct).replace('.', ',') : '';
      $('select[name=r_ind]', box).dispatchEvent(new Event('input'));
      $('input[name=r_pct]', box).dispatchEvent(new Event('input'));
    };
    s.addEventListener('change', setRend); setRend();
  }
  const useTit = () => isTesouroCat(s.value) && (resgate ? held.length > 0 : true);
  const avail = () => useTit() && resgate ? hasTit(ts.value) : has(s.value);
  const upd = () => {
    const tes = useTit();
    $('#tesBox').hidden = !tes;
    if (tes) {
      $('#tesOutro').hidden = ts.value !== '__outro';
      const t = tesouroByName(ts.value);
      const passado = $('#sheetForm input[name=data]').value < isoDate(new Date());
      if (tx) {
        // compra de hoje: já vem a taxa de hoje; compra antiga: a pessoa informa a taxa que pegou
        const hojeTx = t && t.taxaCompra != null ? String(t.taxaCompra).replace('.', ',') : '';
        if (!passado) tx.value = hojeTx; else if (tx.value === hojeTx || tx.dataset.auto === '1') tx.value = '';
        tx.dataset.auto = passado ? '' : '1';
        $('#taxaLbl').textContent = passado ? 'Taxa que você pegou na compra (%)' : 'Taxa da compra (% — já vem a de hoje)';
        tx.placeholder = passado ? 'veja no extrato da corretora' : 'ex.: 13,45';
      }
      if (tx && ts.value === '__outro') tx.value = '';
      $('#tesInfo').innerHTML = t ? [escapeHtml(TES_TIPOS[t.tipo].sobre), `Vence em ${parseISO(t.vencimento).toLocaleDateString('pt-BR')}.`, !resgate && t.minimo ? `Mínimo hoje: ${money(t.minimo)}.` : '', resgate && t.taxaVenda != null ? `Se vender hoje: ${taxaTexto(t.tipo, t.taxaVenda)} (o valor pode variar até o vencimento).` : ''].filter(Boolean).join(' ')
        : (!TESOURO ? 'Sem internet para buscar as taxas agora — digite o nome e a taxa.' : '');
    }
    if (resgate) $('#moveHas').textContent = `Você tem ${money(avail())} aí`;
  };
  s.addEventListener('change', upd);
  const ja = $('#mvJa');
  if (ja) {
    const updJa = () => {
      $('#mvJaBox').hidden = isTesouroCat(s.value);
      const on = ja.checked && !isTesouroCat(s.value);
      $('#mvData').hidden = on; $('#sheetForm input[name=data]').required = !on;
    };
    ja.addEventListener('change', updJa); s.addEventListener('change', updJa); updJa();
  }
  if (ts) ts.addEventListener('change', upd);
  $('#sheetForm input[name=data]').addEventListener('change', upd);
  const ci = $('#cotasInfo');
  if (ci) {
    const updC = () => {
      const t = tesouroByName(ts.value), val = parseAmount(String(v.value).trim());
      const ct = parseFloat(String($('#sheetForm input[name=cotas]').value).replace(/\./g, '').replace(',', '.'));
      const puIn = parseAmount(String($('#sheetForm input[name=pu]').value).trim());
      const hoje = $('#sheetForm input[name=data]').value === isoDate(new Date());
      if (val && ct > 0) ci.textContent = `= ${money(val / ct)} por cota.`;
      else if (val && puIn) ci.textContent = `= ${cotasFmt(val / puIn)}.`;
      else if (val && hoje && t && t.puCompra) ci.textContent = `Com ${money(val)} você compra ≈ ${cotasFmt(val / t.puCompra)} (1 cota hoje custa ${money(t.puCompra)}).`;
      else ci.textContent = hoje ? '' : 'Com a quantidade de cotas ou o preço por cota (estão no extrato da corretora), o cálculo fica exato. Sem eles, uso a taxa.';
    };
    ['input', 'change'].forEach(ev => $$('#sheetForm input').forEach(i => i.addEventListener(ev, updC)));
    ts.addEventListener('change', updC); updC();
  }
  upd();
  if (resgate) $('#moveAll').onclick = () => { v.value = String(avail()).replace('.', ','); };
}

function rendFields(r, prefix = '') {
  return `<div class="field-row rend-row">
      <div class="field"><label>Rende como?</label><select name="${prefix}ind">${Object.entries(REND_TIPOS).map(([k, t]) => `<option value="${k}" ${k === r.ind ? 'selected' : ''}>${t.nome}</option>`).join('')}</select></div>
      <div class="field" data-pct><label data-pct-label>${REND_TIPOS[r.ind].label}</label><input name="${prefix}pct" inputmode="decimal" value="${r.pct ? String(r.pct).replace('.', ',') : ''}"></div>
    </div>
    <p class="muted small" data-rend-info></p>`;
}
function bindRendFields(form, prefix = '') {
  const sel = $(`select[name=${prefix}ind]`, form), pct = $(`input[name=${prefix}pct]`, form);
  const box = $('[data-pct]', form), lab = $('[data-pct-label]', form), info = $('[data-rend-info]', form);
  const upd = (changed) => {
    const t = REND_TIPOS[sel.value];
    box.hidden = !t.label; lab.textContent = t.label;
    if (changed) pct.value = t.pct ? String(t.pct) : '';
    const r = { ind: sel.value, pct: parseFloat(String(pct.value).replace(',', '.')) || 0 };
    const a = annualRate(r), m = mercado();
    const ref = [m.cdi != null ? `CDI hoje ${pctFmt(m.cdi)}%` : '', m.selic != null ? `Selic ${pctFmt(m.selic)}%` : '', m.ipca != null ? `IPCA 12m ${pctFmt(m.ipca)}%` : ''].filter(Boolean).join(' · ');
    info.innerHTML = [t.ex, a != null ? `≈ <b>${pctFmt(Math.round(a * 100) / 100)}% ao ano</b> → R$ 1.000 vira ≈ ${money(1000 * (1 + a / 100))} em 1 ano (antes do IR).` : (sel.value !== 'nenhum' && !TESOURO ? 'Sem internet para buscar o CDI/Selic agora.' : ''), ref].filter(Boolean).join(' ');
  };
  sel.addEventListener('change', () => upd(true));
  pct.addEventListener('input', () => upd(false));
  upd(false);
  return () => ({ ind: sel.value, pct: parseFloat(String(pct.value).replace(',', '.')) || 0 });
}
function openRend(catId) {
  const c = catById(catId), r = catRend(catId);
  openSheet(`<h3>${c.emoji} Quanto rende ${escapeHtml(c.nome)}?</h3>
    <p class="muted small">Olhe no app do banco (ex.: “100% do CDI”). Eu uso a taxa de hoje para estimar quanto seu dinheiro vale. Vale para todos os aportes daqui, menos os que você marcou com outra taxa.</p>
    ${rendFields(r)}
    <label class="check"><input type="checkbox" name="isento" ${isentoIR(r, c) ? 'checked' : ''}> Isento de imposto de renda (LCI, LCA, poupança)</label>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      const v = read();
      state.rend = state.rend || {};
      state.rend[catId] = { ...v, isento: !!fd.get('isento') };
      save(); render(); toast('Rentabilidade salva');
    });
  const read = bindRendFields($('#sheetForm'));
}

function openSaldo(catId) {
  const c = catById(catId);
  const p = investPositions().find(x => x.c.id === catId) || { aportado: 0, atual: null };
  openSheet(`<h3>${c.emoji} ${escapeHtml(c.nome)}</h3>
    <p class="muted small">Você aplicou <b>${money(p.aportado)}</b> aqui (aportes − resgates). Abra o app do banco/corretora e informe quanto tem hoje — eu calculo o rendimento. Novos aportes e resgates são somados a partir daqui.</p>
    <div class="field"><label>Quanto tem hoje (R$)</label><input name="valor" inputmode="decimal" value="${p.atual != null ? String(p.atual).replace('.', ',') : ''}" placeholder="ex.: ${String(Math.round(p.aportado * 1.01)).replace('.', ',')}"></div>
    <div class="sheet-actions">${p.saldo ? '<button class="btn danger" value="delete">Limpar saldo</button>' : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      state.saldos = state.saldos || {};
      if (action === 'delete') { delete state.saldos[catId]; save(); render(); return; }
      const v = parseAmount(String(fd.get('valor')).trim());
      if (v == null) { toast('Valor inválido'); return false; }
      state.saldos[catId] = { valor: v, data: isoDate(new Date()), ts: Date.now() };
      save(); render(); toast('Saldo atualizado');
    });
}
