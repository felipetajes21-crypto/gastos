# 💸 Gastos

Um app de controle de gastos que abre como aplicativo no celular (sem barra do navegador), funciona offline e **categoriza sozinho** o que você digita.

## Como usar

Digite do jeito que você falaria e aperte Enter:

| Você digita | O app entende |
|---|---|
| `mercado 87,90` | R$ 87,90 · 🛒 Mercado · hoje |
| `uber 23 ontem pix` | R$ 23,00 · 🚗 Transporte · ontem · Pix |
| `ifood 45,50 no crédito` | R$ 45,50 · 🍔 Restaurante & Delivery · Crédito |
| `tênis nike 600 3x` | 3 parcelas de R$ 200 em Compras (uma por mês) |
| `conta 3x de 70` · “três parcelas de setenta” | 3 parcelas de R$ 70 (total R$ 210) |
| `gasolina 200 12/10` | R$ 200 · Transporte · 12 de outubro |
| `barbearia 50 sábado` | R$ 50 · 💇 Cuidados pessoais · último sábado |
| `r$ 1.250 aluguel` | R$ 1.250,00 · 🏠 Moradia |

### Por voz 🎤

Toque no microfone ao lado da caixa e fale normalmente. O app transforma a fala no mesmo formato do texto:

| Você fala | O app entende |
|---|---|
| “gastei vinte e três reais no uber ontem” | R$ 23,00 · 🚗 Transporte · ontem |
| “café dois e cinquenta no pix” | R$ 2,50 · Pix |
| “almoço trinta e cinco reais e noventa centavos” | R$ 35,90 |
| “comprei um tênis de trezentos em três vezes no cartão” | 3 parcelas de R$ 100 · Crédito |
| “gasolina duzentos reais dia doze de outubro” | R$ 200 · 12 de outubro |
| “recebi mil e quinhentos de salário” | 💰 +R$ 1.500 · Salário |
| “vinte no uber, trinta e cinco no ifood e cento e cinquenta no mercado” | 3 lançamentos de uma vez |

- Funciona no Chrome (Android/computador) e no Safari (iPhone). Onde o navegador não deixa ouvir direto, use o 🎤 do **teclado** (ditado): o app entende igual.
- Vários lançamentos numa frase — com ou sem “e”/vírgula: “12 reais vôlei 40 reais mercado 30 reais lanche” — aparecem numa prévia só; dá para trocar a categoria de cada um antes de salvar. Data e tipo valem para os seguintes (“ontem gastei 40 no cinema e 25 de pipoca”).
- O microfone continua ouvindo enquanto você fala (pode fazer pausas) e desliga sozinho uns segundos depois.
- Opcional (vem desligado): o app confirma em voz alta o que salvou (**Ajustes → Voz**).

### Foto da nota 📷

Toque na **câmera** ao lado do microfone e tire uma foto da notinha (ou escolha da galeria). O app lê a nota **no próprio celular, sem internet e sem pagar nada**, e já preenche:

- **onde** foi (nome da loja), o **total** (o “valor a pagar”, já com desconto), a **data**, a **forma de pagamento** (crédito, débito, Pix, dinheiro, vale) e as **parcelas**;
- a **categoria**, pelo nome da loja ou pelos itens (arroz, feijão… → Mercado);
- a lista de **itens** da nota, que pode ficar guardada nas notas do gasto.

Confira e toque em **Adicionar**. Serve para cupom fiscal (NFC-e) e comprovante da maquininha. No app Android novo o leitor é o do próprio Android (melhor com foto torta ou com sombra) e a câmera abre direto; no navegador e no app antigo ele usa um leitor que vem junto com o site (`vendor/ocr`, ≈5 MB, baixado só na primeira vez).

### Entradas e investimentos

O app também registra o que **entra** e o que você **investe**. O tipo é detectado pelo texto (ou escolha em **Gasto · Entrada · Investir**, logo abaixo da caixa):

