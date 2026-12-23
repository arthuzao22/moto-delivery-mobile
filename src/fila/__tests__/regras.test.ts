import { describe, expect, it } from 'vitest';
import type { Inicio } from '@/api/turno';
import { avancar } from '../avanco-otimista';
import {
  confirmacaoDoCorpo,
  daMesmaEntrega,
  dependentes,
  descricaoDoConflito,
  desfechoDo,
  ehRegistroDePagamento,
  entregaDoCaminho,
  esperaDaTentativa,
  tentativaAbandonada,
  type AcaoNaFila,
} from '../regras';

type Parada = NonNullable<Inicio['rotaAtiva']>['paradas'][number];

const acao = (id: number, grupo: string): AcaoNaFila => ({
  id,
  chave: `k${id}`,
  caminho: '/app/x',
  corpo: '{}',
  grupo,
  descricao: 'x',
});

function parada(entregaId: string, status: string, ordem: number, aReceber = false): Parada {
  return {
    entregaId,
    codigo: `E-${entregaId}`,
    status,
    ordem,
    cliente: 'Cliente',
    destino: 'Rua A',
    coordenadaColeta: null,
    coordenadaDestino: null,
    telefone: null,
    coleta: { endereco: 'Restaurante', instrucoes: null },
    complemento: null,
    referencia: null,
    observacoes: null,
    pagamento: {
      forma: aReceber ? 'dinheiro' : 'pago_online',
      valorACobrar: aReceber ? '10.00' : '0.00',
      trocoPara: null,
      trocoNecessario: null,
      maquininhaDe: null,
      recebimentoStatus: aReceber ? 'a_receber' : 'nao_se_aplica',
    },
    comprovante: { exigido: 'nenhum', tipo: null, pendente: false },
    ausencia: null,
    confirmadaNoPainel: false,
    integracao: null,
    acoesPermitidas: [],
  };
}

function inicio(
  paradas: Parada[],
  status: NonNullable<Inicio['rotaAtiva']>['status'] = 'em_entrega',
): Inicio {
  return {
    turno: {
      id: 't',
      motoboyId: 'm',
      status: 'aberto',
      abertoEm: '2026-11-22T10:00:00.000Z',
      encerradoEm: null,
      caixaStatus: 'aberto',
      competencia: '2026-11-22',
      disponibilidade: 'ocupado',
    },
    ofertas: [],
    rotaAtiva: {
      id: 'r',
      codigo: 'R-1',
      status,
      motoboyId: 'm',
      modoOferta: 'manual',
      motivoCancelamento: null,
      exigeCodigoColeta: false,
      gpsParadoDesde: null,
      criadoEm: '2026-11-22T10:00:00.000Z',
      acoesPermitidas: [],
      paradas,
    },
  };
}

const daParada = (dados: Inicio, id: string): Parada | undefined =>
  dados.rotaAtiva?.paradas.find((item) => item.entregaId === id);

describe('desfecho de cada envio', () => {
  it('2xx sai da fila; sem rede, 401, 429 e 5xx tentam depois; 4xx é conflito', () => {
    expect(desfechoDo(200)).toBe('concluida');
    expect(desfechoDo(201)).toBe('concluida');
    expect([null, 401, 429, 500, 503].map(desfechoDo)).toEqual(Array(5).fill('tentar_depois'));
    expect([400, 403, 404, 409, 422].map(desfechoDo)).toEqual(Array(5).fill('conflito'));
  });

  it('um conflito derruba só as ações seguintes da mesma rota', () => {
    const fila = [acao(1, 'r1'), acao(2, 'r1'), acao(3, 'turno'), acao(4, 'r1')];
    expect(dependentes(fila, acao(2, 'r1')).map((item) => item.id)).toEqual([4]);
  });
});

