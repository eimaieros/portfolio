import { adaptar } from './adaptadores.js';
import { comPreco,                    } from './agregacao.js';
import { decidir,                           } from './autonomia.js';
import { avaliar, prazoGratis } from './cancelamento.js';
import {
  comArtigo,
  destino as destinoDe,
  FORNECEDORES,
  hotel as hotelDe,

} from './catalogo.js';
import { FUSO_DA_AGENCIA, gruposPara, proporTroca,               } from './central.js';
import { comportamento, FORMATO, responder } from './fornecedores.js';
import { hash } from './aleatorio.js';

import { REGRAS,            } from './preco.js';
import { estaAtiva,                                                                        } from './reservas.js';
import { registar, saudeInicial,            } from './saude.js';
import { dataNoFuso, instanteLocal, instanteNoFuso, noitesEntre, somarDias } from './tempo.js';

const SEMENTES                     = [
  { n: 381, hotel: 'OPO05', fornecedor: 'VETURIS', entrada: -12, noites: 2, adultos: 2, titular: { nome: 'Helena', apelido: 'Sobral' }, criadaHaDias: 30 },
  { n: 382, hotel: 'LIS04', fornecedor: 'RATEHAWK', entrada: -9, noites: 3, adultos: 2, titular: { nome: 'Daniel', apelido: 'Fonseca' }, criadaHaDias: 24 },
  { n: 383, hotel: 'MAD02', fornecedor: 'W2M', entrada: -7, noites: 2, adultos: 2, titular: { nome: 'Carla', apelido: 'Mendes' }, criadaHaDias: 21 },
  { n: 384, hotel: 'ALG02', fornecedor: 'W2M', entrada: -5, noites: 4, adultos: 2, criancas: [7], titular: { nome: 'Tiago', apelido: 'Moura' }, criadaHaDias: 40, quarto: 'FAMILIAR' },
  { n: 385, hotel: 'LIS06', fornecedor: 'TBO', entrada: 10, noites: 2, adultos: 2, titular: { nome: 'Rui', apelido: 'Azevedo' }, criadaHaDias: 12, estado: 'cancelada' },
  { n: 386, hotel: 'LAS02', fornecedor: 'RATEHAWK', entrada: 12, noites: 4, adultos: 2, titular: { nome: 'Emily', apelido: 'Carter' }, canal: 'b2b', criadaHaDias: 9 },
  { n: 387, hotel: 'LAS05', fornecedor: 'W2M', entrada: 20, noites: 3, adultos: 2, titular: { nome: 'James', apelido: 'Whitfield' }, canal: 'b2b', criadaHaDias: 6 },
  { n: 388, hotel: 'OPO01', fornecedor: 'W2M', entrada: 0, noites: 2, adultos: 2, titular: { nome: 'Sofia', apelido: 'Valente' }, criadaHaDias: 8, prazoProximo: true },
  { n: 389, hotel: 'MAD05', fornecedor: 'VETURIS', entrada: 0, noites: 3, adultos: 2, titular: { nome: 'Inês', apelido: 'Barreto' }, criadaHaDias: 5, prazoProximo: true },
  { n: 390, hotel: 'ALG01', fornecedor: 'NHCS', entrada: 30, noites: 5, adultos: 2, criancas: [9, 5], titular: { nome: 'Marta', apelido: 'Quintela' }, criadaHaDias: 15, quarto: 'FAMILIAR', regime: 'MP' },
  { n: 391, hotel: 'LIS03', fornecedor: 'TBO', entrada: 6, noites: 2, adultos: 2, titular: { nome: 'Ricardo', apelido: 'Amaral' }, criadaHaDias: 1, aPedido: true },
  { n: 392, hotel: 'LIS02', fornecedor: 'W2M', entrada: 1, noites: 3, adultos: 2, titular: { nome: 'Joana', apelido: 'Leitão' }, criadaHaDias: 18, incidente: true },
  { n: 393, hotel: 'MAD01', fornecedor: 'RATEHAWK', entrada: 45, noites: 3, adultos: 2, titular: { nome: 'Pedro', apelido: 'Saldanha' }, criadaHaDias: 3, naoReembolsavel: true },
  { n: 394, hotel: 'LIS01', fornecedor: 'NHCS', entrada: 9, noites: 2, adultos: 2, titular: { nome: 'Beatriz', apelido: 'Lobo' }, criadaHaDias: 2, quarto: 'DUPLO_SUP' },
  { n: 395, hotel: 'MAD03', fornecedor: 'VETURIS', entrada: 14, noites: 2, adultos: 2, titular: { nome: 'Miguel', apelido: 'Rocha' }, criadaHaDias: 1, porConfirmar: true },
];

