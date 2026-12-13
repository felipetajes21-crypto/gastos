/* Gastos · leitor.js: Leitor de texto e voz: números por extenso, valor, data, parcelas, forma de pagamento e categoria. */
'use strict';
VERSOES_JS.leitor = '49';

// ───────────────────────── Fala → texto ─────────────────────────
// Transforma o jeito que se fala ("gastei vinte e três reais no uber ontem",
// "café dois e cinquenta", "tênis em três vezes", "dia doze de outubro")
// no formato curto que o leitor entende ("23 reais uber ontem", "café 2,50"…).
// Vale para o microfone e também para o ditado do teclado.
const NUM_WORDS = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezasseis: 16,
  dezessete: 17, dezasete: 17, dezoito: 18, dezenove: 19, dezanove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, cincoenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400,
  quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700,
  oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900,
};
const MONTH_IDX = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
const MONEY_AFTER = new Set(['reais', 'real', 'conto', 'contos', 'pila', 'pilas', 'centavos', 'centavo', 'mil', 'vezes', 'vez', 'parcelas', 'x', 'de', 'r$']);
const placeOf = v => v >= 1000 ? 1000 : v >= 100 ? 100 : v >= 10 ? 10 : 1;

// junta "vinte e três" → 23, "mil e duzentos" → 1200, "2 mil e 500" → 2500
function numberWords(tokens) {
  const n = tokens.map(norm);
  const seqs = []; // { i, j (exclusivo), v, followedByMoney }
  for (let i = 0; i < n.length; i++) {
    const isW = t => t in NUM_WORDS;
    const isD = t => /^\d+$/.test(t);
    if (!isW(n[i]) && n[i] !== 'mil' && !(isD(n[i]) && n[i + 1] === 'mil')) continue;
    // "um"/"uma" sozinhos costumam ser artigo ("uma pizza")
    if ((n[i] === 'um' || n[i] === 'uma') && !['real', 'reais', 'mil', 'conto', 'centavo'].includes(n[i + 1])) continue;
    let total = 0, cur = 0, last = 0, j = i, words = 0;
    while (j < n.length) {
      const t = n[j];
      if (isW(t) || (isD(t) && j === i)) {
        const v = isW(t) ? NUM_WORDS[t] : +t;
        if (last && !(last > v && last % (placeOf(v) * 10) === 0)) break;
        cur += v; last = v; if (isW(t)) words++; j++;
      } else if (t === 'mil' && (cur || j === i)) {
        total += (cur || 1) * 1000; cur = 0; last = 1000; words++; j++;
      } else if (t === 'e' && last && j + 1 < n.length) {
        const nx = n[j + 1];
        const v = nx in NUM_WORDS ? NUM_WORDS[nx] : (/^\d+$/.test(nx) && words ? +nx : null);
        if (v == null || !(last > v && last % (placeOf(v) * 10) === 0)) break;
        j++; // pula o "e"; o número entra na próxima volta
        if (/^\d+$/.test(nx)) { cur += v; last = v; j++; }
      } else break;
    }
    if (!words) continue;
    seqs.push({ i, j, v: total + cur, money: MONEY_AFTER.has(n[j] || '') });
    i = j - 1;
  }
  // "dois e cinquenta" = 2,50 (duas sequências ligadas por "e", a segunda com 2 dígitos)
  for (let k = seqs.length - 1; k > 0; k--) {
    const a = seqs[k - 1], b = seqs[k];
    if (b.i === a.j + 1 && n[a.j] === 'e' && b.v >= 10 && b.v <= 99 && a.v < 1000) {
      a.v = `${a.v},${b.v}`; a.j = b.j; a.money = true; seqs.splice(k, 1);
    }
  }
  if (!seqs.length) return tokens;
  // Com dígitos no texto, só troca o que claramente é valor/parcela; sem dígitos, troca o que tiver jeito de valor
  // (ou o último número, que costuma ser o preço).
  const hasDigits = tokens.some((t, k) => /\d/.test(t) && !seqs.some(s => k >= s.i && k < s.j));
  let use = seqs.filter(s => s.money);
  if (!hasDigits) {
    // só palavras: "vinte no uber, trinta e cinco no ifood" → cada número antes de "no/na/em…" é um valor;
    // "trezentos em três vezes" / "três parcelas de setenta" → além das parcelas, o valor também
    const parcela = s => ['vezes', 'vez', 'parcelas', 'x'].includes(n[s.j] || '');
    const liga = s => ['no', 'na', 'em', 'do', 'da', 'pro', 'pra', 'com', 'pelo', 'pela', 'via'].includes(n[s.j] || '');
    for (const s of seqs) if (!use.includes(s) && liga(s)) use.push(s);
    if (!use.some(s => !parcela(s))) { const ult = [...seqs].reverse().find(s => !parcela(s)); if (ult) use.push(ult); }
    use.sort((a, b) => a.i - b.i);
  }
  const out = [];
  for (let k = 0; k < tokens.length; k++) {
    const s = use.find(s => s.i === k);
    if (s) { out.push(String(s.v)); k = s.j - 1; } else out.push(tokens[k]);
  }
  return out;
}

