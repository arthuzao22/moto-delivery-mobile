/**
 * Regras puras da fila offline (documento 04 M6). Nenhuma acessa banco, rede ou relógio: o
 * armazém (SQLite) e o envio usam estas decisões.
 */

/** Uma ação de campo guardada no celular, com a chave e a hora do toque originais. */
export interface AcaoNaFila {
  readonly id: number;
  /** Idempotency-Key: reenviar com a mesma chave nunca repete a ação (a API guarda 48 h). */
  readonly chave: string;
  /** Caminho já resolvido, relativo a /api/v1 (ex.: /app/entregas/<id>/cheguei). */
  readonly caminho: string;
  readonly corpo: string;
  /** A rota (ou "turno") da ação: um conflito para só as ações do mesmo grupo. */
  readonly grupo: string;
  /** Texto curto para o motoboy: "Cheguei · E-1041". */
  readonly descricao: string;
}

export type Desfecho = 'concluida' | 'tentar_depois' | 'conflito';

const STATUS_NAO_AUTENTICADO = 401;
const STATUS_LIMITE = 429;
/** App abaixo da versão mínima: a ação vale depois de atualizar, nunca é descartada. */
const STATUS_APP_DESATUALIZADO = 426;
/** Prazo estourado num proxy: a ação pode nem ter chegado à API. */
const STATUS_PRAZO = 408;
const STATUS_ERRO_DO_SERVIDOR = 500;
const STATUS_CLIENTE = 400;
const STATUS_SUCESSO_MAXIMO = 299;

/**
 * O que fazer com a ação depois de uma tentativa. Sem resposta (sem rede), 401 (a sessão se resolve
 * à parte), 408, 426 (app desatualizado), 429 e erro do servidor: tenta depois. 4xx: a API recusou de vez (estado mudou, regra),
 * então é conflito e a ação sai da fila.
 */
export function desfechoDo(status: number | null): Desfecho {
  if (status === null) return 'tentar_depois';
  if (status <= STATUS_SUCESSO_MAXIMO) return 'concluida';
  if (
    status === STATUS_NAO_AUTENTICADO ||
    status === STATUS_APP_DESATUALIZADO ||
    status === STATUS_PRAZO ||
    status === STATUS_LIMITE ||
    status >= STATUS_ERRO_DO_SERVIDOR
  ) {
    return 'tentar_depois';
  }
  return status >= STATUS_CLIENTE ? 'conflito' : 'tentar_depois';
}

/** As ações que dependem da que deu conflito: as seguintes do mesmo grupo, que a API também recusaria. */
export function dependentes(fila: readonly AcaoNaFila[], conflito: AcaoNaFila): AcaoNaFila[] {
  return fila.filter((acao) => acao.grupo === conflito.grupo && acao.id > conflito.id);
}

/**
 * Quanto esperar para tentar de novo a fila que parou com ações pendentes (servidor fora no deploy,
 * 429, sem sinal): 5 s, 15 s, 30 s e depois a cada 1 min. Sem isso, nada reenviava até mudar a rede.
 */
const ESPERAS_MS = [5_000, 15_000, 30_000, 60_000] as const;

export function esperaDaTentativa(tentativa: number): number {
  return ESPERAS_MS[Math.min(Math.max(tentativa, 0), ESPERAS_MS.length - 1)] ?? 60_000;
}

/** Texto do aviso de conflito com todas as ações que saíram da fila, não só a primeira. */
export function descricaoDoConflito(recusada: AcaoNaFila, derrubadas: readonly AcaoNaFila[]): string {
  return [recusada, ...derrubadas].map((acao) => acao.descricao).join(', ');
}
