import { destino as destinoDe, hotel as hotelDe } from './catalogo.js';
import { formatarValor } from './dinheiro.js';
import { pessoas } from './reservas.js';
import { formatarData, formatarHora, formatarNoFuso, noitesEntre, offsetMinutos,               } from './tempo.js';

export const FUSO_DA_AGENCIA = 'Europe/Lisbon';

export const plural = (n        , um        , muitos        )         => `${n} ${n === 1 ? um : muitos}`;

export function textoOcupacao(c           )         {
  const p = pessoas(c);
  const partes = [plural(p.adultos, 'adulto', 'adultos')];
  if (p.criancas) partes.push(plural(p.criancas, 'criança', 'crianças'));
  const quartos = c.quartos.length > 1 ? `${c.quartos.length} quartos, ` : '';
  return quartos + partes.join(' e ');
}

export function textoEstadia(c           )         {
  const n = noitesEntre(c.entrada, c.saida);
  return `${formatarData(c.entrada)} a ${formatarData(c.saida)}, ${plural(n, 'noite', 'noites')}`;
}

export function horaDoHotel(inst          , codigoHotel        )         {
  const d = destinoDe(hotelDe(codigoHotel).destino);
  return `${formatarNoFuso(inst, d.fuso)}, ${d.hora}`;
}

export function horaNoSitio(inst          , codigoHotel        )         {
  const d = destinoDe(hotelDe(codigoHotel).destino);
  const aqui = horaDoHotel(inst, codigoHotel);
  if (offsetMinutos(inst.ms, d.fuso) === offsetMinutos(inst.ms, FUSO_DA_AGENCIA)) return aqui;
  return `${aqui} (${formatarNoFuso(inst, FUSO_DA_AGENCIA)} em Lisboa)`;
}

export function horaEmLisboa(inst          )         {
  return formatarHora(inst, FUSO_DA_AGENCIA);
}

export const NOME_TAXA                           = {
  taxa_turistica: 'taxa turística',
  resort_fee: 'resort fee',
  outra: 'taxa local',
};

export function textoTaxas(lista                        )         {
  return lista
    .map((t) => `${t.tipo === 'outra' ? t.descricao : NOME_TAXA[t.tipo]} de ${formatarValor(t.valor, t.moeda)}`)
    .join(' e ');
}
