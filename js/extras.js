/* Gastos · extras.js: PIN, backup, orçamento geral, recorrências, próximos 30 dias, filtros, retrospectiva e tabelas. */
'use strict';
VERSOES_JS.extras = '56';

// ───────────────────────── Segurança: bloqueio com PIN ─────────────────────────
// O PIN nunca é guardado: só um hash PBKDF2 (SHA-256, 150 mil voltas) com sal aleatório, neste aparelho.
const PIN_KEY = 'gastos.pin';
const pinSalvo = () => { try { return JSON.parse(localStorage.getItem(PIN_KEY)); } catch { return null; } };
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function hashPin(pin, sal) {
  const chave = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: 150000 }, chave, 256));
}
async function guardarPin(pin) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  localStorage.setItem(PIN_KEY, JSON.stringify({ v: 1, sal: b64(sal), hash: await hashPin(pin, sal), n: pin.length }));
}
async function conferePin(pin) {
  const p = pinSalvo();
  return !!p && (await hashPin(pin, deB64(p.sal))) === p.hash;
}
// Teclado numérico reutilizado no bloqueio e para criar/trocar o PIN
function tecladoPin(el, pontosEl, n, aoCompletar) {
  let dig = '';
  const pontos = () => { pontosEl.innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < dig.length ? 'cheio' : ''}"></i>`).join(''); };
  const teclar = k => {
    if (k === 'apagar') dig = dig.slice(0, -1);
    else if (dig.length < n) dig += k;
    pontos();
    if (dig.length === n) { const d = dig; dig = ''; setTimeout(() => { pontos(); aoCompletar(d); }, 120); }
  };
  el.innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'apagar'].map(k => k === '' ? '<span></span>'
    : `<button type="button" data-k="${k}" aria-label="${k === 'apagar' ? 'Apagar' : k}">${k === 'apagar' ? ic('esq') : k}</button>`).join('');
  $$('button', el).forEach(b => b.onclick = () => { if (navigator.vibrate) navigator.vibrate(5); teclar(b.dataset.k); });
  pontos();
  return { teclar, limpar: () => { dig = ''; pontos(); } };
}
const bloqueio = { erros: 0, ate: 0, escondidoEm: 0 };
function bloquear() {
  const p = pinSalvo();
  if (!p || RAPIDO || !$('#bloqueio').hidden) return;
  const tela = $('#bloqueio');
  tela.hidden = false;
  document.body.classList.add('bloqueado');
  $('#blqSub').textContent = '';
  const t = tecladoPin($('#blqTeclado'), $('#blqPontos'), p.n || 4, async pin => {
    if (Date.now() < bloqueio.ate) return;
    if (await conferePin(pin)) { desbloquear(); return; }
    bloqueio.erros++;
    if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
    $('#blqPontos').classList.remove('treme'); void $('#blqPontos').offsetWidth; $('#blqPontos').classList.add('treme');
    if (bloqueio.erros >= 5) { bloqueio.ate = Date.now() + 30000; $('#blqSub').textContent = 'Muitas tentativas. Espere 30 segundos.'; setTimeout(() => { $('#blqSub').textContent = ''; bloqueio.erros = 0; }, 30000); }
    else $('#blqSub').textContent = 'PIN errado. Tente de novo.';
  });
  window.onkeydown = e => { if (tela.hidden) { window.onkeydown = null; return; } if (/^\d$/.test(e.key)) t.teclar(e.key); else if (e.key === 'Backspace') t.teclar('apagar'); };
  // app Android novo: digital ou rosto (o PIN continua valendo)
  const bio = $('#blqBio');
  if (bio) bio.remove();
  if (biometriaLigada()) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn ghost'; b.id = 'blqBio';
    b.innerHTML = ic('escudo') + 'Usar a digital';
    b.onclick = () => NATIVO.autenticarBiometria();
    $('#blqEsqueci').before(b);
    setTimeout(() => { if (!tela.hidden) NATIVO.autenticarBiometria(); }, 350);
  }
}
function desbloquear() {
  bloqueio.erros = 0;
  $('#bloqueio').hidden = true;
  document.body.classList.remove('bloqueado');
}
// Criar ou trocar o PIN: digita duas vezes
function openPin(trocar) {
  openSheet(`<h3>${ic('cadeado')}${trocar ? 'Trocar o PIN' : 'Criar um PIN'}</h3>
    <div class="seg pin-tam" role="group" aria-label="Tamanho do PIN"><button type="button" data-n="4" class="sel">4 números</button><button type="button" data-n="6">6 números</button></div>
    <p class="blq-sub center" id="pinMsg">Digite o novo PIN</p>
    <div class="pin-pontos" id="pinPontos" aria-hidden="true"></div>
    <div class="teclado-pin" id="pinTeclado"></div>
    <p class="muted small center">Se esquecer o PIN, só dá para entrar apagando os dados deste aparelho. Mantenha um backup em dia.</p>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button></div></div>`, () => {});
  let n = 4, primeiro = null;
  const iniciar = () => { primeiro = null; $('#pinMsg').textContent = 'Digite o novo PIN'; tecladoPin($('#pinTeclado'), $('#pinPontos'), n, async pin => {
    if (!primeiro) { primeiro = pin; $('#pinMsg').textContent = 'Digite de novo para confirmar'; return; }
    if (pin !== primeiro) { primeiro = null; $('#pinMsg').textContent = 'Os PINs não batem. Digite o novo PIN'; if (navigator.vibrate) navigator.vibrate([30, 40, 30]); return; }
    await guardarPin(pin);
    $('#sheet').close(); renderSettings(); toast('PIN salvo: o app vai pedir ao abrir', null, null, 'cadeado');
  }); };
  $$('#sheetForm .pin-tam button').forEach(b => b.onclick = () => { n = +b.dataset.n; $$('#sheetForm .pin-tam button').forEach(x => x.classList.toggle('sel', x === b)); iniciar(); });
  iniciar();
}
function esqueciPin() {
  if (!confirm('Sem o PIN, a única saída é apagar os dados deste aparelho (depois você pode restaurar um backup). Apagar tudo e tirar o PIN?')) return;
  if (!confirm('Tem certeza? Os lançamentos deste aparelho serão apagados.')) return;
  try { localStorage.removeItem(PIN_KEY); localStorage.removeItem(KEY); } catch { /* ok */ }
  state = freshState(); save();
  $('#bloqueio').hidden = true; document.body.classList.remove('bloqueado');
  render(); toast('Dados apagados e PIN removido. Restaure um backup em Ajustes.', null, null, 'info');
}