const HORA = 3_600_000;
const maiuscula = (t        ) => t.charAt(0).toUpperCase() + t.slice(1);
const DIA = 24 * HORA;

function criteriosDe(s         , hoje        , entrada        )            {
  return {
    destino: hotelDe(s.hotel).destino,
    entrada: somarDias(hoje, entrada),
    saida: somarDias(hoje, entrada + s.noites),
    quartos: [{ adultos: s.adultos, criancas: s.criancas ?? [] }],
    nacionalidade: s.canal === 'b2b' ? 'US' : 'PT',
  };
}

function opcoesDe(s         , f                  , c           )          {
  return adaptar(FORMATO[f], responder(f, c), f, c).opcoes.filter((o) => o.hotel === s.hotel);
}

function escolher(s         , hoje        , agora        )                             {
  const entradas = s.prazoProximo
    ? [2, 3, 4, 5, 6, 7, 8, 9, 10]
    : s.porConfirmar
      ? Array.from({ length: 12 }, (_, i) => s.entrada + i)
      : [s.entrada];
  const vendem = Object.keys(hotelDe(s.hotel).codigos)                      ;
  const fornecedores = s.prazoProximo ? [s.fornecedor, ...vendem.filter((f) => f !== s.fornecedor)] : [s.fornecedor];
  for (const f of fornecedores) {
    for (const e of entradas) {
      const c = criteriosDe(s, hoje, e);
      const lista = opcoesDe(s, f, c)
        .filter((o) => o.quarto === (s.quarto ?? 'DUPLO'))
        .filter((o) => (s.regime ? o.regime === s.regime : true))
        .filter((o) => (s.aPedido ? true : o.estado === 'OK'))
        .filter((o) =>
          s.porConfirmar
            ? o.cancelamento.tipo === 'por_confirmar'
            : s.naoReembolsavel
              ? o.cancelamento.tipo === 'nao_reembolsavel'
              : o.cancelamento.tipo === 'reembolsavel',
        )
        .filter((o) => {
          if (!s.prazoProximo) return true;
          const prazo = prazoGratis(o.cancelamento);
          return prazo !== undefined && prazo.ms > agora + 3 * HORA && prazo.ms < agora + 46 * HORA;
        })
        .sort((a, b) => Number(b.estado === 'RQ' && !!s.aPedido) - Number(a.estado === 'RQ' && !!s.aPedido) || Number(b.regime === 'AP') - Number(a.regime === 'AP') || a.custo - b.custo);
      const o = lista[0];

      if (o) return { c, o: s.aPedido ? { ...o, estado: 'RQ' } : o };
    }
  }

  const c = criteriosDe(s, hoje, s.prazoProximo ? 4 : s.entrada);
  const todas = opcoesDe(s, s.fornecedor, c);
  const o = todas.find((x) => x.cancelamento.tipo === 'reembolsavel') ?? todas[0];
  if (!o) throw new Error(`semente ${s.n}: ${s.fornecedor} não vende ${s.hotel}`);
  return { c, o };
}

const quando = (ms        ) => instanteNoFuso(ms, FUSO_DA_AGENCIA).iso;

