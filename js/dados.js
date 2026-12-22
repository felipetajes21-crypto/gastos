/* Gastos — controle de gastos offline, com categorização automática.
 * Tudo roda no navegador; os dados ficam no localStorage deste aparelho.
 * O código fica em js/ (scripts comuns, nesta ordem, no index.html): dados → leitor → entrada → telas →
 * analise → investir → ajustes → extras → inicio. Todos dividem o mesmo escopo global, então uma função de
 * um arquivo pode chamar a de outro; só load() e aplicarTema() rodam ao carregar, e ficam aqui no primeiro.
 * dados.js: Dados, estado, tema, ponte com o Android, utilidades e peças visuais. */
'use strict';
// cada arquivo anota a própria versão; se o celular juntar arquivos de versões diferentes, o app se recarrega
var VERSOES_JS = {};

// ───────────────────────── Categorias padrão ─────────────────────────
// As palavras-chave são comparadas sem acento e em minúsculas.
const DEFAULT_CATEGORIES = [
  { id: 'mercado', nome: 'Mercado', emoji: '🛒', palavras: ['mercado', 'supermercado', 'feira', 'hortifruti', 'sacolao', 'acougue', 'padaria', 'pao', 'carrefour', 'assai', 'atacadao', 'pao de acucar', 'guanabara', 'mundial', 'prezunic', 'zona sul', 'st marche', 'oba', 'hirota', 'sams club', 'makro', 'leite', 'ovos', 'frutas', 'verdura', 'compras do mes', 'mercearia', 'emporio', 'quitanda', 'bistek', 'savegnago', 'angeloni', 'condor', 'muffato', 'sonda', 'tenda', 'comper', 'bretas', 'mateus'] },
  { id: 'comida', nome: 'Restaurante & Delivery', emoji: '🍔', palavras: ['ifood', 'rappi', 'delivery', 'restaurante', 'lanche', 'lanchonete', 'almoco', 'jantar', 'janta', 'cafe da manha', 'pizza', 'pizzaria', 'hamburguer', 'burger', 'mcdonalds', 'mc donalds', 'mcdonald', 'bk', 'burger king', 'subway', 'habibs', 'outback', 'madero', 'sushi', 'japones', 'temaki', 'acai', 'sorvete', 'sorveteria', 'cafe', 'cafeteria', 'starbucks', 'coxinha', 'pastel', 'salgado', 'marmita', 'quentinha', 'self service', 'rodizio', 'churrascaria', 'bar', 'boteco', 'cerveja', 'chopp', 'drink', 'bebida', 'refri', 'coca', 'doce', 'brigadeiro', 'bolo', 'kebab', 'esfiha', 'giraffas', 'spoleto', 'bobs', 'kfc', 'popeyes', 'ze delivery', 'aiqfome', '99food', 'keeta', 'food', 'comida', 'lanchinho', 'cantina', 'bandejao', 'tapioca', 'crepe', 'hot dog', 'cachorro quente', 'churros', 'petisco', 'milk shake', 'milkshake', 'milk moo', 'calzone', 'kalzone', 'energetico', 'chiclete', 'bala', 'salgadinho', 'cantina', 'churrasco', 'refrigerante', 'suco'] },
  { id: 'transporte', nome: 'Transporte', emoji: '🚗', palavras: ['uber', '99', '99pop', 'taxi', 'indrive', 'cabify', 'onibus', 'passagens', 'metro', 'trem', 'brt', 'vlt', 'bilhete unico', 'riocard', 'passagem', 'gasolina', 'combustivel', 'etanol', 'alcool', 'diesel', 'posto', 'shell', 'ipiranga', 'petrobras', 'br mania', 'estacionamento', 'zona azul', 'pedagio', 'sem parar', 'conectcar', 'veloe', 'oficina', 'mecanico', 'pneu', 'troca de oleo', 'lavagem', 'lava jato', 'ipva', 'licenciamento', 'multa', 'seguro carro', 'patinete', 'bike', 'moto', 'detran', 'bilhete'] },
  { id: 'moradia', nome: 'Moradia', emoji: '🏠', palavras: ['aluguel', 'condominio', 'iptu', 'reforma', 'pedreiro', 'eletricista', 'encanador', 'diarista', 'faxina', 'faxineira', 'empregada', 'moveis', 'movel', 'sofa', 'colchao', 'decoracao', 'leroy', 'telhanorte', 'tok stok', 'tokstok', 'etna', 'camicado', 'material de construcao', 'utensilios', 'produto de limpeza', 'limpeza', 'lavanderia', 'gas', 'botijao', 'mudanca', 'chaveiro', 'chave', 'copia chave', 'dedetizacao', 'financiamento', 'prestacao casa'] },
  { id: 'contas', nome: 'Contas', emoji: '💡', palavras: ['luz', 'energia', 'enel', 'light', 'cemig', 'copel', 'celesc', 'coelba', 'cpfl', 'equatorial', 'neoenergia', 'agua', 'sabesp', 'cedae', 'copasa', 'sanepar', 'embasa', 'internet', 'wifi', 'vivo', 'claro', 'tim', 'celular', 'telefone', 'plano celular', 'recarga', 'fibra', 'conta de luz', 'conta de agua', 'boleto', 'fatura', 'cartao', 'fatura cartao', 'pagar o cartao', 'cartao de credito', 'tarifa', 'anuidade', 'juros', 'iof', 'imposto', 'irpf', 'darf', 'mei', 'taxa', 'cartorio'] },
  { id: 'saude', nome: 'Saúde', emoji: '💊', palavras: ['farmacia', 'remedio', 'medicamento', 'drogasil', 'raia', 'drogaria', 'pague menos', 'pacheco', 'panvel', 'medico', 'consulta', 'dentista', 'odonto', 'exame', 'laboratorio', 'hospital', 'clinica', 'plano de saude', 'unimed', 'amil', 'sulamerica', 'bradesco saude', 'hapvida', 'notredame', 'psicologo', 'psicologa', 'terapia', 'terapeuta', 'fisioterapia', 'fisio', 'nutricionista', 'vacina', 'oculos', 'lente', 'otica', 'vitamina', 'suplemento', 'whey', 'creatina', 'academia', 'smartfit', 'smart fit', 'bluefit', 'crossfit', 'pilates', 'yoga', 'personal', 'natacao', 'gympass', 'wellhub', 'totalpass'] },
  { id: 'lazer', nome: 'Lazer', emoji: '🎉', palavras: ['cinema', 'pipoca', 'filme', 'teatro', 'show', 'ingresso', 'sympla', 'eventim', 'ticketmaster', 'festa', 'balada', 'role', 'parque', 'museu', 'jogo', 'game', 'steam', 'playstation', 'psn', 'xbox', 'nintendo', 'futebol', 'pelada', 'quadra', 'boliche', 'karaoke', 'praia', 'clube', 'passeio', 'happy hour', 'aniversario', 'cinemark', 'kinoplex', 'livro', 'livraria', 'amazon kindle', 'hobby', 'tabacaria', 'narguile', 'sinuca', 'volei', 'xadrez', 'esquenta', 'copao', 'ctg', 'festa junina', 'festas juninas', 'resenha', 'dia com', 'meu amor', 'namorada', 'namorado', 'date', 'encontro'] },
  { id: 'assinaturas', nome: 'Assinaturas', emoji: '📺', palavras: ['netflix', 'spotify', 'deezer', 'youtube premium', 'youtube', 'prime video', 'amazon prime', 'prime', 'disney', 'disney+', 'hbo', 'globoplay', 'paramount', 'apple tv', 'apple music', 'icloud', 'google one', 'google drive', 'dropbox', 'chatgpt', 'openai', 'claude', 'plano plus', 'anthropic', 'notion', 'canva', 'adobe', 'microsoft 365', 'office', 'assinatura', 'mensalidade app', 'twitch', 'crunchyroll', 'duolingo', 'tinder', 'bumble', 'linkedin premium', 'xbox game pass', 'game pass', 'ps plus', 'mubi', 'telecine', 'premiere', 'sky', 'kindle unlimited', 'audible', 'patreon'] },
  { id: 'compras', nome: 'Compras', emoji: '🛍️', palavras: ['roupa', 'roupas', 'camisa', 'camiseta', 'calca', 'bermuda', 'vestido', 'blusa', 'casaco', 'jaqueta', 'tenis', 'sapato', 'sandalia', 'chinelo', 'meia', 'cueca', 'calcinha', 'sutia', 'bolsa', 'mochila', 'relogio', 'acessorio', 'shein', 'shopee', 'aliexpress', 'temu', 'mercado livre', 'mercadolivre', 'amazon', 'magalu', 'magazine luiza', 'americanas', 'casas bahia', 'renner', 'riachuelo', 'cea', 'c&a', 'zara', 'hering', 'centauro', 'netshoes', 'decathlon', 'nike', 'adidas', 'shopping', 'loja', 'eletronico', 'celular novo', 'fone', 'carregador', 'cabo', 'notebook', 'computador', 'teclado', 'mouse', 'monitor', 'tv', 'kabum', 'fast shop', 'apple', 'iphone', 'samsung', 'xiaomi', 'papelaria', 'kalunga', 'havan', 'parcela tenis'] },
  { id: 'beleza', nome: 'Cuidados pessoais', emoji: '💇', palavras: ['cabelo', 'cabeleireiro', 'cabeleireira', 'barbeiro', 'barbearia', 'corte', 'salao', 'manicure', 'unha', 'sobrancelha', 'depilacao', 'estetica', 'maquiagem', 'make', 'perfume', 'boticario', 'natura', 'avon', 'sephora', 'eudora', 'oboticario', 'creme', 'shampoo', 'condicionador', 'sabonete', 'desodorante', 'skincare', 'protetor solar', 'higiene', 'escova de dente', 'pasta de dente', 'massagem', 'spa'] },
  { id: 'educacao', nome: 'Educação', emoji: '📚', palavras: ['faculdade', 'universidade', 'mensalidade', 'escola', 'colegio', 'curso', 'cursinho', 'aula', 'professor', 'ingles', 'idioma', 'udemy', 'alura', 'coursera', 'rocketseat', 'hotmart', 'material escolar', 'apostila', 'xerox', 'impressao', 'matricula', 'mba', 'certificacao', 'prova', 'vestibular', 'enem', 'concurso'] },
  { id: 'pets', nome: 'Pets', emoji: '🐶', palavras: ['pet', 'petshop', 'pet shop', 'petz', 'cobasi', 'racao', 'veterinario', 'vet', 'banho e tosa', 'tosa', 'areia gato', 'gato', 'cachorro', 'cao', 'petisco pet', 'vacina pet', 'antipulgas', 'bravecto', 'nexgard'] },
  { id: 'viagem', nome: 'Viagem', emoji: '✈️', palavras: ['viagem', 'hotel', 'pousada', 'airbnb', 'booking', 'hostel', 'passagem aerea', 'aviao', 'voo', 'latam', 'gol', 'azul', 'decolar', '123milhas', 'hurb', 'aluguel de carro', 'localiza', 'movida', 'unidas', 'rodoviaria', 'buser', 'clickbus', 'mala', 'seguro viagem', 'cambio', 'dolar', 'euro', 'passaporte', 'visto', 'turismo', 'excursao'] },
  { id: 'presentes', nome: 'Presentes & Doações', emoji: '🎁', palavras: ['presente', 'presentes', 'lembrancinha', 'doacao', 'dizimo', 'oferta', 'vaquinha', 'caridade', 'flores', 'floricultura', 'cesta', 'amigo secreto', 'cha de bebe', 'cha de panela', 'casamento'] },
  { id: 'outros', nome: 'Outros', emoji: '📦', palavras: [] },
  // ── Entradas (o que entra)
  { id: 'salario', tipo: 'entrada', nome: 'Salário', emoji: '💼', palavras: ['salario', 'holerite', 'contracheque', 'decimo terceiro', '13o', 'ferias', 'plr', 'adiantamento', 'clt'] },
  { id: 'mesada', tipo: 'entrada', nome: 'Mesada', emoji: '👛', palavras: ['mesada'] },
  { id: 'bolsa', tipo: 'entrada', nome: 'Bolsa & Estágio', emoji: '🎓', palavras: ['bolsa', 'bolsa de estudos', 'bolsa auxilio', 'estagio', 'jovem aprendiz', 'aprendiz', 'monitoria', 'pibic', 'iniciacao cientifica', 'auxilio estudantil', 'auxilio', 'pe de meia', 'pe-de-meia'] },
  { id: 'extra', tipo: 'entrada', nome: 'Extra & Freela', emoji: '🧰', palavras: ['freela', 'freelance', 'bico', 'job', 'trampo', 'renda extra', 'aula particular'] },
  { id: 'vendas', tipo: 'entrada', nome: 'Vendas', emoji: '🏷️', palavras: ['venda', 'vendi', 'olx', 'enjoei', 'marketplace', 'brecho', 'revenda'] },
  { id: 'reembolso', tipo: 'entrada', nome: 'Reembolsos', emoji: '↩️', palavras: ['reembolso', 'devolucao', 'estorno', 'cashback', 'me pagou', 'pagou de volta', 'me devolveu', 'racha', 'rachei'] },
  { id: 'entrada-outros', tipo: 'entrada', nome: 'Outras entradas', emoji: '💵', palavras: [] },
  // ── Investimentos (para onde vai o dinheiro guardado)
  { id: 'reserva', tipo: 'invest', nome: 'Reserva / Poupança', emoji: '🐷', palavras: ['poupanca', 'reserva', 'reserva de emergencia', 'porquinho', 'cofrinho', 'cofre'] },
  { id: 'caixinha', tipo: 'invest', nome: 'Caixinha / CDB', emoji: '🏦', palavras: ['caixinha', 'caixinhas', 'cdb', 'lci', 'lca', 'rdb', 'renda fixa', 'nubank', 'inter', 'picpay', 'mercado pago', 'c6'] },
  { id: 'tesouro', tipo: 'invest', nome: 'Tesouro Direto', emoji: '🏛️', palavras: ['tesouro', 'tesouro direto', 'selic', 'tesouro selic', 'ipca', 'tesouro ipca', 'prefixado', 'tesouro educa', 'renda+'] },
  { id: 'acoes', tipo: 'invest', nome: 'Ações & FIIs', emoji: '📈', palavras: ['acao', 'acoes', 'fii', 'fiis', 'etf', 'bolsa de valores', 'b3', 'dividendos', 'corretora', 'xp', 'rico', 'clear', 'btg', 'nuinvest', 'bova11', 'ivvb11', 'petr4', 'vale3', 'itsa4'] },
  { id: 'cripto', tipo: 'invest', nome: 'Cripto', emoji: '🪙', palavras: ['cripto', 'crypto', 'bitcoin', 'btc', 'ethereum', 'eth', 'usdt', 'solana', 'binance'] },
  { id: 'invest-outros', tipo: 'invest', nome: 'Outros investimentos', emoji: '💹', palavras: ['investimento', 'previdencia', 'consorcio'] },
];