const METHOD_WORDS = ['pix', 'credito', 'debito', 'dinheiro', 'cartao', 'vale', 'boleto', 'vr', 'va'];
const DATE_WORDS = ['hoje', 'ontem', 'anteontem', ...WEEKDAYS];

function falaParaTexto(text) {
  let s = ' ' + (text || '').replace(/\s+/g, ' ').trim() + ' ';
  if (!s.trim()) return '';
  s = s.replace(/(\d)\s*%/g, '$1%')
    .replace(/\bpor\s+cento\b/gi, '%')
    .replace(/\b(?:contos?|pilas?|mangos?)\b/gi, 'reais')
    .replace(/\bR\$\s*/gi, 'r$');
  let tokens = s.trim().split(' ');
  tokens = numberWords(tokens);
  s = ' ' + tokens.join(' ') + ' ';
  const tail = '(?=\\s+(?:(?:no|na|via|pelo|pela|em|de|com)\\s+)?(?:pix|cr[eé]dito|d[eé]bito|dinheiro|cart[aã]o|vale|boleto|hoje|ontem|anteontem|reais)\\b|\\s*$)';
  s = s
    // "café 2 e 50" (no fim ou antes de pix/ontem…) = 2,50
    .replace(new RegExp('(?<![\\d,.])(\\d{1,3})\\s+e\\s+(\\d{2})' + tail, 'gi'), '$1,$2')
    // "2 vírgula 50" / "dois e cinquenta centavos" / "10 reais e 50 centavos" / "50 centavos"
    .replace(/(\d+)\s+v[ií]rgula\s+(\d{1,2})\b/gi, '$1,$2')
    .replace(/(\d+)\s+(?:reais|real)\s+e\s+(\d{1,2})(?:\s+centavos?)?(?=\s)/gi, (_, a, b) => `${a},${b.padStart(2, '0')} reais`)
    .replace(/(\d+)\s+e\s+(\d{1,2})\s+centavos?(?=\s)/gi, (_, a, b) => `${a},${b.padStart(2, '0')}`)
    .replace(/(?<![\d,])(\d{1,2})\s+centavos?(?=\s)/gi, (_, b) => `0,${b.padStart(2, '0')}`)
    // parcelas: "em 3 vezes", "parcelado em 10", "3 parcelas", "em 3x"
    .replace(/\s(?:parcelad[oa]s?|dividid[oa]s?)\s+(?:em\s+)?(\d{1,2})(?:\s*(?:x|vezes|parcelas))?(?=\s)/gi, ' $1x')
    .replace(/\s(?:em\s+)?(\d{1,2})\s+(?:vezes|parcelas)(?:\s+(?:no|na)\s+(cart[aã]o|cr[eé]dito))?(?=\s)/gi, (_, a, c) => ` ${a}x${c ? ' crédito' : ''}`)
    // "3x de 70", "3 parcelas de 70 reais" = 70 em cada parcela (total 210)
    .replace(/\s(\d{1,2})x(\s+cr[eé]dito)?\s+de\s+((?:r\$)?\d[\d.,]*)(?:\s+(?:reais|real))?(?=\s)/gi, ' $1x$2 $3 reais cada')
    // datas: "dia 12 de outubro (de 2026)", "12 de outubro"
    .replace(/\s(?:dia\s+)?(\d{1,2})\s+de\s+([a-zç]+)(?:\s+de\s+(\d{4}))?(?=\s)/gi, (m, d, mes, y) => {
      const mi = MONTH_IDX[norm(mes)];
      return mi ? ` ${d}/${mi}${y ? '/' + y : ''}` : m;
    })
    // "sexta passada", "na última sexta", "semana passada" (sem dia: tira só o "passada")
    .replace(/\s(?:n[ao]\s+)?[uú]ltim[ao]\s+(?=(?:domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)\b)/gi, ' ')
    .replace(/\b((?:domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)(?:-feira| feira)?)\s+passad[oa]\b/gi, '$1')
    // verbos e ligações que não fazem parte da descrição
    .replace(/^\s(?:eu\s+|a[ií]\s+)?(?:foi|deu)\s+/i, ' ')
    .replace(/\s(?:eu\s+)?(?:gastei|paguei|comprei|torrei)\s+(?:(?:um|uma)\s+(?=\D))?/gi, ' ')
    .replace(/\s(?:deu|custou|saiu|ficou|foi|por|de|com)\s+(?=(?:r\$)?\d)/gi, ' ')
    .replace(/\s(?:reais|real)\s+(?:de|em|com|no|na)\s+/gi, ' reais ');
  return s.replace(/\s+/g, ' ').trim();
}

