/* Gastos — controle de gastos offline, com categorização automática.
 * Tudo roda no navegador; os dados ficam no localStorage deste aparelho. */
'use strict';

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
const VERSAO_APP = '40';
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
  document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = escuro ? '#06070A' : '#F4F3EF'; m.removeAttribute('media'); });
  document.querySelectorAll('#temaSeg button').forEach(b => { const sel = b.dataset.tema === t; b.classList.toggle('sel', sel); b.setAttribute('aria-pressed', sel); });
}

// ───────────────────────── App Android (widget) ─────────────────────────
// Dentro do app Android existe window.Android (ponte com o código nativo).
const NATIVO = typeof window !== 'undefined' && window.Android ? window.Android : null;
const RAPIDO = typeof location !== 'undefined' && new URLSearchParams(location.search).has('rapido');

// Manda para o widget o resumo do mês atual ("Gasto em novembro: R$ 511,55")
function atualizarWidget() {
  if (!NATIVO || !NATIVO.atualizarWidget) return;
  try {
    const mk = monthKey(new Date());
    const gasto = sum(inMonth(mk));
    const entrou = sum(ofType(mk, 'entrada'));
    const sobrou = Math.round((entrou - gasto - sumSigned(ofType(mk, 'invest'))) * 100) / 100;
    const mes = MONTHS[new Date().getMonth()];
    NATIVO.atualizarWidget(JSON.stringify({
      linha: `Gasto em ${mes}: ${money(gasto)}`,
      sobrou: entrou ? `Sobrou ${money(sobrou)}` : '',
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

// ───────────────────────── Fala → texto ─────────────────────────
// Transforma o jeito que se fala ("gastei vinte e três reais no uber ontem",
// "café dois e cinquenta", "tênis em três vezes", "dia doze de outubro")
// no formato curto que o leitor entende ("23 reais uber ontem", "café 2,50"…).
// Vale para o microfone e também para o ditado do teclado.
const NUM_WORDS = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezasseis: 16,
  dezessete: 17, dezasete: 17, dezoito: 18, dezenove: 19, dezanove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, cincoenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400,
  quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700,
  oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900,
};
const MONTH_IDX = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
const MONEY_AFTER = new Set(['reais', 'real', 'conto', 'contos', 'pila', 'pilas', 'centavos', 'centavo', 'mil', 'vezes', 'vez', 'parcelas', 'x', 'de', 'r$']);
const placeOf = v => v >= 1000 ? 1000 : v >= 100 ? 100 : v >= 10 ? 10 : 1;

// junta "vinte e três" → 23, "mil e duzentos" → 1200, "2 mil e 500" → 2500
function numberWords(tokens) {
  const n = tokens.map(norm);
  const seqs = []; // { i, j (exclusivo), v, followedByMoney }
  for (let i = 0; i < n.length; i++) {
    const isW = t => t in NUM_WORDS;
    const isD = t => /^\d+$/.test(t);
    if (!isW(n[i]) && n[i] !== 'mil' && !(isD(n[i]) && n[i + 1] === 'mil')) continue;
    // "um"/"uma" sozinhos costumam ser artigo ("uma pizza")
    if ((n[i] === 'um' || n[i] === 'uma') && !['real', 'reais', 'mil', 'conto', 'centavo'].includes(n[i + 1])) continue;
    let total = 0, cur = 0, last = 0, j = i, words = 0;
    while (j < n.length) {
      const t = n[j];
      if (isW(t) || (isD(t) && j === i)) {
        const v = isW(t) ? NUM_WORDS[t] : +t;
        if (last && !(last > v && last % (placeOf(v) * 10) === 0)) break;
        cur += v; last = v; if (isW(t)) words++; j++;
      } else if (t === 'mil' && (cur || j === i)) {
        total += (cur || 1) * 1000; cur = 0; last = 1000; words++; j++;
      } else if (t === 'e' && last && j + 1 < n.length) {
        const nx = n[j + 1];
        const v = nx in NUM_WORDS ? NUM_WORDS[nx] : (/^\d+$/.test(nx) && words ? +nx : null);
        if (v == null || !(last > v && last % (placeOf(v) * 10) === 0)) break;
        j++; // pula o "e"; o número entra na próxima volta
        if (/^\d+$/.test(nx)) { cur += v; last = v; j++; }
      } else break;
    }
    if (!words) continue;
    seqs.push({ i, j, v: total + cur, money: MONEY_AFTER.has(n[j] || '') });
    i = j - 1;
  }
  // "dois e cinquenta" = 2,50 (duas sequências ligadas por "e", a segunda com 2 dígitos)
  for (let k = seqs.length - 1; k > 0; k--) {
    const a = seqs[k - 1], b = seqs[k];
    if (b.i === a.j + 1 && n[a.j] === 'e' && b.v >= 10 && b.v <= 99 && a.v < 1000) {
      a.v = `${a.v},${b.v}`; a.j = b.j; a.money = true; seqs.splice(k, 1);
    }
  }
  if (!seqs.length) return tokens;
  // Com dígitos no texto, só troca o que claramente é valor/parcela; sem dígitos, troca o que tiver jeito de valor
  // (ou o último número, que costuma ser o preço).
  const hasDigits = tokens.some((t, k) => /\d/.test(t) && !seqs.some(s => k >= s.i && k < s.j));
  let use = seqs.filter(s => s.money);
  if (!hasDigits) {
    // só palavras: "vinte no uber, trinta e cinco no ifood" → cada número antes de "no/na/em…" é um valor;
    // "trezentos em três vezes" / "três parcelas de setenta" → além das parcelas, o valor também
    const parcela = s => ['vezes', 'vez', 'parcelas', 'x'].includes(n[s.j] || '');
    const liga = s => ['no', 'na', 'em', 'do', 'da', 'pro', 'pra', 'com', 'pelo', 'pela', 'via'].includes(n[s.j] || '');
    for (const s of seqs) if (!use.includes(s) && liga(s)) use.push(s);
    if (!use.some(s => !parcela(s))) { const ult = [...seqs].reverse().find(s => !parcela(s)); if (ult) use.push(ult); }
    use.sort((a, b) => a.i - b.i);
  }
  const out = [];
  for (let k = 0; k < tokens.length; k++) {
    const s = use.find(s => s.i === k);
    if (s) { out.push(String(s.v)); k = s.j - 1; } else out.push(tokens[k]);
  }
  return out;
}

const METHOD_WORDS = ['pix', 'credito', 'debito', 'dinheiro', 'cartao', 'vale', 'boleto', 'vr', 'va'];
const DATE_WORDS = ['hoje', 'ontem', 'anteontem', ...WEEKDAYS];

function falaParaTexto(text) {
  let s = ' ' + (text || '').replace(/\s+/g, ' ').trim() + ' ';
  if (!s.trim()) return '';
  s = s.replace(/(\d)\s*%/g, '$1%')
    .replace(/\bpor\s+cento\b/gi, '%')
    .replace(/\b(?:contos?|pilas?|mangos?)\b/gi, 'reais')
    .replace(/\bR\$\s*/gi, 'r$');
  let tokens = s.trim().split(' ');
  tokens = numberWords(tokens);
  s = ' ' + tokens.join(' ') + ' ';
  const tail = '(?=\\s+(?:(?:no|na|via|pelo|pela|em|de|com)\\s+)?(?:pix|cr[eé]dito|d[eé]bito|dinheiro|cart[aã]o|vale|boleto|hoje|ontem|anteontem|reais)\\b|\\s*$)';
  s = s
    // "café 2 e 50" (no fim ou antes de pix/ontem…) = 2,50
    .replace(new RegExp('(?<![\\d,.])(\\d{1,3})\\s+e\\s+(\\d{2})' + tail, 'gi'), '$1,$2')
    // "2 vírgula 50" / "dois e cinquenta centavos" / "10 reais e 50 centavos" / "50 centavos"
    .replace(/(\d+)\s+v[ií]rgula\s+(\d{1,2})\b/gi, '$1,$2')
    .replace(/(\d+)\s+(?:reais|real)\s+e\s+(\d{1,2})(?:\s+centavos?)?(?=\s)/gi, (_, a, b) => `${a},${b.padStart(2, '0')} reais`)
    .replace(/(\d+)\s+e\s+(\d{1,2})\s+centavos?(?=\s)/gi, (_, a, b) => `${a},${b.padStart(2, '0')}`)
    .replace(/(?<![\d,])(\d{1,2})\s+centavos?(?=\s)/gi, (_, b) => `0,${b.padStart(2, '0')}`)
    // parcelas: "em 3 vezes", "parcelado em 10", "3 parcelas", "em 3x"
    .replace(/\s(?:parcelad[oa]s?|dividid[oa]s?)\s+(?:em\s+)?(\d{1,2})(?:\s*(?:x|vezes|parcelas))?(?=\s)/gi, ' $1x')
    .replace(/\s(?:em\s+)?(\d{1,2})\s+(?:vezes|parcelas)(?:\s+(?:no|na)\s+(cart[aã]o|cr[eé]dito))?(?=\s)/gi, (_, a, c) => ` ${a}x${c ? ' crédito' : ''}`)
    // "3x de 70", "3 parcelas de 70 reais" = 70 em cada parcela (total 210)
    .replace(/\s(\d{1,2})x(\s+cr[eé]dito)?\s+de\s+((?:r\$)?\d[\d.,]*)(?:\s+(?:reais|real))?(?=\s)/gi, ' $1x$2 $3 reais cada')
    // datas: "dia 12 de outubro (de 2026)", "12 de outubro"
    .replace(/\s(?:dia\s+)?(\d{1,2})\s+de\s+([a-zç]+)(?:\s+de\s+(\d{4}))?(?=\s)/gi, (m, d, mes, y) => {
      const mi = MONTH_IDX[norm(mes)];
      return mi ? ` ${d}/${mi}${y ? '/' + y : ''}` : m;
    })
    // "sexta passada", "na última sexta", "semana passada" (sem dia: tira só o "passada")
    .replace(/\s(?:n[ao]\s+)?[uú]ltim[ao]\s+(?=(?:domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)\b)/gi, ' ')
    .replace(/\b((?:domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)(?:-feira| feira)?)\s+passad[oa]\b/gi, '$1')
    // verbos e ligações que não fazem parte da descrição
    .replace(/^\s(?:eu\s+|a[ií]\s+)?(?:foi|deu)\s+/i, ' ')
    .replace(/\s(?:eu\s+)?(?:gastei|paguei|comprei|torrei)\s+(?:(?:um|uma)\s+(?=\D))?/gi, ' ')
    .replace(/\s(?:deu|custou|saiu|ficou|foi|por|de|com)\s+(?=(?:r\$)?\d)/gi, ' ')
    .replace(/\s(?:reais|real)\s+(?:de|em|com|no|na)\s+/gi, ' reais ');
  return s.replace(/\s+/g, ' ').trim();
}

// "20 no uber e 35 no ifood" → ["20 no uber", "35 no ifood"].
// Só separa se cada parte tiver um valor; partes sem valor juntam com a próxima ("pão e leite 12").
// "12 reais vôlei 40 reais mercado 30 lanche" (sem "e" nem vírgula, como sai da fala)
// → ["12 reais vôlei", "40 reais mercado", "30 lanche"]. Cada valor começa (ou termina) um lançamento.
const SEG_LIGA = ['no', 'na', 'via', 'pelo', 'pela', 'em', 'de', 'com'];
function splitByAmounts(text) {
  const tk = text.split(' ');
  const n = tk.map(norm);
  const isMoneyWord = t => ['reais', 'real', 'rs'].includes(t);
  const amounts = [];
  tk.forEach((t, i) => {
    if (parseAmount(t) == null) return;
    if (/^20\d\d$/.test(t) && /(prefixado|ipca|selic|renda|educa|tesouro|semestrais|extra|igpm)/.test(n[i - 1] || '')) return;
    if (n[i - 1] === 'dia') return;
    const marked = /^r\$/i.test(t) || isMoneyWord(n[i + 1] || '');
    // número pequeno colado numa palavra costuma ser quantidade ("2 pães"), não preço
    if (!marked && parseAmount(t) <= 10 && /^\d+$/.test(t) && i > 0 && n[i + 1] && !/\d/.test(n[i + 1]) && !isMoneyWord(n[i + 1])) return;
    amounts.push({ i, marked });
  });
  // com valores marcados ("R$", "reais") só eles contam; senão, os números soltos
  const use = amounts.filter(a => a.marked).length >= 2 ? amounts.filter(a => a.marked) : amounts;
  if (use.length < 2) return [text];
  // o texto começa pelo valor? (ignorando "recebi", "gastei"…)
  let first = 0;
  const lead = [...TRIGGERS.entrada, ...TRIGGERS.invest, ...TRIGGERS.resgate, 'gastei', 'paguei', 'comprei', 'eu', ...SEG_LIGA];
  while (first < n.length && lead.includes(n[first])) first++;
  const valorPrimeiro = use[0].i === first;
  const cuts = [];
  if (valorPrimeiro) {
    for (const a of use.slice(1)) cuts.push(a.i);
  } else {
    for (const a of use.slice(0, -1)) {
      let j = a.i + 1;
      if (isMoneyWord(n[j] || '')) j++;
      // "vôlei 12 no pix mercado 40": pix/ontem ficam com o anterior
      while (j < n.length) {
        if (METHOD_WORDS.includes(n[j]) || DATE_WORDS.includes(n[j].replace(/-feira$/, ''))) j++;
        else if (SEG_LIGA.includes(n[j]) && n[j + 1] && METHOD_WORDS.includes(n[j + 1])) j += 2;
        else break;
      }
      cuts.push(j);
    }
  }
  const segs = [];
  let s = 0;
  for (const c of cuts) { segs.push(tk.slice(s, c).join(' ')); s = c; }
  segs.push(tk.slice(s).join(' '));
  // só separa se todo pedaço tiver valor e alguma descrição
  const ok = segs.every(x => { const p = parseText(x); return p.valor != null && p.desc; });
  return ok ? segs : [text];
}

function splitEntries(text) {
  const t = falaParaTexto(text);
  const parts = t.split(/\s*(?:[,;.]\s+|\s+e\s+(?:tamb[eé]m\s+|depois\s+|mais\s+)?|\s+depois\s+|\s+mais\s+(?=(?:r\$)?\d))/i).filter(Boolean)
    .flatMap(splitByAmounts);
  if (parts.length < 2) return [text];
  const hasVal = p => parseText(p).valor != null;
  const out = [];
  let carry = '';
  for (const p of parts) {
    const cand = carry ? carry + ' e ' + p : p;
    if (hasVal(p)) { out.push(cand); carry = ''; } else carry = cand;
  }
  if (carry) { if (out.length) out[out.length - 1] += ' e ' + carry; else out.push(carry); }
  return out.length > 1 ? out : [text];
}

// Vários lançamentos numa frase: as partes herdam o tipo ("recebi…") e a data ("ontem…") da anterior.
function parseMany(text) {
  const items = splitEntries(text).map(t => ({ text: t, p: parseText(t) }));
  for (let k = 1; k < items.length; k++) {
    const prev = items[k - 1].p, p = items[k].p;
    if (!p.tipo && prev.tipo) { p.tipo = prev.tipo; p.resgate = prev.resgate; }
    if (!p.dataDita && prev.dataDita) { p.data = prev.data; p.dataDita = true; }
  }
  return items;
}

// ───────────────────────── Interpretação do texto ─────────────────────────
function parseAmount(tok) {
  let t = tok.replace(/^r\$/i, '').replace(/reais$/i, '');
  if (!/^\d[\d.,]*$/.test(t)) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); // 1.234,56
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t)) t = t.replace(/,/g, ''); // 1,234.56
  else if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.');
  else if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const v = parseFloat(t);
  return isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null;
}

function parseText(text) {
  const out = { valor: null, data: isoDate(new Date()), metodo: '', parcelas: 1, desc: '', tipo: null, resgate: false };
  let raw = falaParaTexto(text);
  if (!raw) return out;
  // "+50 pix do joão" = entrada
  if (/^\+/.test(raw)) { out.tipo = 'entrada'; raw = raw.replace(/^\+\s*/, ''); }
  // Rentabilidade: "110% do cdi", "100% da selic", "13% ao ano", "ipca + 6%"
  raw = raw.replace(/(\d)\s+%/g, '$1%');
  let rm;
  if ((rm = raw.match(/(\d+(?:[.,]\d+)?)%\s*(?:do|da|de)?\s*(cdi|selic)\b/i))) out.rend = { ind: norm(rm[2]), pct: parseFloat(rm[1].replace(',', '.')) };
  else if ((rm = raw.match(/ipca\s*\+\s*(\d{1,2}(?:[.,]\d+)?)%/i))) out.rend = { ind: 'ipca', pct: parseFloat(rm[1].replace(',', '.')) };
  else if ((rm = raw.match(/(?:pre(?:fixado)?\s*)?(\d{1,2}(?:[.,]\d+)?)%\s*(?:a\.?\s*a\.?|ao ano)/i))) out.rend = { ind: 'pre', pct: parseFloat(rm[1].replace(',', '.')) };
  if (rm && out.rend) raw = raw.replace(rm[0], ' ').replace(/\s+/g, ' ').trim();
  // cotas: "2,5 cotas" / "3 títulos"
  if ((rm = raw.match(/(\d+(?:[.,]\d+)?)\s*(?:cotas?|t[ií]tulos?)\b/i))) { out.cotas = parseFloat(rm[1].replace(',', '.')); raw = raw.replace(rm[0], ' ').replace(/\s+/g, ' ').trim(); }
  // taxa solta de Tesouro: "tesouro prefixado 2031 a 13,2%"
  if (!out.rend && /tesouro|prefixado|ipca|selic|renda\+|educa/i.test(raw) && (rm = raw.match(/(?:\b(?:a|taxa(?: de)?)\s+)?(\d{1,2}(?:[.,]\d+)?)%/i))) {
    out.taxaTes = parseFloat(rm[1].replace(',', '.'));
    raw = raw.replace(rm[0], ' ').replace(/\s+/g, ' ').trim();
  }
  // "r$ 20" → "r$20"
  raw = raw.replace(/r\$\s+(?=\d)/gi, 'r$')
    .replace(/[()\[\]]/g, ' ')                       // "(01/07)" → " 01/07 "
    .replace(/\s+/g, ' ').trim();
  let tokens = raw.split(' ');
  const keep = new Array(tokens.length).fill(true);
  const n = tokens.map(norm);

  // Tipo: "recebi", "guardei", "resgatei"…
  const filler = ['na', 'no', 'nas', 'nos', 'em', 'da', 'do', 'de', 'pra', 'para', 'pro', 'o', 'a', 'meu', 'minha', 'meus', 'minhas'];
  n.forEach((t, i) => {
    let found = null;
    if (TRIGGERS.entrada.includes(t)) found = 'entrada';
    else if (TRIGGERS.invest.includes(t)) found = 'invest';
    else if (TRIGGERS.resgate.includes(t)) { found = 'invest'; out.resgate = true; }
    if (!found) return;
    out.tipo = found; keep[i] = false;
    for (let k = i + 1; k < n.length && filler.includes(n[k]); k++) keep[k] = false;
  });

  // Formas de pagamento (inclui expressões de 2-3 palavras)
  const notMethodBefore = ['fatura', 'pagar', 'pagamento', 'o', 'do', 'da', 'para', 'pro', 'meu', 'novo', 'anuidade'];
  const skipped = new Set();
  for (let i = 0; i < n.length; i++) {
    for (const [mid, m] of Object.entries(METHODS)) {
      for (const p of m.palavras) {
        const parts = p.split(' ');
        if (parts.every((w, k) => n[i + k] === w)) {
          if (skipped.has(i) || (i > 0 && notMethodBefore.includes(n[i - 1]))) { for (let k = 0; k < parts.length; k++) skipped.add(i + k); continue; }
          // "no crédito" / "via pix" / "cartao de credito"
          if (!out.metodo || parts.length > 1) out.metodo = mid;
          for (let k = 0; k < parts.length; k++) if (!skipped.has(i + k)) keep[i + k] = false;
          if (i > 0 && ['no', 'na', 'via', 'pelo', 'pela', 'com', 'em', 'de'].includes(n[i - 1])) keep[i - 1] = false;
        }
      }
    }
  }
  // "ifood" deve ficar na descrição mesmo que exista "ifood beneficios"
  // Parcelas: 3x, 10x
  n.forEach((t, i) => { const m = t.match(/^(\d{1,2})x$/); if (m && +m[1] > 1) { out.parcelas = +m[1]; keep[i] = false; if (n[i - 1] === 'em') keep[i - 1] = false; } });
  // "70 cada" / "70 por mês" / "70 por parcela": o valor é de cada parcela
  let porParcela = false;
  n.forEach((t, i) => {
    if (!keep[i]) return;
    if (t === 'cada' || t === 'mensais') { porParcela = true; keep[i] = false; }
    else if (t === 'por' && ['mes', 'parcela'].includes(n[i + 1])) { porParcela = true; keep[i] = keep[i + 1] = false; }
  });

  // Datas
  const now = new Date();
  n.forEach((t, i) => {
    if (!keep[i]) return;
    let d = null;
    if (t === 'hoje') d = now;
    else if (t === 'ontem') d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    else if (t === 'anteontem') d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2);
    else if (WEEKDAYS.includes(t.replace(/-feira$/, ''))) {
      const wd = WEEKDAYS.indexOf(t.replace(/-feira$/, ''));
      let diff = (now.getDay() - wd + 7) % 7; if (diff === 0) diff = 7;
      d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff);
      if (n[i + 1] === 'feira') keep[i + 1] = false;
    } else {
      const m = t.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
      if (m) {
        let y = m[3] ? +m[3] : now.getFullYear(); if (y < 100) y += 2000;
        d = new Date(y, +m[2] - 1, +m[1]);
        if (!m[3] && d > now) d.setFullYear(y - 1);
        if (isNaN(d)) d = null;
      } else {
        const m2 = t.match(/^dia$/) && n[i + 1] && n[i + 1].match(/^(\d{1,2})$/);
        if (m2) { d = new Date(now.getFullYear(), now.getMonth(), +m2[1]); if (d > now) d.setMonth(d.getMonth() - 1); keep[i + 1] = false; }
      }
    }
    if (d) { out.data = isoDate(d); out.dataDita = true; keep[i] = false; if (['em', 'no'].includes(n[i - 1])) keep[i - 1] = false; }
  });

  // Valor: prefere token com R$ ou com centavos; senão o último número.
  let best = -1, bestScore = -1;
  tokens.forEach((t, i) => {
    if (!keep[i]) return;
    const v = parseAmount(t);
    if (v == null) return;
    if (/^20\d\d$/.test(t) && /(prefixado|ipca|selic|renda|educa|tesouro|semestrais|extra|igpm)/.test(n[i - 1] || '')) return;
    let score = i / 100; // mais à direita ganha em empate
    if (/^r\$/i.test(t) || /reais$/i.test(t) || /^(reais|real|rs)$/.test(n[i + 1] || '')) score += 10;
    if (/[.,]\d{1,2}$/.test(t)) score += 5;
    // número colado em nome conhecido (ex.: "99 food", "99 pop") não é valor se houver outro
    if (score > bestScore) { bestScore = score; best = i; }
  });
  if (best >= 0) { out.valor = parseAmount(tokens[best]); keep[best] = false; if (/^(reais|real|rs)$/.test(n[best + 1] || '')) keep[best + 1] = false; }
  if (porParcela && out.parcelas > 1 && out.valor) { out.valorParcela = out.valor; out.valor = Math.round(out.valor * out.parcelas * 100) / 100; }

  let desc = tokens.filter((_, i) => keep[i]).join(' ').replace(/^(no|na|em|de|da|do|com|o|a|os|as|um|uma)\s+/i, '').trim();
  // "R$275 cartão" sozinho = pagamento da fatura, não forma de pagamento
  if (!desc && out.metodo === 'credito') { desc = tokens.filter((_, i) => !keep[i] && /^cart/i.test(n[i])).join(' ') || 'Cartão'; out.metodo = ''; }
  out.desc = desc ? desc[0].toUpperCase() + desc.slice(1) : '';
  return out;
}

// ───────────────────────── Categorização automática ─────────────────────────
function wordsOf(s) { return norm(s).replace(/[^a-z0-9+&\s]/g, ' ').split(/\s+/).filter(w => w.length >= 2 && !STOPWORDS.has(w)); }

