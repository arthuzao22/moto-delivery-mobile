import { describe, expect, it } from 'vitest';
import { AVISO_DE_BATERIA } from '../aviso-de-bateria';

describe('aviso da economia de bateria', () => {
  it('explica o efeito e o passo a passo', () => {
    expect(AVISO_DE_BATERIA.titulo).toBe('Tire o app da economia de bateria');
    expect(AVISO_DE_BATERIA.texto).toContain('tela apaga');
    expect(AVISO_DE_BATERIA.texto).toContain('Não otimizar');
    expect(AVISO_DE_BATERIA.texto).toContain('Sem restrições');
    expect(AVISO_DE_BATERIA.texto).toContain('Bateria do app');
    expect(AVISO_DE_BATERIA.botao).toBeTruthy();
  });
});