// "20 no uber e 35 no ifood" → ["20 no uber", "35 no ifood"].
// Só separa se cada parte tiver um valor; partes sem valor juntam com a próxima ("pão e leite 12").
// "12 reais vôlei 40 reais mercado 30 lanche" (sem "e" nem vírgula, como sai da fala)
// → ["12 reais vôlei", "40 reais mercado", "30 lanche"]. Cada valor começa (ou termina) um lançamento.
const SEG_LIGA = ['no', 'na', 'via', 'pelo', 'pela', 'em', 'de', 'com'];
function splitByAmounts(text) {
  const tk = text.split(' ');
  const n = tk.map(norm);
  const isMoneyWord = t => ['reais', 'real', 'rs'].includes(t);
  const amounts = [];
  tk.forEach((t, i) => {
    if (parseAmount(t) == null) return;
    if (/^20\d\d$/.test(t) && /(prefixado|ipca|selic|renda|educa|tesouro|semestrais|extra|igpm)/.test(n[i - 1] || '')) return;
    if (n[i - 1] === 'dia') return;
    const marked = /^r\$/i.test(t) || isMoneyWord(n[i + 1] || '');
    // número pequeno colado numa palavra costuma ser quantidade ("2 pães"), não preço
    if (!marked && parseAmount(t) <= 10 && /^\d+$/.test(t) && i > 0 && n[i + 1] && !/\d/.test(n[i + 1]) && !isMoneyWord(n[i + 1])) return;
    amounts.push({ i, marked });
  });
  // com valores marcados ("R$", "reais") só eles contam; senão, os números soltos
  const use = amounts.filter(a => a.marked).length >= 2 ? amounts.filter(a => a.marked) : amounts;
  if (use.length < 2) return [text];
  // o texto começa pelo valor? (ignorando "recebi", "gastei"…)
  let first = 0;
  const lead = [...TRIGGERS.entrada, ...TRIGGERS.invest, ...TRIGGERS.resgate, 'gastei', 'paguei', 'comprei', 'eu', ...SEG_LIGA];
  while (first < n.length && lead.includes(n[first])) first++;
  const valorPrimeiro = use[0].i === first;
  const cuts = [];
  if (valorPrimeiro) {
    for (const a of use.slice(1)) cuts.push(a.i);
  } else {
    for (const a of use.slice(0, -1)) {
      let j = a.i + 1;
      if (isMoneyWord(n[j] || '')) j++;
      // "vôlei 12 no pix mercado 40": pix/ontem ficam com o anterior
      while (j < n.length) {
        if (METHOD_WORDS.includes(n[j]) || DATE_WORDS.includes(n[j].replace(/-feira$/, ''))) j++;
        else if (SEG_LIGA.includes(n[j]) && n[j + 1] && METHOD_WORDS.includes(n[j + 1])) j += 2;
        else break;
      }
      cuts.push(j);
    }
  }
  const segs = [];
  let s = 0;
  for (const c of cuts) { segs.push(tk.slice(s, c).join(' ')); s = c; }
  segs.push(tk.slice(s).join(' '));
  // só separa se todo pedaço tiver valor e alguma descrição
  const ok = segs.every(x => { const p = parseText(x); return p.valor != null && p.desc; });
  return ok ? segs : [text];
}

