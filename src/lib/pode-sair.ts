/**
 * Se o motoboy pode sair da conta (decisão de 03/12/2026: com o turno aberto, não). Sair largaria o
 * GPS e a fila no meio do turno, então, sem saber do turno, o Sair fica travado até conferir. Só
 * libera sem dados quando a API respondeu um erro definitivo (ex.: sessão ou permissão): aí não há
 * turno para proteger e travar deixaria o motoboy preso na conta.
 */
export type SituacaoDoSair = 'livre' | 'turno_aberto' | 'conferindo' | 'sem_conexao';

export interface ConsultaDoTurno {
  /** `undefined`: o Início ainda não chegou (nem do cache); `null`: sem turno. */
  readonly statusDoTurno: string | null | undefined;
  /** O status HTTP do erro da consulta (0 = sem conexão), ou null sem erro ou erro sem status. */
  readonly statusDoErro: number | null;
  readonly temErro: boolean;
  /** A consulta está parada esperando a rede voltar. */
  readonly pausada: boolean;
}

const STATUS_CLIENTE = 400;
const STATUS_ERRO_DO_SERVIDOR = 500;
/** Prazo e limite: a API não disse nada definitivo sobre o turno. */
const STATUS_PROVISORIOS: readonly number[] = [408, 429];

function erroDefinitivoDaApi(status: number | null): boolean {
  return (
    status !== null &&
    status >= STATUS_CLIENTE &&
    status < STATUS_ERRO_DO_SERVIDOR &&
    !STATUS_PROVISORIOS.includes(status)
  );
}

export function situacaoDoSair(consulta: ConsultaDoTurno): SituacaoDoSair {
  if (consulta.statusDoTurno !== undefined) {
    return consulta.statusDoTurno === 'aberto' ? 'turno_aberto' : 'livre';
  }
  if (consulta.temErro) return erroDefinitivoDaApi(consulta.statusDoErro) ? 'livre' : 'sem_conexao';
  return consulta.pausada ? 'sem_conexao' : 'conferindo';
}

/** O texto debaixo do Sair quando ele está travado; null quando está livre. */
export function motivoDoSairTravado(situacao: SituacaoDoSair): string | null {
  switch (situacao) {
    case 'turno_aberto':
      return 'Encerre o turno antes de sair';
    case 'sem_conexao':
      return 'Conecte-se para conferir o turno antes de sair';
    case 'conferindo':
      return 'Conferindo o turno…';
    case 'livre':
      return null;
  }
}
