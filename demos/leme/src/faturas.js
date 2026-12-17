export const NOME_CONCILIACAO                                    = {
  bate_certo: 'Bate certo',
  diferenca: 'Diferença',
  sem_reserva: 'Sem reserva',
  duplicada: 'Duplicada',
  cancelada_sem_custo: 'Reserva cancelada sem custo',
};

export function valorEsperado(r         )           {
  if (r.estado === 'cancelada') return r.custoCancelamento ?? 0;
  return r.opcao.custo;
}

export function conciliar(linhas                        , reservas                    )                {
  const vistas = new Set        ();
  return linhas.map((linha)              => {
    const chave = `${linha.fornecedor}|${linha.localizador}`;
    const reserva = reservas.find((r) => r.opcao.fornecedor === linha.fornecedor && r.localizador === linha.localizador);
    if (vistas.has(chave)) return { linha, estado: 'duplicada', ...(reserva ? { reserva } : {}) };
    vistas.add(chave);
    if (!reserva) return { linha, estado: 'sem_reserva' };
    const esperado = valorEsperado(reserva);
    if (reserva.estado === 'cancelada' && esperado === 0) {
      return { linha, estado: 'cancelada_sem_custo', reserva, esperado, diferenca: linha.valor };
    }
    const diferenca = linha.valor - esperado;
    return { linha, estado: diferenca === 0 ? 'bate_certo' : 'diferenca', reserva, esperado, diferenca };
  });
}

export function resumo(c                        ) {
  const por = (e                   ) => c.filter((x) => x.estado === e).length;
  return {
    total: c.length,
    bateCerto: por('bate_certo'),
    aResolver: c.length - por('bate_certo'),
    valorAResolver: c.filter((x) => x.estado !== 'bate_certo').reduce((s, x) => s + Math.abs(x.diferenca ?? x.linha.valor), 0),
  };
}
