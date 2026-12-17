import { MARCA } from './src/marca.js';
import { CURVAS, DURACOES } from './src/movimento.js';
import { PAPEIS, NOME_AREA, podeVer, areaInicial, veCusto, veClientes } from './src/acessos.js';
import { agregar, filtrar, ordenar, diferencaNoMesmoProduto, comPreco, taxasDoHotel } from './src/agregacao.js';
import { decidir, EXEMPLOS, NOME_NIVEL, LIMITES } from './src/autonomia.js';
import { avaliar } from './src/cancelamento.js';
import { DESTINOS, FORNECEDORES, HOTEIS, NOME_VIA, QUARTOS, REGIMES, comArtigo, destino as destinoDe, fornecedor as fornecedorDe, hotel as hotelDe } from './src/catalogo.js';
import {
  LIMITE_PESQUISA_MS,
  FUSO_DA_AGENCIA,
  pesquisar,
  cotar,
  opcaoCotada,
  reservar,
  cancelar,
  consultarPendente,
  executarTroca,
  evento,
} from './src/central.js';
import { estadoInicial, entradaNoHotel } from './src/demo.js';
import { formatarEuros, formatarDiferenca, formatarPercentagem, aoEuroAcima, percentagemDe } from './src/dinheiro.js';
import { conciliar, resumo as resumoFaturas, NOME_CONCILIACAO } from './src/faturas.js';
import { criarSimulador } from './src/fornecedores.js';
import { optigestSimulada } from './src/optigest.js';
import { REGRAS, EXPLICACAO } from './src/preco.js';
import { NOME_ESTADO, PEDIDOS, proximaReferencia, comEvento, fase, estaAtiva } from './src/reservas.js';
import { MAX_LINHAS, descreverLinha, mesmaEstadia, precoParaCliente, proximoIdProposta, textoDaEstadia, textoDaProposta, textoValidade } from './src/propostas.js';
import { plural, textoOcupacao, textoEstadia, horaDoHotel, horaNoSitio, textoTaxas } from './src/textos.js';
import { NOME_LIGACAO, resumo as resumoSaude, REGRAS_SAUDE } from './src/saude.js';
import { dataNoFuso, formatarData, formatarDuracao, formatarHora, formatarNoFuso, instanteNoFuso, noitesEntre, somarDias, diaDaSemana, offsetMinutos, eData } from './src/tempo.js';

class Seguro {
  constructor(t) {
    this.t = t;
  }
}
const ESCAPAR = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapar = (s) => String(s).replace(/[&<>"']/g, (c) => ESCAPAR[c]);
const cru = (t) => new Seguro(t);

function valor(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof Seguro) return v.t;
  if (Array.isArray(v)) return v.map(valor).join('');
  return escapar(v);
}

function html(partes, ...valores) {
  let out = partes[0];
  for (let i = 0; i < valores.length; i++) out += valor(valores[i]) + partes[i + 1];
  return new Seguro(out);
}

const TRACOS = {
  hoje: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  pesquisa: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  reservas: '<path d="M9.5 6H20M9.5 12H20M9.5 18H20"/><path d="m3.5 6 1.3 1.3L7.2 5M3.5 12l1.3 1.3 2.4-2.3M3.5 18l1.3 1.3 2.4-2.3"/>',
  faturas: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  ligacoes: '<path d="M5 20v-4M10 20v-8M15 20V8M20 20V4"/>',
  autonomia: '<path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7z"/>',
  mais: '<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',
  certo: '<path d="m5 12.5 4.2 4.2L19 7"/>',
  relogio: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  alerta: '<path d="M12 4.5 3.2 19.5h17.6z"/><path d="M12 10v4.2M12 16.8v.4"/>',
  pausa: '<path d="M9 6v12M15 6v12"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  traco: '<path d="M6 12h12"/>',
  propostas: '<path d="M7 3.5h7.5l3.5 3.5v13.5H7z"/><path d="M14.5 3.5V7H18M10 11.5h5M10 15.5h5"/>',
  juntar: '<path d="M12 5.5v13M5.5 12h13"/>',
  copiar: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  imprimir: '<path d="M7 9V3.5h10V9M7 17H4.5v-6.5A1.5 1.5 0 0 1 6 9h12a1.5 1.5 0 0 1 1.5 1.5V17H17"/><path d="M7 14h10v6.5H7z"/>',
  olho: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
};

const icone = (nome, classe = 'icone') =>
  cru(`<svg class="${classe}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${TRACOS[nome]}</svg>`);

const euros = formatarEuros;
const nf1 = new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const segundos = (ms) => `${nf1.format(ms / 1000)} s`;

function fusoDoHotel(codigo) {
  return destinoDe(hotelDe(codigo).destino);
}

function prazoEmDuasLinhas(inst, codigoHotel, agora) {
  const d = fusoDoHotel(codigoHotel);
  const outra = offsetMinutos(inst.ms, d.fuso) !== offsetMinutos(inst.ms, FUSO_DA_AGENCIA);
  return {
    hora: formatarNoFuso(inst, d.fuso),
    onde: `${d.hora}${outra ? ` (${formatarHora(inst, FUSO_DA_AGENCIA)} em Lisboa)` : ''}, ${emQuanto(inst.ms, agora)}`,
  };
}

function emQuanto(ms, agora) {
  const d = ms - agora;
  return d >= 0 ? `daqui a ${formatarDuracao(d)}` : `há ${formatarDuracao(d)}`;
}

function cancelamentoDe(o, agora) {
  const av = avaliar(o.cancelamento, o.custo, agora);
  if (av.incerto) {
    return { tipo: 'alerta', icone: 'alerta', texto: 'Prazo por confirmar', detalhe: 'O fornecedor mandou o prazo sem fuso horário. Até confirmar, conta como não reembolsável.' };
  }
  if (av.gratis && av.gratisAte) {
    const hora = emModoCliente() ? horaDoHotel(av.gratisAte, o.hotel) : horaNoSitio(av.gratisAte, o.hotel);
    return { tipo: 'ok', icone: 'certo', texto: `Grátis até ${hora}`, detalhe: emQuanto(av.gratisAte.ms, agora) };
  }
  if (o.cancelamento.tipo === 'nao_reembolsavel') return { tipo: 'alerta', icone: 'alerta', texto: 'Não reembolsável' };
  return { tipo: 'alerta', icone: 'alerta', texto: veInterno() ? `Cancelar agora custa ${euros(av.custo)}` : 'Cancelar agora tem custo' };
}

const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
const curva = (nome) => `cubic-bezier(${CURVAS[nome].join(', ')})`;

function revelar(elementos) {
  if (reduzir.matches) return;
  elementos.slice(0, 5).forEach((el, i) => {
    el.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: DURACOES.revelarOpacidade,
      delay: i * DURACOES.escalonamento,
      easing: curva('entrada'),
      fill: 'backwards',
    });
    el.animate([{ transform: 'translateY(8px)' }, { transform: 'none' }], {
      duration: DURACOES.revelarDeslocamento,
      delay: i * DURACOES.escalonamento,
      easing: curva('entrada'),
      fill: 'backwards',
    });
  });
}

const CHAVE = 'leme:v1';
const hoje = () => dataNoFuso(Date.now(), FUSO_DA_AGENCIA);
const ano = () => Number(hoje().slice(0, 4));

function carregar() {
  try {
    const x = JSON.parse(localStorage.getItem(CHAVE) ?? 'null');
    if (x?.dados?.dia === hoje() && PAPEIS[x.papel]) return x;
  } catch {

  }
  return null;
}

function guardar() {
  try {
    localStorage.setItem(
      CHAVE,
      JSON.stringify({ dados: estado.dados, papel: estado.papel, guiaFechado: estado.guiaFechado, modoCliente: estado.modoCliente, rascunho: estado.rascunho }),
    );
  } catch {

  }
}

function proximaSexta() {
  const h = hoje();
  const faltam = (5 - diaDaSemana(h) + 7) % 7 || 7;
  return somarDias(h, faltam < 2 ? faltam + 7 : faltam);
}

const filtrosVazios = () => ({ soGratis: false, soImediata: false, comPequenoAlmoco: false, fornecedores: [], estrelas: [], zona: '', precoMax: 0, nome: '' });

const guardado = carregar();
const estado = {
  papel: guardado?.papel ?? 'nhcs',
  dados: guardado?.dados ?? estadoInicial(Date.now()),
  guiaFechado: guardado?.guiaFechado ?? false,

  modoCliente: guardado?.modoCliente ?? false,

  rascunho: guardado?.rascunho ?? { para: '', linhas: [] },
  pesquisa: {
    criterios: { destino: 'LIS', entrada: proximaSexta(), saida: somarDias(proximaSexta(), 2), quartos: [{ adultos: 2, criancas: [] }], nacionalidade: 'PT' },
    emCurso: false,
    pistas: new Map(),
    resultado: null,
    filtros: filtrosVazios(),
    lugar: '',
    ordem: 'preco',
    tentativa: 0,
    comissao: 10,
  },
  reservas: { filtro: 'ativas', procura: '' },
  painel: null,
  rota: { area: 'hoje', param: null },
};

const relogio = { agora: () => Date.now(), esperar: (ms) => new Promise((r) => setTimeout(r, ms)) };
const simuladores = Object.fromEntries(FORNECEDORES.map((f) => [f.codigo, criarSimulador(f.codigo, relogio)]));
const ultimoProcesso = () =>
  Math.max(400, ...estado.dados.reservas.map((r) => Number(r.processo?.split('/')[1] ?? 0)).filter(Number.isFinite));
const deps = { relogio, simuladores, optigest: optigestSimulada(relogio.esperar, ano(), ultimoProcesso()) };

const canal = () => (estado.papel === 'parceiro' ? 'b2b' : 'balcao');

function mudarDados(mudanca) {
  estado.dados = { ...estado.dados, ...mudanca };
  guardar();
}

function trocarReserva(nova) {
  const existe = estado.dados.reservas.some((r) => r.ref === nova.ref);
  mudarDados({
    reservas: existe ? estado.dados.reservas.map((r) => (r.ref === nova.ref ? nova : r)) : [nova, ...estado.dados.reservas],
  });
}

function registarIA(acao, texto, ref) {
  const d = decidir(
    acao === 'trocar_hotel'
      ? { tipo: 'trocar_hotel', diferencaCusto: 0, mesmaCategoria: true, gratisParaCliente: true }
      : { tipo: acao },
  );
  mudarDados({ registo: [...estado.dados.registo, { quando: instanteNoFuso(Date.now(), FUSO_DA_AGENCIA).iso, acao, nivel: d.nivel, texto, ...(ref ? { ref } : {}) }] });
}

const AREAS = ['hoje', 'pesquisa', 'propostas', 'reservas', 'faturas', 'ligacoes', 'autonomia'];

const AREAS_CLIENTE = ['pesquisa', 'propostas'];
const $ = (s, r = document) => r.querySelector(s);
const main = $('#conteudo');

function lerRota() {
  const [area, ...resto] = location.hash.replace(/^#\/?/, '').split('/');
  const r = { area: area || null, param: resto.length ? decodeURIComponent(resto.join('/')) : null };
  if (!r.area || !AREAS.includes(r.area) || !podeVer(estado.papel, r.area)) return { area: areaInicial(estado.papel), param: null };
  if (emModoCliente() && !AREAS_CLIENTE.includes(r.area)) return { area: 'pesquisa', param: null };
  return r;
}

function ligacao(area, atual) {
  return html`<a href="#/${area}" ${area === atual ? cru('aria-current="page"') : ''}>${icone(area)}<span>${NOME_AREA[area]}</span></a>`;
}

function desenharNav(atual) {
  const areas = PAPEIS[estado.papel].areas.filter((a) => !emModoCliente() || AREAS_CLIENTE.includes(a));
  $('#nav').innerHTML = valor(areas.map((a) => ligacao(a, atual)));
  const cabem = areas.length <= 5 ? areas : areas.slice(0, 4);
  const resto = areas.length <= 5 ? [] : areas.slice(4);
  $('#barra').innerHTML = valor(html`
    ${cabem.map((a) => ligacao(a, atual))}
    ${resto.length
      ? html`<button type="button" class="mais ${resto.includes(atual) ? 'atual' : ''}" popovertarget="menu-mais">${icone('mais')}<span>Mais</span></button>
        <div class="menu-mais escuro" id="menu-mais" popover>${resto.map((a) => ligacao(a, atual))}</div>`
      : ''}`);
}

function desenharMiniLigacoes() {
  const el = $('#mini-ligacoes');
  if ((!veCusto(estado.papel) && estado.papel !== 'tecnica') || emModoCliente()) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  const agora = Date.now();
  el.innerHTML = valor(html`
    <h2>Ligações</h2>
    <ul>
      ${FORNECEDORES.map((f) => {
        const s = estado.dados.saudes[f.codigo];
        const r = resumoSaude(s);
        const pausa = s.estado === 'em_pausa' && s.pausaAte > agora;
        return html`<li data-estado="${pausa ? 'em_pausa' : s.estado}">
          <span>${f.nome}</span>
          <span>${pausa ? html`${icone('pausa', 'icone mini')}em pausa` : r.p50 !== undefined ? segundos(r.p50) : 'sem dados'}</span>
        </li>`;
      })}
    </ul>`);
}

function desenharPapel() {
  const s = $('#papel');
  s.innerHTML = valor(Object.entries(PAPEIS).map(([k, p]) => html`<option value="${k}">${p.nome}</option>`));
  s.value = estado.papel;
}

function anunciar(texto) {

  const el = (painel.open && painel.querySelector('.painel-anuncio')) || $('#anuncio');
  el.textContent = '';
  requestAnimationFrame(() => (el.textContent = texto));
}

function avisar(texto) {
  anunciar(texto);
  if (painel.open) return;
  const t = document.createElement('p');
  t.className = 'toast';
  t.textContent = texto;
  $('#toasts').append(t);
  revelar([t]);
  setTimeout(() => {
    if (reduzir.matches) return t.remove();
    t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURACOES.revelarOpacidade, easing: curva('toque') }).onfinish = () => t.remove();
  }, 4200);
}

function selo(texto, tipo, nomeIcone) {
  return html`<span class="selo selo-${tipo}">${nomeIcone ? icone(nomeIcone, 'icone mini') : ''}${texto}</span>`;
}

const TIPO_ESTADO = { confirmada: ['ok', 'certo'], pendente: ['espera', 'relogio'], cancelada: ['neutro', 'traco'], recusada: ['alerta', 'alerta'], falhou: ['alerta', 'alerta'] };

function seloEstado(r) {
  if (r.estado === 'confirmada' && fase(r, Date.now()) === 'terminada') return selo('Terminada', 'neutro', 'certo');
  const [tipo, ic] = TIPO_ESTADO[r.estado];
  return selo(NOME_ESTADO[r.estado], tipo, ic);
}

function cabeca(titulo, texto, extra = '') {
  return html`<header class="cabeca">
    <h1 tabindex="-1">${titulo}</h1>
    ${texto ? html`<p>${texto}</p>` : ''}
    ${extra}
  </header>`;
}

const nomeHotel = (codigo) => hotelDe(codigo).nome;

const hotelCom = (codigo, preposicao = '') => comArtigo(hotelDe(codigo), preposicao);
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const nomeFornecedor = (codigo) => fornecedorDe(codigo).nome;