function splitEntries(text) {
  const t = falaParaTexto(text);
  const parts = t.split(/\s*(?:[,;.]\s+|\s+e\s+(?:tamb[eé]m\s+|depois\s+|mais\s+)?|\s+depois\s+|\s+mais\s+(?=(?:r\$)?\d))/i).filter(Boolean)
    .flatMap(splitByAmounts);
  if (parts.length < 2) return [text];
  const hasVal = p => parseText(p).valor != null;
  const out = [];
  let carry = '';
  for (const p of parts) {
    const cand = carry ? carry + ' e ' + p : p;
    if (hasVal(p)) { out.push(cand); carry = ''; } else carry = cand;
  }
  if (carry) { if (out.length) out[out.length - 1] += ' e ' + carry; else out.push(carry); }
  return out.length > 1 ? out : [text];
}

// Vários lançamentos numa frase: as partes herdam o tipo ("recebi…") e a data ("ontem…") da anterior.
function parseMany(text) {
  const items = splitEntries(text).map(t => ({ text: t, p: parseText(t) }));
  for (let k = 1; k < items.length; k++) {
    const prev = items[k - 1].p, p = items[k].p;
    if (!p.tipo && prev.tipo) { p.tipo = prev.tipo; p.resgate = prev.resgate; }
    if (!p.dataDita && prev.dataDita) { p.data = prev.data; p.dataDita = true; }
  }
  return items;
}

// ───────────────────────── Interpretação do texto ─────────────────────────
function parseAmount(tok) {
  let t = tok.replace(/^r\$/i, '').replace(/reais$/i, '');
  if (!/^\d[\d.,]*$/.test(t)) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); // 1.234,56
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t)) t = t.replace(/,/g, ''); // 1,234.56
  else if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.');
  else if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const v = parseFloat(t);
  return isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null;
}