| Você digita | O app entende |
|---|---|
| `recebi mesada 300` · `salário 1500` · `+50 pix do joão` | 💰 entrada (Mesada, Salário, Outras entradas) |
| `pé de meia 200` · `recebi bolsa 400` · `vendi bicicleta 250` | 💰 Bolsa & Estágio, Vendas |
| `guardei 100 na caixinha` · `investi 200 no tesouro` | 📈 investimento (Caixinha/CDB, Tesouro Direto) |
| `resgatei 50 da poupança` | ↩️ resgate (tira do investimento) |

- **Início → Balanço do mês:** entrou, gastou, investiu e quanto sobrou.
- **Aba Investir:** total investido, onde está cada parte, aportes por mês. Toque num destino e informe o saldo que aparece no banco para ver o **rendimento**.
- **Quanto rende:** cada investimento tem sua rentabilidade (ex.: caixinha 100% do CDI, CDB 110% do CDI, prefixado 13% ao ano, IPCA + 6%, poupança). O app faz **cada dia útil render com o CDI/Selic que valia naquele dia** (histórico do Banco Central), como o banco faz, para estimar quanto vale hoje e quanto sobra depois do IR e do IOF. Um investimento cadastrado hoje com data de abril rende com as taxas de abril, maio, junho… Dá para digitar: `guardei 500 no cdb 110% do cdi`.
- **Tesouro Direto:** lista de títulos com as taxas oficiais do dia (Selic, Prefixado, IPCA+, Renda+, Educa+…). Ao investir você escolhe o título e o app estima o valor pelo preço oficial. As taxas são buscadas por um robô do GitHub (`scripts/tesouro.py`) a cada 30 min em dias úteis, das 10h às 18h.
- **Análise → Entradas × saídas:** os últimos 6 meses lado a lado.
- **Lançamentos fixos** aceitam entradas também (ex.: mesada todo dia 1).

Antes de salvar aparece uma prévia; se a categoria estiver errada, toque nela e troque.
**O app aprende:** depois que você corrige uma vez (“padoca” → Mercado), ele acerta sozinho nas próximas.

### Parcelas e contas futuras

Compra parcelada já cai em todos os meses: `tênis 300 3x` lança R$ 100 agora e R$ 100 em cada um dos 2 meses seguintes. Para uma compra antiga, informe a data da 1ª parcela: `conta 3x de 70 21/10`.

- **Análise → Gastos por mês:** os meses anteriores e os próximos num gráfico só; os que ainda não chegaram aparecem tracejados com o que você já tem para pagar (parcelas + fixos). Toque num ponto para abrir o mês.
- **Início → Por categoria:** rosca com as 5 maiores categorias do mês, cada uma na sua cor.
- **Análise → A pagar nos próximos meses:** detalhe mês a mês, quanto falta pagar e quando termina a última parcela. Vai até o mês da última parcela (arraste o gráfico para o lado quando são muitos meses).
- **Antecipar parcelas:** abra uma parcela (no Extrato) ou toque em **Antecipar parcelas** em “A pagar nos próximos meses”. Escolha quantas (o app antecipa as últimas, como o banco) e quanto vai pagar com o desconto. Elas saem dos próximos meses e entram na fatura aberta do cartão (sem cartão, contam como pagas hoje). Errou? **Desfazer** no aviso ou abrindo a parcela antecipada.
- A seta **›** do topo vai até os meses futuros: lá aparece **“A pagar em dezembro”** com as parcelas e os fixos previstos.


### Caixinhas e cartão de crédito

