import { entre, escolher, gerador, hash } from './aleatorio.js';
import {
  CODIGOS,
  destino as destinoDe,
  fornecedor as fornecedorDe,
  hoteisDe,
  QUARTOS,
  REGIMES,

} from './catalogo.js';
import { aoEuroAcima,               } from './dinheiro.js';
import { diaDaSemana, instanteLocal, noitesEntre, somarDias,               } from './tempo.js';

export const FORMATO                                    = {
  W2M: 'hotelx',
  TBO: 'hotelx',
  VETURIS: 'hotelx',
  RATEHAWK: 'direto',
  NHCS: 'proprio',
};

function fatorNoite(h       , data        )         {
  const dia = diaDaSemana(data);
  const fimDeSemana = dia === 5 || dia === 6;
  if (h.destino === 'LAS') return fimDeSemana ? 1.45 : 0.9;
  const festas = data.slice(5, 7) === '12' && Number(data.slice(8, 10)) >= 20;
  return (fimDeSemana ? 1.16 : 1) * (festas ? 1.15 : 1);
}

function fatorOcupacao(o          )         {
  const adultos = o.adultos + o.criancas.filter((i) => i >= 12).length;
  const criancas = o.criancas.filter((i) => i >= 2 && i < 12).length;
  const base = adultos <= 1 ? 0.88 : adultos === 2 ? 1 : 1 + 0.28 * (adultos - 2);
  return base + 0.18 * criancas;
}

function pessoasQueComem(o          )         {
  return o.adultos + o.criancas.filter((i) => i >= 12).length + 0.5 * o.criancas.filter((i) => i >= 2 && i < 12).length;
}

function cabe(q            , o          )          {
  return o.adultos + o.criancas.filter((i) => i >= 2).length <= QUARTOS[q].capacidade;
}

const TAXA_TURISTICA                                                                                           = {
  LIS: { porNoite: 400, idadeMinima: 13, maxNoites: 7 },
  OPO: { porNoite: 300, idadeMinima: 14, maxNoites: 7 },
};

const RESORT_FEE                                   = {
  LAS01: 5500,
  LAS02: 4500,
  LAS03: 3000,
  LAS04: 4000,
  LAS05: 3500,
  LAS06: 2500,
};

export function taxasDaEstadia(h       , c           )                 {
  const noites = noitesEntre(c.entrada, c.saida);
  const out                 = [];
  const t = TAXA_TURISTICA[h.destino];
  if (t && noites > 0) {
    const pagam = c.quartos.reduce((s, o) => s + o.adultos + o.criancas.filter((i) => i >= t.idadeMinima).length, 0);
    out.push({ tipo: 'taxa_turistica', valor: t.porNoite * pagam * Math.min(noites, t.maxNoites), moeda: 'EUR' });
  }
  const fee = RESORT_FEE[h.codigo];
  if (fee && noites > 0) out.push({ tipo: 'resort_fee', valor: fee * noites * c.quartos.length, moeda: 'USD' });
  return out;
}

function tarifasDe(f                  , h       , c           )           {
  const noites = noitesEntre(c.entrada, c.saida);
  if (noites < 1) return [];
  const ocupacoes = c.quartos.map((o) => `${o.adultos}:${o.criancas.join('.')}`).join('|');
  const r = gerador(`${f}|${h.codigo}|${c.entrada}|${c.saida}|${ocupacoes}|${c.nacionalidade}`);
  const fuso = destinoDe(h.destino).fuso;
  const proprio = f === 'NHCS';

  const fatorFornecedor = proprio ? entre(r, 0.86, 0.95) : entre(r, 0.93, 1.09);
  const diasDeAntecedencia = proprio ? 2 : escolher(r, [1, 2, 3, 7]         );
  const regimes = h.regimes.filter((reg, i) => i === 0 || proprio || r() > 0.22);
  const quartos = h.quartos.filter((q) => c.quartos.every((o) => cabe(q, o)));
  const noHotel = taxasDaEstadia(h, c);

  const noitesBase           = [];
  for (let i = 0; i < noites; i++) noitesBase.push(h.base * fatorNoite(h, somarDias(c.entrada, i)));

  const diaDeEntrada = instanteLocal(c.entrada, '00:00', fuso);
  const gratisAte = instanteLocal(somarDias(c.entrada, -diasDeAntecedencia), '18:00', fuso);

  const out           = [];
  for (const quarto of quartos) {
    for (const regime of regimes) {
      for (const reembolsavel of proprio ? [true] : [true, false]) {
        if (!reembolsavel && r() < 0.3) continue;
        const custoPorQuarto = c.quartos.map((o) => {
          const alojamento = noitesBase.reduce((s, v) => s + v, 0) * QUARTOS[quarto].fator * fatorOcupacao(o);
          const refeicoes = REGIMES[regime].porPessoaNoite * pessoasQueComem(o) * noites;
          const variacao = fatorFornecedor * entre(r, 0.985, 1.015) * (reembolsavel ? 1.09 : 1);
          return Math.round((alojamento + refeicoes) * variacao);
        });
        const custo = custoPorQuarto.reduce((s, v) => s + v, 0);
        const id = `${f}-${(hash(`${h.codigo}|${quarto}|${regime}|${reembolsavel}|${c.entrada}|${c.saida}|${ocupacoes}`) % 1e8)
          .toString(36)
          .toUpperCase()}`;
        out.push({
          id,
          hotel: h,
          quarto,
          regime,
          reembolsavel,
          custo,
          custoPorQuarto,
          balcao: aoEuroAcima(Math.round(custo * entre(r, 1.18, 1.27))),
          obrigatoria: (f === 'W2M' && r() < 0.25) || (f === 'RATEHAWK' && r() < 0.15),
          estado: !proprio && r() < 0.07 ? 'RQ' : 'OK',
          pagamentoNoHotel: (f === 'RATEHAWK' || f === 'TBO') && r() < 0.08,
          gratisAte,
          umaNoite: Math.round(custo / noites),
          diaDeEntrada,
          noHotel,
        });
      }
    }
  }
  return out;
}