// ───────────────────────── Dados mais seguros ─────────────────────────
// Pede ao navegador para não apagar os dados sozinho e lembra do backup depois de 14 dias.
async function protegerDados() {
  if (!navigator.storage || !navigator.storage.persist) return null;
  try { return (await navigator.storage.persisted()) || (await navigator.storage.persist()); } catch { return null; }
}
async function renderPersist() {
  const el = $('#persistInfo');
  if (!el) return;
  const ok = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted().catch(() => null) : null;
  el.textContent = ok ? 'Protegido: o navegador não apaga seus dados sozinho.' : NATIVO ? 'Dados guardados dentro do app. Faça backup de vez em quando.' : 'O navegador pode limpar dados sem uso. Instale o app ou faça backup.';
}
const diasSemBackup = () => {
  let ub = 0; try { ub = +localStorage.getItem('gastos.ultimoBackup') || 0; } catch { /* ok */ }
  const desde = ub || Math.min(...state.gastos.map(g => g.criado || Date.now()), Date.now());
  return Math.floor((Date.now() - desde) / 864e5);
};
function renderAvisoBackup() {
  const el = $('#avisoBackup');
  if (!el) return;
  let adiado = 0; try { adiado = +localStorage.getItem('gastos.backupAdiado') || 0; } catch { /* ok */ }
  const dias = diasSemBackup();
  const mostrar = !ui.demo && !RAPIDO && state.gastos.length >= 10 && dias >= 14 && Date.now() > adiado;
  el.hidden = !mostrar;
  if (!mostrar) return;
  el.innerHTML = `${ic('escudo')}<span><b>${dias} dias sem backup.</b> Seus dados ficam só neste aparelho.</span><button type="button" id="backupAgora">Salvar</button><button type="button" class="fechar" id="backupDepois" aria-label="Lembrar depois">${ic('x', 'ic-sm')}</button>`;
  $('#backupAgora').onclick = () => $('#exportJson').click();
  $('#backupDepois').onclick = () => { try { localStorage.setItem('gastos.backupAdiado', String(Date.now() + 3 * 864e5)); } catch { /* ok */ } el.hidden = true; };
}

