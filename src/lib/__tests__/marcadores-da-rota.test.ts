import { describe, expect, it } from 'vitest';
import {
  assinaturaDosPontos,
  enquadramento,
  marcadoresDaRota,
  type ParadaNoMapa,
} from '../marcadores-da-rota';
import { ESTILO_PADRAO_CLARO, ESTILO_PADRAO_ESCURO, estilosDoMapa } from '../mapa';

const RESTAURANTE = { lat: -19.92, lng: -43.94 };

function parada(
  entregaId: string,
  status: string,
  ordem: number | null,
  destino: ParadaNoMapa['coordenadaDestino'],
) {
  return {
    entregaId,
    status,
    ordem,
    cliente: `Cliente ${entregaId}`,
    coordenadaColeta: RESTAURANTE,
    coordenadaDestino: destino,
  };
}

describe('marcadores da rota', () => {
  it('põe a coleta uma vez e as paradas numeradas na ordem, com a da vez marcada', () => {
    const marcadores = marcadoresDaRota([
      parada('b', 'coletada', 2, { lat: -19.95, lng: -43.9 }),
      parada('a', 'a_caminho', 1, { lat: -19.93, lng: -43.92 }),
    ]);
    expect(
      marcadores.map((m) => (m.tipo === 'coleta' ? 'coleta' : [m.entregaId, m.numero, m.daVez])),
    ).toEqual(['coleta', ['a', 1, true], ['b', 2, false]]);
  });

  it('ignora coordenada ausente ou inválida sem perder a numeração', () => {
    const marcadores = marcadoresDaRota([
      parada('a', 'entregue', 1, null),
      parada('b', 'coletada', 2, { lat: Number.NaN, lng: -43.9 }),
      parada('c', 'coletada', 3, { lat: -19.9, lng: -43.9 }),
      { ...parada('d', 'coletada', 4, { lat: 120, lng: -43.9 }), coordenadaColeta: null },
    ]);
    expect(marcadores.filter((m) => m.tipo === 'parada').map((m) => m.tipo === 'parada' && m.numero)).toEqual(
      [3],
    );
  });

  it('deixa de fora a cancelada antes da coleta e marca as feitas', () => {
    const marcadores = marcadoresDaRota([
      parada('a', 'entregue', 1, { lat: -19.91, lng: -43.91 }),
      parada('x', 'cancelada', 2, { lat: -19.92, lng: -43.92 }),
    ]);
    const paradas = marcadores.filter((m) => m.tipo === 'parada');
    expect(paradas.map((m) => m.tipo === 'parada' && [m.entregaId, m.feita])).toEqual([['a', true]]);
  });

  it('sem nenhuma coordenada, nenhum marcador', () => {
    expect(marcadoresDaRota([{ ...parada('a', 'coletada', 1, null), coordenadaColeta: null }])).toEqual([]);
  });
});

describe('enquadramento', () => {
  it('sem pontos válidos, não mexe na câmera', () => {
    expect(enquadramento([])).toBeNull();
    expect(enquadramento([null, undefined, { lat: 91, lng: 0 }])).toBeNull();
  });

  it('um lugar só centraliza', () => {
    const alvo = enquadramento([RESTAURANTE, { lat: -19.9201, lng: -43.9401 }]);
    expect(alvo?.tipo).toBe('centro');
    if (alvo?.tipo !== 'centro') return;
    expect(alvo.centro[0]).toBeCloseTo(-43.94005, 6);
    expect(alvo.centro[1]).toBeCloseTo(-19.92005, 6);
  });

  it('vários lugares viram limites [oeste, sul, leste, norte]', () => {
    expect(enquadramento([RESTAURANTE, { lat: -19.95, lng: -43.9 }, null])).toEqual({
      tipo: 'limites',
      limites: [-43.94, -19.95, -43.9, -19.92],
    });
  });

  it('a assinatura muda só quando os pontos mudam', () => {
    expect(assinaturaDosPontos([RESTAURANTE])).toBe(assinaturaDosPontos([{ ...RESTAURANTE }]));
    expect(assinaturaDosPontos([RESTAURANTE])).not.toBe(assinaturaDosPontos([{ lat: -19.93, lng: -43.94 }]));
  });
});

describe('estilo do mapa', () => {
  it('usa o OpenFreeMap sem configuração', () => {
    expect(estilosDoMapa(undefined)).toEqual({ claro: ESTILO_PADRAO_CLARO, escuro: ESTILO_PADRAO_ESCURO });
    expect(estilosDoMapa({ mapaEstiloUrl: '' })).toEqual({
      claro: ESTILO_PADRAO_CLARO,
      escuro: ESTILO_PADRAO_ESCURO,
    });
  });

  it('aceita outro estilo HTTPS, recusa HTTP e os tiles do openstreetmap.org', () => {
    expect(estilosDoMapa({ mapaEstiloUrl: ' https://exemplo.com/estilo.json ' }).claro).toBe(
      'https://exemplo.com/estilo.json',
    );
    expect(estilosDoMapa({ mapaEstiloUrl: 'http://exemplo.com/estilo.json' }).claro).toBe(
      ESTILO_PADRAO_CLARO,
    );
    expect(
      estilosDoMapa({ mapaEstiloEscuroUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' }).escuro,
    ).toBe(ESTILO_PADRAO_ESCURO);
  });
});
