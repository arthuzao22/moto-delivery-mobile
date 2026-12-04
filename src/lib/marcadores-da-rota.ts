import { linhasDoResumo } from './resumo-da-rota';

export interface Coordenada {
  readonly lat: number;
  readonly lng: number;
}

/** O mínimo de uma parada do `/app/inicio` para pôr no mapa (os nomes são os do contrato). */
export interface ParadaNoMapa {
  readonly entregaId: string;
  readonly status: string;
  readonly ordem: number | null;
  readonly cliente: string;
  readonly coordenadaColeta: Coordenada | null;
  readonly coordenadaDestino: Coordenada | null;
}

export type MarcadorDaRota =
  | { readonly tipo: 'coleta'; readonly id: string; readonly coordenada: Coordenada }
  | {
      readonly tipo: 'parada';
      readonly id: string;
      readonly coordenada: Coordenada;
      readonly entregaId: string;
      readonly numero: number;
      readonly cliente: string;
      readonly status: string;
      readonly daVez: boolean;
      readonly feita: boolean;
    };

/** [oeste, sul, leste, norte]: a ordem que o MapLibre espera em `fitBounds`. */
export type Limites = readonly [oeste: number, sul: number, leste: number, norte: number];

export type Enquadramento =
  | { readonly tipo: 'centro'; readonly centro: readonly [lng: number, lat: number] }
  | { readonly tipo: 'limites'; readonly limites: Limites };

/** Abaixo disso (em graus, uns 50 m) os pontos são um só lugar: centraliza em vez de enquadrar. */
const MESMO_LUGAR = 0.0005;

export function coordenadaValida(valor: Coordenada | null | undefined): valor is Coordenada {
  if (valor === null || valor === undefined) return false;
  const { lat, lng } = valor;
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

function chaveDa(coordenada: Coordenada): string {
  return `${coordenada.lat.toFixed(6)},${coordenada.lng.toFixed(6)}`;
}

/**
 * Os marcadores da rota: a coleta (uma por restaurante, sem repetir) e as paradas numeradas como no
 * resumo, com o status e a da vez marcada. Coordenada ausente ou inválida fica de fora; a parada
 * cancelada antes da coleta (sem número) também.
 */
export function marcadoresDaRota(paradas: readonly ParadaNoMapa[]): MarcadorDaRota[] {
  const linhas = linhasDoResumo(paradas);
  const coletas = new Map<string, MarcadorDaRota>();
  for (const { parada } of linhas) {
    const coordenada = parada.coordenadaColeta;
    if (!coordenadaValida(coordenada)) continue;
    const chave = chaveDa(coordenada);
    if (!coletas.has(chave)) coletas.set(chave, { tipo: 'coleta', id: `coleta-${chave}`, coordenada });
  }
  const destinos: MarcadorDaRota[] = [];
  for (const { parada, numero, daVez, feita } of linhas) {
    const coordenada = parada.coordenadaDestino;
    if (numero === null || !coordenadaValida(coordenada)) continue;
    destinos.push({
      tipo: 'parada',
      id: `parada-${parada.entregaId}`,
      coordenada,
      entregaId: parada.entregaId,
      numero,
      cliente: parada.cliente,
      status: parada.status,
      daVez,
      feita,
    });
  }
  return [...coletas.values(), ...destinos];
}

/**
 * Como a câmera enquadra os pontos (posição do aparelho e marcadores): nenhum, nada a fazer; um só
 * lugar, centraliza; senão, os limites que cobrem todos.
 */
export function enquadramento(pontos: readonly (Coordenada | null | undefined)[]): Enquadramento | null {
  const validos = pontos.filter(coordenadaValida);
  const primeiro = validos[0];
  if (primeiro === undefined) return null;
  let oeste = primeiro.lng;
  let leste = primeiro.lng;
  let sul = primeiro.lat;
  let norte = primeiro.lat;
  for (const { lat, lng } of validos) {
    oeste = Math.min(oeste, lng);
    leste = Math.max(leste, lng);
    sul = Math.min(sul, lat);
    norte = Math.max(norte, lat);
  }
  if (leste - oeste < MESMO_LUGAR && norte - sul < MESMO_LUGAR) {
    return { tipo: 'centro', centro: [(oeste + leste) / 2, (sul + norte) / 2] };
  }
  return { tipo: 'limites', limites: [oeste, sul, leste, norte] };
}

/** Muda só quando os pontos mudam de verdade: a câmera reenquadra nessa hora, não a cada render. */
export function assinaturaDosPontos(pontos: readonly Coordenada[]): string {
  return pontos.map(chaveDa).join('|');
}