// tipo: 'gasto' | 'entrada' | 'invest' restringe as categorias; sem tipo, procura em todas
// (com leve preferência por gastos, que são a maioria dos lançamentos).
function categorize(desc, tipo) {
  const text = norm(String(desc || '').replace(/#[^\s#]+/g, ' '));
  const fallback = tipo ? TIPOS[tipo].outros : 'outros';
  const allowed = c => !tipo || tipoCat(c) === tipo;
  if (!text) return { cat: fallback, certeza: 0 };
  const learnedPhrase = state.aprendido.frases[text];
  const lc = state.categorias.find(c => c.id === learnedPhrase);
  if (lc && allowed(lc)) return { cat: learnedPhrase, certeza: 1, porque: 'você já usou' };

  const scores = {};
  const add = (id, v) => { scores[id] = (scores[id] || 0) + v; };
  const clean = text.replace(/[^a-z0-9+&]/g, ' ').replace(/\s+/g, ' ');
  // também compara a versão no singular ("cafés" → "cafe", "pães" → "pao")
  const singular = clean.split(' ').map(w => w.length > 3 ? w.replace(/[oa]es$/, 'ao').replace(/(?<=[aeiou])s$/, '') : w).join(' ');
  const padded = ' ' + clean + ' | ' + singular + ' ';
  for (const c of state.categorias) {
    if (!allowed(c)) continue;
    const w = !tipo && tipoCat(c) !== 'gasto' ? 0.85 : 1;
    for (const p of c.palavras || []) {
      const kw = norm(p);
      if (kw && padded.includes(' ' + kw + ' ')) add(c.id, (2 + kw.length / 8) * w);
    }
  }
  for (const w of wordsOf(desc)) {
    const counts = state.aprendido.palavras[w];
    if (!counts) continue;
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    for (const [id, cnt] of Object.entries(counts)) add(id, 3 * cnt / total + Math.min(cnt, 5) * 0.2);
  }
  let best = fallback, bs = 0;
  for (const [id, s] of Object.entries(scores)) { const c = state.categorias.find(x => x.id === id); if (s > bs && c && allowed(c)) { bs = s; best = id; } }
  return { cat: best, certeza: bs ? Math.min(1, bs / 4) : 0 };
}

function learn(desc, cat, oldCat) {
  const text = norm(desc);
  if (!text) return;
  state.aprendido.frases[text] = cat;
  for (const w of wordsOf(desc)) {
    if (/^\d+$/.test(w)) continue;
    const m = state.aprendido.palavras[w] || (state.aprendido.palavras[w] = {});
    // ao corrigir, esquece a associação antiga
    if (oldCat && oldCat !== cat && m[oldCat]) { m[oldCat]--; if (!m[oldCat]) delete m[oldCat]; }
    if (!Object.values(TIPOS).some(t => t.outros === cat)) m[cat] = (m[cat] || 0) + 1;
    if (!Object.keys(m).length) delete state.aprendido.palavras[w];
  }
}

// ───────────────────────── Operações ─────────────────────────
function addExpense({ desc, valor, data, cat, metodo, parcelas = 1, nota = '', resgate = false }) {
  const created = [];
  const group = parcelas > 1 ? uid() : undefined;
  const base = parseISO(data);
  const each = Math.round((valor / parcelas) * 100) / 100;
  for (let k = 0; k < parcelas; k++) {
    const d = new Date(base.getFullYear(), base.getMonth() + k, Math.min(base.getDate(), new Date(base.getFullYear(), base.getMonth() + k + 1, 0).getDate()));
    // última parcela absorve o arredondamento
    const v = k === parcelas - 1 ? Math.round((valor - each * (parcelas - 1)) * 100) / 100 : each;
    const g = { id: uid(), desc: parcelas > 1 ? `${desc} (${k + 1}/${parcelas})` : desc, valor: v, data: isoDate(d), cat, metodo, nota, criado: Date.now() };
    if (group) g.grupo = group;
    if (resgate) g.resgate = true;
    state.gastos.push(g);
    created.push(g);
  }
  learn(desc, cat);
  save();
  return created;
}

function runRecurring() {
  const now = new Date();
  let added = 0;
  for (const f of state.fixos) {
    // lança o mês atual (e o anterior, caso o app não tenha sido aberto)
    for (const off of [-1, 0]) {
      const mk = shiftMonth(monthKey(now), off);
      const key = `${f.id}@${mk}`;
      if (state.fixosLancados[key]) continue;
      if (f.inicio && mk < f.inicio) continue;
      const [y, m] = mk.split('-').map(Number);
      const day = Math.min(f.dia || 1, daysInMonth(mk));
      const d = new Date(y, m - 1, day);
      if (d > now) continue;
      state.gastos.push({ id: uid(), desc: f.desc, valor: f.valor, data: isoDate(d), cat: f.cat, metodo: f.metodo || '', criado: Date.now(), fixo: f.id });
      state.fixosLancados[key] = true;
      added++;
    }
  }
  if (added) { save(); toast(`${added} lançamento${added > 1 ? 's' : ''} fixo${added > 1 ? 's' : ''} feito${added > 1 ? 's' : ''} automaticamente`); }
}

// inMonth = só gastos (orçamento, análise, previsão); ofType/allMonth para o resto
const inMonth = (key) => state.gastos.filter(g => g.data.startsWith(key) && tipoOf(g) === 'gasto');
const ofType = (key, t) => state.gastos.filter(g => g.data.startsWith(key) && tipoOf(g) === t);
const allMonth = (key) => state.gastos.filter(g => g.data.startsWith(key));
const sumSigned = arr => Math.round(arr.reduce((a, g) => a + signed(g), 0) * 100) / 100;
const sum = arr => Math.round(arr.reduce((a, g) => a + g.valor, 0) * 100) / 100;

// ───────────────────────── Entrada rápida ─────────────────────────
// a linha de exemplos embaixo da caixa some depois dos primeiros lançamentos
const mostrarDica = () => state.gastos.length < 5;

// número que "conta" até o valor novo (respeita quem prefere menos movimento)
function animarValor(el, valor, prefixo = '') {
  const de = +el.dataset.v || 0;
  el.dataset.v = valor;
  const calmo = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calmo || de === valor || typeof requestAnimationFrame === 'undefined') { el.innerHTML = prefixo + moneyHtml(valor); return; }
  const t0 = performance.now(), dur = 550;
  cancelAnimationFrame(+el.dataset.raf || 0);
  const passo = t => {
    const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.innerHTML = prefixo + moneyHtml(de + (valor - de) * e);
    if (p < 1) el.dataset.raf = requestAnimationFrame(passo);
  };
  el.dataset.raf = requestAnimationFrame(passo);
}
let pending = null; // { parsed, cat, catManual }

function updatePreview() {
  const text = $('#quickInput').value;
  const box = $('#preview');
  if (!text.trim()) { box.hidden = true; $('#quickHint').hidden = !mostrarDica(); pending = null; multi = null; return; }
  const items = parseMany(text);
  if (items.length > 1) { pending = null; renderMulti(items); return; }
  multi = null;
  const p = items[0].p;
  const hint = ui.tipoForce || p.tipo;
  const auto = categorize(p.desc, hint || undefined);
  if (pending && pending.catManual && hint && tipoCat(catById(pending.cat)) !== hint) pending.catManual = false;
  if (!pending || !pending.catManual) pending = { parsed: p, cat: auto.cat, catManual: false };
  else pending.parsed = p;
  const c = catById(pending.cat);
  const tipo = tipoCat(c);
  pending.tipo = tipo;
  pending.resgate = tipo === 'invest' && p.resgate;
  updateSeg(tipo);
  const parts = [];
  const sign = tipo === 'entrada' ? '+' : '';
  parts.push(`<span class="chip value ${tipo}">${p.valor ? sign + money(p.valor) : 'sem valor'}</span>`);
  if (tipo !== 'gasto') parts.push(`<span class="chip">${pending.resgate ? ic('entrada', 'ic-sm') + ' Resgate' : ic(TIPOS[tipo].icone, 'ic-sm') + ' ' + TIPOS[tipo].nome}</span>`);
  if (p.parcelas > 1 && p.valor && tipo === 'gasto') parts.push(`<span class="chip">${ic('parcelas', 'ic-sm')} ${p.parcelas}× de ${money(p.valor / p.parcelas)}</span>`);
  parts.push(`<button type="button" class="chip" id="previewCat" title="Trocar categoria">${badge(c, 'xs')}${escapeHtml(c.nome)} ${ic('baixo', 'ic-sm seta')}</button>`);
  parts.push(`<span class="chip">${ic('calendario', 'ic-sm')} ${relDay(p.data)}</span>`);
  if (p.metodo) parts.push(`<span class="chip">${ic(ICONE_METODO[p.metodo], 'ic-sm')} ${METHODS[p.metodo].nome}</span>`);
  if (tipo === 'invest' && !isTesouroCat(pending.cat)) {
    const r = p.rend || catRend(pending.cat);
    if (r.ind !== 'nenhum' && !p.resgate) parts.push(`<span class="chip">${ic('investir', 'ic-sm')} ${escapeHtml(rendTexto(r, false))}</span>`);
  }
  if (tipo === 'invest' && isTesouroCat(pending.cat)) {
    const t = matchTitulo(text);
    const txInf = p.taxaTes ?? (p.rend && p.rend.pct < 30 ? p.rend.pct : null);
    const txShow = txInf ?? (p.data === isoDate(new Date()) ? t && t.taxaCompra : null);
    parts.push(t ? `<span class="chip">${ic('banco', 'ic-sm')} ${escapeHtml(t.nome.replace(/^Tesouro /, ''))}${txShow != null && !p.resgate ? ' · comprou a ' + taxaTexto(t.tipo, txShow) : ''}${p.cotas ? ' · ' + cotasFmt(p.cotas) : ''}</span>` : `<span class="chip">${ic('banco', 'ic-sm')} qual título? ex.: “ipca 2035”</span>`);
  }
  if (p.desc) parts.push(`<span class="chip">“${escapeHtml(p.desc)}”</span>`);
  box.innerHTML = parts.join('');
  box.hidden = false;
  $('#quickHint').hidden = true;
  $('#previewCat').onclick = () => toggleCatPicker();
}

// Vários lançamentos de uma vez ("uber 20, ifood 35 e mercado 150")
let multi = null; // [{ text, p, cat, manual }]
function renderMulti(items) {
  const box = $('#preview');
  const old = multi || [];
  multi = items.map((it, k) => {
    const hint = ui.tipoForce || it.p.tipo || undefined;
    const o = old[k];
    const keep = o && o.manual && (!hint || tipoCat(catById(o.cat)) === hint);
    return { ...it, cat: keep ? o.cat : categorize(it.p.desc, hint).cat, manual: !!keep };
  });
  const total = multi.reduce((s, m) => s + (m.p.valor || 0), 0);
  updateSeg(ui.tipoForce);
  box.innerHTML = `<div class="multi-head">${ic('extrato', 'ic-sm')} ${multi.length} lançamentos · ${money(total)}</div>` + multi.map((m, k) => {
    const c = catById(m.cat), tipo = tipoCat(c), p = m.p;
    const chips = [`<span class="chip value ${tipo}">${p.valor ? (tipo === 'entrada' ? '+' : '') + money(p.valor) : 'sem valor'}</span>`,
      `<button type="button" class="chip" data-mcat="${k}">${badge(c, 'xs')}${escapeHtml(c.nome)} ${ic('baixo', 'ic-sm seta')}</button>`];
    if (p.data !== isoDate(new Date())) chips.push(`<span class="chip">${ic('calendario', 'ic-sm')} ${relDay(p.data)}</span>`);
    if (p.metodo) chips.push(`<span class="chip">${ic(ICONE_METODO[p.metodo], 'ic-sm')} ${METHODS[p.metodo].nome}</span>`);
    if (p.parcelas > 1 && tipo === 'gasto') chips.push(`<span class="chip">${ic('parcelas', 'ic-sm')} ${p.parcelas}×</span>`);
    if (p.desc) chips.push(`<span class="chip">“${escapeHtml(p.desc)}”</span>`);
    return `<div class="multi-row" data-row="${k}">${chips.join('')}</div>`;
  }).join('');
  box.hidden = false;
  $('#quickHint').hidden = true;
  $$('[data-mcat]', box).forEach(b => b.onclick = () => {
    const k = +b.dataset.mcat, row = b.closest('.multi-row');
    const ex = $('.cat-picker', box); const same = ex && ex.dataset.k == k;
    if (ex) ex.remove();
    if (same) return;
    const picker = document.createElement('div');
    picker.className = 'cat-picker'; picker.dataset.k = k;
    for (const c of catsOf(tipoCat(catById(multi[k].cat)))) {
      const cb = document.createElement('button');
      cb.type = 'button'; cb.className = 'chip' + (c.id === multi[k].cat ? ' sel' : '');
      cb.innerHTML = `${badge(c, 'xs')}${escapeHtml(c.nome)}`;
      cb.onclick = () => { multi[k].cat = c.id; multi[k].manual = true; renderMulti(multi); };
      picker.appendChild(cb);
    }
    row.after(picker);
  });
}

// Seletor Gasto / Entrada / Investir: mostra o tipo detectado; tocar força o tipo.
function updateSeg(tipo) {
  $$('#tipoSeg button').forEach(b => {
    b.classList.toggle('sel', b.dataset.tipo === tipo);
    b.setAttribute('aria-pressed', b.dataset.tipo === tipo);
  });
}

function toggleCatPicker() {
  const box = $('#preview');
  const ex = $('.cat-picker', box);
  if (ex) { ex.remove(); return; }
  const picker = document.createElement('div');
  picker.className = 'cat-picker';
  for (const c of catsOf(pending.tipo || 'gasto')) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (c.id === pending.cat ? ' sel' : '');
    b.innerHTML = `${badge(c, 'xs')}${escapeHtml(c.nome)}`;
    b.onclick = () => { pending.cat = c.id; pending.catManual = true; updatePreview(); $('#quickInput').focus(); };
    picker.appendChild(b);
  }
  box.appendChild(picker);
}

function submitQuick(e) {
  e.preventDefault();
  const input = $('#quickInput');
  if (!input.value.trim()) { input.focus(); return; }
  pararMic();
  if (!pending && !multi) updatePreview();
  let created, msg;
  if (multi) {
    const semValor = multi.filter(m => !m.p.valor);
    if (semValor.length) { toast(`Faltou o valor em “${semValor[0].p.desc || semValor[0].text}”`); input.focus(); return; }
    created = [];
    for (const m of multi) created.push(...commitEntry(m.text, m.p, m.cat));
    const total = multi.reduce((s, m) => s + m.p.valor, 0);
    msg = `${multi.length} lançamentos · ${money(total)}`;
  } else {
    const p = pending.parsed;
    if (!p.valor) { toast('Faltou o valor — ex.: “almoço 32,90”'); input.focus(); return; }
    created = commitEntry(input.value, p, pending.cat);
    const tipo = pending.tipo || 'gasto', resgate = !!pending.resgate;
    const c = catById(created[0].cat);
    msg = tipo === 'entrada' ? `+${money(p.valor)} em ${c.nome}`
      : tipo === 'invest' ? (resgate ? `${money(p.valor)} resgatado de ${c.nome}` : `${money(p.valor)} investido em ${c.nome}`)
      : `${money(p.valor)} em ${c.nome}`;
  }
  msg += avisoOrcamento();
  input.value = '';
  pending = null;
  multi = null;
  ui.tipoForce = null;
  updatePreview();
  updateSeg(null);
  if (voz.falou) { falar(msg); voz.falou = false; }
  if (navigator.vibrate) navigator.vibrate(10);
  toast(msg, 'desfazer', () => {
    const ids = new Set(created.map(g => g.id));
    state.gastos = state.gastos.filter(g => !ids.has(g.id));
    save(); render();
  });
  if (created[0].data.slice(0, 7) !== ui.month) ui.month = created[0].data.slice(0, 7);
  render();
  if (RAPIDO && NATIVO && NATIVO.fechar) { $('#rapidoOk').innerHTML = ic('ok') + escapeHtml(msg); $('#rapidoOk').hidden = false; setTimeout(() => NATIVO.fechar(), 900); return; }
  input.focus();
}

// Salva um lançamento já interpretado (usado pela entrada rápida, uma ou várias linhas)
function commitEntry(text, p, cat) {
  const desc = p.desc || catById(cat).nome;
  const tipo = tipoCat(catById(cat)) || 'gasto';
  const resgate = tipo === 'invest' && !!p.resgate;
  const tTes = tipo === 'invest' && isTesouroCat(cat) ? matchTitulo(text) : null;
  const created = addExpense({ desc: tTes ? tTes.nome : desc, valor: p.valor, data: p.data, cat, metodo: p.metodo, parcelas: tipo === 'gasto' ? p.parcelas : 1, resgate });
  if (tipo === 'gasto' && p.metodo === 'credito' && state.cartao && state.cartao.auto && state.cartao.reserva && catsOf('invest').some(c => c.id === state.cartao.reserva)) {
    created.push(lancarInterno({ desc: `Guardado para a fatura: ${desc}`, valor: p.valor, data: isoDate(new Date()), cat: state.cartao.reserva, auto: true }));
    save();
  }
  if (tipo === 'invest' && !resgate && !isTesouroCat(cat) && p.rend) {
    const r = { ...p.rend, ...(/\b(lci|lca)\b/i.test(desc) ? { isento: true } : {}) };
    state.rend = state.rend || {};
    if (!state.rend[cat] && !DEFAULT_REND[cat]) state.rend[cat] = r; else created[0].rend = r;
    save();
  }
  if (tTes) {
    const g = created[0];
    g.titulo = tTes.nome;
    const txInf = p.taxaTes ?? (p.rend && ['ipca', 'pre', 'selic'].includes(p.rend.ind) && p.rend.pct < 30 ? p.rend.pct : null);
    const hoje = g.data === isoDate(new Date());
    if (!resgate && p.cotas > 0) g.cotas = p.cotas;
    if (!resgate) { if (txInf != null) g.taxa = txInf; else if (hoje && tTes.taxaCompra != null) g.taxa = tTes.taxaCompra; }
    const pu = resgate ? tTes.puVenda : (txInf != null && txInf !== tTes.taxaCompra ? null : tTes.puCompra);
    if (pu && !g.cotas && g.data === isoDate(new Date())) g.qtd = Math.round(p.valor / pu * 1e6) / 1e6;
    save();
  }
  return created;
}

// ───────────────────────── Voz ─────────────────────────
// Usa o reconhecimento de fala do próprio navegador (Chrome/Android, Safari/iPhone).
// O texto falado cai na caixa e passa pelo mesmo leitor do texto digitado.
const voz = { rec: null, falou: false };
const SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

function setMic(on) {
  const b = $('#micBtn');
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', on);
  b.setAttribute('aria-label', on ? 'Parar de ouvir' : 'Falar o lançamento');
  b.title = on ? 'Parar' : 'Falar';
  $('#micStop').hidden = !on;
  $('#quickInput').placeholder = on ? 'Ouvindo… ex.: “gastei 23 no uber ontem”' : 'ex.: mercado 87,90 · recebi mesada 300';
}

// Desliga o microfone (botão ■, ao salvar, ao sair do app ou depois de um tempo)
function pararMic() {
  clearTimeout(voz.timer);
  if (NATIVO && NATIVO.ouvir) { setMic(false); return; }
  if (!voz.rec) return;
  try { voz.rec.stop(); } catch { /* já parou */ }
  try { voz.rec.abort(); } catch { /* já parou */ }
  voz.rec = null;
  setMic(false);
}

function aplicarMicVisivel() {
  $('#micBtn').hidden = state.vozBotao === false;
  if (state.vozBotao === false) pararMic();
}

const isIOS = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const isStandalone = () => !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));

// Quando a voz direta não dá certo: abre o teclado (que tem o 🎤 de ditado) e explica.
function vozFallback(msg) {
  const input = $('#quickInput');
  input.focus();
  toast(msg + ' Use o microfone do teclado (ditado): o app entende do mesmo jeito.');
}

// Pede a permissão do microfone de forma explícita (faz o aviso "Permitir microfone?" aparecer).
async function pedirMicrofone() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'sem-suporte';
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach(t => t.stop());
    return 'ok';
  } catch (e) {
    return e && e.name === 'NotAllowedError' ? 'negado' : 'erro';
  }
}

function dicaPermissao() {
  return isIOS
    ? 'O microfone está bloqueado. No iPhone: Ajustes → Apps → Safari → Microfone → Perguntar ou Permitir (e Ajustes → Privacidade → Reconhecimento de Fala).'
    : 'O microfone está bloqueado. Libere em: ⋮ → Configurações → Configurações do site → Microfone (ligado). Confira também Configurações do celular → Aplicativos → Chrome → Permissões → Microfone, e o botão “Acesso ao microfone” na barra de notificações.';
}

// No app Android a fala usa o reconhecimento do próprio celular (Google)
(typeof window !== "undefined" ? window : {}).vozNativa = texto => {
  setMic(false);
  if (!texto) return;
  const input = $('#quickInput');
  input.value = [input.value.trim(), texto.trim()].filter(Boolean).join(' ');
  voz.falou = true;
  if (pending) pending.catManual = false;
  updatePreview();
};

function toggleMic() {
  const input = $('#quickInput');
  if (NATIVO && NATIVO.ouvir) {
    if ($('#micBtn').classList.contains('on')) { setMic(false); return; }
    setMic(true);
    NATIVO.ouvir();
    return;
  }
  if (!SpeechRec) { vozFallback('Este navegador não deixa o app ouvir direto.'); return; }
  if (voz.rec) { pararMic(); return; }
  let rec;
  try { rec = new SpeechRec(); } catch { vozFallback('Não consegui ligar o reconhecimento de voz.'); return; }
  rec.lang = 'pt-BR';
  rec.interimResults = true;
  rec.continuous = true;
  rec.maxAlternatives = 1;
  const base = input.value.trim();
  let finalText = '', ouviu = false, erro = null;
  rec.onaudiostart = () => { ouviu = true; };
  rec.onresult = e => {
    let interim = '';
    finalText = '';
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript + ' '; else interim += r[0].transcript;
    }
    // continua ouvindo enquanto você fala; para 4 s depois que você ficar quieto
    clearTimeout(voz.timer);
    voz.timer = setTimeout(pararMic, 4000);
    input.value = [base, (finalText + interim).trim()].filter(Boolean).join(' ');
    if (pending) pending.catManual = false;
    updatePreview();
  };
  rec.onerror = async e => {
    erro = e.error || 'erro';
    if (erro !== 'aborted') pararMic(); // não fica mostrando "Ouvindo…" se deu erro
    if (erro === 'no-speech') toast('Não ouvi nada — toque no microfone e fale');
    else if (erro === 'aborted') { /* parou pelo usuário */ }
    else if (erro === 'network') vozFallback('O reconhecimento de voz precisa de internet.');
    else if (erro === 'audio-capture') vozFallback('Não achei o microfone.');
    else if (erro === 'not-allowed' || erro === 'service-not-allowed') {
      // Tenta fazer o aviso de permissão aparecer; se já estiver bloqueado, explica onde liberar.
      const r = await pedirMicrofone();
      if (r === 'ok') toast('Microfone liberado. Toque no microfone de novo e fale.', null, null, 'ok');
      else if (r === 'negado') toast(dicaPermissao());
      else if (isIOS && isStandalone()) vozFallback('No iPhone, o app da tela de início não consegue ouvir direto.');
      else vozFallback('O navegador não deixou usar o reconhecimento de voz.');
    } else vozFallback(`Não consegui ouvir (${erro}).`);
  };
  rec.onend = () => {
    clearTimeout(voz.timer);
    if (voz.rec !== rec && voz.rec) return;
    voz.rec = null;
    setMic(false);
    if (finalText.trim()) { voz.falou = true; updatePreview(); return; }
    // terminou sem erro e sem nem abrir o áudio: o aparelho bloqueou em silêncio
    if (!erro && !ouviu) {
      pedirMicrofone().then(r => {
        if (r === 'ok') toast('Microfone liberado. Toque no microfone de novo e fale.', null, null, 'ok');
        else if (r === 'negado') toast(dicaPermissao());
        else vozFallback('O aparelho não deixou o app ouvir.');
      });
    }
  };
  try { rec.start(); } catch (e) { vozFallback('Não consegui ligar o microfone.'); return; }
  voz.rec = rec;
  voz.timer = setTimeout(pararMic, 10000); // se ninguém falar, desliga
  if (navigator.vibrate) navigator.vibrate(15);
  setMic(true);
}

