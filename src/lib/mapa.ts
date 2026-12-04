/**
 * O mapa do Início (decisão de 03 e 04/12/2026): OpenStreetMap pelo OpenFreeMap, sem chave e com
 * uso comercial permitido. Nunca `tile.openstreetmap.org`: a política dele proíbe uso de app.
 */

/** Estilo vetorial padrão, claro. Trocável por `EXPO_PUBLIC_MAPA_ESTILO_URL` (extra.mapaEstiloUrl). */
export const ESTILO_PADRAO_CLARO = 'https://tiles.openfreemap.org/styles/liberty';

/** O mesmo provedor no tema escuro. Trocável por `EXPO_PUBLIC_MAPA_ESTILO_ESCURO_URL`. */
export const ESTILO_PADRAO_ESCURO = 'https://tiles.openfreemap.org/styles/dark';

/** Atribuição exigida pela licença dos dados (ODbL) e do OpenMapTiles: sempre visível no mapa. */
export const ATRIBUICAO_DO_MAPA = '© OpenMapTiles © colaboradores do OpenStreetMap';

export interface EstilosDoMapa {
  readonly claro: string;
  readonly escuro: string;
}

const HOST_PROIBIDO = 'tile.openstreetmap.org';

/** O endereço lido como URL, ou null quando não é um (o `new URL` recusa). */
function comoUrl(valor: string): URL | null {
  try {
    return new URL(valor);
  } catch {
    return null;
  }
}

/**
 * Só HTTPS, sem usuário nem senha na URL e nunca os tiles do próprio OpenStreetMap
 * (`tile.openstreetmap.org` e os subdomínios dele); fora disso, o padrão.
 */
export function urlValida(valor: unknown, padrao: string): string {
  if (typeof valor !== 'string') return padrao;
  const limpa = valor.trim();
  const url = comoUrl(limpa);
  if (url === null || url.protocol !== 'https:' || url.username !== '' || url.password !== '') {
    return padrao;
  }
  // O hostname vem em minúsculas; o ponto final ("tile.openstreetmap.org.") é o mesmo host.
  const host = url.hostname.replace(/\.$/, '');
  if (host === HOST_PROIBIDO || host.endsWith(`.${HOST_PROIBIDO}`)) return padrao;
  return limpa;
}

/** Os estilos gravados pelo `app.config.js` em `extra`; ausentes ou inválidos, os do OpenFreeMap. */
export function estilosDoMapa(extra: unknown): EstilosDoMapa {
  if (typeof extra !== 'object' || extra === null) {
    return { claro: ESTILO_PADRAO_CLARO, escuro: ESTILO_PADRAO_ESCURO };
  }
  return {
    claro: urlValida('mapaEstiloUrl' in extra ? extra.mapaEstiloUrl : undefined, ESTILO_PADRAO_CLARO),
    escuro: urlValida(
      'mapaEstiloEscuroUrl' in extra ? extra.mapaEstiloEscuroUrl : undefined,
      ESTILO_PADRAO_ESCURO,
    ),
  };
}
