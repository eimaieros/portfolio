const COM_OFFSET =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|([+-])(\d{2}):(\d{2}))$/;
const SEM_OFFSET = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)?$/;
const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

export function lerInstante(texto        )          {
  const t = texto.trim();
  const m = COM_OFFSET.exec(t);
  if (!m) return { ok: false, motivo: SEM_OFFSET.test(t) ? 'sem_fuso' : 'invalido', texto };
  const [ano, mes, dia, hora, minuto, segundo] = [m[1], m[2], m[3], m[4], m[5], m[6] ?? '0'].map(Number)

   ;
  const fracao = m[7] ? Number(('0.' + m[7]).slice(0, 5)) * 1000 : 0;
  if (!calendarioValido(ano, mes, dia) || hora > 23 || minuto > 59 || segundo > 59) {
    return { ok: false, motivo: 'invalido', texto };
  }
  let offset = 0;
  if (m[8] !== 'Z') {
    const oh = Number(m[10]);
    const om = Number(m[11]);
    if (oh > 14 || om > 59) return { ok: false, motivo: 'invalido', texto };
    offset = (m[9] === '-' ? -1 : 1) * (oh * 60 + om);
  }
  const ms = Date.UTC(ano, mes - 1, dia, hora, minuto, segundo) + Math.round(fracao) - offset * 60_000;
  return { ok: true, instante: { iso: t, ms } };
}

export function instante(texto        )           {
  const l = lerInstante(texto);
  if (!l.ok) throw new Error(`instante ${l.motivo === 'sem_fuso' ? 'sem fuso' : 'inválido'}: "${texto}"`);
  return l.instante;
}

function calendarioValido(ano        , mes        , dia        )          {
  if (mes < 1 || mes > 12 || dia < 1) return false;
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

const PARTES = new Map                             ();

function partesNoFuso(ms        , fuso        ) {
  let f = PARTES.get(fuso);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: fuso,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    PARTES.set(fuso, f);
  }
  const partes = f.formatToParts(new Date(ms));
  const valor = (tipo        ) => Number(partes.find((p) => p.type === tipo)?.value);
  return {
    ano: valor('year'),
    mes: valor('month'),
    dia: valor('day'),
    hora: valor('hour') % 24,
    minuto: valor('minute'),
    segundo: valor('second'),
  };
}

export function offsetMinutos(ms        , fuso        )         {
  const p = partesNoFuso(ms, fuso);
  const comoUtc = Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo);
  return Math.round((comoUtc - Math.floor(ms / 1000) * 1000) / 60_000);
}

const dois = (n        ) => String(n).padStart(2, '0');

export function instanteNoFuso(ms        , fuso        )           {
  const p = partesNoFuso(ms, fuso);
  const off = offsetMinutos(ms, fuso);
  const sinal = off < 0 ? '-' : '+';
  const abs = Math.abs(off);
  const iso =
    `${p.ano}-${dois(p.mes)}-${dois(p.dia)}T${dois(p.hora)}:${dois(p.minuto)}:${dois(p.segundo)}` +
    `${sinal}${dois(Math.floor(abs / 60))}:${dois(abs % 60)}`;
  return { iso, ms };
}

export function instanteLocal(data           , hora        , fuso        )           {
  const [a, m, d] = partesData(data);
  const [h, mi] = hora.split(':').map(Number)                    ;
  const parede = Date.UTC(a, m - 1, d, h, mi);
  let ms = parede - offsetMinutos(parede, fuso) * 60_000;
  ms = parede - offsetMinutos(ms, fuso) * 60_000;
  return instanteNoFuso(ms, fuso);
}

function partesData(data           )                           {
  const m = DATA.exec(data);
  if (!m) throw new Error(`data inválida: "${data}"`);
  const partes = [Number(m[1]), Number(m[2]), Number(m[3])]                            ;
  if (!calendarioValido(...partes)) throw new Error(`data inválida: "${data}"`);
  return partes;
}

export function eData(texto        )          {
  try {
    partesData(texto);
    return true;
  } catch {
    return false;
  }
}

export function dataNoFuso(ms        , fuso        )            {
  const p = partesNoFuso(ms, fuso);
  return `${p.ano}-${dois(p.mes)}-${dois(p.dia)}`;
}

export function somarDias(data           , dias        )            {
  const [a, m, d] = partesData(data);
  const x = new Date(Date.UTC(a, m - 1, d + dias));
  return `${x.getUTCFullYear()}-${dois(x.getUTCMonth() + 1)}-${dois(x.getUTCDate())}`;
}

export function noitesEntre(entrada           , saida           )         {
  const [a1, m1, d1] = partesData(entrada);
  const [a2, m2, d2] = partesData(saida);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000);
}

export function diaDaSemana(data           )         {
  const [a, m, d] = partesData(data);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

const FORMATOS = new Map                             ();
function formato(chave        , opcoes                            ) {
  let f = FORMATOS.get(chave);
  if (!f) {
    f = new Intl.DateTimeFormat('pt-PT', opcoes);
    FORMATOS.set(chave, f);
  }
  return f;
}

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']         ;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']         ;

export function formatarData(data           , estilo                            = 'curta')         {
  const [a, m, d] = partesData(data);
  const ms = Date.UTC(a, m - 1, d, 12);
  if (estilo === 'longa') {
    return formato('longa', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(ms);
  }
  if (estilo === 'dia') return `${d} ${MESES[m - 1]}`;
  return `${SEMANA[new Date(ms).getUTCDay()]}, ${dois(d)}/${dois(m)}`;
}

export function formatarHora(inst          , fuso        )         {
  return formato('hora:' + fuso, { timeZone: fuso, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(inst.ms);
}

export function formatarNoFuso(inst          , fuso        )         {
  return `${formatarData(dataNoFuso(inst.ms, fuso))}, ${formatarHora(inst, fuso)}`;
}

export function formatarDuracao(ms        )         {
  const minutos = Math.round(Math.abs(ms) / 60_000);
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 48) return `${horas} h`;
  return `${Math.round(horas / 24)} dias`;
}
