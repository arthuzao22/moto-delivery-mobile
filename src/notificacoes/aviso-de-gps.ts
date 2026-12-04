/** O push que a API manda quando não recebe posição há 5 min com a rota em andamento. */
export const PUSH_GPS_PARADO = 'rota.gps_parado';

/** Os dados do push (`content.data`) são do aviso de GPS parado. */
export function ehAvisoDeGpsParado(dados: Record<string, unknown> | null | undefined): boolean {
  return dados?.tipo === PUSH_GPS_PARADO;
}
