export function avaliar(p                      , total          , agora        )            {
  if (p.tipo === 'nao_reembolsavel') return { custo: total, gratis: false, incerto: false };
  if (p.tipo === 'por_confirmar') return { custo: total, gratis: false, incerto: true };
  let custo = 0;
  let proximo                         ;
  for (const degrau of p.penalizacoes) {
    if (degrau.aPartirDe.ms <= agora) custo = degrau.valor;
    else if (!proximo) proximo = degrau;
  }
  const gratis = custo === 0;
  return {
    custo,
    gratis,
    ...(gratis && proximo ? { gratisAte: proximo.aPartirDe } : {}),
    ...(proximo ? { proximo } : {}),
    incerto: false,
  };
}

export function prazoGratis(p                      )                       {
  if (p.tipo !== 'reembolsavel') return undefined;
  return p.penalizacoes.find((d) => d.valor > 0)?.aPartirDe;
}

export function ehReembolsavel(p                      )          {
  return p.tipo === 'reembolsavel';
}