const emModoCliente = () => estado.modoCliente && estado.papel !== 'tecnica';

const veInterno = () => veCusto(estado.papel) && !emModoCliente();

const anonimo = () => estado.papel === 'parceiro' || emModoCliente();

const paraCliente = (o) => precoParaCliente(o, canal(), estado.pesquisa.comissao);

const precoVisivel = (o) => (emModoCliente() ? paraCliente(o) : o.preco.pvp);
const normalizar = (t) => String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

function linhaHotel(codigo) {
  const h = hotelDe(codigo);
  return `${h.estrelas} estrelas, ${h.zona}, ${destinoDe(h.destino).nome}`;
}

function reservasAtivas() {
  const agora = Date.now();
  return estado.dados.reservas.filter((r) => estaAtiva(r, agora));
}

function vistaHoje() {
  const agora = Date.now();
  const propostas = estado.dados.propostas.filter((p) => p.estado === 'por_decidir');
  const ativas = reservasAtivas();
  const prazos = ativas
    .map((r) => ({ r, av: avaliar(r.opcao.cancelamento, r.opcao.custo, agora) }))
    .filter(({ av }) => (av.gratisAte && av.gratisAte.ms - agora < 7 * 86_400_000) || av.incerto)
    .sort((a, b) => (a.av.gratisAte?.ms ?? Infinity) - (b.av.gratisAte?.ms ?? Infinity));
  const em48 = prazos.filter(({ av }) => av.gratisAte && av.gratisAte.ms - agora < 48 * 3_600_000).length;
  const pendentes = ativas.filter((r) => r.estado === 'pendente');
  const entradas = ativas
    .filter((r) => r.estado === 'confirmada' && !r.substituidaPor)
    .map((r) => ({ r, inst: entradaNoHotel(r) }))
    .filter(({ inst }) => inst.ms > agora - 12 * 3_600_000 && inst.ms - agora < 3 * 86_400_000)
    .sort((a, b) => a.inst.ms - b.inst.ms);
  const conc = conciliar(estado.dados.faturas, estado.dados.reservas);
  const porResolver = conc.filter((c) => c.estado !== 'bate_certo').length;
  const porLancar = conc.filter((c) => c.estado === 'bate_certo' && !estado.dados.lancadas[c.linha.id]).length;
  const rejeitadas = estado.dados.propostas.filter((p) => p.estado === 'rejeitada' || p.estado === 'falhou');

  const resumo = [
    propostas.length ? plural(propostas.length, 'decisão à espera', 'decisões à espera') : 'nenhuma decisão à espera',
    plural(em48, 'prazo de cancelamento grátis acaba', 'prazos de cancelamento grátis acabam') + ' nas próximas 48 horas',
    pendentes.length ? plural(pendentes.length, 'reserva à espera do hotel', 'reservas à espera do hotel') : '',
  ].filter(Boolean);

  return html`
    ${cabeca('Hoje', `${formatarData(hoje(), 'longa')}. ${resumo.join(', ').replace(/^./, (c) => c.toUpperCase())}.`)}
    <div class="hoje">
      <div class="coluna-principal">
        ${!estado.guiaFechado ? guia() : ''}
        <section class="bloco" aria-labelledby="t-decidir">
          <h2 id="t-decidir">Por decidir</h2>
          ${propostas.length
            ? propostas.map((p) => cartaoProposta(p, agora))
            : html`<p class="vazio">Nada por decidir. Quando a IA precisar de um OK, aparece aqui.</p>`}
          ${rejeitadas.map((p) => html`<p class="nota-alerta">${icone('alerta', 'icone mini')}A troca da <a href="#/reservas/${p.reserva}">${p.reserva}</a> ${p.estado === 'falhou' ? 'falhou: o hotel novo não confirmou' : 'foi rejeitada'}. A reserva continua sem quarto e precisa de ser tratada à mão.</p>`)}
        </section>

        <section class="bloco" aria-labelledby="t-prazos">
          <h2 id="t-prazos">Prazos de cancelamento</h2>
          ${prazos.length
            ? html`<ul class="lista folha">${prazos.map(({ r, av }) => html`
                <li class="item">
                  <div>
                    <a class="ref" href="#/reservas/${r.ref}">${r.ref}</a>
                    <p class="titulo-item">${nomeHotel(r.opcao.hotel)}<span class="fraco">, ${r.titular.nome} ${r.titular.apelido}</span></p>
                    <p class="fraco">${textoEstadia(r.criterios)}</p>
                  </div>
                  <div class="item-direita">
                    ${av.incerto
                      ? html`${selo('Prazo por confirmar', 'alerta', 'alerta')}<p class="fraco">O fornecedor mandou o prazo sem fuso.</p>`
                      : (() => {
                          const p = prazoEmDuasLinhas(av.gratisAte, r.opcao.hotel, agora);
                          return html`<p class="forte">Grátis até ${p.hora}</p><p class="fraco">${p.onde}</p>`;
                        })()}
                  </div>
                </li>`)}</ul>`
            : html`<p class="vazio">Nenhum prazo nos próximos sete dias.</p>`}
        </section>

        ${pendentes.length
          ? html`<section class="bloco" aria-labelledby="t-pendentes">
              <h2 id="t-pendentes">À espera do hotel</h2>
              <ul class="lista folha">${pendentes.map((r) => html`
                <li class="item">
                  <div>
                    <a class="ref" href="#/reservas/${r.ref}">${r.ref}</a>
                    <p class="titulo-item">${nomeHotel(r.opcao.hotel)}<span class="fraco">, ${r.titular.nome} ${r.titular.apelido}</span></p>
                    <p class="fraco">Pedido a ${nomeFornecedor(r.opcao.fornecedor)} ${emQuanto(Date.parse(r.criadaEm), agora)}. ${textoEstadia(r.criterios)}.</p>
                  </div>
                  <div class="item-direita"><button type="button" class="botao contorno" data-acao="consultar" data-ref="${r.ref}">Perguntar ao fornecedor</button></div>
                </li>`)}</ul>
            </section>`
          : ''}
      </div>

      <aside class="coluna-lado">
        <section class="bloco" aria-labelledby="t-entradas">
          <h2 id="t-entradas">Entradas</h2>
          ${entradas.length
            ? html`<ul class="lista folha">${entradas.map(({ r, inst }) => html`
                <li class="item compacto">
                  <div>
                    <p class="titulo-item"><a href="#/reservas/${r.ref}">${nomeHotel(r.opcao.hotel)}</a></p>
                    <p class="fraco">${r.titular.nome} ${r.titular.apelido}, ${textoOcupacao(r.criterios)}</p>
                    <p>${formatarData(dataNoFuso(inst.ms, fusoDoHotel(r.opcao.hotel).fuso))} às ${formatarHora(inst, fusoDoHotel(r.opcao.hotel).fuso)}, ${fusoDoHotel(r.opcao.hotel).hora}</p>
                    ${r.incidente && !r.substituidaPor ? html`<p class="nota-alerta">${icone('alerta', 'icone mini')}${r.incidente.texto}</p>` : ''}
                  </div>
                </li>`)}</ul>`
            : html`<p class="vazio">Ninguém entra nos próximos três dias.</p>`}
        </section>

        <section class="bloco" aria-labelledby="t-faturas">
          <h2 id="t-faturas">Faturas</h2>
          <div class="folha caixa">
            <p><strong>${plural(porResolver, 'linha precisa', 'linhas precisam')}</strong> de uma pessoa.${porLancar ? html` ${plural(porLancar, 'bate certo e está pronta', 'batem certo e estão prontas')} a lançar na Optigest.` : ''}</p>
            <a class="botao contorno" href="#/faturas">Abrir faturas</a>
          </div>
        </section>

        <section class="bloco" aria-labelledby="t-ia">
          <h2 id="t-ia">O que a IA fez</h2>
          <ol class="registo folha">
            ${estado.dados.registo.slice(-4).reverse().map((x) => html`
              <li><time datetime="${x.quando}">${formatarHora({ ms: Date.parse(x.quando) }, FUSO_DA_AGENCIA)}</time><p>${x.texto}</p></li>`)}
          </ol>
          <a class="ligacao-seta" href="#/autonomia">Ver as regras e o registo</a>
        </section>
      </aside>
    </div>`;
}

function guia() {
  return html`<section class="guia" aria-labelledby="t-guia">
    <div>
      <h2 id="t-guia">Para experimentar</h2>
      <ul>
        <li>Aprovar a troca de hotel que a IA propôs para a reserva sem quarto.</li>
        <li><a href="#/pesquisa">Pesquisar</a> e ver os cinco fornecedores a responder, cada um no seu tempo.</li>
        <li>Na <a href="#/faturas">conciliação de faturas</a>, lançar na Optigest as que batem certo.</li>
        <li>Em “Ver como”, escolher <em>Agente parceiro</em> e ver o que um agente de viagens dos EUA vê.</li>
      </ul>
    </div>
    <button type="button" class="fechar" data-acao="fechar-guia" aria-label="Fechar as sugestões">${icone('fechar')}</button>
  </section>`;
}

function cartaoProposta(p, agora) {
  const original = estado.dados.reservas.find((r) => r.ref === p.reserva);
  if (!original) return '';
  const novo = hotelDe(p.alternativa.hotel);
  const antes = hotelDe(original.opcao.hotel);
  return html`<article class="proposta folha">
    <p class="proposta-de">${icone('autonomia', 'icone mini')}Proposta da IA, ${emQuanto(Date.parse(p.criadaEm), agora)}</p>
    <h3>${maiuscula(comArtigo(antes))} ficou sem quarto para a <a href="#/reservas/${original.ref}">${original.ref}</a></h3>
    <p>${original.titular.nome} ${original.titular.apelido}, ${textoEstadia(original.criterios)}. ${p.motivo}</p>
    <div class="troca">
      <div><p class="fraco">Agora</p><p class="forte">${antes.nome}</p><p class="fraco">${linhaHotel(antes.codigo)}</p></div>
      <div><p class="fraco">Proposta</p><p class="forte">${novo.nome}</p><p class="fraco">${linhaHotel(novo.codigo)}</p></div>
    </div>
    <p>Mesmo quarto (${QUARTOS[p.alternativa.quarto].nome.toLowerCase()}) e mesmo regime, por ${nomeFornecedor(p.alternativa.fornecedor)}.
      O cliente paga o mesmo; para a NHCS o custo muda <strong>${formatarDiferenca(p.diferencaCusto)}</strong>.</p>
    <p class="decisao">${selo(NOME_NIVEL[p.decisao.nivel], p.decisao.nivel === 'com_ok' ? 'espera' : 'alerta', 'relogio')} ${p.decisao.razao}</p>
    <div class="acoes">
      <button type="button" class="botao" data-acao="ver-troca" data-id="${p.id}">Rever e aprovar</button>
      <button type="button" class="botao contorno" data-acao="rejeitar-troca" data-id="${p.id}">Rejeitar</button>
    </div>
  </article>`;
}

const NACIONALIDADES = [
  ['PT', 'Portugal'],
  ['ES', 'Espanha'],
  ['US', 'Estados Unidos'],
  ['GB', 'Reino Unido'],
  ['BR', 'Brasil'],
  ['FR', 'França'],
];

const LUGARES = [
  ...DESTINOS.map((d) => ({ texto: d.nome, destino: d.codigo })),
  ...[
    ['LIS', 'Aeroporto de Lisboa (LIS)'],
    ['OPO', 'Aeroporto do Porto (OPO)'],
    ['ALG', 'Aeroporto de Faro (FAO)'],
    ['MAD', 'Aeroporto de Madrid-Barajas (MAD)'],
    ['LAS', 'Aeroporto de Las Vegas (LAS)'],
  ].map(([destino, texto]) => ({ texto, destino })),
  ...HOTEIS.map((h) => ({ texto: `${h.nome}, ${destinoDe(h.destino).nome}`, destino: h.destino, hotel: h.nome })),
];

function lugarDe(texto) {
  const t = normalizar(texto);
  if (!t) return undefined;
  return LUGARES.find((l) => normalizar(l.texto) === t || (l.hotel && normalizar(l.hotel) === t) || (!l.hotel && normalizar(l.destino) === t));
}

function vistaPesquisa() {
  const c = estado.pesquisa.criterios;
  const n = noitesEntre(c.entrada, c.saida);
  const o = c.quartos[0];
  const parceiro = estado.papel === 'parceiro';
  const opcoes = (lista, atual) => lista.map(([v, t]) => html`<option value="${v}" ${String(v) === String(atual) ? cru('selected') : ''}>${t}</option>`);
  const intervalo = (de, ate) => Array.from({ length: ate - de + 1 }, (_, i) => [de + i, String(de + i)]);
  return html`
    ${cabeca(
      'Pesquisa',
      parceiro
        ? 'Os fornecedores da NHCS numa pesquisa só. Os preços já trazem a margem da NHCS; a sua comissão soma-se por cima.'
        : `Uma pesquisa, ${FORNECEDORES.length} fornecedores ao mesmo tempo. Quem não responder em ${segundos(LIMITE_PESQUISA_MS)} fica de fora desta vez.`,
    )}
    <section class="leme escuro" aria-label="Pesquisar">
      <form class="form-pesquisa" id="form-pesquisa" novalidate>
        <label class="campo campo-destino"><span>Destino, aeroporto ou hotel</span>
          <input name="lugar" list="lugares" value="${estado.pesquisa.lugar || destinoDe(c.destino).nome}" autocomplete="off" spellcheck="false" required></label>
        <datalist id="lugares">${LUGARES.map((l) => html`<option value="${l.texto}"></option>`)}</datalist>
        <label class="campo"><span>Entrada</span>
          <input type="date" name="entrada" value="${c.entrada}" min="${hoje()}" required></label>
        <label class="campo campo-curto"><span>Noites</span>
          <select name="noites">${opcoes(intervalo(1, 14), n)}</select></label>
        <label class="campo campo-curto"><span>Quartos</span>
          <select name="quartos">${opcoes(intervalo(1, 3), c.quartos.length)}</select></label>
        <label class="campo campo-curto"><span>Adultos</span>
          <select name="adultos">${opcoes(intervalo(1, 4), o.adultos)}</select></label>
        <label class="campo campo-curto"><span>Crianças</span>
          <select name="criancas">${opcoes(intervalo(0, 2), o.criancas.length)}</select></label>
        ${o.criancas.map((idade, i) => html`<label class="campo campo-curto"><span>Idade ${i + 1}</span>
          <select name="idade">${opcoes(intervalo(0, 17), idade)}</select></label>`)}
        <label class="campo"><span>Residência</span>
          <select name="nacionalidade">${opcoes(NACIONALIDADES, c.nacionalidade)}</select></label>
        <button type="submit" class="botao lima" ${estado.pesquisa.emCurso ? cru('disabled') : ''}>${icone('pesquisa')}Pesquisar</button>
        <p class="erro-form" id="erro-pesquisa" role="alert"></p>
      </form>
      <div id="pistas">${estado.pesquisa.pistas.size ? pistas() : ''}</div>
    </section>
    <section id="resultados" class="resultados" aria-label="Resultados">${resultados()}</section>`;
}

function nomeDaPista(f, i) {
  return anonimo() ? `Fonte ${'ABCDE'[i]}` : f.nome;
}