// Confirma em voz alta o que foi salvo (só quando o lançamento veio da fala)
function falar(texto) {
  if (state.vozFalar !== true || typeof speechSynthesis === 'undefined') return;
  try {
    const fala = texto.replace(/^\+/, '')
      .replace(/R\$\s?([\d.]+),00/g, '$1 reais')
      .replace(/R\$\s?([\d.]+),(\d{2})/g, '$1 reais e $2 centavos');
    const u = new SpeechSynthesisUtterance(fala + '. Anotado.');
    u.lang = 'pt-BR'; u.rate = 1.1;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch { /* sem voz, sem problema */ }
}

// ───────────────────────── Renderização ─────────────────────────
function render() {
  $('#monthLabel').textContent = monthName(ui.month);
  $('#nextMonth').style.visibility = ui.month >= ultimoMesFuturo() ? 'hidden' : 'visible';
  renderHome();
  const v = $('.view.active').id;
  if (v === 'view-list') renderList();
  if (v === 'view-analysis') renderAnalysis();
  if (v === 'view-settings') renderSettings();
  if (v === 'view-invest') renderInvest();
}

function monthStats(key) {
  const items = inMonth(key);
  const total = sum(items);
  const isCurrent = key === monthKey(new Date());
  const dim = daysInMonth(key);
  const today = new Date().getDate();
  const elapsed = isCurrent ? today : dim;
  const prevKey = shiftMonth(key, -1);
  const prevItems = inMonth(prevKey);
  // compara com o mesmo período do mês anterior
  const prevSame = isCurrent ? sum(prevItems.filter(g => +g.data.slice(8) <= today)) : sum(prevItems);
  // Previsão: só o gasto "do dia a dia" é extrapolado; fixos, parcelas e compras grandes contam uma vez.
  const vals = items.map(g => g.valor).sort((a, b) => a - b);
  const median = vals.length ? vals[Math.floor(vals.length / 2)] : 0;
  const bigLimit = Math.max(150, median * 4);
  const oneOff = sum(items.filter(g => g.fixo || g.grupo || g.valor >= bigLimit));
  const daily = total - oneOff;
  const pendingFixed = state.fixos.filter(f => tipoCat(catById(f.cat)) === 'gasto' && !state.fixosLancados[`${f.id}@${key}`]).reduce((a, f) => a + f.valor, 0);
  const projection = isCurrent && elapsed > 0 ? Math.round(oneOff + pendingFixed + daily / elapsed * dim) : total;
  const budget = orcamentoMes();
  return { items, total, isCurrent, dim, elapsed, prevSame, prevTotal: sum(prevItems), projection, budget, avg: elapsed ? total / elapsed : 0 };
}

// ───────────────────────── Contas futuras ─────────────────────────
// O que já está comprometido nos próximos meses: parcelas (e gastos com data futura)
// + lançamentos fixos de gasto que ainda vão ser lançados.
const hojeKey = () => monthKey(new Date());
function fixosPrevistos(key) {
  if (key <= hojeKey()) return [];
  return state.fixos.filter(f => tipoCat(catById(f.cat)) === 'gasto' && (!f.inicio || f.inicio <= key) && !state.fixosLancados[`${f.id}@${key}`]);
}
function previsaoMes(key) {
  const itens = inMonth(key);
  const parcelas = sum(itens);
  const fixos = Math.round(fixosPrevistos(key).reduce((s, f) => s + f.valor, 0) * 100) / 100;
  return { key, itens, parcelas, fixos, total: Math.round((parcelas + fixos) * 100) / 100 };
}
// último mês com parcela lançada (para poder navegar até ele)
function ultimoMesFuturo() {
  const hoje = hojeKey();
  let ultimo = hoje;
  for (const g of state.gastos) { const k = g.data.slice(0, 7); if (k > ultimo) ultimo = k; }
  if (state.fixos.some(f => tipoCat(catById(f.cat)) === 'gasto')) { const k6 = shiftMonth(hoje, 6); if (k6 > ultimo) ultimo = k6; }
  return ultimo;
}

// Gastos por mês: 3 meses antes, o mês escolhido e 2 depois. Meses que ainda não chegaram
// mostram o que já está previsto (parcelas + fixos), em barra clara tracejada.
function renderMeses(el, centro = ui.month, nota = null) {
  const hoje = hojeKey();
  const keys = [...Array(6)].map((_, i) => shiftMonth(centro, i - 3));
  const vals = keys.map(k => k > hoje ? previsaoMes(k).total : sum(inMonth(k)));
  const futFrom = keys.findIndex(k => k > hoje);
  const temPrevisto = keys.some((k, i) => k > hoje && vals[i]);
  if (!vals.some(v => v)) { el.innerHTML = vazio('analise', 'Sem gastos nesses meses.'); if (nota) nota.hidden = true; return keys; }
  el.innerHTML = lineChart(vals, keys.map(k => monthName(k, true)),
    keys.map((k, i) => [k > hoje ? `${monthName(k)} · a pagar (previsto)` : monthName(k), vals[i]]),
    { width: el.clientWidth || 320, valueLabels: true, highlight: keys.indexOf(ui.month) < 0 ? -1 : keys.indexOf(ui.month), futureFrom: futFrom < 0 ? null : futFrom, keys, cor: 's1' });
  if (nota) nota.hidden = !temPrevisto;
  anexarTabela(el, tabelaAlt('Gastos por mês', ['Mês', 'Gasto'], keys.map((k, i) => [monthName(k) + (k > hoje ? ' (previsto)' : ''), vals[i]])));
  $$('.hit[data-key]', el).forEach(r => r.addEventListener('click', () => { if (r.dataset.key !== ui.month) { ui.month = r.dataset.key; ui.mesesDesloc = 0; render(); } }));
  bindTips();
  return keys;
}

// Análise: mesmo gráfico, com ‹ › para voltar (ou avançar) de 6 em 6 meses
function renderMesesAnalise() {
  ui.mesesDesloc = ui.mesesDesloc || 0;
  const centro = shiftMonth(ui.month, ui.mesesDesloc);
  const keys = renderMeses($('#trendChart'), centro, $('#trendNota'));
  const ini = keys[0], fim = keys[keys.length - 1];
  const nome = k => `${MONTHS_SHORT[+k.slice(5) - 1]}/${k.slice(2, 4)}`;
  $('#trendRange').textContent = `${nome(ini)} – ${nome(fim)}`;
  $('#trendNext').disabled = fim >= ultimoMesFuturo();
  $('#trendHoje').hidden = !ui.mesesDesloc;
}

// Rosca das categorias: cada fatia na cor da categoria, ponta arredondada e o total no meio.
// Início: as 5 maiores + "Outras" (toque para abrir). Análise: as 7 maiores e, embaixo, a lista completa com orçamento.
const COR_OUTRAS = 'var(--s-outros)';
function catPizza(items, total, opt = {}) {
  const todas = byCategory(items);
  const max = todas.length === (opt.max || 5) + 1 ? todas.length : (opt.max || 5);
  const fatias = todas.slice(0, max);
  const resto = todas.slice(max);
  const pedacos = fatias.map(f => ({ ...f, cor: corCat(f.cat) }));
  if (resto.length) pedacos.push({ id: '', outras: true, cor: COR_OUTRAS, cat: { nome: `Outras ${resto.length} categoria${resto.length > 1 ? 's' : ''}` }, valor: Math.round(resto.reduce((s, c) => s + c.valor, 0) * 100) / 100 });
  const R = 60, SW = 15, C = 2 * Math.PI * R, varios = pedacos.length > 1;
  let acc = 0;
  const segs = pedacos.map(f => {
    const len = total ? f.valor / total * C : 0;
    // a ponta redonda avança SW/2 de cada lado: desconta isso + 3px de respiro entre as fatias
    const dash = varios ? Math.max(0.001, len - SW - 3) : C;
    const off = varios ? acc + SW / 2 + 1.5 : 0;
    acc += len;
    return `<circle class="hit seg" cx="80" cy="80" r="${R}" fill="none" stroke="${f.cor}" stroke-width="${SW}" stroke-linecap="${varios ? 'round' : 'butt'}" stroke-dasharray="${dash.toFixed(2)} ${(C - dash).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 80 80)" ${f.outras ? 'data-outras="1"' : `data-cat="${f.id}"`} data-tip="${escapeHtml(f.cat.nome)} · ${total ? Math.round(f.valor / total * 100) : 0}%" data-val="${f.valor}"/>`;
  }).join('');
  const resumo = pedacos.map(f => `${f.cat.nome}: ${money(f.valor)}`).join('; ');
  const svg = `<div class="chart pizza"><svg viewBox="0 0 160 160" role="img" aria-label="Gastos por categoria. Total ${money(total)}. ${escapeHtml(resumo)}">
    <circle cx="80" cy="80" r="${R}" fill="none" stroke="var(--surface-2)" stroke-width="${SW}"/>${segs}
    <text x="80" y="74" text-anchor="middle" class="pz-k">total</text><text x="80" y="96" text-anchor="middle" class="pz-v">${escapeHtml(moneyShort(total))}</text></svg></div>`;
  const linha = f => {
    const pct = total ? Math.round(f.valor / total * 100) : 0;
    return `<button class="cat-bar" data-cat="${f.id}" aria-label="${escapeHtml(f.cat.nome)}: ${money(f.valor)}, ${pct}%">
      <span class="name">${badge(f.cat, 'sm')}${escapeHtml(f.cat.nome)}</span>
      <span class="val">${moneyHtml(f.valor, { compacto: true })}<small>${pct}%</small></span></button>`;
  };
  let lista;
  if (opt.completa) {
    // Análise: todas as categorias (com orçamento), cada uma na sua cor
    const cats = todas.slice();
    for (const c of state.categorias) if (+c.orcamento > 0 && tipoCat(c) === 'gasto' && !cats.some(x => x.id === c.id)) cats.push({ cat: c, id: c.id, valor: 0 });
    const cores = Object.fromEntries(cats.map(c => [c.id, corCat(c.cat)]));
    lista = `<div class="pizza-lista">${catBars(cats, total, true, cores)}</div>`;
  } else {
    const outras = pedacos[pedacos.length - 1];
    lista = '<div class="cat-bars pizza-lista">' + fatias.map(linha).join('') +
      (resto.length ? `<button type="button" class="pz-mais" data-outras="1" aria-expanded="false"><span class="name"><span class="badge sm" style="--cc:var(--muted)">${ic('mais', 'ic-sm')}</span>Outras ${resto.length} categoria${resto.length > 1 ? 's' : ''} <span class="pz-seta">${ic('baixo', 'ic-sm')}</span></span><span class="val">${moneyHtml(outras.valor, { compacto: true })}<small>${total ? Math.round(outras.valor / total * 100) : 0}%</small></span></button>
        <div class="pz-outras" hidden>${resto.map(linha).join('')}</div>` : '') + '</div>';
  }
  return `<div class="pizza-wrap">${svg}${lista}</div>`;
}
// toque na fatia abre o Extrato da categoria; "Outras" abre a lista escondida
function bindPizza(el) {
  const abrirOutras = () => {
    const box = $('.pz-outras', el), b = $('.pz-mais', el);
    if (!box) return;
    box.hidden = !box.hidden;
    b.setAttribute('aria-expanded', String(!box.hidden));
    b.classList.toggle('aberto', !box.hidden);
  };
  $$('.pz-mais', el).forEach(b => b.onclick = abrirOutras);
  $$('.seg[data-outras]', el).forEach(s => s.addEventListener('click', abrirOutras));
  $$('.seg[data-cat]', el).forEach(s => s.addEventListener('click', () => { ui.cat = s.dataset.cat; ui.search = ''; ui.tipoFiltro = 'tudo'; go('list'); }));
}

function renderFuturo(el) {
  const hoje = hojeKey();
  const meses = [...Array(6)].map((_, i) => previsaoMes(shiftMonth(hoje, i + 1)));
  const futurasParcelas = state.gastos.filter(g => g.data.slice(0, 7) > hoje && tipoOf(g) === 'gasto');
  const temFixo = meses.some(m => m.fixos);
  if (!futurasParcelas.length && !temFixo) { el.hidden = true; return; }
  el.hidden = false;
  const restante = sum(futurasParcelas);
  const fim = futurasParcelas.reduce((m, g) => g.data > m ? g.data : m, '');
  const series = [{ name: 'Parcelas', cls: 's7', values: meses.map(m => m.parcelas) }];
  if (temFixo) series.push({ name: 'Fixos (previsto)', cls: 's4', values: meses.map(m => m.fixos) });
  el.innerHTML = `<div class="card-head"><h2>${ic('parcelas')}A pagar nos próximos meses</h2></div>
    ${restante ? `<p class="muted small" style="margin:-6px 0 10px">Faltam <b>${money(restante)}</b> em parcelas${fim ? ` · a última é em ${monthName(fim.slice(0, 7), true)}/${fim.slice(2, 4)}` : ''}.</p>` : ''}
    <div class="chart">${temFixo
      ? legendHtml(series) + multiLineChart(series, meses.map(m => monthName(m.key, true)), meses.map(m => monthName(m.key)), { width: el.clientWidth ? el.clientWidth - 40 : 320, titulo: 'A pagar nos próximos meses' })
      : lineChart(meses.map(m => m.total), meses.map(m => monthName(m.key, true)), meses.map(m => [monthName(m.key), m.total]), { width: el.clientWidth ? el.clientWidth - 40 : 320, valueLabels: true, cor: 's7' })}</div>
    <ul class="futuro">${meses.filter(m => m.total).map(m => {
      const partes = [m.itens.length ? `${m.itens.length} parcela${m.itens.length > 1 ? 's' : ''}` : '', m.fixos ? `${money(m.fixos)} em fixos` : ''].filter(Boolean).join(' · ');
      return `<li><button type="button" data-mes="${m.key}"><span><b>${monthName(m.key)}</b><small>${partes}</small></span><span class="num">${moneyHtml(m.total, { compacto: true })}${ic('dir', 'ic-sm')}</span></button></li>`;
    }).join('')}</ul>`;
  $$('[data-mes]', el).forEach(b => b.onclick = () => { ui.month = b.dataset.mes; go('home'); render(); scrollTo({ top: 0, behavior: 'smooth' }); });
  bindTips();
}

function byCategory(items) {
  const m = {};
  for (const g of items) m[g.cat] = (m[g.cat] || 0) + g.valor;
  return Object.entries(m).map(([id, v]) => ({ cat: catById(id), id, valor: Math.round(v * 100) / 100 })).sort((a, b) => b.valor - a.valor);
}

// Anel de progresso (orçamento, metas das caixinhas)
function anel(frac, cls = '', rotulo) {
  const R = 21, C = 2 * Math.PI * R, f = Math.max(0, Math.min(1, frac || 0));
  return `<span class="anel ${cls}" role="img" aria-label="${Math.round((frac || 0) * 100)}%"><svg viewBox="0 0 52 52"><circle class="trilho" cx="26" cy="26" r="${R}"/>${f > 0 ? `<circle class="prog" cx="26" cy="26" r="${R}" stroke-dasharray="${(f * C).toFixed(1)} ${C.toFixed(1)}"/>` : ''}</svg><b>${rotulo ?? Math.round((frac || 0) * 100) + '%'}</b></span>`;
}

// Mini-gráfico do hero: quanto já gastou até cada dia (e o mês passado tracejado, para comparar)
function sparkline(s, largura) {
  const W = Math.max(200, largura || 320), H = 46;
  const acumular = (key, dias, itens) => { const d = new Array(dias).fill(0); for (const g of itens) d[+g.data.slice(8) - 1] += g.valor; const a = []; d.reduce((t, v) => (a.push(t + v), t + v), 0); return a; };
  const ac = acumular(ui.month, s.dim, s.items);
  const prevKey = shiftMonth(ui.month, -1);
  const pac = acumular(prevKey, daysInMonth(prevKey), inMonth(prevKey));
  const temComp = pac.length && pac[pac.length - 1] > 0;
  const comp = ac.map((_, i) => pac[Math.min(i, pac.length - 1)] || 0);
  const ate = Math.max(1, s.isCurrent ? s.elapsed : s.dim);
  const max = Math.max(...ac.slice(0, ate), ...(temComp ? comp : []), 1);
  const x = i => 4 + i / Math.max(1, s.dim - 1) * (W - 8), y = v => H - 4 - (H - 10) * v / max;
  const pts = ac.slice(0, ate).map((v, i) => [x(i), y(v)]);
  const id = 'sp' + (++gradN);
  const caminho = p => p.length > 1 ? `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)} ${curvaSegmentos(p).join(' ')}` : '';
  const ult = pts[pts.length - 1];
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--accent);stop-opacity:.26"/><stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/></linearGradient></defs>
    ${temComp ? `<path class="sp-comp" d="${caminho(comp.map((v, i) => [x(i), y(v)]))}"/>` : ''}
    ${pts.length > 1 ? `<path d="${caminho(pts)} L${ult[0].toFixed(1)},${H} L${pts[0][0].toFixed(1)},${H} Z" style="fill:url(#${id})"/><path class="sp-ln ln desenha" pathLength="1" d="${caminho(pts)}"/>` : ''}
    <circle class="sp-dot" cx="${ult[0].toFixed(1)}" cy="${ult[1].toFixed(1)}" r="4"/></svg>`;
}

function renderHome() {
  const s = monthStats(ui.month);
  const futuro = ui.month > hojeKey();
  const nomeMes = MONTHS[+ui.month.slice(5) - 1];
  $('#heroLabel').textContent = futuro ? `A pagar em ${nomeMes}` : s.isCurrent ? 'Gasto no mês' : `Gasto em ${nomeMes}`;
  $('#stats').hidden = futuro;
  renderCartao();
  renderAvisoBackup();
  if (futuro) {
    const p = previsaoMes(ui.month);
    animarValor($('#heroTotal'), p.total);
    $('#heroSub').innerHTML = `<span>${[p.parcelas ? `${money(p.parcelas)} em parcelas` : '', p.fixos ? `${money(p.fixos)} em fixos (${fixosPrevistos(ui.month).map(f => escapeHtml(f.desc)).join(', ')})` : ''].filter(Boolean).join(' · ') || 'Nada a pagar ainda neste mês.'}</span>`;
    $('#heroBudget').innerHTML = '';
    $('#heroSpark').innerHTML = '';
    $('#homeCats').innerHTML = s.items.length ? catPizza(s.items, s.total) : vazio('parcelas', 'Sem parcelas neste mês.');
    bindCatBars($('#homeCats'));
    bindPizza($('#homeCats'));
    bindTips();
    const lista = [...allMonth(ui.month)].sort((a, b) => a.data.localeCompare(b.data));
    $('#recentList').innerHTML = lista.length ? lista.map(txRow).join('') : vazioLi('parcelas', 'Nenhuma parcela neste mês.');
    bindTx($('#recentList'));
    return;
  }
  animarValor($('#heroTotal'), s.total);
  $('#quickHint').hidden = !mostrarDica() || !!$('#quickInput').value.trim();
  // variação contra o mês passado (no mês atual, compara o mesmo período)
  if (s.prevSame > 0) {
    const pct = Math.round((s.total - s.prevSame) / s.prevSame * 100);
    $('#heroSub').innerHTML = `<span class="variacao ${pct > 0 ? 'subiu' : pct < 0 ? 'caiu' : ''}">${ic(pct > 0 ? 'saida' : 'entrada', 'ic-sm')}${Math.abs(pct)}%</span><span>vs ${s.isCurrent ? 'mesmo período de ' : ''}${monthName(shiftMonth(ui.month, -1), true)} · <span class="sensivel">${money(s.prevSame)}</span></span>`;
  } else $('#heroSub').innerHTML = `<span>${s.items.length ? `${s.items.length} gasto${s.items.length > 1 ? 's' : ''} no mês` : 'Nenhum gasto ainda neste mês.'}</span>`;
  $('#heroSpark').innerHTML = s.total ? sparkline(s, $('#heroSpark').clientWidth) : '';

  // orçamento: anel + quanto ainda pode gastar por dia
  const hb = $('#heroBudget');
  if (s.budget > 0) {
    const over = s.total > s.budget, left = Math.max(0, s.budget - s.total), daysLeft = s.dim - s.elapsed + 1;
    const txt = over ? `<strong class="estouro sensivel">Passou ${money(s.total - s.budget)}</strong>do orçamento de <span class="sensivel">${money(s.budget)}</span>`
      : s.isCurrent ? `<strong class="sensivel">Pode gastar ${money(left / daysLeft)} por dia</strong>sobram <span class="sensivel">${money(left)}</span> de ${money(s.budget)}`
      : `<strong class="sensivel">Sobraram ${money(left)}</strong>do orçamento de ${money(s.budget)}`;
    hb.innerHTML = `<div class="orc">${anel(s.total / s.budget, over ? 'estourou' : '')}<div class="orc-t">${txt}</div></div>`;
  } else if (s.items.length) {
    hb.innerHTML = `<div class="orc"><span class="anel"><svg viewBox="0 0 52 52"><circle class="trilho" cx="26" cy="26" r="21"/></svg><b>${ic('relogio', 'ic-sm')}</b></span><div class="orc-t"><strong class="sensivel">${money(s.avg)} por dia</strong>${s.isCurrent && s.elapsed >= 3 ? `no ritmo atual, o mês fecha em <span class="sensivel">${money(s.projection)}</span>` : 'em média'}</div></div>`;
  } else hb.innerHTML = '';

  // 3 mini-cards: entrou · gastou · sobrou (ou investiu)
  const bal = balanceOf(ui.month);
  const minis = [
    ['entrou', 'entrada', 'Entrou', bal.entrou, bal.entrou ? `${ofType(ui.month, 'entrada').length} entrada${ofType(ui.month, 'entrada').length === 1 ? '' : 's'}` : 'nada ainda', 'entrada'],
    ['gastou', 'saida', 'Gastou', bal.gastou, `${s.items.length} gasto${s.items.length === 1 ? '' : 's'}`, 'gasto'],
    bal.entrou > 0
      ? [bal.sobrou >= 0 ? 'sobrou' : 'faltou', bal.sobrou >= 0 ? 'ok' : 'alerta', bal.sobrou >= 0 ? 'Sobrou' : 'Faltou', Math.abs(bal.sobrou), bal.investiu > 0 ? `investiu ${moneyShort(bal.investiu)}` : 'nada investido', '']
      : ['investiu', 'investir', 'Investiu', Math.max(0, bal.investiu), 'no mês', 'invest'],
  ];
  $('#stats').innerHTML = minis.map(([cls, i, k, v, sub, tipo]) => `<button type="button" class="mini ${cls}" ${tipo ? `data-tipo="${tipo}"` : 'data-goto-mini="analysis"'} aria-label="${k}: ${money(v)}"><div class="k"><i>${ic(i)}</i>${k}</div><div class="v">${moneyHtml(v, { compacto: true, semCentavos: v >= 1000 })}</div><div class="sub">${escapeHtml(sub)}</div></button>`).join('');
  $$('#stats .mini').forEach(b => b.onclick = () => { ui.cat = ''; ui.search = ''; if (b.dataset.tipo) { ui.tipoFiltro = b.dataset.tipo; go('list'); } else go('analysis'); });

  $('#homeCats').innerHTML = s.items.length ? catPizza(s.items, s.total) : vazio('pizza', 'Seus gastos por categoria aparecem aqui.');
  bindCatBars($('#homeCats'));
  bindPizza($('#homeCats'));
  bindTips();

  const recent = [...allMonth(ui.month)].sort((a, b) => b.data.localeCompare(a.data) || b.criado - a.criado).slice(0, 5);
  $('#recentList').innerHTML = recent.length ? recent.map(txRow).join('') : vazioLi('extrato', 'Digite seu primeiro gasto na caixa lá em cima.');
  bindTx($('#recentList'));
}

function balanceOf(key) {
  const entrou = sum(ofType(key, 'entrada'));
  const gastou = sum(inMonth(key));
  const investiu = sumSigned(ofType(key, 'invest').filter(contaComoInvest));
  return { entrou, gastou, investiu, sobrou: Math.round((entrou - gastou - investiu) * 100) / 100 };
}

// Balanço do mês: quanto entrou, para onde foi (gasto / investido) e o que sobrou.
function investedTotal() { return Math.max(0, investPositions().filter(p => !p.c.reserva).reduce((a, p) => a + (p.atual ?? p.aportado), 0)); }
function renderBalance(key, el) {
  const b = balanceOf(key);
  const inv = investedTotal();
  const invLine = inv > 0 ? `<button type="button" class="inv-link" onclick="go('invest')"><span>Você tem <b>${moneyHtml(inv, { compacto: true })}</b> investido</span>${ic('dir', 'ic-sm')}</button>` : '';
  const titulo = `<h2>${ic('carteira')}Balanço do mês</h2>`;
  if (!b.entrou && !b.investiu) {
    el.innerHTML = `${titulo}<p class="muted small">Anote também o que <b>entra</b> e o que você <b>investe</b> para ver quanto sobra. Ex.: <b>recebi mesada 300</b>, <b>salário 1500</b>, <b>guardei 100 na caixinha</b>.</p>${invLine}`;
    return;
  }
  const base = Math.max(b.entrou, b.gastou + Math.max(0, b.investiu), 1);
  const pctG = b.gastou / base * 100, pctI = Math.max(0, b.investiu) / base * 100;
  const rate = b.entrou > 0 ? Math.round(Math.max(0, b.investiu) / b.entrou * 100) : null;
  const row = (sw, label, val, cls = '') => `<div class="bal-row"><span>${sw ? `<i class="sw ${sw}"></i>` : ''}${label}</span><span class="num ${cls}">${val}</span></div>`;
  el.innerHTML = `${titulo}
    <div class="bal-bar" role="img" aria-label="Gastos ${Math.round(pctG)}% e investimentos ${Math.round(pctI)}% do que entrou">
      ${pctG ? `<span class="seg-g" style="width:${pctG}%"></span>` : ''}${pctI ? `<span class="seg-i" style="width:${pctI}%"></span>` : ''}
    </div>
    ${row('', 'Entrou', moneyHtml(b.entrou, { mais: true, compacto: true }), 'in')}
    ${row('g', 'Gastou', moneyHtml(-b.gastou, { compacto: true }))}
    ${row('i', b.investiu < 0 ? 'Resgatou' : 'Investiu', moneyHtml(-b.investiu, { mais: true, compacto: true }))}
    ${b.entrou ? `<div class="bal-total">${row('', b.sobrou >= 0 ? 'Sobrou' : 'Faltou', moneyHtml(Math.abs(b.sobrou), { compacto: true }), b.sobrou >= 0 ? 'in' : 'out')}</div>` : `<p class="muted small" style="margin:8px 0 0">Anote o que entra (ex.: <b>recebi mesada 300</b>) para ver quanto sobra.</p>`}
    ${rate !== null ? `<p class="muted small" style="margin:10px 0 0">${b.sobrou < 0 ? 'Saiu mais do que entrou neste mês.' : rate > 0 ? `Você investiu <b>${rate}%</b> do que entrou.` : 'Nada investido ainda neste mês.'}</p>` : ''}${invLine}`;
}

function catBars(cats, total, withBudget, cores) {
  const max = Math.max(...cats.map(c => Math.max(c.valor, withBudget ? (+c.cat.orcamento || 0) : 0)), 1);
  return '<div class="cat-bars">' + cats.map(c => {
    const b = +c.cat.orcamento || 0;
    const over = withBudget && b > 0 && c.valor > b;
    const pct = total ? Math.round(c.valor / total * 100) : 0;
    const cor = cores ? cores[c.id] : corCat(c.cat);
    let note = '';
    if (withBudget && b > 0) note = over ? `<div class="note over">${ic('alerta', 'ic-sm')} ${money(c.valor - b)} acima do orçamento (${money(b)})</div>` : `<div class="note">${Math.round(c.valor / b * 100)}% de ${money(b)}</div>`;
    return `<button class="cat-bar" data-cat="${c.id}" aria-label="${escapeHtml(c.cat.nome)}: ${money(c.valor)}">
      <span class="name">${badge(c.cat, 'sm')}${escapeHtml(c.cat.nome)}</span>
      <span class="val">${moneyHtml(c.valor, { compacto: true })}<small>${pct}%</small></span>
      <span class="track"><span class="fill ${over ? 'over' : ''}" style="display:block;width:${c.valor / max * 100}%;background:${cor}"></span>${withBudget && b > 0 ? `<span class="mark" style="left:calc(${b / max * 100}% - 1px)"></span>` : ''}</span>
      ${note}
    </button>`;
  }).join('') + '</div>';
}
function bindCatBars(el) {
  $$('.cat-bar', el).forEach(b => b.onclick = () => { ui.cat = b.dataset.cat; ui.search = ''; ui.tipoFiltro = 'tudo'; go('list'); });
}

function amountHtml(g) {
  const t = tipoOf(g);
  if (t === 'entrada') return `<div class="amt in">${moneyHtml(g.valor, { mais: true, compacto: true })}</div>`;
  if (t === 'invest') return `<div class="amt inv">${moneyHtml(g.resgate ? -g.valor : g.valor, { compacto: true })}<span class="tag">${g.resgate ? 'resgate' : 'investido'}</span></div>`;
  return `<div class="amt">${moneyHtml(g.valor, { compacto: true })}</div>`;
}
function txRow(g, i = 0) {
  const c = catById(g.cat);
  const t = tipoOf(g);
  const kind = t === 'entrada' ? 'entrada' : t === 'invest' ? (g.resgate ? 'resgate' : 'investimento') : '';
  const meta = [relDay(g.data), g.rend ? `${c.nome} · ${rendTexto(g.rend, false)}` : g.titulo ? [g.titulo === g.desc ? c.nome : g.titulo, g.taxa != null ? taxaTexto(tipoTitulo(g.titulo), g.taxa) : ''].filter(Boolean).join(' · ') : c.nome, kind, g.metodo && METHODS[g.metodo] ? METHODS[g.metodo].nome : '', g.fixo ? 'fixo' : '', g.data > isoDate(new Date()) ? 'a pagar' : ''].filter(Boolean).join(' · ');
  return `<li class="tx" data-id="${g.id}" style="--i:${Math.min(+i || 0, 12)}"><div class="tx-bg" aria-hidden="true"><span class="b-edit">${ic('editar', 'ic-sm')}Editar</span><span class="b-del">Apagar${ic('lixo', 'ic-sm')}</span></div><div class="tx-row">${badge(c)}<div class="info"><div class="d">${escapeHtml(g.desc)}</div><div class="meta">${escapeHtml(meta)}</div></div>${amountHtml(g)}</div></li>`;
}
// Toque abre a edição. No Extrato dá para arrastar: para a esquerda apaga (com desfazer), para a direita edita.
function bindTx(el, arrastar = false) {
  $$('.tx', el).forEach(li => {
    li.onclick = () => { if (li.dataset.arrastou) return; openExpense(li.dataset.id); };
    if (arrastar) bindArrastar(li);
  });
}
function bindArrastar(li) {
  const row = $('.tx-row', li);
  let x0 = null, y0 = 0, dx = 0, ativo = false;
  row.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; x0 = e.clientX; y0 = e.clientY; dx = 0; ativo = false; });
  row.addEventListener('pointermove', e => {
    if (x0 == null) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (!ativo) {
      if (Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.5) { ativo = true; try { row.setPointerCapture(e.pointerId); } catch { /* ok */ } li.classList.add('arrastando'); }
      else { if (Math.abs(my) > 10) x0 = null; return; }
    }
    dx = mx;
    li.classList.toggle('para-esq', dx < 0); li.classList.toggle('para-dir', dx > 0);
    row.style.transition = 'none';
    row.style.transform = `translateX(${dx}px)`;
  });
  const fim = () => {
    if (x0 == null) return;
    x0 = null;
    if (!ativo) return;
    li.dataset.arrastou = '1';
    setTimeout(() => delete li.dataset.arrastou, 80);
    row.style.transition = 'transform .25s cubic-bezier(.2,.8,.2,1)';
    const lim = Math.min(110, li.clientWidth * 0.3);
    if (dx < -lim) { row.style.transform = 'translateX(-110%)'; setTimeout(() => apagarLancamento(li.dataset.id), 180); }
    else {
      row.style.transform = '';
      setTimeout(() => li.classList.remove('arrastando', 'para-esq', 'para-dir'), 250);
      if (dx > lim) openExpense(li.dataset.id);
    }
  };
  row.addEventListener('pointerup', fim);
  row.addEventListener('pointercancel', fim);
}
function apagarLancamento(id) {
  const g = state.gastos.find(x => x.id === id);
  if (!g) return;
  state.gastos = state.gastos.filter(x => x !== g);
  save(); render();
  if (navigator.vibrate) navigator.vibrate(10);
  toast(`“${g.desc}” apagado`, 'desfazer', () => { state.gastos.push(g); save(); render(); }, 'lixo');
}

// formas de pagamento no filtro do Extrato (valor "m:pix", "m:credito"… e "m:" = não informado)
const ICONE_METODO = { pix: 'pix', credito: 'cartao', debito: 'debito', dinheiro: 'dinheiro', vale: 'vale', boleto: 'boleto', '': 'info' };
const metodoOpts = () => `<optgroup label="Forma de pagamento">${[...Object.keys(METHODS), ''].map(k => `<option value="m:${k}">${k ? METHODS[k].nome : 'Não informado'}</option>`).join('')}</optgroup>`;
function renderList() {
  const sel = $('#catFilter');
  const tf = ui.tipoFiltro;
  $$('#listSeg button').forEach(b => { b.classList.toggle('sel', b.dataset.tipo === tf); b.setAttribute('aria-pressed', String(b.dataset.tipo === tf)); });
  sel.innerHTML = '<option value="">Todas categorias</option>' + (tf === 'tudo' ? catOptgroups() : `<optgroup label="${TIPOS[tf].plural}">${catsOf(tf).map(c => `<option value="${c.id}">${c.emoji} ${escapeHtml(c.nome)}</option>`).join('')}</optgroup>`) + metodoOpts();
  sel.value = ui.cat;
  if (sel.value !== ui.cat) ui.cat = '';
  sel.closest('.chip-select').classList.toggle('ativo', !!ui.cat);
  const per = ui.periodo || 'mes';
  $('#periodoFilter').value = per;
  $('#periodoFilter').closest('.chip-select').classList.toggle('ativo', per !== 'mes');
  $('#searchInput').value = ui.search;
  const q = norm(ui.search);
  // período: o mês escolhido, os últimos 3 ou 12 meses, ou tudo. Com busca no "mês escolhido", procura em todos os meses.
  let items;
  const fx = ui.filtro || {};
  if (per === 'custom') items = state.gastos.filter(g => (!fx.de || g.data >= fx.de) && (!fx.ate || g.data <= fx.ate));
  else if (per === 'tudo' || (q && per === 'mes')) items = state.gastos;
  else if (per === 'mes') items = allMonth(ui.month);
  else {
    const ini = shiftMonth(ui.month, per === '3m' ? -2 : -11);
    items = state.gastos.filter(g => { const k = g.data.slice(0, 7); return k >= ini && k <= ui.month; });
  }
  if (tf !== 'tudo') items = items.filter(g => tipoOf(g) === tf);
  if (ui.cat && ui.cat.startsWith('m:')) { const m = ui.cat.slice(2); items = items.filter(g => (g.metodo || '') === m); }
  else if (ui.cat) items = items.filter(g => g.cat === ui.cat);
  if (q) items = items.filter(g => norm(g.desc).includes(q) || norm(catById(g.cat).nome).includes(q) || norm(g.nota).includes(q) || String(g.valor).includes(q.replace(',', '.')));
  if (fx.min != null) items = items.filter(g => g.valor >= fx.min);
  if (fx.max != null) items = items.filter(g => g.valor <= fx.max);
  if (fx.tag) items = items.filter(g => tagsDe(g).some(t => t.toLowerCase() === fx.tag));
  items = [...items].sort((a, b) => b.data.localeCompare(a.data) || b.criado - a.criado);
  ui.listaAtual = items;
  const nf = filtroAtivo();
  $('#maisFiltrosT').textContent = nf ? `Filtros · ${nf}` : 'Filtros';
  $('#maisFiltros').classList.toggle('ativo', nf > 0);
  $('#exportFiltro').hidden = !items.length || (!nf && !q && !ui.cat && per === 'mes');
  if (per === 'custom' && !$('#periodoFilter').value) $('#periodoFilter').value = 'custom';
  const byT = t => items.filter(g => tipoOf(g) === t);
  const parts = [];
  if (byT('gasto').length) parts.push(`gastos ${money(sum(byT('gasto')))}`);
  if (byT('entrada').length) parts.push(`entradas +${money(sum(byT('entrada')))}`);
  if (byT('invest').length) parts.push(`investido ${money(sumSigned(byT('invest')))}`);
  const rotPer = per === 'custom' ? ` (${fx.de ? dataCurta(fx.de) : 'início'} a ${fx.ate ? dataCurta(fx.ate) : 'hoje'})` : q && per === 'mes' ? ' (todos os meses)' : '';
  $('#listTotal').textContent = items.length ? `${items.length} lançamento${items.length > 1 ? 's' : ''} · ${parts.join(' · ')}${rotPer}` : '';
  const groups = {};
  for (const g of items) (groups[g.data] || (groups[g.data] = [])).push(g);
  let n = 0;
  $('#fullList').innerHTML = items.length ? Object.entries(groups).map(([d, gs]) => {
    const dt = parseISO(d);
    const label = `${relDay(d)}${relDay(d).length < 6 ? ', ' + dt.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '') : ''}`;
    const g1 = gs.filter(g => tipoOf(g) === 'gasto'), e1 = gs.filter(g => tipoOf(g) === 'entrada');
    const head = [g1.length ? money(sum(g1)) : '', e1.length ? '+' + money(sum(e1)) : ''].filter(Boolean).join(' · ');
    return `<div class="day-group"><div class="day-head"><span>${label}</span><span class="num sensivel">${head}</span></div><ul class="tx-list">${gs.map(g => txRow(g, n++)).join('')}</ul></div>`;
  }).join('') : (q || ui.cat ? vazio('busca', 'Nada encontrado com esses filtros.') : vazio('extrato', 'Nenhum lançamento neste período.<br>Digite um gasto na tela de início.'));
  bindTx($('#fullList'), true);
}

// ── Análise
function renderAnalysis() {
  const s = monthStats(ui.month);
  renderBalance(ui.month, $('#balance'));
  renderProximos($('#proximosCard'));
  $('#retroT').textContent = `Retrospectiva de ${MONTHS[+ui.month.slice(5) - 1]}`;
  renderFuturo($('#futuroCard2'));
  const cats = byCategory(s.items);
  // categorias com orçamento mas sem gasto também aparecem
  for (const c of state.categorias) if (+c.orcamento > 0 && !cats.some(x => x.id === c.id)) cats.push({ cat: c, id: c.id, valor: 0 });
  $('#catChart').innerHTML = s.items.length ? catPizza(s.items, s.total, { max: 7, completa: true }) : vazio('pizza', 'Sem gastos neste mês.');
  bindCatBars($('#catChart'));
  bindPizza($('#catChart'));

  // Diário
  const daily = new Array(s.dim).fill(0);
  for (const g of s.items) daily[+g.data.slice(8) - 1] += g.valor;
  const dLabels = daily.map((_, i) => String(i + 1));
  // acumulado: quanto já tinha gasto no mês até cada dia (e o mesmo no mês passado, para comparar)
  const acum = []; daily.reduce((t, v) => (acum.push(t + v), t + v), 0);
  const prevKey = shiftMonth(ui.month, -1);
  const prevDia = new Array(daysInMonth(prevKey)).fill(0);
  for (const g of inMonth(prevKey)) prevDia[+g.data.slice(8) - 1] += g.valor;
  const prevAcum = []; prevDia.reduce((t, v) => (prevAcum.push(t + v), t + v), 0);
  const comparar = daily.map((_, i) => prevAcum[Math.min(i, prevAcum.length - 1)] || 0);
  const temPrev = prevAcum.length && prevAcum[prevAcum.length - 1] > 0;
  const dTips = daily.map((v, i) => [`até ${i + 1} de ${monthName(ui.month, true)}${v ? ` · ${money(v)} no dia` : ''}${temPrev ? ` · mês passado: ${money(comparar[i])}` : ''}`, acum[i]]);
  $('#dailyChart').innerHTML = s.total ? lineChart(acum, dLabels, dTips, { width: $('#dailyChart').clientWidth, limitTo: s.isCurrent ? s.elapsed : s.dim, labelEvery: 5, cor: 's1', dots: false, comparar: temPrev ? comparar : null, ref: s.budget ? { valor: s.budget, texto: `orçamento ${money(s.budget)}` } : null, titulo: `Gasto acumulado em ${monthName(ui.month)}: ${money(s.total)}` }) : vazio('analise', 'Sem gastos neste mês.');
  $('#dailyLegenda').hidden = !s.total;
  anexarTabela($('#diaDots'), s.total ? tabelaAlt(`Gastos por dia em ${monthName(ui.month)}`, ['Dia', 'No dia', 'Acumulado'], daily.map((v, i) => [String(i + 1), v, acum[i]]).slice(0, s.isCurrent ? s.elapsed : s.dim).filter(l => l[1] > 0)) : '');
  // segundo gráfico (arrastando para o lado): quanto gastou em cada dia
  const tipsDia = daily.map((v, i) => [`${i + 1} de ${monthName(ui.month, true)}`, v]);
  $('#dailyBars').innerHTML = s.total ? columnChart(daily, dLabels, tipsDia, { width: $('#dailyBars').clientWidth || $('#dailyChart').clientWidth, avg: s.avg, limitTo: s.isCurrent ? s.elapsed : s.dim, labelEvery: 5, cls: 's1', titulo: `Gasto por dia em ${monthName(ui.month)}` }) : vazio('analise', 'Sem gastos neste mês.');
  $('#dailyLegenda').innerHTML = `<span><i class="lg-ln" style="background:var(--s1)"></i>este mês</span>${temPrev ? '<span><i class="lg-ln comp"></i>mês passado</span>' : ''}${s.budget ? '<span><i class="lg-ln ref"></i>orçamento</span>' : ''}`;

  // Gastos por mês (com setas)
  renderMesesAnalise();
  const keys = [...Array(6)].map((_, i) => shiftMonth(ui.month, i - 5));

  // Entradas × saídas (6 meses)
  const bal = keys.map(balanceOf);
  const hasFlow = bal.some(b => b.entrou || b.investiu);
  $('#flowCard').hidden = !hasFlow;
  if (hasFlow) {
    // barras lado a lado: entrou / gastou / investiu em cada mês; embaixo, quanto sobrou ou faltou
    const series = [
      { name: 'Entrou', cls: 'in', values: bal.map(b => b.entrou) },
      { name: 'Gastou', cls: 'out', values: bal.map(b => b.gastou) },
      { name: 'Investiu', cls: 'inv', values: bal.map(b => Math.max(0, b.investiu)) },
    ];
    const bAtual = bal[5];
    const resumo = bAtual.entrou || bAtual.gastou || bAtual.investiu
      ? `<p class="fluxo-resumo"><b>${MONTHS[+ui.month.slice(5) - 1]}:</b> entrou ${money(bAtual.entrou)} · saiu ${money(bAtual.gastou + Math.max(0, bAtual.investiu))}${bAtual.entrou ? ` · <span class="${bAtual.sobrou >= 0 ? 'bom' : 'ruim'}">${bAtual.sobrou >= 0 ? 'sobrou' : 'faltou'} ${money(Math.abs(bAtual.sobrou))}</span>` : ''}</p>` : '';
    $('#flowChart').innerHTML = resumo + legendHtml(series) + barrasFluxo(series, keys, bal, { width: $('#flowChart').clientWidth || 320 });
    anexarTabela($('#flowChart'), tabelaAlt('Entradas e saídas por mês', ['Mês', 'Entrou', 'Gastou', 'Investiu', 'Sobrou'], keys.map((k, i) => [monthName(k), bal[i].entrou, bal[i].gastou, Math.max(0, bal[i].investiu), bal[i].sobrou])));
    $('#flowTable').innerHTML = '';
  }
  bindTips();

  // Métodos
  const mm = {};
  for (const g of s.items) { const k = g.metodo || ''; mm[k] = (mm[k] || 0) + g.valor; }
  const rows = Object.entries(mm).sort((a, b) => b[1] - a[1]);
  const maxM = rows.length ? rows[0][1] : 1;
  $('#methodTable').innerHTML = rows.length ? `<div class="cat-bars">${rows.map(([k, v]) => `<div class="cat-bar" role="button" tabindex="0" data-metodo="${k}">
      <span class="name"><span class="badge sm" style="--cc:var(--s2)">${ic(ICONE_METODO[k] || 'info', 'ic-sm')}</span>${k && METHODS[k] ? METHODS[k].nome : 'Não informado'}</span>
      <span class="val">${moneyHtml(v, { compacto: true })}<small>${Math.round(v / s.total * 100)}%</small></span>
      <span class="track"><span class="fill" style="display:block;width:${v / maxM * 100}%;background:var(--s2)"></span></span></div>`).join('')}</div>` : vazio('cartao', 'Sem gastos neste mês.');

  $$('#methodTable [data-metodo]').forEach(b => b.onclick = () => { ui.cat = 'm:' + b.dataset.metodo; ui.search = ''; ui.tipoFiltro = 'tudo'; go('list'); });

  const top = [...s.items].sort((a, b) => b.valor - a.valor).slice(0, 5);
  $('#topList').innerHTML = top.length ? top.map(txRow).join('') : vazioLi('trofeu', 'Sem gastos neste mês.');
  bindTx($('#topList'));

  $('#insights').innerHTML = insights(s, cats).map(([i, t, k]) => `<li class="${k || ''}"><span class="ins-ic">${ic(i)}</span><span>${t}</span></li>`).join('') || `<li class="muted"><span class="ins-ic">${ic('ideia')}</span><span>Adicione alguns gastos para ver o que chama atenção.</span></li>`;
}

function insights(s, cats) {
  const out = [];
  const b = balanceOf(ui.month);
  if (b.entrou > 0) {
    if (b.sobrou < 0) out.push(['alerta', `Saiu <b>${money(-b.sobrou)}</b> a mais do que entrou neste mês.`, 'ruim']);
    else if (b.investiu > 0) out.push(['investir', `Você investiu <b>${Math.round(b.investiu / b.entrou * 100)}%</b> do que entrou (${money(b.investiu)}).`, 'ouro']);
    else if (b.sobrou > 0) out.push(['ideia', `Sobraram <b>${money(b.sobrou)}</b> — que tal guardar uma parte? Digite “guardei ${Math.max(10, Math.round(b.sobrou / 2 / 10) * 10)} na caixinha”.`, 'bom']);
  }
  if (!s.items.length) return out;
  const prevCats = Object.fromEntries(byCategory(inMonth(shiftMonth(ui.month, -1))).map(c => [c.id, c.valor]));
  if (cats[0] && cats[0].valor) out.push(['trofeu', `<b>${escapeHtml(cats[0].cat.nome)}</b> é onde mais vai seu dinheiro: ${money(cats[0].valor)} (${Math.round(cats[0].valor / s.total * 100)}% do mês).`]);
  if (s.budget > 0 && s.total >= s.budget * 0.8 && s.total <= s.budget) out.push(['alvo', `Você já usou <b>${Math.round(s.total / s.budget * 100)}%</b> do orçamento do mês (${money(s.budget)}).`, '']);
  if (s.budget > 0 && s.total > s.budget) out.push(['alerta', `Passou <b>${money(s.total - s.budget)}</b> do orçamento do mês.`, 'ruim']);
  if (s.isCurrent && s.elapsed >= 3) out.push(['relogio', `No ritmo atual, o mês deve fechar em <b>${money(s.projection)}</b>${s.budget ? (s.projection > s.budget ? ` — <b>${money(s.projection - s.budget)}</b> acima do orçamento.` : `, dentro do orçamento.`) : '.'}`]);
  // maiores variações por categoria (meses fechados comparam total; mês atual compara proporcionalmente)
  const factor = s.isCurrent ? s.elapsed / s.dim : 1;
  const changes = cats.filter(c => c.valor > 0 && prevCats[c.id] > 0).map(c => ({ c, d: c.valor - prevCats[c.id] * factor, p: (c.valor - prevCats[c.id] * factor) / (prevCats[c.id] * factor) }))
    .filter(x => Math.abs(x.d) > 30 && Math.abs(x.p) > 0.25).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 2);
  for (const x of changes) out.push([x.d > 0 ? 'saida' : 'entrada', `<b>${escapeHtml(x.c.cat.nome)}</b> está ${Math.round(Math.abs(x.p) * 100)}% ${x.d > 0 ? 'acima' : 'abaixo'} do ${s.isCurrent ? 'ritmo do' : ''} mês passado.`, x.d > 0 ? '' : 'bom']);
  for (const c of cats) if (+c.cat.orcamento > 0 && c.valor > c.cat.orcamento) out.push(['alerta', `Estourou o orçamento de <b>${escapeHtml(c.cat.nome)}</b> em ${money(c.valor - c.cat.orcamento)}.`, 'ruim']);
  // gastos frequentes pequenos
  const freq = {};
  for (const g of s.items) { const k = norm(g.desc).replace(/\s*\(\d+\/\d+\)$/, ''); (freq[k] || (freq[k] = { n: 0, v: 0, d: g.desc })).n++; freq[k].v += g.valor; }
  const habit = Object.values(freq).filter(f => f.n >= 4).sort((a, b) => b.v - a.v)[0];
  if (habit) out.push(['repetir', `<b>${escapeHtml(habit.d)}</b> apareceu ${habit.n}× este mês, somando ${money(habit.v)}.`]);
  const weekend = s.items.filter(g => [0, 6].includes(parseISO(g.data).getDay()));
  if (s.items.length >= 10 && weekend.length) {
    const share = sum(weekend) / s.total;
    if (share > 0.4) out.push(['calendario', `${Math.round(share * 100)}% dos gastos foram em fins de semana.`]);
  }
  const uncategorized = s.items.filter(g => isOutros(g.cat));
  if (uncategorized.length >= 3) out.push(['etiqueta', `${uncategorized.length} gastos estão em “Outros”. Toque neles e escolha a categoria — eu aprendo para as próximas vezes.`]);
  return out;
}

// Degradê das barras: a cor da série em cima, um pouco mais transparente embaixo
const corSerie = cls => ({ in: 'var(--s-in)', out: 'var(--s-out)', inv: 'var(--s-inv)' })[cls] || `var(--${cls || 's1'})`;
function gradBarras(classes) {
  const ids = {};
  const defs = [...new Set(classes)].map(cls => {
    const id = 'gb' + (++gradN);
    ids[cls] = id;
    return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${corSerie(cls)}"/><stop offset="1" style="stop-color:${corSerie(cls)};stop-opacity:.45"/></linearGradient>`;
  }).join('');
  return { defs: `<defs>${defs}</defs>`, fill: cls => `style="fill:url(#${ids[cls]})"` };
}
// Gráfico de colunas em SVG (um tom, dados ancorados na linha de base, com tooltip).
function columnChart(values, labels, tips, opt = {}) {
  const W = Math.max(260, opt.width || 600), H = 170, padL = 4, padR = 4, padT = opt.valueLabels ? 22 : 10, padB = 22;
  const n = values.length;
  const max = Math.max(...values, opt.avg || 0, 1);
  const step = (W - padL - padR) / n;
  const bw = Math.max(2, Math.min(step - 2, opt.valueLabels ? 40 : 12));
  const y = v => padT + (H - padT - padB) * (1 - v / max);
  const gb = gradBarras([opt.cls || 's1']);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(opt.titulo || 'Gráfico de colunas')}">${gb.defs}`;
  // grade recessiva
  for (const f of [0.5, 1]) svg += `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${y(max * f)}" y2="${y(max * f)}"/>`;
  values.forEach((v, i) => {
    const cx = padL + step * i + step / 2;
    const h = H - padB - y(v);
    const dim = (opt.highlight != null && i !== opt.highlight) || (opt.limitTo != null && i >= opt.limitTo);
    const fut = opt.futureFrom != null && i >= opt.futureFrom;
    if (v > 0) {
      const r = Math.min(4, bw / 2, h);
      const x0 = cx - bw / 2, yb = H - padB, yt = y(v);
      svg += `<path class="bar ${opt.cls ? 'cor ' + opt.cls : ''} ${fut ? 'fut' : dim ? 'dim' : ''}" ${fut ? '' : gb.fill(opt.cls || 's1')} d="M${x0},${yb} V${yt + r} Q${x0},${yt} ${x0 + r},${yt} H${x0 + bw - r} Q${x0 + bw},${yt} ${x0 + bw},${yt + r} V${yb} Z"/>`;
    }
    svg += `<rect class="hit" x="${padL + step * i}" y="${padT}" width="${step}" height="${H - padT}" data-tip="${escapeHtml(tips[i][0])}" data-val="${tips[i][1]}"${opt.keys ? ` data-key="${opt.keys[i]}"` : ''} tabindex="-1"/>`;
    if (!opt.labelEvery || i === 0 || (i + 1) % opt.labelEvery === 0) svg += `<text x="${cx}" y="${H - 6}" text-anchor="middle">${escapeHtml(labels[i])}</text>`;
    if (opt.valueLabels && v > 0) svg += `<text class="lbl" x="${cx}" y="${y(v) - 6}" text-anchor="middle">${Math.round(v).toLocaleString('pt-BR')}</text>`;
  });
  if (opt.avg) svg += `<line class="avg" x1="${padL}" x2="${W - padR}" y1="${y(opt.avg)}" y2="${y(opt.avg)}"/><text x="${W - padR}" y="${Math.max(10, y(opt.avg) - 4)}" text-anchor="end">média/dia ${escapeHtml(money(opt.avg))}</text>`;
  svg += `<line class="base" x1="${padL}" x2="${W - padR}" y1="${H - padB}" y2="${H - padB}"/></svg>`;
  return svg;
}
// Gráfico de linha curva: sem grade, valores em cima, anel no ponto escolhido, mês escolhido numa pílula,
// linhas finas ligando cada ponto ao eixo e parte futura tracejada.
let gradN = 0;
// curva suave que não "passa do ponto" (monotônica): segmentos Bézier entre os pontos
function curvaSegmentos(p) {
  const n = p.length;
  if (n < 2) return [];
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const aa = m[i] / d[i], bb = m[i + 1] / d[i], s = aa * aa + bb * bb;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * aa * d[i]; m[i + 1] = t * bb * d[i]; }
  }
  const seg = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = p[i + 1][0] - p[i][0];
    seg.push(`C${(p[i][0] + dx / 3).toFixed(1)},${(p[i][1] + m[i] * dx / 3).toFixed(1)} ${(p[i + 1][0] - dx / 3).toFixed(1)},${(p[i + 1][1] - m[i + 1] * dx / 3).toFixed(1)} ${p[i + 1][0].toFixed(1)},${p[i + 1][1].toFixed(1)}`);
  }
  return seg;
}
function lineChart(values, labels, tips, opt = {}) {
  const denso = opt.dots === false; // gráfico de dias: muitos pontos, sem valores em cima
  const W = Math.max(260, opt.width || 600), H = denso ? 170 : 210;
  const padL = 8, padR = 8, padT = opt.valueLabels ? 46 : 16, padB = denso ? 24 : 34;
  const n = values.length;
  const max = Math.max(...values, ...(opt.comparar || []), opt.avg || 0, opt.ref ? opt.ref.valor : 0, 1);
  const step = (W - padL - padR) / n;
  const x = i => padL + step * i + step / 2;
  const y = v => padT + (H - padT - padB) * (1 - v / max) * 0.92 + (H - padT - padB) * 0.04;
  const cor = `var(--${opt.cor || 's1'})`;
  const ultimo = Math.min(n, opt.limitTo != null ? opt.limitTo : n);               // depois disso não desenha (dias que não chegaram)
  const fimReal = Math.min(ultimo, opt.futureFrom != null ? opt.futureFrom : n);   // depois disso é previsão (tracejado)
  const id = 'g' + (++gradN);
  const base = H - padB;
  const pts = values.slice(0, ultimo).map((v, i) => [x(i), y(v)]);
  const seg = curvaSegmentos(pts);
  const descr = opt.titulo || `Gráfico de linha: ${labels.map((l, i) => i < ultimo ? `${l} ${money(values[i])}` : '').filter(Boolean).join(', ')}`;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(descr)}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${cor};stop-opacity:.30"/><stop offset=".75" style="stop-color:${cor};stop-opacity:.04"/><stop offset="1" style="stop-color:${cor};stop-opacity:0"/></linearGradient></defs>`;
  // linhas finas do ponto até o eixo
  if (!denso) pts.forEach(([px, py], i) => { svg += `<line class="drop ${opt.highlight === i ? 'sel' : ''}" x1="${px.toFixed(1)}" x2="${px.toFixed(1)}" y1="${py.toFixed(1)}" y2="${base}"/>`; });
  if (pts.length > 1 && fimReal > 0) {
    const real = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} ${seg.slice(0, fimReal - 1).join(' ')}`;
    svg += `<path class="area" d="${real} L${pts[fimReal - 1][0].toFixed(1)},${base} L${pts[0][0].toFixed(1)},${base} Z" style="fill:url(#${id})"/>`;
    if (fimReal > 1) svg += `<path class="ln desenha" pathLength="1" d="${real}" style="stroke:${cor}"/>`;
    if (fimReal < pts.length) svg += `<path class="ln fut" d="M${pts[fimReal - 1][0].toFixed(1)},${pts[fimReal - 1][1].toFixed(1)} ${seg.slice(fimReal - 1).join(' ')}" style="stroke:${cor}"/>`;
  }
  if (opt.comparar) {
    const cp = opt.comparar.map((v, i) => [x(i), y(v)]);
    svg += `<path class="ln comp" d="M${cp[0][0].toFixed(1)},${cp[0][1].toFixed(1)} ${curvaSegmentos(cp).join(' ')}"/>`;
  }
  if (opt.ref) svg += `<line class="ref" x1="${padL}" x2="${W - padR}" y1="${y(opt.ref.valor)}" y2="${y(opt.ref.valor)}"/><text class="ref-t" x="${padL + 2}" y="${Math.max(10, y(opt.ref.valor) - 6)}" text-anchor="start">${escapeHtml(opt.ref.texto)}</text>`;
  if (opt.avg) svg += `<line class="avg" x1="${padL}" x2="${W - padR}" y1="${y(opt.avg)}" y2="${y(opt.avg)}"/><text x="${W - padR}" y="${Math.max(10, y(opt.avg) - 5)}" text-anchor="end">média/dia ${escapeHtml(money(opt.avg))}</text>`;
  values.forEach((v, i) => {
    const sel = opt.highlight === i;
    const futuro = i >= fimReal && i < ultimo;
    const cx = x(i);
    if (i < ultimo && (!denso || sel || i === ultimo - 1)) {
      const cy = pts[i][1];
      if (sel) svg += `<circle class="halo" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="12" style="fill:${cor}"/>`;
      svg += `<circle class="dot ${futuro ? 'fut' : ''} ${sel ? 'sel' : ''}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${sel ? 6 : 4.5}" style="${futuro ? `stroke:${cor}` : `fill:${cor}`}"/>`;
    }
    if (opt.valueLabels && i < ultimo) svg += `<text class="topo ${sel ? 'sel' : ''} ${futuro ? 'fut' : ''}" x="${cx.toFixed(1)}" y="22" text-anchor="middle">${v > 0 ? Math.round(v).toLocaleString('pt-BR') : '–'}</text>`;
    if (!opt.labelEvery || i === 0 || (i + 1) % opt.labelEvery === 0) {
      if (sel && !denso) svg += `<rect class="pilula" x="${(cx - 23).toFixed(1)}" y="${H - 27}" width="46" height="22" rx="11" style="fill:${cor}"/><text class="pilula-t" x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle">${escapeHtml(labels[i])}</text>`;
      else svg += `<text x="${cx.toFixed(1)}" y="${H - (denso ? 6 : 12)}" text-anchor="middle">${escapeHtml(labels[i])}</text>`;
    }
    svg += `<rect class="hit" x="${(padL + step * i).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}" data-tip="${escapeHtml(tips[i][0])}" data-val="${tips[i][1]}"${opt.keys ? ` data-key="${opt.keys[i]}"` : ''} tabindex="-1"/>`;
  });
  svg += `</svg>`;
  return svg;
}
function legendHtml(series) {
  return `<div class="legend">${series.map(s => `<span><i class="sw ${s.cls}"></i>${escapeHtml(s.name)}</span>`).join('')}</div>`;
}
// Colunas agrupadas (até 3 séries, cores fixas por série), tooltip mostra todas as séries do mês.
function groupedChart(series, labels, fullLabels, opt = {}) {
  const W = Math.max(260, opt.width || 600), H = 170, padL = 4, padR = 4, padT = 10, padB = 22;
  const n = labels.length, k = series.length;
  const max = Math.max(1, ...series.flatMap(s => s.values));
  const step = (W - padL - padR) / n;
  const gap = 2;
  const bw = Math.max(3, Math.min(18, (step - 12) / k - gap));
  const y = v => padT + (H - padT - padB) * (1 - v / max);
  const gb = gradBarras(series.map(s => s.cls));
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Entradas, gastos e investimentos por mês">${gb.defs}`;
  for (const f of [0.5, 1]) svg += `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${y(max * f)}" y2="${y(max * f)}"/>`;
  for (let i = 0; i < n; i++) {
    const cx = padL + step * i + step / 2;
    const x0 = cx - (k * bw + (k - 1) * gap) / 2;
    series.forEach((s, j) => {
      const v = s.values[i];
      if (v <= 0) return;
      const x = x0 + j * (bw + gap), yt = y(v), yb = H - padB, r = Math.min(3, bw / 2, yb - yt);
      svg += `<path class="bar ${s.cls}" ${gb.fill(s.cls)} d="M${x},${yb} V${yt + r} Q${x},${yt} ${x + r},${yt} H${x + bw - r} Q${x + bw},${yt} ${x + bw},${yt + r} V${yb} Z"/>`;
    });
    const rows = JSON.stringify(series.map(s => [s.name, s.values[i], s.cls]));
    svg += `<rect class="hit" x="${padL + step * i}" y="${padT}" width="${step}" height="${H - padT}" data-tip="${escapeHtml(fullLabels[i])}" data-rows="${escapeHtml(rows)}"/>`;
    svg += `<text x="${cx}" y="${H - 6}" text-anchor="middle">${escapeHtml(labels[i])}</text>`;
  }
  svg += `<line class="base" x1="${padL}" x2="${W - padR}" y1="${H - padB}" y2="${H - padB}"/></svg>`;
  return svg;
}
// Várias linhas curvas no mesmo gráfico (uma cor por série); o toque mostra todas as séries do mês.
function multiLineChart(series, labels, fullLabels, opt = {}) {
  const W = Math.max(260, opt.width || 600), H = 190, padL = 8, padR = 8, padT = 14, padB = 34;
  const n = labels.length;
  const max = Math.max(1, ...series.flatMap(s => s.values));
  const step = (W - padL - padR) / n;
  const x = i => padL + step * i + step / 2;
  const y = v => padT + (H - padT - padB) * (1 - v / max) * 0.92 + (H - padT - padB) * 0.04;
  const base = H - padB;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(opt.titulo || 'Gráfico de linhas')}">`;
  for (let i = 0; i < n; i++) svg += `<line class="drop ${opt.highlight === i ? 'sel' : ''}" x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="${padT}" y2="${base}"/>`;
  for (const s of series) {
    const pts = s.values.map((v, i) => [x(i), y(v)]);
    if (pts.length > 1) svg += `<path class="ln desenha" pathLength="1" d="M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} ${curvaSegmentos(pts).join(' ')}" style="stroke:var(--${s.cls})"/>`;
    pts.forEach(([px, py], i) => { svg += `<circle class="dot ${opt.highlight === i ? 'sel' : ''}" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${opt.highlight === i ? 5 : 3.5}" style="fill:var(--${s.cls})"/>`; });
  }
  for (let i = 0; i < n; i++) {
    const cx = x(i), sel = opt.highlight === i;
    if (sel) svg += `<rect class="pilula" x="${(cx - 23).toFixed(1)}" y="${H - 27}" width="46" height="22" rx="11" style="fill:var(--accent)"/><text class="pilula-t" x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle">${escapeHtml(labels[i])}</text>`;
    else svg += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle">${escapeHtml(labels[i])}</text>`;
    const rows = JSON.stringify(series.map(s => [s.name, s.values[i], s.cls]));
    svg += `<rect class="hit" x="${(padL + step * i).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}" data-tip="${escapeHtml(fullLabels[i])}" data-rows="${escapeHtml(rows)}"/>`;
  }
  return svg + '</svg>';
}
// Barras agrupadas por mês, no estilo novo: cantos redondos, sem grade, mês atual em destaque (os outros
// mais apagados), nome do mês atual numa pílula e, embaixo de cada mês, quanto sobrou (+) ou faltou (−).
function barrasFluxo(series, keys, bal, opt = {}) {
  const W = Math.max(260, opt.width || 600), H = 220, padL = 4, padR = 4, padT = 10, padB = 52;
  const n = keys.length, k = series.length;
  const max = Math.max(1, ...series.flatMap(s => s.values));
  const step = (W - padL - padR) / n, gap = 3;
  const bw = Math.max(5, Math.min(16, (step - 14) / k - gap));
  const base = H - padB;
  const y = v => padT + (base - padT) * (1 - v / max);
  const atual = keys.indexOf(ui.month);
  const gb = gradBarras(series.map(s => s.cls));
  const resumo = keys.map((k, i) => `${monthName(k)}: ${series.map(s => `${s.name.toLowerCase()} ${money(s.values[i])}`).join(', ')}`).join('; ');
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Entradas, gastos e investimentos por mês. ${escapeHtml(resumo)}">${gb.defs}`;
  for (let i = 0; i < n; i++) {
    const cx = padL + step * i + step / 2;
    const x0 = cx - (k * bw + (k - 1) * gap) / 2;
    const apagado = atual >= 0 && i !== atual;
    series.forEach((s, j) => {
      const v = s.values[i];
      if (v <= 0) return;
      const x = x0 + j * (bw + gap), yt = y(v), r = Math.min(bw / 2, base - yt);
      svg += `<path class="bar cor ${s.cls} ${apagado ? 'apagado' : ''}" ${gb.fill(s.cls)} d="M${x},${base} V${yt + r} Q${x},${yt} ${x + r},${yt} H${x + bw - r} Q${x + bw},${yt} ${x + bw},${yt + r} V${base} Z"/>`;
    });
    // nome do mês (o atual numa pílula) e sobrou/faltou embaixo
    if (i === atual) svg += `<rect class="pilula" x="${(cx - 23).toFixed(1)}" y="${base + 6}" width="46" height="22" rx="11" style="fill:var(--accent)"/><text class="pilula-t" x="${cx.toFixed(1)}" y="${base + 21}" text-anchor="middle">${escapeHtml(monthName(keys[i], true))}</text>`;
    else svg += `<text x="${cx.toFixed(1)}" y="${base + 21}" text-anchor="middle">${escapeHtml(monthName(keys[i], true))}</text>`;
    const b = bal[i];
    if (b.entrou) svg += `<text class="saldo-mes ${b.sobrou >= 0 ? 'bom' : 'ruim'}" x="${cx.toFixed(1)}" y="${base + 44}" text-anchor="middle">${b.sobrou >= 0 ? '+' : '−'}${Math.round(Math.abs(b.sobrou)).toLocaleString('pt-BR')}</text>`;
    const rows = JSON.stringify([...series.map(s => [s.name, s.values[i], s.cls]), ...(b.entrou ? [[b.sobrou >= 0 ? 'Sobrou' : 'Faltou', Math.abs(b.sobrou), b.sobrou >= 0 ? 'bom' : 'ruim']] : [])]);
    svg += `<rect class="hit" x="${(padL + step * i).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}" data-tip="${escapeHtml(monthName(keys[i]))}" data-rows="${escapeHtml(rows)}"/>`;
  }
  svg += `<line class="base" x1="${padL}" x2="${W - padR}" y1="${base}" y2="${base}"/></svg>`;
  return svg;
}
function bindTips() {
  const tip = $('#tooltip');
  $$('.chart .hit').forEach(r => {
    const show = e => {
      if (r.dataset.rows) {
        tip.innerHTML = `<span class="tt-h">${escapeHtml(r.dataset.tip)}</span>` + JSON.parse(r.dataset.rows).map(([name, v, cls]) => `<span class="tt-row"><i class="key ${cls}"></i><b>${money(v)}</b> ${escapeHtml(name)}</span>`).join('');
      } else tip.innerHTML = `<b>${money(+r.dataset.val)}</b>${escapeHtml(r.dataset.tip)}`;
      const box = r.getBoundingClientRect();
      tip.hidden = false;
      const half = tip.offsetWidth / 2 + 8;
      tip.style.left = Math.max(half, Math.min(innerWidth - half, box.left + box.width / 2)) + 'px';
      tip.style.top = (r.closest('svg').getBoundingClientRect().top + 8) + 'px';
    };
    r.addEventListener('pointerenter', show);
    r.addEventListener('pointerdown', show);
    r.addEventListener('pointerleave', () => tip.hidden = true);
  });
}
let resizeT; addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if ($('#view-analysis').classList.contains('active')) renderAnalysis(); if ($('#view-invest').classList.contains('active')) renderInvest(); }, 150); });
document.addEventListener('scroll', () => { $('#tooltip').hidden = true; }, { passive: true });

