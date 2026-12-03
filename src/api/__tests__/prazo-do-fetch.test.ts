import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { comPrazoDeRede, PrazoEsgotado } from '../prazo-do-fetch';

const URL_DA_API = 'https://api.exemplo.test/app/inicio';

/** Um fetch que só responde quando o sinal é cancelado (aí rejeita, como o fetch de verdade). */
function fetchPendurado(): { buscar: (requisicao: Request) => Promise<Response>; sinais: AbortSignal[] } {
  const sinais: AbortSignal[] = [];
  const buscar = async (requisicao: Request): Promise<Response> => {
    sinais.push(requisicao.signal);
    return new Promise<Response>((_resolver, rejeitar) => {
      requisicao.signal.addEventListener('abort', () => rejeitar(new Error('abortado')));
    });
  };
  return { buscar, sinais };
}

describe('comPrazoDeRede', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('devolve a resposta quando ela chega dentro do prazo', async () => {
    const buscar = comPrazoDeRede(async () => new Response('{}', { status: 200 }), 1000);
    const resposta = await buscar(new Request(URL_DA_API));
    expect(resposta.status).toBe(200);
  });

  it('estourado o prazo, cancela a chamada e lança PrazoEsgotado', async () => {
    const { buscar, sinais } = fetchPendurado();
    const chamada = comPrazoDeRede(buscar, 1000)(new Request(URL_DA_API));
    const verificacao = expect(chamada).rejects.toBeInstanceOf(PrazoEsgotado);
    await vi.advanceTimersByTimeAsync(1000);
    await verificacao;
    expect(sinais[0]?.aborted).toBe(true);
  });

  it('o cancelamento de quem chamou chega ao fetch', async () => {
    const { buscar, sinais } = fetchPendurado();
    const controle = new AbortController();
    const chamada = comPrazoDeRede(buscar, 60_000)(new Request(URL_DA_API, { signal: controle.signal }));
    const verificacao = expect(chamada).rejects.toThrow('abortado');
    controle.abort();
    await verificacao;
    expect(sinais[0]?.aborted).toBe(true);
  });
});