function textoPista(p) {
  switch (p.estado) {
    case 'a_pedir':
      return 'A perguntar…';
    case 'respondeu':
      return `${plural(p.opcoes, 'opção', 'opções')} em ${plural(p.hoteis, 'hotel', 'hotéis')}, ${segundos(p.latencia)}`;
    case 'sem_resposta':
      return `Sem resposta em ${segundos(LIMITE_PESQUISA_MS)}. Fica de fora desta pesquisa.`;
    case 'erro':
      return 'Respondeu com erro. Fica de fora desta pesquisa.';
    case 'em_pausa':
      return `Em pausa até às ${formatarHora({ ms: p.pausaAte }, FUSO_DA_AGENCIA)}, depois de ${REGRAS_SAUDE.falhasParaPausa} falhas seguidas.`;
  }
}

function avisoLegivel(aviso) {
  const m = /^(.*?)(?: \((\d+)\))?$/.exec(aviso);
  const n = Number(m?.[2] ?? 1);
  if (m?.[1] === 'prazo sem fuso') return `${plural(n, 'tarifa', 'tarifas')} com prazo sem fuso horário: ${n === 1 ? 'fica' : 'ficam'} por confirmar`;
  if (m?.[1] === 'quarto sem correspondência') return `${plural(n, 'tarifa', 'tarifas')} com um quarto que não está na tabela: ${n === 1 ? 'ficou' : 'ficaram'} de fora`;
  return aviso;
}

function fracao(p) {
  if (p.estado === 'em_pausa') return 0;
  return p.latencia ? Math.min(1, p.latencia / LIMITE_PESQUISA_MS) : 0;
}

function pistas() {
  const marcas = [];
  for (let s = 0; s * 1000 < LIMITE_PESQUISA_MS; s++) marcas.push(s);
  return html`
    <div class="pistas" role="group" aria-label="Respostas dos fornecedores">
      <div class="pistas-escala" aria-hidden="true">
        <span></span>
        <span class="escala">${marcas.map((s) => html`<i style="--x:${(s * 1000) / LIMITE_PESQUISA_MS}">${s} s</i>`)}<i class="limite" style="--x:1">limite</i></span>
        <span></span>
      </div>
      <ol>
        ${FORNECEDORES.map((f, i) => {
          const p = estado.pesquisa.pistas.get(f.codigo) ?? { fornecedor: f.codigo, estado: 'a_pedir' };
          const avisos = p.estado === 'respondeu' && p.avisos?.length && estado.papel !== 'parceiro' ? p.avisos.map(avisoLegivel).join('; ') : '';
          return html`<li class="pista" data-f="${f.codigo}" data-estado="${p.estado}">
            <span class="pista-nome">${nomeDaPista(f, i)}${estado.papel !== 'parceiro' ? html`<small>${NOME_VIA[f.via]}</small>` : ''}</span>
            <span class="pista-trilho" aria-hidden="true"><span class="pista-barra" style="--f:${fracao(p)}"></span></span>
            <span class="pista-texto">${textoPista(p)}${avisos ? html`<small>${avisos}</small>` : ''}</span>
          </li>`;
        })}
      </ol>
    </div>`;
}

function atualizarPista(p) {
  const li = document.querySelector(`.pista[data-f="${p.fornecedor}"]`);
  if (!li) return;
  li.dataset.estado = p.estado;
  const barra = li.querySelector('.pista-barra');
  const texto = li.querySelector('.pista-texto');
  const avisos = p.estado === 'respondeu' && p.avisos?.length && estado.papel !== 'parceiro' ? p.avisos.map(avisoLegivel).join('; ') : '';
  texto.innerHTML = valor(html`${textoPista(p)}${avisos ? html`<small>${avisos}</small>` : ''}`);
  if (p.estado === 'a_pedir') {
    barra.style.setProperty('--f', '0');
    if (!reduzir.matches) {

      barra.crescer = barra.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
        duration: LIMITE_PESQUISA_MS,
        easing: 'linear',
        fill: 'forwards',
      });
    }
    return;
  }
  barra.crescer?.cancel();
  barra.style.setProperty('--f', String(fracao(p)));
}

function lerFormulario(form) {
  const d = new FormData(form);
  const escrita = String(d.get('entrada') ?? '');
  const entrada = eData(escrita) ? escrita : '';
  const noites = Number(d.get('noites'));
  const criancas = Number(d.get('criancas'));
  const idades = d.getAll('idade').map(Number);
  const ocupacao = {
    adultos: Number(d.get('adultos')),
    criancas: Array.from({ length: criancas }, (_, i) => idades[i] ?? 8),
  };
  return {
    destino: lugarDe(String(d.get('lugar') ?? ''))?.destino ?? '',
    entrada,
    saida: entrada ? somarDias(entrada, noites) : '',
    quartos: Array.from({ length: Number(d.get('quartos')) }, () => ocupacao),
    nacionalidade: String(d.get('nacionalidade')),
  };
}

function validar(c) {
  if (!c.destino) return 'Escolha um destino, um aeroporto ou um hotel da lista.';
  if (!c.entrada) return 'Escolha a data de entrada.';
  if (c.entrada < hoje()) return 'A data de entrada já passou.';
  if (c.entrada > somarDias(hoje(), 500)) return 'A data de entrada está longe demais: escolha nos próximos 500 dias.';
  return '';
}

async function iniciarPesquisa(form) {
  if (estado.pesquisa.emCurso) return;
  const c = lerFormulario(form);
  const erro = validar(c);
  $('#erro-pesquisa').textContent = erro;
  if (erro) return;
  const lugar = lugarDe(String(new FormData(form).get('lugar') ?? ''));
  estado.pesquisa.lugar = lugar?.texto ?? '';

  estado.pesquisa.filtros = { ...estado.pesquisa.filtros, zona: '', precoMax: 0, nome: lugar?.hotel ?? '' };
  const tentativa = estado.pesquisa.tentativa + 1;
  estado.pesquisa = { ...estado.pesquisa, criterios: c, emCurso: true, pistas: new Map(), resultado: null, tentativa };
  for (const f of FORNECEDORES) estado.pesquisa.pistas.set(f.codigo, { fornecedor: f.codigo, estado: 'a_pedir' });
  $('#pistas').innerHTML = valor(pistas());
  $('#resultados').innerHTML = valor(html`<p class="vazio a-pesquisar">A pesquisar em ${FORNECEDORES.length} fornecedores…</p>`);
  form.querySelector('button[type="submit"]').disabled = true;
  anunciar(`A pesquisar em ${FORNECEDORES.length} fornecedores.`);

  const r = await pesquisar(c, estado.dados.saudes, deps, {
    tentativa,
    aoMudar: (p) => {
      estado.pesquisa.pistas.set(p.fornecedor, p);
      atualizarPista(p);
    },
  });
  mudarDados({ saudes: r.saudes });
  estado.pesquisa = { ...estado.pesquisa, emCurso: false, resultado: r };
  desenharMiniLigacoes();
  const botao = $('#form-pesquisa button[type="submit"]');
  if (botao) botao.disabled = false;
  const lista = $('#resultados');
  if (lista) {
    lista.innerHTML = valor(resultados());
    revelar([...lista.querySelectorAll('.hotel')]);
  }
  const responderam = r.pistas.filter((p) => p.estado === 'respondeu').length;
  anunciar(`${responderam} de ${FORNECEDORES.length} fornecedores responderam. ${plural(new Set(r.opcoes.map((o) => o.hotel)).size, 'hotel', 'hotéis')}.`);
}

function gruposBase() {
  const r = estado.pesquisa.resultado;
  if (!r) return [];
  const f = estado.pesquisa.filtros;
  const agora = Date.now();
  const filtradas = filtrar(
    r.opcoes,
    {
      soGratis: f.soGratis,
      soImediata: f.soImediata,
      ...(f.comPequenoAlmoco ? { regimes: ['AP', 'MP', 'PC', 'TI'] } : {}),
      ...(f.fornecedores.length && veInterno() ? { fornecedores: f.fornecedores } : {}),
      ...(f.estrelas.length ? { estrelas: f.estrelas } : {}),
    },
    agora,
  );
  const ordem = estado.pesquisa.ordem === 'margem' && !veInterno() ? 'preco' : estado.pesquisa.ordem;
  return ordenar(agregar(filtradas, noitesEntre(r.criterios.entrada, r.criterios.saida), REGRAS[canal()], agora), ordem, agora);
}

function gruposAtuais(base = gruposBase()) {
  const f = estado.pesquisa.filtros;
  const nome = normalizar(f.nome);
  return base.filter(
    (g) =>
      (!f.zona || g.hotel.zona === f.zona) &&
      (!nome || normalizar(g.hotel.nome).includes(nome)) &&
      (!f.precoMax || precoVisivel(g.melhor) <= f.precoMax),
  );
}

function limitesDePreco(grupos) {
  const precos = grupos.map((g) => precoVisivel(g.melhor)).sort((a, b) => a - b);
  if (precos.length < 4) return [];
  const em = (q) => Math.ceil(precos[Math.floor(q * (precos.length - 1))] / 5000) * 5000;
  return [...new Set([em(0.25), em(0.5), em(0.75)])];
}

function resultados() {
  const r = estado.pesquisa.resultado;
  if (!r) {
    if (estado.pesquisa.emCurso) return html`<p class="vazio a-pesquisar">A pesquisar…</p>`;
    return html`<p class="vazio">Escolha o destino e as datas. A pesquisa pergunta a todos os fornecedores ao mesmo tempo e mostra, por hotel, a melhor opção e o mesmo quarto noutros fornecedores.</p>`;
  }
  const base = gruposBase();
  const grupos = gruposAtuais(base);
  const f = estado.pesquisa.filtros;
  const parceiro = estado.papel === 'parceiro';
  const interno = veInterno();
  const responderam = FORNECEDORES.filter((x) => r.pistas.find((p) => p.fornecedor === x.codigo)?.estado === 'respondeu');
  const zonas = [...new Set(base.map((g) => g.hotel.zona))].sort((a, b) => a.localeCompare(b, 'pt'));
  const limites = limitesDePreco(base);
  if (f.precoMax && !limites.includes(f.precoMax)) limites.push(f.precoMax);
  const ativos = Boolean(f.soGratis || f.soImediata || f.comPequenoAlmoco || f.estrelas.length || f.zona || f.precoMax || f.nome || (interno && f.fornecedores.length));
  const chip = (nome, texto, ligado, extra = '') =>
    html`<label class="chip"><input type="checkbox" data-filtro="${nome}" ${extra} ${ligado ? cru('checked') : ''}><span>${texto}</span></label>`;
  return html`
    <div class="barra-resultados">
      <p class="contagem"><strong>${plural(grupos.length, 'hotel', 'hotéis')}</strong> em ${destinoDe(r.criterios.destino).nome}, ${textoEstadia(r.criterios)}, ${textoOcupacao(r.criterios)}.</p>
      <div class="controlos">
        <label class="campo-inline"><span>Ordenar</span>
          <select data-acao-mudar="ordem">
            ${[['preco', 'Preço'], ...(interno ? [['margem', 'Margem']] : []), ['prazo', 'Prazo de cancelamento'], ['estrelas', 'Estrelas']].map(
              ([v, t]) => html`<option value="${v}" ${estado.pesquisa.ordem === v ? cru('selected') : ''}>${t}</option>`,
            )}
          </select>
        </label>
        ${parceiro && !emModoCliente()
          ? html`<label class="campo-inline"><span>A sua comissão</span>
              <input type="number" inputmode="decimal" min="0" max="40" step="1" value="${estado.pesquisa.comissao}" data-acao-mudar="comissao" aria-describedby="comissao-nota"><span id="comissao-nota">%</span></label>`
          : ''}
      </div>
    </div>
    <div class="filtros" role="group" aria-label="Filtros">
      <div class="chips">
        ${chip('soGratis', 'Cancelamento grátis', f.soGratis)}
        ${chip('soImediata', 'Confirmação imediata', f.soImediata)}
        ${chip('comPequenoAlmoco', 'Com refeições', f.comPequenoAlmoco)}
        ${[5, 4, 3].map((n) => chip('estrela', `${n} estrelas`, f.estrelas.includes(n), cru(`value="${n}"`)))}
        ${interno ? responderam.map((x) => chip('fornecedor', x.nome, f.fornecedores.includes(x.codigo), cru(`value="${x.codigo}"`))) : ''}
      </div>
      <div class="filtros-campos">
        <label class="campo-inline"><span>Zona</span>
          <select data-acao-mudar="zona"><option value="">Todas</option>${zonas.map((z) => html`<option value="${z}" ${f.zona === z ? cru('selected') : ''}>${z}</option>`)}</select></label>
        <label class="campo-inline"><span>Preço da estadia</span>
          <select data-acao-mudar="precoMax"><option value="0">Qualquer</option>${limites
            .sort((a, b) => a - b)
            .map((v) => html`<option value="${v}" ${f.precoMax === v ? cru('selected') : ''}>Até ${euros(v)}</option>`)}</select></label>
        <label class="campo-inline campo-nome"><span>Hotel</span>
          <input type="search" value="${f.nome}" data-acao-mudar="nome" autocomplete="off" spellcheck="false"></label>
        ${ativos ? html`<button type="button" class="ligacao-discreta" data-acao="limpar-filtros">Limpar os filtros</button>` : ''}
      </div>
    </div>
    ${grupos.length
      ? html`<div class="hoteis">${grupos.map((g) => cartaoHotel(g, r.criterios))}</div>`
      : html`<p class="vazio">Nenhum hotel com estes filtros. Tire um filtro para ver mais.</p>`}
    ${bandejaProposta()}`;
}

const naProposta = (id) => estado.rascunho.linhas.some((l) => l.opcao.id === id);

function botaoProposta(o, g, classe = 'botao contorno') {
  const dentro = naProposta(o.id);
  return html`<button type="button" class="${classe} alternar-proposta" data-acao="proposta" data-opcao="${o.id}" aria-pressed="${dentro ? 'true' : 'false'}">${icone(dentro ? 'certo' : 'juntar', 'icone mini')}Proposta<span class="sr">: ${g.hotel.nome}, ${QUARTOS[o.quarto].nome.toLowerCase()}, ${REGIMES[o.regime].nome.toLowerCase()}, ${euros(precoVisivel(o))}</span></button>`;
}

function bandejaProposta() {
  const n = estado.rascunho.linhas.length;
  if (!n) return '';
  return html`<div class="bandeja escuro" role="region" aria-label="Proposta em curso">
    <p><strong>Proposta</strong> ${plural(n, 'opção', 'opções')}</p>
    <a class="botao lima pequeno" href="#/propostas">Ver a proposta</a>
  </div>`;
}

function faixaDePrecos(g) {
  const lista = g.mesmoProduto;
  if (lista.length < 2) return '';

  const min = Math.min(...lista.map((o) => o.preco.pvp));
  const x = (v) => 8 + Math.min(1, (v - min) / (min * 0.15)) * 104;
  return cru(`<svg class="faixa" viewBox="0 0 120 20" aria-hidden="true" focusable="false">
    <line x1="8" y1="10" x2="112" y2="10"/>
    ${lista
      .map((o) => {
        const melhor = o.id === g.melhor.id;
        return `<circle class="${melhor ? 'melhor' : ''}" cx="${x(o.preco.pvp).toFixed(1)}" cy="10" r="${melhor ? 5 : 3.5}"/>`;
      })
      .sort((a, b) => Number(a.includes('class="melhor"')) - Number(b.includes('class="melhor"')))
      .join('')}
  </svg>`);
}

