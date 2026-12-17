import { destino as destinoDe, hotel as hotelDe } from './catalogo.js';

import { dataNoFuso, noitesEntre } from './tempo.js';

export const NOME_ESTADO                                = {
  confirmada: 'Confirmada',
  pendente: 'À espera do hotel',
  recusada: 'Recusada pelo hotel',
  falhou: 'Não reservada',
  cancelada: 'Cancelada',
};

export const TRANSICOES                                                  = {
  pendente: ['confirmada', 'recusada', 'cancelada'],
  confirmada: ['cancelada'],
  recusada: [],
  falhou: [],
  cancelada: [],
};

export const PEDIDOS = [
  'Cama de casal',
  'Camas separadas',
  'Entrada cedo',
  'Saída tardia',
  'Andar alto',
  'Quarto sossegado',
  'Lua de mel',
  'Aniversário',
]         ;

export function podeMudar(de               , para               )          {
  return TRANSICOES[de].includes(para);
}

export function mudarEstado(
  r         ,
  para               ,
  evento        ,
  extra                                                         = {},
)          {
  if (!podeMudar(r.estado, para)) {
    throw new Error(`${r.ref}: não pode passar de "${NOME_ESTADO[r.estado]}" a "${NOME_ESTADO[para]}"`);
  }
  return { ...r, ...extra, estado: para, historico: [...r.historico, evento] };
}

export function comEvento(r         , evento        , extra                                                         = {})          {
  return { ...r, ...extra, historico: [...r.historico, evento] };
}

export function proximaReferencia(existentes                   , ano        )         {
  const prefixo = `NHCS-${ano}-`;
  const maior = existentes
    .filter((r) => r.startsWith(prefixo))
    .map((r) => Number(r.slice(prefixo.length)))
    .filter(Number.isFinite)
    .reduce((m, n) => Math.max(m, n), 0);
  return prefixo + String(maior + 1).padStart(4, '0');
}

export function noites(r                            )         {
  return noitesEntre(r.criterios.entrada, r.criterios.saida);
}

export function pessoas(c           )                                        {
  return c.quartos.reduce(
    (t, o) => ({ adultos: t.adultos + o.adultos, criancas: t.criancas + o.criancas.length }),
    { adultos: 0, criancas: 0 },
  );
}

export function fase(r                                      , agora        )       {
  const hoje = dataNoFuso(agora, destinoDe(hotelDe(r.opcao.hotel).destino).fuso);
  if (hoje < r.criterios.entrada) return 'por_comecar';
  if (hoje < r.criterios.saida) return 'a_decorrer';
  return 'terminada';
}

export function estaAtiva(r         , agora        )          {
  return (r.estado === 'confirmada' || r.estado === 'pendente') && fase(r, agora) !== 'terminada';
}
