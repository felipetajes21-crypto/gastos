// Fase 4: PIN, backup, orçamento geral, recorrências, próximos 30 dias, busca avançada, retrospectiva e acessibilidade.
// Uso: node tests/fase4.js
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
  const URL_APP = `http://localhost:${srv.address().port}/index.html`;
  const b = await chromium.launch();
  const erros = [];
  const novo = async (opts = {}, estado = estadoExemplo(new Date())) => {
    const ctx = await b.newContext({ viewport: { width: opts.w || 412, height: 915 }, colorScheme: opts.tema || 'dark', reducedMotion: 'reduce', acceptDownloads: true });
    await ctx.addInitScript(e => { if (!localStorage.getItem('gastos.v1')) localStorage.setItem('gastos.v1', e); }, JSON.stringify(estado));
    const pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push(e.message));
    await pg.goto(URL_APP);
    return { ctx, pg };
  };
  const teclar = async (pg, sel, pin) => { for (const d of pin) await pg.click(`${sel} button[data-k="${d}"]`); await pg.waitForTimeout(250); };

  // ── 1. PIN
  {
    const { ctx, pg } = await novo();
    await pg.click('[data-view=settings]');
    await pg.click('#ajSeg > summary'); await pg.click('label.linha:has(#pinSwitch)');
    await teclar(pg, '#pinTeclado', '2580');
    await teclar(pg, '#pinTeclado', '2580');
    await pg.waitForFunction(() => !!localStorage.getItem('gastos.pin'));
    const guardado = await pg.evaluate(() => localStorage.getItem('gastos.pin'));
    conferir('PIN guardado só como hash (sem o número)', !guardado.includes('2580') && /"hash"/.test(guardado));
    await pg.reload();
    conferir('ao abrir, pede o PIN', await pg.isVisible('#bloqueio'));
    conferir('com o bloqueio, os valores não aparecem', await pg.evaluate(() => getComputedStyle(document.querySelector('main')).visibility === 'hidden'));
    await pg.screenshot({ path: path.join(__dirname, 'saida-bloqueio.png') });
    await teclar(pg, '#blqTeclado', '1111');
    await pg.waitForTimeout(600);
    conferir('PIN errado não abre', await pg.isVisible('#bloqueio') && /errado/.test(await pg.textContent('#blqSub')));
    await teclar(pg, '#blqTeclado', '2580');
    await pg.waitForSelector('#bloqueio', { state: 'hidden' });
    conferir('PIN certo abre', await pg.isHidden('#bloqueio'));
    // tirar o PIN
    pg.once('dialog', d => d.accept());
    await pg.click('[data-view=settings]');
    await pg.click('#ajSeg > summary'); await pg.click('label.linha:has(#pinSwitch)');
    await pg.waitForTimeout(200);
    conferir('tirar o PIN', !(await pg.evaluate(() => localStorage.getItem('gastos.pin'))));
    await ctx.close();
  }

  // ── 2. Backup, orçamento geral, recorrências, próximos 30 dias
  {
    const { ctx, pg } = await novo();
    conferir('aviso de backup aparece (mais de 14 dias sem)', await pg.isVisible('#avisoBackup'), await pg.textContent('#avisoBackup'));
    const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#backupAgora')]);
    const conteudo = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    conferir('backup baixa os dados', Array.isArray(conteudo.gastos) && conteudo.gastos.length > 100);
    await pg.click('[data-view=home]');
    conferir('aviso some depois do backup', await pg.isHidden('#avisoBackup'));
    // orçamento geral
    // orçamento escolhido para que "mercado 100" passe dos 80% em qualquer dia do mês
    const orc = await pg.evaluate(() => Math.ceil((monthStats(hojeKey()).total + 100) / 0.85));
    await pg.click('[data-view=settings]');
    await pg.click('#ajCats > summary'); await pg.click('#orcGeralBtn');
    await pg.fill('#sheetForm [data-moeda]', '');
    await pg.type('#sheetForm [data-moeda]', String(orc * 100));
    await pg.click('#sheetForm button[value=save]');
    conferir('orçamento geral salvo', (await pg.evaluate(() => state.orcamentoMes)) === orc);
    conferir('hero usa o orçamento geral', (await pg.evaluate(() => monthStats(hojeKey()).budget)) === orc);
    await pg.click('[data-view=home]');
    await pg.fill('#quickInput', 'mercado 100'); await pg.click('button.primary');
    const t1 = await pg.textContent('#toast');
    conferir('aviso dos 80% do orçamento', /% do orçamento do mês/.test(t1), t1);
    await pg.fill('#quickInput', 'geladeira 900'); await pg.click('button.primary');
    const t2 = await pg.textContent('#toast');
    conferir('aviso de orçamento estourado', /passou do orçamento/.test(t2), t2);
    // recorrências
    const rec = await pg.evaluate(() => recorrentes().map(r => r.desc));
    conferir('detecta conta que se repete (Internet, Academia)', rec.includes('Internet') && rec.includes('Academia'), JSON.stringify(rec));
    conferir('não sugere compra do dia a dia (Mercado, Uber)', !rec.includes('Mercado') && !rec.includes('Uber'));
    await pg.click('[data-view=settings]');
    const antes = await pg.evaluate(() => state.gastos.filter(g => g.desc === 'Internet' && g.data.startsWith(hojeKey())).length);
    await pg.click('#ajFixos > summary');
    await pg.click('#sugestoesFixos .sugestao:has-text("Internet") [data-sug=fixo]');
    const fx = await pg.evaluate(() => state.fixos.find(f => f.desc === 'Internet'));
    const depois = await pg.evaluate(() => state.gastos.filter(g => g.desc === 'Internet' && g.data.startsWith(hojeKey())).length);
    conferir('virar fixo cria o lançamento fixo sem duplicar este mês', fx && fx.dia === 15 && antes === depois, `${JSON.stringify(fx)} ${antes}→${depois}`);
    conferir('depois de virar fixo, some das sugestões', !(await pg.evaluate(() => recorrentes().some(r => r.desc === 'Internet'))));
    // próximos 30 dias
    await pg.click('[data-view=analysis]');
    await pg.click('#abaBtn-futuro');
    const prox = await pg.textContent('#proximosCard');
    conferir('próximos 30 dias mostra fixos e fatura', /Aluguel/.test(prox) && /Fatura/.test(prox) && /Sai/.test(prox), prox.slice(0, 160));
    await pg.evaluate(() => document.querySelector('#proximosCard').scrollIntoView());
    await pg.screenshot({ path: path.join(__dirname, 'saida-proximos.png') });
    await ctx.close();
  }

  // ── 3. Busca avançada, tags e exportar o resultado
  {
    const { ctx, pg } = await novo();
    await pg.evaluate(() => document.querySelector('#avisoBackup').hidden = true);
    await pg.fill('#quickInput', 'almoço 40 #viagem'); await pg.click('button.primary');
    conferir('#tag não muda a categoria', (await pg.evaluate(() => state.gastos.find(g => /#viagem/.test(g.desc)).cat)) === 'comida');
    await pg.click('[data-view=list]');
    await pg.click('#maisFiltros');
    await pg.fill('#sheetForm input[name=min]', '100');
    await pg.click('#sheetForm button[value=save]');
    const vals = await pg.evaluate(() => ui.listaAtual.map(g => g.valor));
    conferir('valor mínimo filtra', vals.length > 0 && vals.every(v => v >= 100), `${vals.length} itens`);
    await pg.click('#maisFiltros');
    await pg.fill('#sheetForm input[name=min]', '');
    await pg.click('#sheetForm label.chip:has-text("#viagem")');
    await pg.fill('#sheetForm input[name=de]', '2020-01-01');
    await pg.click('#sheetForm button[value=save]');
    const lista = await pg.evaluate(() => ui.listaAtual.map(g => g.desc));
    conferir('filtro por #tag', lista.length === 1 && /#viagem/.test(lista[0]), JSON.stringify(lista));
    const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#exportFiltro')]);
    const csv = fs.readFileSync(await dl.path(), 'utf8').trim().split('\n');
    conferir('exporta só o resultado filtrado', csv.length === 2 && /#viagem/.test(csv[1]), csv.join(' | '));
    await pg.click('#maisFiltros'); await pg.click('#sheetForm button[value=limpar]');
    conferir('limpar volta ao mês', (await pg.evaluate(() => ui.periodo)) === 'mes' && !(await pg.evaluate(() => filtroAtivo())));
    await ctx.close();
  }

  // ── 4. Retrospectiva
  {
    const { ctx, pg } = await novo();
    await pg.click('[data-view=analysis]');
    await pg.click('#abaBtn-resumo'); await pg.click('#retroBtn');
    await pg.waitForSelector('#retroImg img', { timeout: 8000 });
    const dims = await pg.$eval('#retroImg img', i => ({ w: i.naturalWidth, h: i.naturalHeight, png: i.src.startsWith('data:image/png') }));
    conferir('retrospectiva gera imagem 1080×1350', dims.w === 1080 && dims.h === 1350 && dims.png, JSON.stringify(dims));
    const src = await pg.$eval('#retroImg img', i => i.src);
    fs.writeFileSync(path.join(__dirname, 'saida-retro.png'), Buffer.from(src.split(',')[1], 'base64'));
    await ctx.close();
  }

  // ── 5. Acessibilidade: tabelas dos gráficos e fonte grande do sistema
  {
    const { ctx, pg } = await novo({ w: 360, tema: 'light' });
    await pg.click('[data-view=analysis]');
    const n = await pg.$$eval('details.tab-alt', d => d.length);
    conferir('gráficos da Análise têm versão em tabela', n >= 3, `${n}`);
    const sem = await pg.$$eval('button, a[href], [role=button]', els => els.filter(e => e.getClientRects().length && !(e.textContent.trim() || e.getAttribute('aria-label'))).map(e => e.outerHTML.slice(0, 60)));
    conferir('todo botão tem nome (texto ou aria-label)', !sem.length, sem.join(' | '));
    for (const tam of [20, 24]) {
      await pg.evaluate(t => { document.documentElement.style.fontSize = t + 'px'; }, tam);
      for (const v of ['home', 'list', 'analysis', 'invest', 'settings']) {
        await pg.evaluate(x => go(x), v);
        await pg.waitForTimeout(150);
        const w = await pg.evaluate(() => document.documentElement.scrollWidth);
        conferir(`fonte ${Math.round(tam / 16 * 100)}% sem rolagem lateral em ${v}`, w <= 360, `${w}px`);
      }
      await pg.evaluate(() => go('home'));
      await pg.screenshot({ path: path.join(__dirname, `saida-fonte-${tam}.png`) });
    }
    await ctx.close();
  }

  // ── Pílula da barra de abas: com animação ligada (como no celular) e com letra grande
  for (const [w, fonte] of [[412, 16], [360, 16], [360, 20.8]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 }, colorScheme: 'dark', reducedMotion: 'no-preference' });
    await ctx.addInitScript(e => { if (!localStorage.getItem('gastos.v1')) localStorage.setItem('gastos.v1', e); }, JSON.stringify(estadoExemplo(new Date())));
    const pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push(e.message));
    await pg.goto(URL_APP);
    await pg.evaluate(t => { document.documentElement.style.fontSize = t + 'px'; }, fonte);
    for (const v of ['list', 'analysis', 'invest', 'settings', 'home']) {
      await pg.click(`.tab[data-view=${v}]`);
      await pg.waitForTimeout(900);
      const r = await pg.evaluate(() => {
        const t = document.querySelector('.tab.active'), s = t.querySelector('span');
        const a = t.getBoundingClientRect(), i = document.querySelector('#tabInd').getBoundingClientRect();
        return { dif: Math.abs(a.left - i.left) + Math.abs(a.width - i.width), corta: s.scrollWidth > s.clientWidth + 1, menor: Math.min(...[...document.querySelectorAll('.tab')].map(x => x.getBoundingClientRect().width)) };
      });
      conferir(`abas ${w}px fonte ${Math.round(fonte / 16 * 100)}%: pílula cobre a aba ${v}`, r.dif < 2, JSON.stringify(r));
      conferir(`abas ${w}px fonte ${Math.round(fonte / 16 * 100)}%: nome da aba ${v} inteiro`, !r.corta);
      conferir(`abas ${w}px: toque de 48px em ${v}`, r.menor >= 48, `${r.menor}px`);
    }
    await ctx.close();
  }

  await b.close(); srv.close();
  conferir('sem erros de JavaScript', !erros.length, erros.join(' | '));
  console.log(`\nfase 4: ${ok} ok, ${falhas} falha(s)`);
  process.exitCode = falhas ? 1 : 0;
})();