// ───────────────────────── Orçamento geral do mês ─────────────────────────
const orcamentoMes = () => +state.orcamentoMes > 0 ? +state.orcamentoMes : state.categorias.reduce((a, c) => a + (+c.orcamento || 0), 0);
function openOrcamento() {
  const atual = +state.orcamentoMes || 0;
  const soma = state.categorias.reduce((a, c) => a + (+c.orcamento || 0), 0);
  openSheet(`<h3>${ic('alvo')}Orçamento do mês</h3>
    <p class="muted small">Quanto você quer gastar no mês, no total. O app avisa quando chegar em 80% e quando passar.${soma ? ` A soma dos orçamentos das categorias dá ${money(soma)}.` : ''}</p>
    <div class="valor-grande"><span>R$</span><input name="valor" inputmode="numeric" value="${(atual || soma || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}" aria-label="Orçamento do mês em reais" data-moeda></div>
    <div class="sheet-actions">${atual ? `<button class="btn ghost" value="delete" formnovalidate>${soma ? 'Usar a soma das categorias' : 'Tirar orçamento'}</button>` : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') { delete state.orcamentoMes; save(); render(); return; }
      const v = parseAmount(String(fd.get('valor')).trim());
      if (v == null) { toast('Valor inválido'); return false; }
      state.orcamentoMes = v; save(); render(); toast(`Orçamento de ${money(v)} por mês`, null, null, 'alvo');
    });
  bindMoeda($('#sheetForm [data-moeda]'));
}
// Depois de lançar: avisa uma vez por mês ao chegar em 80% e ao passar de 100%
function avisoOrcamento() {
  const s = monthStats(hojeKey());
  if (!s.budget) return '';
  const pct = s.total / s.budget, mk = hojeKey();
  state.avisosOrc = state.avisosOrc || {};
  const ja = state.avisosOrc[mk] || 0;
  let msg = '';
  if (pct >= 1 && ja < 100) { state.avisosOrc[mk] = 100; msg = ` · passou do orçamento do mês (${money(s.budget)})`; }
  else if (pct >= 0.8 && ja < 80) { state.avisosOrc[mk] = 80; msg = ` · ${Math.round(pct * 100)}% do orçamento do mês`; }
  if (!msg) return '';
  save();
  // na janelinha do widget o aviso some rápido: no app novo, vira notificação também
  if (RAPIDO && temNativo('notificar')) NATIVO.notificar('Orçamento do mês', pct >= 1 ? `Você passou ${money(s.total - s.budget)} do orçamento de ${money(s.budget)}.` : `Você já usou ${Math.round(pct * 100)}% do orçamento de ${money(s.budget)}.`);
  return msg;
}

// ───────────────────────── Recorrências ─────────────────────────
// Procura o que se repete todo mês (uma vez por mês, valor parecido) e ainda não é lançamento fixo.
const chaveDesc = d => norm(d).replace(/\s*\(\d+\/\d+\)$/, '').replace(/#[^\s#]+/g, '').replace(/\s+/g, ' ').trim();
function recorrentes() {
  const hoje = hojeKey();
  const meses = [4, 3, 2, 1, 0].map(i => shiftMonth(hoje, -i));
  const grupos = {};
  for (const g of state.gastos) {
    if (g.fixo || g.grupo || g.transf || g.auto || tipoOf(g) === 'invest') continue;
    const k = g.data.slice(0, 7);
    if (!meses.includes(k)) continue;
    const ch = chaveDesc(g.desc);
    if (ch) (grupos[ch] || (grupos[ch] = [])).push(g);
  }
  const jaFixos = new Set(state.fixos.map(f => chaveDesc(f.desc)));
  const ignorar = new Set(state.recorrIgnorar || []);
  const out = [];
  for (const [ch, gs] of Object.entries(grupos)) {
    if (jaFixos.has(ch) || ignorar.has(ch)) continue;
    const porMes = {};
    for (const g of gs) (porMes[g.data.slice(0, 7)] || (porMes[g.data.slice(0, 7)] = [])).push(g);
    const fechados = Object.keys(porMes).filter(m => m !== hoje);
    if (fechados.length < 3 || Object.values(porMes).some(l => l.length > 1)) continue;   // compra do dia a dia não é conta fixa
    const vals = gs.map(g => g.valor).sort((a, b) => a - b), med = vals[Math.floor(vals.length / 2)];
    if (vals.some(v => Math.abs(v - med) > med * 0.15)) continue;
    const dias = gs.map(g => +g.data.slice(8)).sort((a, b) => a - b);
    const ult = [...gs].sort((a, b) => b.data.localeCompare(a.data))[0];
    out.push({ chave: ch, desc: ult.desc.replace(/\s*\(\d+\/\d+\)$/, ''), valor: ult.valor, dia: dias[Math.floor(dias.length / 2)], cat: ult.cat, metodo: ult.metodo || '', meses: Object.keys(porMes).length, jaEsteMes: !!porMes[hoje] });
  }
  return out.sort((a, b) => b.valor - a.valor);
}
function virarFixo(r) {
  const f = { id: uid(), desc: r.desc, valor: r.valor, dia: r.dia, cat: r.cat, metodo: r.metodo, inicio: hojeKey() };
  state.fixos.push(f);
  if (r.jaEsteMes) state.fixosLancados[`${f.id}@${hojeKey()}`] = true;   // este mês já foi anotado
  save(); runRecurring(); render();
  toast(`${r.desc} virou lançamento fixo (todo dia ${r.dia})`, 'desfazer', () => { state.fixos = state.fixos.filter(x => x !== f); save(); render(); }, 'repetir');
}
function ignorarRecorrente(r) {
  state.recorrIgnorar = [...new Set([...(state.recorrIgnorar || []), r.chave])];
  save(); render();
}
function sugestoesHtml(lista, max = 3) {
  return lista.slice(0, max).map((r, i) => `<div class="sugestao" data-i="${i}">${badge(catById(r.cat), 'sm')}<span class="sug-t"><b>${escapeHtml(r.desc)}</b><small>apareceu em ${r.meses} meses · ${money(r.valor)} · por volta do dia ${r.dia}</small></span><button type="button" class="btn small solid" data-sug="fixo">Virar fixo</button><button type="button" class="icon-btn" data-sug="ignorar" aria-label="Ignorar ${escapeHtml(r.desc)}">${ic('x', 'ic-sm')}</button></div>`).join('');
}
function bindSugestoes(el, lista) {
  $$('.sugestao', el).forEach(d => {
    const r = lista[+d.dataset.i];
    $('[data-sug=fixo]', d).onclick = () => virarFixo(r);
    $('[data-sug=ignorar]', d).onclick = () => ignorarRecorrente(r);
  });
}

// ───────────────────────── Próximos 30 dias ─────────────────────────
function proximos30() {
  const hoje = new Date(), h0 = isoDate(hoje);
  const fim = isoDate(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 30));
  const ev = [];
  for (const f of state.fixos) {
    for (const off of [0, 1]) {
      const mk = shiftMonth(hojeKey(), off);
      if (state.fixosLancados[`${f.id}@${mk}`] || (f.inicio && mk < f.inicio)) continue;
      const d = `${mk}-${pad(Math.min(f.dia || 1, daysInMonth(mk)))}`;
      if (d >= h0 && d <= fim) ev.push({ data: d, desc: f.desc, valor: f.valor, cat: catById(f.cat), tipo: tipoCat(catById(f.cat)), tag: 'fixo' });
    }
  }
  const temCartao = !!state.cartao;
  for (const g of state.gastos) {
    if (g.data <= h0 || g.data > fim || tipoOf(g) !== 'gasto') continue;
    if (temCartao && g.metodo === 'credito') continue;   // já está na fatura
    ev.push({ data: g.data, desc: g.desc, valor: g.valor, cat: catById(g.cat), tipo: 'gasto', tag: g.grupo ? 'parcela' : 'agendado' });
  }
  if (temCartao) {
    for (const cc of cartoes()) { const { aberta, fechada } = faturas(cc);
    for (const f of [fechada, aberta]) if (f.valor > 0 && !f.paga && f.vence >= h0 && f.vence <= fim) ev.push({ data: f.vence, desc: `Fatura ${cc.nome || 'do cartão'}`, valor: f.valor, cat: { emoji: '💳', id: 'cartao-reserva' }, tipo: 'gasto', tag: f === aberta ? 'fatura aberta' : 'fatura fechada' }); }
  }
  return ev.sort((a, b) => a.data.localeCompare(b.data));
}
function renderProximos(el) {
  const ev = proximos30();
  const rec = recorrentes();
  const sai = sum(ev.filter(e => e.tipo === 'gasto')), entra = sum(ev.filter(e => e.tipo === 'entrada'));
  const emDias = d => { const n = Math.round((parseISO(d) - parseISO(isoDate(new Date()))) / 864e5); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`; };
  el.innerHTML = `<div class="card-head"><h2>${ic('calendario')}Próximos 30 dias</h2></div>
    ${ev.length ? `<p class="muted small" style="margin:-6px 0 8px">Sai <b class="sensivel">${money(sai)}</b>${entra ? ` · entra <b class="sensivel">${money(entra)}</b>` : ''}</p>
    <ul class="tx-list prox-lista">${ev.map((e, i) => `<li class="tx prox" style="--i:${i}"><div class="tx-row">${badge(e.cat)}<div class="info"><div class="d">${escapeHtml(e.desc)}</div><div class="meta">${dataCurta(e.data)} · ${emDias(e.data)} · ${e.tag}</div></div><div class="amt ${e.tipo === 'entrada' ? 'in' : ''}">${moneyHtml(e.valor, { compacto: true, mais: e.tipo === 'entrada' })}</div></div></li>`).join('')}</ul>`
      : `<p class="muted small" style="margin:-6px 0 0">Nada agendado. Cadastre contas fixas em Ajustes para ver o que vem por aí.</p>`}
    ${temNativo('agendarLembretes') && !confLembretes().ligado ? `<button type="button" class="inv-link" id="lembConvite"><span>${ic('relogio', 'ic-sm')} Quer um aviso antes de cada conta vencer?</span>${ic('dir', 'ic-sm')}</button>` : ''}
    ${rec.length ? `<div class="sug-wrap"><p class="sug-h">${ic('repetir', 'ic-sm')}Parece conta fixa</p>${sugestoesHtml(rec, 2)}</div>` : ''}`;
  if ($('#lembConvite')) $('#lembConvite').onclick = abrirLembretes;
  bindSugestoes(el, rec);
}