function reservaDe(s         , hoje        , agora        , ano        )          {
  const { c, o } = escolher(s, hoje, agora);
  const canal = s.canal ?? 'balcao';
  const opcao                = comPreco(o, noitesEntre(c.entrada, c.saida), REGRAS[canal]);
  const ref = `NHCS-${ano}-${String(s.n).padStart(4, '0')}`;
  const criada = Math.min(agora - s.criadaHaDias * DIA - (hash(ref) % 6) * HORA, agora - 2 * HORA);
  const f = opcao.fornecedor;
  const prefixo = { W2M: 'W', RATEHAWK: 'RH', TBO: 'TB', VETURIS: 'VT', NHCS: 'CT' }[f];
  const localizador = `${prefixo}${(hash(ref + f) % 900000) + 100000}`;
  const processo = `P${ano}/${String(s.n).padStart(5, '0')}`;
  const quem       = canal === 'b2b' ? 'parceiro' : 'agente';
  const nomeF = FORNECEDORES.find((x) => x.codigo === f)?.nome ?? f;

  const historico           = [{ quando: quando(criada), quem, texto: `Pedido de reserva enviado a ${nomeF}.` }];
  let estado                = s.aPedido ? 'pendente' : 'confirmada';
  if (s.aPedido) {
    historico.push({
      quando: quando(criada + 40_000),
      quem: 'fornecedor',
      texto: `Pedido aceite como "a pedido" (localizador ${localizador}). O hotel ainda tem de confirmar.`,
    });
  } else {
    historico.push(
      { quando: quando(criada + 40_000), quem: 'fornecedor', texto: `Confirmada pelo fornecedor. Localizador ${localizador}.` },
      { quando: quando(criada + 60_000), quem: 'sistema', texto: `Processo ${processo} criado na Optigest, com o voucher V-${ref.slice(5)}.` },
    );
  }
  let custoCancelamento                    ;
  if (s.estado === 'cancelada') {
    const quandoCancelou = agora - 3 * DIA;
    custoCancelamento = avaliar(opcao.cancelamento, opcao.custo, quandoCancelou).custo;
    historico.push({
      quando: quando(quandoCancelou),
      quem: 'agente',
      texto: custoCancelamento === 0 ? 'Cancelada dentro do prazo grátis, a pedido do cliente.' : 'Cancelada com penalização.',
    });
    estado = 'cancelada';
  }
  const h = hotelDe(s.hotel);
  return {
    ref,
    criterios: c,
    opcao,
    titular: s.titular,
    canal,
    estado,
    criadaEm: quando(criada),
    localizador,
    processo,
    ...(s.aPedido ? {} : { voucher: `V-${ref.slice(5)}` }),
    ...(custoCancelamento !== undefined ? { custoCancelamento } : {}),
    ...(s.incidente
      ? {
          incidente: {
            tipo: 'sem_quarto'         ,
            texto: `${maiuscula(comArtigo(h))} avisou que não tem o quarto para a entrada de amanhã (sobrelotação).`,
            quando: quando(agora - 95 * 60_000),
          },
        }
      : {}),
    historico,
  };
}

function linha(id        , r         , numero        , valor        , data        )              {
  return { id, fornecedor: r.opcao.fornecedor, numero, localizador: r.localizador ?? '', valor, data };
}

function saudesIniciais(agora        )                                  {
  const out = {}                                   ;
  for (const f of FORNECEDORES) {
    let s = saudeInicial(f.codigo);
    for (let i = 24; i >= 1; i--) {
      const { latencia, falha } = comportamento(f, `historico|${i}`);
      const quandoFoi = agora - i * 11 * 60_000;
      const semResposta = latencia > 2400;
      s = registar(
        s,
        falha || semResposta
          ? { quando: quandoFoi, ok: false, latencia: Math.min(latencia, 2400), motivo: falha ? 'erro' : 'sem_resposta' }
          : { quando: quandoFoi, ok: true, latencia },
      );
    }

    out[f.codigo] = s.estado === 'em_pausa' ? { ...s, estado: 'normal', falhasSeguidas: 0 } : s;
  }
  return out;
}