// Tipos de lançamento. O tipo vem da categoria.
const TIPOS = {
  gasto: { nome: 'Gasto', plural: 'Gastos', icone: 'saida', outros: 'outros' },
  entrada: { nome: 'Entrada', plural: 'Entradas', icone: 'entrada', outros: 'entrada-outros' },
  invest: { nome: 'Investimento', plural: 'Investimentos', icone: 'investir', outros: 'invest-outros' },
};
// palavras que dizem o tipo ("recebi", "guardei"…) e saem da descrição
const TRIGGERS = {
  entrada: ['recebi', 'recebido', 'recebimento', 'ganhei', 'entrou', 'caiu', 'entrada', 'receita'],
  invest: ['investi', 'investir', 'aporte', 'aportei', 'apliquei', 'aplicacao', 'guardei', 'guardar', 'poupei', 'separei', 'depositei'],
  resgate: ['resgatei', 'resgate', 'resgatar', 'saquei', 'retirei'],
};

const METHODS = {
  pix: { nome: 'Pix', palavras: ['pix'] },
  credito: { nome: 'Crédito', palavras: ['credito', 'cc', 'cartao', 'cartao de credito'] },
  debito: { nome: 'Débito', palavras: ['debito', 'cd'] },
  dinheiro: { nome: 'Dinheiro', palavras: ['dinheiro', 'especie', 'cash', 'grana'] },
  vale: { nome: 'Vale (VR/VA)', palavras: ['vr', 'va', 'vale', 'alelo', 'sodexo', 'pluxee', 'vale refeicao', 'vale alimentacao', 'caju', 'swile', 'ifood beneficios'] },
  boleto: { nome: 'Boleto', palavras: ['boleto'] },
};

