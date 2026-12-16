/* Gastos · nota.js: Foto da notinha: lê o texto da foto (no aparelho, sem internet e sem pagar nada), acha onde foi, o total, a data, a forma de pagamento e os itens, e vira um gasto. */
'use strict';
VERSOES_JS.nota = '53';

// ───────────────────────── Ler o texto da nota ─────────────────────────
const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
// dinheiro como sai na nota (e como o leitor às vezes confunde): 87,90 · 1.234,56 · R$ 87.90 · 87, 90
const RX_DINHEIRO = /(?:R\$\s*)?(\d{1,3}(?:\.\d{3})+|\d{1,6})\s?[,.]\s?(\d{2})(?![\d%])/g;
// o que não é valor: datas, horas, CNPJ/CPF, chave de acesso, telefones
const limparNumeros = s => s
  .replace(/\d{2}[\/.\-]\d{2}[\/.\-]\d{2,4}/g, ' ')
  .replace(/\d{1,2}:\d{2}(:\d{2})?/g, ' ')
  .replace(/\d{2,3}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/g, ' ')
  .replace(/\d{3}\.\d{3}\.\d{3}-\d{2}/g, ' ')
  .replace(/(\d{4}\s?){5,}/g, ' ');
// letra que o leitor troca por número no meio de um valor ("87,9O" → "87,90")
const consertarDigitos = s => s.replace(/(?<=\d[,.]?)[Oo]|[Oo](?=[,.]?\d)/g, '0').replace(/(?<=\d)[lI|]|[lI|](?=\d)/g, '1');
function valoresDaLinha(linha) {
  const out = [];
  for (const m of limparNumeros(consertarDigitos(linha)).matchAll(RX_DINHEIRO)) {
    const v = Math.round(parseFloat(m[1].replace(/\./g, '') + '.' + m[2]) * 100) / 100;
    if (v > 0 && v < 1e6) out.push(v);
  }
  return out;
}
const RX_PAGAR = /VALOR\s*(A\s*)?PAGAR|TOTAL\s*A\s*PAGAR|VALOR\s*PAGO|VL\.?\s*PAGO|TOTAL\s*PAGO|TOTAL\s*LIQUIDO/;
const RX_TOTAL = /VALOR\s*TOTAL|VL\.?\s*TOTAL|TOTAL\s*(R\$|GERAL|DA\s*(NOTA|COMPRA|CONTA|VENDA))|(^|\s)TOTAL(\s|:|$)/;
const RX_VALOR_SLIP = /^\s*VALOR\b|VALOR\s*(APROVADO|DA\s*(TRANSACAO|COMPRA|VENDA))|^\s*VENDA\b/;
const RX_NAO_TOTAL = /SUB\s*-?\s*TOTAL|TOTAL\s*DE\s*ITENS|QTD|QUANT|ITENS|TRIBUT|IMPOST|LEI\s*\d|12\.?741|DESCONTO|DESC\.|ACRESC|TROCO|APROX|IBPT|FEDERAL|ESTADUAL|MUNICIPAL|\bICMS\b|\bPIS\b|\bCOFINS\b|ECONOMI|PONTOS/;
const RX_CABECALHO = /CNPJ|CPF|\bI\.?E\.?\b|INSCRI|CUPOM|NFC|NF-?E|DANFE|DOCUMENTO|FISCAL|ELETRONIC|CONSUMIDOR|EXTRATO|\bSAT\b|\bRUA\b|^R\.|\bAV\b|AV\.|AVENIDA|RODOVIA|ESTRADA|\bROD\b|BAIRRO|\bCEP\b|FONE|TEL[:.\s]|WWW|HTTP|@|\d{5}-?\d{3}|VIA\s*(DO\s*)?(CLIENTE|ESTAB|LOJA)|COMPROVANTE|COPIA|\bPDV\b|OPERADOR|CAIXA\s*\d|STONE|CIELO|\bREDE\b|GETNET|PAGSEGURO|PAGBANK|SUMUP|SAFRAPAY|MERCADO\s*PAGO|\bTON\b|\bBIN\b|ITEM|CODIGO|DESCRICAO|QTD|VL\s*UNIT|DATA|EMISS|PROTOCOLO|CONSULTE|CHAVE|SERIE|NUMERO|N[°ºO]\s*\d/;
const SUFIXOS_EMPRESA = /\b(LTDA|LTD|ME|EPP|EIRELI|MEI|S\s*\/\s*A|S\.\s*A\.?|SA|CIA|EIRELLI)\b\.?/g;
const tituloNome = s => s.toLowerCase().replace(/(^|[\s\-/&])([a-zà-ú])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(De|Da|Do|Das|Dos|E)\b/g, w => w.toLowerCase());
function nomeDoLugar(linhas) {
  // nota é toda em maiúsculas: linha com letras misturadas no topo costuma ser sujeira da foto (borda, mesa)
  const maiusc = l => { const le = l.match(/\p{L}/gu) || []; return le.length && le.filter(c => c === c.toUpperCase()).length / le.length; };
  const topo = linhas.slice(0, 10);
  const ordem = [...topo.filter(l => maiusc(l) >= 0.85 && /\p{L}{4,}/u.test(l)), ...topo];
  for (const l of ordem) {
    const u = semAcento(l);
    if (RX_CABECALHO.test(u) || RX_PAGAR.test(u) || RX_TOTAL.test(u)) continue;
    const letras = (u.match(/[A-Z]/g) || []).length;
    if (letras < 3 || letras < u.replace(/\s/g, '').length * 0.6) continue;
    const limpo = l.replace(/[^\p{L}\d&'\s.\-]/gu, ' ').replace(/\s+/g, ' ').trim();
    const semSufixo = limpo.replace(new RegExp(SUFIXOS_EMPRESA.source, 'gi'), ' ').replace(/[\s.\-]+$/, '').replace(/\s+/g, ' ').trim();
    if (semSufixo.length < 3) continue;
    return tituloNome(semSufixo).slice(0, 40).trim();
  }
  return '';
}
function dataDaNota(linhas, hoje = new Date()) {
  const lim0 = new Date(hoje.getFullYear() - 1, hoje.getMonth(), hoje.getDate()), lim1 = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
  const achadas = [];
  linhas.forEach((l, i) => {
    for (const m of consertarDigitos(l).matchAll(/(?<!\d)(\d{2})[\/.\-](\d{2})[\/.\-](\d{4}|\d{2})(?!\d)/g)) {
      const a = m[3].length === 2 ? 2000 + +m[3] : +m[3], d = new Date(a, +m[2] - 1, +m[1]);
      if (d.getDate() !== +m[1] || d < lim0 || d > lim1) continue;
      achadas.push({ iso: isoDate(d), forte: /EMISS|DATA/.test(semAcento(l)), i });
    }
  });
  const f = achadas.find(x => x.forte) || achadas[0];
  return f ? f.iso : null;
}
function metodoDaNota(texto) {
  const u = semAcento(texto);
  const regras = [['credito', /CREDITO|\bCRED\b|CART(AO|\.)\s*(DE\s*)?CRED/], ['debito', /DEBITO|\bDEB\b|CART(AO|\.)\s*(DE\s*)?DEB/], ['pix', /\bPIX\b/],
    ['vale', /VALE\s*(ALIMENT|REFEI)|\bVR\b|\bVA\b|ALELO|SODEXO|PLUXEE|TICKET\s*(ALIM|REST)|\bCAJU\b|SWILE|FLASH|VR\s*BENEF/], ['dinheiro', /DINHEIRO|ESPECIE/]];
  let melhor = null;
  for (const [k, rx] of regras) { const m = u.match(rx); if (m && (!melhor || m.index < melhor.i)) melhor = { k, i: m.index }; }
  return melhor ? melhor.k : '';
}
// Junta o que o leitor achou em linhas (o nome do produto e o valor dele podem vir separados, à esquerda e à direita)
function juntarLinhas(caixas) {
  const cs = caixas.filter(c => c && String(c.t || '').trim()).map(c => ({ ...c, cy: c.y + c.h / 2 })).sort((a, b) => a.cy - b.cy);
  if (!cs.length) return [];
  const alt = cs.map(c => c.h).sort((a, b) => a - b)[Math.floor(cs.length / 2)] || 10;
  const linhas = [];
  for (const c of cs) {
    const l = linhas[linhas.length - 1];
    if (l && Math.abs(c.cy - l.cy) < alt * 0.55) { l.itens.push(c); l.cy = (l.cy * (l.itens.length - 1) + c.cy) / l.itens.length; }
    else linhas.push({ cy: c.cy, itens: [c] });
  }
  return linhas.map(l => l.itens.sort((a, b) => a.x - b.x).map(c => String(c.t).trim()).join('   '));
}
// O coração: do texto da nota para { desc, valor, data, metodo, parcelas, itens }
function lerNota(texto, hoje = new Date()) {
  const linhas = String(texto || '').split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const U = linhas.map(semAcento);
  // total: "valor a pagar" > "total" > "valor" (comprovante da maquininha); sem valor na linha, olha a de baixo
  let valor = null, iTotal = -1, certeza = false;
  for (const [rx, forte] of [[RX_PAGAR, true], [RX_TOTAL, true], [RX_VALOR_SLIP, true]]) {
    for (let i = 0; i < U.length && valor == null; i++) {
      if (!rx.test(U[i]) || (RX_NAO_TOTAL.test(U[i]) && !RX_PAGAR.test(U[i]))) continue;
      for (let k = i; k <= Math.min(i + 2, U.length - 1); k++) {
        if (k > i && (RX_NAO_TOTAL.test(U[k]) || /[A-Z]{4,}/.test(U[k].replace(/R\$|VALOR|TOTAL|PAGAR/g, '')))) break;
        const vs = valoresDaLinha(linhas[k]);
        if (vs.length) { valor = vs[vs.length - 1]; iTotal = i; certeza = forte; break; }
      }
    }
    if (valor != null) break;
  }
  const depois = iTotal >= 0 ? linhas.slice(iTotal).join('\n') : linhas.join('\n');
  const metodo = metodoDaNota(depois) || metodoDaNota(linhas.join('\n'));
  // parcelas: só na linha que fala de parcela ("CREDITO PARCELADO 3X", "PARCELAS: 03")
  let parcelas = 1;
  for (const u of U) {
    if (!/PARC/.test(u)) continue;
    const mp = u.match(/(\d{1,2})\s*(?:X|VEZES|PARCELAS)\b|PARC\w*\.?\s*:?\s*(?:EM\s*)?(\d{1,2})\b/);
    const k = mp ? +(mp[1] || mp[2]) : 0;
    if (k > 1 && k <= 24) { parcelas = k; break; }
  }
  // itens: linhas com letras e um valor no fim, antes do total
  const itens = [];
  const fimItens = iTotal >= 0 ? iTotal : linhas.length;
  for (let i = 0; i < fimItens; i++) {
    const u = U[i];
    if (RX_CABECALHO.test(u) && !/^\s*\d{1,3}\s/.test(u)) continue;
    if (RX_NAO_TOTAL.test(u) || RX_PAGAR.test(u) || RX_TOTAL.test(u) || RX_VALOR_SLIP.test(u)) continue;
    if (/DINHEIRO|ESPECIE|CARTAO|CREDITO|DEBITO|\bPIX\b|PAGAMENTO|AUT\b|NSU/.test(u)) continue;
    const vs = valoresDaLinha(linhas[i]);
    if (!vs.length) continue;
    let nome = linhas[i].replace(/^\s*\d{1,3}\s+/, '').replace(/^\d{4,14}\s+/, '')
      .replace(/\s+\d+([,.]\d+)?\s*(UN|UND|UNID|KG|G|GR|L|LT|ML|PC|PCT|CX|FD|DZ|M)\s*X\b.*$/i, '')
      .replace(/\s+\d+([,.]\d+)?\s+(UN|UND|UNID|KG|G|GR|L|LT|ML|PC|PCT|CX|FD|DZ|X)\b.*$/i, '')
      .replace(RX_DINHEIRO, ' ').replace(/[^\p{L}\d\s.%\-/]/gu, ' ').replace(/\s+/g, ' ').trim();
    nome = nome.replace(/(\s+\d+[,.]\d+)+$/, '').trim();
    if ((semAcento(nome).match(/[A-Z]/g) || []).length < 3) continue;
    itens.push({ nome: tituloNome(nome).slice(0, 40), valor: vs[vs.length - 1] });
    if (itens.length >= 60) break;
  }
  if (valor == null) {
    // sem a palavra "total": o valor que é a soma dos itens; senão dinheiro − troco; senão o maior que se repete
    const todos = linhas.flatMap(valoresDaLinha);
    const soma = Math.round(itens.reduce((t, i) => t + i.valor, 0) * 100) / 100;
    const din = U.findIndex(u => /DINHEIRO|ESPECIE/.test(u)), tr = U.findIndex(u => /TROCO/.test(u));
    const vDin = din >= 0 ? valoresDaLinha(linhas[din]).pop() : null, vTr = tr >= 0 ? valoresDaLinha(linhas[tr]).pop() : null;
    const cont = {};
    todos.forEach(v => { cont[v] = (cont[v] || 0) + 1; });
    const rep = Object.keys(cont).map(Number).filter(v => cont[v] > 1).sort((a, b) => b - a);
    if (itens.length > 1 && todos.some(v => Math.abs(v - soma) < 0.011 && !itens.some(i => i.valor === v))) valor = soma;
    else if (vDin && vTr && vDin > vTr) valor = Math.round((vDin - vTr) * 100) / 100;
    else valor = rep[0] ?? (todos.length ? Math.max(...todos) : null);
  }
  return { desc: nomeDoLugar(linhas), valor, certeza, data: dataDaNota(linhas, hoje) || isoDate(hoje), dataLida: !!dataDaNota(linhas, hoje), metodo, parcelas, itens, texto: linhas.join('\n') };
}
// categoria: pelo nome do lugar; se não souber, pelos itens
function categoriaDaNota(n) {
  const a = categorize(n.desc, 'gasto');
  if (a.certeza > 0 && a.cat !== TIPOS.gasto.outros) return a.cat;
  const b = categorize(n.itens.map(i => i.nome).join(' '), 'gasto');
  return b.certeza > 0 ? b.cat : a.cat;
}

// ───────────────────────── Foto → texto ─────────────────────────
// Diminui a foto, deixa em tons de cinza e com mais contraste (o leitor erra menos)
async function prepararFoto(arquivo) {
  const img = await new Promise((ok, erro) => {
    const i = new Image();
    i.onload = () => ok(i); i.onerror = () => erro(new Error('não abriu a imagem'));
    i.src = URL.createObjectURL(arquivo);
  });
  const lado = 2000, k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0, w, h);
  URL.revokeObjectURL(img.src);
  const colorida = cv.toDataURL('image/jpeg', 0.85);
  const d = cx.getImageData(0, 0, w, h), px = d.data, hist = new Uint32Array(256);
  for (let i = 0; i < px.length; i += 4) { const y = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000 | 0; px[i] = y; hist[y]++; }
  // estica o contraste: do 2% mais escuro ao 2% mais claro
  const n = w * h; let a = 0, b = 255, s = 0;
  for (; a < 255 && (s += hist[a]) < n * 0.02; a++);
  s = 0; for (; b > 0 && (s += hist[b]) < n * 0.02; b--);
  const esc = 255 / Math.max(1, b - a);
  for (let i = 0; i < px.length; i += 4) { const v = Math.max(0, Math.min(255, (px[i] - a) * esc)); px[i] = px[i + 1] = px[i + 2] = v; }
  cx.putImageData(d, 0, 0);
  return { canvas: cv, colorida, cinza: cv.toDataURL('image/jpeg', 0.9) };
}
// No app Android novo: o leitor do próprio celular (ML Kit). Devolve as linhas ou null.
function lerNoCelular(jpegDataUrl) {
  if (!NATIVO || typeof NATIVO.lerTexto !== 'function') return Promise.resolve(null);
  return new Promise(ok => {
    const t = setTimeout(() => { window.textoNativo = null; ok(null); }, 30000);
    window.textoNativo = json => {
      clearTimeout(t); window.textoNativo = null;
      try { const r = JSON.parse(json); ok(r && r.linhas && r.linhas.length ? juntarLinhas(r.linhas).join('\n') : null); } catch { ok(null); }
    };
    try { NATIVO.lerTexto(jpegDataUrl.replace(/^data:[^,]+,/, '')); } catch { clearTimeout(t); ok(null); }
  });
}
// Reserva (navegador e app antigo): Tesseract, guardado no próprio site (vendor/ocr), baixado só na primeira vez
let ocrWorker = null, ocrProgresso = null;
function carregarScript(src) {
  return new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => erro(new Error('sem internet para baixar o leitor')); document.head.appendChild(s); });
}
async function lerNoNavegador(canvas) {
  const base = new URL('vendor/ocr/', location.href).href;
  if (!window.Tesseract) await carregarScript(base + 'tesseract.min.js');
  if (!ocrWorker) {
    ocrWorker = await Tesseract.createWorker('por', 1, {
      workerPath: base + 'worker.min.js', corePath: base + 'tesseract-core-simd-lstm.wasm.js', langPath: base.replace(/\/$/, ''), gzip: true,
      logger: m => { if (ocrProgresso) ocrProgresso(m); },
    });
    await ocrWorker.setParameters({ preserve_interword_spaces: '1' });
  }
  const { data } = await ocrWorker.recognize(canvas, { rotateAuto: true });
  return data.text || '';
}