describe('avanço otimista sem sinal', () => {
  it('cheguei na porta com dinheiro a receber pede o pagamento antes de entregar', () => {
    const depois = avancar(inicio([parada('a', 'a_caminho', 1, true)]), { tipo: 'cheguei', entregaId: 'a' });
    expect(daParada(depois, 'a')?.status).toBe('no_local_entrega');
    expect(daParada(depois, 'a')?.acoesPermitidas).toContain('recebimentos');
    expect(daParada(depois, 'a')?.acoesPermitidas).not.toContain('entregar');
    const paga = avancar(depois, { tipo: 'recebimento', entregaId: 'a' });
    expect(daParada(paga, 'a')?.acoesPermitidas).toContain('entregar');
    expect(daParada(paga, 'a')?.acoesPermitidas).toContain('corrigir_recebimento');
    expect(daParada(paga, 'a')?.acoesPermitidas).not.toContain('recebimentos');
  });

  it('pago online não oferece correção de pagamento na porta', () => {
    const depois = avancar(inicio([parada('a', 'a_caminho', 1)]), { tipo: 'cheguei', entregaId: 'a' });
    expect(daParada(depois, 'a')?.acoesPermitidas).not.toContain('corrigir_recebimento');
  });

  it('entregar tira a correção junto com as outras ações da parada', () => {
    const paga = avancar(
      avancar(inicio([parada('a', 'a_caminho', 1, true)]), { tipo: 'cheguei', entregaId: 'a' }),
      { tipo: 'recebimento', entregaId: 'a' },
    );
    const entregue = avancar(paga, { tipo: 'entregar', entregaId: 'a' });
    expect(daParada(entregue, 'a')?.acoesPermitidas).toEqual([]);
  });

  it('entregar passa para a próxima parada coletada, pela ordem', () => {
    const dados = inicio([
      parada('a', 'no_local_entrega', 1),
      parada('c', 'coletada', 3),
      parada('b', 'coletada', 2),
    ]);
    const depois = avancar(dados, { tipo: 'entregar', entregaId: 'a' });
    expect(daParada(depois, 'a')?.status).toBe('entregue');
    expect(daParada(depois, 'b')?.status).toBe('a_caminho');
    expect(daParada(depois, 'c')?.status).toBe('coletada');
  });

  it('coletar deixa de fora o que não veio e começa pela primeira', () => {
    const dados = inicio([parada('a', 'no_local_coleta', 1), parada('b', 'no_local_coleta', 2)], 'em_coleta');
    const depois = avancar(dados, { tipo: 'coletar', entregaIds: ['b'] });
    expect(depois.rotaAtiva?.status).toBe('em_entrega');
    expect(depois.rotaAtiva?.paradas.map((item) => [item.entregaId, item.status])).toEqual([
      ['b', 'a_caminho'],
    ]);
  });

  it('a pausa muda só a disponibilidade do turno', () => {
    const depois = avancar(inicio([]), { tipo: 'disponibilidade', valor: 'pausa' });
    expect(depois.turno?.disponibilidade).toBe('pausa');
  });
});

describe('fila: nova tentativa e conflito', () => {
  it('app desatualizado (426) não descarta a ação', () => {
    expect(desfechoDo(426)).toBe('tentar_depois');
  });

  it('espera crescente entre as tentativas, até 1 min', () => {
    expect([0, 1, 2, 3, 9].map(esperaDaTentativa)).toEqual([5_000, 15_000, 30_000, 60_000, 60_000]);
  });

  it('o aviso de conflito cita todas as ações que saíram da fila', () => {
    const recusada = { ...acao(1, 'rota'), descricao: 'Cheguei' };
    const derrubadas = [
      { ...acao(2, 'rota'), descricao: 'Pagamento' },
      { ...acao(3, 'rota'), descricao: 'Entrega' },
    ];
    expect(descricaoDoConflito(recusada, derrubadas)).toBe('Cheguei, Pagamento, Entrega');
  });

  it('um contato recusado não derruba as ações da rota', () => {
    const fila = [acao(1, 'contato'), acao(2, 'rota'), acao(3, 'rota')];
    expect(dependentes(fila, acao(1, 'contato'))).toEqual([]);
  });
});

describe('fila: prazo estourado no caminho', () => {
  it('408 de um proxy não descarta a ação', () => {
    expect(desfechoDo(408)).toBe('tentar_depois');
  });
});

describe('fila: tentativa anterior ainda em andamento', () => {
  it('409 requisicao_em_andamento não é conflito: o resultado ainda não é conhecido', () => {
    const corpo = { erro: { codigo: 'requisicao_em_andamento', mensagem: 'x' } };
    expect(desfechoDo(409, corpo)).toBe('em_andamento');
  });

  it('espera até 3 min; depois disso a API abandonou a tentativa', () => {
    expect([0, 60_000, 179_999, 180_000].map((agora) => tentativaAbandonada(0, agora))).toEqual([
      false,
      false,
      false,
      true,
    ]);
  });
});

