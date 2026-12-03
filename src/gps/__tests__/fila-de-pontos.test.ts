import { describe, expect, it } from 'vitest';
import {
  acrescentar,
  afinar,
  esvaziar,
  INTERVALO_ENTRE_PONTOS_MS,
  LIMITE_DA_FILA,
  PRECISAO_MAXIMA_ACEITA_M,
  pontoDe,
  proximoLote,
  semOEnviado,
  semPosicoesAntigas,
  TAMANHO_DO_LOTE,
  VELOCIDADE_MAXIMA_MS,
  type Ponto,
} from '../fila-de-pontos';

const ponto = (n: number): Ponto => ({ lat: n, lng: n, registradoEm: new Date(n * 1000).toISOString() });
const pontos = (quantos: number, inicio = 0): Ponto[] =>
  Array.from({ length: quantos }, (_, i) => ponto(inicio + i));

describe('fila de pontos', () => {
  it('manda em lotes de até 100, dos mais antigos', () => {
    const fila = pontos(250);
    expect(proximoLote(fila)).toHaveLength(TAMANHO_DO_LOTE);
    expect(proximoLote(fila)[0]).toEqual(ponto(0));
    expect(semOEnviado(fila, proximoLote(fila))[0]).toEqual(ponto(TAMANHO_DO_LOTE));
  });

  it('sem sinal por muito tempo, guarda só os mais novos', () => {
    const fila = acrescentar(pontos(LIMITE_DA_FILA), pontos(10, LIMITE_DA_FILA));
    expect(fila).toHaveLength(LIMITE_DA_FILA);
    expect(fila.at(-1)).toEqual(ponto(LIMITE_DA_FILA + 9));
    expect(fila[0]).toEqual(ponto(10));
  });

  it('converte o ponto do GPS, sem mandar precisão e velocidade desconhecidas', () => {
    const local = { timestamp: 0, coords: { latitude: -19.9, longitude: -43.9, accuracy: 12, speed: -1 } };
    expect(pontoDe(local, 80)).toEqual({
      lat: -19.9,
      lng: -43.9,
      registradoEm: '1970-01-01T00:00:00.000Z',
      precisaoM: 12,
      bateriaPct: 80,
    });
    expect(pontoDe({ ...local, coords: { ...local.coords, accuracy: null } }, null)).not.toHaveProperty(
      'precisaoM',
    );
  });

  it('velocidade acima do limite da API sai sem o campo; o ponto fica', () => {
    const local = {
      timestamp: 0,
      coords: { latitude: -19.9, longitude: -43.9, accuracy: 5, speed: VELOCIDADE_MAXIMA_MS + 1 },
    };
    const convertido = pontoDe(local, null);
    expect(convertido).not.toHaveProperty('velocidadeMs');
    expect(convertido).toMatchObject({ lat: -19.9, precisaoM: 5 });
    const noLimite = { ...local, coords: { ...local.coords, speed: VELOCIDADE_MAXIMA_MS } };
    expect(pontoDe(noLimite, null)).toHaveProperty('velocidadeMs', VELOCIDADE_MAXIMA_MS);
  });

  it('ponto com precisão acima do limite da API é descartado ao entrar na fila', () => {
    const ruim: Ponto = { ...ponto(1), precisaoM: PRECISAO_MAXIMA_ACEITA_M + 1 };
    const noLimite: Ponto = { ...ponto(2), precisaoM: PRECISAO_MAXIMA_ACEITA_M };
    expect(acrescentar([ponto(0)], [ruim, noLimite, ponto(3)])).toEqual([ponto(0), noLimite, ponto(3)]);
  });
});

/** Fila em memória: `aoEnviar` roda durante o envio (pontos chegando do GPS no meio do caminho). */
function filaFalsa(inicial: readonly Ponto[], status: (lote: readonly Ponto[]) => number | null) {
  let guardada: readonly Ponto[] = inicial;
  const enviados: Ponto[][] = [];
  let aoEnviar = (): void => undefined;
  return {
    portas: {
      ler: async () => guardada,
      removerLote: async (lote: readonly Ponto[]) => {
        guardada = semOEnviado(guardada, lote);
        return guardada;
      },
      enviar: async (lote: readonly Ponto[]) => {
        enviados.push([...lote]);
        aoEnviar();
        return status(lote);
      },
    },
    guardada: () => guardada,
    enviados,
    durante: (passo: (atual: readonly Ponto[]) => readonly Ponto[]) => {
      aoEnviar = () => {
        guardada = passo(guardada);
        aoEnviar = () => undefined;
      };
    },
  };
}

