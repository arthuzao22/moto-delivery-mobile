import { describe, expect, it } from 'vitest';
import { ehAvisoDeGpsParado } from '../aviso-de-gps';

describe('ehAvisoDeGpsParado', () => {
  it('reconhece só o push rota.gps_parado', () => {
    expect(ehAvisoDeGpsParado({ tipo: 'rota.gps_parado', rotaId: 'r1' })).toBe(true);
    expect(ehAvisoDeGpsParado({ tipo: 'oferta.nova', ofertaId: 'o1' })).toBe(false);
    expect(ehAvisoDeGpsParado({})).toBe(false);
    expect(ehAvisoDeGpsParado(null)).toBe(false);
    expect(ehAvisoDeGpsParado(undefined)).toBe(false);
  });
});
