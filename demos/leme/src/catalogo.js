import { hash } from './aleatorio.js';

export const FORNECEDORES                        = [
  { codigo: 'W2M', nome: 'W2M', via: 'hub', latencia: [520, 1100], erro: 0.02 },
  { codigo: 'RATEHAWK', nome: 'RateHawk', via: 'direta', latencia: [650, 1500], erro: 0.03 },
  { codigo: 'TBO', nome: 'TBO', via: 'hub', latencia: [900, 2900], erro: 0.05 },
  { codigo: 'VETURIS', nome: 'Veturis', via: 'hub', latencia: [380, 900], erro: 0.02 },
  { codigo: 'NHCS', nome: 'Contratos NHCS', via: 'propria', latencia: [60, 140], erro: 0 },
];

export function fornecedor(codigo                  )             {
  const f = FORNECEDORES.find((x) => x.codigo === codigo);
  if (!f) throw new Error(`fornecedor desconhecido: ${codigo}`);
  return f;
}

export const NOME_VIA                      = {
  hub: 'via hub',
  direta: 'ligação direta',
  propria: 'tarifário próprio',
};

export const DESTINOS                     = [
  { codigo: 'LIS', nome: 'Lisboa', pais: 'Portugal', fuso: 'Europe/Lisbon', hora: 'hora de Lisboa' },
  { codigo: 'OPO', nome: 'Porto', pais: 'Portugal', fuso: 'Europe/Lisbon', hora: 'hora do Porto' },
  { codigo: 'ALG', nome: 'Algarve', pais: 'Portugal', fuso: 'Europe/Lisbon', hora: 'hora do Algarve' },
  { codigo: 'MAD', nome: 'Madrid', pais: 'Espanha', fuso: 'Europe/Madrid', hora: 'hora de Madrid' },
  { codigo: 'LAS', nome: 'Las Vegas', pais: 'Estados Unidos', fuso: 'America/Los_Angeles', hora: 'hora de Las Vegas' },
];

export function destino(codigo        )          {
  const d = DESTINOS.find((x) => x.codigo === codigo);
  if (!d) throw new Error(`destino desconhecido: ${codigo}`);
  return d;
}

export const QUARTOS                                                                                                     = {
  DUPLO: { nome: 'Duplo standard', fator: 1, capacidade: 2 },
  TWIN: { nome: 'Duplo com duas camas', fator: 1, capacidade: 2 },
  DUPLO_SUP: { nome: 'Duplo superior', fator: 1.22, capacidade: 2 },
  JUNIOR_SUITE: { nome: 'Júnior suite', fator: 1.65, capacidade: 3 },
  FAMILIAR: { nome: 'Familiar', fator: 1.45, capacidade: 4 },
};

export const REGIMES                                                                               = {
  SA: { nome: 'Só alojamento', porPessoaNoite: 0 },
  AP: { nome: 'Pequeno-almoço', porPessoaNoite: 1400 },
  MP: { nome: 'Meia pensão', porPessoaNoite: 3800 },
  PC: { nome: 'Pensão completa', porPessoaNoite: 6200 },
  TI: { nome: 'Tudo incluído', porPessoaNoite: 9000 },
};