const STOPWORDS = new Set(['de', 'da', 'do', 'dos', 'no', 'na', 'nos', 'nas', 'em', 'com', 'pra', 'para', 'pro', 'e', 'o', 'a', 'os', 'as', 'um', 'uma', 'reais', 'real', 'rs', 'r$', 'paguei', 'gastei', 'comprei', 'conta']);
const WEEKDAYS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// ───────────────────────── Estado & armazenamento ─────────────────────────
const KEY = 'gastos.v1';
// Versão do código: tem que ser a mesma do <meta name="versao-app"> do index.html.
// Se o celular juntar uma tela antiga com o código novo (memória/cache), o app se atualiza sozinho.
const VERSAO_APP = '56';
VERSOES_JS.dados = VERSAO_APP;
// Cor do app: [degradê 1, degradê 2, destaque] no claro e no escuro. Índigo é a cor de sempre (fica no styles.css).
const CORES_APP = {
  indigo: { nome: 'Índigo', claro: ['#5B4BF0', '#2F6FE0', '#4A55EC'] },
  azul: { nome: 'Azul', claro: ['#1D5FE0', '#0B72C4', '#1B5FD9'], escuro: ['#5B9BFF', '#3FC1FF', '#6BA6FF'] },
  ciano: { nome: 'Ciano', claro: ['#0B7285', '#0C6F9A', '#0B7285'], escuro: ['#35C6DC', '#45ADEB', '#4BCFE3'] },
  roxo: { nome: 'Roxo', claro: ['#8A2BE2', '#6D28D9', '#8327D6'], escuro: ['#B57BFF', '#9A8CFF', '#C08CFF'] },
  rosa: { nome: 'Rosa', claro: ['#CF2A74', '#A8328F', '#C2266B'], escuro: ['#FF7DB3', '#E38BFF', '#FF8FBE'] },
  grafite: { nome: 'Grafite', claro: ['#2B2F3A', '#4B5263', '#343946'], escuro: ['#C9CEDB', '#9AA3B8', '#D3D7E2'] },
};
let state = load();
aplicarTema();
let ui = { month: '', search: '', cat: '', tipoForce: null, tipoFiltro: 'tudo' };