function blocoPreco(o, noites) {
  const porNoite = (v) => (noites > 1 ? html`<p class="fraco">${euros(Math.round(v / noites))} por noite</p>` : '');
  if (emModoCliente()) {
    const v = paraCliente(o);
    return html`<p class="pvp">${euros(v)}</p>${porNoite(v)}`;
  }
  if (estado.papel === 'parceiro') {
    return html`<p class="pvp">${euros(o.preco.pvp)}</p>
      <p class="fraco">Preço NHCS. Para o cliente: <strong>${euros(paraCliente(o))}</strong></p>`;
  }
  return html`<p class="pvp">${euros(o.preco.pvp)}</p>
    ${porNoite(o.preco.pvp)}
    <p class="fraco">custo ${euros(o.preco.custo)}, margem ${euros(o.preco.margem)} (${formatarPercentagem(o.preco.margemPct)})</p>
    ${o.preco.motivo !== 'markup' ? html`<p class="fraco nota">${EXPLICACAO[o.preco.motivo]}</p>` : ''}`;
}

function detalhesOpcao(o, agora) {
  const cx = cancelamentoDe(o, agora);
  return html`
    <p class="produto">${QUARTOS[o.quarto].nome}, ${REGIMES[o.regime].nome.toLowerCase()}</p>
    <p class="cancel cancel-${cx.tipo}">${icone(cx.icone, 'icone mini')}<span>${cx.texto}${cx.detalhe && cx.tipo === 'ok' ? html`<span class="fraco">, ${cx.detalhe}</span>` : ''}</span></p>
    ${o.estado === 'RQ' ? html`<p class="cancel cancel-espera">${icone('relogio', 'icone mini')}<span>A pedido: o hotel confirma depois</span></p>` : ''}
    ${o.pagamento === 'hotel' ? html`<p class="fraco">Pagamento no hotel.</p>` : ''}`;
}

function frasedaComparacao(g) {
  const outros = g.mesmoProduto.length - 1;
  const dif = diferencaNoMesmoProduto(g);
  if (outros < 1) return 'Este quarto só aparece neste fornecedor.';
  if (dif === 0) return outros === 1 ? 'Noutro fornecedor, ao mesmo preço.' : `Noutros ${outros} fornecedores, ao mesmo preço.`;
  return outros === 1
    ? `Noutro fornecedor, o mesmo quarto custa mais ${euros(dif)}.`
    : `Noutros ${outros} fornecedores, o mesmo quarto custa até mais ${euros(dif)}.`;
}

function cartaoHotel(g, c) {
  const agora = Date.now();
  const o = g.melhor;
  const sem = anonimo();
  const noites = noitesEntre(c.entrada, c.saida);
  const gratis = g.melhorReembolsavel && g.melhorReembolsavel.id !== o.id ? g.melhorReembolsavel : null;
  return html`<article class="hotel folha">
    <div class="hotel-id">
      <h3>${g.hotel.nome}</h3>
      <p class="fraco">${g.hotel.estrelas} estrelas, ${g.hotel.zona}</p>
      ${sem ? '' : html`<p class="fraco">${plural(g.fornecedores.length, 'fornecedor', 'fornecedores')}: ${g.fornecedores.map(nomeFornecedor).join(', ')}</p>`}
    </div>
    <div class="hotel-oferta">
      ${detalhesOpcao(o, agora)}
      ${sem ? '' : html`<p class="fornecido">Por ${nomeFornecedor(o.fornecedor)}, ${NOME_VIA[o.via]}</p>`}
      ${sem ? '' : html`<div class="comparar-rapido">${faixaDePrecos(g)}<p class="fraco">${frasedaComparacao(g)}</p></div>`}
      ${gratis
        ? html`<p class="alternativa"><span>Com cancelamento grátis: <strong>${euros(precoVisivel(gratis))}</strong>${sem ? '' : `, por ${nomeFornecedor(gratis.fornecedor)}`}</span>
            <button type="button" class="ligacao-discreta" data-acao="reservar" data-opcao="${gratis.id}">Reservar esta<span class="sr"> opção do ${g.hotel.nome}, ${euros(precoVisivel(gratis))}</span></button></p>`
        : ''}
    </div>
    <div class="hotel-preco">
      ${blocoPreco(o, noites)}
      ${g.noHotel.length ? html`<p class="no-hotel">A pagar no hotel: ${textoTaxas(g.noHotel)}.</p>` : ''}
      <div class="botoes-preco">
        <button type="button" class="botao" data-acao="reservar" data-opcao="${o.id}">Reservar<span class="sr"> ${g.hotel.nome}, ${euros(precoVisivel(o))}</span></button>
        ${botaoProposta(o, g)}
      </div>
    </div>
    <details class="todas">
      <summary>Ver as ${plural(g.opcoes.length, 'opção', 'opções')}</summary>
      ${tabelaOpcoes(g, agora)}
    </details>
  </article>`;
}

function tabelaOpcoes(g, agora) {
  const sem = anonimo();
  const interno = veInterno();
  const parceiro = estado.papel === 'parceiro' && !emModoCliente();
  return html`<div class="tabela-rolar"><table class="tabela">
    <caption class="sr">Todas as opções do ${g.hotel.nome}, da mais barata para a mais cara</caption>
    <thead><tr>
      ${sem ? '' : html`<th scope="col">Fornecedor</th>`}
      <th scope="col">Quarto e regime</th>
      <th scope="col">Cancelamento</th>
      ${interno ? html`<th scope="col" class="num">Custo</th>` : ''}
      <th scope="col" class="num">${parceiro ? 'Preço NHCS' : 'Preço'}</th>
      ${parceiro ? html`<th scope="col" class="num">Para o cliente</th>` : interno ? html`<th scope="col" class="num">Margem</th>` : ''}
      <th scope="col"><span class="sr">Ações</span></th>
    </tr></thead>
    <tbody>
      ${g.opcoes.map((o) => {
        const cx = cancelamentoDe(o, agora);
        return html`<tr class="${o.id === g.melhor.id ? 'melhor' : ''}">
          ${sem ? '' : html`<td data-rotulo="Fornecedor">${nomeFornecedor(o.fornecedor)}<small>${o.descricaoQuarto}</small></td>`}
          <td data-rotulo="Quarto">${QUARTOS[o.quarto].nome}<small>${REGIMES[o.regime].nome}${o.estado === 'RQ' ? ', a pedido' : ''}</small></td>
          <td data-rotulo="Cancelamento" class="cancel-${cx.tipo}">${cx.texto}</td>
          ${interno ? html`<td data-rotulo="Custo" class="num">${euros(o.preco.custo)}</td>` : ''}
          <td data-rotulo="${parceiro ? 'Preço NHCS' : 'Preço'}" class="num forte">${euros(precoVisivel(o))}</td>
          ${parceiro
            ? html`<td data-rotulo="Para o cliente" class="num">${euros(paraCliente(o))}</td>`
            : interno
              ? html`<td data-rotulo="Margem" class="num">${euros(o.preco.margem)}</td>`
              : ''}
          <td class="acoes-linha"><button type="button" class="botao pequeno contorno" data-acao="reservar" data-opcao="${o.id}">Reservar<span class="sr"> esta opção, ${euros(precoVisivel(o))}</span></button>${botaoProposta(o, g, 'botao pequeno contorno')}</td>
        </tr>`;
      })}
    </tbody>
  </table></div>`;
}

const propostas = () => estado.dados.propostasCliente ?? [];
const propostasVisiveis = () => (estado.papel === 'parceiro' ? propostas().filter((p) => p.canal === 'b2b') : propostas());

function propostaDoRascunho() {
  const r = estado.rascunho;
  return {
    id: 'rascunho',
    criadaEm: r.desde ?? instanteNoFuso(Date.now(), FUSO_DA_AGENCIA).iso,
    canal: canal(),
    comissao: canal() === 'b2b' ? estado.pesquisa.comissao : 0,
    para: r.para.trim(),
    linhas: r.linhas,
  };
}

function linhaDaProposta(id, i) {
  const p = id === 'rascunho' ? estado.rascunho : propostas().find((x) => x.id === id);
  return p?.linhas[i];
}

function previsao(p, editavel) {
  const agora = Date.now();
  const uma = mesmaEstadia(p.linhas);
  const primeira = p.linhas[0];
  return html`<article class="proposta-cliente folha" aria-label="A proposta, como o cliente a vê">
    <header class="proposta-cabeca">
      <p class="proposta-marca">NHCS <span>NH Concierge Services</span></p>
      <h2>Proposta<span id="previsao-para">${p.para ? ` para ${p.para}` : ''}</span></h2>
      ${uma && primeira ? html`<p>${textoDaEstadia(primeira.criterios)}</p>` : ''}
    </header>
    <ol class="proposta-linhas">
      ${p.linhas.map((l, i) => {
        const d = descreverLinha(l, p, agora);
        return html`<li class="proposta-linha">
          <div class="proposta-texto">
            <h3>${d.hotel}</h3>
            <p class="fraco">${d.sobre}</p>
            ${uma ? '' : html`<p>${textoDaEstadia(l.criterios)}</p>`}
            <p>${d.quarto}</p>
            <p>${d.cancelamento}</p>
            ${d.extras.map((x) => html`<p>${x}</p>`)}
          </div>
          <div class="proposta-preco">
            <p class="pvp">${euros(d.preco)}</p>
            <p class="fraco">a estadia</p>
            ${d.noHotel ? html`<p class="no-hotel">A pagar no hotel: ${d.noHotel}.</p>` : ''}
            <div class="acoes-linha nao-imprimir">
              <button type="button" class="botao pequeno" data-acao="reservar-proposta" data-proposta="${p.id}" data-linha="${i}">Reservar<span class="sr"> ${d.hotel}</span></button>
              ${editavel ? html`<button type="button" class="botao pequeno contorno" data-acao="tirar-proposta" data-linha="${i}">Tirar<span class="sr"> ${d.hotel} da proposta</span></button>` : ''}
            </div>
          </div>
        </li>`;
      })}
    </ol>
    <footer class="proposta-rodape"><p class="fraco">${textoValidade(p)}</p></footer>
  </article>`;
}

function vistaPropostas(param) {
  if (param) return vistaPropostaGuardada(param);
  const r = estado.rascunho;
  const lista = emModoCliente() ? [] : propostasVisiveis();
  return html`
    ${cabeca('Propostas', 'Junte opções na pesquisa e envie-as ao cliente: por WhatsApp, por e-mail ou em PDF. Os preços confirmam-se no momento da reserva.')}
    ${r.linhas.length
      ? html`<section class="rascunho" aria-label="Proposta em curso">
          <form class="form-proposta nao-imprimir" data-acao-form="guardar-proposta" novalidate>
            <label class="campo claro"><span>Para quem <span class="fraco">(opcional)</span></span><input name="para" value="${r.para}" maxlength="60" autocomplete="off" data-acao-mudar="para"></label>
            <div class="acoes">
              <button type="submit" class="botao">${icone('copiar', 'icone mini')}Guardar e copiar o texto</button>
              <button type="button" class="botao contorno" data-acao="imprimir">${icone('imprimir', 'icone mini')}Imprimir ou PDF</button>
              <button type="button" class="ligacao-discreta" data-acao="esvaziar-proposta">Esvaziar a proposta</button>
            </div>
          </form>
          ${previsao(propostaDoRascunho(), true)}
        </section>`
      : html`<div class="vazio-acao"><p class="vazio">A proposta está vazia. Na pesquisa, carregue em “Proposta” ao lado de uma opção para a juntar aqui.</p>
          <a class="botao contorno" href="#/pesquisa">Ir para a pesquisa</a></div>`}
    ${lista.length
      ? html`<section class="folha caixa nao-imprimir" aria-labelledby="t-guardadas">
          <h2 id="t-guardadas">Guardadas hoje</h2>
          <ul class="lista-propostas">${[...lista].reverse().map(
            (p) => html`<li><a href="#/propostas/${p.id}">${p.id}</a><span>${p.para || 'Sem nome'}, ${plural(p.linhas.length, 'opção', 'opções')}</span><span class="fraco">${formatarHora({ ms: Date.parse(p.criadaEm) }, FUSO_DA_AGENCIA)}</span></li>`,
          )}</ul>
        </section>`
      : ''}`;
}

function vistaPropostaGuardada(id) {
  const p = propostasVisiveis().find((x) => x.id === id);
  if (!p) return html`${cabeca('Proposta não encontrada', `Não há nenhuma proposta ${id} que possa ver.`)}<a class="botao contorno" href="#/propostas">Voltar às propostas</a>`;
  return html`
    <p class="migalhas nao-imprimir"><a href="#/propostas">Propostas</a></p>
    ${cabeca(p.id, `${p.para ? `Para ${p.para}, ` : ''}${plural(p.linhas.length, 'opção', 'opções')}.`)}
    <div class="acoes nao-imprimir">
      <button type="button" class="botao" data-acao="copiar-proposta" data-proposta="${p.id}">${icone('copiar', 'icone mini')}Copiar o texto</button>
      <button type="button" class="botao contorno" data-acao="imprimir">${icone('imprimir', 'icone mini')}Imprimir ou PDF</button>
    </div>
    ${previsao(p, false)}
    <details class="texto-proposta nao-imprimir"><summary>Ver o texto</summary><pre>${textoDaProposta(p, Date.now())}</pre></details>`;
}

function alternarNaProposta(id) {
  const g = gruposBase().find((x) => x.opcoes.some((o) => o.id === id));
  const o = g?.opcoes.find((x) => x.id === id);
  if (!g || !o) return;
  if (estado.rascunho.canal && estado.rascunho.canal !== canal()) estado.rascunho = { para: '', linhas: [] };
  const linhas = estado.rascunho.linhas;
  const i = linhas.findIndex((l) => l.opcao.id === id);
  if (i >= 0) {
    linhas.splice(i, 1);
    anunciar(`Tirada da proposta. Ficam ${plural(linhas.length, 'opção', 'opções')}.`);
  } else if (linhas.length >= MAX_LINHAS) {
    avisar(`A proposta já tem ${MAX_LINHAS} opções. Tire uma antes de juntar outra.`);
    return;
  } else {
    linhas.push({ opcao: o, criterios: estado.pesquisa.resultado.criterios, noHotel: g.noHotel });
    estado.rascunho.canal = canal();
    estado.rascunho.desde ??= instanteNoFuso(Date.now(), FUSO_DA_AGENCIA).iso;
    anunciar(`Juntada à proposta: ${plural(linhas.length, 'opção', 'opções')}.`);
  }
  if (!linhas.length) delete estado.rascunho.desde;
  guardar();

  const dentro = naProposta(id);
  for (const b of document.querySelectorAll(`[data-acao="proposta"][data-opcao="${CSS.escape(id)}"]`)) {
    b.setAttribute('aria-pressed', String(dentro));
    const svg = b.querySelector('svg');
    if (svg) svg.outerHTML = valor(icone(dentro ? 'certo' : 'juntar', 'icone mini'));
  }
  const velha = $('#resultados .bandeja');
  const nova = valor(bandejaProposta());
  if (velha) velha.outerHTML = nova;
  else $('#resultados')?.insertAdjacentHTML('beforeend', nova);
}