// ── Tesouro Direto
// rates.json é gerado pelo robô (scripts/tesouro.py) a cada publicação / 2h em dias úteis.
// A tela abre na hora com a última taxa guardada; a busca na internet roda depois, em segundo plano,
// com limite de 8 s. Sem internet, os rendimentos usam a última taxa guardada.
let TESOURO = null;
try { TESOURO = JSON.parse(localStorage.getItem('gastos.rates')); if (TESOURO && !Array.isArray(TESOURO.titulos)) TESOURO = null; } catch { TESOURO = null; }
const taxas = { buscando: false, falhou: false, ultima: 0, voltouInternet: false };
async function loadRates(forcar = false) {
  if (taxas.buscando || (!forcar && Date.now() - taxas.ultima < 5 * 60000)) return;
  taxas.buscando = true; taxas.ultima = Date.now();
  marcarTaxas();
  let ok = false;
  try {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const limite = setTimeout(() => ctrl && ctrl.abort(), 8000);
    const r = await fetch('rates.json', { cache: 'no-cache', signal: ctrl ? ctrl.signal : undefined });
    clearTimeout(limite);
    if (r.ok) {
      const j = await r.json();
      if (j && Array.isArray(j.titulos)) { TESOURO = j; ok = true; try { localStorage.setItem('gastos.rates', JSON.stringify(j)); } catch { /* cheio */ } }
    }
  } catch { /* offline ou demorou: fica com a última taxa guardada */ }
  taxas.buscando = false;
  taxas.falhou = !ok || (typeof navigator !== 'undefined' && navigator.onLine === false);
  taxas.voltouInternet = false;
  marcarTaxas();
  if ($('#view-invest').classList.contains('active')) renderInvest();
}
// brilho (skeleton) só nos valores que dependem de taxa, e só quando ainda não há taxa ou a internet acabou de voltar
function marcarTaxas() {
  const v = $('#view-invest');
  if (v) v.classList.toggle('atualizando', taxas.buscando && (!TESOURO || taxas.voltouInternet));
  renderTaxasTag();
}
// Etiqueta discreta: "taxas de hoje 14:02" · "offline · taxas de ontem"
function renderTaxasTag() {
  const el = $('#taxasTag');
  if (!el) return;
  const off = (typeof navigator !== 'undefined' && navigator.onLine === false) || (taxas.falhou && !taxas.buscando);
  if (!TESOURO) {
    el.className = 'taxas-tag ' + (taxas.buscando ? 'buscando' : 'off');
    el.innerHTML = `<i class="pt"></i>${taxas.buscando ? 'buscando taxas…' : off ? 'offline · sem taxas ainda' : 'sem taxas ainda'}`;
    return;
  }
  let quando = new Date(TESOURO.buscado || '');
  if (isNaN(quando)) quando = /^\d{4}-\d{2}-\d{2}/.test(TESOURO.atualizado || '') ? parseISO(TESOURO.atualizado.slice(0, 10)) : new Date(0);
  const dias = Math.round((parseISO(isoDate(new Date())) - parseISO(isoDate(quando))) / 864e5);
  const hora = quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const txt = dias <= 0 ? `taxas de hoje ${hora}` : dias === 1 ? 'taxas de ontem' : `taxas de ${quando.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
  el.className = 'taxas-tag' + (off ? ' off' : '') + (taxas.buscando ? ' buscando' : '');
  el.innerHTML = `<i class="pt"></i>${off ? 'offline · ' : ''}${txt}`;
  el.title = `CDI, Selic, IPCA e Tesouro Direto${TESOURO.fonte ? ' · ' + TESOURO.fonte : ''}`;
}
// Quanto os investimentos renderam neste mês (estimado com a taxa de hoje; o Tesouro fica de fora)
function rendimentoDoMes(posicoes) {
  const ini = parseISO(hojeKey() + '-01'), hoje = new Date();
  let r = 0;
  for (const p of posicoes) {
    if (p.titulos || p.atual == null) continue;
    if (p.impostos && p.impostos.lotes) {
      for (const l of p.impostos.lotes) {
        if (l.rate == null) continue;
        const de = parseISO(l.data) > ini ? parseISO(l.data) : ini;
        r += l.valor - l.valor / Math.pow(1 + l.rate / 100, diasUteis(de, hoje) / 252);
      }
    } else if (p.rend) {
      const taxa = annualRate(p.rend);
      if (taxa == null) continue;
      const de = p.saldo && parseISO(p.saldo.data) > ini ? parseISO(p.saldo.data) : ini;
      r += p.atual - p.atual / Math.pow(1 + taxa / 100, diasUteis(de, hoje) / 252);
    }
  }
  return Math.max(0, Math.round(r * 100) / 100);
}
const TES_TIPOS = {
  selic: { nome: 'Tesouro Selic', sobre: 'Rende a Selic, quase sem oscilar. Bom para reserva de emergência.' },
  prefixado: { nome: 'Prefixado', sobre: 'Taxa fixa: você já sabe quanto recebe no vencimento. Se vender antes, o valor pode variar.' },
  'prefixado-semestral': { nome: 'Prefixado com juros semestrais', sobre: 'Taxa fixa, pagando juros a cada 6 meses.' },
  ipca: { nome: 'IPCA+', sobre: 'Inflação + uma taxa fixa. Protege seu dinheiro da alta dos preços; ideal para longo prazo.' },
  'ipca-semestral': { nome: 'IPCA+ com juros semestrais', sobre: 'Inflação + taxa, pagando juros a cada 6 meses.' },
  renda: { nome: 'Renda+ (aposentadoria)', sobre: 'Junta dinheiro até o ano do título e depois paga uma renda mensal por 20 anos, corrigida pela inflação.' },
  educa: { nome: 'Educa+ (estudos)', sobre: 'Junta dinheiro até o ano do título e depois paga mensalmente por 5 anos, para faculdade/cursos.' },
  igpm: { nome: 'IGP-M+', sobre: 'Corrigido pelo IGP-M + taxa.' },
  outro: { nome: 'Outros', sobre: '' },
};
const pctFmt = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
function taxaTexto(tipo, taxa) {
  if (taxa == null || isNaN(taxa)) return '';
  if (tipo === 'selic') return `Selic + ${pctFmt(taxa)}%`;
  if (['ipca', 'ipca-semestral', 'renda', 'educa'].includes(tipo)) return `IPCA + ${pctFmt(taxa)}%`;
  if (tipo === 'igpm') return `IGP-M + ${pctFmt(taxa)}%`;
  return `${pctFmt(taxa)}% ao ano`;
}
function tipoTitulo(nome) {
  const n = norm(nome);
  if (/renda/.test(n)) return 'renda';
  if (/educa/.test(n)) return 'educa';
  if (/igp/.test(n)) return 'igpm';
  if (/selic/.test(n)) return 'selic';
  if (/ipca/.test(n)) return /semestr/.test(n) ? 'ipca-semestral' : 'ipca';
  if (/pre(fixado)?\b/.test(n)) return /semestr/.test(n) ? 'prefixado-semestral' : 'prefixado';
  return null;
}
const isTesouroCat = id => id === 'tesouro' || /tesouro/.test(norm(catById(id).nome));
const tesouroByName = nome => TESOURO && TESOURO.titulos.find(t => norm(t.nome) === norm(nome || ''));
const titulosAVenda = () => TESOURO ? TESOURO.titulos.filter(t => t.aVenda) : [];
// "tesouro prefixado 2031", "ipca 2035", "renda+ 2065", "selic"
function matchTitulo(text) {
  if (!TESOURO) return null;
  const kind = tipoTitulo(text);
  if (!kind) return null;
  const year = (norm(text).match(/\b(20\d\d)\b/) || [])[1];
  const pool = TESOURO.titulos.filter(t => t.tipo === kind);
  const venda = pool.filter(t => t.aVenda);
  if (year) return pool.find(t => t.nome.includes(year)) || null;
  return venda[0] || pool[0] || null;
}
// Preço de um título = pagamentos futuros descontados pela taxa: (1 + taxa)^(−dias úteis/252).
// Com a taxa e a data da compra, reconstruímos o preço pago (e a quantidade de títulos);
// o valor de hoje é quantidade × preço oficial de venda de hoje (marcação a mercado).
// Dias úteis (calendário dos bancos/B3): sem sábados, domingos e feriados nacionais.
function pascoa(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mes - 1, dia);
}
const _feriados = {};
function feriados(y) {
  if (_feriados[y]) return _feriados[y];
  const fixos = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '12-25'].concat(y >= 2024 ? ['11-20'] : []);
  const p = pascoa(y), out = fixos.map(md => parseISO(`${y}-${md}`));
  for (const n of [-48, -47, -2, 60]) out.push(new Date(y, p.getMonth(), p.getDate() + n));   // Carnaval (seg e ter), Sexta-feira Santa, Corpus Christi
  return (_feriados[y] = out.filter(d => d.getDay() % 6));   // só os que caem em dia de semana
}
// Quantos dias úteis de a (inclusive) até b (exclusive): dinheiro que entrou na segunda e é olhado na quarta rendeu 2 dias.
function diasUteis(a, b) {
  const d0 = new Date(a.getFullYear(), a.getMonth(), a.getDate()), d1 = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  if (d1 <= d0) return 0;
  const total = Math.round((d1 - d0) / 864e5), semanas = Math.floor(total / 7);
  let n = semanas * 5;
  for (let i = semanas * 7; i < total; i++) { const wd = (d0.getDay() + i) % 7; if (wd % 6) n++; }
  for (let y = d0.getFullYear(); y <= d1.getFullYear(); y++) for (const f of feriados(y)) if (f >= d0 && f < d1) n--;
  return n;
}
const duEntre = (a, b) => diasUteis(a, b);
function tesFlows(t) {
  const v = parseISO(t.vencimento), out = [], tp = t.tipo;
  if (tp === 'prefixado-semestral' || tp === 'ipca-semestral' || tp === 'igpm') {
    const c = tp === 'prefixado-semestral' ? Math.sqrt(1.10) - 1 : Math.sqrt(1.06) - 1;   // 10% a.a. ou 6% a.a., pagos a cada 6 meses
    for (let k = 0; k < 120; k++) out.push({ d: new Date(v.getFullYear(), v.getMonth() - 6 * k, v.getDate()), a: c + (k === 0 ? 1 : 0), cupom: c });
  } else if (tp === 'renda' || tp === 'educa') {
    const n = tp === 'renda' ? 240 : 60, y0 = v.getFullYear() - (tp === 'renda' ? 19 : 4);   // renda mensal por 20 / 5 anos
    for (let k = 0; k < n; k++) out.push({ d: new Date(y0, k, 15), a: 1 / n, cupom: 1 / n });
  } else out.push({ d: v, a: 1 });
  return out;
}
const priceFactor = (fl, taxa, from) => fl.reduce((s, f) => f.d > from ? s + f.a * Math.pow(1 + taxa / 100, -duEntre(from, f.d) / 252) : s, 0);
function indexGrowth(tipo, from, to) {          // quanto o valor nominal corrigiu entre as datas
  const m = mercado(), anos = Math.max(0, (to - from) / 864e5) / 365;
  if (tipo.startsWith('prefixado')) return 1;
  if (tipo === 'selic') return m.selicOver != null ? Math.pow(1 + m.selicOver / 100, anos) : null;
  return m.ipca != null ? Math.pow(1 + m.ipca / 100, anos) : null;   // IPCA+, Renda+, Educa+, IGP-M (aprox. pelo IPCA)
}
function puNaData(t, data, taxa) {
  if (!t || !t.puVenda || t.taxaVenda == null || taxa == null || isNaN(taxa)) return null;
  const now = new Date(), d = parseISO(data), fl = tesFlows(t);
  const g = indexGrowth(t.tipo, d, now), ph = priceFactor(fl, t.taxaVenda, now), pc = priceFactor(fl, taxa, d);
  return g && ph && pc ? t.puVenda / g * pc / ph : null;
}
function cuponsDesde(t, data) {                 // juros/renda já pagos entre a compra e hoje, por título
  if (!t || !t.puVenda || t.taxaVenda == null) return 0;
  const now = new Date(), d = parseISO(data), fl = tesFlows(t), ph = priceFactor(fl, t.taxaVenda, now);
  if (!ph) return 0;
  const nominalHoje = t.puVenda / ph;
  return fl.filter(f => f.cupom && f.d > d && f.d <= now).reduce((s, f) => s + f.cupom, 0) * nominalHoje;
}
// quantos títulos um lançamento representa
const cotasFmt = q => `${q.toLocaleString('pt-BR', { maximumFractionDigits: q < 10 ? 2 : 1 })} ${Math.abs(q - 1) < 0.005 ? 'cota' : 'cotas'}`;
function qtdOf(g, t) {
  if (g.cotas) return g.cotas;                                      // cotas informadas
  if (g.pu) return g.valor / g.pu;                                  // preço pago informado
  if (g.qtd) return g.qtd;                                          // comprado hoje, preço oficial do dia
  const taxa = g.resgate ? (t && t.taxaVenda) : g.taxa;
  const pu = puNaData(t, g.data, taxa);
  return pu ? g.valor / pu : null;
}

// Posição por título dentro do Tesouro. Se toda compra/venda guardou a quantidade
// (valor ÷ preço do dia), o valor de hoje é estimado pelo preço de venda atual.
function tesouroHoldings(items) {
  const m = {};
  for (const g of items) {
    const k = g.titulo || 'Título não informado';
    const h = m[k] || (m[k] = { nome: k, aportado: 0, qtd: 0, qtdOk: true, tw: 0, w: 0, cupons: 0, semTaxa: null });
    const t = tesouroByName(g.titulo);
    h.aportado += signed(g);
    const q = qtdOf(g, t);
    if (q == null) { h.qtdOk = false; if (!g.resgate && g.taxa == null && !g.pu && !h.semTaxa) h.semTaxa = g.id; }
    else { h.qtd += g.resgate ? -q : q; if (!g.resgate) h.cupons += q * cuponsDesde(t, g.data); }
    if (!g.resgate && g.taxa != null) { h.tw += g.taxa * g.valor; h.w += g.valor; }
  }
  return Object.values(m).map(h => {
    const t = tesouroByName(h.nome);
    const estimado = h.qtdOk && t && t.puVenda ? Math.round((Math.max(0, h.qtd) * t.puVenda + h.cupons) * 100) / 100 : null;
    return { ...h, aportado: Math.round(h.aportado * 100) / 100, taxa: h.w ? h.tw / h.w : null, tipo: (t && t.tipo) || tipoTitulo(h.nome), t, estimado };
  }).filter(h => h.qtdOk ? (h.estimado != null ? h.estimado >= 0.01 : h.qtd > 1e-6) : h.aportado > 0.004);
}
const holdingValue = h => Math.max(0, h.estimado ?? h.aportado);

// ── Rentabilidade dos investimentos (exceto Tesouro, que usa o preço oficial)
const REND_TIPOS = {
  cdi: { nome: '% do CDI', curto: 'do CDI', pct: 100, label: 'Quantos % do CDI?', ex: 'Caixinha e CDB costumam render 100% a 120% do CDI' },
  selic: { nome: '% da Selic', curto: 'da Selic', pct: 100, label: 'Quantos % da Selic?', ex: '' },
  pre: { nome: 'Prefixado (% ao ano)', curto: 'ao ano', pct: 12, label: 'Taxa ao ano (%)', ex: 'Ex.: CDB prefixado de 13% ao ano' },
  ipca: { nome: 'IPCA + %', curto: '', pct: 6, label: 'IPCA + quantos %?', ex: 'Ex.: CDB IPCA + 6%' },
  poupanca: { nome: 'Poupança', curto: '', pct: 100, label: '', ex: 'Rende 0,5% ao mês + TR quando a Selic está acima de 8,5%; senão, 70% da Selic' },
  nenhum: { nome: 'Não calcular (ações, cripto…)', curto: '', pct: 0, label: '', ex: 'Renda variável: use Saldo para informar quanto tem' },
};
const DEFAULT_REND = { caixinha: { ind: 'cdi', pct: 100 }, reserva: { ind: 'poupanca', pct: 100, isento: true } };
function catRend(catId) {
  const r = (state.rend && state.rend[catId]) || DEFAULT_REND[catId];
  return r ? { isento: false, ...r } : { ind: 'nenhum', pct: 0 };
}
function mercado() {
  const m = TESOURO || {};
  const selic = m.selic ? m.selic.valor : null;
  const selicOver = m.selicOver ? m.selicOver.valor : selic != null ? selic - 0.1 : null;
  const cdi = m.cdi ? m.cdi.valor : selicOver;
  return { selic, selicOver, cdi, ipca: m.ipca12m ? m.ipca12m.valor : null };
}
// taxa anual (%) que o investimento rende hoje; null = não dá para calcular
function annualRate(r) {
  if (!r) return null;
  const m = mercado();
  switch (r.ind) {
    case 'cdi': return m.cdi != null ? m.cdi * r.pct / 100 : null;
    case 'selic': return m.selicOver != null ? m.selicOver * r.pct / 100 : null;
    case 'pre': return r.pct;
    case 'ipca': return m.ipca != null ? ((1 + m.ipca / 100) * (1 + r.pct / 100) - 1) * 100 : null;
    case 'poupanca': return m.selic == null ? null : m.selic > 8.5 ? (Math.pow(1.005, 12) - 1) * 100 : m.selic * 0.7;
    default: return null;
  }
}
function rendTexto(r, comTaxa = true) {
  if (!r || r.ind === 'nenhum') return '';
  const t = annualRate(r);
  const base = r.ind === 'cdi' || r.ind === 'selic' ? `${pctFmt(r.pct).replace(/,00$/, '')}% ${REND_TIPOS[r.ind].curto}`
    : r.ind === 'pre' ? `${pctFmt(r.pct)}% ao ano` : r.ind === 'ipca' ? `IPCA + ${pctFmt(r.pct)}%` : 'Poupança';
  return base + (comTaxa && t != null && r.ind !== 'pre' ? ` (≈ ${pctFmt(Math.round(t * 100) / 100)}% ao ano)` : '');
}
const daysSince = iso => Math.max(0, Math.round((Date.now() - parseISO(iso).getTime()) / 864e5));
// Rende por dia útil (taxa ao ano em base 252), igual ao CDI/Selic dos bancos
const grow = (iso, rate) => rate == null ? 1 : Math.pow(1 + rate / 100, diasUteis(parseISO(iso), new Date()) / 252);
// IR regressivo sobre o lucro (CDB, caixinha…): até 180 dias 22,5%; até 360, 20%; até 720, 17,5%; depois 15%
const aliquotaIR = d => d <= 180 ? 0.225 : d <= 360 ? 0.20 : d <= 720 ? 0.175 : 0.15;
const isentoIR = (r, c) => !!(r && (r.isento || r.ind === 'poupanca')) || /\b(lci|lca|poupanca)\b/.test(norm(c.nome));
// IOF sobre o rendimento de quem tira antes de 30 dias (tabela regressiva da Receita: dia 1 = 96% … dia 30 = 0%)
const TABELA_IOF = [96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16, 13, 10, 6, 3, 0];
const aliquotaIOF = d => d >= 30 ? 0 : TABELA_IOF[Math.max(0, d - 1)] / 100;
const diasEntre = (a, b) => Math.max(0, Math.round((parseISO(b) - parseISO(a)) / 864e5));
const fatorEntre = (a, b, rate) => rate == null ? 1 : Math.pow(1 + rate / 100, diasUteis(parseISO(a), parseISO(b)) / 252);
// Cada depósito é um "lote" com o seu próprio relógio (IOF e IR contam a partir dele).
// Um resgate tira primeiro dos depósitos mais antigos; os que sobram continuam com o tempo que já tinham.
function lotesRenda(flows, rateOf, isento) {
  const ord = [...flows].sort((a, b) => a.data.localeCompare(b.data) || (a.criado || 0) - (b.criado || 0));
  const lotes = [];
  for (const g of ord) {
    if (!g.resgate) { lotes.push({ data: g.data, principal: g.valor, rate: rateOf(g) }); continue; }
    let resta = g.valor;
    for (const l of lotes) {
      if (resta <= 0.001) break;
      if (l.principal <= 0.001) continue;
      const f = fatorEntre(l.data, g.data, l.rate);
      const tira = Math.min(resta, l.principal * f);
      l.principal -= tira / f;
      resta -= tira;
    }
  }
  const hoje = isoDate(new Date());
  let bruto = 0, principal = 0, iof = 0, ir = 0, emIOF = 0;
  const vivos = [];
  for (const l of lotes) {
    if (l.principal <= 0.005) continue;
    const v = l.principal * fatorEntre(l.data, hoje, l.rate);
    const ganho = Math.max(0, v - l.principal), d = daysSince(l.data);
    const i = isento ? 0 : ganho * aliquotaIOF(d);
    const r = isento ? 0 : (ganho - i) * aliquotaIR(d);
    bruto += v; principal += l.principal; iof += i; ir += r;
    if (i > 0) emIOF += v;
    vivos.push({ ...l, valor: v, dias: d, aliqIR: isento ? 0 : aliquotaIR(d) });
  }
  const r2 = x => Math.round(x * 100) / 100;
  return { bruto: r2(bruto), principal: r2(principal), iof: r2(iof), ir: r2(ir), liquido: r2(bruto - iof - ir), emIOF: r2(emIOF), lotes: vivos };
}
// Texto da faixa do IR de acordo com quantos dias o dinheiro está aplicado
const faixaIR = d => d <= 180 ? '22,5% (até 6 meses)' : d <= 360 ? '20% (6 meses a 1 ano)' : d <= 720 ? '17,5% (1 a 2 anos)' : '15% (mais de 2 anos)';

// ── Investimentos
// Patrimônio por destino: aportado (aportes − resgates) e, se você informou, o saldo atual
// (saldo informado + movimentações depois dele) → rendimento.
function investPositions() {
  const all = state.gastos.filter(g => tipoOf(g) === 'invest');
  const out = [];
  for (const c of sortedCats('invest')) {
    const items = all.filter(g => g.cat === c.id);
    const saldo = state.saldos && state.saldos[c.id];
    if (!items.length && !saldo && !c.caixinha && !c.reserva) continue;
    const aportado = sumSigned(items);
    let atual = saldo ? Math.round((saldo.valor + sumSigned(items.filter(g => g.criado > saldo.ts))) * 100) / 100 : null;
    let titulos = null, estimado = false, liquido = null, rend = null, impostos = null;
    if (!isTesouroCat(c.id)) {
      // Estima o valor de hoje: cada aporte/resgate rende desde a sua data (taxa de hoje).
      rend = catRend(c.id);
      const flows = saldo ? items.filter(g => g.criado > saldo.ts) : items;
      const rateOf = g => annualRate(g.rend || rend);
      if (!saldo && flows.some(g => rateOf(g) != null)) {
        impostos = lotesRenda(flows, rateOf, isentoIR(rend, c));
        atual = impostos.bruto; estimado = true;
        if (impostos.iof + impostos.ir > 0.004) liquido = impostos.liquido;
      } else if ((saldo && annualRate(rend) != null) || flows.some(g => rateOf(g) != null)) {
        let v = saldo ? saldo.valor * grow(saldo.data, annualRate(rend)) : 0, gross = 0, ir = 0;
        for (const g of flows) {
          const f = grow(g.data, rateOf(g));
          v += signed(g) * f;
          if (!g.resgate) { gross += g.valor * f; ir += g.valor * (f - 1) * aliquotaIR(daysSince(g.data)); }
        }
        atual = Math.round(v * 100) / 100; estimado = true;
        if (!isentoIR(rend, c) && gross > 0 && !saldo) liquido = Math.round((v - ir * Math.max(0, v) / gross) * 100) / 100;
      }
    }
    if (isTesouroCat(c.id)) {
      titulos = tesouroHoldings(items);
      if (!saldo && titulos.length && titulos.every(h => h.estimado != null)) {
        atual = Math.round(titulos.reduce((a, h) => a + h.estimado, 0) * 100) / 100; estimado = true;
      }
    }
    out.push({ c, aportado, atual, saldo, n: items.length, titulos, estimado, liquido, rend, impostos });
  }
  return out;
}
function renderInvest() {
  const pos = investPositions();
  const posInv = pos.filter(p => !p.c.reserva);
  const total = posInv.reduce((a, p) => a + (p.atual ?? p.aportado), 0);
  const aportado = posInv.reduce((a, p) => a + p.aportado, 0);
  const comSaldo = posInv.filter(p => p.atual != null);
  const reservaPos = pos.find(p => p.c.reserva);
  const guardadoFatura = reservaPos ? Math.max(0, reservaPos.atual ?? reservaPos.aportado) : 0;
  const rend = comSaldo.reduce((a, p) => a + p.atual - p.aportado, 0);
  const baseRend = comSaldo.reduce((a, p) => a + p.aportado, 0);
  animarValor($('#invTotal'), Math.max(0, total));
  const rMes = rendimentoDoMes(posInv);
  $('#invSub').innerHTML = !pos.length ? '<span>Nenhum investimento ainda.</span>' : comSaldo.length
    ? `<span class="sensivel">${money(aportado)} aplicados</span><span class="variacao ${rend >= 0 ? 'caiu' : 'subiu'} dep-taxa">${ic(rend >= 0 ? 'saida' : 'entrada', 'ic-sm')}${rend >= 0 ? '+' : '−'}<span class="sensivel">${money(Math.abs(rend))}</span>${baseRend > 0 ? ` · ${Math.abs(rend / baseRend * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : ''}</span>${rMes > 0.004 ? `<span class="dep-taxa">≈ <b class="sensivel">+${money(rMes)}</b> este mês</span>` : ''}`
    : `<span class="sensivel">${money(aportado)} aplicados</span>`;
  if (guardadoFatura > 0) $('#invSub').innerHTML += `<span class="muted">+ <span class="sensivel">${money(guardadoFatura)}</span> guardados para a fatura do cartão</span>`;
  renderTaxasTag();

  const mes = ofType(ui.month, 'invest');
  const keys = [...Array(6)].map((_, i) => shiftMonth(ui.month, i - 5));
  const aportes = keys.map(aportesDoMes);
  const mediaAporte = aportes.reduce((a, b) => a + b, 0) / 6;
  renderMetaInvest(aportes[5], mediaAporte);

  $('#invPos').innerHTML = pos.length ? pos.map(p => {
    const tem = Math.max(0, p.atual ?? p.aportado);
    const r = p.atual != null ? p.atual - p.aportado : null;
    const det = [`${money(Math.max(0, p.aportado))} colocados`];
    if (r != null) det.push(`<span class="${r >= 0 ? 'delta-down' : 'delta-up'}">${r >= 0 ? 'rendeu +' : (p.estimado ? 'por enquanto −' : 'perdeu −')}${money(Math.abs(r))}</span>`);
    if (p.estimado) det.push(p.titulos ? 'valor se vendesse hoje' : 'estimado');
    const rendLine = p.rend ? `<button type="button" class="rend-line" data-act="rend"><span>${p.rend.ind === 'nenhum' ? `${ic('analise', 'ic-sm')} Renda variável: toque para dizer quanto rende, ou use Saldo` : `${ic('investir', 'ic-sm')} Rende <b>${escapeHtml(rendTexto(p.rend))}</b>${isentoIR(p.rend, p.c) ? ' · isento de IR' : ''}`}</span>${ic('editar', 'ic-sm')}</button>${impostosHtml(p)}` : '';
    const subs = p.titulos && p.titulos.length ? `<ul class="tes-holds">${p.titulos.map(h => {
      const val = h.estimado != null ? h.estimado - h.aportado : null;
      const hoje = h.t && h.t.taxaVenda != null ? h.t.taxaVenda : null;
      const tc = h.t && h.t.taxaCompra != null ? h.t.taxaCompra : null;
      const linha1 = [h.taxa != null ? `você comprou a ${taxaTexto(h.tipo, h.taxa)}` : '', hoje != null ? `hoje: ${tc != null ? `${taxaTexto(h.tipo, tc)} para comprar · ` : ''}${taxaTexto(h.tipo, hoje)} para vender` : ''].filter(Boolean).join('<br>');
      const linha2 = [h.qtdOk && h.qtd > 1e-6 ? cotasFmt(h.qtd) : '', `${money(Math.max(0, h.aportado))} colocados`, val != null ? `<span class="${val >= 0 ? 'delta-down' : 'delta-up'}">${val >= 0 ? 'valorizou +' : 'desvalorizou −'}${money(Math.abs(val))}${h.aportado > 0 ? ` (${val >= 0 ? '+' : '−'}${pctFmt(Math.round(Math.abs(val / h.aportado) * 1000) / 10)}%)` : ''}</span>` : ''].filter(Boolean).join(' · ');
      const falta = h.semTaxa ? `<button type="button" class="link small-link" data-lot="${h.semTaxa}">informe a taxa da compra para ver a valorização</button>` : '';
      return `<li><span>${escapeHtml(h.nome.replace(/^Tesouro /, ''))}<small>${linha1}</small><small>${linha2}</small>${falta}</span><b class="num">${money(holdingValue(h))}</b></li>`;
    }).join('')}</ul>${p.estimado && r != null && r < 0 && Math.abs(r) <= p.aportado * 0.03 ? '<p class="muted small" style="margin:6px 0 0">Logo depois de comprar o valor fica um pouco abaixo: o Tesouro paga um pouco menos na venda do que cobra na compra. Com o tempo, os juros cobrem essa diferença.</p>' : ''}${p.titulos.some(h => h.estimado != null && h.taxa != null) ? '<p class="muted small" style="margin:6px 0 0">Valor se vendesse hoje (usa a taxa <b>para vender</b>, que é um pouco maior que a de compra). Quando a taxa de hoje está <b>abaixo</b> da que você pegou, o título valoriza; <b>acima</b>, desvaloriza — mas no vencimento você recebe a taxa combinada.</p>' : ''}` : '';
    const obj = +p.c.objetivo > 0 ? tem / p.c.objetivo : null;
    return `<div class="pos ${tem ? '' : 'zero'}" data-id="${p.c.id}">
      <button type="button" class="pos-top" aria-expanded="false">${badge(p.c)}<span class="pos-name">${escapeHtml(p.c.nome)}${p.c.reserva ? '<small class="tag-reserva">para pagar a fatura · não conta como investimento</small>' : ''}<small>${r != null ? `<span class="${r >= 0 ? 'delta-down' : 'delta-up'} sensivel">${r >= 0 ? '+' : '−'}${money(Math.abs(r))}</span> · ` : ''}${obj != null ? `<span class="sensivel">meta ${money(p.c.objetivo)}</span>` : p.rend && p.rend.ind !== 'nenhum' ? escapeHtml(rendTexto(p.rend, false)) : p.titulos ? `${p.titulos.length} título${p.titulos.length > 1 ? 's' : ''}` : 'toque para ver'}</small></span><span class="pos-val num ${p.estimado ? 'dep-taxa' : ''}">${tem ? moneyHtml(tem, { compacto: true }) : (p.c.caixinha || p.c.reserva) && !p.n ? moneyHtml(0, { compacto: true }) : 'zerado'}</span>${obj != null ? anel(obj) : `<span class="pos-seta">${ic('baixo', 'ic-sm')}</span>`}</button>
      <div class="pos-det">${obj != null ? `<p class="small pos-resumo"><b class="sensivel">${money(tem)}</b> de <span class="sensivel">${money(p.c.objetivo)}</span> · faltam <span class="sensivel">${money(Math.max(0, p.c.objetivo - tem))}</span></p>` : ''}<p class="muted small pos-resumo">${det.join(' · ')}</p>${rendLine}${subs}
      <div class="pos-actions">
        <button type="button" class="btn small" data-act="add">${ic('mais', 'ic-sm')}Colocar</button>
        <button type="button" class="btn small" data-act="take" ${tem ? '' : 'disabled'}>${ic('menos', 'ic-sm')}Tirar</button>
        <button type="button" class="btn small ghost" data-act="saldo" title="Informar quanto tem hoje no banco">${ic('atualizar', 'ic-sm')}Saldo</button>
        ${tem && !isTesouroCat(p.c.id) ? `<button type="button" class="btn small ghost" data-act="mover">${ic('mover', 'ic-sm')}Mover</button>` : ''}
        ${p.c.caixinha ? `<button type="button" class="btn small ghost" data-act="editar">${ic('editar', 'ic-sm')}Editar</button>` : ''}
      </div></div>
    </div>`;
  }).join('') : vazio('investir', 'Você ainda não tem nada investido.<br>Toque em <b>Investir</b> acima, ou digite na tela de início:<br><b>guardei 100 na caixinha</b> · <b>investi 200 no tesouro</b>');
  $$('#invPos .pos').forEach(el => {
    const id = el.dataset.id;
    if (ui.posAberta && ui.posAberta[id]) { el.classList.add('aberto'); $('.pos-top', el).setAttribute('aria-expanded', 'true'); }
    $('.pos-top', el).onclick = () => {
      const aberto = el.classList.toggle('aberto');
      $('.pos-top', el).setAttribute('aria-expanded', String(aberto));
      ui.posAberta = ui.posAberta || {}; ui.posAberta[id] = aberto;
    };
    $('[data-act=add]', el).onclick = () => openMove(id, false);
    $('[data-act=take]', el).onclick = () => openMove(id, true);
    $('[data-act=saldo]', el).onclick = () => openSaldo(id);
    const mv = $('[data-act=mover]', el); if (mv) mv.onclick = () => openMover(id);
    const ed = $('[data-act=editar]', el); if (ed) ed.onclick = () => openCaixinha(id);
    const rl = $('[data-act=rend]', el); if (rl) rl.onclick = () => openRend(id);
    $$('[data-lot]', el).forEach(b => b.onclick = () => openExpense(b.dataset.lot));
  });

  renderTesouroHoje();

  const meta = +state.metaInvest || 0;
  $('#invChart').innerHTML = aportes.some(v => v) ? lineChart(aportes, keys.map(k => monthName(k, true)), keys.map((k, i) => [`investido em ${monthName(k)}${meta ? (aportes[i] >= meta ? ' · bateu a meta' : ` · faltaram ${money(meta - aportes[i])} para a meta`) : ''}`, aportes[i]]), { width: $('#invChart').clientWidth, highlight: 5, valueLabels: true, cor: 's3', ref: meta ? { valor: meta, texto: `meta ${money(meta)}` } : null, titulo: 'Quanto você investiu por mês' }) : vazio('investir', 'Quando você investir, cada mês aparece aqui.');
  bindTips();

  const recent = state.gastos.filter(g => tipoOf(g) === 'invest').sort((a, b) => b.data.localeCompare(a.data) || b.criado - a.criado).slice(0, 5);
  anexarTabela($('#invChart'), aportes.some(v => v) ? tabelaAlt('Investido por mês', ['Mês', 'Investido'], keys.map((k, i) => [monthName(k), aportes[i]])) : '');
  $('#invList').innerHTML = recent.length ? recent.map(txRow).join('') : vazioLi('repetir', 'Nenhuma movimentação ainda.');
  bindTx($('#invList'));
}
// ───────────────────────── Caixinhas e cartão de crédito ─────────────────────────
// Reserva do cartão (dinheiro guardado para pagar a fatura) e transferências entre caixinhas
// não contam como "investiu" no balanço: a compra no crédito já contou como gasto.
const contaComoInvest = g => !g.transf && !catById(g.cat).reserva;
const aportesDoMes = k => sum(ofType(k, 'invest').filter(g => !g.resgate && contaComoInvest(g)));

// lançamento feito pelo próprio app (não ensina a categorização com ele)
function lancarInterno({ desc, valor, data, cat, resgate = false, ...extra }) {
  const g = { id: uid(), desc, valor: Math.round(valor * 100) / 100, data, cat, metodo: '', criado: Date.now(), ...extra };
  if (resgate) g.resgate = true;
  state.gastos.push(g);
  return g;
}
function saldoDe(catId) {
  const p = investPositions().find(x => x.c.id === catId);
  return p ? Math.max(0, Math.round((p.atual ?? p.aportado) * 100) / 100) : 0;
}

// Nova caixinha (ou editar): rende igual à caixinha principal, só separa o dinheiro; objetivo opcional.
function openCaixinha(id) {
  const c = id ? catById(id) : { nome: '', emoji: '🎯', objetivo: '' };
  const nomeCurto = id ? c.nome.replace(/^Caixinha\s+/i, '') : '';
  const temLanc = id && state.gastos.some(g => g.cat === id);
  openSheet(`<h3>${id ? ic('editar') + 'Editar caixinha' : ic('mais') + 'Nova caixinha'}</h3>
    <p class="muted small">Rende igual à sua caixinha principal (${escapeHtml(rendTexto(catRend('caixinha'), false))}), só separa o dinheiro para cada coisa.</p>
    <div class="field-row"><div class="field" style="flex:0 0 70px"><label>Emoji</label><input name="emoji" value="${escapeHtml(c.emoji)}" maxlength="4" style="text-align:center;font-size:20px"></div>
    <div class="field"><label>Para quê?</label><input name="nome" value="${escapeHtml(nomeCurto)}" placeholder="ex.: Viagem, Celular, Presente" required></div></div>
    <div class="field"><label>Objetivo (R$, opcional)</label><input name="objetivo" inputmode="decimal" value="${+c.objetivo ? String(c.objetivo).replace('.', ',') : ''}" placeholder="ex.: 1000"></div>
    <div class="sheet-actions">${id && !temLanc ? '<button class="btn danger" value="delete" formnovalidate>Excluir</button>' : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') { state.categorias = state.categorias.filter(x => x.id !== id); save(); render(); toast('Caixinha excluída'); return; }
      const nome = String(fd.get('nome')).trim();
      if (!nome) { toast('Dê um nome para a caixinha'); return false; }
      const objTxt = String(fd.get('objetivo') || '').trim();
      const objetivo = objTxt ? parseAmount(objTxt) : null;
      if (objTxt && objetivo == null) { toast('Objetivo inválido'); return false; }
      const n = norm(nome);
      const dados = { nome: `Caixinha ${nome}`, emoji: String(fd.get('emoji')).trim() || '🎯', objetivo: objetivo || null, palavras: [`caixinha ${n}`, `caixinha da ${n}`, `caixinha do ${n}`, `caixinha de ${n}`, n] };
      if (id) Object.assign(state.categorias.find(x => x.id === id), dados);
      else {
        const novo = { id: 'cx-' + uid(), tipo: 'invest', caixinha: true, ...dados };
        state.categorias.push(novo);
        state.rend = state.rend || {};
        state.rend[novo.id] = { ...catRend('caixinha') };
        ui.posAberta = ui.posAberta || {}; ui.posAberta[novo.id] = true;
        id = null; setTimeout(() => { const el = document.querySelector(`#invPos .pos[data-id="${novo.id}"]`); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('pisca'); } }, 80);
      }
      save(); render();
      toast(id ? 'Caixinha atualizada' : `Caixinha ${nome} criada — para guardar nela: “guardei 50 na caixinha ${nome.toLowerCase()}”`);
    });
}