function freshState() {
  return { versao: 1, gastos: [], categorias: structuredClone(DEFAULT_CATEGORIES), aprendido: { frases: {}, palavras: {} }, fixos: [], fixosLancados: {}, saldos: {} };
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshState();
    const s = Object.assign(freshState(), JSON.parse(raw));
    // garante categorias padrão novas sem sobrescrever as do usuário
    for (const c of DEFAULT_CATEGORIES) if (!s.categorias.some(x => x.id === c.id) && !(s.removidas || []).includes(c.id)) s.categorias.push(structuredClone(c));
    return s;
  } catch (e) { console.error(e); return freshState(); }
}
function save() {
  if (ui && ui.demo) return;   // modo exemplo: dados fictícios só na memória
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { toast('Não consegui salvar — faça um backup!'); }
  atualizarWidget();
  if (typeof agendarLembretes === 'function') agendarLembretes();
}

// ───────────────────────── Tema ─────────────────────────
// 'sistema' (segue o celular), 'claro' ou 'escuro'
function aplicarTema() {
  if (typeof document === 'undefined') return;
  const t = state.tema || 'sistema';
  const root = document.documentElement;
  if (t === 'claro') root.dataset.theme = 'light';
  else if (t === 'escuro') root.dataset.theme = 'dark';
  else delete root.dataset.theme;
  const escuro = t === 'escuro' || (t === 'sistema' && typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches);
  const cor = state.cor !== 'indigo' && CORES_APP[state.cor];
  const tons = cor ? cor[escuro ? 'escuro' : 'claro'] : [];
  if (cor) root.dataset.cor = state.cor; else delete root.dataset.cor;
  if (root.style) ['--acc-1', '--acc-2', '--accent'].forEach((v, i) => cor ? root.style.setProperty(v, tons[i]) : root.style.removeProperty(v));
  document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = escuro ? '#06070A' : '#F4F3EF'; m.removeAttribute('media'); });
  document.querySelectorAll('#temaSeg button').forEach(b => { const sel = b.dataset.tema === t; b.classList.toggle('sel', sel); b.setAttribute('aria-pressed', sel); });
  const A = typeof window !== 'undefined' && window.Android;
  if (A && typeof A.definirTema === 'function') { try { A.definirTema(escuro ? 'escuro' : 'claro'); } catch { /* app antigo */ } }
}

