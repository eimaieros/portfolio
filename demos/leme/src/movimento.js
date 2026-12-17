export const CURVAS = {

  entrada: [0.16, 1, 0.3, 1],

  toque: [0.2, 0, 0, 1],

  ciclo: [0.37, 0, 0.63, 1],
}         ;

const ORB_PENSA = 700;
const ORB_REPOUSO = 4200;

export const DURACOES = {

  toque: 140,
  revelarOpacidade: 150,
  revelarDeslocamento: 220,
  ecraOpacidade: 180,
  ecraDeslocamento: 260,

  escalonamento: 34,

  tremor: 55,

  orbResposta: 900,

  orbPensa: ORB_PENSA,
  orbRepouso: ORB_REPOUSO,

  orbCicloPensa: ORB_PENSA * 2,
  orbCicloRepouso: ORB_REPOUSO * 2,
}         ;

export const FRACAO_MAXIMA = 0.12;

export function intervaloParallax(offsetY        , height        ) {

  const alcance = Math.max(1, height);
  return {
    inputRange: [offsetY, offsetY + alcance],
    outputRange: [0, alcance * FRACAO_MAXIMA],
  };
}

export function intervaloEspinha(
  offsetY        ,
  altura        ,
  viewportHeight        ,
)                   {
  const inicio = offsetY - viewportHeight;
  return [inicio, Math.max(inicio + 1, offsetY + altura - viewportHeight)];
}

export function deslocamentoDoPreenchimento(altura        )                   {
  return [-altura / 2, 0];
}
