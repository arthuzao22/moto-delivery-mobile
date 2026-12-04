/**
 * Por que o app quer religar o GPS: abriu (a tela montou), voltou do segundo plano ou a API avisou
 * que o GPS parou (push `rota.gps_parado`: 5 min sem posição com a rota em andamento).
 */
export type Momento = 'abertura' | 'volta' | 'aviso';

export interface EstadoDoGps {
  /** A tarefa de GPS está registrada no sistema. */
  readonly ligado: boolean;
  /** Este processo já passou as opções atuais ao GPS (ao abrir o turno ou ao religar). */
  readonly opcoesAplicadas: boolean;
}

/**
 * Religar refaz o pedido de posição, então só quando vale a pena, uma vez por processo:
 * - ao abrir o app com o turno aberto e o GPS desligado (o sistema o encerrou): liga do zero;
 * - com o GPS ligado e as opções ainda não aplicadas neste processo: reaplica (opções novas de uma
 *   atualização; no Android, sobe de novo o serviço em primeiro plano se o sistema o encerrou);
 * - na volta do segundo plano, nunca liga do zero: o turno pode ter acabado nesse meio-tempo;
 * - no aviso da API, sempre: o servidor não recebe posição, então o GPS que parece ligado parou
 *   (Android que derrubou o serviço, iOS que suspendeu). Só é pedido com o turno aberto.
 */
export function deveReligar(momento: Momento, gps: EstadoDoGps): boolean {
  if (momento === 'aviso') return true;
  if (gps.opcoesAplicadas) return false;
  return gps.ligado || momento === 'abertura';
}
