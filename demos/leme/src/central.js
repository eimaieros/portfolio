import { adaptar } from './adaptadores.js';
import { agregar, comPreco,                                     } from './agregacao.js';
import { decidir,              } from './autonomia.js';
import { avaliar } from './cancelamento.js';
import { FORNECEDORES, hotel as hotelDe,                       } from './catalogo.js';

import { FORMATO, responder,                                                     } from './fornecedores.js';

import { REGRAS,            } from './preco.js';
import { mudarEstado, comEvento,                                                    } from './reservas.js';
import { podeChamar, registar,            } from './saude.js';
import { instanteNoFuso, noitesEntre } from './tempo.js';

import { FUSO_DA_AGENCIA } from './textos.js';

export const LIMITE_PESQUISA_MS = 2400;

export { FUSO_DA_AGENCIA };

export async function pesquisar(
  c           ,
  saudes                                           ,
  deps              ,
  opcoes                                                                          = {},
)                             {
  const limiteMs = opcoes.limiteMs ?? LIMITE_PESQUISA_MS;
  const inicio = deps.relogio.agora();
  const novas                                  = { ...saudes };
  const pistas = new Map                         ();
  const mudar = (p       ) => {
    pistas.set(p.fornecedor, p);
    opcoes.aoMudar?.(p);
  };

  const porFornecedor = FORNECEDORES.map(async (f)                   => {
    const atual = novas[f.codigo];
    const { pode, saude } = podeChamar(atual, inicio);
    novas[f.codigo] = saude;
    if (!pode) {
      mudar({ fornecedor: f.codigo, estado: 'em_pausa', ...(saude.pausaAte ? { pausaAte: saude.pausaAte } : {}) });
      return [];
    }
    mudar({ fornecedor: f.codigo, estado: 'a_pedir' });
    const resposta = deps.simuladores[f.codigo]
      .pesquisar(c, opcoes.tentativa ?? 0)
      .then((r)           => ({ tipo: 'ok', resposta: r }), (e         )           => ({ tipo: 'erro', erro: String((e         )?.message ?? e) }));
    const limite = deps.relogio.esperar(limiteMs).then(()           => ({ tipo: 'limite' }));
    const d = await Promise.race([resposta, limite]);
    const latencia = deps.relogio.agora() - inicio;
    const quando = deps.relogio.agora();

    if (d.tipo === 'limite') {
      novas[f.codigo] = registar(novas[f.codigo], { quando, ok: false, latencia, motivo: 'sem_resposta' });
      mudar({ fornecedor: f.codigo, estado: 'sem_resposta', latencia, ...pausa(novas[f.codigo]) });
      return [];
    }
    if (d.tipo === 'erro') {
      novas[f.codigo] = registar(novas[f.codigo], { quando, ok: false, latencia, motivo: 'erro' });
      mudar({ fornecedor: f.codigo, estado: 'erro', latencia, erro: d.erro, ...pausa(novas[f.codigo]) });
      return [];
    }
    const { opcoes: lista, avisos } = adaptar(FORMATO[f.codigo], d.resposta, f.codigo, c);
    novas[f.codigo] = registar(novas[f.codigo], { quando, ok: true, latencia });
    mudar({
      fornecedor: f.codigo,
      estado: 'respondeu',
      latencia,
      opcoes: lista.length,
      hoteis: new Set(lista.map((o) => o.hotel)).size,
      avisos,
    });
    return lista;
  });

  const todas = (await Promise.all(porFornecedor)).flat();
  return {
    criterios: c,
    opcoes: todas,
    pistas: FORNECEDORES.map((f) => pistas.get(f.codigo) ?? { fornecedor: f.codigo, estado: 'em_pausa' }),
    saudes: novas,
    inicio,
    duracao: deps.relogio.agora() - inicio,
  };
}

function pausa(s       ) {
  return s.estado === 'em_pausa' && s.pausaAte ? { pausaAte: s.pausaAte } : {};
}

