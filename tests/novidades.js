// Testa as funções novas do redesign de ponta a ponta. Uso: node tests/novidades.js
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const http = require('http');
const estadoExemplo = require('./estado-exemplo');

const RAIZ = path.join(__dirname, '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/json', '.json': 'application/json' };
const RATES = fs.readFileSync(path.join(__dirname, 'fixtures/rates.json'));
let ok = 0, falhas = 0;
const conferir = (nome, cond, extra = '') => { if (cond) ok++; else { falhas++; console.log(`✗ ${nome} ${extra}`); } };

// servidor local de verdade (o service worker só funciona em http://localhost)
function servidor(opts = {}) {
  return new Promise(res => {
    const srv = http.createServer((req, resp) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\//, '') || 'index.html';
      if (p === 'rates.json') {
        if (opts.ratesFalha) { resp.writeHead(503); return resp.end(); }
        return setTimeout(() => { resp.writeHead(200, { 'Content-Type': 'application/json' }); resp.end(RATES); }, opts.ratesDemora || 0);
      }
      const f = path.join(RAIZ, p);
      if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { resp.writeHead(404); return resp.end(); }
      resp.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
      let corpo = fs.readFileSync(f);
      if (opts.trocar) corpo = opts.trocar(p, corpo.toString());
      resp.end(corpo);
    }).listen(0, () => res(srv));
  });
}

