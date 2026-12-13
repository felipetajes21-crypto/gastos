/* Gastos · ajustes.js: Ajustes, folhas de edição, importar/exportar, navegação e toast. */
'use strict';
VERSOES_JS.ajustes = '51';

// ── Ajustes
function renderSettings() {
  renderCartaoAjustes();
  const counts = {};
  for (const g of state.gastos) counts[g.cat] = (counts[g.cat] || 0) + 1;
  $('#catList').innerHTML = Object.entries(TIPOS).map(([t, T]) => `<li class="group-head">${T.plural}</li>` + sortedCats(t).map(c => `<li data-id="${c.id}" role="button" tabindex="0">${badge(c)}<span class="n">${escapeHtml(c.nome)}<small>${counts[c.id] || 0} lançamentos · ${(c.palavras || []).slice(0, 6).map(escapeHtml).join(', ')}${(c.palavras || []).length > 6 ? '…' : ''}</small></span><span class="b">${+c.orcamento ? money(c.orcamento) + '/mês' : ''}</span>${ic('dir', 'ic-sm seta')}</li>`).join('')).join('');
  $$('#catList li[data-id]').forEach(li => li.onclick = () => openCategory(li.dataset.id));
  $('#recList').innerHTML = state.fixos.length ? state.fixos.map(f => `<li data-id="${f.id}" role="button" tabindex="0">${badge(catById(f.cat))}<span class="n">${escapeHtml(f.desc)}<small>todo dia ${f.dia} · ${TIPOS[tipoCat(catById(f.cat))].nome.toLowerCase()}</small></span><span class="b">${tipoCat(catById(f.cat)) === 'entrada' ? '+' : ''}${money(f.valor)}</span>${ic('dir', 'ic-sm seta')}</li>`).join('') : '<li class="vazio">Nenhum lançamento fixo cadastrado.</li>';
  $$('#recList li[data-id]').forEach(li => li.onclick = () => openRecurring(li.dataset.id));
  const bytes = new Blob([localStorage.getItem(KEY) || '']).size;
  $('#storageInfo').textContent = `Versão ${VERSAO_APP} · ${state.gastos.length} lançamentos neste aparelho · ${(bytes / 1024).toFixed(0)} KB`;
  let ub = null;
  try { ub = +localStorage.getItem('gastos.ultimoBackup') || null; } catch { /* sem armazenamento */ }
  $('#backupInfo').textContent = ub ? `Último backup: ${new Date(ub).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')}` : 'Seus dados ficam só neste aparelho. Ainda sem backup.';
  $('#verExemplo').hidden = !!ui.demo;
  const soma = state.categorias.reduce((a, c) => a + (+c.orcamento || 0), 0);
  $('#contaInfo').textContent = contaAtiva() ? `Na conta agora: ${money(saldoContaHoje())} · toque para ajustar` : 'Informe quanto tem na conta: o que sobra passa para o próximo mês.';
  $('#orcGeralInfo').textContent = +state.orcamentoMes > 0 ? `${money(state.orcamentoMes)} por mês · aviso em 80% e 100%` : soma ? `Soma das categorias: ${money(soma)} · toque para definir um total` : 'Defina quanto quer gastar no mês';
  const rec = recorrentes();
  $('#sugestoesFixos').innerHTML = rec.length ? `<div class="sug-wrap"><p class="sug-h">${ic('repetir', 'ic-sm')}Parece conta fixa</p>${sugestoesHtml(rec, 4)}</div>` : '';
  bindSugestoes($('#sugestoesFixos'), rec);
  const temPin = !!pinSalvo();
  $('#pinSwitch').checked = temPin;
  $('#pinTrocar').hidden = !temPin;
  $('#pinInfo').textContent = temPin ? 'Ligado: o app pede o PIN ao abrir e ao voltar depois de 1 minuto.' : 'Pede um PIN de 4 a 6 números ao abrir o app.';
  try { $('#ocultarAoAbrir').checked = localStorage.getItem('gastos.ocultarAoAbrir') === '1'; } catch { /* ok */ }
  renderPersist();
  renderNativo();
}