- **Caixinhas separadas:** em **Investir → + → Caixinha** crie quantas quiser (Viagem, Celular…). Rendem igual à caixinha principal, podem ter um **objetivo** com barra de progresso, e dá para **mover** dinheiro entre elas (não conta como investir nem tirar). Para guardar direto: `guardei 50 na caixinha viagem`.
- **Cartões de crédito:** em **Ajustes → Cartões** escolha o banco (o app desenha o cartão com a cara dele, em CSS e sem logotipos: Nubank, Inter, Itaú, Bradesco, Santander, Banco do Brasil, Caixa, C6, PicPay, Mercado Pago e outros), a cor (preto, prata, dourado…), a bandeira, o final, o **limite** e os dias em que a fatura fecha e vence. No Início, o quadro de cada cartão é o próprio cartão, com a fatura aberta, a fechada e o **limite disponível** (o limite menos as compras ainda não pagas, inclusive as parcelas futuras). Dá para ter **mais de um cartão**. Compras com “crédito”/“cartão” somam na **fatura aberta** do cartão principal; com o nome do cartão vão para ele (`ifood 45 no inter`, `uber 20 nubank`). Na edição da compra dá para trocar o cartão.
- **Ver a fatura:** toque na fatura (fechada, aberta ou paga) para ver as compras dela, o total por categoria e as faturas anteriores.
- **Caixinha do cartão:** guarde ali o dinheiro da fatura (ou ligue o **guardar automático** de cada compra no crédito). Ela rende, mas **não conta como investimento** — a compra já contou como gasto, então nada é contado duas vezes.
- **Paguei a fatura:** marca a fatura como paga e tira o valor da caixinha do cartão, sem contar como gasto de novo. Marcou sem querer? Abra a fatura e toque em **Desfazer pagamento**, ou vá em **Ajustes → Conta e cartões → Histórico de faturas pagas**. A fatura paga some da frente do cartão.
- **Nome da fatura** igual ao do banco: pelo mês em que vence (a que fecha 05/01 e vence 12/01 é a **fatura de janeiro**, mesmo com as compras sendo de dezembro).

### Saldo em conta

Em **Ajustes → Conta** (ou no card do mês, no Início) informe quanto tem na conta agora. Daí em diante o app acompanha sozinho: entradas somam, gastos tiram, **investir tira e resgatar devolve** (tirar da caixinha, vender ação), proventos somam. Compras no crédito só saem quando a fatura é paga (se o cartão estiver configurado). O que **sobra num mês passa para o próximo** — e o que faltou também: o mês seguinte começa com o saldo que ficou, não do zero. O Início mostra “Na conta” no lugar de “Sobrou”; lançamentos com data anterior ao saldo informado não mexem nele (já estavam contados no valor que você digitou).

### Organizar, “já tinha” e excluir

- **Mudar a ordem:** em **Meus investimentos**, toque no ícone de setas e use subir/descer.
- **Já tinha dinheiro aplicado e não lembra a data?** No card do investimento, toque em **⋯ → Já tinha dinheiro aqui** (ou, ao criar uma caixinha, preencha “Quanto já tem nela”). Nas ações, marque **Já tenho** na compra e informe o preço médio da corretora (ou digite `tenho 100 petr4 a 30`). Conta a partir de hoje, **não sai do saldo em conta** e não entra como “investido no mês”.
- **Excluir** qualquer caixinha (inclusive a do cartão) em **⋯ → Excluir**; as movimentações dela saem junto, com desfazer.

### Pesquisar ações e cripto

Toque na **lupa** em Meus investimentos e pesquise qualquer ação, FII, ETF ou BDR da B3, ou uma das 250 maiores criptomoedas (sem nada digitado, aparecem os mais negociados do dia e as maiores criptos). A tela do ativo mostra o preço de agora (atraso de ~15 min), o **gráfico** de 1 dia, 1 mês, 6 meses, 1 ano ou 5 anos (arraste o dedo para ver o preço de cada dia), mínima e máxima do período, proventos dos últimos 12 meses (e o quanto representam do preço) e os últimos proventos por cota. Dali dá para comprar.

Nas **criptos** o preço é de agora (24h, todo dia, inclusive fim de semana), a variação é das últimas 24h, o gráfico de 1 dia vem de 5 em 5 min e o de 1 mês de hora em hora, e aparece o valor de mercado.

### Carteira de ações e cripto

