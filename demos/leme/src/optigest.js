export function optigestSimulada(esperar                               , ano        , inicio = 400)                             {
  const processos = new Map                ();
  const vouchers = new Map                ();
  const lancamentos = new Map                ();
  let seq = inicio;
  return {
    processos,
    lancamentos,
    async criarProcesso(r) {
      await esperar(180);
      const ja = processos.get(r.ref);
      if (ja) return ja;
      seq += 1;
      const p = `P${ano}/${String(seq).padStart(5, '0')}`;
      processos.set(r.ref, p);
      return p;
    },
    async emitirVoucher(processo, r) {
      await esperar(120);
      const chave = `${processo}|${r.ref}`;
      const ja = vouchers.get(chave);
      if (ja) return ja;
      const v = `V-${r.ref.slice(5)}`;
      vouchers.set(chave, v);
      return v;
    },
    async lancarFatura(processo, l) {
      await esperar(160);
      const ja = lancamentos.get(l.id);
      if (ja) return ja;
      const lanc = `FF-${processo.slice(1, 5)}-${l.numero}`;
      lancamentos.set(l.id, lanc);
      return lanc;
    },
    async anularServico() {
      await esperar(120);
    },
  };
}