// ───────────────────────── Folhas de edição ─────────────────────────
const isOutros = id => Object.values(TIPOS).some(t => t.outros === id);
const sortedCats = t => catsOf(t).sort((a, b) => (isOutros(a.id) - isOutros(b.id)) || (!!a.reserva - !!b.reserva));
function catOptgroups(sel) {
  return Object.entries(TIPOS).map(([t, T]) => `<optgroup label="${T.plural}">${sortedCats(t).map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${c.emoji} ${escapeHtml(c.nome)}</option>`).join('')}</optgroup>`).join('');
}
const catOptions = catOptgroups;
function methodOptions(sel) { return '<option value="">—</option>' + Object.entries(METHODS).map(([k, m]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${m.nome}</option>`).join(''); }
function openSheet(html, onSubmit) {
  const dlg = $('#sheet'), form = $('#sheetForm');
  form.innerHTML = html;
  form.onsubmit = e => {
    const action = e.submitter && e.submitter.value;
    if (action === 'cancel') return;
    e.preventDefault();
    if (onSubmit(action, new FormData(form)) !== false) { if (action === 'save' && navigator.vibrate) navigator.vibrate(10); dlg.close(); }
  };
  dlg.style.transform = '';
  if (dlg.open) dlg.close();
  dlg.showModal();
  dlg.scrollTop = 0;
  dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
}
// Arrastar a alça (ou o topo do sheet) para baixo fecha
function bindSheetArrastar() {
  const dlg = $('#sheet');
  let y0 = null, dy = 0;
  const ini = e => { if (dlg.scrollTop > 0 || (e.target.closest('input, textarea, select, button, label') && !e.target.closest('.sheet-alca'))) return; y0 = e.clientY; dy = 0; };
  dlg.addEventListener('pointerdown', ini);
  dlg.addEventListener('pointermove', e => {
    if (y0 == null) return;
    dy = Math.max(0, e.clientY - y0);
    if (dy > 4) { dlg.style.transition = 'none'; dlg.style.transform = `translateY(${dy}px)`; }
  });
  const fim = () => {
    if (y0 == null) return;
    y0 = null;
    dlg.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1)';
    if (dy > 110) { dlg.style.transform = 'translateY(100%)'; setTimeout(() => { dlg.close(); dlg.style.transform = ''; dlg.style.transition = ''; }, 220); }
    else dlg.style.transform = '';
  };
  dlg.addEventListener('pointerup', fim);
  dlg.addEventListener('pointercancel', fim);
}

