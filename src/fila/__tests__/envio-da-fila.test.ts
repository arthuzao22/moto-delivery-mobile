import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AcaoNaFila } from '../regras';

/**
 * O envio real da fila (`envio-da-fila.ts`) com o armazém em memória e a API simulada por caminho:
 * a entrega confirmada no painel sai sem alarme e sem derrubar as outras paradas.
 */
interface Memoria {
  acoes: AcaoNaFila[];
  proximoId: number;
}
interface Rede {
  enviados: string[];
  chaves: (string | null)[];
  resposta: (caminho: string) => { status: number; corpo: unknown };
}
const memoria = vi.hoisted((): Memoria => ({ acoes: [], proximoId: 1 }));
const rede = vi.hoisted((): Rede => ({
  enviados: [],
  chaves: [],
  resposta: () => ({ status: 200, corpo: {} }),
}));

vi.mock('../armazem-da-fila', () => ({
  guardar: async (acao: Omit<AcaoNaFila, 'id'>) => {
    const id = memoria.proximoId++;
    memoria.acoes.push({ ...acao, id });
    return id;
  },
  pendentes: async () => [...memoria.acoes].sort((a, b) => a.id - b.id),
  remover: async (ids: readonly number[]) => {
    memoria.acoes = memoria.acoes.filter((acao) => !ids.includes(acao.id));
  },
}));
vi.mock('@/sessao/armazem', () => ({ lerTokens: async () => null }));
vi.mock('@/api/cliente', () => ({
  BASE_DA_API: 'http://api.local',
  VERSAO_DO_APP: '1.0.0',
  fetchDaApi: async (requisicao: Request) => {
    const caminho = new URL(requisicao.url).pathname;
    rede.enviados.push(caminho);
    rede.chaves.push(requisicao.headers.get('Idempotency-Key'));
    const { status, corpo } = rede.resposta(caminho);
    return new Response(JSON.stringify(corpo), { status });
  },
}));

const { dispensarConfirmadas, dispensarConflito, enfileirar, enviarFila, lerEstado } =
  await import('../envio-da-fila');

const naEntrega = (entregaId: string, passo: string, grupo = 'rota'): Omit<AcaoNaFila, 'id'> => ({
  chave: `${entregaId}-${passo}`,
  caminho: `/app/entregas/${entregaId}/${passo}`,
  corpo: '{}',
  grupo,
  descricao: passo,
});

function guardarSemEnviar(acoes: Omit<AcaoNaFila, 'id'>[]): void {
  for (const acao of acoes) memoria.acoes.push({ ...acao, id: memoria.proximoId++ });
}

const confirmadaNoPainel = (entregaId: string, divergente: boolean) => ({
  status: 409,
  corpo: {
    erro: { codigo: 'entrega_confirmada_no_painel', mensagem: 'x', detalhes: { entregaId, divergente } },
  },
});

