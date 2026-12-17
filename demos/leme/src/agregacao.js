import { hotel as hotelDe, FORNECEDORES,                                                } from './catalogo.js';
import { avaliar } from './cancelamento.js';
import { precoDeVenda,                             } from './preco.js';

export function taxasDoHotel(opcoes                  )                         {
  let melhor                         = [];
  for (const o of opcoes) if (o.noHotel.length > melhor.length) melhor = o.noHotel;
  return melhor;
}

const ORDEM_FORNECEDOR = new Map(FORNECEDORES.map((f, i) => [f.codigo, i]));

export function chaveDoProduto(o       )         {
  const c = o.cancelamento.tipo === 'reembolsavel' ? 'R' : o.cancelamento.tipo === 'nao_reembolsavel' ? 'N' : 'P';
  return `${o.quarto}|${o.regime}|${c}`;
}

function comparar(a               , b               )         {
  return (
    a.preco.pvp - b.preco.pvp ||
    (a.estado === b.estado ? 0 : a.estado === 'OK' ? -1 : 1) ||
    (a.cancelamento.tipo === b.cancelamento.tipo ? 0 : a.cancelamento.tipo === 'reembolsavel' ? -1 : 1) ||
    (ORDEM_FORNECEDOR.get(a.fornecedor) ?? 0) - (ORDEM_FORNECEDOR.get(b.fornecedor) ?? 0) ||
    a.id.localeCompare(b.id)
  );
}

export function comPreco(o       , noites        , regra            )                {
  return { ...o, preco: precoDeVenda(o, noites, regra) };
}

export function agregar(opcoes                  , noites        , regra            , agora        )               {
  const porHotel = new Map                         ();
  for (const o of opcoes) {
    const lista = porHotel.get(o.hotel) ?? [];
    lista.push(comPreco(o, noites, regra));
    porHotel.set(o.hotel, lista);
  }
  const grupos               = [];
  for (const [codigo, lista] of porHotel) {
    lista.sort(comparar);
    const melhor = lista.find((o) => o.estado === 'OK') ?? lista[0];
    if (!melhor) continue;
    const melhorReembolsavel = lista.find(
      (o) => o.estado === 'OK' && avaliar(o.cancelamento, o.preco.pvp, agora).gratis,
    );
    const chave = chaveDoProduto(melhor);
    const vistos = new Set                  ();
    const mesmoProduto = lista.filter((o) => {
      if (chaveDoProduto(o) !== chave || vistos.has(o.fornecedor)) return false;
      vistos.add(o.fornecedor);
      return true;
    });
    const fornecedores = [...new Set(lista.map((o) => o.fornecedor))].sort(
      (a, b) => (ORDEM_FORNECEDOR.get(a) ?? 0) - (ORDEM_FORNECEDOR.get(b) ?? 0),
    );
    grupos.push({
      hotel: hotelDe(codigo),
      opcoes: lista,
      melhor,
      ...(melhorReembolsavel ? { melhorReembolsavel } : {}),
      fornecedores,
      mesmoProduto,
      noHotel: taxasDoHotel(lista),
    });
  }
  return ordenar(grupos, 'preco', agora);
}

export function filtrar(opcoes                  , f         , agora        )          {
  return opcoes.filter(
    (o) =>
      (!f.soGratis || avaliar(o.cancelamento, o.custo, agora).gratis) &&
      (!f.soImediata || o.estado === 'OK') &&
      (!f.regimes?.length || f.regimes.includes(o.regime)) &&
      (!f.fornecedores?.length || f.fornecedores.includes(o.fornecedor)) &&
      (!f.estrelas?.length || f.estrelas.includes(hotelDe(o.hotel).estrelas)),
  );
}

export function ordenar(grupos                       , ordem       , agora        )               {
  const prazo = (g            ) =>
    g.melhorReembolsavel ? (avaliar(g.melhorReembolsavel.cancelamento, 0, agora).gratisAte?.ms ?? 0) : -Infinity;
  const porPreco = (a            , b            ) =>
    a.melhor.preco.pvp - b.melhor.preco.pvp || a.hotel.codigo.localeCompare(b.hotel.codigo);
  const copia = [...grupos];
  switch (ordem) {
    case 'preco':
      return copia.sort(porPreco);
    case 'margem':
      return copia.sort((a, b) => b.melhor.preco.margem - a.melhor.preco.margem || porPreco(a, b));
    case 'prazo':
      return copia.sort((a, b) => prazo(b) - prazo(a) || porPreco(a, b));
    case 'estrelas':
      return copia.sort((a, b) => b.hotel.estrelas - a.hotel.estrelas || porPreco(a, b));
  }
}

export function diferencaNoMesmoProduto(g            )         {
  const precos = g.mesmoProduto.map((o) => o.preco.pvp);
  return precos.length > 1 ? Math.max(...precos) - Math.min(...precos) : 0;
}
