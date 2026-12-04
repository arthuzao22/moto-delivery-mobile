import { describe, expect, it } from 'vitest';
import { linhasDoResumo, proximoPasso } from '../resumo-da-rota';

const parada = (entregaId: string, status: string, ordem: number | null) => ({ entregaId, status, ordem });

describe('resumo da rota', () => {
  it('ordena pela ordem da rota e numera só as que contam', () => {
    const linhas = linhasDoResumo([
      parada('c', 'coletada', 3),
      parada('x', 'cancelada', 2),
      parada('a', 'entregue', 1),
    ]);
    expect(linhas.map((linha) => [linha.parada.entregaId, linha.numero])).toEqual([
      ['a', 1],
      ['x', null],
      ['c', 2],
    ]);
  });

  it('marca a da vez e as feitas', () => {
    const linhas = linhasDoResumo([
      parada('a', 'entregue', 1),
      parada('b', 'coletada', 2),
      parada('c', 'no_local_entrega', 3),
    ]);
    expect(linhas.map((linha) => [linha.parada.entregaId, linha.daVez, linha.feita])).toEqual([
      ['a', false, true],
      ['b', false, false],
      ['c', true, false],
    ]);
  });

  it('com tudo feito, nenhuma é a da vez', () => {
    const linhas = linhasDoResumo([parada('a', 'entregue', 1), parada('b', 'devolvida', 2)]);
    expect(linhas.some((linha) => linha.daVez)).toBe(false);
  });
});

describe('próximo passo', () => {
  it('segue a ordem do fluxo entre as ações liberadas', () => {
    expect(proximoPasso({ status: 'coletada', acoesPermitidas: ['contato', 'iniciar'] })).toBe(
      'Iniciar a entrega',
    );
    expect(
      proximoPasso({ status: 'no_local_entrega', acoesPermitidas: ['entregar', 'recebimentos', 'ausente'] }),
    ).toBe('Registrar o pagamento');
    expect(proximoPasso({ status: 'no_local_entrega', acoesPermitidas: ['entregar', 'ausente'] })).toBe(
      'Entregar o pedido',
    );
  });

  it('sem ação liberada, mostra a espera do status', () => {
    expect(proximoPasso({ status: 'aguardando_decisao', acoesPermitidas: [] })).toBe('Aguardar a decisão');
  });

  it('sem ação nem espera conhecida, não inventa passo', () => {
    expect(proximoPasso({ status: 'entregue', acoesPermitidas: [] })).toBeNull();
    expect(proximoPasso({ status: 'a_caminho', acoesPermitidas: ['contato'] })).toBeNull();
  });
});
