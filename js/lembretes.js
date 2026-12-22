/* Gastos · lembretes.js: avisos antes de as contas vencerem (só no app Android). */
'use strict';
VERSOES_JS.lembretes = '56';

// O site monta a lista dos próximos 60 dias; o app Android guarda e avisa na hora, mesmo fechado.
// state.lembretes = { ligado, antes: [0, 1, 3, 7], hora: '09:00', fatura, fixos }
const LEMBRETES_PADRAO = { ligado: false, antes: [0, 1], hora: '09:00', fatura: true, fixos: true };
const ANTES_NOMES = { 0: 'No dia', 1: '1 dia antes', 3: '3 dias antes', 7: '1 semana antes' };
const confLembretes = () => ({ ...LEMBRETES_PADRAO, ...(state.lembretes || {}) });

// contas a pagar nos próximos dias: { id, data, nome, valor, aberta }
function contasAVencer(dias = 60, hoje = new Date()) {
  const c = confLembretes(), h0 = isoDate(hoje), mk = monthKey(hoje);
  const fim = isoDate(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + dias));
  const r = [], cabe = d => d >= h0 && d <= fim;
  if (c.fatura) for (const cc of cartoes()) {
    for (let i = -2; i <= 3; i++) {
      const f = cicloFatura(shiftMonth(mk, i), cc);
      if (f.valor > 0 && !f.paga && cabe(f.vence)) r.push({ id: `fat-${idCartao(cc)}-${f.fim}`, data: f.vence, nome: `Fatura ${nomeCartao(cc)}`, valor: f.valor, aberta: f.fim >= h0 });
    }
  }
  if (c.fixos) {
    const temCartao = cartoes().length > 0;
    for (const f of state.fixos) {
      // no crédito quem vence é a fatura; entrada e investimento não são conta a pagar
      if (f.semLembrete || tipoCat(catById(f.cat)) !== 'gasto' || (temCartao && f.metodo === 'credito')) continue;
      for (let i = 0; i <= 3; i++) {
        const m = shiftMonth(mk, i), d = `${m}-${pad(Math.min(f.dia || 1, daysInMonth(m)))}`;
        if ((!f.inicio || m >= f.inicio) && cabe(d)) r.push({ id: `fixo-${f.id}-${m}`, data: d, nome: f.desc, valor: f.valor });
      }
    }
    for (const g of state.gastos) {
      // parcela de carnê ou gasto com data futura (o de hoje só conta se foi anotado antes)
      if (g.fixo || tipoOf(g) !== 'gasto' || !cabe(g.data) || (temCartao && g.metodo === 'credito')) continue;
      if (g.data === h0 && !(g.criado && isoDate(new Date(g.criado)) < h0)) continue;
      r.push({ id: `ag-${g.id}`, data: g.data, nome: g.desc, valor: g.valor });
    }
  }
  return r.sort((a, b) => a.data.localeCompare(b.data));
}