export const CODIGOS                                    = {
  W2M: {
    regimes: { SA: 'SA', AP: 'AD', MP: 'MP', PC: 'PC', TI: 'TI' },
    quartos: {
      DUPLO: { codigo: 'DBL.ST', descricao: 'Doble Estándar' },
      TWIN: { codigo: 'TWN.ST', descricao: 'Doble 2 camas' },
      DUPLO_SUP: { codigo: 'DBL.SU', descricao: 'Doble Superior' },
      JUNIOR_SUITE: { codigo: 'JSU.ST', descricao: 'Junior Suite' },
      FAMILIAR: { codigo: 'FAM.ST', descricao: 'Familiar' },
    },
  },
  RATEHAWK: {
    regimes: { SA: 'nomeal', AP: 'breakfast', MP: 'half-board', PC: 'full-board', TI: 'all-inclusive' },
    quartos: {
      DUPLO: { codigo: 'std-dbl', descricao: 'Standard Double room' },
      TWIN: { codigo: 'std-twn', descricao: 'Standard Twin room' },
      DUPLO_SUP: { codigo: 'sup-dbl', descricao: 'Superior Double room' },
      JUNIOR_SUITE: { codigo: 'jr-suite', descricao: 'Junior Suite' },
      FAMILIAR: { codigo: 'family', descricao: 'Family room' },
    },
  },
  TBO: {
    regimes: { SA: 'RO', AP: 'BB', MP: 'HB', PC: 'FB', TI: 'AI' },
    quartos: {
      DUPLO: { codigo: 'DBL-STD', descricao: 'DBL STD' },
      TWIN: { codigo: 'TWN-STD', descricao: 'TWN STD' },
      DUPLO_SUP: { codigo: 'DBL-SUP', descricao: 'DBL SUP' },
      JUNIOR_SUITE: { codigo: 'JS', descricao: 'JR SUITE' },
      FAMILIAR: { codigo: 'FAM', descricao: 'FAMILY' },
    },
  },
  VETURIS: {
    regimes: { SA: 'SA', AP: 'AD', MP: 'MP', PC: 'PC', TI: 'TI' },
    quartos: {
      DUPLO: { codigo: 'DB', descricao: 'Doble' },
      TWIN: { codigo: 'TW', descricao: 'Doble dos camas' },
      DUPLO_SUP: { codigo: 'DS', descricao: 'Doble superior' },
      JUNIOR_SUITE: { codigo: 'JS', descricao: 'Junior suite' },
      FAMILIAR: { codigo: 'FM', descricao: 'Familiar' },
    },
  },
  NHCS: {
    regimes: { SA: 'SA', AP: 'AP', MP: 'MP', PC: 'PC', TI: 'TI' },
    quartos: {
      DUPLO: { codigo: 'DUP', descricao: 'Duplo' },
      TWIN: { codigo: 'TWI', descricao: 'Twin' },
      DUPLO_SUP: { codigo: 'DUS', descricao: 'Duplo Superior' },
      JUNIOR_SUITE: { codigo: 'JST', descricao: 'Júnior Suite' },
      FAMILIAR: { codigo: 'FAM', descricao: 'Familiar' },
    },
  },
};

export function quartoDoFornecedor(f                  , codigo        )                         {
  const tabela = CODIGOS[f].quartos;
  return (Object.keys(tabela)                ).find((t) => tabela[t].codigo === codigo);
}

export function regimeDoFornecedor(f                  , codigo        )                     {
  const tabela = CODIGOS[f].regimes;
  return (Object.keys(tabela)            ).find((r) => tabela[r] === codigo);
}

const LETRA                                   = { W: 'W2M', R: 'RATEHAWK', T: 'TBO', V: 'VETURIS', N: 'NHCS' };

function codigoNoFornecedor(f                  , codigo        )         {
  const n = hash(f + ':' + codigo);
  switch (f) {
    case 'W2M':
      return String(10000 + (n % 89999));
    case 'RATEHAWK':
      return 'rh-' + String(1000000 + (n % 8999999));
    case 'TBO':
      return String(1000000 + (n % 899999));
    case 'VETURIS':
      return String(1000 + (n % 8999));
    case 'NHCS':
      return 'CT-' + codigo;
  }
}

const QUARTO_LETRA                             = { D: 'DUPLO', T: 'TWIN', S: 'DUPLO_SUP', J: 'JUNIOR_SUITE', F: 'FAMILIAR' };

