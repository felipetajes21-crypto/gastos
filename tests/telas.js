// Tira screenshots de todas as abas em 360x800, 412x915 e 768x1024, claro e escuro, com e sem internet.
// Uso: node tests/telas.js <pasta-do-site> <pasta-de-saída> [--rapido]
// Também confere: sem erros de JavaScript, sem rolagem horizontal e (no site novo) sem emoji de interface.
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const estadoExemplo = require('./estado-exemplo');

const RAIZ = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const SAIDA = path.resolve(process.argv[3] || path.join(__dirname, 'saida'));
const RAPIDO = process.argv.includes('--rapido');
const HOJE = new Date('2026-11-30T12:00:00');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/json', '.json': 'application/json' };
const TAMANHOS = RAPIDO ? [[412, 915]] : [[360, 800], [412, 915], [768, 1024]];
const TEMAS = RAPIDO ? ['dark'] : ['dark', 'light'];
// "aba:parte" abre uma parte da Análise ou um grupo dos Ajustes
const ABAS = ['home', 'list', 'analysis', 'analysis:categorias', 'analysis:futuro', 'invest', 'settings', 'settings:ajAparencia', 'settings:ajCats', 'settings:ajFixos', 'settings:ajConta', 'settings:ajSeg', 'settings:ajVoz', 'settings:ajDados', 'settings:ajSobre'];
const CHECAR = !process.argv.includes('--sem-checar');

// Roda dentro da página: emoji fora dos badges de categoria e alvos de toque menores que 48px
function checarTela() {
  const emo = /[\u2190-\u21FF\u2300-\u23FF\u2460-\u24FF\u25A0-\u27BF\u2B00-\u2BFF\u2600-\u26FF\uFE0F]|[\uD83C-\uD83E][\uDC00-\uDFFF]/;
  const emojis = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const el = n.parentElement;
    if (!el || el.closest('.badge, option, optgroup, script, style, svg, [hidden], .ob-slide') || !el.getClientRects().length) continue;
    const m = n.textContent.match(emo);
    if (m && !/^[\u2190\u2192]$/.test(m[0])) emojis.add(`${m[0]} em "${n.textContent.trim().slice(0, 40)}"`);
  }
  const pequenos = [];
  const vista = document.querySelector('.view.active');
  for (const el of document.querySelectorAll('button, a[href], [role=button], select, input:not([type=radio]):not([type=checkbox]):not([type=file]):not([type=hidden]), label.chip, label.linha')) {
    if (!el.getClientRects().length || el.closest('[hidden], dialog:not([open]), .onboarding') || (!vista.contains(el) && !el.closest('.tabbar, .topbar'))) continue;
    if (el.closest('.chip-select') && el.tagName === 'SELECT') continue;
    if (el.tagName === 'INPUT' && el.closest('.quick, .busca')) continue;   // o alvo é a caixa inteira (56px)
    const r = el.getBoundingClientRect();
    const minimo = el.matches('.chip, label.chip, .chip-select, button.chip, .chips-seg button') ? 36 : 44;   // chips: 36 + área invisível de 6px em cima e embaixo
    if (r.height < minimo - 0.5) pequenos.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${[...el.classList].join('.')} ${Math.round(r.width)}x${Math.round(r.height)} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)}"`);
  }
  return { emojis: [...emojis], pequenos: [...new Set(pequenos)].slice(0, 8) };
}

(async () => {
  fs.mkdirSync(SAIDA, { recursive: true });
  const estado = estadoExemplo(HOJE, RAIZ);
  const b = await chromium.launch();
  const problemas = [];
  // --parte=1/2: divide o trabalho em processos que rodam ao mesmo tempo
  const [parte, partes] = ((process.argv.find(a => a.startsWith('--parte=')) || '--parte=1/1').slice(8)).split('/').map(Number);
  let vez = 0;
  for (const rede of RAPIDO ? ['online'] : ['online', 'offline']) for (const tema of TEMAS) for (const [w, h] of TAMANHOS) {
    if (rede === 'offline' && w !== 412) continue;
    if (vez++ % partes !== parte - 1) continue;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: tema, reducedMotion: 'reduce' });
    await ctx.route('http://app.test/**', r => {
      const p = new URL(r.request().url()).pathname.replace(/^\//, '') || 'index.html';
      if (p === 'rates.json') return rede === 'offline' ? r.abort('internetdisconnected') : r.fulfill({ body: fs.readFileSync(path.join(__dirname, 'fixtures/rates.json')), contentType: 'application/json' });
      const f = path.join(RAIZ, p);
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: TIPOS[path.extname(f)] });
    });
    await ctx.route(/^https?:\/\/(?!app\.test)/, r => r.abort());
    await ctx.addInitScript(([e, off]) => {
      if (!localStorage.getItem('gastos.v1')) localStorage.setItem('gastos.v1', e);
      if (off) Object.defineProperty(navigator, 'onLine', { get: () => false });
    }, [JSON.stringify(estado), rede === 'offline']);
    const pg = await ctx.newPage();
    await pg.clock.setFixedTime(HOJE);
    const erros = [];
    pg.on('pageerror', e => erros.push(e.message));
    await pg.goto('http://app.test/index.html');
    await pg.waitForTimeout(300);
    for (const aba of ABAS) {
      await pg.evaluate(v => {
        const [tela, parte] = v.split(':');
        if (tela === 'analysis') ui.abaAnalise = parte || 'resumo';
        if (tela !== 'settings' || !document.querySelector('#view-settings.active')) go(tela);
        if (tela === 'settings' && parte) document.getElementById(parte).open = true;
      }, aba);
      await pg.waitForTimeout(aba.includes(':') ? 150 : 300);
      const largura = await pg.evaluate(() => document.documentElement.scrollWidth);
      if (largura > w) problemas.push(`${aba} ${w}px ${tema}: rolagem horizontal (${largura}px)`);
      await pg.screenshot({ path: path.join(SAIDA, `${aba.replace(':', '_')}-${w}-${tema}-${rede}.png`), fullPage: true });
      if (CHECAR && rede === 'online') {
        const r = await pg.evaluate(checarTela);
        for (const e of r.emojis) problemas.push(`${aba} ${w} ${tema}: emoji de interface "${e}"`);
        for (const t of r.pequenos) problemas.push(`${aba} ${w} ${tema}: toque pequeno ${t}`);
      }
    }
    if (erros.length) problemas.push(`${w} ${tema} ${rede}: erros JS: ${erros.join(' | ')}`);
    await ctx.close();
  }
  await b.close();
  console.log(problemas.length ? 'PROBLEMAS:\n' + problemas.join('\n') : 'telas ok');
  process.exitCode = problemas.length ? 1 : 0;
})();
