import { describe, expect, it } from 'vitest';
import { ESTILO_PADRAO_CLARO, ESTILO_PADRAO_ESCURO, estilosDoMapa, urlValida } from '../mapa';

const PADRAO = 'https://padrao.example/estilo';

describe('mapa: URL do estilo', () => {
  it('aceita HTTPS de outro provedor, sem os espaços das pontas', () => {
    expect(urlValida('  https://tiles.example.com/styles/x.json ', PADRAO)).toBe(
      'https://tiles.example.com/styles/x.json',
    );
  });

  it('recusa o que não é texto, não é URL ou não é HTTPS', () => {
    expect(urlValida(undefined, PADRAO)).toBe(PADRAO);
    expect(urlValida(42, PADRAO)).toBe(PADRAO);
    expect(urlValida('', PADRAO)).toBe(PADRAO);
    expect(urlValida('não é url', PADRAO)).toBe(PADRAO);
    expect(urlValida('http://tiles.example.com/estilo', PADRAO)).toBe(PADRAO);
    expect(urlValida('javascript:alert(1)', PADRAO)).toBe(PADRAO);
  });

  it('recusa usuário ou senha na URL', () => {
    expect(urlValida('https://eu@tiles.example.com/estilo', PADRAO)).toBe(PADRAO);
    expect(urlValida('https://eu:segredo@tiles.example.com/estilo', PADRAO)).toBe(PADRAO);
  });

  it('nunca usa os tiles do OpenStreetMap, nem por subdomínio, maiúscula ou truque de usuário', () => {
    expect(urlValida('https://tile.openstreetmap.org/{z}/{x}/{y}.png', PADRAO)).toBe(PADRAO);
    expect(urlValida('https://a.tile.openstreetmap.org/estilo', PADRAO)).toBe(PADRAO);
    expect(urlValida('https://TILE.OpenStreetMap.org/estilo', PADRAO)).toBe(PADRAO);
    expect(urlValida('https://tile.openstreetmap.org./estilo', PADRAO)).toBe(PADRAO);
    expect(urlValida('https://x@tile.openstreetmap.org/estilo', PADRAO)).toBe(PADRAO);
  });

  it('não confunde outro host que só termina parecido', () => {
    expect(urlValida('https://naotile.openstreetmap.org.example.com/estilo', PADRAO)).toBe(
      'https://naotile.openstreetmap.org.example.com/estilo',
    );
  });
});

describe('mapa: estilos do app.config', () => {
  it('sem extra, usa o OpenFreeMap claro e escuro', () => {
    expect(estilosDoMapa(undefined)).toEqual({ claro: ESTILO_PADRAO_CLARO, escuro: ESTILO_PADRAO_ESCURO });
    expect(estilosDoMapa(null)).toEqual({ claro: ESTILO_PADRAO_CLARO, escuro: ESTILO_PADRAO_ESCURO });
    expect(estilosDoMapa({})).toEqual({ claro: ESTILO_PADRAO_CLARO, escuro: ESTILO_PADRAO_ESCURO });
  });

  it('usa os estilos válidos e troca só o inválido pelo padrão', () => {
    expect(
      estilosDoMapa({
        mapaEstiloUrl: 'https://tiles.example.com/claro',
        mapaEstiloEscuroUrl: 'https://x@tile.openstreetmap.org/escuro',
      }),
    ).toEqual({ claro: 'https://tiles.example.com/claro', escuro: ESTILO_PADRAO_ESCURO });
  });
});
