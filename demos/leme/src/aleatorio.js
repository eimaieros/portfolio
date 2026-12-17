export function hash(texto        )         {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function gerador(semente                 )               {
  let a = typeof semente === 'string' ? hash(semente) : semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function entre(r              , min        , max        )         {
  return min + (max - min) * r();
}

export function inteiroEntre(r              , min        , max        )         {
  return Math.floor(entre(r, min, max + 1));
}

export function escolher   (r              , lista              )    {
  const item = lista[Math.floor(r() * lista.length)];
  if (item === undefined) throw new Error('escolher: lista vazia');
  return item;
}
