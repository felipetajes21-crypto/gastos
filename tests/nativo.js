// Fase 5: o site conversando com o app Android, com uma ponte window.Android falsa.
// Confere o app ANTIGO (só os métodos de antes: nada novo aparece e nada quebra) e o app NOVO.
// Uso: node tests/nativo.js
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const http = require('http');
const estadoExemplo = require('./estado-exemplo');

const RAIZ = path.join(__dirname, '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/json', '.json': 'application/json' };
let ok = 0, falhas = 0;
const conferir = (nome, cond, extra = '') => { if (cond) ok++; else { falhas++; console.log(`✗ ${nome} ${extra}`); } };

// ponte falsa: grava as chamadas em window.__ch; "novo" liga os métodos da Fase 5
function ponte({ novo, compras }) {
  const ch = window.__ch = [];
  const reg = nome => (...a) => { ch.push([nome, ...a]); };
  const A = {
    avisosEstado: () => 'ativo', ativarAvisos: reg('ativarAvisos'), testarAviso: reg('testarAviso'), abrirInfoApp: reg('abrirInfoApp'),
    ouvir: reg('ouvir'), fechar: reg('fechar'), abrirApp: reg('abrirApp'), atualizarWidget: reg('atualizarWidget'),
    salvarArquivo: (...a) => { ch.push(['salvarArquivo', ...a]); return ''; },
  };
  if (novo) {
    let lista = compras.slice();
    const apps = [{ pacote: 'com.nu.production', nome: 'Nubank', ignorado: false }, { pacote: 'com.picpay', nome: 'PicPay', ignorado: false }];
    Object.assign(A, {
      definirTema: reg('definirTema'), biometriaDisponivel: () => 'sim', autenticarBiometria: reg('autenticarBiometria'),
      salvarBackup: (j) => { ch.push(['salvarBackup', j.length]); return ''; },
      comprasPendentes: () => JSON.stringify(lista), removerCompra: id => { ch.push(['removerCompra', id]); lista = lista.filter(c => c.id !== id); },
      appsDetectados: () => JSON.stringify(apps), ignorarApp: reg('ignorarApp'), notificar: reg('notificar'),
      agendarLembretes: reg('agendarLembretes'), lembretesEstado: () => window.__perm || 'sem-notificacao', permitirLembretes: reg('permitirLembretes'), testarLembrete: reg('testarLembrete'),
    });
  }
  window.Android = A;
}

