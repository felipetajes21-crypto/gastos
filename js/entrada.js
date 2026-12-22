/* Gastos · entrada.js: Entrada rápida (prévia, vários lançamentos) e microfone. */
'use strict';
VERSOES_JS.entrada = '55';

// ───────────────────────── Entrada rápida ─────────────────────────
// a linha de exemplos embaixo da caixa some depois dos primeiros lançamentos
const mostrarDica = () => state.gastos.length < 5;

// número que "conta" até o valor novo (respeita quem prefere menos movimento)
function animarValor(el, valor, prefixo = '') {
  const de = +el.dataset.v || 0;
  el.dataset.v = valor;
  const calmo = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calmo || de === valor || typeof requestAnimationFrame === 'undefined') { el.innerHTML = prefixo + moneyHtml(valor); return; }
  const t0 = performance.now(), dur = 550;
  cancelAnimationFrame(+el.dataset.raf || 0);
  const passo = t => {
    const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.innerHTML = prefixo + moneyHtml(de + (valor - de) * e);
    if (p < 1) el.dataset.raf = requestAnimationFrame(passo);
  };
  el.dataset.raf = requestAnimationFrame(passo);
}
let pending = null; // { parsed, cat, catManual }

function updatePreview() {
  const text = $('#quickInput').value;
  const box = $('#preview');
  if (!text.trim()) { box.hidden = true; $('#quickHint').hidden = !mostrarDica(); pending = null; multi = null; return; }
  const ordem = typeof lerOrdem === 'function' && temCarteira() ? lerOrdem(text) : null;
  if (ordem) {
    pending = { ordem }; multi = null;
    updateSeg('invest');
    box.innerHTML = ordemPrevia(ordem); box.hidden = false; $('#quickHint').hidden = true;
    return;
  }
  const items = parseMany(text);
  if (items.length > 1) { pending = null; renderMulti(items); return; }
  multi = null;
  const p = items[0].p;
  const hint = ui.tipoForce || p.tipo;
  const auto = categorize(p.desc, hint || undefined);
  if (pending && pending.catManual && hint && tipoCat(catById(pending.cat)) !== hint) pending.catManual = false;
  if (!pending || !pending.catManual) pending = { parsed: p, cat: auto.cat, catManual: false };
  else pending.parsed = p;
  const c = catById(pending.cat);
  const tipo = tipoCat(c);
  pending.tipo = tipo;
  pending.resgate = tipo === 'invest' && p.resgate;
  updateSeg(tipo);
  const parts = [];
  const sign = tipo === 'entrada' ? '+' : '';
  parts.push(`<span class="chip value ${tipo}">${p.valor ? sign + money(p.valor) : 'sem valor'}</span>`);
  if (tipo !== 'gasto') parts.push(`<span class="chip">${pending.resgate ? ic('entrada', 'ic-sm') + ' Resgate' : ic(TIPOS[tipo].icone, 'ic-sm') + ' ' + TIPOS[tipo].nome}</span>`);
  if (p.parcelas > 1 && p.valor && tipo === 'gasto') parts.push(`<span class="chip">${ic('parcelas', 'ic-sm')} ${p.parcelas}× de ${money(p.valor / p.parcelas)}</span>`);
  parts.push(`<button type="button" class="chip" id="previewCat" title="Trocar categoria">${badge(c, 'xs')}${escapeHtml(c.nome)} ${ic('baixo', 'ic-sm seta')}</button>`);
  parts.push(`<span class="chip">${ic('calendario', 'ic-sm')} ${relDay(p.data)}</span>`);
  if (p.metodo) parts.push(chipMetodo(p));
  if (tipo === 'invest' && !isTesouroCat(pending.cat)) {
    const r = p.rend || catRend(pending.cat);
    if (r.ind !== 'nenhum' && !p.resgate) parts.push(`<span class="chip">${ic('investir', 'ic-sm')} ${escapeHtml(rendTexto(r, false))}</span>`);
  }
  if (tipo === 'invest' && isTesouroCat(pending.cat)) {
    const t = matchTitulo(text);
    const txInf = p.taxaTes ?? (p.rend && p.rend.pct < 30 ? p.rend.pct : null);
    const txShow = txInf ?? (p.data === isoDate(new Date()) ? t && t.taxaCompra : null);
    parts.push(t ? `<span class="chip">${ic('banco', 'ic-sm')} ${escapeHtml(t.nome.replace(/^Tesouro /, ''))}${txShow != null && !p.resgate ? ' · comprou a ' + taxaTexto(t.tipo, txShow) : ''}${p.cotas ? ' · ' + cotasFmt(p.cotas) : ''}</span>` : `<span class="chip">${ic('banco', 'ic-sm')} qual título? ex.: “ipca 2035”</span>`);
  }
  if (p.desc) parts.push(`<span class="chip">“${escapeHtml(p.desc)}”</span>`);
  box.innerHTML = parts.join('');
  box.hidden = false;
  $('#quickHint').hidden = true;
  $('#previewCat').onclick = () => toggleCatPicker();
}