// ───────────────────────── App Android (widget) ─────────────────────────
// Dentro do app Android existe window.Android (ponte com o código nativo).
const NATIVO = typeof window !== 'undefined' && window.Android ? window.Android : null;
const RAPIDO = typeof location !== 'undefined' && new URLSearchParams(location.search).has('rapido');

// Manda para o widget o resumo do mês atual ("Gasto em novembro: R$ 511,55")
function atualizarWidget() {
  if (!NATIVO || !NATIVO.atualizarWidget || (typeof ui !== 'undefined' && ui.demo)) return;
  try {
    const mk = monthKey(new Date());
    const gasto = sum(inMonth(mk));
    const entrou = sum(ofType(mk, 'entrada'));
    const sobrou = Math.round((entrou - gasto - sumSigned(ofType(mk, 'invest'))) * 100) / 100;
    const mes = MONTHS[new Date().getMonth()];
    const s = monthStats(mk);
    let oculto = false;
    try { oculto = !!localStorage.getItem('gastos.pin') || localStorage.getItem('gastos.ocultarAoAbrir') === '1' || localStorage.getItem('gastos.ocultar') === '1'; } catch { /* ok */ }
    NATIVO.atualizarWidget(JSON.stringify({
      titulo: `Gasto em ${mes}`, valor: money(gasto), oculto,
      sub: s.budget ? (gasto > s.budget ? `passou ${money(gasto - s.budget)} do orçamento` : `sobram ${money(s.budget - gasto)} do orçamento`) : entrou ? `sobrou ${money(sobrou)}` : `${s.items.length} gasto${s.items.length === 1 ? '' : 's'}`,
      linha: `Gasto em ${mes}: ${money(gasto)}`, sobrou: entrou ? `Sobrou ${money(sobrou)}` : '',
    }));
  } catch (e) { /* widget é extra */ }
}