// Mover dinheiro de uma caixinha/investimento para outra (não conta como investir nem tirar)
function openMover(deId) {
  const de = catById(deId), tem = saldoDe(deId);
  const destinos = sortedCats('invest').filter(c => c.id !== deId && !isTesouroCat(c.id));
  openSheet(`<h3>${ic('mover')}Mover dinheiro</h3>
    <p class="muted small">De <b>${de.emoji} ${escapeHtml(de.nome)}</b> (tem ${money(tem)}). Não conta como investir nem como tirar: o dinheiro só muda de lugar.</p>
    <div class="field"><label>Para</label><select name="para">${destinos.map(c => `<option value="${c.id}">${c.emoji} ${escapeHtml(c.nome)}</option>`).join('')}</select></div>
    <div class="field"><label>Quanto (R$)</label><input name="valor" inputmode="decimal" placeholder="até ${escapeHtml(money(tem))}" required></div>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Mover</button></div></div>`,
    (action, fd) => {
      const v = parseAmount(String(fd.get('valor')).trim());
      if (v == null) { toast('Valor inválido'); return false; }
      if (v > tem + 0.005) { toast(`Só tem ${money(tem)} aí`); return false; }
      const para = catById(fd.get('para')), t = uid(), hoje = isoDate(new Date());
      const a = lancarInterno({ desc: `Movido para ${para.nome}`, valor: v, data: hoje, cat: deId, resgate: true, transf: t });
      const b = lancarInterno({ desc: `Movido de ${de.nome}`, valor: v, data: hoje, cat: para.id, transf: t });
      save(); render();
      toast(`${money(v)} movidos para ${para.nome}`, 'desfazer', () => { state.gastos = state.gastos.filter(g => g !== a && g !== b); save(); render(); }, 'mover');
    });
}