// Vários lançamentos de uma vez ("uber 20, ifood 35 e mercado 150")
let multi = null; // [{ text, p, cat, manual }]
function renderMulti(items) {
  const box = $('#preview');
  const old = multi || [];
  multi = items.map((it, k) => {
    const hint = ui.tipoForce || it.p.tipo || undefined;
    const o = old[k];
    const keep = o && o.manual && (!hint || tipoCat(catById(o.cat)) === hint);
    return { ...it, cat: keep ? o.cat : categorize(it.p.desc, hint).cat, manual: !!keep };
  });
  const total = multi.reduce((s, m) => s + (m.p.valor || 0), 0);
  updateSeg(ui.tipoForce);
  box.innerHTML = `<div class="multi-head">${ic('extrato', 'ic-sm')} ${multi.length} lançamentos · ${money(total)}</div>` + multi.map((m, k) => {
    const c = catById(m.cat), tipo = tipoCat(c), p = m.p;
    const chips = [`<span class="chip value ${tipo}">${p.valor ? (tipo === 'entrada' ? '+' : '') + money(p.valor) : 'sem valor'}</span>`,
      `<button type="button" class="chip" data-mcat="${k}">${badge(c, 'xs')}${escapeHtml(c.nome)} ${ic('baixo', 'ic-sm seta')}</button>`];
    if (p.data !== isoDate(new Date())) chips.push(`<span class="chip">${ic('calendario', 'ic-sm')} ${relDay(p.data)}</span>`);
    if (p.metodo) chips.push(chipMetodo(p));
    if (p.parcelas > 1 && tipo === 'gasto') chips.push(`<span class="chip">${ic('parcelas', 'ic-sm')} ${p.parcelas}×</span>`);
    if (p.desc) chips.push(`<span class="chip">“${escapeHtml(p.desc)}”</span>`);
    return `<div class="multi-row" data-row="${k}">${chips.join('')}</div>`;
  }).join('');
  box.hidden = false;
  $('#quickHint').hidden = true;
  $$('[data-mcat]', box).forEach(b => b.onclick = () => {
    const k = +b.dataset.mcat, row = b.closest('.multi-row');
    const ex = $('.cat-picker', box); const same = ex && ex.dataset.k == k;
    if (ex) ex.remove();
    if (same) return;
    const picker = document.createElement('div');
    picker.className = 'cat-picker'; picker.dataset.k = k;
    for (const c of catsOf(tipoCat(catById(multi[k].cat)))) {
      const cb = document.createElement('button');
      cb.type = 'button'; cb.className = 'chip' + (c.id === multi[k].cat ? ' sel' : '');
      cb.innerHTML = `${badge(c, 'xs')}${escapeHtml(c.nome)}`;
      cb.onclick = () => { multi[k].cat = c.id; multi[k].manual = true; renderMulti(multi); };
      picker.appendChild(cb);
    }
    row.after(picker);
  });
}

// Seletor Gasto / Entrada / Investir: mostra o tipo detectado; tocar força o tipo.
function updateSeg(tipo) {
  $$('#tipoSeg button').forEach(b => {
    b.classList.toggle('sel', b.dataset.tipo === tipo);
    b.setAttribute('aria-pressed', b.dataset.tipo === tipo);
  });
}

function toggleCatPicker() {
  const box = $('#preview');
  const ex = $('.cat-picker', box);
  if (ex) { ex.remove(); return; }
  const picker = document.createElement('div');
  picker.className = 'cat-picker';
  for (const c of catsOf(pending.tipo || 'gasto')) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (c.id === pending.cat ? ' sel' : '');
    b.innerHTML = `${badge(c, 'xs')}${escapeHtml(c.nome)}`;
    b.onclick = () => { pending.cat = c.id; pending.catManual = true; updatePreview(); $('#quickInput').focus(); };
    picker.appendChild(b);
  }
  box.appendChild(picker);
}