// Avisos de compra (só no app Android): mostra se está ligado e os botões
function renderAvisos() {
  const card = document.querySelector('#avisosCard');
  if (!card || !NATIVO || typeof NATIVO.avisosEstado !== 'function') return;
  card.hidden = false;
  let st = 'desligado';
  try { st = NATIVO.avisosEstado(); } catch (e) { /* app antigo */ }
  const txt = { ativo: ['ok', 'Ligado: você vai ser avisado das compras do banco.'], 'sem-notificacao': ['alerta', 'O app lê as notificações, mas não tem permissão para te avisar. Toque em Ativar avisos.'], desligado: ['info', 'Desligado.'] };
  const [i, t] = txt[st] || txt.desligado;
  $('#ajAvisosInfo').textContent = st === 'ativo' ? 'Ligado' : st === 'sem-notificacao' ? 'Falta uma permissão' : 'Desligado';
  $('#avisosStatus').innerHTML = ic(i) + escapeHtml(t);
  $('#avisosAtivar').textContent = st === 'ativo' ? 'Configurar' : 'Ativar avisos';
}
if (typeof window !== 'undefined') window.renderAvisos = renderAvisos;

// Outra tela (widget / outra aba) mudou os dados: recarrega para não sobrescrever
function recarregarDados() {
  if (ui.demo) return;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw && raw !== JSON.stringify(state)) { state = load(); render(); }
  } catch (e) { /* ignora */ }
}
if (typeof window !== 'undefined') window.recarregarDados = recarregarDados;

