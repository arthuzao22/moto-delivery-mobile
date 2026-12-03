import { comPrazo } from '@/fila/ordem-de-envio';

/**
 * Quanto uma chamada à API pode levar. O fetch do React Native não tem prazo próprio (no Android o
 * OkHttp vem com timeout 0, ou seja, infinito): com sinal fraco a chamada ficava pendurada e a tela
 * presa em "Enviando…", e a fila e a renovação do token paravam atrás dela.
 */
export const PRAZO_DA_REQUISICAO_MS = 20_000;

/** A chamada passou do prazo: quem chama trata como sem conexão (o fetch também lança assim). */
export class PrazoEsgotado extends TypeError {
  constructor() {
    super('A chamada à API passou do prazo.');
    this.name = 'PrazoEsgotado';
  }
}

/**
 * Envolve um fetch com prazo: estourou, cancela a chamada e lança `PrazoEsgotado`. Um cancelamento
 * de quem chamou (o `signal` da requisição) continua valendo.
 */
export function comPrazoDeRede(
  buscar: (requisicao: Request) => Promise<Response>,
  prazoMs = PRAZO_DA_REQUISICAO_MS,
): (requisicao: Request) => Promise<Response> {
  return async (requisicao) => {
    const controle = new AbortController();
    const original: AbortSignal | undefined = requisicao.signal;
    const repassar = (): void => controle.abort();
    if (original?.aborted === true) controle.abort();
    else original?.addEventListener('abort', repassar);
    const resposta = await comPrazo<Response | null>(
      buscar(new Request(requisicao, { signal: controle.signal })),
      prazoMs,
      null,
    ).finally(() => original?.removeEventListener('abort', repassar));
    if (resposta !== null) return resposta;
    controle.abort();
    throw new PrazoEsgotado();
  };
}