Em **Investir → + → Carteira de ações e cripto** crie quantas carteiras quiser e registre compras e vendas de **qualquer ativo da B3** (ações, FIIs, ETFs, BDRs, units) e de **criptomoedas** (quantidade com até 8 casas; na cripto dá para informar só o valor investido, ex.: R$ 200, e o app calcula a quantidade). Ou digite no Início: `comprei 10 petr4 a 38,50`, `vendi 50 mxrf11 a 10 ontem`, `comprei 200 reais de bitcoin`, `comprei 0,01 btc a 480000`, `tenho 0,5 eth` (sem preço, usa a cotação). O app mostra:

- **Cotação atual** de cada ativo (atraso de ~15 min), preço médio, resultado em R$ e %, e o peso de cada um na carteira; a venda usa o preço médio e mostra o lucro realizado.
- **Proventos** (dividendos, JCP, rendimentos de FII): calculados pela quantidade que você tinha na **data com**. Os já pagos **entram sozinhos como entradas** (categoria Proventos) na data do pagamento, e somam no saldo em conta; os anunciados aparecem em “a receber”. JCP já vem com os 15% de IR descontados. Apagou um provento? Ele não volta.
- **Desdobramentos, grupamentos e bonificações** não são aplicados sozinhos: o app avisa para você conferir a quantidade.

De onde vêm os dados (tudo grátis, sem chave): o robô `scripts/ativos.py` roda só em dias úteis, das 10h às 18h, a cada 30 min, e grava `ativos.json` (~90 KB, todos os ativos à vista, a partir do arquivo oficial de cotações da B3 — COTAHIST — e da lista pública da brapi.dev) e `proventos/TICKER.json` (do site da B3, 1x por dia, guardado em cache entre execuções). Para os ativos que estão na sua carteira, o app também pergunta direto à brapi.dev a cada 5 min. Sem internet, usa as últimas cotações guardadas.

Cripto não depende do robô (o mercado não fecha): o app busca direto, a qualquer hora, a lista e os preços em reais no CoinGecko (a cada 2 min no máximo) e, para as moedas da sua carteira e os gráficos, os dados públicos da Binance (par em reais; sem par em reais, o par em dólar × USDT/BRL), com o Mercado Bitcoin e o CoinGecko de reserva. Tudo grátis, sem chave.

O gráfico usa `precos/TICKER.json`, montado por `scripts/precos.py` com os arquivos oficiais de cotações da B3 (COTAHIST): um ponto por pregão no último ano e um por semana nos 5 anos antes, já ajustado por desdobramentos e grupamentos. Os arquivos de cada ano são baixados uma vez só (a primeira execução leva ~13 min) e ficam guardados no cache do GitHub; depois disso cada execução leva segundos. O preço de agora e o gráfico do dia vêm direto da B3 (cotacao.b3.com.br), pelo próprio celular.

## O que tem