function openExpense(id) {
  const g = state.gastos.find(x => x.id === id);
  if (!g) return;
  if (g.ativo && catById(g.cat).carteira) { openOrdem(g.cat, !!g.resgate, g.ativo.t, g); return; }
  const t0 = tipoOf(g);
  const hoje = isoDate(new Date()), d = new Date(), ontem = isoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
  const quando = g.data === hoje ? 'hoje' : g.data === ontem ? 'ontem' : 'outra';
  // categorias em grade de badges: as do mesmo tipo primeiro
  const ordem = [t0, ...Object.keys(TIPOS).filter(t => t !== t0)];
  const grade = ordem.map(t => `<span class="tipo-t">${TIPOS[t].plural}</span>` + sortedCats(t).map(c => `<label><input type="radio" name="cat" value="${c.id}" ${c.id === g.cat ? 'checked' : ''}>${badge(c)}<span>${escapeHtml(c.nome)}</span></label>`).join('')).join('');
  const cs = typeof cartoes === 'function' ? cartoes() : [];
  const metodos = [['', 'Nenhuma', 'x'], ...Object.entries(METHODS).map(([k, m]) => [k, m.nome, ICONE_METODO[k]])];
  openSheet(`<h3>${ic('editar')}Editar ${TIPOS[t0].nome.toLowerCase()}</h3>
    <div class="valor-grande"><span>R$</span><input name="valor" inputmode="numeric" value="${g.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}" aria-label="Valor em reais" required data-moeda></div>
    <div class="field"><label for="fDesc">Descrição</label><input id="fDesc" name="desc" value="${escapeHtml(g.desc)}" required></div>
    <div class="rotulo">Categoria</div>
    <div class="grade-cats" role="radiogroup" aria-label="Categoria">${grade}</div>
    <div class="rotulo">Data</div>
    <div class="chips-escolha" role="radiogroup" aria-label="Data">
      <label class="chip"><input type="radio" name="quando" value="hoje" ${quando === 'hoje' ? 'checked' : ''}>Hoje</label>
      <label class="chip"><input type="radio" name="quando" value="ontem" ${quando === 'ontem' ? 'checked' : ''}>Ontem</label>
      <label class="chip"><input type="radio" name="quando" value="outra" ${quando === 'outra' ? 'checked' : ''}>${ic('calendario', 'ic-sm')}Outra</label>
      <input type="date" name="data" class="chip" value="${g.data}" required ${quando === 'outra' ? '' : 'hidden'} aria-label="Escolher a data">
    </div>
    <div class="rotulo">Forma de pagamento</div>
    <div class="chips-escolha" role="radiogroup" aria-label="Forma de pagamento">${metodos.map(([k, nome, i]) => `<label class="chip"><input type="radio" name="metodo" value="${k}" ${(g.metodo || '') === k ? 'checked' : ''}>${ic(i, 'ic-sm')}${nome}</label>`).join('')}</div>
    ${cs.length > 1 ? `<div class="chips-escolha" id="ccEscolha" role="radiogroup" aria-label="Cartão" ${g.metodo === 'credito' ? '' : 'hidden'}>${cs.map(c => `<label class="chip"><input type="radio" name="cartao" value="${idCartao(c)}" ${idCartao(cartaoById(g.cartao)) === idCartao(c) ? 'checked' : ''}>${cartaoImg(c, 'xs')}${escapeHtml(nomeCartao(c))}</label>`).join('')}</div>` : ''}
    ${g.titulo || isTesouroCat(g.cat) ? `<div class="field-row"><div class="field"><label>Título do Tesouro</label><input name="titulo" list="tesNomes" value="${escapeHtml(g.titulo || '')}" placeholder="ex.: Tesouro IPCA+ 2035"><datalist id="tesNomes">${(TESOURO ? TESOURO.titulos : []).map(t => `<option value="${escapeHtml(t.nome)}">`).join('')}</datalist></div><div class="field"><label>Taxa da compra (%)</label><input name="taxa" inputmode="decimal" value="${g.taxa != null ? String(g.taxa).replace('.', ',') : ''}" placeholder="ex.: 13,45"></div></div><div class="field-row"><div class="field"><label>Cotas</label><input name="cotas" inputmode="decimal" value="${g.cotas ? String(g.cotas).replace('.', ',') : ''}" placeholder="opcional"></div><div class="field"><label>Preço por cota</label><input name="pu" inputmode="decimal" value="${g.pu ? String(g.pu).replace('.', ',') : ''}" placeholder="opcional"></div></div>` : ''}
    <label class="check" id="resgateRow" ${t0 === 'invest' ? '' : 'hidden'}><input type="checkbox" name="resgate" ${g.resgate ? 'checked' : ''}> É um resgate (tirei dinheiro do investimento)</label>
    <div class="field"><label for="fNota">Notas</label><textarea id="fNota" name="nota" placeholder="opcional">${escapeHtml(g.nota || '')}</textarea></div>
    <div class="sheet-actions"><button class="btn danger" value="delete">${ic('lixo', 'ic-sm')}Excluir${g.grupo ? ' parcelas' : ''}</button><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') {
        const removed = state.gastos.filter(x => g.grupo ? x.grupo === g.grupo && x.data >= g.data : x.id === g.id);
        const ids = new Set(removed.map(x => x.id));
        state.gastos = state.gastos.filter(x => !ids.has(x.id));
        removed.forEach(x => ignorarProvento(x));
        save(); render();
        toast(removed.length > 1 ? `${removed.length} parcelas excluídas` : 'Excluído', 'desfazer', () => { removed.forEach(x => ignorarProvento(x, false)); state.gastos.push(...removed); save(); render(); });
        return;
      }
      const valor = parseAmount(fd.get('valor').trim());
      if (!valor) { toast('Valor inválido'); return false; }
      const newCat = fd.get('cat'), oldCat = g.cat, oldValor = g.valor, oldData = g.data;
      Object.assign(g, { desc: fd.get('desc').trim(), valor, data: fd.get('data'), cat: newCat, metodo: fd.get('metodo'), nota: fd.get('nota').trim() });
      // cartão da compra (vale para todas as parcelas)
      for (const x of g.grupo ? state.gastos.filter(y => y.grupo === g.grupo) : [g]) {
        if (g.metodo === 'credito' && fd.get('cartao') && fd.get('cartao') !== idCartao(state.cartao)) x.cartao = String(fd.get('cartao'));
        else if (g.metodo !== 'credito' || fd.get('cartao')) delete x.cartao;
      }
      if (g.auto === 'provento' && g.prov) g.prov.manual = true;   // editou o provento: o app não mexe mais nele
      if (tipoCat(catById(newCat)) === 'invest' && fd.get('resgate')) g.resgate = true; else delete g.resgate;
      if (fd.has('titulo')) {
        const nt = String(fd.get('titulo')).trim(), tx = parseFloat(String(fd.get('taxa') || '').replace(',', '.'));
        const puPago = parseAmount(String(fd.get('pu') || '').trim());
        const cotas = parseFloat(String(fd.get('cotas') || '').replace(/\./g, '').replace(',', '.'));
        if (cotas > 0) g.cotas = cotas; else delete g.cotas;
        if (nt !== (g.titulo || '') || valor !== oldValor || g.data !== oldData || (isNaN(tx) ? null : tx) !== (g.taxa ?? null) || (puPago || null) !== (g.pu || null)) delete g.qtd;
        if (nt) g.titulo = nt; else delete g.titulo;
        if (!isNaN(tx)) g.taxa = tx; else delete g.taxa;
        if (puPago) g.pu = puPago; else delete g.pu;
      }
      learn(g.desc.replace(/\s*\(\d+\/\d+\)$/, ''), newCat, oldCat);
      save(); render();
      toast('Salvo');
    });
  const form = $('#sheetForm');
  $$('input[name=cat]', form).forEach(r => r.onchange = () => { $('#resgateRow').hidden = tipoCat(catById(r.value)) !== 'invest'; });
  const ccEsc = $('#ccEscolha', form);
  if (ccEsc) $$('input[name=metodo]', form).forEach(r => r.addEventListener('change', () => { ccEsc.hidden = r.value !== 'credito'; }));
  const dataIn = $('input[name=data]', form);
  $$('input[name=quando]', form).forEach(r => r.onchange = () => {
    dataIn.hidden = r.value !== 'outra';
    if (r.value === 'hoje') dataIn.value = hoje; else if (r.value === 'ontem') dataIn.value = ontem; else dataIn.focus();
  });
  bindMoeda($('[data-moeda]', form));
  const marcada = $('input[name=cat]:checked', form);
  if (marcada) marcada.closest('label').scrollIntoView({ block: 'nearest' });
}
// Máscara de moeda: digita só números e o valor se forma pelos centavos (1 → 0,01 · 1234 → 12,34)
function bindMoeda(inp) {
  if (!inp) return;
  inp.addEventListener('input', () => {
    const dig = inp.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 11);
    inp.value = (+dig / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  });
  inp.addEventListener('focus', () => setTimeout(() => { try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch { /* ok */ } }, 0));
}

function openCategory(id) {
  const isNew = !id;
  const c = isNew ? { id: '', nome: '', emoji: '🏷️', palavras: [], orcamento: '' } : state.categorias.find(x => x.id === id);
  const tc = tipoCat(c);
  openSheet(`<h3>${isNew ? 'Nova categoria' : 'Editar categoria'}</h3>
    <div class="field-row" style="grid-template-columns: 80px 1fr">
      <div class="field"><label>Emoji</label><input name="emoji" value="${escapeHtml(c.emoji)}" maxlength="4" style="text-align:center;font-size:20px"></div>
      <div class="field"><label>Nome</label><input name="nome" value="${escapeHtml(c.nome)}" required></div>
    </div>
    <div class="rotulo">Cor</div>
    <div class="cores-escolha" role="radiogroup" aria-label="Cor da categoria">${CORES_CAT.map((h, i) => `<label style="background:${h}"><input type="radio" name="cor" value="${h}" ${!isNew && corCat(c) === h ? 'checked' : ''} aria-label="Cor ${i + 1}"></label>`).join('')}</div>
    <div class="field"><label>Tipo</label><select name="tipo" ${isOutros(c.id) ? 'disabled' : ''}>${Object.entries(TIPOS).map(([t, T]) => `<option value="${t}" ${t === tc ? 'selected' : ''}>${T.nome}</option>`).join('')}</select></div>
    <div class="field" id="orcField" ${tc === 'gasto' ? '' : 'hidden'}><label>Orçamento mensal (R$, opcional)</label><input name="orcamento" inputmode="decimal" value="${c.orcamento ? String(c.orcamento).replace('.', ',') : ''}" placeholder="ex.: 800"></div>
    <div class="field"><label>Palavras-chave (separadas por vírgula)</label><textarea name="palavras" placeholder="ex.: academia, smartfit">${escapeHtml((c.palavras || []).join(', '))}</textarea></div>
    <div class="sheet-actions">${!isNew && !isOutros(c.id) ? '<button class="btn danger" value="delete">Excluir</button>' : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') {
        const dest = TIPOS[tc].outros;
        if (!confirm(`Excluir “${c.nome}”? Os lançamentos dela vão para “${catById(dest).nome}”.`)) return false;
        state.gastos.forEach(g => { if (g.cat === c.id) g.cat = dest; });
        state.fixos.forEach(f => { if (f.cat === c.id) f.cat = dest; });
        state.categorias = state.categorias.filter(x => x.id !== c.id);
        (state.removidas || (state.removidas = [])).push(c.id);
        save(); render(); return;
      }
      const data = {
        nome: fd.get('nome').trim(), emoji: fd.get('emoji').trim() || '🏷️',
        orcamento: parseAmount((fd.get('orcamento') || '').trim()) || 0,
        palavras: fd.get('palavras').split(',').map(s => norm(s)).filter(Boolean),
      };
      if (fd.get('cor')) data.cor = fd.get('cor');
      const tipo = isOutros(c.id) ? tc : fd.get('tipo');
      if (tipo !== 'gasto') data.orcamento = 0;
      if (isNew) addCategory(data.nome, tipo, data);
      else { Object.assign(c, data); if (tipo === 'gasto') delete c.tipo; else c.tipo = tipo; }
      save(); render();
    });
  const ts = $('#sheetForm select[name=tipo]');
  ts.onchange = () => { $('#orcField').hidden = ts.value !== 'gasto'; };
}

