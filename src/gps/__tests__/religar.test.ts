import { describe, expect, it } from 'vitest';
import { deveReligar } from '../religar';

describe('deveReligar', () => {
  it('ao abrir o app com o GPS desligado pelo sistema, liga do zero', () => {
    expect(deveReligar('abertura', { ligado: false, opcoesAplicadas: false })).toBe(true);
  });

  it('com o GPS ligado, reaplica as opções uma vez por processo', () => {
    expect(deveReligar('abertura', { ligado: true, opcoesAplicadas: false })).toBe(true);
    expect(deveReligar('volta', { ligado: true, opcoesAplicadas: false })).toBe(true);
    expect(deveReligar('abertura', { ligado: true, opcoesAplicadas: true })).toBe(false);
    expect(deveReligar('volta', { ligado: true, opcoesAplicadas: true })).toBe(false);
  });

  it('na volta do segundo plano nunca liga do zero', () => {
    expect(deveReligar('volta', { ligado: false, opcoesAplicadas: false })).toBe(false);
  });

  it('no aviso de GPS parado da API, religa sempre, mesmo com as opções aplicadas', () => {
    expect(deveReligar('aviso', { ligado: true, opcoesAplicadas: true })).toBe(true);
    expect(deveReligar('aviso', { ligado: false, opcoesAplicadas: true })).toBe(true);
    expect(deveReligar('aviso', { ligado: false, opcoesAplicadas: false })).toBe(true);
  });

  it('logo depois de abrir o turno (opções já aplicadas), não refaz o pedido', () => {
    expect(deveReligar('abertura', { ligado: false, opcoesAplicadas: true })).toBe(false);
  });
});