async function copiarProposta(p) {
  if (!p) return;
  try {
    await navigator.clipboard.writeText(textoDaProposta(p, Date.now()));
    avisar(`Texto da ${p.id} copiado. Cole-o no WhatsApp ou num e-mail.`);
  } catch {
    avisar('O browser não deixou copiar. Abra “Ver o texto” e copie à mão.');
  }
}

async function guardarProposta(form) {
  const base = propostaDoRascunho();
  if (!base.linhas.length) return;
  const para = String(new FormData(form).get('para') ?? '').trim().slice(0, 60);
  const p = { ...base, id: proximoIdProposta(propostas().map((x) => x.id), ano()), para };
  mudarDados({ propostasCliente: [...propostas(), p] });
  estado.rascunho = { para: '', linhas: [] };
  guardar();
  location.hash = `#/propostas/${p.id}`;
  await copiarProposta(p);
}

function reservasVisiveis() {
  const todas = estado.dados.reservas;
  return estado.papel === 'parceiro' ? todas.filter((r) => r.canal === 'b2b') : todas;
}

function reservasDaLista(agora) {
  const { filtro, procura } = estado.reservas;
  const termo = procura.trim().toLowerCase();
  const passa = {
    ativas: (r) => estaAtiva(r, agora),
    espera: (r) => r.estado === 'pendente',
    terminadas: (r) => r.estado === 'confirmada' && fase(r, agora) === 'terminada',
    canceladas: (r) => r.estado === 'cancelada' || r.estado === 'recusada' || r.estado === 'falhou',
    todas: () => true,
  }[filtro];
  const lista = reservasVisiveis()
    .filter(passa)
    .filter((r) => !termo || `${r.ref} ${r.titular.nome} ${r.titular.apelido} ${nomeHotel(r.opcao.hotel)} ${r.localizador ?? ''}`.toLowerCase().includes(termo))
    .sort((a, b) => a.criterios.entrada.localeCompare(b.criterios.entrada) || a.ref.localeCompare(b.ref));
  return lista;
}

function vistaReservas() {
  const agora = Date.now();
  const { filtro, procura } = estado.reservas;
  const lista = reservasDaLista(agora);
  const filtros = [['ativas', 'Próximas'], ['espera', 'À espera do hotel'], ['terminadas', 'Terminadas'], ['canceladas', 'Canceladas'], ['todas', 'Todas']];
  const parceiro = estado.papel === 'parceiro';
  return html`
    ${cabeca(
      'Reservas',
      parceiro ? 'As reservas que fez através da NHCS.' : 'Todas as reservas da central, de todos os fornecedores, com o estado de cada uma.',
      html`<button type="button" class="botao contorno pequeno exportar" data-acao="exportar-reservas">Exportar para Excel</button>`,
    )}
    <div class="barra-resultados">
      <div class="segmentos" role="group" aria-label="Mostrar">
        ${filtros.map(([v, t]) => html`<button type="button" data-acao="filtro-reservas" data-valor="${v}" aria-pressed="${filtro === v}">${t}</button>`)}
      </div>
      <label class="procura"><span class="sr">Procurar reservas</span>
        <input type="search" placeholder="Referência, cliente ou hotel" value="${procura}" data-acao-mudar="procura"></label>
    </div>
    ${lista.length
      ? html`<div class="tabela-rolar folha"><table class="tabela tabela-reservas">
          <caption class="sr">Reservas</caption>
          <thead><tr>
            <th scope="col">Reserva</th><th scope="col">Cliente</th><th scope="col">Hotel</th><th scope="col">Estadia</th>
            ${parceiro ? '' : html`<th scope="col">Fornecedor</th>`}
            <th scope="col">Estado</th><th scope="col">Cancelamento</th><th scope="col" class="num">${parceiro ? 'Preço NHCS' : 'Preço'}</th>
          </tr></thead>
          <tbody>${lista.map((r) => {
            const ativa = estaAtiva(r, agora);
            const cx = ativa ? cancelamentoDe(r.opcao, agora) : null;
            const av = ativa ? avaliar(r.opcao.cancelamento, r.opcao.custo, agora) : null;
            const prazo = av?.gratis && av.gratisAte ? prazoEmDuasLinhas(av.gratisAte, r.opcao.hotel, agora) : null;
            return html`<tr>
              <td data-rotulo="Reserva"><a class="ref" href="#/reservas/${r.ref}">${r.ref}</a>${r.incidente && !r.substituidaPor && ativa ? html`<small class="alerta">${icone('alerta', 'icone mini')}sem quarto</small>` : ''}</td>
              <td data-rotulo="Cliente">${r.titular.nome} ${r.titular.apelido}</td>
              <td data-rotulo="Hotel">${nomeHotel(r.opcao.hotel)}<small>${destinoDe(r.criterios.destino).nome}</small></td>
              <td data-rotulo="Estadia">${formatarData(r.criterios.entrada)}<small>${plural(noitesEntre(r.criterios.entrada, r.criterios.saida), 'noite', 'noites')}</small></td>
              ${parceiro ? '' : html`<td data-rotulo="Fornecedor">${nomeFornecedor(r.opcao.fornecedor)}<small>${r.localizador ?? ''}</small></td>`}
              <td data-rotulo="Estado">${seloEstado(r)}</td>
              <td data-rotulo="Cancelamento" class="${cx ? 'cancel-' + cx.tipo : 'fraco'}">${prazo ? html`Grátis até ${prazo.hora}<small>${prazo.onde}</small>` : cx ? cx.texto : r.estado === 'cancelada' ? (r.custoCancelamento ? `Custou ${euros(r.custoCancelamento)}` : 'Sem custo') : ''}</td>
              <td data-rotulo="${parceiro ? 'Preço NHCS' : 'Preço'}" class="num">${euros(r.opcao.preco.pvp)}</td>
            </tr>`;
          })}</tbody>
        </table></div>`
      : html`<p class="vazio">Nenhuma reserva ${termo ? 'com esse texto' : 'neste filtro'}.</p>`}`;
}