function parseText(text) {
  const out = { valor: null, data: isoDate(new Date()), metodo: '', parcelas: 1, desc: '', tipo: null, resgate: false };
  let raw = falaParaTexto(text);
  if (!raw) return out;
  // "+50 pix do joão" = entrada
  if (/^\+/.test(raw)) { out.tipo = 'entrada'; raw = raw.replace(/^\+\s*/, ''); }
  // Rentabilidade: "110% do cdi", "100% da selic", "13% ao ano", "ipca + 6%"
  raw = raw.replace(/(\d)\s+%/g, '$1%');
  let rm;
  if ((rm = raw.match(/(\d+(?:[.,]\d+)?)%\s*(?:do|da|de)?\s*(cdi|selic)\b/i))) out.rend = { ind: norm(rm[2]), pct: parseFloat(rm[1].replace(',', '.')) };
  else if ((rm = raw.match(/ipca\s*\+\s*(\d{1,2}(?:[.,]\d+)?)%/i))) out.rend = { ind: 'ipca', pct: parseFloat(rm[1].replace(',', '.')) };
  else if ((rm = raw.match(/(?:pre(?:fixado)?\s*)?(\d{1,2}(?:[.,]\d+)?)%\s*(?:a\.?\s*a\.?|ao ano)/i))) out.rend = { ind: 'pre', pct: parseFloat(rm[1].replace(',', '.')) };
  if (rm && out.rend) raw = raw.replace(rm[0], ' ').replace(/\s+/g, ' ').trim();
  // cotas: "2,5 cotas" / "3 títulos"
  if ((rm = raw.match(/(\d+(?:[.,]\d+)?)\s*(?:cotas?|t[ií]tulos?)\b/i))) { out.cotas = parseFloat(rm[1].replace(',', '.')); raw = raw.replace(rm[0], ' ').replace(/\s+/g, ' ').trim(); }
  // taxa solta de Tesouro: "tesouro prefixado 2031 a 13,2%"
  if (!out.rend && /tesouro|prefixado|ipca|selic|renda\+|educa/i.test(raw) && (rm = raw.match(/(?:\b(?:a|taxa(?: de)?)\s+)?(\d{1,2}(?:[.,]\d+)?)%/i))) {
    out.taxaTes = parseFloat(rm[1].replace(',', '.'));
    raw = raw.replace(rm[0], ' ').replace(/\s+/g, ' ').trim();
  }
  // "r$ 20" → "r$20"
  raw = raw.replace(/r\$\s+(?=\d)/gi, 'r$')
    .replace(/[()\[\]]/g, ' ')                       // "(01/07)" → " 01/07 "
    .replace(/\s+/g, ' ').trim();
  let tokens = raw.split(' ');
  const keep = new Array(tokens.length).fill(true);
  const n = tokens.map(norm);

  // Tipo: "recebi", "guardei", "resgatei"…
  const filler = ['na', 'no', 'nas', 'nos', 'em', 'da', 'do', 'de', 'pra', 'para', 'pro', 'o', 'a', 'meu', 'minha', 'meus', 'minhas'];
  n.forEach((t, i) => {
    let found = null;
    if (TRIGGERS.entrada.includes(t)) found = 'entrada';
    else if (TRIGGERS.invest.includes(t)) found = 'invest';
    else if (TRIGGERS.resgate.includes(t)) { found = 'invest'; out.resgate = true; }
    if (!found) return;
    out.tipo = found; keep[i] = false;
    for (let k = i + 1; k < n.length && filler.includes(n[k]); k++) keep[k] = false;
  });

  // Formas de pagamento (inclui expressões de 2-3 palavras)
  const notMethodBefore = ['fatura', 'pagar', 'pagamento', 'o', 'do', 'da', 'para', 'pro', 'meu', 'novo', 'anuidade'];
  const skipped = new Set();
  for (let i = 0; i < n.length; i++) {
    for (const [mid, m] of Object.entries(METHODS)) {
      for (const p of m.palavras) {
        const parts = p.split(' ');
        if (parts.every((w, k) => n[i + k] === w)) {
          if (skipped.has(i) || (i > 0 && notMethodBefore.includes(n[i - 1]))) { for (let k = 0; k < parts.length; k++) skipped.add(i + k); continue; }
          // "no crédito" / "via pix" / "cartao de credito"
          if (!out.metodo || parts.length > 1) out.metodo = mid;
          for (let k = 0; k < parts.length; k++) if (!skipped.has(i + k)) keep[i + k] = false;
          if (i > 0 && ['no', 'na', 'via', 'pelo', 'pela', 'com', 'em', 'de'].includes(n[i - 1])) keep[i - 1] = false;
        }
      }
    }
  }
  // Cartão pelo nome ("ifood 45 nubank", "uber 20 no inter"): crédito nesse cartão
  const cc = typeof cartaoNoTexto === 'function' && typeof state !== 'undefined' && state ? cartaoNoTexto(n, keep) : null;
  if (cc) { out.metodo = 'credito'; out.cartao = cc; }
  // "ifood" deve ficar na descrição mesmo que exista "ifood beneficios"
  // Parcelas: 3x, 10x
  n.forEach((t, i) => { const m = t.match(/^(\d{1,2})x$/); if (m && +m[1] > 1) { out.parcelas = +m[1]; keep[i] = false; if (n[i - 1] === 'em') keep[i - 1] = false; } });
  // "70 cada" / "70 por mês" / "70 por parcela": o valor é de cada parcela
  let porParcela = false;
  n.forEach((t, i) => {
    if (!keep[i]) return;
    if (t === 'cada' || t === 'mensais') { porParcela = true; keep[i] = false; }
    else if (t === 'por' && ['mes', 'parcela'].includes(n[i + 1])) { porParcela = true; keep[i] = keep[i + 1] = false; }
  });

  // Datas
  const now = new Date();
  n.forEach((t, i) => {
    if (!keep[i]) return;
    let d = null;
    if (t === 'hoje') d = now;
    else if (t === 'ontem') d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    else if (t === 'anteontem') d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2);
    else if (WEEKDAYS.includes(t.replace(/-feira$/, ''))) {
      const wd = WEEKDAYS.indexOf(t.replace(/-feira$/, ''));
      let diff = (now.getDay() - wd + 7) % 7; if (diff === 0) diff = 7;
      d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff);
      if (n[i + 1] === 'feira') keep[i + 1] = false;
    } else {
      const m = t.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
      if (m) {
        let y = m[3] ? +m[3] : now.getFullYear(); if (y < 100) y += 2000;
        d = new Date(y, +m[2] - 1, +m[1]);
        if (!m[3] && d > now) d.setFullYear(y - 1);
        if (isNaN(d)) d = null;
      } else {
        const m2 = t.match(/^dia$/) && n[i + 1] && n[i + 1].match(/^(\d{1,2})$/);
        if (m2) { d = new Date(now.getFullYear(), now.getMonth(), +m2[1]); if (d > now) d.setMonth(d.getMonth() - 1); keep[i + 1] = false; }
      }
    }
    if (d) { out.data = isoDate(d); out.dataDita = true; keep[i] = false; if (['em', 'no'].includes(n[i - 1])) keep[i - 1] = false; }
  });

  // Valor: prefere token com R$ ou com centavos; senão o último número.
  let best = -1, bestScore = -1;
  tokens.forEach((t, i) => {
    if (!keep[i]) return;
    const v = parseAmount(t);
    if (v == null) return;
    if (/^20\d\d$/.test(t) && /(prefixado|ipca|selic|renda|educa|tesouro|semestrais|extra|igpm)/.test(n[i - 1] || '')) return;
    let score = i / 100; // mais à direita ganha em empate
    if (/^r\$/i.test(t) || /reais$/i.test(t) || /^(reais|real|rs)$/.test(n[i + 1] || '')) score += 10;
    if (/[.,]\d{1,2}$/.test(t)) score += 5;
    // número colado em nome conhecido (ex.: "99 food", "99 pop") não é valor se houver outro
    if (score > bestScore) { bestScore = score; best = i; }
  });
  if (best >= 0) { out.valor = parseAmount(tokens[best]); keep[best] = false; if (/^(reais|real|rs)$/.test(n[best + 1] || '')) keep[best + 1] = false; }
  if (porParcela && out.parcelas > 1 && out.valor) { out.valorParcela = out.valor; out.valor = Math.round(out.valor * out.parcelas * 100) / 100; }

  let desc = tokens.filter((_, i) => keep[i]).join(' ').replace(/^(no|na|em|de|da|do|com|o|a|os|as|um|uma)\s+/i, '').trim();
  // "R$275 cartão" sozinho = pagamento da fatura, não forma de pagamento
  if (!desc && out.metodo === 'credito') { desc = tokens.filter((_, i) => !keep[i] && /^cart/i.test(n[i])).join(' ') || 'Cartão'; out.metodo = ''; delete out.cartao; }
  out.desc = desc ? desc[0].toUpperCase() + desc.slice(1) : '';
  return out;
}

