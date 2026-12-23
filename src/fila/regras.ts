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

/**
 * `ja_resolvida`: a entrega foi confirmada no painel (restaurante ou central) enquanto a ação
 * esperava o sinal. Não é erro do motoboy: a ação sai da fila sem alarme e sem derrubar as outras paradas.
 * `em_andamento`: uma tentativa anterior com a mesma chave ainda está sendo processada pela API.
 */
export type Desfecho = 'concluida' | 'tentar_depois' | 'em_andamento' | 'conflito' | 'ja_resolvida';

const STATUS_NAO_AUTENTICADO = 401;
const STATUS_LIMITE = 429;
/** App abaixo da versão mínima: a ação vale depois de atualizar, nunca é descartada. */
const STATUS_APP_DESATUALIZADO = 426;
/** Prazo estourado num proxy: a ação pode nem ter chegado à API. */
const STATUS_PRAZO = 408;
const STATUS_ERRO_DO_SERVIDOR = 500;
const STATUS_CLIENTE = 400;
const STATUS_SUCESSO_MAXIMO = 299;
const STATUS_CONFLITO = 409;
/** O código que a API devolve em toda ação de parada depois da confirmação pelo painel. */
export const CODIGO_CONFIRMADA_NO_PAINEL = 'entrega_confirmada_no_painel';
/** A primeira tentativa com esta chave ainda não terminou (ex.: o prazo do app estourou antes dela). */
export const CODIGO_EM_ANDAMENTO = 'requisicao_em_andamento';
const DESFECHO_DO_CONFLITO = new Map<string | null, Desfecho>([
  [CODIGO_CONFIRMADA_NO_PAINEL, 'ja_resolvida'],
  [CODIGO_EM_ANDAMENTO, 'em_andamento'],
]);

/** O `erro` do corpo de resposta (`{ erro: { codigo, detalhes } }`), se vier nessa forma. */
function erroDoCorpo(corpo: unknown): object | null {
  if (typeof corpo !== 'object' || corpo === null) return null;
  const erro: unknown = Reflect.get(corpo, 'erro');
  return typeof erro === 'object' && erro !== null ? erro : null;
}

/** O `codigo` estável do erro no corpo da resposta, ou null quando não há. */
export function codigoDoCorpo(corpo: unknown): string | null {
  const erro = erroDoCorpo(corpo);
  const codigo: unknown = erro === null ? undefined : Reflect.get(erro, 'codigo');
  return typeof codigo === 'string' ? codigo : null;
}

/** A entrega de uma ação de parada, pelo caminho (/app/entregas/<id>/...); null nas outras. */
export function entregaDoCaminho(caminho: string): string | null {
  const encontrado = /^\/app\/entregas\/([^/]+)\//.exec(caminho);
  return encontrado?.[1] ?? null;
}

/** A entrega confirmada no painel: o que a API disse em `detalhes`, com o caminho de reserva. */
export interface ConfirmacaoNoPainel {
  readonly entregaId: string | null;
  /** O pagamento registrado pelo motoboy não bateu com o do painel: a central vai conferir. */
  readonly divergente: boolean;
}

export function confirmacaoDoCorpo(acao: AcaoNaFila, corpo: unknown): ConfirmacaoNoPainel {
  const erro = erroDoCorpo(corpo);
  const detalhes: unknown = erro === null ? undefined : Reflect.get(erro, 'detalhes');
  const lido = (campo: string): unknown =>
    typeof detalhes === 'object' && detalhes !== null ? Reflect.get(detalhes, campo) : undefined;
  const entregaId = lido('entregaId');
  return {
    entregaId: typeof entregaId === 'string' ? entregaId : entregaDoCaminho(acao.caminho),
    divergente: lido('divergente') === true,
  };
}

/**
 * O que fazer com a ação depois de uma tentativa. Sem resposta (sem rede), 401 (a sessão se resolve
 * à parte), 408, 426 (app desatualizado), 429 e erro do servidor: tenta depois. 409
 * `entrega_confirmada_no_painel`: já resolvida no painel. 409 `requisicao_em_andamento`: o resultado
 * ainda não é conhecido, então a ação fica e repete com a mesma chave. Outro 4xx: a API recusou de vez (estado
 * mudou, regra), então é conflito e a ação sai da fila.
 */
export function desfechoDo(status: number | null, corpo: unknown = null): Desfecho {
  if (status === null) return 'tentar_depois';
  if (status <= STATUS_SUCESSO_MAXIMO) return 'concluida';
  if (status === STATUS_CONFLITO) return DESFECHO_DO_CONFLITO.get(codigoDoCorpo(corpo)) ?? 'conflito';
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

/**
 * Até quando esperar uma tentativa em andamento, bem acima do que uma requisição leva. Se a API caiu
 * no meio dela, a chave fica presa por 48 h: sem limite, essa ação travaria a fila inteira.
 */
const LIMITE_EM_ANDAMENTO_MS = 180_000;

/** A tentativa em andamento desde `desde` foi abandonada pela API? */
export function tentativaAbandonada(desde: number, agora: number): boolean {
  return agora - desde >= LIMITE_EM_ANDAMENTO_MS;
}

/** As ações que dependem da que deu conflito: as seguintes do mesmo grupo, que a API também recusaria. */
export function dependentes(fila: readonly AcaoNaFila[], conflito: AcaoNaFila): AcaoNaFila[] {
  return fila.filter((acao) => acao.grupo === conflito.grupo && acao.id > conflito.id);
}

/**
 * Registro (ou correção) do pagamento recebido pelo motoboy. Mesmo com a entrega confirmada no
 * painel, ele precisa chegar à API: lá fica guardado estornado como evidência e, se divergir do
 * painel, abre ocorrência para a central.
 */
export function ehRegistroDePagamento(caminho: string): boolean {
  return /^\/app\/entregas\/[^/]+\/recebimentos(\/corrigir)?$/.test(caminho);
}

/**
 * As outras ações da entrega já confirmada no painel, de qualquer grupo (ex.: o contato): a API
 * recusaria todas. Os registros de pagamento ficam na fila e são enviados (cada um recebe o próprio
 * 409, com `divergente`). As das outras paradas continuam na fila.
 */
export function daMesmaEntrega(
  fila: readonly AcaoNaFila[],
  resolvida: AcaoNaFila,
  entregaId: string | null,
): AcaoNaFila[] {
  if (entregaId === null) return [];
  return fila.filter(
    (acao) =>
      acao.id !== resolvida.id &&
      entregaDoCaminho(acao.caminho) === entregaId &&
      !ehRegistroDePagamento(acao.caminho),
  );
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