describe('fila: entrega confirmada no painel', () => {
  const naEntrega = (id: number, entregaId: string, passo: string, grupo = 'rota'): AcaoNaFila => ({
    ...acao(id, grupo),
    caminho: `/app/entregas/${entregaId}/${passo}`,
  });
  const confirmada = (detalhes: Record<string, unknown>) => ({
    erro: { codigo: 'entrega_confirmada_no_painel', mensagem: 'Entrega confirmada no painel', detalhes },
  });

  it('409 entrega_confirmada_no_painel já está resolvida; outro 409 continua conflito', () => {
    expect(desfechoDo(409, confirmada({ entregaId: 'a' }))).toBe('ja_resolvida');
    expect(desfechoDo(409, { erro: { codigo: 'transicao_invalida', mensagem: 'x' } })).toBe('conflito');
    expect(desfechoDo(409)).toBe('conflito');
    expect(desfechoDo(422, confirmada({}))).toBe('conflito');
  });

  it('lê a entrega e a divergência dos detalhes, com o caminho de reserva', () => {
    const recusada = naEntrega(1, 'a', 'entregar');
    expect(confirmacaoDoCorpo(recusada, confirmada({ entregaId: 'a', divergente: true }))).toEqual({
      entregaId: 'a',
      divergente: true,
    });
    expect(confirmacaoDoCorpo(recusada, confirmada({}))).toEqual({ entregaId: 'a', divergente: false });
    expect(entregaDoCaminho('/app/entregas/a/recebimentos/corrigir')).toBe('a');
    expect(entregaDoCaminho('/app/rotas/r/coletar')).toBeNull();
  });

  it('não derruba as ações das outras paradas nem o pagamento: sai só o resto da mesma entrega', () => {
    const fila = [
      naEntrega(1, 'a', 'cheguei'),
      naEntrega(2, 'a', 'contato', 'contato'),
      naEntrega(3, 'b', 'cheguei'),
      naEntrega(4, 'a', 'recebimentos'),
      naEntrega(5, 'a', 'entregar'),
      naEntrega(6, 'b', 'entregar'),
      { ...acao(7, 'ocorrencia'), caminho: '/app/ocorrencias' },
    ];
    const recusada = fila[0];
    if (recusada === undefined) throw new Error('fila vazia');
    // O pagamento (4) fica: ele precisa chegar à API, que o guarda como evidência.
    expect(daMesmaEntrega(fila, recusada, 'a').map((item) => item.id)).toEqual([2, 5]);
    // O conflito comum derrubaria as paradas seguintes do grupo, inclusive as da entrega b.
    expect(dependentes(fila, recusada).map((item) => item.id)).toEqual([3, 4, 5, 6]);
  });

  it('reconhece o registro e a correção do pagamento pelo caminho', () => {
    expect(ehRegistroDePagamento('/app/entregas/a/recebimentos')).toBe(true);
    expect(ehRegistroDePagamento('/app/entregas/a/recebimentos/corrigir')).toBe(true);
    expect(ehRegistroDePagamento('/app/entregas/a/entregar')).toBe(false);
    expect(ehRegistroDePagamento('/app/entregas/a/recebimentos/outra')).toBe(false);
    const fila = [naEntrega(1, 'a', 'cheguei'), naEntrega(2, 'a', 'recebimentos/corrigir')];
    const recusada = fila[0];
    if (recusada === undefined) throw new Error('fila vazia');
    expect(daMesmaEntrega(fila, recusada, 'a')).toEqual([]);
  });

  it('sem saber a entrega, não tira nenhuma outra ação', () => {
    const recusada = { ...acao(1, 'rota'), caminho: '/app/rotas/r/coletar' };
    expect(daMesmaEntrega([recusada, naEntrega(2, 'a', 'cheguei')], recusada, null)).toEqual([]);
  });

  it('o avanço otimista não mexe na parada confirmada no painel', () => {
    const dados = inicio([{ ...parada('a', 'entregue', 1), confirmadaNoPainel: true }]);
    const depois = avancar(dados, { tipo: 'cheguei', entregaId: 'a' });
    expect(daParada(depois, 'a')?.status).toBe('entregue');
  });
});