function openRecurring(id) {
  const isNew = !id;
  const f = isNew ? { desc: '', valor: '', dia: new Date().getDate(), cat: '', metodo: '' } : state.fixos.find(x => x.id === id);
  openSheet(`<h3>${isNew ? 'Novo lançamento fixo' : 'Editar lançamento fixo'}</h3>
    <p class="muted small">Pode ser gasto (aluguel), entrada (salário, mesada) ou investimento (aporte todo mês) — depende da categoria.</p>
    <div class="field"><label>Descrição</label><input name="desc" value="${escapeHtml(f.desc)}" placeholder="ex.: Aluguel, Salário, Caixinha" required></div>
    <div class="field-row">
      <div class="field"><label>Valor (R$)</label><input name="valor" inputmode="decimal" value="${f.valor ? String(f.valor).replace('.', ',') : ''}" required></div>
      <div class="field"><label>Dia do mês</label><input name="dia" type="number" min="1" max="31" value="${f.dia}" required></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Categoria</label><select name="cat"><option value="">automática</option>${catOptions(f.cat)}</select></div>
      <div class="field"><label>Pagamento</label><select name="metodo">${methodOptions(f.metodo)}</select></div>
    </div>
    <div class="sheet-actions">${!isNew ? '<button class="btn danger" value="delete">Excluir</button>' : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') { state.fixos = state.fixos.filter(x => x.id !== f.id); save(); render(); return; }
      const valor = parseAmount(fd.get('valor').trim());
      if (!valor) { toast('Valor inválido'); return false; }
      const desc = fd.get('desc').trim();
      const data = { desc, valor, dia: Math.max(1, Math.min(31, +fd.get('dia'))), cat: fd.get('cat') || categorize(desc).cat, metodo: fd.get('metodo') };
      if (isNew) state.fixos.push({ id: uid(), inicio: monthKey(new Date()), ...data });
      else Object.assign(f, data);
      save(); runRecurring(); render();
    });
}

// ───────────────────────── Importar / exportar ─────────────────────────
function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/)[0];
  const delim = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}

const EN_MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const PT_MONTHS = { jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5, jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11 };
function parseAnyDate(s) {
  s = norm(s).split('→')[0].trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) { let y = +m[3]; if (y < 100) y += 2000; return isoDate(new Date(y, +m[2] - 1, +m[1])); }
  m = s.match(/^([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})/); // November 9, 2026
  if (m && m[1] in EN_MONTHS) return isoDate(new Date(+m[3], EN_MONTHS[m[1]], +m[2]));
  m = s.match(/^(\d{1,2}) de ([a-z]{3})[a-z]*\.? de (\d{4})/); // 9 de novembro de 2026
  if (m && m[2] in PT_MONTHS) return isoDate(new Date(+m[3], PT_MONTHS[m[2]], +m[1]));
  m = s.match(/^(\d{1,2}) ([a-z]{3})[a-z]*\.? (\d{4})/);
  if (m && (m[2] in PT_MONTHS || m[2] in EN_MONTHS)) return isoDate(new Date(+m[3], (PT_MONTHS[m[2]] ?? EN_MONTHS[m[2]]), +m[1]));
  const d = new Date(s);
  return isNaN(d) ? null : isoDate(d);
}
function parseMoneyCell(s) {
  const t = String(s).replace(/[^\d.,-]/g, '');
  if (!t) return null;
  // decide decimal: último separador com 1-2 dígitos depois
  const m = t.match(/[.,](\d{1,2})$/);
  let v;
  if (m) v = parseFloat(t.slice(0, -m[0].length).replace(/[.,]/g, '') + '.' + m[1]);
  else v = parseFloat(t.replace(/[.,]/g, ''));
  return isFinite(v) ? Math.abs(v) : null;
}

function matchCategory(name, tipo) {
  const n = norm(name);
  if (!n) return null;
  const pool = tipo ? catsOf(tipo) : state.categorias;
  // "IF e Senai" = "Senai ou IF" = "IF / Senai"
  const key = s => norm(s).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(w => w && !['e', 'ou', 'and', 'or'].includes(w)).sort().join(' ');
  let c = pool.find(x => norm(x.nome) === n) || pool.find(x => key(x.nome) === key(name)) || pool.find(x => norm(x.nome).includes(n) || n.includes(norm(x.nome)));
  if (!c) {
    const guess = categorize(name, tipo);
    if (!isOutros(guess.cat) && guess.certeza > 0.5) c = catById(guess.cat);
  }
  return c ? c.id : null;
}

function addCategory(nome, tipo = 'gasto', extra = {}) {
  const c = { id: uid(), nome, emoji: guessEmoji(nome), palavras: [], ...extra };
  c.nome = c.nome[0].toUpperCase() + c.nome.slice(1);
  if (tipo !== 'gasto') c.tipo = tipo;
  state.categorias.push(c);
  return c;
}
function guessEmoji(name) {
  const n = norm(name);
  if (/\b(if|senai|escola|facul|faculdade|colegio|ifsp|ifrs|ifsc|campus|universidade|cantina)\b/.test(n)) return '🏫';
  if (/cartao|fatura/.test(n)) return '💳';
  if (/amor|namor|mulher|date/.test(n)) return '❤️';
  return '🏷️';
}

function importCSV(text) {
  const rows = parseCSV(text);
  if (rows.length < 2) { toast('CSV vazio'); return; }
  const head = rows[0].map(norm);
  const find = (...names) => head.findIndex(h => names.some(n => h === n || h.includes(n)));
  let iDesc = find('nome', 'name', 'descricao', 'description', 'gasto', 'item', 'titulo', 'title', 'o que');
  let iVal = find('valor', 'value', 'preco', 'price', 'amount', 'quantia', 'total', 'custo');
  let iDate = find('data', 'date', 'quando', 'created');
  const iTipo = head.findIndex(h => ['tipo', 'type', 'movimento', 'natureza'].includes(h));
  const iCat = head.findIndex((h, i) => i !== iTipo && ['categoria', 'category', 'tipo', 'tag', 'tags'].some(n => h === n || h.includes(n)));
  const iMet = find('pagamento', 'forma', 'metodo', 'method', 'cartao', 'conta');
  const iNote = find('obs', 'nota', 'notes', 'comentario');
  // heurísticas se não achar pelo nome
  const sample = rows.slice(1, 20);
  if (iVal < 0) iVal = head.findIndex((_, i) => sample.filter(r => parseMoneyCell(r[i]) != null && /\d/.test(r[i]) && !/[a-z]{3,}/i.test(r[i])).length > sample.length * 0.7);
  if (iDate < 0) iDate = head.findIndex((_, i) => i !== iVal && sample.filter(r => parseAnyDate(r[i] || '')).length > sample.length * 0.7);
  if (iDesc < 0) iDesc = head.findIndex((_, i) => i !== iVal && i !== iDate);
  if (iVal < 0) { toast('Não encontrei a coluna de valor no CSV'); return; }

  const known = new Set(state.gastos.map(g => `${g.data}|${norm(g.desc)}|${g.valor}`));
  let added = 0, skipped = 0, newCats = 0;
  for (const r of rows.slice(1)) {
    const valor = parseMoneyCell(r[iVal] || '');
    if (!valor) { skipped++; continue; }
    const desc = (r[iDesc] || '').trim() || 'Sem descrição';
    const data = (iDate >= 0 && parseAnyDate(r[iDate] || '')) || isoDate(new Date());
    let cat = null;
    const tv = iTipo >= 0 ? norm(r[iTipo]) : '';
    const tipoRow = /^(entrada|receita|renda|ganho|income)/.test(tv) ? 'entrada' : /^(invest|aporte|aplica|resgate)/.test(tv) ? 'invest' : iTipo >= 0 && tv ? 'gasto' : undefined;
    const resgate = /^resgate/.test(tv);
    if (iCat >= 0 && r[iCat] && r[iCat].trim()) {
      const name = r[iCat].split(',')[0].trim();
      cat = matchCategory(name, tipoRow);
      if (!cat) { cat = addCategory(name, tipoRow || 'gasto').id; newCats++; } // cria a categoria que existe no Notion
    }
    if (!cat) cat = categorize(desc, tipoRow).cat;
    let metodo = '';
    if (iMet >= 0 && r[iMet]) { const pm = parseText('x ' + r[iMet]).metodo; metodo = pm || ''; }
    const key = `${data}|${norm(desc)}|${valor}`;
    if (known.has(key)) { skipped++; continue; }
    known.add(key);
    const g = { id: uid(), desc, valor, data, cat, metodo, nota: iNote >= 0 ? (r[iNote] || '').trim() : '', criado: Date.now() + added };
    if (resgate && tipoCat(catById(cat)) === 'invest') g.resgate = true;
    state.gastos.push(g);
    if (iCat >= 0) learn(desc, cat);
    added++;
  }
  save(); render();
  toast(`${added} lançamentos importados${skipped ? `, ${skipped} ignorados (vazios ou repetidos)` : ''}${newCats ? `, ${newCats} categorias novas` : ''}`);
}

// Cola o texto de uma página do Notion (ou do bloco de notas):
// cada linha com valor vira um gasto; linhas sem valor são títulos de seção.
// Se a linha não tem descrição, usa o título da seção como descrição e categoria.
function parsePasted(text) {
  const out = [];
  let header = '', secTipo;
  for (let line of text.split(/\r?\n/)) {
    line = line.replace(/^[-*•☐☑✓\d]+[.)]\s+/, '').replace(/^#+\s*/, '').trim();
    if (!line) continue;
    const p = parseText(line);
    if (!p.valor) {
      header = line.replace(/[:：]$/, '').trim();
      const h = norm(header);
      secTipo = /^(entradas?|receitas?|recebidos?|ganhos?|rendas?)\b/.test(h) ? 'entrada' : /^(investimentos?|aportes?|aplicacoes|guardado)\b/.test(h) ? 'invest' : /^(gastos?|saidas?|despesas?)\b/.test(h) ? 'gasto' : /^(geral|diversos|outros)$/.test(h) ? undefined : secTipo;
      continue;
    }
    const tipo = p.tipo || secTipo;
    const generic = /^(geral|gastos?|outros|diversos|total|entradas?|receitas?|recebidos?|ganhos?|investimentos?|aportes?|saidas?|despesas?)$/i.test(norm(header));
    let desc = p.desc, cat;
    if (!desc && header && !generic) {
      desc = header;
      cat = matchCategory(header, tipo);
      if (!cat) cat = addCategory(header, tipo || 'gasto').id;
    }
    desc = desc || 'Sem descrição';
    cat = cat || categorize(desc, tipo).cat;
    const item = { desc, valor: p.valor, data: p.data, metodo: p.metodo, cat };
    if (p.resgate && tipoCat(catById(cat)) === 'invest') item.resgate = true;
    out.push(item);
  }
  return out;
}
function openPaste() {
  openSheet(`<h3>Colar do Notion</h3>
    <p class="muted small">No Notion (até no celular): abra a página do mês → selecione tudo → copiar. Cole aqui. Entendo linhas como <b>R$8,00 mercado (01/07)</b>; títulos como “IF e Senai” viram categoria das linhas sem descrição.</p>
    <div class="field"><textarea name="txt" style="height:220px" placeholder="R$27,07 mercado (01/07)\nR$3,21 uber (02/07)"></textarea></div>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Importar</button></div></div>`,
    (action, fd) => {
      const before = JSON.stringify(state.categorias);
      const items = parsePasted(fd.get('txt') || '');
      if (!items.length) { state.categorias = JSON.parse(before); toast('Não achei nenhum valor no texto'); return false; }
      const known = new Set(state.gastos.map(g => `${g.data}|${norm(g.desc)}|${g.valor}`));
      const fresh = items.filter(g => !known.has(`${g.data}|${norm(g.desc)}|${g.valor}`));
      if (!confirm(`Encontrei ${items.length} lançamentos (${money(sum(items))}).${fresh.length < items.length ? ` ${items.length - fresh.length} já estavam no app e serão pulados.` : ''} Importar?`)) { state.categorias = JSON.parse(before); return false; }
      fresh.forEach((g, i) => { state.gastos.push({ id: uid(), ...g, nota: '', criado: Date.now() + i }); learn(g.desc, g.cat); });
      save(); render();
      toast(`${fresh.length} lançamentos importados`);
    });
}

function download(name, content, type) {
  if (NATIVO && NATIVO.salvarArquivo) {
    const r = NATIVO.salvarArquivo(name, content, type);
    toast(r || `Salvo em Downloads: ${name}`);
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportCSV(lista = state.gastos, nome = `gastos-${isoDate(new Date())}.csv`) {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [['Nome', 'Valor', 'Data', 'Tipo', 'Categoria', 'Pagamento', 'Observação'].join(',')];
  for (const g of [...lista].sort((a, b) => a.data.localeCompare(b.data))) {
    const t = tipoOf(g) === 'invest' && g.resgate ? 'Resgate' : TIPOS[tipoOf(g)].nome;
    lines.push([q(g.desc), g.valor.toFixed(2), g.data, q(t), q(catById(g.cat).nome), q(g.metodo ? METHODS[g.metodo].nome : ''), q(g.nota || '')].join(','));
  }
  download(nome, '﻿' + lines.join('\n'), 'text/csv;charset=utf-8');
}

// ───────────────────────── Navegação & toast ─────────────────────────
const calmo = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function go(view) {
  const trocar = () => {
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    $$('.tab').forEach(t => { const a = t.dataset.view === view; t.classList.toggle('active', a); if (a) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
    $('#tooltip').hidden = true;
    scrollTo({ top: 0 });
    render();
    moverIndicador();
  };
  const atual = $('.view.active');
  if (document.startViewTransition && !calmo() && atual && atual.id !== 'view-' + view) document.startViewTransition(trocar);
  else trocar();
}
// pílula que acompanha a aba ativa. A aba cresce com animação, então a pílula é medida de novo
// a cada mudança de tamanho das abas (ResizeObserver) e no fim da animação, não só no clique.
function moverIndicador() {
  const ind = $('#tabInd'), t = $('.tab.active');
  if (!ind || !t) return;
  ind.style.left = t.offsetLeft + 'px'; ind.style.width = t.offsetWidth + 'px';
}
function seguirIndicador() {
  const bar = $('#tabbar');
  if (!bar) return;
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(() => moverIndicador()); bar.querySelectorAll('.tab').forEach(t => ro.observe(t)); }
  bar.addEventListener('transitionend', e => { if (e.target.classList.contains('tab')) moverIndicador(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(moverIndicador);
  moverIndicador();
}
let toastTimer;
function toast(msg, actionLabel, action, icone) {
  const t = $('#toast');
  t.innerHTML = icone ? ic(icone) : (actionLabel === 'desfazer' ? ic('ok') : '');
  const span = document.createElement('span'); span.textContent = msg; t.appendChild(span);
  if (actionLabel) {
    const b = document.createElement('button'); b.textContent = actionLabel;
    b.onclick = () => { action(); t.hidden = true; };
    t.appendChild(b);
  }
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.hidden = true, Math.max(actionLabel ? 6000 : 3000, msg.length * 70));
}
