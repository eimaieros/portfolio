import {
  fornecedor as fornecedorDe,
  hotel as hotelDe,
  hotelDoFornecedor,
  HOTEIS,
  quartoDoFornecedor,
  regimeDoFornecedor,

} from './catalogo.js';
import { deEuros,               } from './dinheiro.js';

import { destino as destinoDe } from './catalogo.js';
import { instanteLocal, lerInstante, noitesEntre } from './tempo.js';

const SEM_FUSO =
  'O fornecedor mandou o prazo de cancelamento sem fuso horário. Até confirmar, vale como não reembolsável.';

function politica(
  penalizacoes                                                      ,
)                                                     {
  const lidas                = [];
  for (const p of penalizacoes) {
    if (p.prazo === null) return { politica: { tipo: 'nao_reembolsavel' } };
    const l = lerInstante(p.prazo);
    if (!l.ok) {
      return {
        politica: { tipo: 'por_confirmar', motivo: l.motivo === 'sem_fuso' ? SEM_FUSO : `Prazo ilegível: "${p.prazo}".` },
        aviso: l.motivo === 'sem_fuso' ? 'prazo sem fuso' : 'prazo ilegível',
      };
    }
    lidas.push({ aPartirDe: l.instante, valor: p.valor });
  }
  lidas.sort((a, b) => a.aPartirDe.ms - b.aPartirDe.ms);
  return { politica: lidas.length ? { tipo: 'reembolsavel', penalizacoes: lidas } : { tipo: 'nao_reembolsavel' } };
}

const TAXAS_HOTELX                                     = { CITY_TAX: 'taxa_turistica', RESORT_FEE: 'resort_fee' };
const TAXAS_DIRETO                                     = { city_tax: 'taxa_turistica', resort_fee: 'resort_fee' };
const TAXAS_PROPRIAS                                     = { taxa_turistica: 'taxa_turistica', resort_fee: 'resort_fee' };

const TAXA_ILEGIVEL = 'Uma taxa a pagar no hotel veio sem valor ou sem moeda legível e ficou de fora.';

function taxaNoHotel(
  tipo                      ,
  descricao        ,
  valor        ,
  moeda        ,
  avisos                     ,
)                {
  if (!Number.isFinite(valor) || valor < 0 || !/^[A-Z]{3}$/.test(moeda)) {
    contar(avisos, TAXA_ILEGIVEL);
    return [];
  }
  return [{ tipo: tipo ?? 'outra', descricao, valor: Math.round(valor), moeda }];
}

function contar(avisos                     , texto        ) {
  avisos.set(texto, (avisos.get(texto) ?? 0) + 1);
}

function resumir(avisos                     )           {
  return [...avisos].map(([texto, n]) => (n === 1 ? texto : `${texto} (${n})`));
}

export function deHotelX(r                , f                  , c           )            {
  const via = fornecedorDe(f).via;
  const noites = Math.max(1, noitesEntre(c.entrada, c.saida));
  const avisos = new Map                ();
  const opcoes          = [];
  for (const e of r.hotelX.search.errors) contar(avisos, `${e.code}: ${e.description}`);

  for (const o of r.hotelX.search.options) {
    const h                    =
      HOTEIS.find((x) => x.codigo === o.hotelCode) ?? hotelDoFornecedor(f, o.hotelCodeSupplier);
    if (!h) {
      contar(avisos, 'hotel sem correspondência no catálogo');
      continue;
    }
    const tipos = new Set(o.rooms.map((q) => quartoDoFornecedor(f, q.code)));
    const tipo = [...tipos][0];
    if (tipos.size !== 1 || tipo === undefined) {
      contar(avisos, 'quarto sem correspondência');
      continue;
    }
    const regime = regimeDoFornecedor(f, o.boardCodeSupplier);
    if (!regime) {
      contar(avisos, 'regime sem correspondência');
      continue;
    }
    const custo = deEuros(o.price.net);
    const valor = (p                                                        )           =>
      p.penaltyType === 'NIGHTS'
        ? Math.round((custo / noites) * p.value)
        : p.penaltyType === 'PERCENT'
          ? Math.round((custo * p.value) / 100)
          : deEuros(p.value);
    const pol = o.cancelPolicy.refundable
      ? politica(o.cancelPolicy.cancelPenalties.map((p) => ({ prazo: p.deadline, valor: valor(p) })))
      : { politica: { tipo: 'nao_reembolsavel' }          };
    if (pol.aviso) contar(avisos, pol.aviso);
    opcoes.push({
      id: `${f}:${o.id}`,
      fornecedor: f,
      via,
      idFornecedor: o.id,
      hotel: h.codigo,
      codigoHotelFornecedor: o.hotelCodeSupplier,
      quarto: tipo,
      descricaoQuarto: o.rooms[0]?.description ?? '',
      regime,
      estado: o.status,
      pagamento: o.paymentType === 'DIRECT' ? 'hotel' : 'agencia',
      custo,
      ...(o.price.binding ? { pvpMinimo: deEuros(o.price.gross) } : {}),
      cancelamento: pol.politica,
      noHotel: (o.fees ?? [])
        .filter((x) => !x.includedInPrice)
        .flatMap((x) => taxaNoHotel(TAXAS_HOTELX[x.code], x.description, x.amount * 100, x.currency, avisos)),
      avisos: pol.politica.tipo === 'por_confirmar' ? [pol.politica.motivo] : [],
    });
  }
  return { opcoes, avisos: resumir(avisos) };
}

