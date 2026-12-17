export const NOME_LIGACAO                                = {
  normal: 'Normal',
  em_pausa: 'Em pausa',
  a_testar: 'A testar',
};

export const REGRAS_SAUDE = { falhasParaPausa: 3, pausaMs: 60_000, janela: 40 }         ;

export function saudeInicial(fornecedor                  )        {
  return { fornecedor, estado: 'normal', falhasSeguidas: 0, amostras: [] };
}

export function podeChamar(s       , agora        )                                  {
  if (s.estado !== 'em_pausa') return { pode: true, saude: s };
  if (s.pausaAte !== undefined && agora >= s.pausaAte) return { pode: true, saude: { ...s, estado: 'a_testar' } };
  return { pode: false, saude: s };
}

export function registar(s       , a         )        {
  const amostras = [...s.amostras, a].slice(-REGRAS_SAUDE.janela);
  if (a.ok) return { fornecedor: s.fornecedor, estado: 'normal', falhasSeguidas: 0, amostras };
  const falhasSeguidas = s.falhasSeguidas + 1;
  if (s.estado === 'a_testar' || falhasSeguidas >= REGRAS_SAUDE.falhasParaPausa) {
    return { fornecedor: s.fornecedor, estado: 'em_pausa', falhasSeguidas, pausaAte: a.quando + REGRAS_SAUDE.pausaMs, amostras };
  }
  return { fornecedor: s.fornecedor, estado: s.estado, falhasSeguidas, amostras };
}

function percentil(valores                   , p        )                     {
  if (!valores.length) return undefined;
  const ordenados = [...valores].sort((a, b) => a - b);
  return ordenados[Math.min(ordenados.length - 1, Math.ceil((p / 100) * ordenados.length) - 1)];
}

export function resumo(s       ) {
  const ok = s.amostras.filter((a) => a.ok);
  const latencias = ok.map((a) => a.latencia);
  return {
    pedidos: s.amostras.length,
    p50: percentil(latencias, 50),
    p95: percentil(latencias, 95),
    taxaDeFalha: s.amostras.length ? (s.amostras.length - ok.length) / s.amostras.length : 0,
    ultimaResposta: ok.at(-1)?.quando,
  };
}