// ── Cartão de crédito: fatura aberta/fechada, caixinha do cartão e "paguei a fatura" ──
const dataCurta = iso => parseISO(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
// fatura que fecha no mês "fechaKey": compras do dia seguinte ao fechamento anterior até o fechamento
function cicloFatura(fechaKey) {
  const F = +state.cartao.fecha || 1, V = +state.cartao.vence || 10;
  const fim = `${fechaKey}-${pad(Math.min(F, daysInMonth(fechaKey)))}`;
  const ant = shiftMonth(fechaKey, -1);
  const fAnt = parseISO(`${ant}-${pad(Math.min(F, daysInMonth(ant)))}`);
  const ini = isoDate(new Date(fAnt.getFullYear(), fAnt.getMonth(), fAnt.getDate() + 1));
  const vMes = V > F ? fechaKey : shiftMonth(fechaKey, 1);
  const vence = `${vMes}-${pad(Math.min(V, daysInMonth(vMes)))}`;
  const itens = state.gastos.filter(g => g.metodo === 'credito' && tipoOf(g) === 'gasto' && g.data >= ini && g.data <= fim);
  return { key: fechaKey, ini, fim, vence, itens, valor: sum(itens), paga: (state.cartao.pagas || {})[fim] };
}
function faturas() {
  const mk = hojeKey(), F = +state.cartao.fecha || 1;
  const abertaKey = new Date().getDate() <= Math.min(F, daysInMonth(mk)) ? mk : shiftMonth(mk, 1);
  return { aberta: cicloFatura(abertaKey), fechada: cicloFatura(shiftMonth(abertaKey, -1)) };
}
function renderCartao() {
  const el = $('#cartaoCard');
  if (!el) return;
  if (!state.cartao) { el.hidden = true; return; }
  el.hidden = false;
  const { aberta, fechada } = faturas();
  const pendente = fechada.valor > 0 && !fechada.paga ? fechada : null;
  const aPagar = (pendente ? pendente.valor : 0) + (aberta.paga ? 0 : aberta.valor);
  const dias = Math.max(0, Math.round((parseISO(aberta.fim) - parseISO(isoDate(new Date()))) / 864e5));
  const reserva = state.cartao.reserva && catsOf('invest').some(c => c.id === state.cartao.reserva) ? state.cartao.reserva : null;
  const guardado = reserva ? saldoDe(reserva) : 0;
  const falta = Math.max(0, Math.round((aPagar - guardado) * 100) / 100);
  el.innerHTML = `<div class="card-head"><h2>${ic('cartao')}${escapeHtml(state.cartao.nome || 'Cartão de crédito')}</h2><button type="button" class="link" id="cartaoPagar">paguei a fatura</button></div>
    <div class="fat-linhas">
      ${pendente ? `<div class="fat-l fechada"><span>Fatura fechada<small>vence ${dataCurta(pendente.vence)} · ${pendente.itens.length} compra${pendente.itens.length === 1 ? '' : 's'}</small></span><b class="num">${moneyHtml(pendente.valor, { compacto: true })}</b></div>` : fechada.paga ? `<div class="fat-l ok"><span>${ic('ok', 'ic-sm')} Fatura de ${MONTHS[+fechada.key.slice(5) - 1]} paga<small>${money(fechada.paga.valor)} em ${dataCurta(fechada.paga.data)}</small></span></div>` : ''}
      <div class="fat-l"><span>Fatura aberta<small>fecha ${dataCurta(aberta.fim)}${dias ? ` · em ${dias} dia${dias > 1 ? 's' : ''}` : ' · hoje'} · vence ${dataCurta(aberta.vence)}</small></span><b class="num">${moneyHtml(aberta.valor, { compacto: true })}</b></div>
    </div>
    ${reserva ? `<p class="muted small" style="margin:0 0 4px">Guardado na caixinha do cartão</p><div class="meta-num"><b class="num">${moneyHtml(guardado, { compacto: true })}</b> <span class="sensivel">de ${money(aPagar)}</span></div>
      <div class="meta-barra"><div class="meta-fill ${falta === 0 && aPagar > 0 ? 'ok' : ''}" style="width:${aPagar ? Math.min(100, guardado / aPagar * 100) : 0}%"></div></div>
      <p class="small meta-txt">${aPagar === 0 ? 'Nada a pagar por enquanto.' : falta === 0 ? ic('ok', 'ic-sm') + ' Tudo guardado para pagar a fatura.' : `Falta guardar <b>${money(falta)}</b>.`}</p>
      <div class="row fat-botoes"><button type="button" class="btn small solid" id="cartaoGuardar">${ic('mais', 'ic-sm')}Guardar na caixinha</button>${guardado > 0 ? `<button type="button" class="btn small" id="cartaoTirar">${ic('menos', 'ic-sm')}Tirar</button>` : ''}</div>`
      : `<p class="muted small" style="margin:8px 0 0">Dica: em <b>Ajustes → Cartão</b>, ligue a <b>caixinha do cartão</b> para ir guardando o dinheiro da fatura.</p>`}`;
  $('#cartaoPagar').onclick = () => openPagarFatura(pendente || aberta);
  const gb = $('#cartaoGuardar');
  if (gb) gb.onclick = () => openGuardarFatura(reserva, falta, false);
  const tb = $('#cartaoTirar');
  if (tb) tb.onclick = () => openGuardarFatura(reserva, guardado, true);
}
// Guardar (ou tirar) na caixinha do cartão o valor que quiser — dá para ir guardando aos poucos
function openGuardarFatura(reserva, sugerido, tirar) {
  const tem = saldoDe(reserva);
  openSheet(`<h3>${tirar ? ic('menos') + 'Tirar da caixinha do cartão' : ic('mais') + 'Guardar na caixinha do cartão'}</h3>
    <p class="muted small">${tirar ? `Tem ${money(tem)} guardado.` : `Guarde o quanto quiser agora e vá completando aos poucos.${sugerido > 0 ? ` Falta ${money(sugerido)} para cobrir a fatura.` : ''}`} Não conta como investimento: é o dinheiro da fatura.</p>
    <div class="field"><label>Quanto (R$)</label><input name="valor" inputmode="decimal" placeholder="${tirar ? `até ${escapeHtml(money(tem))}` : 'ex.: 50'}" required autofocus></div>
    ${!tirar && sugerido > 0 ? `<div class="chips-valor">${[...new Set([20, 50, 100].filter(v => v < sugerido).concat([Math.round(sugerido * 100) / 100]))].map(v => `<button type="button" class="chip" data-v="${v}">${v === Math.round(sugerido * 100) / 100 ? 'tudo · ' : ''}${money(v)}</button>`).join('')}</div>` : ''}
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">${tirar ? 'Tirar' : 'Guardar'}</button></div></div>`,
    (action, fd) => {
      const v = parseAmount(String(fd.get('valor')).trim());
      if (v == null) { toast('Valor inválido'); return false; }
      if (tirar && v > tem + 0.005) { toast(`Só tem ${money(tem)} guardado`); return false; }
      const g = lancarInterno({ desc: tirar ? 'Tirado da caixinha do cartão' : 'Guardado para a fatura', valor: v, data: isoDate(new Date()), cat: reserva, resgate: tirar });
      save(); render();
      toast(`${money(v)} ${tirar ? 'tirados da' : 'guardados na'} caixinha do cartão`, 'desfazer', () => { state.gastos = state.gastos.filter(x => x !== g); save(); render(); }, 'cartao');
    });
  $$('#sheetForm .chips-valor [data-v]').forEach(b => b.onclick = () => { $('#sheetForm input[name=valor]').value = String(b.dataset.v).replace('.', ','); });
}
function openPagarFatura(f) {
  const reserva = state.cartao.reserva && catsOf('invest').some(c => c.id === state.cartao.reserva) ? state.cartao.reserva : null;
  const guardado = reserva ? saldoDe(reserva) : 0;
  openSheet(`<h3>${ic('cartao')}Paguei a fatura</h3>
    <p class="muted small">Fatura que fecha em ${dataCurta(f.fim)} (compras de ${dataCurta(f.ini)} a ${dataCurta(f.fim)}): <b>${money(f.valor)}</b>.<br>As compras já contaram como gasto quando você anotou — pagar a fatura <b>não conta de novo</b>.</p>
    <div class="field"><label>Quanto pagou (R$)</label><input name="valor" inputmode="decimal" value="${String(f.valor.toFixed(2)).replace('.', ',')}" required></div>
    ${guardado > 0 ? `<label class="check"><input type="checkbox" name="tirar" checked> Tirar da caixinha do cartão (tem ${money(guardado)})</label>` : ''}
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Confirmar</button></div></div>`,
    (action, fd) => {
      const v = parseAmount(String(fd.get('valor')).trim());
      if (v == null) { toast('Valor inválido'); return false; }
      const hoje = isoDate(new Date());
      state.cartao.pagas = state.cartao.pagas || {};
      state.cartao.pagas[f.fim] = { valor: v, data: hoje };
      let g = null;
      if (fd.get('tirar') && guardado > 0) g = lancarInterno({ desc: `Pagamento da fatura de ${MONTHS[+f.key.slice(5) - 1]}`, valor: Math.min(v, guardado), data: hoje, cat: reserva, resgate: true });
      save(); render();
      toast(`Fatura paga${g ? ` · ${money(g.valor)} saíram da caixinha do cartão` : ''}`, 'desfazer', () => { delete state.cartao.pagas[f.fim]; if (g) state.gastos = state.gastos.filter(x => x !== g); save(); render(); });
    });
}
// Ajustes → Cartão de crédito
function renderCartaoAjustes() {
  const el = $('#cartaoAjustes');
  if (!el) return;
  const c = state.cartao;
  el.innerHTML = c
    ? `<p class="small">${escapeHtml(c.nome || 'Cartão')} · fecha dia <b>${c.fecha}</b> · vence dia <b>${c.vence}</b>${c.reserva ? ' · com caixinha do cartão' : ''}${c.auto ? ' · guarda cada compra automaticamente' : ''}</p><button type="button" class="btn" id="cartaoEditar">Editar cartão</button>`
    : `<p class="muted small">Coloque o dia em que a fatura fecha e vence. As compras no crédito vão somando na fatura, e você pode ir guardando o dinheiro numa <b>caixinha do cartão</b> (rende, mas não conta como investimento). Na hora de pagar, é só tocar em <b>Paguei a fatura</b>.</p><button type="button" class="btn solid" id="cartaoEditar">Configurar cartão</button>`;
  $('#cartaoEditar').onclick = openCartao;
}
function openCartao() {
  const c = state.cartao || { nome: 'Nubank', fecha: '', vence: '', reserva: null, auto: false };
  openSheet(`<h3>${ic('cartao')}Cartão de crédito</h3>
    <div class="field"><label>Nome</label><input name="nome" value="${escapeHtml(c.nome || '')}" placeholder="ex.: Nubank"></div>
    <div class="field-row"><div class="field"><label>Fatura fecha dia</label><input name="fecha" type="number" min="1" max="31" value="${c.fecha}" required></div>
    <div class="field"><label>Vence dia</label><input name="vence" type="number" min="1" max="31" value="${c.vence}" required></div></div>
    <label class="check"><input type="checkbox" name="reserva" ${!state.cartao || c.reserva ? 'checked' : ''}> Ter uma caixinha do cartão para guardar o dinheiro da fatura</label>
    <label class="check"><input type="checkbox" name="auto" ${c.auto ? 'checked' : ''}> Guardar automaticamente cada compra no crédito nessa caixinha</label>
    <p class="muted small">Compras no crédito: digite com “crédito” ou “cartão” (ex.: <b>ifood 45 crédito</b>).</p>
    <div class="sheet-actions">${state.cartao ? '<button class="btn danger" value="delete" formnovalidate>Remover cartão</button>' : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') { delete state.cartao; save(); render(); toast('Cartão removido'); return; }
      const fecha = Math.round(+fd.get('fecha')), vence = Math.round(+fd.get('vence'));
      if (!(fecha >= 1 && fecha <= 31 && vence >= 1 && vence <= 31)) { toast('Dias inválidos'); return false; }
      const novo = { ...c, nome: String(fd.get('nome')).trim() || 'Cartão de crédito', fecha, vence, auto: !!fd.get('auto') && !!fd.get('reserva'), pagas: c.pagas || {} };
      if (fd.get('reserva')) {
        let cat = state.categorias.find(x => x.reserva);
        if (!cat) {
          cat = { id: 'cartao-reserva', tipo: 'invest', reserva: true, nome: 'Caixinha do cartão', emoji: '💳', palavras: ['caixinha do cartao', 'caixinha cartao', 'caixinha da fatura', 'reserva do cartao', 'reserva da fatura', 'dinheiro da fatura'] };
          state.categorias.push(cat);
          state.rend = state.rend || {};
          state.rend[cat.id] = { ...catRend('caixinha') };
        }
        novo.reserva = cat.id;
      } else novo.reserva = null;
      state.cartao = novo;
      save(); render(); toast('Cartão salvo', null, null, 'ok');
    });
}

// Detalhe do que é descontado se tirar hoje: IR (faixa de cada depósito) e IOF (depósitos com menos de 30 dias)
function impostosHtml(p) {
  const im = p.impostos;
  if (!im) return p.liquido != null && p.atual > p.aportado ? `<p class="muted small liq">≈ ${money(p.liquido)} se tirar hoje, já descontado o imposto de renda</p>` : '';
  const ganho = Math.round((im.bruto - im.principal) * 100) / 100;
  if (ganho <= 0.004) return '';
  if (im.iof + im.ir <= 0.004) return `<p class="muted small liq">Rendeu <b>${money(ganho)}</b> · isento de imposto</p>`;
  // faixas de IR em que está o dinheiro (do depósito mais antigo ao mais novo)
  const faixas = [...new Set(im.lotes.map(l => faixaIR(l.dias)))];
  const maisNovo = im.lotes.reduce((m, l) => Math.min(m, l.dias), Infinity);
  const proxIOF = maisNovo < 30 ? 30 - maisNovo : 0;
  return `<div class="impostos small">
    <div class="imp-l"><span>Rendimento que está aplicado<small>sem contar o que já saiu em resgates</small></span><b class="num">+${money(ganho)}</b></div>
    <div class="imp-l"><span>Imposto de renda<small>${faixas.join(' · ')}</small></span><b class="num">−${money(im.ir)}</b></div>
    ${im.iof > 0.004 ? `<div class="imp-l"><span>IOF<small>${money(im.emIOF)} com menos de 30 dias · zera em ${proxIOF} dia${proxIOF > 1 ? 's' : ''}</small></span><b class="num">−${money(im.iof)}</b></div>` : ''}
    <div class="imp-l tot"><span>Se tirar tudo hoje</span><b class="num">${money(im.liquido)}</b></div>
    <p class="muted">Cada depósito conta o próprio prazo: o IOF zera depois de 30 dias e o IR cai com o tempo. Quando você tira, sai primeiro do dinheiro mais antigo.</p>
  </div>`;
}

// Meta: quanto a pessoa quer investir por mês; a barra enche conforme ela coloca dinheiro.
function renderMetaInvest(investidoMes, media) {
  const el = $('#metaCard');
  if (!el) return;
  const meta = +state.metaInvest || 0;
  const nomeMes = MONTHS[+ui.month.slice(5) - 1];
  if (!meta) {
    el.innerHTML = `<h2>${ic('alvo')}Meta de investimento</h2>
      <p class="muted small">Quanto você quer investir por mês? A barra vai enchendo conforme você coloca dinheiro.${media > 0 ? ` Nos últimos 6 meses você investiu em média <b>${money(media)}</b> por mês.` : ''}</p>
      <button type="button" class="btn solid" id="metaDefinir">Definir meta</button>`;
  } else {
    const pct = Math.min(100, investidoMes / meta * 100);
    const falta = Math.max(0, meta - investidoMes);
    const atual = ui.month === hojeKey();
    const diasRest = atual ? daysInMonth(ui.month) - new Date().getDate() + 1 : 0;
    // quantos meses seguidos (antes deste) bateram a meta
    let seguidos = 0;
    for (let k = shiftMonth(ui.month, -1); seguidos < 24; k = shiftMonth(k, -1)) {
      if (aportesDoMes(k) >= meta) seguidos++; else break;
    }
    const bateu = investidoMes >= meta;
    el.innerHTML = `<div class="card-head"><h2>${ic('alvo')}Meta de ${nomeMes}</h2><button type="button" class="link" id="metaDefinir">mudar</button></div>
      <div class="meta-num"><b class="num">${moneyHtml(investidoMes, { compacto: true })}</b> <span class="sensivel">de ${money(meta)}</span><span class="meta-pct ${bateu ? 'ok' : ''}">${Math.round(investidoMes / meta * 100)}%</span></div>
      <div class="meta-barra"><div class="meta-fill ${bateu ? 'ok' : ''}" style="width:${pct}%"></div></div>
      <p class="small meta-txt">${bateu ? `${ic('ok', 'ic-sm')} <b>Meta batida!</b>${investidoMes > meta ? ` Você passou ${money(investidoMes - meta)}.` : ''}` : atual ? `Faltam <b>${money(falta)}</b>${diasRest > 7 ? ` — uns ${money(falta / Math.ceil(diasRest / 7))} por semana até o fim do mês` : ''}.` : `Faltaram ${money(falta)} neste mês.`}${seguidos >= 2 ? ` · ${seguidos} meses seguidos batendo a meta` : ''}</p>`;
  }
  $('#metaDefinir').onclick = openMetaInvest;
}
function openMetaInvest() {
  const meta = +state.metaInvest || 0;
  openSheet(`<h3>${ic('alvo')}Meta de investimento</h3>
    <p class="muted small">Quanto você quer investir (guardar) todo mês? Conta tudo o que você coloca em investimentos no mês (o que você tira não desconta).</p>
    <div class="field"><label>Meta por mês (R$)</label><input name="valor" inputmode="decimal" value="${meta ? String(meta).replace('.', ',') : ''}" placeholder="ex.: 200" required></div>
    <div class="sheet-actions">${meta ? '<button class="btn danger" value="delete" formnovalidate>Tirar meta</button>' : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') { delete state.metaInvest; save(); render(); return; }
      const v = parseAmount(String(fd.get('valor')).trim());
      if (v == null) { toast('Valor inválido'); return false; }
      state.metaInvest = v; save(); render(); toast(`Meta de ${money(v)} por mês salva`, null, null, 'alvo');
    });
}

// Colocar dinheiro num investimento ou tirar dele (resgate). Não deixa tirar mais do que tem.
function renderTesouroHoje() {
  const el = $('#tesHoje');
  if (!TESOURO) { el.innerHTML = '<p class="muted small">Buscando as taxas do Tesouro… (precisa de internet na primeira vez)</p>'; return; }
  const list = titulosAVenda();
  const groups = {};
  for (const t of list) (groups[t.tipo] || (groups[t.tipo] = [])).push(t);
  const when = (() => {
    const a = String(TESOURO.atualizado || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(a)) return 'fechamento de ' + parseISO(a).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    const d = new Date(a); return isNaN(d) ? a : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  })();
  const ref = [TESOURO.selic ? `Selic hoje <b>${pctFmt(TESOURO.selic.valor)}%</b> ao ano` : '', TESOURO.cdi ? `CDI <b>${pctFmt(TESOURO.cdi.valor)}%</b>` : '', TESOURO.ipca12m ? `inflação (IPCA) 12 meses <b>${pctFmt(TESOURO.ipca12m.valor)}%</b>` : ''].filter(Boolean).join(' · ');
  el.innerHTML = (ref ? `<p class="small tes-ref">${ref}</p>` : '') + Object.entries(groups).map(([tipo, ts]) => `
    <details class="tes-group" ${tipo === 'selic' || tipo === 'prefixado' || tipo === 'ipca' ? 'open' : ''}>
      <summary><span>${escapeHtml(TES_TIPOS[tipo].nome)}</span><span class="muted small">${ts.length} título${ts.length > 1 ? 's' : ''}</span></summary>
      <p class="muted small">${escapeHtml(TES_TIPOS[tipo].sobre)}</p>
      <ul class="tes-list">${ts.map(t => `<li data-nome="${escapeHtml(t.nome)}"><span>${escapeHtml(t.nome.replace(/^Tesouro /, ''))}<small>vence ${parseISO(t.vencimento).toLocaleDateString('pt-BR')}${t.minimo ? ` · mínimo ${money(t.minimo)}` : ''}${t.taxaVenda != null ? ` · para vender: ${pctFmt(t.taxaVenda)}%` : ''}</small></span><b>${taxaTexto(t.tipo, t.taxaCompra)}</b></li>`).join('')}</ul>
    </details>`).join('') + `<p class="muted small tes-src">Taxa para comprar (em destaque) e para vender antes do vencimento · dados oficiais do ${when}, por isso podem diferir um pouco do app do banco durante o dia · ${escapeHtml(TESOURO.fonte || 'Tesouro')}. Toque num título para investir nele.</p>`;
  $$('#tesHoje li[data-nome]').forEach(li => li.onclick = () => openMove('tesouro', false, li.dataset.nome));
}

function openMove(catId, resgate, tituloSel) {
  const pos = investPositions();
  const has = id => { const p = pos.find(x => x.c.id === id); return p ? Math.max(0, Math.round((p.atual ?? p.aportado) * 100) / 100) : 0; };
  const tesPos = pos.find(x => isTesouroCat(x.c.id) && x.titulos);
  const held = tesPos ? tesPos.titulos : [];
  const hasTit = nome => { const h = held.find(x => x.nome === nome); return h ? Math.round(holdingValue(h) * 100) / 100 : 0; };
  const tituloOpts = () => {
    if (resgate) return held.map(h => `<option value="${escapeHtml(h.nome)}" ${h.nome === tituloSel ? 'selected' : ''}>${escapeHtml(h.nome)} — tem ${money(holdingValue(h))}</option>`).join('');
    const vend = titulosAVenda();
    const byTipo = {};
    for (const t of vend) (byTipo[t.tipo] || (byTipo[t.tipo] = [])).push(t);
    const antigos = TESOURO ? TESOURO.titulos.filter(t => !t.aVenda && t.puVenda) : [];
    return Object.entries(byTipo).map(([tp, ts]) => `<optgroup label="${escapeHtml(TES_TIPOS[tp].nome)}">${ts.map(t => `<option value="${escapeHtml(t.nome)}" ${t.nome === tituloSel ? 'selected' : ''}>${escapeHtml(t.nome.replace(/^Tesouro /, ''))} · hoje ${taxaTexto(t.tipo, t.taxaCompra)}</option>`).join('')}</optgroup>`).join('')
      + (antigos.length ? `<optgroup label="Não estão mais à venda (compras antigas)">${antigos.map(t => `<option value="${escapeHtml(t.nome)}" ${t.nome === tituloSel ? 'selected' : ''}>${escapeHtml(t.nome.replace(/^Tesouro /, ''))}</option>`).join('')}</optgroup>` : '')
      + `<option value="__outro">Outro título (digitar)</option>`;
  };
  const options = resgate ? sortedCats('invest').filter(c => has(c.id) > 0) : sortedCats('invest');
  if (!options.length) { toast('Você ainda não tem nada investido para tirar'); return; }
  const sel = catId && options.some(c => c.id === catId) ? catId : options[0].id;
  openSheet(`<h3>${resgate ? ic('menos') + 'Tirar do investimento' : ic('mais') + 'Colocar no investimento'}</h3>
    <div class="field"><label>${resgate ? 'De onde' : 'Para onde'}</label><select name="cat">${options.map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${c.emoji} ${escapeHtml(c.nome)}${resgate ? ` — tem ${money(has(c.id))}` : ''}</option>`).join('')}</select></div>
    <div class="field-row">
      <div class="field"><label>Valor (R$)</label><input name="valor" inputmode="decimal" required placeholder="ex.: 100" autofocus></div>
      <div class="field"><label>Data</label><input name="data" type="date" value="${isoDate(new Date())}" required></div>
    </div>
    ${resgate ? '' : `<div id="rendBox" hidden>${rendFields({ ind: 'cdi', pct: 100 }, 'r_')}</div>`}
    <div id="tesBox" hidden>
      <div class="field"><label>Título do Tesouro</label><select name="titulo">${tituloOpts()}</select></div>
      <div class="field" id="tesOutro" hidden><label>Nome do título</label><input name="tituloNome" placeholder="ex.: Tesouro IPCA+ 2035"></div>
      ${resgate ? '' : `<div class="field"><label id="taxaLbl">Taxa da compra (%)</label><input name="taxa" inputmode="decimal" placeholder="ex.: 13,45"></div>
      <div class="field-row"><div class="field"><label>Cotas compradas (opcional)</label><input name="cotas" inputmode="decimal" placeholder="ex.: 0,27"></div><div class="field" id="puField"><label>Preço por cota (opcional)</label><input name="pu" inputmode="decimal" placeholder="ex.: 512,30"></div></div>
      <p class="muted small" id="cotasInfo"></p>`}
      <p class="muted small" id="tesInfo"></p>
    </div>
    ${resgate ? `<div class="move-info"><span id="moveHas"></span><button type="button" class="link" id="moveAll">tirar tudo</button></div>` : ''}
    <p class="muted small">${resgate ? 'O valor tirado volta para o seu dinheiro do mês (aparece no Balanço como “Resgatou”).' : 'Sai do seu dinheiro do mês e entra no total investido.'}</p>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">${resgate ? 'Tirar' : 'Colocar'}</button></div></div>`,
    (action, fd) => {
      const cat = fd.get('cat');
      const valor = parseAmount(String(fd.get('valor')).trim());
      if (!valor) { toast('Digite o valor'); return false; }
      const tes = isTesouroCat(cat);
      let titulo = tes ? fd.get('titulo') : null;
      if (titulo === '__outro') titulo = String(fd.get('tituloNome') || '').trim() || null;
      if (resgate && tes && titulo && held.length) {
        if (valor > hasTit(titulo) + 0.005) { toast(`Você só tem ${money(hasTit(titulo))} em ${titulo}`); return false; }
      } else if (resgate && valor > has(cat) + 0.005) { toast(`Você só tem ${money(has(cat))} em ${catById(cat).nome}`); return false; }
      const c = catById(cat);
      const created = addExpense({ desc: titulo || c.nome, valor, data: fd.get('data'), cat, metodo: '', resgate });
      if (!resgate && !tes && readRend) {
        const r = readRend(), base = catRend(cat);
        state.rend = state.rend || {};
        if (!state.rend[cat] && !DEFAULT_REND[cat]) state.rend[cat] = { ...r, isento: false }; // primeira vez: vira o padrão
        else if (r.ind !== base.ind || r.pct !== base.pct) created[0].rend = r;             // taxa diferente só neste aporte
        save();
      }
      if (tes && titulo) {
        const g = created[0], t = tesouroByName(titulo);
        g.titulo = titulo;
        const tx = resgate ? null : parseFloat(String(fd.get('taxa') || '').replace(',', '.'));
        if (tx != null && !isNaN(tx)) g.taxa = tx;
        const puPago = resgate ? null : parseAmount(String(fd.get('pu') || '').trim());
        const cotas = resgate ? null : parseFloat(String(fd.get('cotas') || '').replace(/\./g, '').replace(',', '.'));
        if (cotas > 0) g.cotas = cotas;
        if (puPago) g.pu = puPago;
        const pu = t && (resgate ? t.puVenda : t.puCompra);
        // quantidade de títulos: operação de hoje usa o preço oficial do dia; datas passadas usam a taxa informada
        if (!puPago && !g.cotas && pu && g.data === isoDate(new Date())) g.qtd = Math.round(valor / pu * 1e6) / 1e6;
        save();
        if (!resgate && g.data !== isoDate(new Date()) && g.taxa == null && !g.pu && !g.cotas) setTimeout(() => toast('Sem a taxa da compra não dá para calcular a valorização — dá para completar depois no Extrato'), 3200);
      }
      render();
      toast(resgate ? `${money(valor)} tirado de ${c.nome}` : `${money(valor)} colocado em ${c.nome}`, 'desfazer', () => {
        state.gastos = state.gastos.filter(g => g.id !== created[0].id); save(); render();
      });
    });
  const s = $('#sheetForm select[name=cat]'), v = $('#sheetForm input[name=valor]');
  const ts = $('#sheetForm select[name=titulo]'), tx = $('#sheetForm input[name=taxa]');
  let readRend = null;
  if (!resgate) {
    readRend = bindRendFields($('#rendBox'), 'r_');
    const setRend = () => {
      const r = catRend(s.value), box = $('#rendBox');
      box.hidden = isTesouroCat(s.value);
      $('select[name=r_ind]', box).value = r.ind;
      $('input[name=r_pct]', box).value = r.pct ? String(r.pct).replace('.', ',') : '';
      $('select[name=r_ind]', box).dispatchEvent(new Event('input'));
      $('input[name=r_pct]', box).dispatchEvent(new Event('input'));
    };
    s.addEventListener('change', setRend); setRend();
  }
  const useTit = () => isTesouroCat(s.value) && (resgate ? held.length > 0 : true);
  const avail = () => useTit() && resgate ? hasTit(ts.value) : has(s.value);
  const upd = () => {
    const tes = useTit();
    $('#tesBox').hidden = !tes;
    if (tes) {
      $('#tesOutro').hidden = ts.value !== '__outro';
      const t = tesouroByName(ts.value);
      const passado = $('#sheetForm input[name=data]').value < isoDate(new Date());
      if (tx) {
        // compra de hoje: já vem a taxa de hoje; compra antiga: a pessoa informa a taxa que pegou
        const hojeTx = t && t.taxaCompra != null ? String(t.taxaCompra).replace('.', ',') : '';
        if (!passado) tx.value = hojeTx; else if (tx.value === hojeTx || tx.dataset.auto === '1') tx.value = '';
        tx.dataset.auto = passado ? '' : '1';
        $('#taxaLbl').textContent = passado ? 'Taxa que você pegou na compra (%)' : 'Taxa da compra (% — já vem a de hoje)';
        tx.placeholder = passado ? 'veja no extrato da corretora' : 'ex.: 13,45';
      }
      if (tx && ts.value === '__outro') tx.value = '';
      $('#tesInfo').innerHTML = t ? [escapeHtml(TES_TIPOS[t.tipo].sobre), `Vence em ${parseISO(t.vencimento).toLocaleDateString('pt-BR')}.`, !resgate && t.minimo ? `Mínimo hoje: ${money(t.minimo)}.` : '', resgate && t.taxaVenda != null ? `Se vender hoje: ${taxaTexto(t.tipo, t.taxaVenda)} (o valor pode variar até o vencimento).` : ''].filter(Boolean).join(' ')
        : (!TESOURO ? 'Sem internet para buscar as taxas agora — digite o nome e a taxa.' : '');
    }
    if (resgate) $('#moveHas').textContent = `Você tem ${money(avail())} aí`;
  };
  s.addEventListener('change', upd);
  if (ts) ts.addEventListener('change', upd);
  $('#sheetForm input[name=data]').addEventListener('change', upd);
  const ci = $('#cotasInfo');
  if (ci) {
    const updC = () => {
      const t = tesouroByName(ts.value), val = parseAmount(String(v.value).trim());
      const ct = parseFloat(String($('#sheetForm input[name=cotas]').value).replace(/\./g, '').replace(',', '.'));
      const puIn = parseAmount(String($('#sheetForm input[name=pu]').value).trim());
      const hoje = $('#sheetForm input[name=data]').value === isoDate(new Date());
      if (val && ct > 0) ci.textContent = `= ${money(val / ct)} por cota.`;
      else if (val && puIn) ci.textContent = `= ${cotasFmt(val / puIn)}.`;
      else if (val && hoje && t && t.puCompra) ci.textContent = `Com ${money(val)} você compra ≈ ${cotasFmt(val / t.puCompra)} (1 cota hoje custa ${money(t.puCompra)}).`;
      else ci.textContent = hoje ? '' : 'Com a quantidade de cotas ou o preço por cota (estão no extrato da corretora), o cálculo fica exato. Sem eles, uso a taxa.';
    };
    ['input', 'change'].forEach(ev => $$('#sheetForm input').forEach(i => i.addEventListener(ev, updC)));
    ts.addEventListener('change', updC); updC();
  }
  upd();
  if (resgate) $('#moveAll').onclick = () => { v.value = String(avail()).replace('.', ','); };
}

