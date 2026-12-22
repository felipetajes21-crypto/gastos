// Lembretes de contas: quais contas entram, quantos dias antes, texto e o que fica de fora.
// Rodar: node tests/lembretes.test.js
'use strict';
const carregar = require('./carregar');
let ok = 0, falhas = 0;
const conferir = (nome, cond, extra = '') => { if (cond) ok++; else { falhas++; console.log(`✗ ${nome} ${extra}`); } };
const HOJE = new Date(2026, 11, 3, 8, 0);   // 03/12/2026
const ts = d => new Date(d + 'T10:00:00').getTime();
const base = () => ({
  v: 1, lembretes: { ligado: true, antes: [0, 1], hora: '09:00', fatura: true, fixos: true },
  cartao: { banco: 'nubank', nome: 'Nubank', fecha: 25, vence: 5, pagas: {} },
  fixos: [
    { id: 'alu', desc: 'Aluguel', valor: 1250, dia: 10, cat: 'moradia', metodo: 'boleto', inicio: '2026-01' },
    { id: 'net', desc: 'Netflix', valor: 44.9, dia: 8, cat: 'assinaturas', metodo: 'credito', inicio: '2026-01' },
    { id: 'sal', desc: 'Salário', valor: 4600, dia: 5, cat: 'salario', metodo: 'pix', inicio: '2026-01' },
    { id: 'deb', desc: 'Luz', valor: 136, dia: 12, cat: 'contas', metodo: 'debito', inicio: '2026-01', semLembrete: true },
    { id: 'fim', desc: 'Condomínio', valor: 300, dia: 31, cat: 'moradia', metodo: 'boleto', inicio: '2027-02' },
  ],
  fixosLancados: {},
  gastos: [
    { id: 'a', desc: 'Tênis', valor: 200, data: '2026-11-10', cat: 'compras', metodo: 'credito', criado: ts('2026-11-10') },   // fatura fecha 25/11, vence 05/12
    { id: 'b', desc: 'Uber', valor: 30, data: '2026-12-01', cat: 'transporte', metodo: 'credito', criado: ts('2026-12-01') },  // fatura aberta, vence 05/01
    { id: 'c', desc: 'Geladeira (2/4)', valor: 250, data: '2026-12-20', cat: 'compras', metodo: 'boleto', grupo: 'g', criado: ts('2026-11-20') },
    { id: 'd', desc: 'Padaria', valor: 12, data: '2026-12-03', cat: 'mercado', metodo: 'pix', criado: HOJE.getTime() },
    { id: 'e', desc: 'Dentista', valor: 180, data: '2026-12-03', cat: 'saude', metodo: 'pix', criado: ts('2026-11-25') },
  ],
});
const montar = (mudar = () => {}, extra = {}) => { const s = base(); mudar(s); const app = carregar(s, undefined, extra); return app.montarLembretes(HOJE); };
const tem = (l, t, d) => l.some(x => x.titulo === t && (!d || x.data === d));

const l = montar();
conferir('fatura fechada: um dia antes e no dia', tem(l, 'Fatura Nubank vence amanhã', '2026-12-04') && tem(l, 'Fatura Nubank vence hoje', '2026-12-05'), JSON.stringify(l.slice(0, 4)));
const f = l.find(x => x.data === '2026-12-04');
conferir('texto com valor e dia', /200,00 · vencimento dia 05\/12/.test(f.texto) && !/Até agora/.test(f.texto), f.texto);
const ab = l.find(x => x.data === '2027-01-04' && /Fatura/.test(x.titulo));
conferir('fatura aberta: "até agora"', ab && /^Até agora, R\$\s30,00/.test(ab.texto), JSON.stringify(ab));
conferir('conta fixa: este mês e o próximo', tem(l, 'Aluguel vence amanhã', '2026-12-09') && tem(l, 'Aluguel vence amanhã', '2027-01-09'));
conferir('fixo no crédito não repete (já está na fatura)', !l.some(x => /Netflix/.test(x.titulo)));
conferir('entrada não é conta', !l.some(x => /Salário/.test(x.titulo)));
conferir('fixo com lembrete desligado fica de fora', !l.some(x => /Luz/.test(x.titulo)));
conferir('fixo que ainda não começou', !l.some(x => /Condomínio/.test(x.titulo)));
conferir('parcela de carnê', tem(l, 'Geladeira (2/4) vence amanhã', '2026-12-19'));
conferir('gasto de hoje anotado hoje não vira lembrete', !l.some(x => /Padaria/.test(x.titulo)));
conferir('agendado para hoje, anotado antes: avisa', tem(l, 'Dentista vence hoje', '2026-12-03'));
conferir('nada no passado e em ordem', l.every((x, i) => x.data >= '2026-12-03' && (!i || l[i - 1].data <= x.data)));
conferir('ids não se repetem', new Set(l.map(x => x.id)).size === l.length);
conferir('hora escolhida', montar(s => { s.lembretes.hora = '20:30'; }).every(x => x.hora === '20:30'));
conferir('fatura paga: sem lembrete', !tem(montar(s => { s.cartao.pagas['2026-11-25'] = { valor: 200, data: '2026-12-02' }; }), 'Fatura Nubank vence amanhã', '2026-12-04'));
conferir('desligado: lista vazia', montar(s => { s.lembretes.ligado = false; }).length === 0 && montar(s => { delete s.lembretes; }).length === 0);
conferir('só fatura', montar(s => { s.lembretes.fixos = false; }).every(x => /Fatura/.test(x.titulo)));
conferir('só contas', montar(s => { s.lembretes.fatura = false; }).every(x => !/Fatura/.test(x.titulo)));
conferir('3 dias e 1 semana antes', (r => tem(r, 'Aluguel vence em 7 dias', '2026-12-03') && tem(r, 'Aluguel vence em 3 dias', '2026-12-07'))(montar(s => { s.lembretes.antes = [3, 7]; })));
conferir('com PIN o valor não aparece', montar(undefined, { 'gastos.pin': 'x' }).every(x => !/R\$/.test(x.texto)));
const cond = montar(s => { s.fixos[4].inicio = '2026-12'; });
conferir('dia 31 em mês curto vira o último dia', cond.some(x => x.titulo === 'Condomínio vence hoje' && x.data === '2026-12-31') && !cond.some(x => /-31$/.test(x.data) && x.data > '2027-01-31'));
const sem = montar(s => { delete s.cartao; });
conferir('sem cartão cadastrado, o fixo no crédito avisa', tem(sem, 'Netflix vence amanhã', '2026-12-07'));
const dois = montar(s => { s.cartoesExtra = [{ id: 'x1', banco: 'inter', nome: 'Inter', fecha: 1, vence: 8, pagas: {} }]; s.gastos.push({ id: 'z', desc: 'Loja', valor: 90, data: '2026-11-28', cat: 'compras', metodo: 'credito', cartao: 'x1', criado: ts('2026-11-28') }); });
conferir('segundo cartão', tem(dois, 'Fatura Inter vence amanhã', '2026-12-07'), JSON.stringify(dois.slice(0, 6)));
console.log(`lembretes: ${ok} ok, ${falhas} falha(s)`);
process.exitCode = falhas ? 1 : 0;
