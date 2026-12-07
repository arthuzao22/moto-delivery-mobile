import { describe, expect, it } from 'vitest';
import { localizadorDoPedido, seloDoPedido } from '../pedido-do-provedor';

describe('pedido do provedor', () => {
  it('mostra o selo com o nome do provedor e o número do pedido', () => {
    expect(seloDoPedido({ provedor: 'ifood', codigoPedido: '1234' })).toBe('iFood #1234');
    expect(seloDoPedido({ provedor: 'outro', codigoPedido: '9' })).toBe('outro #9');
  });

  it('separa o localizador em blocos de 4 para digitar', () => {
    expect(localizadorDoPedido({ provedor: 'ifood', codigoPedido: '1', localizador: '12345678' })).toBe('1234 5678');
    expect(localizadorDoPedido({ provedor: 'ifood', codigoPedido: '1', localizador: ' 1234 567 ' })).toBe('1234 567');
  });

  it('sem localizador (ou sem pedido do provedor) não mostra nada', () => {
    expect(localizadorDoPedido(null)).toBeNull();
    expect(localizadorDoPedido({ provedor: 'ifood', codigoPedido: '1' })).toBeNull();
    expect(localizadorDoPedido({ provedor: 'ifood', codigoPedido: '1', localizador: null })).toBeNull();
    expect(localizadorDoPedido({ provedor: 'ifood', codigoPedido: '1', localizador: '  ' })).toBeNull();
  });
});