export function opcoesSemEspera(c           )          {
  return FORNECEDORES.flatMap((f) => adaptar(FORMATO[f.codigo], responder(f.codigo, c), f.codigo, c).opcoes);
}

export function evento(deps              , quem      , texto        )         {
  return { quando: instanteNoFuso(deps.relogio.agora(), FUSO_DA_AGENCIA).iso, quem, texto };
}

export async function cotar(o       , deps              )                            {
  return deps.simuladores[o.fornecedor].cotar(o);
}

export function opcaoCotada(o               , custo          , c           , canal       )                {
  return comPreco({ ...o, custo }, noitesEntre(c.entrada, c.saida), REGRAS[canal]);
}

export async function reservar(p                 , deps              )                   {
  const sim = deps.simuladores[p.opcao.fornecedor];
  const pedidos = p.pedidos?.length ? ` Pedidos ao hotel, sem garantia: ${p.pedidos.join(', ').toLowerCase()}.` : '';
  const criada = evento(deps, p.quem, `Pedido de reserva enviado a ${sim.fornecedor.nome}.${p.nota ? ' ' + p.nota : ''}${pedidos}`);
  const resposta = await sim.reservar({ opcao: p.opcao, referencia: p.referencia, titular: p.titular });
  const base          = {
    ref: p.referencia,
    criterios: p.criterios,
    opcao: p.opcao,
    titular: p.titular,
    canal: p.canal,
    estado: 'pendente',
    criadaEm: criada.quando,
    historico: [criada],
    ...(p.pedidos?.length ? { pedidos: p.pedidos } : {}),
    ...(p.refExterna ? { refExterna: p.refExterna } : {}),
  };
  if (resposta.estado === 'falhou') {
    return { ...base, estado: 'falhou', historico: [...base.historico, evento(deps, 'fornecedor', resposta.motivo)] };
  }
  if (resposta.estado === 'pendente') {
    const processo = await deps.optigest.criarProcesso(base);
    return comEvento(
      base,
      evento(deps, 'fornecedor', `Pedido aceite como "a pedido" (localizador ${resposta.localizador}). O hotel ainda tem de confirmar.`),
      { localizador: resposta.localizador, processo },
    );
  }
  let r = mudarEstado(
    base,
    'confirmada',
    evento(deps, 'fornecedor', `Confirmada pelo fornecedor. Localizador ${resposta.localizador}.`),
    { localizador: resposta.localizador },
  );
  const processo = await deps.optigest.criarProcesso(r);
  const voucher = await deps.optigest.emitirVoucher(processo, r);
  r = comEvento(r, evento(deps, 'sistema', `Processo ${processo} criado na Optigest, com o voucher ${voucher}.`), { processo, voucher });
  return r;
}

export async function cancelar(r         , quem      , motivo                    , deps              )                   {
  const agora = deps.relogio.agora();
  const av = avaliar(r.opcao.cancelamento, r.opcao.custo, agora);

  const custo = motivo === 'falha_fornecedor' ? 0 : av.custo;
  const texto =
    motivo === 'falha_fornecedor'
      ? 'Cancelada sem custo: falha do fornecedor (sem quarto).'
      : custo === 0
        ? 'Cancelada dentro do prazo grátis.'
        : 'Cancelada com penalização.';
  let novo = mudarEstado(r, 'cancelada', evento(deps, quem, texto), { custoCancelamento: custo });
  if (novo.processo) {
    await deps.optigest.anularServico(novo.processo, novo, custo);
    novo = comEvento(novo, evento(deps, 'sistema', `Serviço anulado no processo ${novo.processo}.`));
  }
  return novo;
}

export function respostaDoHotel(r         )                                          {
  const n = [...(r.localizador ?? r.ref)].reduce((s, ch) => s + ch.charCodeAt(0), 0) % 10;
  return n < 7 ? 'confirmada' : n < 9 ? 'ainda_nao' : 'recusada';
}