(async () => {
  const srv = await new Promise(res => {
    const s = http.createServer((req, resp) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\//, '') || 'index.html';
      const f = p === 'rates.json' ? path.join(__dirname, 'fixtures/rates.json') : path.join(RAIZ, p);
      if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { resp.writeHead(404); return resp.end(); }
      resp.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
      resp.end(fs.readFileSync(f));
    }).listen(0, () => res(s));
  });
  const BASE = `http://localhost:${srv.address().port}/index.html`;
  const b = await chromium.launch();
  const erros = [];
  const ontem = Date.now() - 864e5;
  const compras = [
    { id: 'c1', quando: ontem, entrada: false, valor: '45,90', onde: 'Ifood', metodo: 'crédito', texto: 'ifood 45,90 crédito', titulo: 'Você gastou R$ 45,90 em Ifood', pacote: 'com.nu.production', app: 'Nubank' },
    { id: 'c2', quando: Date.now(), entrada: true, valor: '200,00', onde: 'Carlos Lima', metodo: 'pix', texto: 'recebi 200,00 pix de carlos lima', titulo: 'Você recebeu R$ 200,00 de Carlos Lima', pacote: 'br.com.intermedium', app: 'Inter' },
  ];
  const abrir = async (novo, { url = BASE, estado = estadoExemplo(new Date()), antes = null, tema = 'dark' } = {}) => {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, colorScheme: tema, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await ctx.addInitScript(ponte, { novo, compras });
    await ctx.addInitScript(([e, extra]) => { if (!localStorage.getItem('gastos.v1')) { localStorage.setItem('gastos.v1', e); for (const [k, v] of Object.entries(extra || {})) localStorage.setItem(k, v); } }, [JSON.stringify(estado), antes]);
    const pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push(`${novo ? 'novo' : 'antigo'}: ${e.message}`));
    await pg.goto(url);
    return { ctx, pg, ch: () => pg.evaluate(() => window.__ch) };
  };

  // ── App ANTIGO (o que está instalado hoje)
  {
    const { ctx, pg, ch } = await abrir(false);
    await pg.fill('#quickInput', 'café 8'); await pg.click('button.primary');
    await pg.click('[data-view=settings]');
    conferir('app antigo: opções novas ficam escondidas', await pg.isHidden('#bioLinha') && await pg.isHidden('#backupAutoLinha') && await pg.isHidden('#appsIgnorados'));
    await pg.click('#ajLembretes > summary');
    conferir('app antigo: lembretes pedem a versão nova', await pg.isVisible('#lembAntigo a[href$="gastos.apk"]') && !(await pg.isVisible('#lembLigado')));
    conferir('app antigo: sem caixa de compras', await pg.evaluate(() => document.querySelector('#comprasAviso').hidden));
    const w = (await ch()).filter(c => c[0] === 'atualizarWidget').pop();
    conferir('app antigo: widget continua recebendo o resumo', w && /"valor"/.test(w[1]) && /"linha"/.test(w[1]));
    await ctx.close();
  }

  // ── App NOVO
  {
    const { ctx, pg, ch } = await abrir(true);
    conferir('tema: pinta as barras do sistema (escuro)', (await ch()).some(c => c[0] === 'definirTema' && c[1] === 'escuro'));
    await pg.waitForTimeout(1800);
    const bk = (await ch()).find(c => c[0] === 'salvarBackup');
    conferir('backup automático semanal ao abrir', bk && bk[1] > 1000 && !!(await pg.evaluate(() => localStorage.getItem('gastos.ultimoBackupAuto'))));
    conferir('caixa "2 compras para confirmar" no Início', /2 compras para confirmar/.test(await pg.textContent('#comprasAviso')));
    await pg.screenshot({ path: path.join(__dirname, 'saida-compras-inicio.png') });
    await pg.click('#comprasAviso');
    await pg.screenshot({ path: path.join(__dirname, 'saida-compras.png') });
    const antes = await pg.evaluate(() => state.gastos.length);
    await pg.click('#sheetForm .compra[data-i="0"] [data-c=ok]');
    const novo = await pg.evaluate(() => state.gastos[state.gastos.length - 1]);
    const d = new Date(ontem), iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    conferir('confirmar anota a compra na data da notificação', (await pg.evaluate(() => state.gastos.length)) === antes + 1 && novo.valor === 45.9 && novo.cat === 'comida' && novo.metodo === 'credito' && novo.data === iso, JSON.stringify(novo));
    conferir('confirmar tira da caixa', (await ch()).some(c => c[0] === 'removerCompra' && c[1] === 'c1'));
    await pg.click('#sheetForm .compra [data-c=ignorar]');
    conferir('ignorar tira da caixa sem anotar', (await ch()).some(c => c[0] === 'removerCompra' && c[1] === 'c2') && (await pg.evaluate(() => state.gastos.length)) === antes + 1);
    conferir('caixa some quando acaba', await pg.evaluate(() => document.querySelector('#comprasAviso').hidden));
    // apps ignorados
    await pg.click('[data-view=settings]');
    await pg.click('#ajDados > summary');
    const backupVisivel = await pg.isVisible('#backupAutoLinha');
    await pg.click('#avisosCard > summary');
    conferir('app novo: opções aparecem em Ajustes', backupVisivel && await pg.isVisible('#appsIgnorados'));
    conferir('abrir um grupo fecha o outro', !(await pg.evaluate(() => document.querySelector('#ajDados').open)));
    await pg.click('#appsIgnorados');
    await pg.click('#sheetForm .apps-lista label.linha:has-text("PicPay")');
    conferir('apps ignorados: liga o PicPay', (await ch()).some(c => c[0] === 'ignorarApp' && c[1] === 'com.picpay' && c[2] === true));
    await pg.screenshot({ path: path.join(__dirname, 'saida-apps.png') });
    await ctx.close();
  }

  // ── Lembretes de contas
  {
    const { ctx, pg, ch } = await abrir(true);
    const listas = async () => (await ch()).filter(c => c[0] === 'agendarLembretes').map(c => JSON.parse(c[1]));
    conferir('lembretes: desligado manda lista vazia', (await listas()).every(l => !l.length));
    await pg.click('[data-view=analysis]'); await pg.click('#abaBtn-futuro');
    await pg.click('#lembConvite');
    conferir('convite em Futuro abre Ajustes → Lembretes', await pg.isVisible('#lembCorpo'));
    await pg.click('label.linha:has(#lembLigado)');
    conferir('ligar pede a permissão do Android', (await ch()).some(c => c[0] === 'permitirLembretes') && await pg.isVisible('#lembPermitir'));
    await pg.evaluate(() => { window.__perm = 'ok'; window.renderLembretes(); });
    conferir('com permissão: o aviso some', !(await pg.isVisible('#lembPermitir')));
    const l1 = (await listas()).pop();
    conferir('manda os avisos para o Android', l1.length > 0 && l1.every(x => x.id && /^\d{4}-\d\d-\d\d$/.test(x.data) && x.hora === '09:00' && x.titulo), JSON.stringify(l1[0]));
    conferir('mostra os próximos avisos', (await pg.$$('#lembProximos li')).length > 0);
    await pg.click('#lembAntes label:has(input[value="3"])');
    conferir('3 dias antes: manda mais avisos', (await listas()).pop().length > l1.length);
    await pg.fill('#lembHora', '20:15'); await pg.dispatchEvent('#lembHora', 'change');
    conferir('muda o horário', (await listas()).pop().every(x => x.hora === '20:15'));
    await pg.click('#lembTestar');
    conferir('testar aviso', (await ch()).some(c => c[0] === 'testarLembrete'));
    await pg.waitForTimeout(150);
    await pg.screenshot({ path: path.join(__dirname, 'saida-lembretes.png'), fullPage: true });
    // tirar um fixo dos lembretes
    const fx = await pg.evaluate(() => state.fixos.find(f => tipoCat(catById(f.cat)) === 'gasto' && f.metodo !== 'credito'));
    await pg.click('#ajFixos > summary'); await pg.click(`#recList li[data-id="${fx.id}"]`);
    await pg.click('#sheetForm label.check:has(input[name=lembrar])'); await pg.click('#sheetForm button[value=save]');
    conferir('fixo sem lembrete sai da lista', !(await listas()).pop().some(x => x.titulo.startsWith(fx.desc)), fx.desc);
    await pg.reload();
    conferir('fica guardado', await pg.evaluate(() => state.lembretes.ligado && state.lembretes.hora === '20:15' && state.lembretes.antes.join() === '0,1,3'));
    await ctx.close();
  }

  // ── Digital no bloqueio
  {
    const { ctx, pg, ch } = await abrir(true, { antes: { 'gastos.biometria': '1' } });
    await pg.evaluate(async () => { await guardarPin('2580'); });
    await pg.reload();
    conferir('com PIN e digital: abre pedindo a digital', await pg.isVisible('#bloqueio') && await pg.isVisible('#blqBio'));
    await pg.waitForTimeout(500);
    conferir('pede a digital sozinho', (await ch()).some(c => c[0] === 'autenticarBiometria'));
    await pg.evaluate(() => window.biometriaResultado(false));
    conferir('digital cancelada: continua bloqueado (dá para usar o PIN)', await pg.isVisible('#bloqueio'));
    await pg.evaluate(() => window.biometriaResultado(true));
    conferir('digital certa: desbloqueia', await pg.isHidden('#bloqueio'));
    await pg.click('[data-view=settings]');
    await pg.click('#ajSeg > summary');
    conferir('opção da digital aparece com PIN', await pg.isVisible('#bioLinha'));
    const w = (await ch()).filter(c => c[0] === 'atualizarWidget').pop();
    await pg.evaluate(() => save());
    const w2 = (await ch()).filter(c => c[0] === 'atualizarWidget').pop();
    conferir('com PIN, o widget esconde o valor', /"oculto":true/.test(w2[1]), (w2 || w || [])[1]);
    await ctx.close();
  }

  // ── Janelinha do widget aberta pelo aviso do banco
  {
    const estado = estadoExemplo(new Date()); estado.orcamentoMes = 500;
    const url = `${BASE}?rapido=1&add=${encodeURIComponent('ifood 45,90 crédito')}&compra=c1`;
    const { ctx, pg, ch } = await abrir(true, { url, estado, tema: 'light' });
    conferir('janelinha: texto do aviso já preenchido', (await pg.inputValue('#quickInput')) === 'ifood 45,90 crédito');
    await pg.screenshot({ path: path.join(__dirname, 'saida-rapido.png') });
    await pg.click('button.primary');
    await pg.waitForTimeout(1100);
    const c = await ch();
    conferir('janelinha: salvar tira a compra da caixa', c.some(x => x[0] === 'removerCompra' && x[1] === 'c1'));
    conferir('janelinha: aviso de orçamento vira notificação', c.some(x => x[0] === 'notificar' && /orçamento/i.test(x[2] || '')), JSON.stringify(c.filter(x => x[0] === 'notificar')));
    conferir('janelinha: fecha depois de salvar', c.some(x => x[0] === 'fechar'));
    await ctx.close();
  }

  await b.close(); srv.close();
  conferir('sem erros de JavaScript', !erros.length, erros.join(' | '));
  console.log(`\nnativo: ${ok} ok, ${falhas} falha(s)`);
  process.exitCode = falhas ? 1 : 0;
})();
