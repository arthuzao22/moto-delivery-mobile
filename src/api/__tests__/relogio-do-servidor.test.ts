import { describe, expect, it } from 'vitest';
import { diferencaDoRelogio } from '../relogio-do-servidor';

const SERVIDOR = 'Thu, 03 Dec 2026 12:00:00 GMT';
const HORA_DO_SERVIDOR = Date.parse(SERVIDOR);

describe('diferencaDoRelogio', () => {
  it('celular 5 min adiantado: o servidor está 5 min atrás', () => {
    const celular = HORA_DO_SERVIDOR + 300_000;
    expect(diferencaDoRelogio(SERVIDOR, celular - 200, celular + 200)).toBe(-300_000);
  });

  it('diferença pequena (resolução do header) conta como zero', () => {
    expect(diferencaDoRelogio(SERVIDOR, HORA_DO_SERVIDOR + 500, HORA_DO_SERVIDOR + 900)).toBe(0);
  });

  it('sem header ou com header inválido, não muda nada', () => {
    expect(diferencaDoRelogio(null, 0, 0)).toBeNull();
    expect(diferencaDoRelogio('ontem', 0, 0)).toBeNull();
  });
});

describe('diferencaDoRelogio com sinal fraco', () => {
  it('ida e volta longa demais não serve para acertar o relógio', () => {
    expect(diferencaDoRelogio(SERVIDOR, HORA_DO_SERVIDOR, HORA_DO_SERVIDOR + 10_000)).toBeNull();
  });
});
