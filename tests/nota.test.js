// Foto da nota: do texto lido da foto para o gasto (onde, total, data, forma de pagamento, parcelas, itens).
// Rodar: node tests/nota.test.js
'use strict';
const carregar = require('./carregar');
const app = carregar();
let ok = 0, falhas = 0;
const conferir = (nome, cond, extra = '') => { if (cond) ok++; else { falhas++; console.log(`✗ ${nome} ${extra}`); } };
const HOJE = new Date(2026, 11, 16);

const mercado = `SUPERMERCADO BOM PREÇO LTDA
CNPJ: 12.345.678/0001-90 IE: 123456789
RUA DAS FLORES, 123 - CENTRO - SAO PAULO - SP
DOCUMENTO AUXILIAR DA NOTA FISCAL DE CONSUMIDOR ELETRÔNICA
# CÓDIGO DESCRIÇÃO QTDE UN VL UNIT VL TOTAL
001 7891234567890 ARROZ TIPO 1 5KG 1 UN X 25,90 25,90
002 7899876543210 FEIJAO CARIOCA 1KG 2 UN X 8,49 16,98
003 7891111111111 LEITE INTEGRAL 1L 6 UN X 4,99 29,94
004 0000000000123 BANANA PRATA KG 0,850 KG X 6,99 5,94
QTD. TOTAL DE ITENS 4
VALOR TOTAL R$ 78,76
DESCONTO R$ 2,00
VALOR A PAGAR R$ 76,76
FORMA DE PAGAMENTO VALOR PAGO
CARTÃO DE DÉBITO 76,76
Consulte pela Chave de Acesso em www.nfce.fazenda.sp.gov.br
3524 1212 3456 7800 0190 6500 1000 0123 4510 0012 3456
NFC-e nº 000123 Série 001 12/12/2026 14:33:21
Protocolo de autorização: 135240000000000
Tributos Totais Incidentes (Lei Federal 12.741/2012) R$ 15,20`;
let n = app.lerNota(mercado, HOJE);
conferir('mercado: lugar', n.desc === 'Supermercado Bom Preço', n.desc);
conferir('mercado: valor a pagar (com desconto)', n.valor === 76.76, n.valor);
conferir('mercado: certeza', n.certeza === true);
conferir('mercado: débito', n.metodo === 'debito', n.metodo);
conferir('mercado: data da emissão', n.data === '2026-12-12', n.data);
conferir('mercado: 4 itens', n.itens.length === 4, JSON.stringify(n.itens));
conferir('mercado: nome do item', n.itens[0] && n.itens[0].nome === 'Arroz Tipo 1 5kg' && n.itens[0].valor === 25.9, JSON.stringify(n.itens[0]));
conferir('mercado: item por kg', n.itens[3] && /^Banana Prata/.test(n.itens[3].nome) && n.itens[3].valor === 5.94, JSON.stringify(n.itens[3]));
conferir('mercado: categoria', app.catById(app.categoriaDaNota(n)).tipo !== 'invest' && app.categoriaDaNota(n) !== 'outros', app.categoriaDaNota(n));

const maquininha = `STONE
VIA CLIENTE
RESTAURANTE SABOR DA CASA
CNPJ 98.765.432/0001-10
CREDITO A VISTA
MASTERCARD ************1234
16/12/26 12:41
VALOR APROVADO: R$ 45,90
AUT: 123456`;
n = app.lerNota(maquininha, HOJE);
conferir('maquininha: lugar', n.desc === 'Restaurante Sabor da Casa', n.desc);
conferir('maquininha: valor', n.valor === 45.9, n.valor);
conferir('maquininha: crédito', n.metodo === 'credito', n.metodo);
conferir('maquininha: data dd/mm/aa', n.data === '2026-12-16', n.data);
conferir('maquininha: sem itens', n.itens.length === 0, JSON.stringify(n.itens));

const parcelado = `CIELO
LOJA DE CALÇADOS PASSO CERTO
CREDITO PARCELADO LOJA 3X
VALOR: R$ 299,70
15/12/2026`;
n = app.lerNota(parcelado, HOJE);
conferir('parcelado: 3x', n.parcelas === 3, n.parcelas);
conferir('parcelado: valor', n.valor === 299.7, n.valor);
conferir('parcelado: lugar', n.desc === 'Loja de Calçados Passo Certo', n.desc);

const padaria = `PADARIA PÃO QUENTE
PAO FRANCES 0,500 KG 7,50
CAFE COM LEITE 6,00
13,50
DINHEIRO 20,00
TROCO 6,50`;
n = app.lerNota(padaria, HOJE);
conferir('sem "total": soma dos itens', n.valor === 13.5, n.valor);
conferir('sem "total": dinheiro', n.metodo === 'dinheiro', n.metodo);
conferir('sem data: hoje', n.data === '2026-12-16' && !n.dataLida, n.data);

// o leitor troca letras por números e põe espaço na vírgula
n = app.lerNota(`FARMACIA SAUDE
DIPIRONA 500MG 12,9O
TOTAL R$ 12, 90
PIX`, HOJE);
conferir('OCR torto: valor', n.valor === 12.9, n.valor);
conferir('OCR torto: pix', n.metodo === 'pix', n.metodo);
conferir('OCR torto: lugar', n.desc === 'Farmacia Saude', n.desc);

// total na linha de baixo
n = app.lerNota(`POSTO CENTRAL
GASOLINA COMUM 30,000 L 6,19 185,70
TOTAL
185,70
CARTAO CREDITO`, HOJE);
conferir('total na linha de baixo', n.valor === 185.7, n.valor);

// data velha demais ou do futuro não vale
n = app.lerNota(`LOJA X\nTOTAL 10,00\n01/01/2020`, HOJE);
conferir('data antiga ignorada', n.data === '2026-12-16', n.data);

// celular: caixas soltas viram linhas (nome à esquerda, valor à direita)
const linhas = app.juntarLinhas([
  { t: 'TOTAL R$', x: 10, y: 100, w: 80, h: 20 }, { t: '76,76', x: 300, y: 103, w: 50, h: 20 },
  { t: 'MERCADO', x: 10, y: 10, w: 80, h: 22 },
  { t: 'ARROZ', x: 10, y: 60, w: 60, h: 20 }, { t: '25,90', x: 300, y: 58, w: 50, h: 20 },
]);
conferir('juntar linhas', JSON.stringify(linhas) === JSON.stringify(['MERCADO', 'ARROZ   25,90', 'TOTAL R$   76,76']), JSON.stringify(linhas));

console.log(`\nnota: ${ok} ok, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