function exportarReservas() {
  const lista = reservasDaLista(Date.now());
  const interno = veInterno();
  const parceiro = estado.papel === 'parceiro';
  const num = (c) => (c / 100).toFixed(2).replace('.', ',');
  const colunas = [
    ['Referência', (r) => r.ref],
    [parceiro ? 'A sua referência' : 'Ref. do parceiro', (r) => r.refExterna ?? ''],
    ['Estado', (r) => NOME_ESTADO[r.estado]],
    ['Hotel', (r) => nomeHotel(r.opcao.hotel)],
    ['Destino', (r) => destinoDe(r.criterios.destino).nome],
    ['Entrada', (r) => r.criterios.entrada],
    ['Saída', (r) => r.criterios.saida],
    ['Titular', (r) => `${r.titular.nome} ${r.titular.apelido}`],
    ['Ocupação', (r) => textoOcupacao(r.criterios)],
    ['Quarto', (r) => `${QUARTOS[r.opcao.quarto].nome}, ${REGIMES[r.opcao.regime].nome.toLowerCase()}`],
    [parceiro ? 'Preço NHCS (€)' : 'Preço (€)', (r) => num(r.opcao.preco.pvp)],
    ...(interno
      ? [
          ['Custo (€)', (r) => num(r.opcao.preco.custo)],
          ['Margem (€)', (r) => num(r.opcao.preco.margem)],
          ['Fornecedor', (r) => nomeFornecedor(r.opcao.fornecedor)],
          ['Localizador', (r) => r.localizador ?? ''],
          ['Processo Optigest', (r) => r.processo ?? ''],
        ]
      : []),
    ['Pedidos ao hotel', (r) => (r.pedidos ?? []).join(', ')],
  ];

  const campo = (v) => {
    let t = String(v);
    if (/^[=+\-@]/.test(t)) t = `'${t}`;
    return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const linhas = [colunas.map(([t]) => campo(t)).join(';'), ...lista.map((r) => colunas.map(([, f]) => campo(f(r))).join(';'))];
  const blob = new Blob(['\uFEFF' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `leme-reservas-${hoje()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  avisar(`${plural(lista.length, 'reserva exportada', 'reservas exportadas')} para um ficheiro CSV.`);
}

function vistaReserva(ref) {
  const r = reservasVisiveis().find((x) => x.ref === ref);
  if (!r) {
    return html`${cabeca('Reserva não encontrada', `Não há nenhuma reserva ${ref} que possa ver.`)}<a class="botao contorno" href="#/reservas">Voltar às reservas</a>`;
  }
  const agora = Date.now();
  const h = hotelDe(r.opcao.hotel);
  const d = destinoDe(h.destino);
  const ativa = estaAtiva(r, agora);
  const av = avaliar(r.opcao.cancelamento, r.opcao.custo, agora);
  const entrada = entradaNoHotel(r);
  const parceiro = estado.papel === 'parceiro';
  const politica = r.opcao.cancelamento;
  return html`
    <p class="migalhas"><a href="#/reservas">Reservas</a></p>
    ${cabeca(r.ref, '', html`<div class="cabeca-estado">${seloEstado(r)}${r.substitui ? html`<span class="fraco">Substitui a <a href="#/reservas/${r.substitui}">${r.substitui}</a></span>` : ''}${r.substituidaPor ? html`<span class="fraco">Substituída pela <a href="#/reservas/${r.substituidaPor}">${r.substituidaPor}</a></span>` : ''}</div>`)}
    ${r.incidente && ativa && !r.substituidaPor ? html`<p class="nota-alerta grande">${icone('alerta', 'icone mini')}${r.incidente.texto}</p>` : ''}
    <div class="ficha">
      <section class="folha caixa">
        <h2>Estadia</h2>
        <dl class="pares">
          <dt>Hotel</dt><dd>${h.nome}<small>${linhaHotel(h.codigo)}</small></dd>
          <dt>Cliente</dt><dd>${r.titular.nome} ${r.titular.apelido}<small>${textoOcupacao(r.criterios)}</small></dd>
          <dt>Datas</dt><dd>${textoEstadia(r.criterios)}<small>Entrada a partir das ${formatarHora(entrada, d.fuso)}, ${d.hora}</small></dd>
          <dt>Quarto</dt><dd>${QUARTOS[r.opcao.quarto].nome}, ${REGIMES[r.opcao.regime].nome.toLowerCase()}${parceiro ? '' : html`<small>No fornecedor: “${r.opcao.descricaoQuarto}”</small>`}</dd>
          ${r.pedidos?.length ? html`<dt>Pedidos</dt><dd>${r.pedidos.join(', ')}<small>Pedidos ao hotel, sem garantia</small></dd>` : ''}
          ${r.opcao.noHotel?.length ? html`<dt>No hotel</dt><dd>${maiuscula(textoTaxas(r.opcao.noHotel))}<small>Paga pelo cliente no hotel</small></dd>` : ''}
          ${r.refExterna ? html`<dt>${parceiro ? 'A sua referência' : 'Ref. do parceiro'}</dt><dd>${r.refExterna}</dd>` : ''}
        </dl>
      </section>

      <section class="folha caixa">
        <h2>Cancelamento</h2>
        ${politica.tipo === 'reembolsavel'
          ? html`<ol class="escada">${[{ aPartirDe: null, valor: 0 }, ...politica.penalizacoes].map((degrau, i, todos) => {
              const seguinte = todos[i + 1];
              const atual = (degrau.aPartirDe === null || degrau.aPartirDe.ms <= agora) && (!seguinte || seguinte.aPartirDe.ms > agora);
              return html`<li class="${atual && ativa ? 'atual' : ''}">
                <span>${degrau.aPartirDe === null ? 'Até' : 'A partir de'} ${degrau.aPartirDe === null ? horaNoSitio(seguinte.aPartirDe, h.codigo) : horaNoSitio(degrau.aPartirDe, h.codigo)}</span>
                <span class="degrau-valor">${atual && ativa ? html`<span class="agora">agora</span>` : ''}<strong>${degrau.valor === 0 ? 'Grátis' : parceiro ? 'Com custo' : euros(degrau.valor)}</strong></span>
              </li>`;
            })}</ol>`
          : politica.tipo === 'por_confirmar'
            ? html`<p class="nota-alerta">${icone('alerta', 'icone mini')}${politica.motivo}</p>`
            : html`<p>Tarifa não reembolsável: cancelar custa o valor todo.</p>`}
        ${ativa
          ? html`<p class="${av.gratis ? 'forte' : ''}">${av.gratis ? `Hoje cancela-se sem custo${av.gratisAte ? ', ' + emQuanto(av.gratisAte.ms, agora).replace('daqui a', 'durante mais') : ''}.` : av.incerto ? 'Até o fornecedor confirmar o prazo, conta como não reembolsável.' : parceiro ? 'Cancelar agora tem custo.' : `Cancelar agora custa ${euros(av.custo)}.`}</p>`
          : r.estado === 'cancelada'
            ? html`<p>Cancelada. ${r.custoCancelamento ? `Custo para a NHCS: ${euros(r.custoCancelamento)}.` : 'Sem custo.'}</p>`
            : ''}
      </section>

      ${parceiro
        ? html`<section class="folha caixa"><h2>Preço</h2><dl class="pares"><dt>Preço NHCS</dt><dd>${euros(r.opcao.preco.pvp)}</dd></dl></section>`
        : html`<section class="folha caixa">
            <h2>Fornecedor e preço</h2>
            <dl class="pares">
              <dt>Fornecedor</dt><dd>${nomeFornecedor(r.opcao.fornecedor)}<small>${NOME_VIA[r.opcao.via]}${r.localizador ? `, localizador ${r.localizador}` : ''}</small></dd>
              <dt>Custo</dt><dd>${euros(r.opcao.preco.custo)}${r.opcao.pagamento === 'hotel' ? html`<small>Pagamento no hotel</small>` : ''}</dd>
              <dt>Preço</dt><dd>${euros(r.opcao.preco.pvp)}<small>margem ${euros(r.opcao.preco.margem)} (${formatarPercentagem(r.opcao.preco.margemPct)}), ${r.canal === 'b2b' ? 'canal B2B' : 'balcão'}</small></dd>
              <dt>Optigest</dt><dd>${r.processo ? html`processo ${r.processo}` : 'sem processo'}${r.voucher ? html`<small>voucher ${r.voucher}</small>` : ''}</dd>
            </dl>
          </section>`}

      <section class="folha caixa historico">
        <h2>Histórico</h2>
        <ol class="linha-tempo">
          ${r.historico.map((e) => html`<li data-quem="${e.quem}">
            <time datetime="${e.quando}">${formatarNoFuso({ ms: Date.parse(e.quando) }, FUSO_DA_AGENCIA)}</time>
            <p><strong>${{ agente: 'Equipa NHCS', parceiro: 'Agente parceiro', ia: 'IA', sistema: 'Central', fornecedor: 'Fornecedor' }[e.quem]}.</strong> ${e.texto}</p>
          </li>`)}
        </ol>
      </section>
    </div>
    ${ativa
      ? html`<div class="acoes fundo">
          ${r.estado === 'pendente' ? html`<button type="button" class="botao" data-acao="consultar" data-ref="${r.ref}">Perguntar ao fornecedor</button>` : ''}
          ${r.estado === 'confirmada' && r.voucher ? html`<button type="button" class="botao contorno" data-acao="reenviar" data-ref="${r.ref}">Reenviar o voucher</button>` : ''}
          <button type="button" class="botao contorno perigo" data-acao="pedir-cancelar" data-ref="${r.ref}">Cancelar a reserva</button>
        </div>`
      : ''}`;
}

function vistaFaturas() {
  const conc = conciliar(estado.dados.faturas, estado.dados.reservas);
  const res = resumoFaturas(conc);
  const prontas = conc.filter((c) => c.estado === 'bate_certo' && !estado.dados.lancadas[c.linha.id]);
  const EXPLICAR = {
    bate_certo: 'Bate certo com a reserva.',
    diferenca: 'O valor não bate com o custo da reserva. Falar com o fornecedor antes de lançar.',
    sem_reserva: 'Nenhuma reserva com este localizador. Pode ser de outra agência ou um erro do fornecedor.',
    duplicada: 'Este localizador já veio noutra fatura. Não lançar duas vezes.',
    cancelada_sem_custo: 'A reserva foi cancelada sem custo. Esta cobrança não devia existir.',
  };
  const TIPO = { bate_certo: ['ok', 'certo'], diferenca: ['alerta', 'alerta'], sem_reserva: ['alerta', 'alerta'], duplicada: ['alerta', 'alerta'], cancelada_sem_custo: ['alerta', 'alerta'] };
  return html`
    ${cabeca('Faturas de fornecedores', 'A central compara cada linha com a reserva a que pertence. O que bate certo pode ir para a Optigest; o resto fica para uma pessoa resolver.')}
    <div class="barra-resultados">
      <p class="contagem"><strong>${plural(res.total, 'linha', 'linhas')}</strong>: ${res.bateCerto} ${res.bateCerto === 1 ? 'bate' : 'batem'} certo, ${plural(res.aResolver, 'precisa', 'precisam')} de uma pessoa.</p>
      ${prontas.length ? html`<button type="button" class="botao" data-acao="pedir-lancar" data-ids="${prontas.map((c) => c.linha.id).join(',')}">Lançar ${prontas.length === 1 ? 'a que bate certo' : `as ${prontas.length} que batem certo`}</button>` : ''}
    </div>
    <div class="tabela-rolar folha"><table class="tabela tabela-faturas">
      <caption class="sr">Linhas de fatura e conciliação</caption>
      <thead><tr>
        <th scope="col">Fatura</th><th scope="col">Reserva</th><th scope="col" class="num">Faturado</th><th scope="col" class="num">Esperado</th><th scope="col" class="num">Diferença</th><th scope="col">Estado</th><th scope="col"><span class="sr">Ação</span></th>
      </tr></thead>
      <tbody>${conc.map((c) => {
        const [tipo, ic] = TIPO[c.estado];
        const lancada = estado.dados.lancadas[c.linha.id];
        return html`<tr>
          <td data-rotulo="Fatura">${c.linha.numero}<small>${nomeFornecedor(c.linha.fornecedor)}, ${formatarData(c.linha.data)}</small></td>
          <td data-rotulo="Reserva">${c.reserva ? html`<a href="#/reservas/${c.reserva.ref}">${c.reserva.ref}</a>` : html`<span class="fraco">nenhuma</span>`}<small>localizador ${c.linha.localizador}</small></td>
          <td data-rotulo="Faturado" class="num">${euros(c.linha.valor)}</td>
          <td data-rotulo="Esperado" class="num">${c.esperado !== undefined ? euros(c.esperado) : '—'}</td>
          <td data-rotulo="Diferença" class="num ${c.diferenca ? 'alerta' : ''}">${c.diferenca !== undefined ? formatarDiferenca(c.diferenca) : '—'}</td>
          <td data-rotulo="Estado">${selo(NOME_CONCILIACAO[c.estado], tipo, ic)}<small>${EXPLICAR[c.estado]}</small></td>
          <td>${c.estado === 'bate_certo'
            ? lancada
              ? html`<span class="fraco">Lançada: ${lancada}</span>`
              : html`<button type="button" class="botao pequeno contorno" data-acao="pedir-lancar" data-ids="${c.linha.id}">Lançar<span class="sr"> a fatura ${c.linha.numero}</span></button>`
            : ''}</td>
        </tr>`;
      })}</tbody>
    </table></div>
    <p class="nota">Lançar é sempre uma decisão de uma pessoa, mesmo quando bate certo: é um registo contabilístico. A IA só compara.</p>`;
}

function sparkline(s) {
  const pontos = s.amostras.slice(-24);
  if (!pontos.length) return '';
  const w = 168;
  const hgt = 36;
  const x = (i) => (pontos.length === 1 ? w / 2 : 4 + (i * (w - 8)) / (pontos.length - 1));
  const y = (ms) => hgt - 4 - Math.min(1, ms / LIMITE_PESQUISA_MS) * (hgt - 8);
  const linha = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.latencia).toFixed(1)}`).join(' ');
  const falhas = pontos.map((p, i) => (p.ok ? '' : `<rect class="falha" x="${(x(i) - 1.5).toFixed(1)}" y="2" width="3" height="${hgt - 4}"/>`)).join('');
  return cru(`<svg class="sparkline" viewBox="0 0 ${w} ${hgt}" aria-hidden="true" focusable="false">
    <line class="limite" x1="0" x2="${w}" y1="4" y2="4"/>${falhas}<path d="${linha}"/></svg>`);
}

function vistaLigacoes() {
  const agora = Date.now();
  return html`
    ${cabeca('Ligações', 'Como cada fornecedor tem respondido às pesquisas desta central. Os números são das últimas pesquisas, as da demonstração incluídas.')}
    <div class="ligacoes">
      ${FORNECEDORES.map((f) => {
        const s = estado.dados.saudes[f.codigo];
        const r = resumoSaude(s);
        const pausa = s.estado === 'em_pausa' && s.pausaAte > agora;
        const [tipo, ic] = pausa ? ['alerta', 'pausa'] : s.estado !== 'normal' ? ['espera', 'relogio'] : ['ok', 'certo'];
        return html`<article class="folha caixa ligacao">
          <header>
            <h2>${f.nome}</h2>
            ${selo(pausa ? `Em pausa até às ${formatarHora({ ms: s.pausaAte }, FUSO_DA_AGENCIA)}` : NOME_LIGACAO[s.estado === 'em_pausa' ? 'a_testar' : s.estado], tipo, ic)}
          </header>
          <p class="fraco">${{ hub: 'Pelo hub de ligações.', direta: 'Pela API do próprio fornecedor.', propria: 'Tarifário que a NHCS negociou, guardado na central.' }[f.via]}</p>
          <dl class="numeros">
            <div><dt>Mediana</dt><dd>${r.p50 !== undefined ? segundos(r.p50) : '—'}</dd></div>
            <div><dt>95 %</dt><dd>${r.p95 !== undefined ? segundos(r.p95) : '—'}</dd></div>
            <div><dt>Falhas</dt><dd>${formatarPercentagem(r.taxaDeFalha * 100)}</dd></div>
          </dl>
          ${sparkline(s)}
          <p class="fraco">${r.ultimaResposta ? `Última resposta ${emQuanto(r.ultimaResposta, agora)}.` : 'Ainda sem respostas.'} Contas dos últimos ${r.pedidos} pedidos.</p>
        </article>`;
      })}
      <article class="folha caixa ligacao futura">
        <header><h2>Amadeus</h2>${selo('Fase 2', 'neutro', 'relogio')}</header>
        <p>Voos. Entra depois dos hotéis, pela mesma porta: um adaptador novo, e a pesquisa, o preço e a reserva continuam os mesmos.</p>
      </article>
    </div>
    <section class="bloco regras" aria-labelledby="t-regras">
      <h2 id="t-regras">Como a central se protege de um fornecedor em baixo</h2>
      <ol class="passos">
        <li>Cada pesquisa espera no máximo ${segundos(LIMITE_PESQUISA_MS)} por cada fornecedor. Quem não responder fica de fora dessa pesquisa, e os outros não esperam por ele.</li>
        <li>Ao fim de ${REGRAS_SAUDE.falhasParaPausa} falhas seguidas, o fornecedor fica em pausa ${Math.round(REGRAS_SAUDE.pausaMs / 60000)} minuto: as pesquisas seguintes nem lhe perguntam.</li>
        <li>Acabada a pausa, a pesquisa seguinte testa-o uma vez. Se responder, volta ao normal; se falhar, volta à pausa.</li>
        <li>Uma mudança na API de um fornecedor fica dentro do adaptador dele. Os testes do adaptador dizem se a tradução continua certa.</li>
      </ol>
    </section>`;
}

function vistaAutonomia() {
  const grupos = { sozinha: [], com_ok: [], nunca: [] };
  for (const e of EXEMPLOS) {
    const d = decidir(e.acao);
    grupos[d.nivel].push({ ...e, d });
  }
  const verRefs = veClientes(estado.papel);
  return html`
    ${cabeca('IA', 'A IA (o servidor MCP, ou o que vier) propõe. A central decide o que pode correr, com regras escritas no código e não no modelo. Texto vindo de fora, como um e-mail de um hotel, não consegue mudar a decisão.')}
    <div class="niveis">
      ${['sozinha', 'com_ok', 'nunca'].map((n) => html`<section class="folha caixa nivel nivel-${n}" aria-labelledby="t-${n}">
        <h2 id="t-${n}">${NOME_NIVEL[n]}</h2>
        <ul>${grupos[n].map((e) => html`<li><p class="forte">${e.texto}</p><p class="fraco">${e.d.razao}</p></li>`)}</ul>
      </section>`)}
    </div>
    <p class="nota">Numa troca de hotel, a IA só propõe hotéis que custem à NHCS o mesmo ou menos do que o original (limite: ${euros(LIMITES.trocaDiferencaMaxima)} a mais). O cliente nunca paga a diferença.</p>
    <section class="bloco" aria-labelledby="t-registo">
      <h2 id="t-registo">Registo de hoje</h2>
      <ol class="registo folha grande">
        ${[...estado.dados.registo].reverse().map((x) => html`<li>
          <time datetime="${x.quando}">${formatarHora({ ms: Date.parse(x.quando) }, FUSO_DA_AGENCIA)}</time>
          <div><p>${x.texto}</p><p class="fraco">${NOME_NIVEL[x.nivel]}${x.ref && verRefs ? html`, <a href="#/reservas/${x.ref}">${x.ref}</a>` : ''}</p></div>
        </li>`)}
      </ol>
    </section>`;
}

const painel = $('#painel');

function abrirPainel(conteudo) {
  estado.painel = conteudo;
  desenharPainel();
  if (!painel.open) {
    painel.showModal();
    if (!reduzir.matches) {
      const largo = matchMedia('(min-width: 760px)').matches;
      painel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DURACOES.ecraOpacidade, easing: curva('entrada') });
      painel.animate([{ transform: largo ? 'translateX(24px)' : 'translateY(24px)' }, { transform: 'none' }], {
        duration: DURACOES.ecraDeslocamento,
        easing: curva('entrada'),
      });
    }
  }
  (painel.querySelector('[autofocus]') ?? painel.querySelector('h2'))?.focus();
}

function fecharPainel() {
  estado.painel = null;
  if (painel.open) painel.close();
}

painel.addEventListener('close', () => {
  estado.painel = null;
});
painel.addEventListener('click', (e) => {
  if (e.target === painel) fecharPainel();
});

function desenharPainel() {
  const p = estado.painel;
  if (!p) return;
  const corpo = { reservar: painelReservar, cancelar: painelCancelar, troca: painelTroca, lancar: painelLancar, repor: painelRepor }[p.tipo](p);
  painel.innerHTML = valor(html`
    <div class="painel-cabeca">
      <h2 id="painel-titulo" tabindex="-1">${p.titulo}</h2>
      <button type="button" class="fechar" data-acao="fechar-painel" aria-label="Fechar">${icone('fechar')}</button>
    </div>
    <div class="painel-corpo">${corpo}</div>
    <p class="painel-anuncio sr" role="status" aria-live="polite"></p>`);
}

function resumoOpcao(o, c, noHotel = o.noHotel ?? []) {
  const h = hotelDe(o.hotel);
  return html`<dl class="pares">
    <dt>Hotel</dt><dd>${h.nome}<small>${linhaHotel(h.codigo)}</small></dd>
    <dt>Estadia</dt><dd>${textoEstadia(c)}<small>${textoOcupacao(c)}</small></dd>
    <dt>Quarto</dt><dd>${QUARTOS[o.quarto].nome}, ${REGIMES[o.regime].nome.toLowerCase()}${anonimo() ? '' : html`<small>${nomeFornecedor(o.fornecedor)}: “${o.descricaoQuarto}”</small>`}</dd>
    <dt>Cancelamento</dt><dd>${cancelamentoDe(o, Date.now()).texto}</dd>
    ${noHotel.length ? html`<dt>No hotel</dt><dd>${maiuscula(textoTaxas(noHotel))}<small>Paga pelo cliente no hotel, à parte deste preço</small></dd>` : ''}
  </dl>`;
}

function linhaPrecoFinal(o) {
  if (emModoCliente()) return html`<p class="total">Preço <strong>${euros(paraCliente(o))}</strong></p>`;
  if (estado.papel === 'parceiro') {
    return html`<p class="total">Preço NHCS <strong>${euros(o.preco.pvp)}</strong><span class="fraco">Para o seu cliente, com ${estado.pesquisa.comissao} %: ${euros(paraCliente(o))}</span></p>`;
  }
  return html`<p class="total">Preço de venda <strong>${euros(o.preco.pvp)}</strong><span class="fraco">custo ${euros(o.preco.custo)}, margem ${euros(o.preco.margem)}</span></p>`;
}

async function abrirReservar(id) {
  const r = estado.pesquisa.resultado;
  const bruta = r?.opcoes.find((x) => x.id === id);
  if (!bruta) return;
  await abrirReservarOpcao(bruta, r.criterios, taxasDoHotel(r.opcoes.filter((x) => x.hotel === bruta.hotel)));
}

async function abrirReservarOpcao(bruta, criterios, noHotel) {
  const id = bruta.id;
  const opcao = comPreco(bruta, noitesEntre(criterios.entrada, criterios.saida), REGRAS[canal()]);
  abrirPainel({ tipo: 'reservar', titulo: 'Reservar', passo: 'cotar', opcao, criterios, noHotel });
  anunciar(`A confirmar o preço com o fornecedor.`);
  const q = await cotar(opcao, deps);
  if (estado.painel?.tipo !== 'reservar' || estado.painel.opcao.id !== id) return;
  if (q.estado === 'indisponivel') {
    estado.painel = { ...estado.painel, passo: 'indisponivel' };
  } else if (q.estado === 'mudou') {
    estado.painel = { ...estado.painel, passo: 'mudou', nova: opcaoCotada(opcao, q.custo, criterios, canal()) };
  } else {
    estado.painel = { ...estado.painel, passo: 'dados', confirmadoAgora: true };
  }
  desenharPainel();
  painel.querySelector('[autofocus]')?.focus();
}

