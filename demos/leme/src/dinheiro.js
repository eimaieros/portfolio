export function deEuros(valor        )           {
  return Math.round(valor * 100);
}

export function percentagemDe(valor          , pct        )           {
  return Math.round((valor * pct) / 100);
}

export function aoEuroAcima(valor          )           {
  return Math.ceil(valor / 100) * 100;
}

const EUROS = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' });

export function formatarEuros(valor          )         {
  return EUROS.format(valor / 100);
}

const MOEDAS = new Map                           ();

export function formatarValor(valor        , moeda        )         {
  if (moeda === 'EUR') return formatarEuros(valor);
  let f = MOEDAS.get(moeda);
  if (!f) {
    f = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: moeda });
    MOEDAS.set(moeda, f);
  }
  return f.format(valor / 100);
}

export function formatarDiferenca(valor          )         {
  if (valor === 0) return formatarEuros(0);
  const sinal = valor > 0 ? '+' : '−';
  return sinal + formatarEuros(Math.abs(valor));
}

export function formatarPercentagem(valor        )         {
  return new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(valor) + ' %';
}