export function estadoInicial(agora        )             {
  const hoje = dataNoFuso(agora, FUSO_DA_AGENCIA);
  const ano = Number(hoje.slice(0, 4));
  const reservas = SEMENTES.map((s) => reservaDe(s, hoje, agora, ano));
  const por = (n        ) => {
    const r = reservas.find((x) => x.ref.endsWith('-' + String(n).padStart(4, '0')));
    if (!r) throw new Error(`reserva ${n} em falta`);
    return r;
  };

  const r381 = por(381), r382 = por(382), r383 = por(383), r384 = por(384), r385 = por(385);
  const dia = (d        ) => somarDias(hoje, d);
  const faturas                = [
    linha('f1', r381, 'VT-26-08812', r381.opcao.custo, dia(-9)),
    linha('f2', r382, 'RH-INV-554213', r382.opcao.custo + 1800, dia(-5)),
    linha('f3', r383, 'W2M/26/31877', r383.opcao.custo, dia(-4)),
    linha('f4', r383, 'W2M/26/31901', r383.opcao.custo, dia(-3)),
    linha('f5', r384, 'W2M/26/32040', r384.opcao.custo, dia(-1)),
    linha('f6', r385, 'TBO-7731042', Math.round(r385.opcao.custo / 2), dia(-1)),
    { id: 'f7', fornecedor: 'TBO', numero: 'TBO-7731090', localizador: 'TB771204', valor: 21890, data: dia(-1) },
  ];

  const incidente = por(392);
  const grupos = gruposPara(incidente.criterios, incidente.canal, agora);
  const proposta = proporTroca(incidente, grupos, agora, quando(agora - 93 * 60_000));
  const propostas = proposta ? [proposta] : [];

  const ativas = reservas.filter((r) => estaAtiva(r, agora));
  const proximas = ativas.filter((r) => {
    const av = avaliar(r.opcao.cancelamento, r.opcao.custo, agora);
    return av.gratisAte !== undefined && av.gratisAte.ms - agora < 48 * HORA;
  }).length;
  const novoHotel = proposta ? comArtigo(hotelDe(proposta.alternativa.hotel), 'para') : undefined;
  const registo              = [
    {
      quando: quando(agora - 190 * 60_000),
      acao: 'conciliar_faturas',
      nivel: decidir({ tipo: 'conciliar_faturas' }).nivel,
      texto: `Comparou ${faturas.length} linhas de fatura com as reservas. As que não batem certo ficaram para uma pessoa.`,
    },
    {
      quando: quando(agora - 180 * 60_000),
      acao: 'verificar_prazos',
      nivel: decidir({ tipo: 'verificar_prazos' }).nivel,
      texto: `Verificou os prazos de cancelamento de ${ativas.length} reservas ativas. ${proximas} terminam nas próximas 48 horas.`,
    },
    {
      quando: quando(agora - 95 * 60_000),
      acao: 'consultar_estado',
      nivel: decidir({ tipo: 'consultar_estado' }).nivel,
      texto: `Recebeu o aviso: ${incidente.incidente?.texto ?? ''}`,
      ref: incidente.ref,
    },
    {
      quando: quando(agora - 94 * 60_000),
      acao: 'procurar_alternativas',
      nivel: decidir({ tipo: 'procurar_alternativas' }).nivel,
      texto: `Pesquisou ${FORNECEDORES.length} fornecedores para as mesmas datas e viu ${proposta?.vistos ?? 0} hotéis em ${destinoDe(incidente.criterios.destino).nome}.`,
      ref: incidente.ref,
    },
    ...(proposta && novoHotel
      ? [
          {
            quando: proposta.criadaEm,
            acao: 'trocar_hotel'         ,
            nivel: proposta.decisao.nivel,
            texto: `Propôs a troca ${novoHotel}. ${proposta.decisao.nivel === 'com_ok' ? 'À espera de OK.' : 'Não pode avançar sozinha.'}`,
            ref: incidente.ref,
          },
        ]
      : []),
    {
      quando: quando(agora - 40 * 60_000),
      acao: 'consultar_estado',
      nivel: decidir({ tipo: 'consultar_estado' }).nivel,
      texto: 'Perguntou à TBO pela reserva a pedido. O hotel ainda não respondeu.',
      ref: por(391).ref,
    },
  ];

  return { dia: hoje, reservas, faturas, lancadas: {}, propostas, registo, saudes: saudesIniciais(agora) };
}

export function entradaNoHotel(r         ) {
  const h = hotelDe(r.opcao.hotel);
  return instanteLocal(r.criterios.entrada, h.entrada, destinoDe(h.destino).fuso);
}