function submitQuick(e) {
  e.preventDefault();
  const input = $('#quickInput');
  if (!input.value.trim()) { input.focus(); return; }
  pararMic();
  if (!pending && !multi) updatePreview();
  let created, msg;
  if (pending && pending.ordem) {
    const r = lancarOrdemTexto(pending.ordem);
    input.value = ''; pending = null; ui.tipoForce = null; updatePreview(); updateSeg(null);
    if (!r) return;
    if (voz.falou) { falar(r.msg); voz.falou = false; }
    toast(r.msg, 'desfazer', () => { state.gastos = state.gastos.filter(x => x !== r.g); sincronizarProventos(); save(); render(); });
    render(); input.focus();
    return;
  }
  if (multi) {
    const semValor = multi.filter(m => !m.p.valor);
    if (semValor.length) { toast(`Faltou o valor em “${semValor[0].p.desc || semValor[0].text}”`); input.focus(); return; }
    created = [];
    for (const m of multi) created.push(...commitEntry(m.text, m.p, m.cat));
    const total = multi.reduce((s, m) => s + m.p.valor, 0);
    msg = `${multi.length} lançamentos · ${money(total)}`;
  } else {
    const p = pending.parsed;
    if (!p.valor) { toast('Faltou o valor — ex.: “almoço 32,90”'); input.focus(); return; }
    created = commitEntry(input.value, p, pending.cat);
    const tipo = pending.tipo || 'gasto', resgate = !!pending.resgate;
    const c = catById(created[0].cat);
    msg = tipo === 'entrada' ? `+${money(p.valor)} em ${c.nome}`
      : tipo === 'invest' ? (resgate ? `${money(p.valor)} resgatado de ${c.nome}` : `${money(p.valor)} investido em ${c.nome}`)
      : `${money(p.valor)} em ${c.nome}`;
  }
  msg += avisoOrcamento();
  input.value = '';
  pending = null;
  multi = null;
  ui.tipoForce = null;
  updatePreview();
  updateSeg(null);
  if (voz.falou) { falar(msg); voz.falou = false; }
  if (navigator.vibrate) navigator.vibrate(10);
  toast(msg, 'desfazer', () => {
    const ids = new Set(created.map(g => g.id));
    state.gastos = state.gastos.filter(g => !ids.has(g.id));
    save(); render();
  });
  if (created[0].data.slice(0, 7) !== ui.month) ui.month = created[0].data.slice(0, 7);
  render();
  if (RAPIDO && ui.compraId && NATIVO && typeof NATIVO.removerCompra === 'function') { NATIVO.removerCompra(ui.compraId); ui.compraId = null; }   // veio do aviso do banco: sai da caixa
  if (RAPIDO && NATIVO && NATIVO.fechar) { $('#rapidoOk').innerHTML = ic('ok') + escapeHtml(msg); $('#rapidoOk').hidden = false; setTimeout(() => NATIVO.fechar(), 900); return; }
  input.focus();
}

