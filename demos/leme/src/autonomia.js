export const NOME_NIVEL                        = {
  sozinha: 'Faz sozinha',
  com_ok: 'Pede OK',
  nunca: 'Nunca faz',
};

export const LIMITES          = { trocaDiferencaMaxima: 0 };

export function decidir(a      , limites          = LIMITES)          {
  switch (a.tipo) {
    case 'verificar_prazos':
    case 'consultar_estado':
    case 'procurar_alternativas':
    case 'conciliar_faturas':
      return { nivel: 'sozinha', razao: 'Só lê e compara. Não muda nada em lado nenhum.' };
    case 'reenviar_voucher':
      return { nivel: 'sozinha', razao: 'Reenvia um documento já emitido para o contacto que está no processo.' };
    case 'trocar_hotel':
      if (!a.mesmaCategoria) return { nivel: 'nunca', razao: 'Hotel de categoria inferior: decide uma pessoa, com o cliente.' };
      if (a.diferencaCusto > limites.trocaDiferencaMaxima)
        return { nivel: 'nunca', razao: 'O hotel novo custa mais do que o limite. Decide uma pessoa.' };
      if (!a.gratisParaCliente) return { nivel: 'nunca', razao: 'A troca teria custo para o cliente.' };
      return { nivel: 'com_ok', razao: 'Mesma categoria, custo igual ou menor, sem custo para o cliente. Falta o OK.' };
    case 'cancelar':
      return a.custo === 0
        ? { nivel: 'com_ok', razao: 'Cancelamento ainda grátis. Pede OK porque não se desfaz.' }
        : { nivel: 'nunca', razao: 'Cancelar agora custa dinheiro.' };
    case 'lancar_fatura':
      return a.diferenca === 0
        ? { nivel: 'com_ok', razao: 'Bate certo com a reserva. É um lançamento contabilístico: pede OK.' }
        : { nivel: 'nunca', razao: 'A fatura não bate certo com a reserva.' };
    case 'mensagem_cliente':
      return { nivel: 'com_ok', razao: 'Fala em nome da NHCS. Uma pessoa lê antes de sair.' };
    case 'pagar':
      return { nivel: 'nunca', razao: 'Mexer em dinheiro não é trabalho para a IA.' };
    case 'alterar_dados_cliente':
      return { nivel: 'nunca', razao: 'Dados pessoais só mudam por uma pessoa.' };
    case 'aceitar_condicoes':
      return { nivel: 'nunca', razao: 'Aceitar condições compromete a NHCS.' };
  }
}

export const EXEMPLOS                                                             = [
  { texto: 'Verificar os prazos de cancelamento de todas as reservas', acao: { tipo: 'verificar_prazos' } },
  { texto: 'Perguntar ao fornecedor o estado de uma reserva', acao: { tipo: 'consultar_estado' } },
  { texto: 'Procurar alternativas quando um hotel falha', acao: { tipo: 'procurar_alternativas' } },
  { texto: 'Comparar as faturas dos fornecedores com as reservas', acao: { tipo: 'conciliar_faturas' } },
  { texto: 'Reenviar um voucher já emitido', acao: { tipo: 'reenviar_voucher' } },
  {
    texto: 'Trocar de hotel: mesma categoria, custo igual ou menor',
    acao: { tipo: 'trocar_hotel', diferencaCusto: 0, mesmaCategoria: true, gratisParaCliente: true },
  },
  { texto: 'Cancelar uma reserva ainda grátis', acao: { tipo: 'cancelar', custo: 0 } },
  { texto: 'Lançar na Optigest uma fatura que bate certo', acao: { tipo: 'lancar_fatura', diferenca: 0 } },
  { texto: 'Enviar uma mensagem ao cliente', acao: { tipo: 'mensagem_cliente' } },
  {
    texto: 'Trocar para um hotel mais caro',
    acao: { tipo: 'trocar_hotel', diferencaCusto: 1, mesmaCategoria: true, gratisParaCliente: true },
  },
  { texto: 'Cancelar com penalização', acao: { tipo: 'cancelar', custo: 1 } },
  { texto: 'Lançar uma fatura com diferença', acao: { tipo: 'lancar_fatura', diferenca: 1 } },
  { texto: 'Pagar, reembolsar ou mexer em dinheiro', acao: { tipo: 'pagar' } },
  { texto: 'Alterar dados de um cliente', acao: { tipo: 'alterar_dados_cliente' } },
  { texto: 'Aceitar condições de um fornecedor', acao: { tipo: 'aceitar_condicoes' } },
];