describe('envio da fila: entrega confirmada no painel', () => {
  beforeEach(() => {
    memoria.acoes = [];
    rede.enviados = [];
    rede.resposta = () => ({ status: 200, corpo: {} });
    dispensarConflito();
    dispensarConfirmadas();
  });

  it('tira só as ações da entrega confirmada; o pagamento dela e as outras paradas são enviados', async () => {
    guardarSemEnviar([
      naEntrega('a', 'cheguei'),
      naEntrega('a', 'contato', 'contato'),
      naEntrega('a', 'recebimentos'),
      naEntrega('b', 'cheguei'),
      naEntrega('a', 'entregar'),
      naEntrega('b', 'entregar'),
    ]);
    rede.resposta = (caminho) =>
      caminho.includes('/entregas/a/') ? confirmadaNoPainel('a', true) : { status: 200, corpo: {} };

    await enviarFila();

    expect(rede.enviados).toEqual([
      '/app/entregas/a/cheguei',
      '/app/entregas/a/recebimentos',
      '/app/entregas/b/cheguei',
      '/app/entregas/b/entregar',
    ]);
    expect(memoria.acoes).toEqual([]);
    expect(lerEstado().conflito).toBeNull();
    expect(lerEstado().confirmadas).toEqual([{ entregaId: 'a', divergente: true }]);
  });

  it('o pagamento guardado chega à API depois do 409 do cheguei, e a divergência dele vira o aviso', async () => {
    guardarSemEnviar([
      naEntrega('a', 'cheguei'),
      naEntrega('a', 'recebimentos'),
      naEntrega('a', 'entregar'),
      naEntrega('a', 'recebimentos/corrigir'),
    ]);
    rede.resposta = (caminho) =>
      confirmadaNoPainel('a', caminho.endsWith('/recebimentos') || caminho.endsWith('/corrigir'));

    await enviarFila();

    expect(rede.enviados).toEqual([
      '/app/entregas/a/cheguei',
      '/app/entregas/a/recebimentos',
      '/app/entregas/a/recebimentos/corrigir',
    ]);
    expect(memoria.acoes).toEqual([]);
    expect(lerEstado().conflito).toBeNull();
    expect(lerEstado().confirmadas).toEqual([{ entregaId: 'a', divergente: true }]);
  });

  it('sem divergência, a entrega fica no aviso sem a central conferir', async () => {
    guardarSemEnviar([naEntrega('a', 'cheguei'), naEntrega('a', 'recebimentos'), naEntrega('a', 'entregar')]);
    rede.resposta = () => confirmadaNoPainel('a', false);

    await enviarFila();

    expect(rede.enviados).toEqual(['/app/entregas/a/cheguei', '/app/entregas/a/recebimentos']);
    expect(lerEstado().confirmadas).toEqual([{ entregaId: 'a', divergente: false }]);
  });

  it('um conflito comum continua derrubando as ações seguintes do grupo', async () => {
    guardarSemEnviar([naEntrega('a', 'cheguei'), naEntrega('b', 'cheguei')]);
    rede.resposta = () => ({ status: 409, corpo: { erro: { codigo: 'transicao_invalida', mensagem: 'x' } } });

    await enviarFila();

    expect(rede.enviados).toEqual(['/app/entregas/a/cheguei']);
    expect(lerEstado().conflito).not.toBeNull();
    expect(lerEstado().confirmadas).toEqual([]);
  });

  it('com sinal, a ação direta volta "ja_resolvida" em vez de erro', async () => {
    rede.resposta = () => confirmadaNoPainel('a', false);

    await expect(enfileirar(naEntrega('a', 'entregar'))).resolves.toBe('ja_resolvida');
    expect(lerEstado().conflito).toBeNull();
    expect(lerEstado().confirmadas).toEqual([{ entregaId: 'a', divergente: false }]);
  });
});

describe('envio da fila: tentativa anterior ainda em andamento', () => {
  const emAndamento = { status: 409, corpo: { erro: { codigo: 'requisicao_em_andamento', mensagem: 'x' } } };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    memoria.acoes = [];
    rede.enviados = [];
    rede.chaves = [];
    rede.resposta = () => emAndamento;
    dispensarConflito();
    dispensarConfirmadas();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('a ação fica na fila, sem conflito, e repete com a mesma chave até a API responder', async () => {
    await expect(enfileirar(naEntrega('a', 'entregar'))).resolves.toBe('pendente');
    guardarSemEnviar([naEntrega('b', 'cheguei')]);
    expect(lerEstado().conflito).toBeNull();

    rede.resposta = () => ({ status: 200, corpo: {} });
    await enviarFila();

    expect(rede.chaves).toEqual(['a-entregar', 'a-entregar', 'b-cheguei']);
    expect(memoria.acoes).toEqual([]);
    expect(lerEstado().conflito).toBeNull();
  });

  it('presa além do limite (a API caiu no meio), vira conflito e libera as ações dos outros grupos', async () => {
    guardarSemEnviar([naEntrega('a', 'entregar'), naEntrega('b', 'contato', 'contato')]);
    rede.resposta = (caminho) => (caminho.includes('/a/') ? emAndamento : { status: 200, corpo: {} });

    await enviarFila();
    expect(memoria.acoes).toHaveLength(2);

    vi.setSystemTime(Date.now() + 180_000);
    await enviarFila();

    expect(memoria.acoes).toEqual([]);
    expect(rede.enviados.at(-1)).toBe('/app/entregas/b/contato');
    expect(lerEstado().conflito?.descricao).toBe('entregar');
  });
});
