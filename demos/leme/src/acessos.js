export const PAPEIS                                                                            = {
  nhcs: { nome: 'Equipa NHCS', areas: ['hoje', 'pesquisa', 'propostas', 'reservas', 'faturas', 'ligacoes', 'autonomia'] },
  parceiro: { nome: 'Agente parceiro', areas: ['pesquisa', 'propostas', 'reservas'] },
  tecnica: { nome: 'Equipa técnica', areas: ['ligacoes', 'autonomia'] },
};

export const NOME_AREA                       = {
  hoje: 'Hoje',
  pesquisa: 'Pesquisa',
  propostas: 'Propostas',
  reservas: 'Reservas',
  faturas: 'Faturas',
  ligacoes: 'Ligações',
  autonomia: 'IA',
};

export function podeVer(p       , a      )          {
  return PAPEIS[p].areas.includes(a);
}

export function areaInicial(p       )       {
  const a = PAPEIS[p].areas[0];
  if (!a) throw new Error(`papel sem áreas: ${p}`);
  return a;
}

export function veCusto(p       )          {
  return p === 'nhcs';
}

export function veClientes(p       )          {
  return p !== 'tecnica';
}