// ───────────────────────── Busca avançada no Extrato ─────────────────────────
const tagsDe = g => ((g.desc || '') + ' ' + (g.nota || '')).match(/#[\p{L}\p{N}_-]+/gu) || [];
function todasTags() {
  const n = {};
  for (const g of state.gastos) for (const t of tagsDe(g)) { const k = t.toLowerCase(); n[k] = (n[k] || 0) + 1; }
  return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([t]) => t);
}
function filtroAtivo() {
  const f = ui.filtro || {};
  return [f.min != null, f.max != null, !!f.tag, (ui.periodo === 'custom') && (f.de || f.ate)].filter(Boolean).length;
}
function openFiltros() {
  const f = ui.filtro || {};
  const tags = todasTags().slice(0, 16);
  const hoje = isoDate(new Date());
  openSheet(`<h3>${ic('filtro')}Filtros do extrato</h3>
    <div class="rotulo">Período</div>
    <div class="field-row"><div class="field"><label for="fDe">De</label><input id="fDe" type="date" name="de" value="${f.de || `${ui.month}-01`}"></div><div class="field"><label for="fAte">Até</label><input id="fAte" type="date" name="ate" value="${f.ate || hoje}"></div></div>
    <div class="rotulo">Valor</div>
    <div class="field-row"><div class="field"><label for="fMin">Mínimo (R$)</label><input id="fMin" name="min" inputmode="decimal" value="${f.min != null ? String(f.min).replace('.', ',') : ''}" placeholder="ex.: 100"></div><div class="field"><label for="fMax">Máximo (R$)</label><input id="fMax" name="max" inputmode="decimal" value="${f.max != null ? String(f.max).replace('.', ',') : ''}" placeholder="sem limite"></div></div>
    <div class="rotulo">Tags</div>
    ${tags.length ? `<div class="chips-escolha" role="radiogroup" aria-label="Tag"><label class="chip"><input type="radio" name="tag" value="" ${!f.tag ? 'checked' : ''}>Todas</label>${tags.map(t => `<label class="chip"><input type="radio" name="tag" value="${escapeHtml(t)}" ${f.tag === t ? 'checked' : ''}>${escapeHtml(t)}</label>`).join('')}</div>`
      : `<p class="muted small">Escreva <b>#tag</b> no lançamento para agrupar (ex.: <b>almoço 40 #viagem</b>) e filtre por ela aqui.</p>`}
    <div class="sheet-actions"><button class="btn ghost" value="limpar" formnovalidate>Limpar</button><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Aplicar</button></div></div>`,
    (action, fd) => {
      if (action === 'limpar') { ui.filtro = {}; if (ui.periodo === 'custom') ui.periodo = 'mes'; renderList(); return; }
      const num = k => { const v = String(fd.get(k) || '').trim(); return v ? parseAmount(v) : null; };
      ui.filtro = { de: fd.get('de') || '', ate: fd.get('ate') || '', min: num('min'), max: num('max'), tag: fd.get('tag') || '' };
      if (ui.filtro.min != null && ui.filtro.max != null && ui.filtro.min > ui.filtro.max) { toast('O mínimo está maior que o máximo'); return false; }
      ui.periodo = 'custom';
      renderList();
    });
}

// ───────────────────────── Retrospectiva do mês ─────────────────────────
// Desenha um cartão 1080×1350 no canvas (total, 3 maiores categorias, quanto sobrou) para salvar ou compartilhar.
async function desenharRetro(key) {
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  try { await Promise.all(['800 120px Manrope', '600 40px Manrope'].map(f => document.fonts.load(f))); } catch { /* usa a fonte do sistema */ }
  const F = (peso, tam) => `${peso} ${tam}px Manrope, system-ui, sans-serif`;
  const s = monthStats(key), b = balanceOf(key), cats = byCategory(s.items).slice(0, 3);
  // fundo obsidiana com brilho índigo
  c.fillStyle = '#06070A'; c.fillRect(0, 0, W, H);
  let g = c.createRadialGradient(W * 0.85, 0, 0, W * 0.85, 0, W * 0.95);
  g.addColorStop(0, 'rgba(123,108,255,.45)'); g.addColorStop(1, 'rgba(123,108,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  g = c.createRadialGradient(0, H, 0, 0, H, W * 0.8);
  g.addColorStop(0, 'rgba(76,155,255,.22)'); g.addColorStop(1, 'rgba(76,155,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const M = 88;
  c.fillStyle = '#B4B7C2'; c.font = F(700, 38); c.fillText('RETROSPECTIVA', M, 150);
  c.fillStyle = '#F4F4F6'; c.font = F(800, 72); c.fillText(monthName(key).replace(/^./, x => x.toUpperCase()), M, 236);
  c.fillStyle = '#848999'; c.font = F(600, 40); c.fillText('Você gastou', M, 380);
  const [int, cent] = s.total.toFixed(2).split('.');
  c.font = F(800, 150); c.fillStyle = '#F4F4F6';
  c.font = F(700, 64); const wR = c.measureText('R$ ').width; c.fillStyle = '#B4B7C2'; c.fillText('R$ ', M, 530);
  c.font = F(800, 150); c.fillStyle = '#F4F4F6'; const txtInt = (+int).toLocaleString('pt-BR'); c.fillText(txtInt, M + wR, 530);
  const wI = c.measureText(txtInt).width; c.font = F(700, 72); c.fillStyle = '#848999'; c.fillText(',' + cent, M + wR + wI + 4, 530);
  if (s.prevTotal > 0) {
    const pct = Math.round((s.total - s.prevTotal) / s.prevTotal * 100);
    c.font = F(700, 38); c.fillStyle = pct > 0 ? '#8F86FF' : '#3DDBA0';
    c.fillText(`${pct > 0 ? '↑' : '↓'} ${Math.abs(pct)}% ${pct > 0 ? 'a mais' : 'a menos'} que ${monthName(shiftMonth(key, -1), true)}`, M, 600);
  }
  // 3 maiores categorias com barras na cor da categoria
  c.fillStyle = '#848999'; c.font = F(700, 34); c.fillText('ONDE MAIS FOI', M, 720);
  const larg = W - 2 * M, max = cats.length ? cats[0].valor : 1;
  cats.forEach((x, i) => {
    const y = 790 + i * 118;
    c.font = F(500, 46); c.fillStyle = '#F4F4F6'; c.fillText(`${x.cat.emoji || ''}  ${x.cat.nome}`, M, y);
    c.font = F(700, 44); const v = money(x.valor); c.fillText(v, W - M - c.measureText(v).width, y);
    const cor = corCat(x.cat).startsWith('#') ? corCat(x.cat) : '#4A4F5E';
    c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.roundRect(M, y + 24, larg, 14, 7); c.fill();
    c.fillStyle = cor; c.beginPath(); c.roundRect(M, y + 24, Math.max(14, larg * x.valor / max), 14, 7); c.fill();
  });
  // rodapé: entrou e sobrou
  const yb = 1180;
  c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(M, yb - 70, larg, 2);
  const col = (rot, val, cor, x) => { c.font = F(600, 34); c.fillStyle = '#848999'; c.fillText(rot, x, yb); c.font = F(800, 52); c.fillStyle = cor; c.fillText(val, x, yb + 66); };
  if (b.entrou > 0) { col('Entrou', moneyShort(b.entrou), '#3DDBA0', M); col(b.sobrou >= 0 ? 'Sobrou' : 'Faltou', moneyShort(Math.abs(b.sobrou)), b.sobrou >= 0 ? '#F4F4F6' : '#FF6B7A', M + larg / 2); }
  else { col('Lançamentos', String(s.items.length), '#F4F4F6', M); col('Média por dia', moneyShort(s.total / Math.max(1, s.elapsed)), '#F4F4F6', M + larg / 2); }
  c.font = F(800, 30); c.fillStyle = '#8F86FF'; const marca = 'Gastos'; c.fillText(marca, W - M - c.measureText(marca).width, 150);
  return cv;
}
async function openRetro() {
  const key = ui.month;
  openSheet(`<h3>${ic('brilho')}Retrospectiva de ${MONTHS[+key.slice(5) - 1]}</h3>
    <div class="retro-img" id="retroImg"><div class="skel" style="aspect-ratio:4/5;border-radius:20px"></div></div>
    <div class="sheet-actions"><button class="btn" value="cancel" formnovalidate>Fechar</button><div class="right"><button type="button" class="btn" id="retroSalvar">${ic('baixar', 'ic-sm')}Salvar</button><button type="button" class="btn solid" id="retroShare">${ic('subir', 'ic-sm')}Compartilhar</button></div></div>`, () => {});
  const cv = await desenharRetro(key);
  const url = cv.toDataURL('image/png');
  $('#retroImg').innerHTML = `<img src="${url}" alt="Retrospectiva de ${monthName(key)}: gastou ${money(monthStats(key).total)}">`;
  const nome = `retrospectiva-${key}.png`;
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const arquivo = blob && typeof File !== 'undefined' ? new File([blob], nome, { type: 'image/png' }) : null;
  const podeShare = arquivo && navigator.canShare && navigator.canShare({ files: [arquivo] });
  $('#retroShare').hidden = !podeShare;
  $('#retroShare').onclick = () => navigator.share({ files: [arquivo], title: `Retrospectiva de ${monthName(key)}` }).catch(() => {});
  $('#retroSalvar').onclick = () => {
    if (NATIVO) { toast('No app, segure o dedo na imagem ou tire um print para salvar', null, null, 'info'); return; }
    const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  };
}

// ───────────────────────── App Android (Fase 5) ─────────────────────────
// Tudo aqui só aparece se o app instalado tiver o recurso: o site novo funciona no app antigo sem erro.
const temNativo = nome => !!(NATIVO && typeof NATIVO[nome] === 'function');
const lerJson = (txt, padrao) => { try { return JSON.parse(txt); } catch { return padrao; } };

// Digital: só com PIN criado, com o recurso no app e com a digital cadastrada no celular
function biometriaDisponivel() { try { return temNativo('biometriaDisponivel') && NATIVO.biometriaDisponivel() === 'sim'; } catch { return false; } }
function biometriaLigada() { let on = false; try { on = localStorage.getItem('gastos.biometria') === '1'; } catch { /* ok */ } return on && !!pinSalvo() && temNativo('autenticarBiometria') && biometriaDisponivel(); }
if (typeof window !== 'undefined') window.biometriaResultado = ok => { if (ok && !$('#bloqueio').hidden) desbloquear(); };

// Backup automático: uma vez por semana, sempre no mesmo arquivo (Download/Gastos/gastos-backup-automatico.json)
function backupAutomatico() {
  if (!temNativo('salvarBackup') || ui.demo || !state.gastos.length) return;
  let ligado = true, ultimo = 0;
  try { ligado = localStorage.getItem('gastos.backupAuto') !== '0'; ultimo = +localStorage.getItem('gastos.ultimoBackupAuto') || 0; } catch { /* ok */ }
  if (!ligado || Date.now() - ultimo < 7 * 864e5) return;
  let r = 'erro';
  try { r = NATIVO.salvarBackup(JSON.stringify(state, null, 1)); } catch { /* ok */ }
  if (r === '') { try { localStorage.setItem('gastos.ultimoBackupAuto', String(Date.now())); localStorage.setItem('gastos.ultimoBackup', String(Date.now())); } catch { /* ok */ } }
}

// "Compras para confirmar": o que o app achou nas notificações dos bancos
function comprasPendentes() { return temNativo('comprasPendentes') ? lerJson(NATIVO.comprasPendentes(), []) : []; }
function renderCompras() {
  const el = $('#comprasAviso');
  if (!el) return;
  const lista = ui.demo || RAPIDO ? [] : comprasPendentes();
  el.hidden = !lista.length;
  if (!lista.length) return;
  const total = lista.filter(c => !c.entrada).reduce((s, c) => s + (parseAmount(c.valor) || 0), 0);
  el.innerHTML = `<span class="linha-ic">${ic('sino')}</span><span class="linha-t"><b>${lista.length} compra${lista.length > 1 ? 's' : ''} para confirmar</b><small>Detectada${lista.length > 1 ? 's' : ''} nas notificações do banco${total ? ` · ${money(total)}` : ''}</small></span>${ic('dir', 'ic-sm seta')}`;
  el.onclick = openCompras;
}
if (typeof window !== 'undefined') window.renderCompras = renderCompras;
// lê o texto da notificação como se fosse digitado, na data em que a compra aconteceu
function lerCompra(c) {
  return parseMany(c.texto).map(({ text, p }) => {
    if (c.quando) p.data = isoDate(new Date(c.quando));
    const cat = categorize(p.desc, p.tipo || undefined).cat;
    return { text, p, cat };
  }).filter(x => x.p.valor);
}
function confirmarCompra(c) {
  const itens = lerCompra(c);
  if (!itens.length) { toast('Não entendi o valor dessa compra', null, null, 'alerta'); return []; }
  const criados = itens.flatMap(x => commitEntry(x.text, x.p, x.cat));
  NATIVO.removerCompra(c.id);
  return criados;
}
function openCompras() {
  const lista = comprasPendentes();
  if (!lista.length) { renderCompras(); return; }
  const quando = t => { const d = new Date(t); return `${relDay(isoDate(d))} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`; };
  openSheet(`<h3>${ic('sino')}Compras para confirmar</h3>
    <p class="muted small">O app achou estas compras nas notificações do banco. Confirme para anotar (a categoria é escolhida sozinha; dá para trocar depois) ou ignore.</p>
    <ul class="tx-list compras-lista">${lista.map((c, i) => { const it = lerCompra(c)[0]; const cat = it ? catById(it.cat) : catById('outros'); return `<li class="tx compra" data-i="${i}" style="--i:${i}"><div class="tx-row">${badge(cat)}<div class="info"><div class="d">${escapeHtml(c.titulo || c.texto)}</div><div class="meta">${escapeHtml([c.app, quando(c.quando), cat.nome].filter(Boolean).join(' · '))}</div></div></div><div class="compra-acoes"><button type="button" class="btn small ghost" data-c="ignorar">Ignorar</button><button type="button" class="btn small solid" data-c="ok">${ic('ok', 'ic-sm')}Confirmar</button></div></li>`; }).join('')}</ul>
    <div class="sheet-actions"><button class="btn" value="cancel" formnovalidate>Fechar</button>${lista.length > 1 ? `<div class="right"><button type="button" class="btn solid" id="comprasTodas">Confirmar todas</button></div>` : ''}</div>`, () => {});
  const depois = () => { save(); render(); renderCompras(); if (!comprasPendentes().length) $('#sheet').close(); else openCompras(); };
  $$('#sheetForm .compra').forEach(li => {
    const c = lista[+li.dataset.i];
    $('[data-c=ok]', li).onclick = () => { const g = confirmarCompra(c); if (g.length) { if (navigator.vibrate) navigator.vibrate(10); toast(`Anotado: ${c.titulo || c.texto}`, null, null, 'ok'); } depois(); };
    $('[data-c=ignorar]', li).onclick = () => { NATIVO.removerCompra(c.id); depois(); };
  });
  const todas = $('#comprasTodas');
  if (todas) todas.onclick = () => { const n = lista.reduce((k, c) => k + (confirmarCompra(c).length ? 1 : 0), 0); toast(`${n} compra${n > 1 ? 's' : ''} anotada${n > 1 ? 's' : ''}`, null, null, 'ok'); depois(); };
}

// Apps ignorados: de quais apps o leitor de notificações não procura compras
function openAppsIgnorados() {
  const apps = lerJson(NATIVO.appsDetectados(), []).sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  openSheet(`<h3>${ic('celular')}Apps ignorados</h3>
    <p class="muted small">Ligue para o Gastos <b>não</b> ler as notificações daquele app. WhatsApp, Telegram, Instagram e e-mail já são sempre ignorados.</p>
    ${apps.length ? `<div class="linhas apps-lista">${apps.map((a, i) => `<label class="linha"><span class="linha-ic">${ic('celular')}</span><span class="linha-t">${escapeHtml(a.nome || a.pacote)}<small>${escapeHtml(a.pacote)}</small></span><input type="checkbox" class="switch" data-i="${i}" ${a.ignorado ? 'checked' : ''} aria-label="Ignorar ${escapeHtml(a.nome || a.pacote)}"></label>`).join('')}</div>`
      : vazio('celular', 'Nenhum app mandou compra ainda. Quando o banco avisar uma compra, ele aparece aqui.')}
    <div class="sheet-actions"><span></span><div class="right"><button class="btn solid" value="cancel" formnovalidate>Pronto</button></div></div>`, () => {});
  $$('#sheetForm .apps-lista input').forEach(inp => inp.onchange = () => NATIVO.ignorarApp(apps[+inp.dataset.i].pacote, inp.checked));
}

// Liga as opções do app novo em Ajustes (somem no app antigo e no navegador)
function renderNativo() {
  const temPin = !!pinSalvo();
  const bioOk = temPin && temNativo('autenticarBiometria') && biometriaDisponivel();
  $('#bioLinha').hidden = !bioOk;
  try { $('#bioSwitch').checked = localStorage.getItem('gastos.biometria') === '1'; } catch { /* ok */ }
  $('#backupAutoLinha').hidden = !temNativo('salvarBackup');
  let ultimo = 0, ligado = true;
  try { ultimo = +localStorage.getItem('gastos.ultimoBackupAuto') || 0; ligado = localStorage.getItem('gastos.backupAuto') !== '0'; } catch { /* ok */ }
  $('#backupAutoSwitch').checked = ligado;
  $('#backupAutoInfo').textContent = `Download/Gastos · ${ultimo ? 'último em ' + new Date(ultimo).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '') : 'ainda não feito'}`;
  $('#appsIgnorados').hidden = !temNativo('appsDetectados');
}
function bindNativo() {
  $('#bioSwitch').onchange = e => { try { localStorage.setItem('gastos.biometria', e.target.checked ? '1' : '0'); } catch { /* ok */ } if (e.target.checked) toast('Na próxima vez, é só usar a digital', null, null, 'escudo'); };
  $('#backupAutoSwitch').onchange = e => { try { localStorage.setItem('gastos.backupAuto', e.target.checked ? '1' : '0'); } catch { /* ok */ } if (e.target.checked) { try { localStorage.removeItem('gastos.ultimoBackupAuto'); } catch { /* ok */ } backupAutomatico(); } renderNativo(); };
  $('#appsIgnorados').onclick = openAppsIgnorados;
}

// ───────────────────────── Acessibilidade: gráficos em tabela ─────────────────────────
function tabelaAlt(titulo, cab, linhas) {
  if (!linhas.length) return '';
  return `<details class="tab-alt"><summary>${ic('extrato', 'ic-sm')}ver em tabela</summary><table><caption class="sr-only">${escapeHtml(titulo)}</caption><thead><tr>${cab.map(h => `<th scope="col">${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map((v, i) => i ? `<td class="num">${typeof v === 'number' ? money(v) : escapeHtml(v)}</td>` : `<th scope="row">${escapeHtml(v)}</th>`).join('')}</tr>`).join('')}</tbody></table></details>`;
}
function anexarTabela(el, html) {
  if (!el) return;
  let alvo = el.nextElementSibling;
  if (!alvo || !alvo.classList.contains('tab-alt-box')) { alvo = document.createElement('div'); alvo.className = 'tab-alt-box'; el.after(alvo); }
  const aberto = $('details', alvo) && $('details', alvo).open;
  alvo.innerHTML = html;
  if (aberto && $('details', alvo)) $('details', alvo).open = true;
}