function painelReservar(p) {
  const o = p.opcao;
  switch (p.passo) {
    case 'cotar':
      return html`${resumoOpcao(o, p.criterios, p.noHotel)}<p class="a-trabalhar" role="status">A confirmar o preço e a disponibilidade${anonimo() ? '' : ` com ${nomeFornecedor(o.fornecedor)}`}…</p>`;
    case 'indisponivel':
      return html`${resumoOpcao(o, p.criterios, p.noHotel)}<p class="nota-alerta">${icone('alerta', 'icone mini')}Esta tarifa já não está disponível. Escolha outra opção nos resultados.</p>
        <div class="acoes"><button type="button" class="botao" data-acao="fechar-painel" autofocus>Voltar aos resultados</button></div>`;
    case 'mudou': {
      const dif = p.nova.preco.pvp - o.preco.pvp;
      return html`${resumoOpcao(o, p.criterios, p.noHotel)}
        <div class="nota-alerta bloco-alerta"><p>${icone('alerta', 'icone mini')}<strong>O preço mudou desde a pesquisa.</strong></p>
          <p>${!veInterno() ? html`Preço: ${euros(precoVisivel(o))} passa a ${euros(precoVisivel(p.nova))} (${formatarDiferenca(precoVisivel(p.nova) - precoVisivel(o))}).` : html`Custo: ${euros(o.preco.custo)} passa a ${euros(p.nova.preco.custo)} (${formatarDiferenca(p.nova.preco.custo - o.preco.custo)}). Preço de venda: ${euros(o.preco.pvp)} passa a ${euros(p.nova.preco.pvp)}.`}</p></div>
        <div class="acoes">
          <button type="button" class="botao" data-acao="aceitar-preco" autofocus>Continuar com o preço novo</button>
          <button type="button" class="botao contorno" data-acao="fechar-painel">Escolher outra opção</button>
        </div>`;
    }
    case 'dados':
      return html`${resumoOpcao(o, p.criterios, p.noHotel)}
        ${p.confirmadoAgora ? html`<p class="ok-linha">${icone('certo', 'icone mini')}Preço e disponibilidade confirmados agora mesmo.</p>` : ''}
        ${linhaPrecoFinal(o)}
        <form class="form-painel" data-acao-form="confirmar-reserva" novalidate>
          <div class="dois">
            <label class="campo claro"><span>Nome do titular</span><input name="nome" required autocomplete="off" autofocus></label>
            <label class="campo claro"><span>Apelido</span><input name="apelido" required autocomplete="off"></label>
          </div>
          <p class="fraco">Use nomes fictícios: isto é uma demonstração e fica só neste browser.</p>
          <fieldset class="pedidos">
            <legend>Pedidos ao hotel <span class="fraco">(opcional)</span></legend>
            <div class="chips">${PEDIDOS.map((t) => html`<label class="chip"><input type="checkbox" name="pedido" value="${t}"><span>${t}</span></label>`)}</div>
            <label class="campo claro"><span>Outro pedido</span><input name="outro" maxlength="120" autocomplete="off"></label>
            <p class="fraco">Vão com a reserva. O hotel faz o que puder, mas não os garante.</p>
          </fieldset>
          ${estado.papel === 'parceiro' ? html`<label class="campo claro"><span>A sua referência <span class="fraco">(opcional)</span></span><input name="refExterna" maxlength="30" autocomplete="off"></label>` : ''}
          <p class="erro-form" role="alert"></p>
          <div class="acoes">
            <button type="submit" class="botao">${o.estado === 'RQ' ? 'Enviar o pedido ao hotel' : 'Confirmar a reserva'}</button>
            <button type="button" class="botao contorno" data-acao="fechar-painel">Não reservar</button>
          </div>
        </form>`;
    case 'a_reservar':
      return html`${resumoOpcao(o, p.criterios, p.noHotel)}<p class="a-trabalhar" role="status">A reservar${anonimo() ? '' : ` em ${nomeFornecedor(o.fornecedor)}`} e a abrir o processo na Optigest…</p>`;
    case 'feito': {
      const r = p.reserva;
      const titulo = r.estado === 'confirmada' ? 'Reserva confirmada' : r.estado === 'pendente' ? 'Pedido enviado ao hotel' : 'A reserva não foi feita';
      return html`<p class="resultado resultado-${r.estado}">${icone(r.estado === 'confirmada' ? 'certo' : r.estado === 'pendente' ? 'relogio' : 'alerta')}<strong>${titulo}</strong></p>
        <dl class="pares">
          <dt>Referência</dt><dd>${r.ref}</dd>
          ${r.localizador && !anonimo() ? html`<dt>Localizador</dt><dd>${r.localizador}<small>${nomeFornecedor(r.opcao.fornecedor)}</small></dd>` : ''}
          ${r.processo && !anonimo() ? html`<dt>Optigest</dt><dd>processo ${r.processo}${r.voucher ? html`<small>voucher ${r.voucher}</small>` : ''}</dd>` : ''}
        </dl>
        ${r.estado === 'pendente' ? html`<p>O hotel tem de confirmar. A reserva aparece em “À espera do hotel” até haver resposta.</p>` : ''}
        <div class="acoes">
          <a class="botao" href="#/reservas/${r.ref}" data-acao="fechar-e-ir" autofocus>Abrir a reserva</a>
          <button type="button" class="botao contorno" data-acao="fechar-painel">Voltar aos resultados</button>
        </div>`;
    }
  }
}

async function confirmarReserva(form) {
  const p = estado.painel;
  const d = new FormData(form);
  const titular = { nome: String(d.get('nome') ?? '').trim(), apelido: String(d.get('apelido') ?? '').trim() };
  if (!titular.nome || !titular.apelido) {
    form.querySelector('.erro-form').textContent = 'Falta o nome ou o apelido do titular.';
    return;
  }
  const outro = String(d.get('outro') ?? '').trim();
  const pedidos = [...d.getAll('pedido').map(String), ...(outro ? [outro] : [])];
  const refExterna = String(d.get('refExterna') ?? '').trim();
  estado.painel = { ...p, passo: 'a_reservar' };
  desenharPainel();
  const referencia = proximaReferencia(estado.dados.reservas.map((r) => r.ref), ano());
  const r = await reservar(
    {
      referencia,

      opcao: { ...p.opcao, noHotel: p.noHotel?.length ? p.noHotel : (p.opcao.noHotel ?? []) },
      criterios: p.criterios,
      titular,
      canal: canal(),
      quem: estado.papel === 'parceiro' ? 'parceiro' : 'agente',
      ...(pedidos.length ? { pedidos } : {}),
      ...(refExterna ? { refExterna } : {}),
    },
    deps,
  );
  trocarReserva(r);
  if (estado.painel?.tipo === 'reservar') {
    estado.painel = { ...estado.painel, passo: 'feito', reserva: r };
    desenharPainel();
    painel.querySelector('[autofocus]')?.focus();
  }
  avisar(r.estado === 'confirmada' ? `${r.ref} confirmada.` : r.estado === 'pendente' ? `${r.ref} enviada ao hotel.` : `${r.ref} não foi reservada.`);
}

function painelCancelar(p) {
  const r = estado.dados.reservas.find((x) => x.ref === p.ref);
  if (!r) return '';
  if (p.passo === 'feito') {
    return html`<p class="resultado resultado-cancelada">${icone('certo')}<strong>${r.ref} cancelada.</strong></p>
      <p>${r.custoCancelamento ? `Custo para a NHCS: ${euros(r.custoCancelamento)}.` : 'Sem custo.'}${r.processo ? ` O serviço foi anulado no processo ${r.processo}.` : ''}</p>
      <div class="acoes"><button type="button" class="botao" data-acao="fechar-painel" autofocus>Fechar</button></div>`;
  }
  if (p.passo === 'a_cancelar') return html`<p class="a-trabalhar" role="status">A cancelar no fornecedor…</p>`;
  const av = avaliar(r.opcao.cancelamento, r.opcao.custo, Date.now());
  const parceiro = estado.papel === 'parceiro';
  return html`${resumoOpcao(r.opcao, r.criterios)}
    ${av.gratis
      ? html`<p class="ok-linha">${icone('certo', 'icone mini')}Cancelar agora não tem custo.</p>`
      : html`<div class="nota-alerta bloco-alerta"><p>${icone('alerta', 'icone mini')}<strong>${av.incerto ? 'O prazo está por confirmar com o fornecedor.' : 'Cancelar agora tem custo.'}</strong></p>
          <p>${parceiro ? 'A NHCS confirma o valor antes de o cobrar.' : `O fornecedor pode cobrar ${euros(av.custo)}${av.incerto ? ' (o pior caso)' : ''}.`}</p></div>`}
    <p>Cancelar não se desfaz.</p>
    <div class="acoes">
      <button type="button" class="botao perigo" data-acao="confirmar-cancelar" data-ref="${r.ref}">${av.gratis ? 'Cancelar a reserva' : parceiro ? 'Cancelar com custo' : `Cancelar e aceitar ${euros(av.custo)} de custo`}</button>
      <button type="button" class="botao contorno" data-acao="fechar-painel" autofocus>Manter a reserva</button>
    </div>`;
}

function painelTroca(p) {
  const proposta = estado.dados.propostas.find((x) => x.id === p.id);
  const original = estado.dados.reservas.find((r) => r.ref === proposta?.reserva);
  if (!proposta || !original) return '';
  if (p.passo === 'a_trocar') return html`<p class="a-trabalhar" role="status">A reservar o hotel novo. Só depois de confirmado se cancela o antigo…</p>`;
  if (p.passo === 'feito') {
    const nova = estado.dados.reservas.find((r) => r.ref === p.nova);
    const ok = proposta.estado === 'aprovada';
    return html`<p class="resultado resultado-${ok ? 'confirmada' : 'falhou'}">${icone(ok ? 'certo' : 'alerta')}<strong>${ok ? 'Troca feita.' : 'A troca não foi feita.'}</strong></p>
      ${ok && nova
        ? html`<p>A <a href="#/reservas/${nova.ref}" data-acao="fechar-e-ir">${nova.ref}</a> está confirmada ${hotelCom(nova.opcao.hotel, 'em')}, e a ${original.ref} foi cancelada sem custo.</p>
          <h3>Mensagem para o cliente, por enviar</h3>
          <blockquote class="rascunho">Olá ${original.titular.nome}, ${hotelCom(original.opcao.hotel)} avisou-nos de que não vai ter o seu quarto para ${formatarData(original.criterios.entrada, 'longa')}. Já tratámos de tudo: fica ${hotelCom(nova.opcao.hotel, 'em')} (${linhaHotel(nova.opcao.hotel)}), com o mesmo tipo de quarto e o mesmo regime, sem nenhum custo para si. Qualquer dúvida, estamos aqui.</blockquote>
          <p class="fraco">Mandar mensagens ao cliente pede sempre o OK de uma pessoa. Na central verdadeira, este texto sai daqui para o canal do cliente depois de alguém o ler.</p>`
        : html`<p>O hotel novo não confirmou. A ${original.ref} fica como estava, e o caso volta para uma pessoa.</p>`}
      <div class="acoes"><button type="button" class="botao" data-acao="fechar-painel" autofocus>Fechar</button></div>`;
  }
  const antes = hotelDe(original.opcao.hotel);
  const novo = hotelDe(proposta.alternativa.hotel);
  const agora = Date.now();
  return html`
    <p>${proposta.motivo}</p>
    <div class="troca grande">
      <div><p class="fraco">Agora</p><p class="forte">${antes.nome}</p><p class="fraco">${linhaHotel(antes.codigo)}</p><p>${cancelamentoDe(original.opcao, agora).texto}</p><p class="fraco">custo ${euros(original.opcao.custo)}</p></div>
      <div><p class="fraco">Proposta</p><p class="forte">${novo.nome}</p><p class="fraco">${linhaHotel(novo.codigo)}</p><p>${cancelamentoDe(proposta.alternativa, agora).texto}</p><p class="fraco">custo ${euros(proposta.alternativa.custo)}, por ${nomeFornecedor(proposta.alternativa.fornecedor)}</p></div>
    </div>
    <p>O cliente paga o mesmo (${euros(original.opcao.preco.pvp)}). Para a NHCS, o custo muda <strong>${formatarDiferenca(proposta.diferencaCusto)}</strong>.</p>
    <h3>O que acontece ao aprovar</h3>
    <ol class="passos">
      <li>A central reserva o quarto ${comArtigo(novo, 'em')}${proposta.alternativa.estado === 'RQ' ? ' (a pedido)' : ''}.</li>
      <li>Só com a reserva nova confirmada, cancela a ${original.ref}, sem custo: a falha é do hotel.</li>
      <li>O processo na Optigest fica atualizado, e o histórico das duas reservas diz quem aprovou.</li>
      <li>Fica preparada uma mensagem para o cliente, que não sai sem uma pessoa a ler.</li>
    </ol>
    <p class="decisao">${selo(NOME_NIVEL[proposta.decisao.nivel], 'espera', 'relogio')} ${proposta.decisao.razao}</p>
    <div class="acoes">
      <button type="button" class="botao" data-acao="aprovar-troca" data-id="${proposta.id}" autofocus>Aprovar e trocar</button>
      <button type="button" class="botao contorno" data-acao="rejeitar-troca" data-id="${proposta.id}">Rejeitar</button>
    </div>`;
}

function painelLancar(p) {
  const conc = conciliar(estado.dados.faturas, estado.dados.reservas).filter((c) => p.ids.includes(c.linha.id));
  if (p.passo === 'a_lancar') return html`<p class="a-trabalhar" role="status">A lançar na Optigest…</p>`;
  if (p.passo === 'feito') {
    return html`<p class="resultado resultado-confirmada">${icone('certo')}<strong>${plural(conc.length, 'fatura lançada', 'faturas lançadas')} na Optigest.</strong></p>
      <ul class="lista-simples">${conc.map((c) => html`<li>${c.linha.numero}: ${estado.dados.lancadas[c.linha.id]}</li>`)}</ul>
      <div class="acoes"><button type="button" class="botao" data-acao="fechar-painel" autofocus>Fechar</button></div>`;
  }
  const total = conc.reduce((s, c) => s + c.linha.valor, 0);
  return html`<p>Cada uma destas linhas bate certo com a reserva a que pertence. Ao confirmar, entram na Optigest como faturas de fornecedor, no processo de cada reserva.</p>
    <ul class="lista-simples">${conc.map((c) => html`<li><strong>${c.linha.numero}</strong>, ${nomeFornecedor(c.linha.fornecedor)}, ${euros(c.linha.valor)}<span class="fraco">, ${c.reserva?.ref}, processo ${c.reserva?.processo}</span></li>`)}</ul>
    <p class="total">Total <strong>${euros(total)}</strong></p>
    <div class="acoes">
      <button type="button" class="botao" data-acao="confirmar-lancar" autofocus>Lançar na Optigest</button>
      <button type="button" class="botao contorno" data-acao="fechar-painel">Agora não</button>
    </div>`;
}

function painelRepor() {
  return html`<p>Volta tudo ao estado inicial de hoje: as reservas, as faturas, a proposta da IA e o estado das ligações. O que fez nesta demonstração perde-se.</p>
    <div class="acoes">
      <button type="button" class="botao perigo" data-acao="confirmar-repor">Repor a demonstração</button>
      <button type="button" class="botao contorno" data-acao="fechar-painel" autofocus>Não repor</button>
    </div>`;
}

