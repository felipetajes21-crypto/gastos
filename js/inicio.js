/* Gastos · inicio.js: Boas-vindas, dados de exemplo e inicialização. */
'use strict';
VERSOES_JS.inicio = '56';

// ───────────────────────── Boas-vindas e dados de exemplo ─────────────────────────
// Primeira vez (sem nenhum lançamento): 3 cartões curtos + "Ver com dados de exemplo".
function mostrarBoasVindas() {
  if (RAPIDO || state.onboarding || state.gastos.length) { if (!state.onboarding && state.gastos.length) { state.onboarding = 'visto'; save(); } return; }
  const ob = $('#onboarding'), slides = $('#obSlides');
  ob.hidden = false;
  const passo = () => Math.round(slides.scrollLeft / Math.max(1, slides.clientWidth));
  const atualizar = () => { const i = passo(); $$('#obDots button').forEach(b => b.classList.toggle('sel', +b.dataset.i === i)); $('#obComecar').textContent = i < 2 ? 'Continuar' : 'Começar'; };
  slides.addEventListener('scroll', atualizar, { passive: true });
  $$('#obDots button').forEach(b => b.onclick = () => slides.scrollTo({ left: +b.dataset.i * slides.clientWidth, behavior: calmo() ? 'auto' : 'smooth' }));
  const fechar = () => { ob.hidden = true; state.onboarding = 'visto'; save(); };
  $('#obComecar').onclick = () => { const i = passo(); if (i < 2) slides.scrollTo({ left: (i + 1) * slides.clientWidth, behavior: calmo() ? 'auto' : 'smooth' }); else { fechar(); $('#quickInput').focus(); } };
  $('#obExemplo').onclick = () => { fechar(); entrarExemplo(); };
  atualizar();
}
// Modo exemplo: carrega dados fictícios só na memória; seus dados continuam guardados e voltam ao sair.
function carregarScript(src) {
  return new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = erro; document.head.appendChild(s); });
}
function montarExemplo(ex) {
  const s = freshState();
  s.gastos = ex.gastos; s.fixos = ex.fixos; s.fixosLancados = ex.fixosLancados;
  for (const c of s.categorias) if (ex.orcamentos[c.id]) c.orcamento = ex.orcamentos[c.id];
  s.categorias.push(...ex.caixinhas);
  s.rend = Object.fromEntries(ex.caixinhas.map(c => [c.id, { ind: 'cdi', pct: 100 }]));
  s.metaInvest = ex.metaInvest; s.cartao = ex.cartao; s.onboarding = 'visto';
  return s;
}
async function entrarExemplo() {
  try { if (!window.dadosExemplo) await carregarScript('exemplo.js'); }
  catch { toast('Não consegui abrir os dados de exemplo', null, null, 'alerta'); return; }
  ui.demo = true;
  state = montarExemplo(window.dadosExemplo(new Date()));
  ui.month = hojeKey();
  document.body.classList.add('demo');
  $('#demoBar').hidden = false;
  go('home');
  toast('Dados de exemplo: explore à vontade, nada é salvo', null, null, 'brilho');
}
function sairExemplo() {
  ui.demo = false;
  state = load();
  document.body.classList.remove('demo');
  $('#demoBar').hidden = true;
  go('home');
  toast('De volta aos seus dados', null, null, 'ok');
}

// ───────────────────────── Inicialização ─────────────────────────
// Tela e código de versões diferentes: baixa tudo de novo e recarrega (no máximo 2 vezes seguidas)
const ARQUIVOS_JS = ['dados', 'leitor', 'entrada', 'telas', 'analise', 'investir', 'carteira', 'mercado', 'ajustes', 'nota', 'extras', 'lembretes', 'inicio'];
function versaoTrocada() {
  const vTela = (document.querySelector('meta[name=versao-app]') || {}).content;
  let tent = 0;
  try { tent = +sessionStorage.getItem('gastos.recarga') || 0; } catch { /* sem armazenamento */ }
  // a tela e todos os arquivos de js/ têm que ser da mesma versão
  const iguais = vTela === VERSAO_APP && ARQUIVOS_JS.every(a => VERSOES_JS[a] === vTela);
  if (iguais || tent >= 2) { try { sessionStorage.removeItem('gastos.recarga'); } catch { } return false; }
  try { sessionStorage.setItem('gastos.recarga', String(tent + 1)); } catch { }
  const limpar = typeof caches !== 'undefined' ? caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))) : Promise.resolve();
  Promise.all(['./', 'index.html', 'styles.css', 'sw.js', ...ARQUIVOS_JS.map(a => `js/${a}.js`)].map(u => fetch(u, { cache: 'reload' }).catch(() => {})))
    .then(() => limpar).catch(() => {}).finally(() => location.reload());
  return true;
}