function rendFields(r, prefix = '') {
  return `<div class="field-row rend-row">
      <div class="field"><label>Rende como?</label><select name="${prefix}ind">${Object.entries(REND_TIPOS).map(([k, t]) => `<option value="${k}" ${k === r.ind ? 'selected' : ''}>${t.nome}</option>`).join('')}</select></div>
      <div class="field" data-pct><label data-pct-label>${REND_TIPOS[r.ind].label}</label><input name="${prefix}pct" inputmode="decimal" value="${r.pct ? String(r.pct).replace('.', ',') : ''}"></div>
    </div>
    <p class="muted small" data-rend-info></p>`;
}
function bindRendFields(form, prefix = '') {
  const sel = $(`select[name=${prefix}ind]`, form), pct = $(`input[name=${prefix}pct]`, form);
  const box = $('[data-pct]', form), lab = $('[data-pct-label]', form), info = $('[data-rend-info]', form);
  const upd = (changed) => {
    const t = REND_TIPOS[sel.value];
    box.hidden = !t.label; lab.textContent = t.label;
    if (changed) pct.value = t.pct ? String(t.pct) : '';
    const r = { ind: sel.value, pct: parseFloat(String(pct.value).replace(',', '.')) || 0 };
    const a = annualRate(r), m = mercado();
    const ref = [m.cdi != null ? `CDI hoje ${pctFmt(m.cdi)}%` : '', m.selic != null ? `Selic ${pctFmt(m.selic)}%` : '', m.ipca != null ? `IPCA 12m ${pctFmt(m.ipca)}%` : ''].filter(Boolean).join(' · ');
    info.innerHTML = [t.ex, a != null ? `≈ <b>${pctFmt(Math.round(a * 100) / 100)}% ao ano</b> → R$ 1.000 vira ≈ ${money(1000 * (1 + a / 100))} em 1 ano (antes do IR).` : (sel.value !== 'nenhum' && !TESOURO ? 'Sem internet para buscar o CDI/Selic agora.' : ''), ref].filter(Boolean).join(' ');
  };
  sel.addEventListener('change', () => upd(true));
  pct.addEventListener('input', () => upd(false));
  upd(false);
  return () => ({ ind: sel.value, pct: parseFloat(String(pct.value).replace(',', '.')) || 0 });
}
function openRend(catId) {
  const c = catById(catId), r = catRend(catId);
  openSheet(`<h3>${c.emoji} Quanto rende ${escapeHtml(c.nome)}?</h3>
    <p class="muted small">Olhe no app do banco (ex.: “100% do CDI”). Eu uso a taxa de hoje para estimar quanto seu dinheiro vale. Vale para todos os aportes daqui, menos os que você marcou com outra taxa.</p>
    ${rendFields(r)}
    <label class="check"><input type="checkbox" name="isento" ${isentoIR(r, c) ? 'checked' : ''}> Isento de imposto de renda (LCI, LCA, poupança)</label>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      const v = read();
      state.rend = state.rend || {};
      state.rend[catId] = { ...v, isento: !!fd.get('isento') };
      save(); render(); toast('Rentabilidade salva');
    });
  const read = bindRendFields($('#sheetForm'));
}

function openSaldo(catId) {
  const c = catById(catId);
  const p = investPositions().find(x => x.c.id === catId) || { aportado: 0, atual: null };
  openSheet(`<h3>${c.emoji} ${escapeHtml(c.nome)}</h3>
    <p class="muted small">Você aplicou <b>${money(p.aportado)}</b> aqui (aportes − resgates). Abra o app do banco/corretora e informe quanto tem hoje — eu calculo o rendimento. Novos aportes e resgates são somados a partir daqui.</p>
    <div class="field"><label>Quanto tem hoje (R$)</label><input name="valor" inputmode="decimal" value="${p.atual != null ? String(p.atual).replace('.', ',') : ''}" placeholder="ex.: ${String(Math.round(p.aportado * 1.01)).replace('.', ',')}"></div>
    <div class="sheet-actions">${p.saldo ? '<button class="btn danger" value="delete">Limpar saldo</button>' : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      state.saldos = state.saldos || {};
      if (action === 'delete') { delete state.saldos[catId]; save(); render(); return; }
      const v = parseAmount(String(fd.get('valor')).trim());
      if (v == null) { toast('Valor inválido'); return false; }
      state.saldos[catId] = { valor: v, data: isoDate(new Date()), ts: Date.now() };
      save(); render(); toast('Saldo atualizado');
    });
}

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
  const t0 = tipoOf(g);
  const hoje = isoDate(new Date()), d = new Date(), ontem = isoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
  const quando = g.data === hoje ? 'hoje' : g.data === ontem ? 'ontem' : 'outra';
  // categorias em grade de badges: as do mesmo tipo primeiro
  const ordem = [t0, ...Object.keys(TIPOS).filter(t => t !== t0)];
  const grade = ordem.map(t => `<span class="tipo-t">${TIPOS[t].plural}</span>` + sortedCats(t).map(c => `<label><input type="radio" name="cat" value="${c.id}" ${c.id === g.cat ? 'checked' : ''}>${badge(c)}<span>${escapeHtml(c.nome)}</span></label>`).join('')).join('');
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
    ${g.titulo || isTesouroCat(g.cat) ? `<div class="field-row"><div class="field"><label>Título do Tesouro</label><input name="titulo" list="tesNomes" value="${escapeHtml(g.titulo || '')}" placeholder="ex.: Tesouro IPCA+ 2035"><datalist id="tesNomes">${(TESOURO ? TESOURO.titulos : []).map(t => `<option value="${escapeHtml(t.nome)}">`).join('')}</datalist></div><div class="field"><label>Taxa da compra (%)</label><input name="taxa" inputmode="decimal" value="${g.taxa != null ? String(g.taxa).replace('.', ',') : ''}" placeholder="ex.: 13,45"></div></div><div class="field-row"><div class="field"><label>Cotas</label><input name="cotas" inputmode="decimal" value="${g.cotas ? String(g.cotas).replace('.', ',') : ''}" placeholder="opcional"></div><div class="field"><label>Preço por cota</label><input name="pu" inputmode="decimal" value="${g.pu ? String(g.pu).replace('.', ',') : ''}" placeholder="opcional"></div></div>` : ''}
    <label class="check" id="resgateRow" ${t0 === 'invest' ? '' : 'hidden'}><input type="checkbox" name="resgate" ${g.resgate ? 'checked' : ''}> É um resgate (tirei dinheiro do investimento)</label>
    <div class="field"><label for="fNota">Notas</label><textarea id="fNota" name="nota" placeholder="opcional">${escapeHtml(g.nota || '')}</textarea></div>
    <div class="sheet-actions"><button class="btn danger" value="delete">${ic('lixo', 'ic-sm')}Excluir${g.grupo ? ' parcelas' : ''}</button><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') {
        const removed = state.gastos.filter(x => g.grupo ? x.grupo === g.grupo && x.data >= g.data : x.id === g.id);
        const ids = new Set(removed.map(x => x.id));
        state.gastos = state.gastos.filter(x => !ids.has(x.id));
        save(); render();
        toast(removed.length > 1 ? `${removed.length} parcelas excluídas` : 'Excluído', 'desfazer', () => { state.gastos.push(...removed); save(); render(); });
        return;
      }
      const valor = parseAmount(fd.get('valor').trim());
      if (!valor) { toast('Valor inválido'); return false; }
      const newCat = fd.get('cat'), oldCat = g.cat, oldValor = g.valor, oldData = g.data;
      Object.assign(g, { desc: fd.get('desc').trim(), valor, data: fd.get('data'), cat: newCat, metodo: fd.get('metodo'), nota: fd.get('nota').trim() });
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
// pílula que desliza até a aba ativa
function moverIndicador() {
  const ind = $('#tabInd'), t = $('.tab.active');
  if (!ind || !t) return;
  requestAnimationFrame(() => { ind.style.left = t.offsetLeft + 'px'; ind.style.width = t.offsetWidth + 'px'; });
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

// ───────────────────────── Segurança: bloqueio com PIN ─────────────────────────
// O PIN nunca é guardado: só um hash PBKDF2 (SHA-256, 150 mil voltas) com sal aleatório, neste aparelho.
const PIN_KEY = 'gastos.pin';
const pinSalvo = () => { try { return JSON.parse(localStorage.getItem(PIN_KEY)); } catch { return null; } };
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function hashPin(pin, sal) {
  const chave = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: 150000 }, chave, 256));
}
async function guardarPin(pin) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  localStorage.setItem(PIN_KEY, JSON.stringify({ v: 1, sal: b64(sal), hash: await hashPin(pin, sal), n: pin.length }));
}
async function conferePin(pin) {
  const p = pinSalvo();
  return !!p && (await hashPin(pin, deB64(p.sal))) === p.hash;
}
// Teclado numérico reutilizado no bloqueio e para criar/trocar o PIN
function tecladoPin(el, pontosEl, n, aoCompletar) {
  let dig = '';
  const pontos = () => { pontosEl.innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < dig.length ? 'cheio' : ''}"></i>`).join(''); };
  const teclar = k => {
    if (k === 'apagar') dig = dig.slice(0, -1);
    else if (dig.length < n) dig += k;
    pontos();
    if (dig.length === n) { const d = dig; dig = ''; setTimeout(() => { pontos(); aoCompletar(d); }, 120); }
  };
  el.innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'apagar'].map(k => k === '' ? '<span></span>'
    : `<button type="button" data-k="${k}" aria-label="${k === 'apagar' ? 'Apagar' : k}">${k === 'apagar' ? ic('esq') : k}</button>`).join('');
  $$('button', el).forEach(b => b.onclick = () => { if (navigator.vibrate) navigator.vibrate(5); teclar(b.dataset.k); });
  pontos();
  return { teclar, limpar: () => { dig = ''; pontos(); } };
}
const bloqueio = { erros: 0, ate: 0, escondidoEm: 0 };
function bloquear() {
  const p = pinSalvo();
  if (!p || RAPIDO || !$('#bloqueio').hidden) return;
  const tela = $('#bloqueio');
  tela.hidden = false;
  document.body.classList.add('bloqueado');
  $('#blqSub').textContent = '';
  const t = tecladoPin($('#blqTeclado'), $('#blqPontos'), p.n || 4, async pin => {
    if (Date.now() < bloqueio.ate) return;
    if (await conferePin(pin)) {
      bloqueio.erros = 0;
      tela.hidden = true; document.body.classList.remove('bloqueado');
      return;
    }
    bloqueio.erros++;
    if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
    $('#blqPontos').classList.remove('treme'); void $('#blqPontos').offsetWidth; $('#blqPontos').classList.add('treme');
    if (bloqueio.erros >= 5) { bloqueio.ate = Date.now() + 30000; $('#blqSub').textContent = 'Muitas tentativas. Espere 30 segundos.'; setTimeout(() => { $('#blqSub').textContent = ''; bloqueio.erros = 0; }, 30000); }
    else $('#blqSub').textContent = 'PIN errado. Tente de novo.';
  });
  window.onkeydown = e => { if (tela.hidden) { window.onkeydown = null; return; } if (/^\d$/.test(e.key)) t.teclar(e.key); else if (e.key === 'Backspace') t.teclar('apagar'); };
}
// Criar ou trocar o PIN: digita duas vezes
function openPin(trocar) {
  openSheet(`<h3>${ic('cadeado')}${trocar ? 'Trocar o PIN' : 'Criar um PIN'}</h3>
    <div class="seg pin-tam" role="group" aria-label="Tamanho do PIN"><button type="button" data-n="4" class="sel">4 números</button><button type="button" data-n="6">6 números</button></div>
    <p class="blq-sub center" id="pinMsg">Digite o novo PIN</p>
    <div class="pin-pontos" id="pinPontos" aria-hidden="true"></div>
    <div class="teclado-pin" id="pinTeclado"></div>
    <p class="muted small center">Se esquecer o PIN, só dá para entrar apagando os dados deste aparelho. Mantenha um backup em dia.</p>
    <div class="sheet-actions"><span></span><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button></div></div>`, () => {});
  let n = 4, primeiro = null;
  const iniciar = () => { primeiro = null; $('#pinMsg').textContent = 'Digite o novo PIN'; tecladoPin($('#pinTeclado'), $('#pinPontos'), n, async pin => {
    if (!primeiro) { primeiro = pin; $('#pinMsg').textContent = 'Digite de novo para confirmar'; return; }
    if (pin !== primeiro) { primeiro = null; $('#pinMsg').textContent = 'Os PINs não batem. Digite o novo PIN'; if (navigator.vibrate) navigator.vibrate([30, 40, 30]); return; }
    await guardarPin(pin);
    $('#sheet').close(); renderSettings(); toast('PIN salvo: o app vai pedir ao abrir', null, null, 'cadeado');
  }); };
  $$('#sheetForm .pin-tam button').forEach(b => b.onclick = () => { n = +b.dataset.n; $$('#sheetForm .pin-tam button').forEach(x => x.classList.toggle('sel', x === b)); iniciar(); });
  iniciar();
}
function esqueciPin() {
  if (!confirm('Sem o PIN, a única saída é apagar os dados deste aparelho (depois você pode restaurar um backup). Apagar tudo e tirar o PIN?')) return;
  if (!confirm('Tem certeza? Os lançamentos deste aparelho serão apagados.')) return;
  try { localStorage.removeItem(PIN_KEY); localStorage.removeItem(KEY); } catch { /* ok */ }
  state = freshState(); save();
  $('#bloqueio').hidden = true; document.body.classList.remove('bloqueado');
  render(); toast('Dados apagados e PIN removido. Restaure um backup em Ajustes.', null, null, 'info');
}

// ───────────────────────── Dados mais seguros ─────────────────────────
// Pede ao navegador para não apagar os dados sozinho e lembra do backup depois de 14 dias.
async function protegerDados() {
  if (!navigator.storage || !navigator.storage.persist) return null;
  try { return (await navigator.storage.persisted()) || (await navigator.storage.persist()); } catch { return null; }
}
async function renderPersist() {
  const el = $('#persistInfo');
  if (!el) return;
  const ok = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted().catch(() => null) : null;
  el.textContent = ok ? 'Protegido: o navegador não apaga seus dados sozinho.' : NATIVO ? 'Dados guardados dentro do app. Faça backup de vez em quando.' : 'O navegador pode limpar dados sem uso. Instale o app ou faça backup.';
}
const diasSemBackup = () => {
  let ub = 0; try { ub = +localStorage.getItem('gastos.ultimoBackup') || 0; } catch { /* ok */ }
  const desde = ub || Math.min(...state.gastos.map(g => g.criado || Date.now()), Date.now());
  return Math.floor((Date.now() - desde) / 864e5);
};
function renderAvisoBackup() {
  const el = $('#avisoBackup');
  if (!el) return;
  let adiado = 0; try { adiado = +localStorage.getItem('gastos.backupAdiado') || 0; } catch { /* ok */ }
  const dias = diasSemBackup();
  const mostrar = !ui.demo && !RAPIDO && state.gastos.length >= 10 && dias >= 14 && Date.now() > adiado;
  el.hidden = !mostrar;
  if (!mostrar) return;
  el.innerHTML = `${ic('escudo')}<span><b>${dias} dias sem backup.</b> Seus dados ficam só neste aparelho.</span><button type="button" id="backupAgora">Salvar</button><button type="button" class="fechar" id="backupDepois" aria-label="Lembrar depois">${ic('x', 'ic-sm')}</button>`;
  $('#backupAgora').onclick = () => $('#exportJson').click();
  $('#backupDepois').onclick = () => { try { localStorage.setItem('gastos.backupAdiado', String(Date.now() + 3 * 864e5)); } catch { /* ok */ } el.hidden = true; };
}

// ───────────────────────── Orçamento geral do mês ─────────────────────────
const orcamentoMes = () => +state.orcamentoMes > 0 ? +state.orcamentoMes : state.categorias.reduce((a, c) => a + (+c.orcamento || 0), 0);
function openOrcamento() {
  const atual = +state.orcamentoMes || 0;
  const soma = state.categorias.reduce((a, c) => a + (+c.orcamento || 0), 0);
  openSheet(`<h3>${ic('alvo')}Orçamento do mês</h3>
    <p class="muted small">Quanto você quer gastar no mês, no total. O app avisa quando chegar em 80% e quando passar.${soma ? ` A soma dos orçamentos das categorias dá ${money(soma)}.` : ''}</p>
    <div class="valor-grande"><span>R$</span><input name="valor" inputmode="numeric" value="${(atual || soma || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}" aria-label="Orçamento do mês em reais" data-moeda></div>
    <div class="sheet-actions">${atual ? `<button class="btn ghost" value="delete" formnovalidate>${soma ? 'Usar a soma das categorias' : 'Tirar orçamento'}</button>` : '<span></span>'}<div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Salvar</button></div></div>`,
    (action, fd) => {
      if (action === 'delete') { delete state.orcamentoMes; save(); render(); return; }
      const v = parseAmount(String(fd.get('valor')).trim());
      if (v == null) { toast('Valor inválido'); return false; }
      state.orcamentoMes = v; save(); render(); toast(`Orçamento de ${money(v)} por mês`, null, null, 'alvo');
    });
  bindMoeda($('#sheetForm [data-moeda]'));
}
// Depois de lançar: avisa uma vez por mês ao chegar em 80% e ao passar de 100%
function avisoOrcamento() {
  const s = monthStats(hojeKey());
  if (!s.budget) return '';
  const pct = s.total / s.budget, mk = hojeKey();
  state.avisosOrc = state.avisosOrc || {};
  const ja = state.avisosOrc[mk] || 0;
  if (pct >= 1 && ja < 100) { state.avisosOrc[mk] = 100; save(); return ` · passou do orçamento do mês (${money(s.budget)})`; }
  if (pct >= 0.8 && ja < 80) { state.avisosOrc[mk] = 80; save(); return ` · ${Math.round(pct * 100)}% do orçamento do mês`; }
  return '';
}