const ACOES = {
  'fechar-painel': () => fecharPainel(),
  'fechar-e-ir': () => fecharPainel(),
  'fechar-guia': () => {
    estado.guiaFechado = true;
    guardar();
    $('.guia')?.remove();
    $('h1')?.focus();
  },
  reservar: (el) => abrirReservar(el.dataset.opcao),
  proposta: (el) => alternarNaProposta(el.dataset.opcao),
  'reservar-proposta': (el) => {
    const l = linhaDaProposta(el.dataset.proposta, Number(el.dataset.linha));
    if (l) abrirReservarOpcao(l.opcao, l.criterios, l.noHotel);
  },
  'tirar-proposta': (el) => {
    estado.rascunho.linhas.splice(Number(el.dataset.linha), 1);
    if (!estado.rascunho.linhas.length) delete estado.rascunho.desde;
    guardar();
    desenhar();
    $('#conteudo h1')?.focus();
    anunciar(`Tirada da proposta. Ficam ${plural(estado.rascunho.linhas.length, 'opção', 'opções')}.`);
  },
  'esvaziar-proposta': () => {
    estado.rascunho = { para: '', linhas: [] };
    guardar();
    desenhar();
    $('#conteudo h1')?.focus();
    avisar('A proposta ficou vazia.');
  },
  'copiar-proposta': (el) => copiarProposta(propostasVisiveis().find((p) => p.id === el.dataset.proposta)),
  imprimir: () => window.print(),
  'limpar-filtros': () => {
    estado.pesquisa.filtros = filtrosVazios();
    $('#resultados').innerHTML = valor(resultados());
    $('#resultados [data-acao-mudar="ordem"]')?.focus();
    anunciar(`Sem filtros: ${plural(gruposAtuais().length, 'hotel', 'hotéis')}.`);
  },
  'exportar-reservas': () => exportarReservas(),
  'modo-cliente': () => alternarModoCliente(),
  'aceitar-preco': () => {
    const p = estado.painel;
    estado.painel = { ...p, passo: 'dados', opcao: p.nova, confirmadoAgora: false };
    desenharPainel();
    painel.querySelector('[autofocus]')?.focus();
  },
  'pedir-cancelar': (el) => abrirPainel({ tipo: 'cancelar', titulo: `Cancelar a ${el.dataset.ref}`, ref: el.dataset.ref, passo: 'confirmar' }),
  'confirmar-cancelar': async (el) => {
    const r = estado.dados.reservas.find((x) => x.ref === el.dataset.ref);
    if (!r) return;
    estado.painel = { ...estado.painel, passo: 'a_cancelar' };
    desenharPainel();
    const nova = await cancelar(r, estado.papel === 'parceiro' ? 'parceiro' : 'agente', 'pedido_cliente', deps);
    trocarReserva(nova);
    estado.painel = { ...estado.painel, passo: 'feito' };
    desenharPainel();
    painel.querySelector('[autofocus]')?.focus();
    desenhar();
    avisar(`${nova.ref} cancelada.`);
  },
  consultar: async (el) => {
    const r = estado.dados.reservas.find((x) => x.ref === el.dataset.ref);
    if (!r) return;
    el.disabled = true;
    el.textContent = 'A perguntar…';
    const nova = await consultarPendente(r, 'agente', deps);
    trocarReserva(nova);
    desenhar();
    avisar(nova.estado === 'confirmada' ? `O hotel confirmou a ${nova.ref}.` : nova.estado === 'recusada' ? `O hotel recusou a ${nova.ref}.` : `O hotel ainda não respondeu à ${nova.ref}.`);
  },
  reenviar: (el) => {
    const r = estado.dados.reservas.find((x) => x.ref === el.dataset.ref);
    if (!r) return;
    trocarReserva(comEvento(r, evento(deps, 'agente', `Voucher ${r.voucher} reenviado para o contacto do processo.`)));
    desenhar();
    avisar(`Voucher ${r.voucher} reenviado.`);
  },
  'ver-troca': (el) => abrirPainel({ tipo: 'troca', titulo: 'Trocar de hotel', id: el.dataset.id, passo: 'rever' }),
  'aprovar-troca': async (el) => {
    const proposta = estado.dados.propostas.find((x) => x.id === el.dataset.id);
    const original = estado.dados.reservas.find((r) => r.ref === proposta?.reserva);
    if (!proposta || !original || proposta.estado !== 'por_decidir') return;
    estado.painel = { ...estado.painel, passo: 'a_trocar' };
    desenharPainel();
    const refNova = proximaReferencia(estado.dados.reservas.map((r) => r.ref), ano());
    const feito = await executarTroca(proposta, original, refNova, 'agente', deps);
    trocarReserva(feito.antiga);
    trocarReserva(feito.nova);
    mudarDados({ propostas: estado.dados.propostas.map((x) => (x.id === proposta.id ? feito.proposta : x)) });
    registarIA(
      'trocar_hotel',
      feito.proposta.estado === 'aprovada'
        ? `Trocou a ${original.ref} ${hotelCom(proposta.alternativa.hotel, 'para')} (${feito.nova.ref}), depois do OK de uma pessoa da equipa.`
        : `Tentou a troca de ${original.ref}, mas o hotel novo não confirmou. Ficou para uma pessoa.`,
      original.ref,
    );
    estado.painel = { ...estado.painel, passo: 'feito', nova: feito.nova.ref };
    desenharPainel();
    painel.querySelector('[autofocus]')?.focus();
    desenhar();
    avisar(feito.proposta.estado === 'aprovada' ? `Troca feita: ${feito.nova.ref} confirmada.` : 'A troca não foi feita.');
  },
  'rejeitar-troca': (el) => {
    const proposta = estado.dados.propostas.find((x) => x.id === el.dataset.id);
    if (!proposta) return;
    mudarDados({ propostas: estado.dados.propostas.map((x) => (x.id === proposta.id ? { ...x, estado: 'rejeitada' } : x)) });
    const original = estado.dados.reservas.find((r) => r.ref === proposta.reserva);
    if (original) trocarReserva(comEvento(original, evento(deps, 'agente', `Rejeitou a troca ${hotelCom(proposta.alternativa.hotel, 'para')} proposta pela IA.`)));
    fecharPainel();
    desenhar();
    avisar('Proposta rejeitada. A reserva fica para tratar à mão.');
  },
  'pedir-lancar': (el) => abrirPainel({ tipo: 'lancar', titulo: 'Lançar na Optigest', ids: el.dataset.ids.split(','), passo: 'confirmar' }),
  'confirmar-lancar': async () => {
    const p = estado.painel;
    estado.painel = { ...p, passo: 'a_lancar' };
    desenharPainel();
    const conc = conciliar(estado.dados.faturas, estado.dados.reservas).filter((c) => p.ids.includes(c.linha.id) && c.estado === 'bate_certo');
    const lancadas = { ...estado.dados.lancadas };
    for (const c of conc) {
      const lanc = await deps.optigest.lancarFatura(c.reserva.processo, c.linha);
      lancadas[c.linha.id] = lanc;
      trocarReserva(comEvento(estado.dados.reservas.find((r) => r.ref === c.reserva.ref), evento(deps, 'agente', `Fatura ${c.linha.numero} lançada na Optigest (${lanc}).`)));
    }
    mudarDados({ lancadas });
    estado.painel = { ...estado.painel, passo: 'feito' };
    desenharPainel();
    painel.querySelector('[autofocus]')?.focus();
    desenhar();
    avisar(`${plural(conc.length, 'fatura lançada', 'faturas lançadas')} na Optigest.`);
  },
  'filtro-reservas': (el) => {
    estado.reservas.filtro = el.dataset.valor;
    desenhar();
    $(`[data-acao="filtro-reservas"][data-valor="${el.dataset.valor}"]`)?.focus();
  },
  repor: () => abrirPainel({ tipo: 'repor', titulo: 'Repor a demonstração' }),
  'confirmar-repor': () => {
    estado.dados = estadoInicial(Date.now());
    estado.guiaFechado = false;
    estado.pesquisa = { ...estado.pesquisa, pistas: new Map(), resultado: null };
    guardar();
    fecharPainel();
    desenhar();
    avisar('Demonstração reposta.');
  },
};

document.addEventListener('click', (e) => {
  const alvo = e.target.closest('[data-acao]');
  if (!alvo || alvo.disabled) return;
  const f = ACOES[alvo.dataset.acao];
  if (!f) return;
  if (alvo.tagName !== 'A') e.preventDefault();
  f(alvo, e);
});

document.addEventListener('submit', (e) => {
  const form = e.target;
  if (form.id === 'form-pesquisa') {
    e.preventDefault();
    iniciarPesquisa(form);
  } else if (form.dataset.acaoForm === 'confirmar-reserva') {
    e.preventDefault();
    confirmarReserva(form);
  } else if (form.dataset.acaoForm === 'guardar-proposta') {
    e.preventDefault();
    guardarProposta(form);
  }
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'papel') {
    estado.papel = el.value;

    if (estado.rascunho.canal && estado.rascunho.canal !== canal()) estado.rascunho = { para: '', linhas: [] };
    guardar();
    desenharModoCliente();
    desenharMiniLigacoes();
    const inicial = `#/${areaInicial(estado.papel)}`;
    if (location.hash !== inicial) location.hash = inicial;
    else mudarDeEcra(false);
    anunciar(`A ver como ${PAPEIS[estado.papel].nome}.`);
    return;
  }
  if (el.matches('[data-filtro]')) {
    const f = estado.pesquisa.filtros;
    if (el.dataset.filtro === 'fornecedor') {
      f.fornecedores = el.checked ? [...f.fornecedores, el.value] : f.fornecedores.filter((x) => x !== el.value);
    } else if (el.dataset.filtro === 'estrela') {
      const n = Number(el.value);
      f.estrelas = el.checked ? [...f.estrelas, n] : f.estrelas.filter((x) => x !== n);
    } else {
      f[el.dataset.filtro] = el.checked;
    }
    redesenharResultados(el);
    return;
  }
  if (el.dataset.acaoMudar === 'ordem') {
    estado.pesquisa.ordem = el.value;
    redesenharResultados(el);
    return;
  }
  if (el.dataset.acaoMudar === 'zona' || el.dataset.acaoMudar === 'precoMax') {
    estado.pesquisa.filtros[el.dataset.acaoMudar] = el.dataset.acaoMudar === 'zona' ? el.value : Number(el.value);
    redesenharResultados(el);
    return;
  }
  if (el.form?.id === 'form-pesquisa' && el.name === 'criancas') {

    const lido = lerFormulario(el.form);
    const anterior = estado.pesquisa.criterios;
    const comDestino = lido.destino ? lido : { ...lido, destino: anterior.destino };
    estado.pesquisa.criterios = comDestino.entrada ? comDestino : { ...comDestino, entrada: anterior.entrada, saida: anterior.saida };
    estado.pesquisa.lugar = String(new FormData(el.form).get('lugar') ?? '');
    const nome = el.name;
    $('#conteudo').innerHTML = valor(vistaPesquisa());
    $(`#form-pesquisa [name="${nome}"]`)?.focus();
  }
});

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.acaoMudar === 'comissao') {
    const v = Number(el.value);
    if (Number.isFinite(v) && v >= 0 && v <= 40) {
      estado.pesquisa.comissao = v;
      clearTimeout(el.espera);
      el.espera = setTimeout(() => redesenharResultados(el), 250);
    }
  }
  if (el.dataset.acaoMudar === 'nome') {
    estado.pesquisa.filtros.nome = el.value;
    clearTimeout(el.espera);
    el.espera = setTimeout(() => {
      const pos = el.selectionStart;
      redesenharResultados(el);
      $('#resultados [data-acao-mudar="nome"]')?.setSelectionRange(pos, pos);
    }, 250);
  }
  if (el.dataset.acaoMudar === 'para') {
    estado.rascunho.para = el.value.slice(0, 60);
    guardar();
    const alvo = $('#previsao-para');
    if (alvo) alvo.textContent = el.value.trim() ? ` para ${el.value.trim()}` : '';
  }
  if (el.dataset.acaoMudar === 'procura') {
    estado.reservas.procura = el.value;
    clearTimeout(el.espera);
    el.espera = setTimeout(() => {
      const pos = el.selectionStart;
      desenhar();
      const novo = $('[data-acao-mudar="procura"]');
      novo?.focus();
      novo?.setSelectionRange(pos, pos);
    }, 200);
  }
});

function redesenharResultados(origem) {
  const chave = origem.dataset.filtro ? `[data-filtro="${origem.dataset.filtro}"]${origem.value && ['fornecedor', 'estrela'].includes(origem.dataset.filtro) ? `[value="${origem.value}"]` : ''}` : `[data-acao-mudar="${origem.dataset.acaoMudar}"]`;
  $('#resultados').innerHTML = valor(resultados());
  $(`#resultados ${chave}`)?.focus();
  anunciar(`${plural(gruposAtuais().length, 'hotel', 'hotéis')}.`);
}

const VISTAS = {
  hoje: vistaHoje,
  pesquisa: vistaPesquisa,
  propostas: vistaPropostas,
  reservas: (param) => (param ? vistaReserva(param) : vistaReservas()),
  faturas: vistaFaturas,
  ligacoes: vistaLigacoes,
  autonomia: vistaAutonomia,
};

function desenhar() {
  const r = lerRota();
  estado.rota = r;
  desenharNav(r.area);
  main.innerHTML = valor(VISTAS[r.area](r.param));
  document.title = `${MARCA.nome}: ${r.param ?? NOME_AREA[r.area]}`;
}

function mudarDeEcra(focar = true) {
  const fazer = () => {
    desenhar();
    window.scrollTo(0, 0);
    if (focar) $('#conteudo h1')?.focus({ preventScroll: true });
  };
  if (!reduzir.matches && document.startViewTransition) document.startViewTransition(fazer);
  else fazer();
  $('#menu-mais')?.hidePopover?.();
}

window.addEventListener('hashchange', () => mudarDeEcra());

function desenharModoCliente() {
  const b = $('#modo-cliente');

  if (!b.querySelector('svg')) b.insertAdjacentHTML('afterbegin', valor(icone('olho', 'icone mini')));
  b.hidden = estado.papel === 'tecnica';
  b.setAttribute('aria-pressed', String(emModoCliente()));
  $('#faixa-cliente').hidden = !emModoCliente();
  document.documentElement.toggleAttribute('data-modo-cliente', emModoCliente());
}

function alternarModoCliente() {
  if (estado.papel === 'tecnica') return;
  estado.modoCliente = !estado.modoCliente;
  guardar();
  desenharModoCliente();
  desenharMiniLigacoes();
  if (emModoCliente() && !AREAS_CLIENTE.includes(estado.rota.area)) location.hash = '#/pesquisa';
  else desenhar();
  if (document.activeElement === document.body) $('#modo-cliente').focus();
  anunciar(emModoCliente() ? 'Ecrã do cliente: sem custos, margens nem fornecedores.' : 'Ecrã do cliente desligado.');
}

document.addEventListener('keydown', (e) => {
  if (e.key !== 'R' || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  e.preventDefault();
  alternarModoCliente();
});

desenharPapel();
desenharModoCliente();
desenharMiniLigacoes();
desenhar();
document.documentElement.dataset.pronto = '';