// forma de pagamento na prévia; no crédito com mais de um cartão (ou o nome dele no texto), mostra qual
function chipMetodo(p) {
  const cs = p.metodo === 'credito' && typeof cartoes === 'function' ? cartoes() : [];
  if (cs.length && (p.cartao || cs.length > 1)) { const c = cartaoById(p.cartao); return `<span class="chip">${cartaoImg(c, 'xs')} ${escapeHtml(nomeCartao(c))}</span>`; }
  return `<span class="chip">${ic(ICONE_METODO[p.metodo], 'ic-sm')} ${METHODS[p.metodo].nome}</span>`;
}
// Salva um lançamento já interpretado (usado pela entrada rápida, uma ou várias linhas)
function commitEntry(text, p, cat) {
  const desc = p.desc || catById(cat).nome;
  const tipo = tipoCat(catById(cat)) || 'gasto';
  const resgate = tipo === 'invest' && !!p.resgate;
  const tTes = tipo === 'invest' && isTesouroCat(cat) ? matchTitulo(text) : null;
  const created = addExpense({ desc: tTes ? tTes.nome : desc, valor: p.valor, data: p.data, cat, metodo: p.metodo, parcelas: tipo === 'gasto' ? p.parcelas : 1, resgate, cartao: p.cartao });
  const cc = p.metodo === 'credito' && typeof cartaoById === 'function' ? cartaoById(p.cartao) : null;
  if (tipo === 'gasto' && cc && cc.auto && reservaDe(cc)) {
    created.push(lancarInterno({ desc: `Guardado para a fatura: ${desc}`, valor: p.valor, data: isoDate(new Date()), cat: cc.reserva, auto: true }));
    save();
  }
  if (tipo === 'invest' && !resgate && !isTesouroCat(cat) && p.rend) {
    const r = { ...p.rend, ...(/\b(lci|lca)\b/i.test(desc) ? { isento: true } : {}) };
    state.rend = state.rend || {};
    if (!state.rend[cat] && !DEFAULT_REND[cat]) state.rend[cat] = r; else created[0].rend = r;
    save();
  }
  if (tTes) {
    const g = created[0];
    g.titulo = tTes.nome;
    const txInf = p.taxaTes ?? (p.rend && ['ipca', 'pre', 'selic'].includes(p.rend.ind) && p.rend.pct < 30 ? p.rend.pct : null);
    const hoje = g.data === isoDate(new Date());
    if (!resgate && p.cotas > 0) g.cotas = p.cotas;
    if (!resgate) { if (txInf != null) g.taxa = txInf; else if (hoje && tTes.taxaCompra != null) g.taxa = tTes.taxaCompra; }
    const pu = resgate ? tTes.puVenda : (txInf != null && txInf !== tTes.taxaCompra ? null : tTes.puCompra);
    if (pu && !g.cotas && g.data === isoDate(new Date())) g.qtd = Math.round(p.valor / pu * 1e6) / 1e6;
    save();
  }
  return created;
}

// ───────────────────────── Voz ─────────────────────────
// Usa o reconhecimento de fala do próprio navegador (Chrome/Android, Safari/iPhone).
// O texto falado cai na caixa e passa pelo mesmo leitor do texto digitado.
const voz = { rec: null, falou: false };
const SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

function setMic(on) {
  const b = $('#micBtn');
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', on);
  b.setAttribute('aria-label', on ? 'Parar de ouvir' : 'Falar o lançamento');
  b.title = on ? 'Parar' : 'Falar';
  $('#micStop').hidden = !on;
  $('#quickInput').placeholder = on ? 'Ouvindo… ex.: “gastei 23 no uber ontem”' : 'ex.: mercado 87,90 · recebi mesada 300';
}

// Desliga o microfone (botão ■, ao salvar, ao sair do app ou depois de um tempo)
function pararMic() {
  clearTimeout(voz.timer);
  if (NATIVO && NATIVO.ouvir) { setMic(false); return; }
  if (!voz.rec) return;
  try { voz.rec.stop(); } catch { /* já parou */ }
  try { voz.rec.abort(); } catch { /* já parou */ }
  voz.rec = null;
  setMic(false);
}

function aplicarMicVisivel() {
  $('#micBtn').hidden = state.vozBotao === false;
  if (state.vozBotao === false) pararMic();
}

const isIOS = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const isStandalone = () => !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));

// Quando a voz direta não dá certo: abre o teclado (que tem o 🎤 de ditado) e explica.
function vozFallback(msg) {
  const input = $('#quickInput');
  input.focus();
  toast(msg + ' Use o microfone do teclado (ditado): o app entende do mesmo jeito.');
}

// Pede a permissão do microfone de forma explícita (faz o aviso "Permitir microfone?" aparecer).
async function pedirMicrofone() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'sem-suporte';
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach(t => t.stop());
    return 'ok';
  } catch (e) {
    return e && e.name === 'NotAllowedError' ? 'negado' : 'erro';
  }
}

function dicaPermissao() {
  return isIOS
    ? 'O microfone está bloqueado. No iPhone: Ajustes → Apps → Safari → Microfone → Perguntar ou Permitir (e Ajustes → Privacidade → Reconhecimento de Fala).'
    : 'O microfone está bloqueado. Libere em: ⋮ → Configurações → Configurações do site → Microfone (ligado). Confira também Configurações do celular → Aplicativos → Chrome → Permissões → Microfone, e o botão “Acesso ao microfone” na barra de notificações.';
}