const decimal = (c          ) => Math.round(c) / 100;

function emHotelX(f                  , tarifas                   , c           )                 {
  const codigos = CODIGOS[f];
  const options = tarifas.map((t)              => {

    const semFuso = f === 'VETURIS' && hash(t.id) % 3 === 0;
    const prazo = (i          ) =>
      f === 'TBO' ? new Date(i.ms).toISOString().replace('.000Z', 'Z') : semFuso ? i.iso.slice(0, 19) : i.iso;
    return {
      id: t.id,
      supplierCode: f,
      accessCode: `${f.toLowerCase()}-nhcs`,
      status: t.estado,
      hotelCode: t.hotel.codigo,
      hotelCodeSupplier: t.hotel.codigos[f] ?? '',
      hotelName: t.hotel.nome,
      boardCode: codigos.regimes[t.regime],
      boardCodeSupplier: codigos.regimes[t.regime],
      paymentType: t.pagamentoNoHotel ? 'DIRECT' : 'MERCHANT',
      price: { currency: 'EUR', binding: t.obrigatoria, net: decimal(t.custo), gross: decimal(t.balcao) },
      rooms: c.quartos.map((_, i) => ({
        code: codigos.quartos[t.quarto].codigo,
        description: codigos.quartos[t.quarto].descricao,
        occupancyRefId: i + 1,
        roomPrice: {
          price: {
            net: decimal(t.custoPorQuarto[i] ?? 0),
            gross: decimal(Math.round(((t.custoPorQuarto[i] ?? 0) * t.balcao) / t.custo)),
          },
        },
      })),
      cancelPolicy: t.reembolsavel
        ? {
            refundable: true,
            cancelPenalties: [
              { deadline: prazo(t.gratisAte), penaltyType: 'NIGHTS', currency: 'EUR', value: 1 },
              { deadline: prazo(t.diaDeEntrada), penaltyType: 'PERCENT', currency: 'EUR', value: 100 },
            ],
          }
        : { refundable: false, cancelPenalties: [] },

      ...(f === 'TBO'
        ? {}
        : {
            fees: [
              ...t.noHotel.map((x) => ({
                code: x.tipo === 'taxa_turistica' ? 'CITY_TAX' : 'RESORT_FEE',
                description: x.tipo === 'taxa_turistica' ? 'City tax' : 'Resort fee',
                includedInPrice: false,
                currency: x.moeda,
                amount: decimal(x.valor),
              })),
              ...(f === 'W2M'
                ? [{ code: 'VAT', description: 'VAT', includedInPrice: true, currency: 'EUR', amount: decimal(Math.round(t.custo * 0.06)) }]
                : []),
            ],
          }),
    };
  });
  return { hotelX: { search: { options, errors: [] } } };
}