export async function consultarPendente(r         , quem      , deps              )                   {
  if (r.estado !== 'pendente') return r;
  await deps.relogio.esperar(500);
  const resposta = respostaDoHotel(r);
  if (resposta === 'ainda_nao') return comEvento(r, evento(deps, quem, 'Consultado o fornecedor: o hotel ainda não respondeu.'));
  if (resposta === 'recusada') return mudarEstado(r, 'recusada', evento(deps, 'fornecedor', 'O hotel recusou o pedido.'));
  let novo = mudarEstado(r, 'confirmada', evento(deps, 'fornecedor', 'O hotel confirmou o pedido.'));
  if (novo.processo) {
    const voucher = await deps.optigest.emitirVoucher(novo.processo, novo);
    novo = comEvento(novo, evento(deps, 'sistema', `Voucher ${voucher} emitido.`), { voucher });
  }
  return novo;
}

export function proporTroca(r         , grupos                       , agora        , criadaEm        )                       {
  const original = hotelDe(r.opcao.hotel);
  const gratis = (o       ) => Number(avaliar(o.cancelamento, o.custo, agora).gratis);
  const mesmaZona = (o       ) => Number(hotelDe(o.hotel).zona === original.zona);
  const candidatas = grupos
    .filter((g) => g.hotel.codigo !== original.codigo && g.hotel.estrelas >= original.estrelas)
    .flatMap((g) => g.opcoes.filter((o) => o.estado === 'OK' && o.quarto === r.opcao.quarto && o.regime === r.opcao.regime))
    .sort((a, b) => a.custo - b.custo || gratis(b) - gratis(a) || mesmaZona(b) - mesmaZona(a));
  const alternativa = candidatas[0];
  if (!alternativa) return undefined;
  const diferencaCusto = alternativa.custo - r.opcao.custo;
  const novo = hotelDe(alternativa.hotel);
  const decisao = decidir({
    tipo: 'trocar_hotel',
    diferencaCusto,
    mesmaCategoria: novo.estrelas >= original.estrelas,
    gratisParaCliente: true,
  });

  const pvp = r.opcao.preco.pvp;
  const margem = pvp - alternativa.custo;
  return {
    id: `troca-${r.ref}`,
    tipo: 'trocar_hotel',
    reserva: r.ref,
    criterios: r.criterios,
    alternativa: { ...alternativa, preco: { ...r.opcao.preco, custo: alternativa.custo, pvp, margem, margemPct: (margem / pvp) * 100 } },
    diferencaCusto,
    decisao,
    motivo: r.incidente?.texto ?? 'Reserva sem quarto.',
    criadaEm,
    estado: 'por_decidir',
    vistos: new Set(grupos.map((g) => g.hotel.codigo)).size,
  };
}

export async function executarTroca(
  p          ,
  original         ,
  referenciaNova        ,
  quemAprovou      ,
  deps              ,
)                                                                  {
  let nova = await reservar(
    {
      referencia: referenciaNova,
      opcao: p.alternativa,
      criterios: p.criterios,
      titular: original.titular,
      canal: original.canal,
      quem: 'ia',
      nota: `Troca da ${original.ref}, aprovada por ${quemAprovou === 'agente' ? 'uma pessoa da equipa' : quemAprovou}.`,
    },
    deps,
  );
  if (nova.estado !== 'confirmada') {
    return { nova, antiga: original, proposta: { ...p, estado: 'falhou' } };
  }
  let antiga = await cancelar(original, 'ia', 'falha_fornecedor', deps);
  antiga = { ...antiga, substituidaPor: nova.ref };
  nova = { ...nova, substitui: original.ref };
  return { nova, antiga, proposta: { ...p, estado: 'aprovada' } };
}

export function gruposPara(c           , canal       , agora        , opcoes                   )               {
  return agregar(opcoes ?? opcoesSemEspera(c), noitesEntre(c.entrada, c.saida), REGRAS[canal], agora);
}