- **Início (5 blocos):** mês numa pílula no topo; o **gasto do mês** em destaque, com a variação contra o mesmo período do mês passado, um mini-gráfico do acumulado, o **anel do orçamento** e quanto ainda pode gastar por dia; a **caixa de lançamento** (digitar ou falar); **Entrou · Gastou · Sobrou**; e categorias + últimos lançamentos. O **olho** esconde os valores (fica lembrado no aparelho).
- **Extrato:** lista por dia com o total do dia fixo no topo, busca, filtros de tipo, categoria, **forma de pagamento** e **período** (mês, 3 meses, 12 meses, tudo). Toque para editar; **arraste para a esquerda para apagar** (com “desfazer”) ou para a direita para editar.
- **Análise:** alertas automáticos em cartões (“Delivery está 40% acima do mês passado”, orçamento estourado, hábitos que se repetem), balanço do mês, entradas × saídas, categorias com orçamento, gasto ao longo do mês e por dia, últimos 6 meses, forma de pagamento e maiores gastos.
- **Investir:** total com rendimento e **quanto rendeu este mês**, a etiqueta **“taxas de hoje 14:02”** (ou **“offline · taxas de ontem”**), meta do mês, caixinhas com anel de objetivo e Tesouro Direto.
- **Próximos 30 dias (Análise):** contas fixas, parcelas e a fatura do cartão que vão cair, com o total que sai e entra. O app também percebe o que **se repete todo mês** (ex.: Internet, Academia) e sugere **Virar fixo**.
- **Retrospectiva do mês (Análise):** um cartão-imagem com o total, as 3 maiores categorias e quanto sobrou, para salvar ou compartilhar.
- **Orçamento do mês:** um total geral (Ajustes → Categorias e orçamentos) além do de cada categoria. O app avisa ao chegar em **80%** e ao **passar** do orçamento.
- **Busca avançada (Extrato → Filtros):** datas, valor mínimo e máximo e **#tags** (escreva `almoço 40 #viagem`; a tag não muda a categoria). **Exportar** baixa só o resultado filtrado.
- **Segurança (Ajustes):** bloqueio com **PIN** de 4 ou 6 números (guardado só como hash, nunca o número), pedido ao abrir e ao voltar depois de 1 minuto; opção de abrir com os valores ocultos. Esqueceu o PIN? A única saída é apagar os dados do aparelho e restaurar um backup.
- **Backup:** o app pede ao navegador para não apagar os dados sozinho e avisa no Início depois de **14 dias sem backup**.
- **Acessibilidade:** contraste AA, nomes em todos os botões de ícone, cada gráfico tem **ver em tabela**, e o layout aguenta a fonte grande do sistema (testado em 125% e 150%).
- **Primeira vez:** três cartões de boas-vindas e o botão **Ver com dados de exemplo**, que mostra o app cheio com dados fictícios **sem gravar nada** (também em Ajustes → Sobre).
- **Ajustes:**
  - aparência: automático, claro ou escuro;
  - categorias com emoji, **cor**, **orçamento mensal** e palavras-chave próprias;
  - **gastos fixos** (aluguel, academia, streaming…) lançados automaticamente todo mês;
  - **importar do Notion** (CSV) e **exportar para o Notion**;
  - backup/restauração em JSON.

## Trazendo seus gastos do Notion

**Jeito mais fácil (funciona no celular):** abra a página do mês no Notion, selecione tudo, copie e use **Ajustes → Dados e backup → Colar do Notion**. Linhas como `R$8,00 mercado (01/07)` viram gastos; títulos como “IF e Senai” viram a categoria das linhas sem descrição.

**Ou pelo arquivo:**

1. No Notion, abra o banco **Gastos** → `⋯` → **Exportar** → formato **Markdown & CSV**.
2. Descompacte o .zip e, no app, vá em **Ajustes → Importar CSV do Notion**.

O app reconhece sozinho as colunas (nome/descrição, valor, data, categoria, pagamento) — em português ou inglês, com `R$ 1.234,56` ou `1234.56`, datas como `09/11/2026` ou `November 9, 2026`. Linhas sem categoria são categorizadas automaticamente, e lançamentos repetidos são ignorados (dá pra importar de novo sem duplicar).

Para mandar de volta: **Ajustes → Exportar CSV** e, no Notion, `⋯` → **Mesclar com CSV**.

## Colocando no celular

O app é só arquivos estáticos, então dá pra hospedar de graça no **GitHub Pages**:

1. Faça merge desta branch na `main`.
2. No GitHub: **Settings → Pages → Source: GitHub Actions**. O workflow `.github/workflows/pages.yml` publica sozinho a cada push na `main`.
   (Repositório privado precisa de plano pago para Pages — se for o caso, deixe o repo público; seus *dados* nunca vão pro GitHub, ficam só no aparelho.)
3. Abra o link no celular e:
   - **iPhone (Safari):** Compartilhar → **Adicionar à Tela de Início**.
   - **Android (Chrome):** menu `⋮` → **Instalar app**.

Pronto: ícone na tela inicial, abre em tela cheia e funciona sem internet.

**Atalho extra (iPhone):** crie um Atalho “Abrir URL” com `https://SEU-LINK/?add=` + “Pedir entrada” para lançar pela Siri: *“E aí Siri, gasto”* → “café 8 pix” → o app abre com o gasto preenchido, é só confirmar.