// ───────────────────────── Categorização automática ─────────────────────────
function wordsOf(s) { return norm(s).replace(/[^a-z0-9+&\s]/g, ' ').split(/\s+/).filter(w => w.length >= 2 && !STOPWORDS.has(w)); }

// tipo: 'gasto' | 'entrada' | 'invest' restringe as categorias; sem tipo, procura em todas
// (com leve preferência por gastos, que são a maioria dos lançamentos).
function categorize(desc, tipo) {
  const text = norm(String(desc || '').replace(/#[^\s#]+/g, ' '));
  const fallback = tipo ? TIPOS[tipo].outros : 'outros';
  const allowed = c => !tipo || tipoCat(c) === tipo;
  if (!text) return { cat: fallback, certeza: 0 };
  const learnedPhrase = state.aprendido.frases[text];
  const lc = state.categorias.find(c => c.id === learnedPhrase);
  if (lc && allowed(lc)) return { cat: learnedPhrase, certeza: 1, porque: 'você já usou' };

  const scores = {};
  const add = (id, v) => { scores[id] = (scores[id] || 0) + v; };
  const clean = text.replace(/[^a-z0-9+&]/g, ' ').replace(/\s+/g, ' ');
  // também compara a versão no singular ("cafés" → "cafe", "pães" → "pao")
  const singular = clean.split(' ').map(w => w.length > 3 ? w.replace(/[oa]es$/, 'ao').replace(/(?<=[aeiou])s$/, '') : w).join(' ');
  const padded = ' ' + clean + ' | ' + singular + ' ';
  for (const c of state.categorias) {
    if (!allowed(c)) continue;
    const w = !tipo && tipoCat(c) !== 'gasto' ? 0.85 : 1;
    for (const p of c.palavras || []) {
      const kw = norm(p);
      if (kw && padded.includes(' ' + kw + ' ')) add(c.id, (2 + kw.length / 8) * w);
    }
  }
  for (const w of wordsOf(desc)) {
    const counts = state.aprendido.palavras[w];
    if (!counts) continue;
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    for (const [id, cnt] of Object.entries(counts)) add(id, 3 * cnt / total + Math.min(cnt, 5) * 0.2);
  }
  let best = fallback, bs = 0;
  for (const [id, s] of Object.entries(scores)) { const c = state.categorias.find(x => x.id === id); if (s > bs && c && allowed(c)) { bs = s; best = id; } }
  return { cat: best, certeza: bs ? Math.min(1, bs / 4) : 0 };
}

function learn(desc, cat, oldCat) {
  const text = norm(desc);
  if (!text) return;
  state.aprendido.frases[text] = cat;
  for (const w of wordsOf(desc)) {
    if (/^\d+$/.test(w)) continue;
    const m = state.aprendido.palavras[w] || (state.aprendido.palavras[w] = {});
    // ao corrigir, esquece a associação antiga
    if (oldCat && oldCat !== cat && m[oldCat]) { m[oldCat]--; if (!m[oldCat]) delete m[oldCat]; }
    if (!Object.values(TIPOS).some(t => t.outros === cat)) m[cat] = (m[cat] || 0) + 1;
    if (!Object.keys(m).length) delete state.aprendido.palavras[w];
  }
}

// ───────────────────────── Operações ─────────────────────────
function addExpense({ desc, valor, data, cat, metodo, parcelas = 1, nota = '', resgate = false, cartao = null }) {
  const created = [];
  const group = parcelas > 1 ? uid() : undefined;
  const base = parseISO(data);
  const each = Math.round((valor / parcelas) * 100) / 100;
  for (let k = 0; k < parcelas; k++) {
    const d = new Date(base.getFullYear(), base.getMonth() + k, Math.min(base.getDate(), new Date(base.getFullYear(), base.getMonth() + k + 1, 0).getDate()));
    // última parcela absorve o arredondamento
    const v = k === parcelas - 1 ? Math.round((valor - each * (parcelas - 1)) * 100) / 100 : each;
    const g = { id: uid(), desc: parcelas > 1 ? `${desc} (${k + 1}/${parcelas})` : desc, valor: v, data: isoDate(d), cat, metodo, nota, criado: Date.now() };
    if (group) g.grupo = group;
    if (resgate) g.resgate = true;
    if (cartao && metodo === 'credito') g.cartao = cartao;
    state.gastos.push(g);
    created.push(g);
  }
  learn(desc, cat);
  save();
  return created;
}

function runRecurring() {
  const now = new Date();
  let added = 0;
  for (const f of state.fixos) {
    // lança o mês atual (e o anterior, caso o app não tenha sido aberto)
    for (const off of [-1, 0]) {
      const mk = shiftMonth(monthKey(now), off);
      const key = `${f.id}@${mk}`;
      if (state.fixosLancados[key]) continue;
      if (f.inicio && mk < f.inicio) continue;
      const [y, m] = mk.split('-').map(Number);
      const day = Math.min(f.dia || 1, daysInMonth(mk));
      const d = new Date(y, m - 1, day);
      if (d > now) continue;
      state.gastos.push({ id: uid(), desc: f.desc, valor: f.valor, data: isoDate(d), cat: f.cat, metodo: f.metodo || '', criado: Date.now(), fixo: f.id });
      state.fixosLancados[key] = true;
      added++;
    }
  }
  if (added) { save(); toast(`${added} lançamento${added > 1 ? 's' : ''} fixo${added > 1 ? 's' : ''} feito${added > 1 ? 's' : ''} automaticamente`); }
}

// inMonth = só gastos (orçamento, análise, previsão); ofType/allMonth para o resto
const inMonth = (key) => state.gastos.filter(g => g.data.startsWith(key) && tipoOf(g) === 'gasto');
const ofType = (key, t) => state.gastos.filter(g => g.data.startsWith(key) && tipoOf(g) === t);
const allMonth = (key) => state.gastos.filter(g => g.data.startsWith(key));
const sumSigned = arr => Math.round(arr.reduce((a, g) => a + signed(g), 0) * 100) / 100;
const sum = arr => Math.round(arr.reduce((a, g) => a + g.valor, 0) * 100) / 100;
