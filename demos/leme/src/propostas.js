import { avaliar } from './cancelamento.js';
import { QUARTOS, REGIMES, destino as destinoDe, hotel as hotelDe } from './catalogo.js';
import { aoEuroAcima, formatarEuros, percentagemDe,               } from './dinheiro.js';

import { formatarNoFuso, lerInstante } from './tempo.js';
import { FUSO_DA_AGENCIA, horaDoHotel, textoEstadia, textoOcupacao, textoTaxas } from './textos.js';

export const MAX_LINHAS = 8;

export function precoParaCliente(o               , canal       , comissao        )           {
  return canal === 'b2b' ? aoEuroAcima(o.preco.pvp + percentagemDe(o.preco.pvp, comissao)) : o.preco.pvp;
}

export function proximoIdProposta(existentes                   , ano        )         {
  const prefixo = `P-${ano}-`;
  const n = existentes
    .filter((id) => id.startsWith(prefixo))
    .map((id) => Number(id.slice(prefixo.length)))
    .filter(Number.isFinite);
  return prefixo + String(Math.max(0, ...n) + 1).padStart(4, '0');
}

function chaveDaEstadia(c           )         {
  return `${c.destino}|${c.entrada}|${c.saida}|${c.quartos.map((o) => `${o.adultos}:${o.criancas.join('.')}`).join('|')}`;
}

export function mesmaEstadia(linhas                          )          {
  return new Set(linhas.map((l) => chaveDaEstadia(l.criterios))).size <= 1;
}

export function textoDaEstadia(c           )         {
  return `${destinoDe(c.destino).nome}, ${textoEstadia(c)}, ${textoOcupacao(c)}`;
}

export function cancelamentoParaCliente(o               , agora        )         {
  const av = avaliar(o.cancelamento, o.preco.pvp, agora);
  if (av.incerto) return 'Condições de cancelamento por confirmar';
  if (av.gratis && av.gratisAte) return `Cancelamento grátis até ${horaDoHotel(av.gratisAte, o.hotel)}`;
  if (o.cancelamento.tipo === 'nao_reembolsavel') return 'Não reembolsável';
  return 'Cancelamento com custos';
}

export function descreverLinha(l               , p                                             , agora        ) {
  const o = l.opcao;
  const h = hotelDe(o.hotel);
  const extras           = [];
  if (o.estado === 'RQ') extras.push('Sujeito a confirmação do hotel');
  if (o.pagamento === 'hotel') extras.push('Paga-se no hotel');
  return {
    hotel: h.nome,
    sobre: `${h.estrelas} estrelas, ${h.zona}`,
    quarto: `${QUARTOS[o.quarto].nome}, ${REGIMES[o.regime].nome.toLowerCase()}`,
    cancelamento: cancelamentoParaCliente(o, agora),
    preco: precoParaCliente(o, p.canal, p.comissao),
    noHotel: textoTaxas(l.noHotel),
    extras,
  };
}

export function textoValidade(p                                   )         {
  const lido = lerInstante(p.criadaEm);
  const quando = lido.ok ? formatarNoFuso(lido.instante, FUSO_DA_AGENCIA) : p.criadaEm;
  return `Preços de ${quando} (hora de Lisboa), a confirmar no momento da reserva.`;
}

export function textoDaProposta(p                 , agora        )         {
  const blocos           = [];
  const uma = mesmaEstadia(p.linhas);
  const primeira = p.linhas[0];
  const titulo = p.para ? `*Proposta da NHCS para ${p.para}*` : '*Proposta da NHCS*';
  blocos.push(uma && primeira ? `${titulo}\n${textoDaEstadia(primeira.criterios)}` : titulo);
  p.linhas.forEach((l, i) => {
    const d = descreverLinha(l, p, agora);
    const linhas = [`*${i + 1}. ${d.hotel}*, ${d.sobre}`];
    if (!uma) linhas.push(textoDaEstadia(l.criterios));
    linhas.push(d.quarto, d.cancelamento, ...d.extras, `Total: *${formatarEuros(d.preco)}*`);
    if (d.noHotel) linhas.push(`A pagar no hotel: ${d.noHotel}`);
    blocos.push(linhas.join('\n'));
  });
  blocos.push(textoValidade(p));
  return blocos.join('\n\n');
}