Para testar no computador: `python3 -m http.server` na pasta e abra `http://localhost:8000`.

## App Android

O APK (`android/`) só abre o site por dentro, então as mudanças do site chegam sozinhas. Ele acrescenta o que só o celular faz:

- **Widget:** em 4x1, a caixa “Digite o gasto…” e o microfone, transparente. Esticado para 4x2, vira um cartão com o **gasto do mês** (mostra “R$ ••••” se o app tiver PIN ou valores ocultos).
- **Compras detectadas:** com o acesso às notificações ligado, a compra ou o Pix que o banco avisa vira um aviso e entra na caixa **“compras para confirmar”** no Início: confirme ou ignore com um toque. Lê Nubank, Inter, C6, Itaú, Bradesco, Santander, Mercado Pago, PicPay e Pix recebido. Em **Ajustes → Avisos de compra → Apps ignorados** você escolhe de quais apps ele não lê nada. Tudo fica no celular.
- **Lembretes de contas:** em **Ajustes → Lembretes**, o celular avisa antes de a fatura e as contas fixas vencerem (no dia, 1 dia, 3 dias ou 1 semana antes, na hora que você escolher), mesmo com o app fechado. O site manda a lista dos próximos 60 dias (`js/lembretes.js`) e o app marca o alarme (`Lembretes.java`); conta paga sai da lista. Com PIN, o aviso não mostra o valor.
- **Foto da nota:** a câmera abre direto e o texto é lido pelo leitor do próprio Android (ML Kit, grátis e offline).
- **Digital** para desbloquear (com PIN criado), **backup automático semanal** em `Download/Gastos/gastos-backup-automatico.json`, aviso de **orçamento** como notificação, barras do sistema na cor do tema, ícone e tela de abertura do app.

Tudo isso só aparece se o APK instalado tiver o recurso: o site novo funciona no APK antigo sem erro. O APK é compilado pelo GitHub (`.github/workflows/android.yml`) e publicado em `releases/download/app/gastos.apk` a cada mudança em `android/` na `main`; o teste do leitor de notificações (`android/app/src/test/.../CompraParserTest.java`) e o dos horários dos lembretes (`AgendaTest.java`) rodam antes.

## Seus dados

Tudo fica salvo **só no aparelho** (localStorage), sem servidor e sem conta. Por isso:

- use **Ajustes → Salvar backup** de vez em quando (e para levar os dados a outro aparelho);
- no iPhone, use pela tela de início (o Safari pode limpar dados de sites que você não abre há semanas — apps instalados não).

## Taxas (CDI, Selic, IPCA e Tesouro)

O robô `scripts/tesouro.py` busca as taxas a cada 30 min em dias úteis (10h–18h) e grava `rates.json`. Junto, `scripts/historico.py` baixa do Banco Central a taxa de **cada dia útil** do CDI (série 12) e da Selic (série 11) dos últimos 5 anos e grava `historico.json` (~30 KB). Cada dia rende a taxa daquele dia × o percentual do investimento (ex.: 110% do CDI); os dias que o Banco Central ainda não publicou (normalmente só ontem e hoje), ou anteriores ao histórico, usam a taxa de hoje. Sem o arquivo, tudo usa a taxa de hoje, como antes. O app **abre na hora com a última taxa guardada** e busca a nova em segundo plano (limite de 8 s). Sem internet, os rendimentos usam a última taxa guardada; quando a internet volta (ou você volta para o app), atualiza sozinho e só os valores que dependem de taxa ganham um brilho de carregando.

## Visual

Sistema “Obsidiana” (escuro) e “Porcelana” (claro), tudo em variáveis no começo do `styles.css` (camadas: tokens → base → componentes → telas → movimento). Uma cor de destaque (índigo → azul, ou outra escolhida em Ajustes → Aparência), verde só para entradas, vermelho só para orçamento estourado e dourado para investimentos e metas. Ícones SVG ficam num sprite dentro do `index.html` (`ic('nome')` no código); emoji só nas categorias. Animações desligam com “reduzir movimento” do sistema.