function emDireto(tarifas                   )                 {
  const codigos = CODIGOS.RATEHAWK;
  const porHotel = new Map                        ();
  for (const t of tarifas) {
    const utc = (i          ) => new Date(i.ms).toISOString().replace('.000Z', 'Z');
    const rate               = {
      book_hash: 'h-' + t.id.toLowerCase(),
      room_code: codigos.quartos[t.quarto].codigo,
      room_name: codigos.quartos[t.quarto].descricao,
      meal: codigos.regimes[t.regime],
      on_request: t.estado === 'RQ',
      payment: {
        type: t.pagamentoNoHotel ? 'hotel' : 'deposit',
        amount: decimal(t.custo).toFixed(2),
        show_amount: decimal(t.balcao).toFixed(2),
        currency_code: 'EUR',
        fixed_price: t.obrigatoria,
        taxes: t.noHotel.map((x) => ({
          name: x.tipo === 'taxa_turistica' ? 'city_tax' : 'resort_fee',
          included_by_supplier: false,
          amount: decimal(x.valor).toFixed(2),
          currency_code: x.moeda,
        })),
        cancellation: t.reembolsavel
          ? {
              free_cancellation_before: utc(t.gratisAte),
              policies: [
                { start_at: null, end_at: utc(t.gratisAte), amount_charge: '0.00' },
                { start_at: utc(t.gratisAte), end_at: utc(t.diaDeEntrada), amount_charge: decimal(t.umaNoite).toFixed(2) },
                { start_at: utc(t.diaDeEntrada), end_at: null, amount_charge: decimal(t.custo).toFixed(2) },
              ],
            }
          : {
              free_cancellation_before: null,
              policies: [{ start_at: null, end_at: null, amount_charge: decimal(t.custo).toFixed(2) }],
            },
      },
    };
    const id = t.hotel.codigos.RATEHAWK ?? '';
    porHotel.set(id, [...(porHotel.get(id) ?? []), rate]);
  }
  return { status: 'ok', data: { hotels: [...porHotel].map(([id, rates]) => ({ id, rates })) } };
}

function emProprio(tarifas                   )                  {
  const codigos = CODIGOS.NHCS;
  const porContrato = new Map                                                                   ();
  for (const t of tarifas) {
    const contrato = t.hotel.codigos.NHCS ?? '';
    porContrato.set(contrato, [
      ...(porContrato.get(contrato) ?? []),
      {
        id: t.id,
        quarto: codigos.quartos[t.quarto].codigo,
        regime: codigos.regimes[t.regime],
        liquido: t.custo,
        gratisAte: t.gratisAte.iso,
        taxasNoHotel: t.noHotel.map((x) => ({ tipo: x.tipo, valor: x.valor, moeda: x.moeda })),
      },
    ]);
  }
  return { contratos: [...porContrato].map(([contrato, tarifas]) => ({ contrato, tarifas })) };
}

export function responder(f                  , c           )          {
  const tarifas = hoteisDe(c.destino)
    .filter((h) => h.codigos[f] !== undefined)
    .flatMap((h) => tarifasDe(f, h, c));
  switch (FORMATO[f]) {
    case 'hotelx':
      return emHotelX(f, tarifas, c);
    case 'direto':
      return emDireto(tarifas);
    case 'proprio':
      return emProprio(tarifas);
  }
}

export function comportamento(f            , chave        , tentativa = 0)                {
  const r = gerador(`lat|${f.codigo}|${chave}|${tentativa}`);
  return { latencia: Math.round(entre(r, f.latencia[0], f.latencia[1])), falha: r() < f.erro };
}

export function chaveDaPesquisa(c           )         {
  return `${c.destino}|${c.entrada}|${c.saida}|${c.quartos.map((o) => `${o.adultos}:${o.criancas.join('.')}`).join('|')}|${c.nacionalidade}`;
}

export function criarSimulador(codigo                  , relogio         )            {
  const f = fornecedorDe(codigo);
  const reservas = new Map                         ();
  let sequencia = 0;
  return {
    fornecedor: f,
    async pesquisar(c, tentativa = 0) {
      const { latencia, falha } = comportamento(f, chaveDaPesquisa(c), tentativa);
      await relogio.esperar(latencia);
      if (falha) throw new Error(`${f.nome}: erro 503 na pesquisa`);
      return responder(codigo, c);
    },
    async cotar(o) {
      await relogio.esperar(Math.round(f.latencia[0] * 0.6));
      const n = hash('cotar|' + o.id) % 100;
      if (n < 6) return { estado: 'indisponivel' };
      if (n < 19) {
        const subida = 1 + (1.5 + (n % 5) * 0.6) / 100;
        return { estado: 'mudou', antes: o.custo, custo: Math.round(o.custo * subida) };
      }
      return { estado: 'igual', custo: o.custo };
    },
    async reservar(p) {
      await relogio.esperar(Math.round(f.latencia[0] * 0.8));
      const ja = reservas.get(p.referencia);
      if (ja) return ja.estado === 'falhou' ? ja : { ...ja, repetido: true };
      sequencia += 1;
      const prefixo = { W2M: 'W', RATEHAWK: 'RH', TBO: 'TB', VETURIS: 'VT', NHCS: 'CT' }[codigo];
      const localizador = `${prefixo}${String(hash(p.referencia + codigo) % 900000 + 100000)}`;
      const resposta                  =
        p.opcao.estado === 'RQ'
          ? { estado: 'pendente', localizador, repetido: false }
          : { estado: 'confirmada', localizador, repetido: false };
      reservas.set(p.referencia, resposta);
      return resposta;
    },
  };
}