function init() {
  if (versaoTrocada()) return;
  ui.month = monthKey(new Date());
  bindSheetArrastar();
  bindNativo();
  // segurança: PIN ao abrir e ao voltar depois de 1 minuto fora
  bloquear();
  document.addEventListener('visibilitychange', () => { if (document.hidden) bloqueio.escondidoEm = Date.now(); else if (bloqueio.escondidoEm && Date.now() - bloqueio.escondidoEm > 60000) bloquear(); });
  $('#blqEsqueci').onclick = esqueciPin;
  $('#pinSwitch').onchange = async e => {
    if (e.target.checked) { e.target.checked = false; openPin(false); return; }
    if (!confirm('Tirar o PIN? O app vai abrir sem pedir senha.')) { e.target.checked = true; return; }
    try { localStorage.removeItem(PIN_KEY); } catch { /* ok */ }
    renderSettings(); toast('PIN removido', null, null, 'cadeado');
  };
  $('#pinTrocar').onclick = () => openPin(true);
  try { if (localStorage.getItem('gastos.ocultarAoAbrir') === '1') { document.body.classList.add('oculto'); localStorage.setItem('gastos.ocultar', '1'); } } catch { /* ok */ }
  $('#ocultarAoAbrir').onchange = e => { try { localStorage.setItem('gastos.ocultarAoAbrir', e.target.checked ? '1' : '0'); } catch { /* ok */ } };
  $('#orcGeralBtn').onclick = openOrcamento;
  $('#contaAjustes').onclick = openConta;
  $('#novoInvest').onclick = openNovoInvest;
  $('#organizarInv').onclick = () => { ui.organizando = !ui.organizando; renderInvest(); };
  $('#buscarAtivo').onclick = () => openBuscaAtivo();
  $('#retroBtn').onclick = openRetro;
  $('#maisFiltros').onclick = openFiltros;
  $('#exportFiltro').onclick = () => exportCSV(ui.listaAtual || [], `extrato-filtrado-${isoDate(new Date())}.csv`);
  // olho: esconde os valores (lembrado só neste aparelho)
  try { if (localStorage.getItem('gastos.ocultar') === '1') document.body.classList.add('oculto'); } catch { /* ok */ }
  const olho = () => { const o = document.body.classList.contains('oculto'); $('#olhoBtn').setAttribute('aria-pressed', String(o)); $('#olhoBtn').setAttribute('aria-label', o ? 'Mostrar valores' : 'Ocultar valores'); $('#olhoBtn').innerHTML = ic(o ? 'olho-off' : 'olho'); };
  olho();
  $('#olhoBtn').onclick = () => { const o = document.body.classList.toggle('oculto'); try { localStorage.setItem('gastos.ocultar', o ? '1' : '0'); } catch { /* ok */ } olho(); };
  $('#periodoFilter').onchange = e => { if (e.target.value === 'custom') { openFiltros(); return; } ui.periodo = e.target.value; ui.filtro = { ...(ui.filtro || {}), de: '', ate: '' }; renderList(); };
  $('#verExemplo').onclick = () => entrarExemplo();
  $('#demoSair').onclick = sairExemplo;
  // teclado aberto: esconde a barra de abas
  const vv = window.visualViewport;
  if (vv) vv.addEventListener('resize', () => document.body.classList.toggle('teclado', vv.height < window.innerHeight * 0.78));
  document.addEventListener('focusin', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.target.closest('dialog') && matchMedia('(pointer: coarse)').matches) document.body.classList.add('teclado'); });
  document.addEventListener('focusout', () => setTimeout(() => { if (!/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && !(vv && vv.height < window.innerHeight * 0.78)) document.body.classList.remove('teclado'); }, 120));
  // taxas: atualiza sozinho quando a internet volta e quando você volta para o app
  window.addEventListener('online', () => { taxas.voltouInternet = true; loadRates(true); });
  window.addEventListener('offline', renderTaxasTag);
  addEventListener('resize', moverIndicador);
  seguirIndicador();
  $('#quickForm').addEventListener('submit', submitQuick);
  $('#micBtn').onclick = toggleMic;
  $('#fotoBtn').onclick = escolherFotoNota;
  // carrossel dos gráficos do mês: bolinhas acompanham o arrasto e levam ao gráfico
  const car = $('#diaCarrossel');
  if (car) {
    car.addEventListener('scroll', () => {
      const i = Math.round(car.scrollLeft / Math.max(1, car.clientWidth));
      $$('#diaDots button').forEach(b => b.classList.toggle('sel', +b.dataset.i === i));
    }, { passive: true });
    $$('#diaDots button').forEach(b => b.onclick = () => car.scrollTo({ left: +b.dataset.i * car.clientWidth, behavior: 'smooth' }));
  }
  $$('#temaSeg button').forEach(b => b.onclick = () => { state.tema = b.dataset.tema; save(); aplicarTema(); render(); });
  bindGruposAjustes();
  bindLembretes();
  $$('#abasAnalise button').forEach((b, i, bs) => {
    b.onclick = () => { ui.abaAnalise = b.dataset.aba; esconderDicaGrafico(); renderAnalysis(); scrollTo({ top: 0 }); };
    b.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = bs[(i + d + bs.length) % bs.length]; n.click(); n.focus(); } };
  });
  aplicarTema();
  if (typeof matchMedia !== 'undefined') matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarTema);
  $('#trendPrev').onclick = () => { ui.mesesDesloc = (ui.mesesDesloc || 0) - 6; renderMesesAnalise(); };
  $('#trendNext').onclick = () => { ui.mesesDesloc = (ui.mesesDesloc || 0) + 6; renderMesesAnalise(); };
  $('#trendHoje').onclick = () => { ui.mesesDesloc = 0; renderMesesAnalise(); };
  if (RAPIDO) document.body.classList.add('rapido');
  if (NATIVO) document.body.classList.add('no-app');
  $('#rapidoAbrir').onclick = () => NATIVO && NATIVO.abrirApp && NATIVO.abrirApp();
  $('#avisosAtivar').onclick = () => NATIVO && NATIVO.ativarAvisos && NATIVO.ativarAvisos();
  $('#avisosTestar').onclick = () => { if (NATIVO && NATIVO.testarAviso) { NATIVO.testarAviso(); toast('Aviso de teste enviado — olhe a barra de notificações'); } };
  $('#avisosInfoApp').onclick = () => NATIVO && NATIVO.abrirInfoApp && NATIVO.abrirInfoApp();
  renderAvisos();
  window.addEventListener('storage', e => { if (e.key === KEY) recarregarDados(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { recarregarDados(); agendarLembretes(); renderLembretes(); renderAvisos(); loadRates(); } });
  // link para baixar o app Android (só aparece no Android, fora do app)
  if (!NATIVO && /Android/i.test(navigator.userAgent)) $('#appCard').hidden = false;
  if (RAPIDO) $('#quickWrap').scrollIntoView();
  $('#micStop').onclick = pararMic;
  document.addEventListener('visibilitychange', () => { if (document.hidden) pararMic(); });
  aplicarMicVisivel();
  $('#vozBotao').checked = state.vozBotao !== false;
  $('#vozBotao').onchange = e => { state.vozBotao = e.target.checked; save(); aplicarMicVisivel(); };
  $('#vozResposta').checked = state.vozFalar === true;
  $('#vozResposta').onchange = e => { state.vozFalar = e.target.checked; save(); };
  $('#quickInput').addEventListener('input', () => { if (pending) pending.catManual = pending.catManual && $('#quickInput').value.trim() !== ''; updatePreview(); });
  $('#prevMonth').onclick = () => { ui.month = shiftMonth(ui.month, -1); ui.mesesDesloc = 0; render(); };
  $('#nextMonth').onclick = () => { ui.month = shiftMonth(ui.month, 1); ui.mesesDesloc = 0; render(); };
  $$('.tab').forEach(t => t.onclick = () => { if (t.dataset.view === 'list') { ui.cat = ''; ui.tipoFiltro = 'tudo'; } go(t.dataset.view); });
  $$('[data-goto]').forEach(b => b.onclick = () => { ui.cat = ''; if (b.dataset.aba) abrirAnalise(b.dataset.aba); else go(b.dataset.goto); });
  $('#searchInput').addEventListener('input', e => { ui.search = e.target.value; renderList(); $('#searchInput').focus(); });
  $('#catFilter').addEventListener('change', e => { ui.cat = e.target.value; renderList(); });
  $('#addCat').onclick = () => openCategory(null);
  $('#invAdd').onclick = () => openMove(null, false);
  $('#invTake').onclick = () => openMove(null, true);

  if ($('#invVerTodas')) $('#invVerTodas').onclick = () => { ui.cat = ''; ui.search = ''; ui.tipoFiltro = 'invest'; go('list'); };
  $$('#tipoSeg button').forEach(b => b.onclick = () => {
    ui.tipoForce = ui.tipoForce === b.dataset.tipo ? null : b.dataset.tipo;
    if (pending) pending.catManual = false;
    if ($('#quickInput').value.trim()) updatePreview(); else updateSeg(ui.tipoForce);
    $('#quickInput').focus();
  });
  $$('#listSeg button').forEach(b => b.onclick = () => { ui.tipoFiltro = b.dataset.tipo; ui.cat = ''; renderList(); });
  $('#addRec').onclick = () => openRecurring(null);
  $('#exportCsv').onclick = () => exportCSV();
  $('#pasteBtn').onclick = openPaste;
  $('#exportJson').onclick = () => {
    if (ui.demo) { toast('No modo exemplo não há backup: são dados fictícios', null, null, 'info'); return; }
    download(`gastos-backup-${isoDate(new Date())}.json`, JSON.stringify(state, null, 1), 'application/json');
    try { localStorage.setItem('gastos.ultimoBackup', String(Date.now())); } catch { /* ok */ }
    renderSettings();
  };
  $('#csvInput').onchange = async e => { const f = e.target.files[0]; if (f) importCSV(await f.text()); e.target.value = ''; };
  $('#jsonInput').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data.gastos)) throw new Error('formato');
      if (!confirm(`Restaurar backup com ${data.gastos.length} gastos? Isso substitui os dados atuais.`)) return;
      localStorage.setItem(KEY, JSON.stringify(data));
      state = load(); render(); toast('Backup restaurado');
    } catch { toast('Arquivo de backup inválido'); }
    e.target.value = '';
  };
  $('#wipe').onclick = () => {
    if (!confirm('Apagar TODOS os gastos, categorias e aprendizados deste aparelho?')) return;
    if (!confirm('Tem certeza? Não dá para desfazer (a não ser que você tenha um backup).')) return;
    state = freshState(); save(); render(); toast('Tudo apagado');
  };
  // atalho: "/" foca a entrada
  document.addEventListener('keydown', e => { if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') { e.preventDefault(); go('home'); $('#quickInput').focus(); } });

  // ?add=texto (atalhos do iPhone / Android) → já lança o gasto
  const params = new URLSearchParams(location.search);
  const pre = params.get('add') || params.get('text');
  ui.compraId = params.get('compra');
  runRecurring();
  if (temCarteira() && sincronizarProventos()) save();   // proventos pagos desde a última vez (com os dados guardados)
  render();
  moverIndicador();
  loadRates(true);
  mostrarBoasVindas();
  setTimeout(backupAutomatico, 1500);
  if (pre) { $('#quickInput').value = pre; updatePreview(); history.replaceState(null, '', location.pathname + (RAPIDO ? '?rapido=1' : '')); }
  atualizarWidget();
  agendarLembretes();
  if (RAPIDO) {
    $('#quickInput').focus();
    if (new URLSearchParams(location.search).has('voz')) setTimeout(toggleMic, 300);
  }
  protegerDados().then(renderPersist);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // quando chega uma versão nova do app, recarrega uma vez para já mostrar a novidade
    const jaTinha = !!navigator.serviceWorker.controller;
    let recarregou = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!jaTinha || recarregou || document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.value) return;
      recarregou = true;
      location.reload();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  }
}

if (typeof window !== 'undefined' && document.readyState !== 'loading') init();
else document.addEventListener('DOMContentLoaded', init);