// ───────────────────────── Tela ─────────────────────────
function escolherFotoNota() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => { if (inp.files && inp.files[0]) lerFotoNota(inp.files[0]); };
  inp.click();
}
async function lerFotoNota(arquivo) {
  openSheet(`<h3>${ic('foto')}Lendo a nota…</h3>
    <div class="nota-lendo"><div class="nota-barra"><div id="notaBarra"></div></div><p class="muted small" id="notaEtapa">Preparando a foto</p></div>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button></div></div>`, () => {});
  const lendo = () => !!$('#notaEtapa') && $('#sheet').open;   // fechou ou abriu outra coisa: não mostra o resultado
  const etapa = (txt, pct) => { const e = $('#notaEtapa'), b = $('#notaBarra'); if (e) e.textContent = txt; if (b && pct != null) b.style.width = Math.round(pct * 100) + '%'; };
  try {
    const foto = await prepararFoto(arquivo);
    etapa('Lendo o texto da nota', 0.1);
    let texto = await lerNoCelular(foto.colorida);
    if (!texto) {
      ocrProgresso = m => {
        if (m.status === 'recognizing text') etapa('Lendo o texto da nota', 0.3 + m.progress * 0.7);
        else if (/load|download/i.test(m.status)) etapa('Baixando o leitor (só na primeira vez)', 0.05 + (m.progress || 0) * 0.25);
      };
      texto = await lerNoNavegador(foto.canvas);
      ocrProgresso = null;
    }
    if (!lendo()) return;
    const n = lerNota(texto);
    $('#sheet').close();
    setTimeout(() => abrirNotaLida(n, foto.colorida), 200);
  } catch (e) {
    ocrProgresso = null;
    if (!lendo()) return;
    etapa(`Não deu para ler a nota (${e.message || e}). Tente de novo com mais luz e a nota reta.`, 0);
  }
}
function abrirNotaLida(n, fotoUrl) {
  const cat0 = categoriaDaNota(n);
  const cs = typeof cartoes === 'function' ? cartoes() : [];
  const metodos = [['', 'Não sei', 'x'], ...Object.entries(METHODS).map(([k, m]) => [k, m.nome, ICONE_METODO[k]])];
  const hoje = isoDate(new Date());
  const notaItens = n.itens.length ? `Itens: ${n.itens.map(i => i.nome).join(', ')}` : '';
  openSheet(`<h3>${ic('foto')}Nota lida</h3>
    <div class="nota-topo"><img src="${fotoUrl}" alt="Foto da nota"><p class="muted small">${n.valor == null ? 'Não achei o total: coloque o valor.' : n.certeza ? 'Confira e toque em Adicionar.' : 'Não achei a palavra “total”: confira o valor.'}${n.dataLida ? '' : '<br>Não achei a data: ficou hoje.'}</p></div>
    <div class="valor-grande"><span>R$</span><input name="valor" inputmode="numeric" value="${n.valor != null ? n.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''}" aria-label="Valor em reais" required data-moeda></div>
    <div class="field"><label for="nDesc">Onde</label><input id="nDesc" name="desc" value="${escapeHtml(n.desc)}" placeholder="ex.: Mercado" required></div>
    <div class="rotulo">Categoria</div>
    <div class="grade-cats" role="radiogroup" aria-label="Categoria">${sortedCats('gasto').map(c => `<label><input type="radio" name="cat" value="${c.id}" ${c.id === cat0 ? 'checked' : ''}>${badge(c)}<span>${escapeHtml(c.nome)}</span></label>`).join('')}</div>
    <div class="field-row"><div class="field"><label for="nData">Data</label><input id="nData" type="date" name="data" value="${n.data}" max="${hoje}" required></div>
    <div class="field" id="nParcF" ${n.metodo === 'credito' ? '' : 'hidden'}><label for="nParc">Parcelas</label><input id="nParc" name="parcelas" type="number" min="1" max="24" value="${n.parcelas}"></div></div>
    <div class="rotulo">Forma de pagamento</div>
    <div class="chips-escolha" role="radiogroup" aria-label="Forma de pagamento">${metodos.map(([k, nome, i]) => `<label class="chip"><input type="radio" name="metodo" value="${k}" ${n.metodo === k ? 'checked' : ''}>${ic(i, 'ic-sm')}${nome}</label>`).join('')}</div>
    ${cs.length > 1 ? `<div class="chips-escolha" id="nCartoes" role="radiogroup" aria-label="Cartão" ${n.metodo === 'credito' ? '' : 'hidden'}>${cs.map((c, k) => `<label class="chip"><input type="radio" name="cartao" value="${idCartao(c)}" ${k === 0 ? 'checked' : ''}>${cartaoImg(c, 'xs')}${escapeHtml(nomeCartao(c))}</label>`).join('')}</div>` : ''}
    ${n.itens.length ? `<details class="nota-itens"><summary>${n.itens.length} ite${n.itens.length > 1 ? 'ns' : 'm'} na nota</summary><ul>${n.itens.map(i => `<li><span>${escapeHtml(i.nome)}</span><b class="num">${money(i.valor)}</b></li>`).join('')}</ul></details>
      <label class="check"><input type="checkbox" name="itens" checked> Guardar a lista de itens nas notas do gasto</label>` : ''}
    <details class="nota-texto"><summary>Ver o texto que o leitor achou</summary><pre>${escapeHtml(n.texto || '(nada)')}</pre></details>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Adicionar</button></div></div>`,
    (action, fd) => {
      const valor = parseAmount(String(fd.get('valor')).trim());
      if (!valor) { toast('Coloque o valor da nota'); return false; }
      const metodo = String(fd.get('metodo') || '');
      const p = { desc: String(fd.get('desc')).trim(), valor, data: fd.get('data') || hoje, metodo, parcelas: metodo === 'credito' ? Math.max(1, Math.min(24, +fd.get('parcelas') || 1)) : 1, cartao: metodo === 'credito' && fd.get('cartao') && fd.get('cartao') !== idCartao(state.cartao) ? String(fd.get('cartao')) : null };
      const cat = String(fd.get('cat') || cat0);
      const created = commitEntry(p.desc, p, cat);
      if (notaItens && fd.get('itens')) for (const g of created) if (g.cat === cat) g.nota = notaItens.slice(0, 1500);
      save();
      if (created[0].data.slice(0, 7) !== ui.month) ui.month = created[0].data.slice(0, 7);
      render();
      toast(`${money(valor)} em ${catById(cat).nome}${avisoOrcamento()}`, 'desfazer', () => {
        const ids = new Set(created.map(g => g.id));
        state.gastos = state.gastos.filter(g => !ids.has(g.id));
        save(); render();
      });
    });
  const form = $('#sheetForm');
  bindMoeda($('[data-moeda]', form));
  $$('input[name=metodo]', form).forEach(r => r.addEventListener('change', () => {
    const cred = r.value === 'credito' && r.checked;
    $('#nParcF', form).hidden = !cred;
    const cc = $('#nCartoes', form); if (cc) cc.hidden = !cred;
  }));
}