// ───────────────────────── Recorrências ─────────────────────────
// Procura o que se repete todo mês (uma vez por mês, valor parecido) e ainda não é lançamento fixo.
const chaveDesc = d => norm(d).replace(/\s*\(\d+\/\d+\)$/, '').replace(/#[^\s#]+/g, '').replace(/\s+/g, ' ').trim();
function recorrentes() {
  const hoje = hojeKey();
  const meses = [4, 3, 2, 1, 0].map(i => shiftMonth(hoje, -i));
  const grupos = {};
  for (const g of state.gastos) {
    if (g.fixo || g.grupo || g.transf || g.auto || tipoOf(g) === 'invest') continue;
    const k = g.data.slice(0, 7);
    if (!meses.includes(k)) continue;
    const ch = chaveDesc(g.desc);
    if (ch) (grupos[ch] || (grupos[ch] = [])).push(g);
  }
  const jaFixos = new Set(state.fixos.map(f => chaveDesc(f.desc)));
  const ignorar = new Set(state.recorrIgnorar || []);
  const out = [];
  for (const [ch, gs] of Object.entries(grupos)) {
    if (jaFixos.has(ch) || ignorar.has(ch)) continue;
    const porMes = {};
    for (const g of gs) (porMes[g.data.slice(0, 7)] || (porMes[g.data.slice(0, 7)] = [])).push(g);
    const fechados = Object.keys(porMes).filter(m => m !== hoje);
    if (fechados.length < 3 || Object.values(porMes).some(l => l.length > 1)) continue;   // compra do dia a dia não é conta fixa
    const vals = gs.map(g => g.valor).sort((a, b) => a - b), med = vals[Math.floor(vals.length / 2)];
    if (vals.some(v => Math.abs(v - med) > med * 0.15)) continue;
    const dias = gs.map(g => +g.data.slice(8)).sort((a, b) => a - b);
    const ult = [...gs].sort((a, b) => b.data.localeCompare(a.data))[0];
    out.push({ chave: ch, desc: ult.desc.replace(/\s*\(\d+\/\d+\)$/, ''), valor: ult.valor, dia: dias[Math.floor(dias.length / 2)], cat: ult.cat, metodo: ult.metodo || '', meses: Object.keys(porMes).length, jaEsteMes: !!porMes[hoje] });
  }
  return out.sort((a, b) => b.valor - a.valor);
}
function virarFixo(r) {
  const f = { id: uid(), desc: r.desc, valor: r.valor, dia: r.dia, cat: r.cat, metodo: r.metodo, inicio: hojeKey() };
  state.fixos.push(f);
  if (r.jaEsteMes) state.fixosLancados[`${f.id}@${hojeKey()}`] = true;   // este mês já foi anotado
  save(); runRecurring(); render();
  toast(`${r.desc} virou lançamento fixo (todo dia ${r.dia})`, 'desfazer', () => { state.fixos = state.fixos.filter(x => x !== f); save(); render(); }, 'repetir');
}
function ignorarRecorrente(r) {
  state.recorrIgnorar = [...new Set([...(state.recorrIgnorar || []), r.chave])];
  save(); render();
}
function sugestoesHtml(lista, max = 3) {
  return lista.slice(0, max).map((r, i) => `<div class="sugestao" data-i="${i}">${badge(catById(r.cat), 'sm')}<span class="sug-t"><b>${escapeHtml(r.desc)}</b><small>apareceu em ${r.meses} meses · ${money(r.valor)} · por volta do dia ${r.dia}</small></span><button type="button" class="btn small solid" data-sug="fixo">Virar fixo</button><button type="button" class="icon-btn" data-sug="ignorar" aria-label="Ignorar ${escapeHtml(r.desc)}">${ic('x', 'ic-sm')}</button></div>`).join('');
}
function bindSugestoes(el, lista) {
  $$('.sugestao', el).forEach(d => {
    const r = lista[+d.dataset.i];
    $('[data-sug=fixo]', d).onclick = () => virarFixo(r);
    $('[data-sug=ignorar]', d).onclick = () => ignorarRecorrente(r);
  });
}

// ───────────────────────── Próximos 30 dias ─────────────────────────
function proximos30() {
  const hoje = new Date(), h0 = isoDate(hoje);
  const fim = isoDate(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 30));
  const ev = [];
  for (const f of state.fixos) {
    for (const off of [0, 1]) {
      const mk = shiftMonth(hojeKey(), off);
      if (state.fixosLancados[`${f.id}@${mk}`] || (f.inicio && mk < f.inicio)) continue;
      const d = `${mk}-${pad(Math.min(f.dia || 1, daysInMonth(mk)))}`;
      if (d >= h0 && d <= fim) ev.push({ data: d, desc: f.desc, valor: f.valor, cat: catById(f.cat), tipo: tipoCat(catById(f.cat)), tag: 'fixo' });
    }
  }
  const temCartao = !!state.cartao;
  for (const g of state.gastos) {
    if (g.data <= h0 || g.data > fim || tipoOf(g) !== 'gasto') continue;
    if (temCartao && g.metodo === 'credito') continue;   // já está na fatura
    ev.push({ data: g.data, desc: g.desc, valor: g.valor, cat: catById(g.cat), tipo: 'gasto', tag: g.grupo ? 'parcela' : 'agendado' });
  }
  if (temCartao) {
    const { aberta, fechada } = faturas();
    for (const f of [fechada, aberta]) if (f.valor > 0 && !f.paga && f.vence >= h0 && f.vence <= fim) ev.push({ data: f.vence, desc: `Fatura ${state.cartao.nome || 'do cartão'}`, valor: f.valor, cat: { emoji: '💳', id: 'cartao-reserva' }, tipo: 'gasto', tag: f === aberta ? 'fatura aberta' : 'fatura fechada' });
  }
  return ev.sort((a, b) => a.data.localeCompare(b.data));
}
function renderProximos(el) {
  const ev = proximos30();
  const rec = recorrentes();
  const sai = sum(ev.filter(e => e.tipo === 'gasto')), entra = sum(ev.filter(e => e.tipo === 'entrada'));
  const emDias = d => { const n = Math.round((parseISO(d) - parseISO(isoDate(new Date()))) / 864e5); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`; };
  el.innerHTML = `<div class="card-head"><h2>${ic('calendario')}Próximos 30 dias</h2></div>
    ${ev.length ? `<p class="muted small" style="margin:-6px 0 8px">Sai <b class="sensivel">${money(sai)}</b>${entra ? ` · entra <b class="sensivel">${money(entra)}</b>` : ''}</p>
    <ul class="tx-list prox-lista">${ev.map((e, i) => `<li class="tx prox" style="--i:${i}"><div class="tx-row">${badge(e.cat)}<div class="info"><div class="d">${escapeHtml(e.desc)}</div><div class="meta">${dataCurta(e.data)} · ${emDias(e.data)} · ${e.tag}</div></div><div class="amt ${e.tipo === 'entrada' ? 'in' : ''}">${moneyHtml(e.valor, { compacto: true, mais: e.tipo === 'entrada' })}</div></div></li>`).join('')}</ul>`
      : `<p class="muted small" style="margin:-6px 0 0">Nada agendado. Cadastre contas fixas em Ajustes para ver o que vem por aí.</p>`}
    ${rec.length ? `<div class="sug-wrap"><p class="sug-h">${ic('repetir', 'ic-sm')}Parece conta fixa</p>${sugestoesHtml(rec, 2)}</div>` : ''}`;
  bindSugestoes(el, rec);
}

// ───────────────────────── Busca avançada no Extrato ─────────────────────────
const tagsDe = g => ((g.desc || '') + ' ' + (g.nota || '')).match(/#[\p{L}\p{N}_-]+/gu) || [];
function todasTags() {
  const n = {};
  for (const g of state.gastos) for (const t of tagsDe(g)) { const k = t.toLowerCase(); n[k] = (n[k] || 0) + 1; }
  return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([t]) => t);
}
function filtroAtivo() {
  const f = ui.filtro || {};
  return [f.min != null, f.max != null, !!f.tag, (ui.periodo === 'custom') && (f.de || f.ate)].filter(Boolean).length;
}
function openFiltros() {
  const f = ui.filtro || {};
  const tags = todasTags().slice(0, 16);
  const hoje = isoDate(new Date());
  openSheet(`<h3>${ic('filtro')}Filtros do extrato</h3>
    <div class="rotulo">Período</div>
    <div class="field-row"><div class="field"><label for="fDe">De</label><input id="fDe" type="date" name="de" value="${f.de || `${ui.month}-01`}"></div><div class="field"><label for="fAte">Até</label><input id="fAte" type="date" name="ate" value="${f.ate || hoje}"></div></div>
    <div class="rotulo">Valor</div>
    <div class="field-row"><div class="field"><label for="fMin">Mínimo (R$)</label><input id="fMin" name="min" inputmode="decimal" value="${f.min != null ? String(f.min).replace('.', ',') : ''}" placeholder="ex.: 100"></div><div class="field"><label for="fMax">Máximo (R$)</label><input id="fMax" name="max" inputmode="decimal" value="${f.max != null ? String(f.max).replace('.', ',') : ''}" placeholder="sem limite"></div></div>
    <div class="rotulo">Tags</div>
    ${tags.length ? `<div class="chips-escolha" role="radiogroup" aria-label="Tag"><label class="chip"><input type="radio" name="tag" value="" ${!f.tag ? 'checked' : ''}>Todas</label>${tags.map(t => `<label class="chip"><input type="radio" name="tag" value="${escapeHtml(t)}" ${f.tag === t ? 'checked' : ''}>${escapeHtml(t)}</label>`).join('')}</div>`
      : `<p class="muted small">Escreva <b>#tag</b> no lançamento para agrupar (ex.: <b>almoço 40 #viagem</b>) e filtre por ela aqui.</p>`}
    <div class="sheet-actions"><button class="btn ghost" value="limpar" formnovalidate>Limpar</button><div class="right"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn solid" value="save">Aplicar</button></div></div>`,
    (action, fd) => {
      if (action === 'limpar') { ui.filtro = {}; if (ui.periodo === 'custom') ui.periodo = 'mes'; renderList(); return; }
      const num = k => { const v = String(fd.get(k) || '').trim(); return v ? parseAmount(v) : null; };
      ui.filtro = { de: fd.get('de') || '', ate: fd.get('ate') || '', min: num('min'), max: num('max'), tag: fd.get('tag') || '' };
      if (ui.filtro.min != null && ui.filtro.max != null && ui.filtro.min > ui.filtro.max) { toast('O mínimo está maior que o máximo'); return false; }
      ui.periodo = 'custom';
      renderList();
    });
}

// ───────────────────────── Retrospectiva do mês ─────────────────────────
// Desenha um cartão 1080×1350 no canvas (total, 3 maiores categorias, quanto sobrou) para salvar ou compartilhar.
async function desenharRetro(key) {
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  try { await Promise.all(['800 120px Manrope', '600 40px Manrope'].map(f => document.fonts.load(f))); } catch { /* usa a fonte do sistema */ }
  const F = (peso, tam) => `${peso} ${tam}px Manrope, system-ui, sans-serif`;
  const s = monthStats(key), b = balanceOf(key), cats = byCategory(s.items).slice(0, 3);
  // fundo obsidiana com brilho índigo
  c.fillStyle = '#06070A'; c.fillRect(0, 0, W, H);
  let g = c.createRadialGradient(W * 0.85, 0, 0, W * 0.85, 0, W * 0.95);
  g.addColorStop(0, 'rgba(123,108,255,.45)'); g.addColorStop(1, 'rgba(123,108,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  g = c.createRadialGradient(0, H, 0, 0, H, W * 0.8);
  g.addColorStop(0, 'rgba(76,155,255,.22)'); g.addColorStop(1, 'rgba(76,155,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const M = 88;
  c.fillStyle = '#B4B7C2'; c.font = F(700, 38); c.fillText('RETROSPECTIVA', M, 150);
  c.fillStyle = '#F4F4F6'; c.font = F(800, 72); c.fillText(monthName(key).replace(/^./, x => x.toUpperCase()), M, 236);
  c.fillStyle = '#848999'; c.font = F(600, 40); c.fillText('Você gastou', M, 380);
  const [int, cent] = s.total.toFixed(2).split('.');
  c.font = F(800, 150); c.fillStyle = '#F4F4F6';
  c.font = F(700, 64); const wR = c.measureText('R$ ').width; c.fillStyle = '#B4B7C2'; c.fillText('R$ ', M, 530);
  c.font = F(800, 150); c.fillStyle = '#F4F4F6'; const txtInt = (+int).toLocaleString('pt-BR'); c.fillText(txtInt, M + wR, 530);
  const wI = c.measureText(txtInt).width; c.font = F(700, 72); c.fillStyle = '#848999'; c.fillText(',' + cent, M + wR + wI + 4, 530);
  if (s.prevTotal > 0) {
    const pct = Math.round((s.total - s.prevTotal) / s.prevTotal * 100);
    c.font = F(700, 38); c.fillStyle = pct > 0 ? '#8F86FF' : '#3DDBA0';
    c.fillText(`${pct > 0 ? '↑' : '↓'} ${Math.abs(pct)}% ${pct > 0 ? 'a mais' : 'a menos'} que ${monthName(shiftMonth(key, -1), true)}`, M, 600);
  }
  // 3 maiores categorias com barras na cor da categoria
  c.fillStyle = '#848999'; c.font = F(700, 34); c.fillText('ONDE MAIS FOI', M, 720);
  const larg = W - 2 * M, max = cats.length ? cats[0].valor : 1;
  cats.forEach((x, i) => {
    const y = 790 + i * 118;
    c.font = F(500, 46); c.fillStyle = '#F4F4F6'; c.fillText(`${x.cat.emoji || ''}  ${x.cat.nome}`, M, y);
    c.font = F(700, 44); const v = money(x.valor); c.fillText(v, W - M - c.measureText(v).width, y);
    const cor = corCat(x.cat).startsWith('#') ? corCat(x.cat) : '#4A4F5E';
    c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.roundRect(M, y + 24, larg, 14, 7); c.fill();
    c.fillStyle = cor; c.beginPath(); c.roundRect(M, y + 24, Math.max(14, larg * x.valor / max), 14, 7); c.fill();
  });
  // rodapé: entrou e sobrou
  const yb = 1180;
  c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(M, yb - 70, larg, 2);
  const col = (rot, val, cor, x) => { c.font = F(600, 34); c.fillStyle = '#848999'; c.fillText(rot, x, yb); c.font = F(800, 52); c.fillStyle = cor; c.fillText(val, x, yb + 66); };
  if (b.entrou > 0) { col('Entrou', moneyShort(b.entrou), '#3DDBA0', M); col(b.sobrou >= 0 ? 'Sobrou' : 'Faltou', moneyShort(Math.abs(b.sobrou)), b.sobrou >= 0 ? '#F4F4F6' : '#FF6B7A', M + larg / 2); }
  else { col('Lançamentos', String(s.items.length), '#F4F4F6', M); col('Média por dia', moneyShort(s.total / Math.max(1, s.elapsed)), '#F4F4F6', M + larg / 2); }
  c.font = F(800, 30); c.fillStyle = '#8F86FF'; const marca = 'Gastos'; c.fillText(marca, W - M - c.measureText(marca).width, 150);
  return cv;
}
async function openRetro() {
  const key = ui.month;
  openSheet(`<h3>${ic('brilho')}Retrospectiva de ${MONTHS[+key.slice(5) - 1]}</h3>
    <div class="retro-img" id="retroImg"><div class="skel" style="aspect-ratio:4/5;border-radius:20px"></div></div>
    <div class="sheet-actions"><button class="btn" value="cancel" formnovalidate>Fechar</button><div class="right"><button type="button" class="btn" id="retroSalvar">${ic('baixar', 'ic-sm')}Salvar</button><button type="button" class="btn solid" id="retroShare">${ic('subir', 'ic-sm')}Compartilhar</button></div></div>`, () => {});
  const cv = await desenharRetro(key);
  const url = cv.toDataURL('image/png');
  $('#retroImg').innerHTML = `<img src="${url}" alt="Retrospectiva de ${monthName(key)}: gastou ${money(monthStats(key).total)}">`;
  const nome = `retrospectiva-${key}.png`;
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const arquivo = blob && typeof File !== 'undefined' ? new File([blob], nome, { type: 'image/png' }) : null;
  const podeShare = arquivo && navigator.canShare && navigator.canShare({ files: [arquivo] });
  $('#retroShare').hidden = !podeShare;
  $('#retroShare').onclick = () => navigator.share({ files: [arquivo], title: `Retrospectiva de ${monthName(key)}` }).catch(() => {});
  $('#retroSalvar').onclick = () => {
    if (NATIVO) { toast('No app, segure o dedo na imagem ou tire um print para salvar', null, null, 'info'); return; }
    const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  };
}

// ───────────────────────── Acessibilidade: gráficos em tabela ─────────────────────────
function tabelaAlt(titulo, cab, linhas) {
  if (!linhas.length) return '';
  return `<details class="tab-alt"><summary>${ic('extrato', 'ic-sm')}ver em tabela</summary><table><caption class="sr-only">${escapeHtml(titulo)}</caption><thead><tr>${cab.map(h => `<th scope="col">${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map((v, i) => i ? `<td class="num">${typeof v === 'number' ? money(v) : escapeHtml(v)}</td>` : `<th scope="row">${escapeHtml(v)}</th>`).join('')}</tr>`).join('')}</tbody></table></details>`;
}
function anexarTabela(el, html) {
  if (!el) return;
  let alvo = el.nextElementSibling;
  if (!alvo || !alvo.classList.contains('tab-alt-box')) { alvo = document.createElement('div'); alvo.className = 'tab-alt-box'; el.after(alvo); }
  const aberto = $('details', alvo) && $('details', alvo).open;
  alvo.innerHTML = html;
  if (aberto && $('details', alvo)) $('details', alvo).open = true;
}

// ───────────────────────── Boas-vindas e dados de exemplo ─────────────────────────
// Primeira vez (sem nenhum lançamento): 3 cartões curtos + "Ver com dados de exemplo".
function mostrarBoasVindas() {
  if (RAPIDO || state.onboarding || state.gastos.length) { if (!state.onboarding && state.gastos.length) { state.onboarding = 'visto'; save(); } return; }
  const ob = $('#onboarding'), slides = $('#obSlides');
  ob.hidden = false;
  const passo = () => Math.round(slides.scrollLeft / Math.max(1, slides.clientWidth));
  const atualizar = () => { const i = passo(); $$('#obDots button').forEach(b => b.classList.toggle('sel', +b.dataset.i === i)); $('#obComecar').textContent = i < 2 ? 'Continuar' : 'Começar'; };
  slides.addEventListener('scroll', atualizar, { passive: true });
  $$('#obDots button').forEach(b => b.onclick = () => slides.scrollTo({ left: +b.dataset.i * slides.clientWidth, behavior: calmo() ? 'auto' : 'smooth' }));
  const fechar = () => { ob.hidden = true; state.onboarding = 'visto'; save(); };
  $('#obComecar').onclick = () => { const i = passo(); if (i < 2) slides.scrollTo({ left: (i + 1) * slides.clientWidth, behavior: calmo() ? 'auto' : 'smooth' }); else { fechar(); $('#quickInput').focus(); } };
  $('#obExemplo').onclick = () => { fechar(); entrarExemplo(); };
  atualizar();
}
// Modo exemplo: carrega dados fictícios só na memória; seus dados continuam guardados e voltam ao sair.
function carregarScript(src) {
  return new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = erro; document.head.appendChild(s); });
}
function montarExemplo(ex) {
  const s = freshState();
  s.gastos = ex.gastos; s.fixos = ex.fixos; s.fixosLancados = ex.fixosLancados;
  for (const c of s.categorias) if (ex.orcamentos[c.id]) c.orcamento = ex.orcamentos[c.id];
  s.categorias.push(...ex.caixinhas);
  s.rend = Object.fromEntries(ex.caixinhas.map(c => [c.id, { ind: 'cdi', pct: 100 }]));
  s.metaInvest = ex.metaInvest; s.cartao = ex.cartao; s.onboarding = 'visto';
  return s;
}
async function entrarExemplo() {
  try { if (!window.dadosExemplo) await carregarScript('exemplo.js'); }
  catch { toast('Não consegui abrir os dados de exemplo', null, null, 'alerta'); return; }
  ui.demo = true;
  state = montarExemplo(window.dadosExemplo(new Date()));
  ui.month = hojeKey();
  document.body.classList.add('demo');
  $('#demoBar').hidden = false;
  go('home');
  toast('Dados de exemplo: explore à vontade, nada é salvo', null, null, 'brilho');
}
function sairExemplo() {
  ui.demo = false;
  state = load();
  document.body.classList.remove('demo');
  $('#demoBar').hidden = true;
  go('home');
  toast('De volta aos seus dados', null, null, 'ok');
}

// ───────────────────────── Inicialização ─────────────────────────
// Tela e código de versões diferentes: baixa tudo de novo e recarrega (no máximo 2 vezes seguidas)
function versaoTrocada() {
  const vTela = (document.querySelector('meta[name=versao-app]') || {}).content;
  let tent = 0;
  try { tent = +sessionStorage.getItem('gastos.recarga') || 0; } catch { /* sem armazenamento */ }
  if (vTela === VERSAO_APP || tent >= 2) { try { sessionStorage.removeItem('gastos.recarga'); } catch { } return false; }
  try { sessionStorage.setItem('gastos.recarga', String(tent + 1)); } catch { }
  const limpar = typeof caches !== 'undefined' ? caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))) : Promise.resolve();
  Promise.all(['./', 'index.html', 'app.js', 'styles.css', 'sw.js'].map(u => fetch(u, { cache: 'reload' }).catch(() => {})))
    .then(() => limpar).catch(() => {}).finally(() => location.reload());
  return true;
}

function init() {
  if (versaoTrocada()) return;
  ui.month = monthKey(new Date());
  bindSheetArrastar();
  // segurança: PIN ao abrir e ao voltar depois de 1 minuto fora
  bloquear();
  document.addEventListener('visibilitychange', () => { if (document.hidden) bloqueio.escondidoEm = Date.now(); else if (bloqueio.escondidoEm && Date.now() - bloqueio.escondidoEm > 60000) bloquear(); });
  $('#blqEsqueci').onclick = esqueciPin;
  $('#pinSwitch').onchange = async e => {
    if (e.target.checked) { e.target.checked = false; openPin(false); return; }
    if (!confirm('Tirar o PIN? O app vai abrir sem pedir senha.')) { e.target.checked = true; return; }
    try { localStorage.removeItem(PIN_KEY); } catch { /* ok */ }
    renderSettings(); toast('PIN removido', null, null, 'cadeado');
  };
  $('#pinTrocar').onclick = () => openPin(true);
  try { if (localStorage.getItem('gastos.ocultarAoAbrir') === '1') { document.body.classList.add('oculto'); localStorage.setItem('gastos.ocultar', '1'); } } catch { /* ok */ }
  $('#ocultarAoAbrir').onchange = e => { try { localStorage.setItem('gastos.ocultarAoAbrir', e.target.checked ? '1' : '0'); } catch { /* ok */ } };
  $('#orcGeralBtn').onclick = openOrcamento;
  $('#retroBtn').onclick = openRetro;
  $('#maisFiltros').onclick = openFiltros;
  $('#exportFiltro').onclick = () => exportCSV(ui.listaAtual || [], `extrato-filtrado-${isoDate(new Date())}.csv`);
  // olho: esconde os valores (lembrado só neste aparelho)
  try { if (localStorage.getItem('gastos.ocultar') === '1') document.body.classList.add('oculto'); } catch { /* ok */ }
  const olho = () => { const o = document.body.classList.contains('oculto'); $('#olhoBtn').setAttribute('aria-pressed', String(o)); $('#olhoBtn').setAttribute('aria-label', o ? 'Mostrar valores' : 'Ocultar valores'); $('#olhoBtn').innerHTML = ic(o ? 'olho-off' : 'olho'); };
  olho();
  $('#olhoBtn').onclick = () => { const o = document.body.classList.toggle('oculto'); try { localStorage.setItem('gastos.ocultar', o ? '1' : '0'); } catch { /* ok */ } olho(); };
  $('#periodoFilter').onchange = e => { if (e.target.value === 'custom') { openFiltros(); return; } ui.periodo = e.target.value; ui.filtro = { ...(ui.filtro || {}), de: '', ate: '' }; renderList(); };
  $('#verExemplo').onclick = () => entrarExemplo();
  $('#demoSair').onclick = sairExemplo;
  // teclado aberto: esconde a barra de abas
  const vv = window.visualViewport;
  if (vv) vv.addEventListener('resize', () => document.body.classList.toggle('teclado', vv.height < window.innerHeight * 0.78));
  document.addEventListener('focusin', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.target.closest('dialog') && matchMedia('(pointer: coarse)').matches) document.body.classList.add('teclado'); });
  document.addEventListener('focusout', () => setTimeout(() => { if (!/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && !(vv && vv.height < window.innerHeight * 0.78)) document.body.classList.remove('teclado'); }, 120));
  // taxas: atualiza sozinho quando a internet volta e quando você volta para o app
  window.addEventListener('online', () => { taxas.voltouInternet = true; loadRates(true); });
  window.addEventListener('offline', renderTaxasTag);
  addEventListener('resize', moverIndicador);
  $('#quickForm').addEventListener('submit', submitQuick);
  $('#micBtn').onclick = toggleMic;
  // carrossel dos gráficos do mês: bolinhas acompanham o arrasto e levam ao gráfico
  const car = $('#diaCarrossel');
  if (car) {
    car.addEventListener('scroll', () => {
      const i = Math.round(car.scrollLeft / Math.max(1, car.clientWidth));
      $$('#diaDots button').forEach(b => b.classList.toggle('sel', +b.dataset.i === i));
    }, { passive: true });
    $$('#diaDots button').forEach(b => b.onclick = () => car.scrollTo({ left: +b.dataset.i * car.clientWidth, behavior: 'smooth' }));
  }
  $$('#temaSeg button').forEach(b => b.onclick = () => { state.tema = b.dataset.tema; save(); aplicarTema(); render(); });
  aplicarTema();
  if (typeof matchMedia !== 'undefined') matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarTema);
  $('#trendPrev').onclick = () => { ui.mesesDesloc = (ui.mesesDesloc || 0) - 6; renderMesesAnalise(); };
  $('#trendNext').onclick = () => { ui.mesesDesloc = (ui.mesesDesloc || 0) + 6; renderMesesAnalise(); };
  $('#trendHoje').onclick = () => { ui.mesesDesloc = 0; renderMesesAnalise(); };
  if (RAPIDO) document.body.classList.add('rapido');
  if (NATIVO) document.body.classList.add('no-app');
  $('#rapidoAbrir').onclick = () => NATIVO && NATIVO.abrirApp && NATIVO.abrirApp();
  $('#avisosAtivar').onclick = () => NATIVO && NATIVO.ativarAvisos && NATIVO.ativarAvisos();
  $('#avisosTestar').onclick = () => { if (NATIVO && NATIVO.testarAviso) { NATIVO.testarAviso(); toast('Aviso de teste enviado — olhe a barra de notificações'); } };
  $('#avisosInfoApp').onclick = () => NATIVO && NATIVO.abrirInfoApp && NATIVO.abrirInfoApp();
  renderAvisos();
  window.addEventListener('storage', e => { if (e.key === KEY) recarregarDados(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { recarregarDados(); renderAvisos(); loadRates(); } });
  // link para baixar o app Android (só aparece no Android, fora do app)
  if (!NATIVO && /Android/i.test(navigator.userAgent)) $('#appCard').hidden = false;
  if (RAPIDO) $('#quickWrap').scrollIntoView();
  $('#micStop').onclick = pararMic;
  document.addEventListener('visibilitychange', () => { if (document.hidden) pararMic(); });
  aplicarMicVisivel();
  $('#vozBotao').checked = state.vozBotao !== false;
  $('#vozBotao').onchange = e => { state.vozBotao = e.target.checked; save(); aplicarMicVisivel(); };
  $('#vozResposta').checked = state.vozFalar === true;
  $('#vozResposta').onchange = e => { state.vozFalar = e.target.checked; save(); };
  $('#quickInput').addEventListener('input', () => { if (pending) pending.catManual = pending.catManual && $('#quickInput').value.trim() !== ''; updatePreview(); });
  $('#prevMonth').onclick = () => { ui.month = shiftMonth(ui.month, -1); ui.mesesDesloc = 0; render(); };
  $('#nextMonth').onclick = () => { ui.month = shiftMonth(ui.month, 1); ui.mesesDesloc = 0; render(); };
  $$('.tab').forEach(t => t.onclick = () => { if (t.dataset.view === 'list') { ui.cat = ''; ui.tipoFiltro = 'tudo'; } go(t.dataset.view); });
  $$('[data-goto]').forEach(b => b.onclick = () => { ui.cat = ''; go(b.dataset.goto); });
  $('#searchInput').addEventListener('input', e => { ui.search = e.target.value; renderList(); $('#searchInput').focus(); });
  $('#catFilter').addEventListener('change', e => { ui.cat = e.target.value; renderList(); });
  $('#addCat').onclick = () => openCategory(null);
  $('#invAdd').onclick = () => openMove(null, false);
  $('#invTake').onclick = () => openMove(null, true);
  if ($('#novaCaixinha')) $('#novaCaixinha').onclick = () => openCaixinha(null);
  if ($('#invVerTodas')) $('#invVerTodas').onclick = () => { ui.cat = ''; ui.search = ''; ui.tipoFiltro = 'invest'; go('list'); };
  $$('#tipoSeg button').forEach(b => b.onclick = () => {
    ui.tipoForce = ui.tipoForce === b.dataset.tipo ? null : b.dataset.tipo;
    if (pending) pending.catManual = false;
    if ($('#quickInput').value.trim()) updatePreview(); else updateSeg(ui.tipoForce);
    $('#quickInput').focus();
  });
  $$('#listSeg button').forEach(b => b.onclick = () => { ui.tipoFiltro = b.dataset.tipo; ui.cat = ''; renderList(); });
  $('#addRec').onclick = () => openRecurring(null);
  $('#exportCsv').onclick = () => exportCSV();
  $('#pasteBtn').onclick = openPaste;
  $('#exportJson').onclick = () => {
    if (ui.demo) { toast('No modo exemplo não há backup: são dados fictícios', null, null, 'info'); return; }
    download(`gastos-backup-${isoDate(new Date())}.json`, JSON.stringify(state, null, 1), 'application/json');
    try { localStorage.setItem('gastos.ultimoBackup', String(Date.now())); } catch { /* ok */ }
    renderSettings();
  };
  $('#csvInput').onchange = async e => { const f = e.target.files[0]; if (f) importCSV(await f.text()); e.target.value = ''; };
  $('#jsonInput').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data.gastos)) throw new Error('formato');
      if (!confirm(`Restaurar backup com ${data.gastos.length} gastos? Isso substitui os dados atuais.`)) return;
      localStorage.setItem(KEY, JSON.stringify(data));
      state = load(); render(); toast('Backup restaurado');
    } catch { toast('Arquivo de backup inválido'); }
    e.target.value = '';
  };
  $('#wipe').onclick = () => {
    if (!confirm('Apagar TODOS os gastos, categorias e aprendizados deste aparelho?')) return;
    if (!confirm('Tem certeza? Não dá para desfazer (a não ser que você tenha um backup).')) return;
    state = freshState(); save(); render(); toast('Tudo apagado');
  };
  // atalho: "/" foca a entrada
  document.addEventListener('keydown', e => { if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') { e.preventDefault(); go('home'); $('#quickInput').focus(); } });

  // ?add=texto (atalhos do iPhone / Android) → já lança o gasto
  const params = new URLSearchParams(location.search);
  const pre = params.get('add') || params.get('text');
  runRecurring();
  render();
  moverIndicador();
  loadRates(true);
  mostrarBoasVindas();
  if (pre) { $('#quickInput').value = pre; updatePreview(); history.replaceState(null, '', location.pathname + (RAPIDO ? '?rapido=1' : '')); }
  atualizarWidget();
  if (RAPIDO) {
    $('#quickInput').focus();
    if (new URLSearchParams(location.search).has('voz')) setTimeout(toggleMic, 300);
  }
  protegerDados().then(renderPersist);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // quando chega uma versão nova do app, recarrega uma vez para já mostrar a novidade
    const jaTinha = !!navigator.serviceWorker.controller;
    let recarregou = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!jaTinha || recarregou || document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.value) return;
      recarregou = true;
      location.reload();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  }
}

if (typeof window !== 'undefined' && document.readyState !== 'loading') init();
else document.addEventListener('DOMContentLoaded', init);
