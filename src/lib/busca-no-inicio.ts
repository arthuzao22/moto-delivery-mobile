/**
 * Telas que abrem um item do /app/inicio pelo id (a oferta, a parada do pagamento). O id chega
 * antes dos dados: a oferta nova vem pelo socket ou pelo push, e o Início em cache ainda é o de
 * antes. Só uma resposta pedida depois que a tela abriu diz que o item não existe.
 */

/** O que a tela sabe da consulta do Início, em números (os instantes vêm do TanStack Query). */
export interface RetratoDaConsulta {
  /** O item está nos dados em cache. */
  readonly achou: boolean;
  /** Quando os dados em cache chegaram (0 = nunca). */
  readonly dadosEm: number;
  /** Quando a última busca falhou (0 = nunca). */
  readonly erroEm: number;
  /**
   * Falhas da busca atual (`failureCount`): zera quando uma busca começa ou dá certo, mas não com
   * a gravação à mão no cache (`setQueryData` da fila offline). Distingue "a busca falhou" de
   * "a busca falhou e depois alguém gravou o cache".
   */
  readonly falhas: number;
  /** `fetchStatus` do TanStack Query: `paused` é a busca parada por falta de rede. */
  readonly rede: 'fetching' | 'paused' | 'idle';
}

export type CausaDaFalha = 'sem_sinal' | 'erro' | 'demora';

export type SituacaoDaBusca =
  | { readonly situacao: 'encontrado' }
  | { readonly situacao: 'buscando' }
  | { readonly situacao: 'nao_encontrado' }
  | { readonly situacao: 'falhou'; readonly causa: CausaDaFalha };

/**
 * `desde` é o instante em que a tela pediu a busca (ao abrir ou no "Tentar de novo"); o que veio
 * antes dele não vale para dizer "não existe" nem "falhou". Só a consulta parada decide: a fila
 * offline grava o cache à mão (o `dataUpdatedAt` avança) sem encerrar a busca que está no ar.
 * `prazoEsgotado`: o fetch do React Native não tem timeout próprio, então a tela desiste de
 * esperar e oferece tentar de novo.
 */
export function situacaoDaBusca(
  consulta: RetratoDaConsulta,
  desde: number,
  prazoEsgotado: boolean,
): SituacaoDaBusca {
  if (consulta.achou) return { situacao: 'encontrado' };
  if (consulta.rede === 'paused') return { situacao: 'falhou', causa: 'sem_sinal' };
  const demorou: SituacaoDaBusca = prazoEsgotado
    ? { situacao: 'falhou', causa: 'demora' }
    : { situacao: 'buscando' };
  if (consulta.rede === 'fetching') return demorou;
  if (consulta.erroEm >= desde && consulta.falhas > 0) return { situacao: 'falhou', causa: 'erro' };
  if (consulta.dadosEm >= desde) return { situacao: 'nao_encontrado' };
  return demorou;
}

/** Sem o item e sem dados pedidos depois de `desde`: a tela busca o Início (uma vez por pedido). */
export function precisaBuscar(consulta: RetratoDaConsulta, desde: number): boolean {
  return !consulta.achou && consulta.dadosEm < desde;
}
