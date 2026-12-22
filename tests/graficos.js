// Toque nos gráficos, como no celular: o valor fica na tela depois de tirar o dedo, arrastar passa de ponto em
// ponto, segurar não seleciona texto nem troca de mês, e rolar a tela continua funcionando. (Playwright)
// Rodar: node tests/graficos.js
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const estadoExemplo = require('./estado-exemplo');
const RAIZ = path.join(__dirname, '..');
const HOJE = new Date('2026-11-30T12:00:00');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/json', '.woff2': 'font/woff2' };
let ok = 0, falhas = 0;
const conferir = (nome, cond, extra = '') => { if (cond) ok++; else { falhas++; console.log(`✗ ${nome} ${extra}`); } };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, colorScheme: 'light', reducedMotion: 'reduce' });
  await ctx.route('http://app.test/**', r => {
    const f = path.join(RAIZ, new URL(r.request().url()).pathname.replace(/^\//, '') || 'index.html');
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(f), contentType: TIPOS[path.extname(f)] });
  });
  await ctx.route(/^https?:\/\/(?!app\.test)/, r => r.abort());
  await ctx.addInitScript(e => { if (!localStorage.getItem('gastos.v1')) localStorage.setItem('gastos.v1', e); }, JSON.stringify(estadoExemplo(HOJE, RAIZ)));
  const pg = await ctx.newPage();
  await pg.clock.setFixedTime(HOJE);
  const erros = []; pg.on('pageerror', e => erros.push(e.message));
  await pg.goto('http://app.test/index.html');
  await pg.waitForTimeout(300);
  const cdp = await ctx.newCDPSession(pg);
  const dedo = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const espera = ms => pg.waitForTimeout(ms);
  const dica = () => pg.evaluate(() => { const t = document.querySelector('#tooltip'), r = t.getBoundingClientRect(); return t.hidden || !r.width ? null : t.innerText.replace(/\s+/g, ' '); });
  const naTela = sel => pg.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel);
  const centro = (sel, i) => pg.evaluate(([s, i]) => { const r = document.querySelectorAll(s)[i].getBoundingClientRect(); return [r.x + r.width / 2, r.bottom - 24]; }, [sel, i]);
  const limpar = () => pg.evaluate(() => esconderDicaGrafico());

  for (const [aba, sel] of [['analysis', '#futuroCard2 .hit'], ['analysis', '#flowChart .hit'], ['analysis', '#dailyChart .hit'], ['analysis', '#trendChart .hit'], ['invest', '#invChart .hit']]) {
    await pg.evaluate(([v, s]) => { ui.abaAnalise = s.startsWith('#futuro') ? 'futuro' : 'resumo'; go(v); }, [aba, sel]); await espera(120); await naTela(sel); await espera(80);
    let [x, y] = await centro(sel, 1);
    await dedo('touchStart', x, y); await espera(50); await dedo('touchEnd'); await espera(120);
    conferir(`${sel}: o valor fica depois do toque`, await dica());
    await limpar(); await pg.evaluate(v => { ui.month = '2026-11'; go(v); }, aba); await espera(120); await naTela(sel); await espera(80);
    [x, y] = await centro(sel, 1); const [x2] = await centro(sel, 3);
    // segura e arrasta (vale também no gráfico que desliza para o lado)
    await dedo('touchStart', x, y); await espera(300); const d1 = await dica();
    for (let k = 1; k <= 5; k++) { await dedo('touchMove', x + (x2 - x) * k / 5, y); await espera(20); }
    const d2 = await dica(); await dedo('touchEnd'); await espera(120);
    conferir(`${sel}: arrastar muda o ponto`, d1 && d2 && d1 !== d2, `${d1} → ${d2}`);
    conferir(`${sel}: o último valor fica ao soltar`, (await dica()) === d2);
    conferir(`${sel}: segurar não troca de mês`, (await pg.evaluate(() => ui.month)) === '2026-11');
    conferir(`${sel}: texto não selecionável`, await pg.evaluate(s => getComputedStyle(document.querySelector(s).closest('svg').querySelector('text')).userSelect === 'none', sel));
    conferir(`${sel}: sem menu de copiar`, await pg.evaluate(s => !document.querySelector(s).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })), sel));
    await limpar();
  }
  // rolar a tela começando em cima de um gráfico
  await pg.evaluate(() => abrirAnalise('resumo')); await espera(120); await naTela('#flowChart .hit'); await espera(80);
  const [x, y] = await centro('#flowChart .hit', 2), y0 = await pg.evaluate(() => scrollY);
  await dedo('touchStart', x, y); for (let k = 1; k <= 8; k++) { await dedo('touchMove', x, y - k * 20); await espera(16); } await dedo('touchEnd'); await espera(250);
  conferir('rolar por cima do gráfico continua rolando', (await pg.evaluate(() => scrollY)) - y0 > 60, `${(await pg.evaluate(() => scrollY)) - y0}px`);
  conferir('ao rolar, o valor some', !(await dica()));
  // tocar fora esconde
  await naTela('#flowChart .hit'); await espera(80);
  const [a, c] = await centro('#flowChart .hit', 2); await dedo('touchStart', a, c); await dedo('touchEnd'); await espera(80);
  const havia = await dica();
  const t = await pg.evaluate(() => { const r = document.querySelector('#flowCard h2').getBoundingClientRect(); return [r.x + 5, r.y + 5]; });
  await dedo('touchStart', ...t); await dedo('touchEnd'); await espera(80);
  conferir('tocar fora esconde o valor', havia && !(await dica()));
  // gráfico dentro de uma folha: o valor aparece por cima dela
  await pg.evaluate(() => { openSheet('<div class="chart" id="gT"></div>', () => {}); $('#gT').innerHTML = columnChart([10, 20, 30], ['a', 'b', 'c'], [['a', 10], ['b', 20], ['c', 30]], { width: 320 }); });
  await espera(400);
  const [fx, fy] = await centro('#gT .hit', 1); await dedo('touchStart', fx, fy); await dedo('touchEnd'); await espera(80);
  conferir('dentro de uma folha o valor aparece por cima', /20,00/.test(await dica() || '') && await pg.evaluate(() => document.querySelector('#tooltip').matches(':popover-open')), await dica());
  conferir('sem erros', !erros.length, erros.join(' | '));
  await b.close();
  console.log(`\ngráficos: ${ok} ok, ${falhas} falha(s)`);
  process.exit(falhas ? 1 : 0);
})();