// ───────────────────────── Utilidades ─────────────────────────
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const norm = s => (s || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = v => BRL.format(v || 0);
const moneyShort = v => v >= 100000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + ' mil' : v >= 1000 ? 'R$ ' + Math.round(v).toLocaleString('pt-BR') : money(v);
const pad = n => String(n).padStart(2, '0');

// ───────────────────────── Peças visuais ─────────────────────────
// Ícone do sprite (index.html): ic('casa'), ic('mais', 'ic-sm')
const ic = (nome, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${nome}"/></svg>`;
// Dinheiro com "R$" pequeno e centavos menores: moneyHtml(1234.5) → R$ 1.234,50
function moneyHtml(v, opt = {}) {
  const n = Math.abs(v || 0);
  const [int, cents] = n.toFixed(2).split('.');
  const sinal = v < 0 ? '−' : opt.mais && v > 0 ? '+' : '';
  return `<span class="money ${opt.compacto ? 'compacto' : ''}" aria-label="${money(v)}">${sinal}<span class="m-cur">R$</span>${(+int).toLocaleString('pt-BR')}${opt.semCentavos ? '' : `<span class="m-cents">,${cents}</span>`}</span>`;
}
const formatMoney = moneyHtml;
// 12 tons com a mesma luminosidade (OKLCH 0.72 / 0.13), um por categoria. Dá para trocar em Ajustes.
const CORES_CAT = ['#7CA2F6', '#AB93ED', '#CD87D1', '#E380A9', '#EB827B', '#E28D4F', '#CA9D33', '#A2AE44', '#6DBA70', '#21BFA0', '#00BBCB', '#3FB1EA'];
const COR_PADRAO = { mercado: 8, comida: 5, transporte: 0, moradia: 1, contas: 6, saude: 9, lazer: 3, assinaturas: 2, compras: 4, beleza: 3, educacao: 11, pets: 7, viagem: 10, presentes: 4, outros: -1,
  salario: 9, mesada: 8, bolsa: 10, extra: 11, vendas: 7, reembolso: 0, 'entrada-outros': -1, reserva: 6, caixinha: 6, tesouro: 5, acoes: 1, cripto: 6, 'invest-outros': -1, 'cartao-reserva': 0 };
function corCat(c) {
  if (!c) return 'var(--s-outros)';
  if (c.cor) return c.cor;
  const k = COR_PADRAO[c.id];
  if (k === -1) return 'var(--s-outros)';
  if (k != null) return CORES_CAT[k];
  let h = 0; for (const ch of String(c.id || c.nome)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CORES_CAT[h % CORES_CAT.length];
}
const badge = (c, cls = '') => `<span class="badge ${cls}" style="--cc:${corCat(c)}" aria-hidden="true">${escapeHtml((c && c.emoji) || '•')}</span>`;
// Estado vazio com ilustração (ícone num squircle), texto e, se quiser, um botão
const vazio = (icone, texto, botao = '') => `<div class="empty"><span class="vazio-arte">${ic(icone)}</span><span>${texto}</span>${botao}</div>`;
const vazioLi = (icone, texto) => `<li class="empty-li">${vazio(icone, texto)}</li>`;
const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
function monthKey(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
function shiftMonth(key, n) { const [y, m] = key.split('-').map(Number); return monthKey(new Date(y, m - 1 + n, 1)); }
function monthName(key, short) { const [y, m] = key.split('-').map(Number); return short ? MONTHS_SHORT[m - 1] : `${MONTHS[m - 1]} ${y}`; }
function daysInMonth(key) { const [y, m] = key.split('-').map(Number); return new Date(y, m, 0).getDate(); }
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
const catById = id => state.categorias.find(c => c.id === id) || state.categorias.find(c => c.id === 'outros') || { id: 'outros', nome: 'Outros', emoji: '📦' };
const tipoCat = c => (c && c.tipo) || 'gasto';
const tipoOf = g => tipoCat(catById(g.cat));
const catsOf = t => state.categorias.filter(c => tipoCat(c) === t);
const signed = g => g.resgate ? -g.valor : g.valor;
function relDay(iso) {
  const today = isoDate(new Date());
  const y = isoDate(new Date(Date.now() - 864e5));
  if (iso === today) return 'hoje';
  if (iso === y) return 'ontem';
  const d = parseISO(iso);
  return d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
}