export function deDireto(r                , f                  )            {
  const via = fornecedorDe(f).via;
  const avisos = new Map                ();
  const opcoes          = [];
  if (r.status !== 'ok') return { opcoes, avisos: [r.error ?? 'erro sem descrição'] };

  for (const hr of r.data.hotels) {
    const h = hotelDoFornecedor(f, hr.id);
    if (!h) {
      contar(avisos, 'hotel sem correspondência no catálogo');
      continue;
    }
    for (const t of hr.rates) {
      const tipo = quartoDoFornecedor(f, t.room_code);
      const regime = regimeDoFornecedor(f, t.meal);
      if (!tipo || !regime) {
        contar(avisos, tipo ? 'regime sem correspondência' : 'quarto sem correspondência');
        continue;
      }
      const custo = deEuros(Number(t.payment.amount));
      const cobradas = t.payment.cancellation.policies.filter((p) => Number(p.amount_charge) > 0);
      const pol =
        t.payment.cancellation.free_cancellation_before === null
          ? { politica: { tipo: 'nao_reembolsavel' }          }
          : politica(cobradas.map((p) => ({ prazo: p.start_at, valor: deEuros(Number(p.amount_charge)) })));
      if (pol.aviso) contar(avisos, pol.aviso);
      opcoes.push({
        id: `${f}:${t.book_hash}`,
        fornecedor: f,
        via,
        idFornecedor: t.book_hash,
        hotel: h.codigo,
        codigoHotelFornecedor: hr.id,
        quarto: tipo,
        descricaoQuarto: t.room_name,
        regime,
        estado: t.on_request ? 'RQ' : 'OK',
        pagamento: t.payment.type === 'hotel' ? 'hotel' : 'agencia',
        custo,
        ...(t.payment.fixed_price ? { pvpMinimo: deEuros(Number(t.payment.show_amount)) } : {}),
        cancelamento: pol.politica,
        noHotel: (t.payment.taxes ?? [])
          .filter((x) => !x.included_by_supplier)
          .flatMap((x) => taxaNoHotel(TAXAS_DIRETO[x.name], x.name, Number(x.amount) * 100, x.currency_code, avisos)),
        avisos: pol.politica.tipo === 'por_confirmar' ? [pol.politica.motivo] : [],
      });
    }
  }
  return { opcoes, avisos: resumir(avisos) };
}

export function dePropria(r                 , f                  , c           )            {
  const avisos = new Map                ();
  const opcoes          = [];
  const noites = Math.max(1, noitesEntre(c.entrada, c.saida));
  for (const ct of r.contratos) {
    const h = hotelDoFornecedor(f, ct.contrato);
    if (!h) {
      contar(avisos, 'contrato sem hotel no catálogo');
      continue;
    }
    const entrada = instanteLocal(c.entrada, '00:00', destinoDe(h.destino).fuso);
    for (const t of ct.tarifas) {
      const tipo = quartoDoFornecedor(f, t.quarto);
      const regime = regimeDoFornecedor(f, t.regime);
      if (!tipo || !regime) {
        contar(avisos, 'tarifa sem correspondência');
        continue;
      }
      const pol = politica([
        { prazo: t.gratisAte, valor: Math.round(t.liquido / noites) },
        { prazo: entrada.iso, valor: t.liquido },
      ]);
      if (pol.aviso) contar(avisos, pol.aviso);
      opcoes.push({
        id: `${f}:${t.id}`,
        fornecedor: f,
        via: 'propria',
        idFornecedor: t.id,
        hotel: hotelDe(h.codigo).codigo,
        codigoHotelFornecedor: ct.contrato,
        quarto: tipo,
        descricaoQuarto: t.quarto,
        regime,
        estado: 'OK',
        pagamento: 'agencia',
        custo: t.liquido,
        cancelamento: pol.politica,
        noHotel: (t.taxasNoHotel ?? []).flatMap((x) => taxaNoHotel(TAXAS_PROPRIAS[x.tipo], x.tipo, x.valor, x.moeda, avisos)),
        avisos: [],
      });
    }
  }
  return { opcoes, avisos: resumir(avisos) };
}

export function adaptar(formato         , resposta         , f                  , c           )            {
  switch (formato) {
    case 'hotelx':
      return deHotelX(resposta                  , f, c);
    case 'direto':
      return deDireto(resposta                  , f);
    case 'proprio':
      return dePropria(resposta                   , f, c);
  }
}
