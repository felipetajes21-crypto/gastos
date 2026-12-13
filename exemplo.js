/* Dados fictícios para o botão "Ver com dados de exemplo" (e para os testes de tela).
 * Nunca são salvos: o app mostra esses dados só na memória e volta para os seus ao sair. */
'use strict';
(function (raiz) {
  function dadosExemplo(hoje) {
    hoje = hoje || new Date();
    let semente = 7;
    const rnd = () => (semente = (semente * 16807) % 2147483647) / 2147483647;   // sempre os mesmos números
    const pad = n => String(n).padStart(2, '0');
    const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const dia = (mesesAtras, d) => new Date(hoje.getFullYear(), hoje.getMonth() - mesesAtras, d);
    const gastos = [];
    let n = 0;
    const add = (desc, valor, data, cat, metodo = '', extra = {}) => {
      if (data > hoje) return;
      gastos.push({ id: 'ex' + (++n), desc, valor: Math.round(valor * 100) / 100, data: iso(data), cat, metodo, criado: data.getTime() + n, ...extra });
    };
    const rotina = [
      ['Mercado', 'mercado', 'debito', 95, 210, 7], ['Ifood', 'comida', 'credito', 32, 68, 4], ['Uber', 'transporte', 'pix', 14, 38, 3],
      ['Padaria', 'mercado', 'pix', 9, 24, 6], ['Café', 'comida', 'pix', 6, 14, 9], ['Farmácia', 'saude', 'debito', 25, 90, 21],
      ['Cinema', 'lazer', 'credito', 38, 70, 14], ['Gasolina', 'transporte', 'credito', 150, 220, 15], ['Barbearia', 'beleza', 'pix', 45, 60, 28],
    ];
    for (let m = 4; m >= 0; m--) {
      const fim = m === 0 ? hoje.getDate() : new Date(hoje.getFullYear(), hoje.getMonth() - m + 1, 0).getDate();
      add('Salário', 4600, dia(m, 5), 'salario', 'pix', { fixo: true });
      if (m % 2 === 0) add('Freela de design #trabalho', 450 + Math.round(rnd() * 300), dia(m, 18), 'extra', 'pix');
      add('Aluguel', 1250, dia(m, 10), 'moradia', 'boleto', { fixo: true });
      add('Conta de luz', 120 + Math.round(rnd() * 60), dia(m, 12), 'contas', 'boleto');
      add('Internet', 99.9, dia(m, 15), 'contas', 'credito');
      add('Netflix', 44.9, dia(m, 8), 'assinaturas', 'credito', { fixo: true });
      add('Spotify', 21.9, dia(m, 8), 'assinaturas', 'credito', { fixo: true });
      add('Academia', 109.9, dia(m, 3), 'saude', 'credito');
      add('Caixinha', 400, dia(m, 6), 'caixinha', 'pix');
      if (m !== 2) add('Tesouro Selic 2029', 200, dia(m, 7), 'tesouro', 'pix', { titulo: 'Tesouro Selic 2029' });
      add('Viagem', 250, dia(m, 20), 'cx-viagem', 'pix');
      for (const [desc, cat, metodo, min, max, cada] of rotina) {
        for (let d = 1 + Math.floor(rnd() * cada); d <= fim; d += cada + Math.floor(rnd() * 3)) add(desc, min + rnd() * (max - min), dia(m, d), cat, metodo);
      }
    }
    // tênis em 3 parcelas (a última ainda vai chegar)
    const grupo = 'ex-tenis';
    for (let k = 0; k < 3; k++) add(`Tênis (${k + 1}/3)`, 199.9, dia(1 - k, 22), 'compras', 'credito', { grupo });
    for (let k = 0; k < 3; k++) {
      const d = dia(1 - k, 22);
      if (d > hoje) gastos.push({ id: 'ex' + (++n), desc: `Tênis (${k + 1}/3)`, valor: 199.9, data: iso(d), cat: 'compras', metodo: 'credito', grupo, criado: d.getTime() });
    }
    const fixosLancados = {};
    // como no app: o fixo só conta como lançado depois que o dia dele chega
    for (let m = 4; m >= 0; m--) for (const [f, d] of [['fx1', 10], ['fx2', 5], ['fx3', 8]]) if (dia(m, d) <= hoje) fixosLancados[`${f}@${iso(dia(m, 1)).slice(0, 7)}`] = true;
    return {
      gastos, fixosLancados,
      fixos: [
        { id: 'fx1', desc: 'Aluguel', valor: 1250, dia: 10, cat: 'moradia', metodo: 'boleto', inicio: iso(dia(4, 1)).slice(0, 7) },
        { id: 'fx2', desc: 'Salário', valor: 4600, dia: 5, cat: 'salario', metodo: 'pix', inicio: iso(dia(4, 1)).slice(0, 7) },
        { id: 'fx3', desc: 'Netflix', valor: 44.9, dia: 8, cat: 'assinaturas', metodo: 'credito', inicio: iso(dia(4, 1)).slice(0, 7) },
      ],
      orcamentos: { mercado: 900, comida: 450, transporte: 650, lazer: 250, moradia: 1300, contas: 320, saude: 350, assinaturas: 80, compras: 400, beleza: 100 },
      caixinhas: [{ id: 'cx-viagem', tipo: 'invest', caixinha: true, nome: 'Viagem', emoji: '✈️', objetivo: 3000, palavras: ['viagem'] }],
      metaInvest: 800,
      cartao: { nome: 'Nubank', banco: 'nubank', final: '7421', limite: 4500, bandeira: 'master', fecha: 25, vence: 5, auto: false },
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = dadosExemplo;
  else raiz.dadosExemplo = dadosExemplo;
})(typeof window !== 'undefined' ? window : this);