describe('envio da fila de pontos', () => {
  it('422 descarta só o lote recusado e segue com o resto', async () => {
    const fila = filaFalsa(pontos(250), (lote) => (lote[0]?.lat === 0 ? 422 : 201));
    expect(await esvaziar(fila.portas)).toBe('enviado');
    expect(fila.enviados.map((lote) => lote.length)).toEqual([100, 100, 50]);
    expect(fila.enviados[1]?.[0]).toEqual(ponto(100));
    expect(fila.guardada()).toEqual([]);
  });

  it('422 no lote mais novo avisa que o turno acabou', async () => {
    const fila = filaFalsa(pontos(150), (lote) => (lote[0]?.lat === 100 ? 422 : 201));
    expect(await esvaziar(fila.portas)).toBe('turno_fechado');
    expect(fila.guardada()).toEqual([]);
  });

  it('400 descarta só o lote inválido e segue, sem parar o GPS', async () => {
    const fila = filaFalsa(pontos(250), (lote) => (lote[0]?.lat === 100 ? 400 : 201));
    expect(await esvaziar(fila.portas)).toBe('enviado');
    expect(fila.enviados.map((lote) => lote[0]?.lat)).toEqual([0, 100, 200]);
    expect(fila.guardada()).toEqual([]);
    const ultimoInvalido = filaFalsa(pontos(150), (lote) => (lote[0]?.lat === 100 ? 400 : 201));
    expect(await esvaziar(ultimoInvalido.portas)).toBe('enviado');
    expect(ultimoInvalido.guardada()).toEqual([]);
  });

  it('sem rede ou erro do servidor, para e mantém o lote', async () => {
    const semRede = filaFalsa(pontos(150), () => null);
    expect(await esvaziar(semRede.portas)).toBe('sem_rede');
    expect(semRede.guardada()).toHaveLength(150);
    const erro = filaFalsa(pontos(10), () => 503);
    expect(await esvaziar(erro.portas)).toBe('sem_rede');
    expect(erro.guardada()).toHaveLength(10);
  });

  it('pontos que chegam durante o envio ficam e saem no próximo lote', async () => {
    const fila = filaFalsa(pontos(3), () => 201);
    fila.durante((atual) => acrescentar(atual, pontos(2, 3)));
    expect(await esvaziar(fila.portas)).toBe('enviado');
    expect(fila.enviados).toEqual([pontos(3), pontos(2, 3)]);
    expect(fila.guardada()).toEqual([]);
  });

  it('com a fila cheia cortando os mais antigos durante o envio, só some o que foi enviado', async () => {
    const lote = pontos(TAMANHO_DO_LOTE);
    // Durante o envio, os 30 primeiros do lote foram cortados e chegaram pontos novos.
    const atual = [...lote.slice(30), ...pontos(5, 5000)];
    expect(semOEnviado(atual, lote)).toEqual(pontos(5, 5000));
  });

  it('não apaga nada se a frente da fila não é o lote enviado', () => {
    expect(semOEnviado(pontos(5, 900), pontos(5))).toEqual(pontos(5, 900));
  });
});

describe('afinar', () => {
  const em = (...segundos: number[]): { timestamp: number }[] =>
    segundos.map((s) => ({ timestamp: s * 1000 }));
  const instantes = (locais: readonly { timestamp: number }[]): number[] =>
    locais.map((l) => l.timestamp / 1000);

  it('iOS mandando um ponto por segundo: fica um a cada ~15 s, sem buraco maior que o intervalo', () => {
    const { mantidos, ultimoGuardadoEm } = afinar(em(...Array.from({ length: 61 }, (_, i) => i)), null);
    expect(instantes(mantidos)).toEqual([0, 14, 28, 42, 56]);
    expect(ultimoGuardadoEm).toBe(56_000);
  });

  it('continua do último ponto guardado na entrega anterior', () => {
    expect(instantes(afinar(em(60, 69, 70, 71), 56_000).mantidos)).toEqual([70]);
    const nada = afinar(em(57, 60), 56_000);
    expect(nada.mantidos).toEqual([]);
    expect(nada.ultimoGuardadoEm).toBe(56_000);
  });

  it('Android a cada ~15 s, com variação para menos, não perde ponto', () => {
    expect(instantes(afinar(em(0, 14.98, 29.95, 44.9), null).mantidos)).toEqual([0, 14.98, 29.95, 44.9]);
  });

  it('relógio que volta não deixa o GPS mudo', () => {
    const { mantidos, ultimoGuardadoEm } = afinar(em(100, 101, 116), 500_000);
    expect(instantes(mantidos)).toEqual([100, 116]);
    expect(ultimoGuardadoEm).toBe(116_000);
  });

  it('o intervalo fica abaixo dos 15 s pedidos ao GPS', () => {
    expect(INTERVALO_ENTRE_PONTOS_MS).toBeLessThan(15_000);
  });
});

describe('semPosicoesAntigas', () => {
  const locais = [{ timestamp: 900 }, { timestamp: 1000 }, { timestamp: 1500 }];

  it('tira as posições de antes de o GPS ser ligado (a guardada no aparelho)', () => {
    expect(semPosicoesAntigas(locais, 1000)).toEqual([{ timestamp: 1000 }, { timestamp: 1500 }]);
  });

  it('sem saber quando ligou (processo recriado), não tira nada', () => {
    expect(semPosicoesAntigas(locais, null)).toEqual(locais);
  });
});
