/**
 * Diferença entre o relógio do servidor e o do celular. Os prazos (oferta) vêm em hora do servidor:
 * com o relógio do celular adiantado, a oferta abria já expirada e o motoboy nunca conseguia aceitar.
 */
let diferencaMs = 0;

/** Abaixo disso a diferença é ruído (o header `Date` tem resolução de 1 s). */
const TOLERANCIA_MS = 3_000;
/** Com ida e volta mais longa, o meio dela erra demais (sinal fraco): a amostra é ignorada. */
const IDA_E_VOLTA_MAXIMA_MS = 2 * TOLERANCIA_MS;

/**
 * Diferença (servidor − celular) a partir do header `Date` de uma resposta, medida no meio da ida e
 * volta. `null` se o header falta, é inválido ou a ida e volta demorou demais para confiar.
 */
export function diferencaDoRelogio(
  dataDoServidor: string | null,
  saidaEm: number,
  chegadaEm: number,
): number | null {
  if (dataDoServidor === null || chegadaEm - saidaEm > IDA_E_VOLTA_MAXIMA_MS) return null;
  const servidor = Date.parse(dataDoServidor);
  if (Number.isNaN(servidor)) return null;
  const diferenca = servidor - (saidaEm + chegadaEm) / 2;
  return Math.abs(diferenca) < TOLERANCIA_MS ? 0 : Math.round(diferenca);
}

export function acertarRelogio(dataDoServidor: string | null, saidaEm: number, chegadaEm: number): void {
  const diferenca = diferencaDoRelogio(dataDoServidor, saidaEm, chegadaEm);
  if (diferenca !== null) diferencaMs = diferenca;
}

/** "Agora" na hora do servidor, para comparar com prazos que vêm da API. */
export function agoraNoServidor(): number {
  return Date.now() + diferencaMs;
}