const LINHAS                                                       = {
  LIS: {
    entrada: '15:00',
    hoteis: [
      ['LIS01', 'Palacete Vilardes', 'Príncipe Real', 5, 310, 'DSJ', 'SA AP', 'WRTN'],
      ['LIS02', 'Casa Oriel', 'Alfama', 4, 165, 'DTS', 'SA AP', 'WRV'],
      ['LIS03', 'Lumen Avenida', 'Avenida da Liberdade', 5, 285, 'DSJF', 'SA AP MP', 'WRTV'],
      ['LIS04', 'Estalagem do Cais', 'Cais do Sodré', 3, 98, 'DT', 'SA AP', 'RTV'],
      ['LIS05', 'Hotel Navegante', 'Belém', 4, 142, 'DTF', 'SA AP MP', 'WRTVN'],
      ['LIS06', 'Doca Norte', 'Parque das Nações', 4, 128, 'DTSF', 'SA AP', 'WRT'],
      ['LIS07', 'Casa Albarrã', 'Graça', 3, 88, 'DT', 'SA AP', 'RV'],
      ['LIS08', 'Hotel Quatro Esquinas', 'Chiado', 4, 176, 'DS', 'SA AP', 'WRTV'],
    ],
  },
  OPO: {
    entrada: '15:00',
    hoteis: [
      ['OPO01', 'Torreão da Ribeira', 'Ribeira', 4, 150, 'DTS', 'SA AP', 'WRTV'],
      ['OPO02', 'Casa Frandim', 'Cedofeita', 3, 84, 'DT', 'SA AP', 'RV'],
      ['OPO03', 'Palacete Monfalim', 'Boavista', 5, 240, 'DSJ', 'SA AP', 'WRTN'],
      ['OPO04', 'Foz Atlântica', 'Foz do Douro', 4, 135, 'DTF', 'SA AP MP', 'WRT'],
      ['OPO05', 'Hotel Douro Lento', 'Baixa', 3, 92, 'DT', 'SA AP', 'WRTV'],
      ['OPO06', 'Miragaia Doze', 'Miragaia', 4, 158, 'DS', 'SA AP', 'RTV'],
    ],
  },
  ALG: {
    entrada: '15:00',
    hoteis: [
      ['ALG01', 'Resort Alcamar', 'Albufeira', 5, 260, 'DSJF', 'AP MP TI', 'WRTVN'],
      ['ALG02', 'Hotel Ria Sereia', 'Tavira', 4, 132, 'DTF', 'SA AP MP', 'WRV'],
      ['ALG03', 'Quinta Murtal', 'Loulé', 4, 175, 'DSJ', 'AP MP', 'RT'],
      ['ALG04', 'Casa Ponta Amarela', 'Lagos', 3, 96, 'DT', 'SA AP', 'RV'],
      ['ALG05', 'Hotel Alvorada Mar', 'Vilamoura', 4, 148, 'DTF', 'AP MP TI', 'WRTV'],
      ['ALG06', 'Estalagem Cerro Baixo', 'Portimão', 3, 82, 'DTF', 'SA AP', 'WRT'],
    ],
  },
  MAD: {
    entrada: '14:00',
    hoteis: [
      ['MAD01', 'Palacio Almanzora', 'Salamanca', 5, 295, 'DSJ', 'SA AP', 'WRTV'],
      ['MAD02', 'Hotel Prado Doce', 'Barrio de las Letras', 4, 162, 'DTS', 'SA AP', 'WRTV'],
      ['MAD03', 'Hotel Malasaña Norte', 'Malasaña', 3, 94, 'DT', 'SA AP', 'WRV'],
      ['MAD04', 'Residencia Chamberí Alta', 'Chamberí', 4, 139, 'DTF', 'SA AP', 'WTV'],
      ['MAD05', 'Hotel Retiro Verde', 'Retiro', 4, 171, 'DSF', 'SA AP', 'RTV'],
      ['MAD06', 'Hotel Ópera Quince', 'Ópera', 3, 108, 'DT', 'SA AP', 'WRT'],
    ],
  },
  LAS: {
    entrada: '16:00',
    hoteis: [
      ['LAS01', 'The Mesa Crown', 'Strip', 5, 265, 'DSJ', 'SA', 'WRT'],
      ['LAS02', 'Desert Lantern', 'Strip', 4, 145, 'DTS', 'SA', 'WRT'],
      ['LAS03', 'Neon Row Suites', 'Downtown', 3, 86, 'DT', 'SA', 'RT'],
      ['LAS04', 'Silver Basin Resort', 'Summerlin', 4, 158, 'DTF', 'SA AP', 'RT'],
      ['LAS05', 'Canyon Ember Lodge', 'Summerlin', 4, 132, 'DT', 'SA AP', 'WR'],
      ['LAS06', 'Cholla Garden Inn', 'Paradise', 3, 79, 'DTF', 'SA', 'RT'],
    ],
  },
};

export const HOTEIS                   = Object.entries(LINHAS).flatMap(([dest, { entrada, hoteis }]) =>
  hoteis.map(([codigo, nome, zona, estrelas, euros, quartos, regimes, fornecedores])        => {
    const codigos                                            = {};
    for (const letra of fornecedores) {
      const f = LETRA[letra];
      if (f) codigos[f] = codigoNoFornecedor(f, codigo);
    }
    return {
      codigo,
      nome,
      destino: dest,
      zona,
      estrelas,
      base: euros * 100,
      quartos: [...quartos].map((l) => QUARTO_LETRA[l]).filter((q)                  => q !== undefined),
      regimes: regimes.split(' ')            ,
      entrada,
      codigos,
    };
  }),
);

export function comArtigo(h                     , preposicao                            = '')         {
  const feminino = /^(Casa|Estalagem|Quinta|Residencia|Residência|Pousada|Vila)\b/.test(h.nome);
  const artigo = feminino ? 'a' : 'o';
  const junto = { '': artigo, em: feminino ? 'na' : 'no', de: feminino ? 'da' : 'do', para: `para ${artigo}` }[preposicao];
  return `${junto} ${h.nome}`;
}

export function hotel(codigo        )        {
  const h = HOTEIS.find((x) => x.codigo === codigo);
  if (!h) throw new Error(`hotel desconhecido: ${codigo}`);
  return h;
}

export function hotelDoFornecedor(f                  , codigoFornecedor        )                    {
  return HOTEIS.find((h) => h.codigos[f] === codigoFornecedor);
}

export function hoteisDe(codigoDestino        )                   {
  return HOTEIS.filter((h) => h.destino === codigoDestino);
}
