import { aoEuroAcima, percentagemDe,               } from './dinheiro.js';

export const REGRAS                            = {
  balcao: { canal: 'balcao', markup: 12, minimoPorNoite: 1200 },
  b2b: { canal: 'b2b', markup: 7, minimoPorNoite: 600 },
};

export function precoDeVenda(o                                    , noites        , regra            )        {
  const custo = o.custo;
  const porMarkup = custo + percentagemDe(custo, regra.markup);
  const minimo = custo + regra.minimoPorNoite * Math.max(1, noites);
  let pvp = aoEuroAcima(Math.max(porMarkup, minimo));
  let motivo              = porMarkup >= minimo ? 'markup' : 'minimo';

  if (o.pvpMinimo !== undefined && pvp < o.pvpMinimo) {
    pvp = o.pvpMinimo;
    motivo = 'tarifa_obrigatoria';
  }
  const margem = pvp - custo;
  return { custo, pvp, margem, margemPct: pvp > 0 ? (margem / pvp) * 100 : 0, motivo };
}

export const EXPLICACAO                              = {
  markup: 'Margem normal do canal.',
  minimo: 'Margem mínima por noite: a percentagem dava menos.',
  tarifa_obrigatoria: 'Tarifa com preço de venda obrigatório. Não se pode vender abaixo.',
};