// No app Android a fala usa o reconhecimento do próprio celular (Google)
(typeof window !== "undefined" ? window : {}).vozNativa = texto => {
  setMic(false);
  if (!texto) return;
  const input = $('#quickInput');
  input.value = [input.value.trim(), texto.trim()].filter(Boolean).join(' ');
  voz.falou = true;
  if (pending) pending.catManual = false;
  updatePreview();
};

function toggleMic() {
  const input = $('#quickInput');
  if (NATIVO && NATIVO.ouvir) {
    if ($('#micBtn').classList.contains('on')) { setMic(false); return; }
    setMic(true);
    NATIVO.ouvir();
    return;
  }
  if (!SpeechRec) { vozFallback('Este navegador não deixa o app ouvir direto.'); return; }
  if (voz.rec) { pararMic(); return; }
  let rec;
  try { rec = new SpeechRec(); } catch { vozFallback('Não consegui ligar o reconhecimento de voz.'); return; }
  rec.lang = 'pt-BR';
  rec.interimResults = true;
  rec.continuous = true;
  rec.maxAlternatives = 1;
  const base = input.value.trim();
  let finalText = '', ouviu = false, erro = null;
  rec.onaudiostart = () => { ouviu = true; };
  rec.onresult = e => {
    let interim = '';
    finalText = '';
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript + ' '; else interim += r[0].transcript;
    }
    // continua ouvindo enquanto você fala; para 4 s depois que você ficar quieto
    clearTimeout(voz.timer);
    voz.timer = setTimeout(pararMic, 4000);
    input.value = [base, (finalText + interim).trim()].filter(Boolean).join(' ');
    if (pending) pending.catManual = false;
    updatePreview();
  };
  rec.onerror = async e => {
    erro = e.error || 'erro';
    if (erro !== 'aborted') pararMic(); // não fica mostrando "Ouvindo…" se deu erro
    if (erro === 'no-speech') toast('Não ouvi nada — toque no microfone e fale');
    else if (erro === 'aborted') { /* parou pelo usuário */ }
    else if (erro === 'network') vozFallback('O reconhecimento de voz precisa de internet.');
    else if (erro === 'audio-capture') vozFallback('Não achei o microfone.');
    else if (erro === 'not-allowed' || erro === 'service-not-allowed') {
      // Tenta fazer o aviso de permissão aparecer; se já estiver bloqueado, explica onde liberar.
      const r = await pedirMicrofone();
      if (r === 'ok') toast('Microfone liberado. Toque no microfone de novo e fale.', null, null, 'ok');
      else if (r === 'negado') toast(dicaPermissao());
      else if (isIOS && isStandalone()) vozFallback('No iPhone, o app da tela de início não consegue ouvir direto.');
      else vozFallback('O navegador não deixou usar o reconhecimento de voz.');
    } else vozFallback(`Não consegui ouvir (${erro}).`);
  };
  rec.onend = () => {
    clearTimeout(voz.timer);
    if (voz.rec !== rec && voz.rec) return;
    voz.rec = null;
    setMic(false);
    if (finalText.trim()) { voz.falou = true; updatePreview(); return; }
    // terminou sem erro e sem nem abrir o áudio: o aparelho bloqueou em silêncio
    if (!erro && !ouviu) {
      pedirMicrofone().then(r => {
        if (r === 'ok') toast('Microfone liberado. Toque no microfone de novo e fale.', null, null, 'ok');
        else if (r === 'negado') toast(dicaPermissao());
        else vozFallback('O aparelho não deixou o app ouvir.');
      });
    }
  };
  try { rec.start(); } catch (e) { vozFallback('Não consegui ligar o microfone.'); return; }
  voz.rec = rec;
  voz.timer = setTimeout(pararMic, 10000); // se ninguém falar, desliga
  if (navigator.vibrate) navigator.vibrate(15);
  setMic(true);
}

// Confirma em voz alta o que foi salvo (só quando o lançamento veio da fala)
function falar(texto) {
  if (state.vozFalar !== true || typeof speechSynthesis === 'undefined') return;
  try {
    const fala = texto.replace(/^\+/, '')
      .replace(/R\$\s?([\d.]+),00/g, '$1 reais')
      .replace(/R\$\s?([\d.]+),(\d{2})/g, '$1 reais e $2 centavos');
    const u = new SpeechSynthesisUtterance(fala + '. Anotado.');
    u.lang = 'pt-BR'; u.rate = 1.1;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch { /* sem voz, sem problema */ }
}