// os avisos prontos: [{ id, data, hora, titulo, texto }]
function montarLembretes(hoje = new Date()) {
  const c = confLembretes();
  if (!c.ligado) return [];
  let oculto = false;
  try { oculto = !!localStorage.getItem('gastos.pin') || localStorage.getItem('gastos.ocultarAoAbrir') === '1' || localStorage.getItem('gastos.ocultar') === '1'; } catch { /* ok */ }
  const h0 = isoDate(hoje), r = [];
  for (const e of contasAVencer(60, hoje)) for (const n of c.antes) {
    const v = parseISO(e.data), dia = isoDate(new Date(v.getFullYear(), v.getMonth(), v.getDate() - n));
    if (dia < h0) continue;
    const quando = n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`;
    const valor = oculto ? '' : `${e.aberta ? 'Até agora, ' : ''}${money(e.valor)} · `;
    r.push({ id: `${e.id}-${n}`, data: dia, hora: c.hora, titulo: `${e.nome} vence ${quando}`, texto: `${valor}vencimento dia ${e.data.slice(8)}/${e.data.slice(5, 7)}` });
  }
  return r.sort((a, b) => a.data.localeCompare(b.data)).slice(0, 100);
}

let lembretesEnviados = null;
function agendarLembretes() {
  if (!temNativo('agendarLembretes') || ui.demo) return;
  try {
    const j = JSON.stringify(montarLembretes());
    if (j === lembretesEnviados) return;
    NATIVO.agendarLembretes(j);
    lembretesEnviados = j;
  } catch { /* lembrete é extra: nunca atrapalha salvar */ }
}

// ── Ajustes → Lembretes
function renderLembretes() {
  const g = $('#ajLembretes');
  if (!g || !NATIVO) return;
  g.hidden = false;
  const tem = temNativo('agendarLembretes'), c = confLembretes();
  $('#lembAntigo').hidden = tem;
  $('#lembCorpo').hidden = !tem;
  if (!tem) { $('#ajLembretesInfo').textContent = 'Precisa atualizar o app'; return; }
  const est = NATIVO.lembretesEstado();
  $('#ajLembretesInfo').textContent = !c.ligado ? 'Aviso antes de a conta vencer' : est !== 'ok' ? 'Falta uma permissão' : `Ligado · ${c.antes.map(n => ANTES_NOMES[n].toLowerCase()).join(', ')}`;
  $('#lembLigado').checked = c.ligado;
  $('#lembOpcoes').hidden = !c.ligado;
  $('#lembSemPerm').hidden = !c.ligado || est === 'ok';
  $('#lembAntes').innerHTML = Object.entries(ANTES_NOMES).map(([n, t]) => `<label class="chip"><input type="checkbox" value="${n}" ${c.antes.includes(+n) ? 'checked' : ''}>${t}</label>`).join('');
  $$('#lembAntes input').forEach(i => i.onchange = () => {
    const antes = $$('#lembAntes input:checked').map(x => +x.value);
    if (!antes.length) { i.checked = true; toast('Deixe pelo menos um marcado', null, null, 'info'); return; }
    mudarLembretes({ antes });
  });
  $('#lembHora').value = c.hora;
  $('#lembFatura').checked = c.fatura;
  $('#lembFixos').checked = c.fixos;
  const l = montarLembretes();
  $('#lembProximos').innerHTML = l.length
    ? `<div class="rotulo">Próximos avisos</div><ul class="ops">${l.slice(0, 4).map(x => `<li><span>${escapeHtml(x.titulo)}<small>${dataCurta(x.data)} às ${x.hora}</small></span></li>`).join('')}</ul>`
    : '<p class="muted small">Nenhuma conta para lembrar ainda. Cadastre um cartão ou um lançamento fixo.</p>';
}
function mudarLembretes(o) { state.lembretes = { ...confLembretes(), ...o }; save(); renderLembretes(); }
function bindLembretes() {
  $('#lembLigado').onchange = e => {
    mudarLembretes({ ligado: e.target.checked });
    if (e.target.checked && NATIVO.lembretesEstado() !== 'ok') NATIVO.permitirLembretes();
  };
  $('#lembPermitir').onclick = () => NATIVO.permitirLembretes();
  $('#lembHora').onchange = e => { if (/^\d\d:\d\d/.test(e.target.value)) mudarLembretes({ hora: e.target.value.slice(0, 5) }); };
  $('#lembFatura').onchange = e => mudarLembretes({ fatura: e.target.checked });
  $('#lembFixos').onchange = e => mudarLembretes({ fixos: e.target.checked });
  $('#lembTestar').onclick = () => {
    if (NATIVO.lembretesEstado() !== 'ok') { NATIVO.permitirLembretes(); return; }
    const x = montarLembretes()[0];
    NATIVO.testarLembrete(x ? x.titulo : 'Lembrete de teste', x ? x.texto : 'É assim que o aviso aparece.');
    toast('Aviso de teste enviado: olhe a barra de notificações', null, null, 'sino');
  };
}
function abrirLembretes() { go('settings'); const g = $('#ajLembretes'); g.open = true; }
if (typeof window !== 'undefined') window.renderLembretes = renderLembretes;