(async () => {
  const b = await chromium.launch();
  const erros = [];

  // ── 1. Primeira vez: boas-vindas e modo exemplo (sem tocar nos dados)
  {
    const srv = await servidor();
    const url = `http://localhost:${srv.address().port}/index.html`;
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, colorScheme: 'dark', reducedMotion: 'reduce' });
    const pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push('1: ' + e.message));
    await pg.goto(url);
    conferir('boas-vindas aparece na primeira vez', await pg.isVisible('#onboarding'));
    await pg.screenshot({ path: path.join(__dirname, 'saida-onboarding.png') });
    await pg.click('#obComecar'); await pg.waitForTimeout(150); await pg.click('#obComecar'); await pg.waitForTimeout(150);
    conferir('3º passo mostra "Começar"', (await pg.textContent('#obComecar')).trim() === 'Começar');
    await pg.click('#obExemplo');
    await pg.waitForSelector('#demoBar:not([hidden])');
    const nEx = await pg.evaluate(() => state.gastos.length);
    const salvo = await pg.evaluate(() => JSON.parse(localStorage.getItem('gastos.v1')));
    conferir('modo exemplo carrega dados fictícios', nEx > 100, `(${nEx})`);
    conferir('modo exemplo não grava no aparelho', salvo && salvo.gastos.length === 0 && salvo.onboarding === 'visto');
    await pg.fill('#quickInput', 'teste 10'); await pg.click('button.primary');
    conferir('lançar no modo exemplo também não grava', (await pg.evaluate(() => JSON.parse(localStorage.getItem('gastos.v1')).gastos.length)) === 0);
    await pg.click('#demoSair');
    conferir('sair do exemplo volta aos dados reais', (await pg.evaluate(() => state.gastos.length)) === 0 && await pg.isHidden('#demoBar'));
    await pg.reload();
    conferir('boas-vindas não volta depois de vista', await pg.isHidden('#onboarding'));
    await ctx.close(); srv.close();
  }

  // ── 2. Dados antigos (sem os campos novos) abrem normal e sem boas-vindas
  {
    const srv = await servidor();
    const url = `http://localhost:${srv.address().port}/index.html`;
    const antigo = estadoExemplo(new Date());
    delete antigo.onboarding;
    for (const c of antigo.categorias) delete c.cor;
    const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, colorScheme: 'light', reducedMotion: 'reduce', hasTouch: true });
    await ctx.addInitScript(e => { if (!localStorage.getItem('gastos.v1')) localStorage.setItem('gastos.v1', e); }, JSON.stringify(antigo));
    const pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push('2: ' + e.message));
    await pg.goto(url);
    conferir('dados antigos: sem boas-vindas', await pg.isHidden('#onboarding'));
    conferir('dados antigos: mesmos lançamentos', (await pg.evaluate(() => state.gastos.length)) === antigo.gastos.length);
    conferir('dados antigos: hero mostra o total', /R\$/.test(await pg.textContent('#heroTotal')));

    // olho esconde os valores e é lembrado
    await pg.click('#olhoBtn');
    conferir('olho oculta valores', await pg.evaluate(() => document.body.classList.contains('oculto')));
    await pg.reload();
    conferir('olho lembrado ao reabrir', await pg.evaluate(() => document.body.classList.contains('oculto')));
    await pg.click('#olhoBtn');

    // Extrato: período e arrastar
    await pg.click('[data-view=list]');
    const nMes = await pg.$$eval('#fullList .tx', l => l.length);
    await pg.selectOption('#periodoFilter', '3m');
    const n3 = await pg.$$eval('#fullList .tx', l => l.length);
    conferir('período "3 meses" traz mais lançamentos', n3 > nMes, `${nMes} → ${n3}`);
    await pg.selectOption('#periodoFilter', 'mes');
    // o primeiro lançamento que já aconteceu (parcelas futuras abrem a edição com o calendário, sem os chips)
    const primeiro = await pg.$$eval('#fullList .tx', lis => { const h = new Date(), hoje = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`; const li = lis.find(l => state.gastos.find(g => g.id === l.dataset.id).data <= hoje); return { id: li.dataset.id, d: li.querySelector('.d').textContent }; });
    const caixa = await pg.$eval(`#fullList .tx[data-id="${primeiro.id}"] .tx-row`, el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width * 0.7, y: r.y + r.height / 2 }; });
    await pg.mouse.move(caixa.x, caixa.y); await pg.mouse.down();
    for (let i = 1; i <= 10; i++) await pg.mouse.move(caixa.x - i * 22, caixa.y);
    await pg.mouse.up();
    await pg.waitForTimeout(400);
    conferir('arrastar para a esquerda apaga', !(await pg.evaluate(id => state.gastos.some(g => g.id === id), primeiro.id)));
    await pg.click('#toast button');
    conferir('desfazer devolve o lançamento', await pg.evaluate(id => state.gastos.some(g => g.id === id), primeiro.id));
    // arrastar para a direita abre a edição
    const c2 = await pg.$eval(`#fullList .tx[data-id="${primeiro.id}"] .tx-row`, el => { const r = el.getBoundingClientRect(); return { x: r.x + 40, y: r.y + r.height / 2 }; });
    await pg.mouse.move(c2.x, c2.y); await pg.mouse.down();
    for (let i = 1; i <= 10; i++) await pg.mouse.move(c2.x + i * 22, c2.y);
    await pg.mouse.up();
    await pg.waitForTimeout(300);
    conferir('arrastar para a direita abre a edição', await pg.evaluate(() => document.querySelector('#sheet').open));
    await pg.screenshot({ path: path.join(__dirname, 'saida-sheet.png') });
    // máscara de moeda e chips de data
    await pg.fill('#sheetForm [data-moeda]', '');
    await pg.type('#sheetForm [data-moeda]', '12345');
    conferir('máscara de moeda: 12345 → 123,45', (await pg.inputValue('#sheetForm [data-moeda]')) === '123,45', await pg.inputValue('#sheetForm [data-moeda]'));
    await pg.click('#sheetForm label.chip:has(input[value=ontem])');
    await pg.click('#sheetForm label:has(input[name=cat][value=lazer])');
    await pg.click('#sheetForm button[value=save]');
    const g = await pg.evaluate(id => state.gastos.find(x => x.id === id), primeiro.id);
    const ontem = new Date(); ontem.setDate(ontem.getDate() - 1);
    const isoOntem = `${ontem.getFullYear()}-${String(ontem.getMonth() + 1).padStart(2, '0')}-${String(ontem.getDate()).padStart(2, '0')}`;
    conferir('editar salva valor, data e categoria', g.valor === 123.45 && g.data === isoOntem && g.cat === 'lazer', JSON.stringify(g));

    // cor da categoria
    await pg.click('[data-view=settings]');
    await pg.click('#ajCats > summary'); await pg.click('#catList li[data-id=mercado]');
    await pg.click('#sheetForm .cores-escolha label:nth-child(3)');
    await pg.click('#sheetForm button[value=save]');
    conferir('cor da categoria salva', (await pg.evaluate(() => catById('mercado').cor)) === '#CD87D1');
    await ctx.close(); srv.close();
  }

  // ── 3. Taxas: abre na hora com a taxa guardada; offline mostra a etiqueta; volta a internet e atualiza
  {
    const srv = await servidor({ ratesDemora: 2500 });
    const url = `http://localhost:${srv.address().port}/index.html`;
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, colorScheme: 'dark', reducedMotion: 'reduce' });
    const guardado = JSON.parse(RATES); guardado.buscado = '2026-01-02T10:00-03:00'; guardado.cdi.valor = 10;
    await ctx.addInitScript(([e, r]) => { if (!localStorage.getItem('gastos.v1')) { localStorage.setItem('gastos.v1', e); localStorage.setItem('gastos.rates', r); } }, [JSON.stringify(estadoExemplo(new Date())), JSON.stringify(guardado)]);
    const pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push('3: ' + e.message));
    const t0 = Date.now();
    await pg.goto(url);
    await pg.click('[data-view=invest]');
    const tag1 = await pg.textContent('#taxasTag');
    conferir('abre sem esperar a internet (taxa guardada)', Date.now() - t0 < 2400 && /taxas de/.test(tag1), `${Date.now() - t0}ms "${tag1}"`);
    conferir('cálculo usa a taxa guardada (CDI 10%)', (await pg.evaluate(() => mercado().cdi)) === 10);
    await pg.waitForFunction(() => mercado().cdi === 14.15, null, { timeout: 6000 });
    conferir('atualiza em segundo plano', /taxas de/.test(await pg.textContent('#taxasTag')));
    // fica offline: etiqueta muda; volta: busca de novo sozinho
    await ctx.setOffline(true);
    await pg.evaluate(() => window.dispatchEvent(new Event('offline')));
    conferir('etiqueta "offline"', /^offline · taxas de/.test((await pg.textContent('#taxasTag')).trim()), await pg.textContent('#taxasTag'));
    await ctx.setOffline(false);
    await pg.evaluate(() => { localStorage.removeItem('gastos.rates'); window.dispatchEvent(new Event('online')); });
    conferir('ao voltar a internet mostra o brilho só nos valores de taxa', await pg.evaluate(() => document.querySelector('#view-invest').classList.contains('atualizando') && !document.querySelector('#view-home').classList.contains('atualizando')));
    await pg.waitForFunction(() => !document.querySelector('#view-invest').classList.contains('atualizando'), null, { timeout: 6000 });
    conferir('depois de voltar, guardou a taxa nova', !!(await pg.evaluate(() => localStorage.getItem('gastos.rates'))));
    await ctx.close(); srv.close();
  }

  // ── 4. Offline de verdade: com o service worker, o app abre sem internet
  {
    const srv = await servidor({ ratesFalha: false });
    const url = `http://localhost:${srv.address().port}/index.html`;
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, colorScheme: 'light', reducedMotion: 'reduce' });
    await ctx.addInitScript(e => { if (!localStorage.getItem('gastos.v1')) localStorage.setItem('gastos.v1', e); }, JSON.stringify(estadoExemplo(new Date())));
    const pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push('4: ' + e.message));
    await pg.goto(url);
    await pg.evaluate(() => navigator.serviceWorker.ready);
    await pg.reload();                       // agora controlado pelo service worker
    await pg.waitForFunction(() => !!navigator.serviceWorker.controller);
    await ctx.setOffline(true);
    const t0 = Date.now();
    await pg.reload();
    await pg.waitForSelector('#heroTotal');
    const total = await pg.textContent('#heroTotal');
    conferir('abre offline pelo service worker', /R\$/.test(total) && (await pg.evaluate(() => state.gastos.length)) > 100, `"${total}" em ${Date.now() - t0}ms`);
    await pg.click('[data-view=invest]');
    conferir('offline: etiqueta mostra "offline"', /offline/.test(await pg.textContent('#taxasTag')), await pg.textContent('#taxasTag'));
    await pg.screenshot({ path: path.join(__dirname, 'saida-offline.png') });
    await ctx.close(); srv.close();
  }

  // ── 5. Arquivos de versões diferentes (um js/ antigo junto com os novos): recarrega e não quebra
  {
    let pedidosTelas = 0;
    const srv = await servidor({ trocar: (p, t) => { if (p === 'js/telas.js') { pedidosTelas++; return t.replace(/VERSOES_JS\.telas = '\d+'/, "VERSOES_JS.telas = '1'"); } return t; } });
    const url = `http://localhost:${srv.address().port}/index.html`;
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await ctx.addInitScript(e => { if (!localStorage.getItem('gastos.v1')) localStorage.setItem('gastos.v1', e); }, JSON.stringify(estadoExemplo(new Date())));
    const pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push('5: ' + e.message));
    await pg.goto(url);
    await pg.waitForTimeout(2500);
    conferir('versão misturada: tenta recarregar (no máximo 2 vezes)', pedidosTelas >= 3 && pedidosTelas <= 6, `${pedidosTelas} pedidos`);
    conferir('versão misturada: depois das tentativas, abre mesmo assim', /R\$/.test(await pg.textContent('#heroTotal')));
    await ctx.close(); srv.close();
  }

  await b.close();
  conferir('sem erros de JavaScript', !erros.length, erros.join(' | '));
  console.log(`\nnovidades: ${ok} ok, ${falhas} falha(s)`);
  process.exitCode = falhas ? 1 : 0;
})();