## Testes

```
node tests/parser.test.js     leitor de texto e voz (exemplos deste README)
node tests/novidades.js       boas-vindas, modo exemplo, arrastar, sheet, taxas e offline (Playwright)
node tests/fase4.js           PIN, backup, orçamento geral, recorrências, filtros, retrospectiva, fonte grande
node tests/versoes.test.js    a versão é a mesma em todos os arquivos
node tests/historico.test.js  rendimento dia a dia com o histórico do CDI/Selic (robô com dados falsos)
node tests/carteira.test.js   robô de cotações/proventos (arquivos no formato da B3), carteira, proventos, saldo em conta, “já tenho”, ordem e cripto
node tests/precos.test.js     robô do histórico de preços (anos + dias, desdobramento, fator de cotação, cache)
node tests/nota.test.js      foto da nota: total, loja, data, pagamento, parcelas e itens de cupons e comprovantes
node tests/antecipar.test.js antecipar parcelas (as últimas, com desconto) e desfazer
node tests/lembretes.test.js  lembretes: quais contas entram, quantos dias antes, texto, PIN
node tests/graficos.js        toque nos gráficos: valor fica na tela, arrastar, segurar não seleciona texto, rolar (Playwright)
node tests/nativo.js          site + app Android (ponte falsa): app antigo sem erro, compras, digital, backup, widget
node tests/telas.js . saida   screenshots 360/412/768, claro/escuro, com e sem internet;
                              confere erros, rolagem horizontal, emoji de interface e toque ≥ 48px
```

## Arquivos

```
index.html            estrutura das telas e sprite de ícones
styles.css            visual (tokens, componentes, telas, gráficos e movimento)
js/                   lógica, em scripts comuns carregados nesta ordem:
  dados.js            categorias, estado, tema, ponte com o Android, utilidades, ícones e dinheiro
  leitor.js           leitor de texto e voz (valor, data, parcelas, pagamento) e categorização
  entrada.js          caixa de lançamento, prévia e microfone
  telas.js            Início, Extrato, rosca e listas
  analise.js          Análise e gráficos
  investir.js         Tesouro, rentabilidade, IR/IOF, caixinhas e cartão
  carteira.js         saldo em conta, carteira de ações e cripto, cotações e proventos
  mercado.js          pesquisar ativo (B3 e cripto), tela do ativo e gráfico de preço
  ajustes.js          Ajustes, folhas de edição, antecipar parcelas, importar/exportar, navegação
  nota.js             foto da nota: lê o texto da foto e vira gasto
  extras.js           PIN, backup, orçamento geral, recorrências, filtros, retrospectiva
  lembretes.js        avisos antes de as contas vencerem (só no app Android)
  inicio.js           boas-vindas, modo exemplo e inicialização
app.js                só recarrega uma tela antiga que ainda peça o arquivo único
exemplo.js            dados fictícios do “Ver com dados de exemplo”
sw.js                 funcionamento offline (rede primeiro, cache de reserva)
manifest.webmanifest  instalação como app
icons/  fonts/        ícones do app e fonte Manrope
vendor/ocr/           leitor de texto da foto da nota (Tesseract.js, Apache 2.0)
tests/                testes (Node + Playwright)
docs/redesign/        comparações de antes e depois
```

**Ao publicar mudanças no site**, troque a versão com `python3 scripts/versao.py <número>`: ela fica igual no `<meta name="versao-app">` do `index.html`, no `CACHE` do `sw.js`, no `VERSAO_APP` do `js/dados.js` e no começo de cada `js/*.js`. Se o celular juntar arquivos de versões diferentes, o app se recarrega sozinho. `node tests/versoes.test.js` confere tudo. Arquivo novo entra no `ASSETS` do `sw.js`.

Para adicionar palavras-chave padrão, edite `DEFAULT_CATEGORIES` no começo do `js/dados.js` (ou faça pelo próprio app em Ajustes).
