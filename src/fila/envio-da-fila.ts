import { BASE_DA_API, fetchDaApi, VERSAO_DO_APP } from '@/api/cliente';
import { lerTokens } from '@/sessao/armazem';
import { paraErroDaApi, type ErroDaApi } from '@/api/erro-da-api';
import { guardar, pendentes, remover, type NovaAcao } from './armazem-da-fila';
import {
  confirmacaoDoCorpo,
  daMesmaEntrega,
  dependentes,
  descricaoDoConflito,
  desfechoDo,
  esperaDaTentativa,
  tentativaAbandonada,
  type AcaoNaFila,
  type ConfirmacaoNoPainel,
} from './regras';

/**
 * O que a tela mostra da fila: o selo "aguardando sinal", o último conflito e as entregas que o
 * painel confirmou enquanto as ações delas esperavam (aviso informativo, sem alarme).
 */
export interface EstadoDaFila {
  readonly pendentes: number;
  readonly conflito: { readonly descricao: string; readonly mensagem: string } | null;
  readonly confirmadas: readonly ConfirmacaoNoPainel[];
}

let estado: EstadoDaFila = { pendentes: 0, conflito: null, confirmadas: [] };
const ouvintes = new Set<() => void>();

function publicar(mudanca: Partial<EstadoDaFila>): void {
  estado = { ...estado, ...mudanca };
  ouvintes.forEach((ouvinte) => ouvinte());
}

export function lerEstado(): EstadoDaFila {
  return estado;
}

export function ouvirFila(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

export function dispensarConflito(): void {
  publicar({ conflito: null });
}

export function dispensarConfirmadas(): void {
  publicar({ confirmadas: [] });
}

/** Uma entrega aparece uma vez só no aviso; basta uma ação divergente para avisar da central. */
function comConfirmada(
  lista: readonly ConfirmacaoNoPainel[],
  nova: ConfirmacaoNoPainel,
): ConfirmacaoNoPainel[] {
  const mesma = lista.find((item) => item.entregaId !== null && item.entregaId === nova.entregaId);
  if (mesma === undefined) return [...lista, nova];
  const junta = { entregaId: mesma.entregaId, divergente: mesma.divergente || nova.divergente };
  return lista.map((item) => (item === mesma ? junta : item));
}

type Resultado = { readonly status: number | null; readonly corpo: unknown };

async function enviar(acao: AcaoNaFila): Promise<Resultado> {
  const requisicao = new Request(`${BASE_DA_API ?? ''}${acao.caminho}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': acao.chave,
      'X-App-Version': VERSAO_DO_APP,
    },
    body: acao.corpo,
  });
  try {
    const resposta = await fetchDaApi(requisicao);
    return { status: resposta.status, corpo: await resposta.json().catch(() => null) };
  } catch {
    return { status: null, corpo: null };
  }
}

type DesfechoDaAcao = { readonly situacao: 'concluida' | 'ja_resolvida' } | { readonly erro: ErroDaApi };

/** Desfecho de cada ação nesta rodada: quem enfileirou espera pelo dela. */
const desfechos = new Map<number, DesfechoDaAcao>();

/**
 * Entrega confirmada no painel: sai a ação e as outras da mesma entrega (a API recusaria todas),
 * sem derrubar as das outras paradas nem publicar conflito. O motoboy só fica sabendo, com calma.
 */
async function jaResolvida(acao: AcaoNaFila, fila: readonly AcaoNaFila[], corpo: unknown): Promise<void> {
  const confirmacao = confirmacaoDoCorpo(acao, corpo);
  const mesmas = daMesmaEntrega(fila, acao, confirmacao.entregaId);
  [acao, ...mesmas].forEach((item) => desfechos.set(item.id, { situacao: 'ja_resolvida' }));
  await remover([acao.id, ...mesmas.map((item) => item.id)]);
  publicar({ confirmadas: comConfirmada(estado.confirmadas, confirmacao) });
}

/** A primeira da fila, enquanto a API responde que a tentativa anterior dela ainda não terminou. */
let emEspera: { readonly id: number; readonly desde: number } | null = null;

/** Continua esperando a tentativa anterior (mesma chave), até o limite de `tentativaAbandonada`. */
function aindaEspera(acao: AcaoNaFila): boolean {
  const agora = Date.now();
  if (emEspera?.id !== acao.id) emEspera = { id: acao.id, desde: agora };
  return !tentativaAbandonada(emEspera.desde, agora);
}

/**
 * Uma ação: concluída, já resolvida ou em conflito sai da fila; sem sinal ou com a tentativa anterior
 * ainda em andamento, devolve false e a rodada para.
 */
async function processar(acao: AcaoNaFila, fila: readonly AcaoNaFila[]): Promise<boolean> {
  const { status, corpo } = await enviar(acao);
  const desfecho = desfechoDo(status, corpo);
  if (desfecho === 'tentar_depois') return false;
  if (desfecho === 'em_andamento' && aindaEspera(acao)) return false;
  if (desfecho === 'concluida') {
    desfechos.set(acao.id, { situacao: 'concluida' });
    await remover([acao.id]);
    return true;
  }
  if (desfecho === 'ja_resolvida') {
    await jaResolvida(acao, fila, corpo);
    return true;
  }
  const erro = paraErroDaApi(status ?? 0, corpo);
  const derrubadas = dependentes(fila, acao);
  [acao, ...derrubadas].forEach((item) => desfechos.set(item.id, { erro }));
  await remover([acao.id, ...derrubadas.map((item) => item.id)]);
  publicar({ conflito: { descricao: descricaoDoConflito(acao, derrubadas), mensagem: erro.message } });
  return true;
}

/** Relê a fila a cada passo: o que for tocado durante a rodada entra nela, na ordem. */
async function rodada(): Promise<void> {
  for (;;) {
    const fila = await pendentes();
    const proxima = fila[0];
    if (proxima === undefined || !(await processar(proxima, fila))) return;
  }
}

let emAndamento: Promise<void> | null = null;
let tentativa = 0;
let relogio: ReturnType<typeof setTimeout> | null = null;

/** Com ações paradas na fila, agenda a próxima tentativa com espera crescente; vazia, zera. */
function reagendar(restantes: number): void {
  if (relogio !== null) clearTimeout(relogio);
  relogio = null;
  if (restantes === 0) {
    tentativa = 0;
    return;
  }
  relogio = setTimeout(() => {
    relogio = null;
    void enviarFila().catch(() => undefined);
  }, esperaDaTentativa(tentativa));
  tentativa += 1;
}

/** Ao sair da conta (ou perder a sessão): nada tenta enviar sozinho até alguém entrar de novo. */
export function pararNovasTentativas(): void {
  if (relogio !== null) clearTimeout(relogio);
  relogio = null;
  tentativa = 0;
}

/**
 * Esvazia a fila na ordem, uma rodada por vez. Chamado ao enfileirar, ao voltar o sinal, ao abrir e
 * ao voltar para o app; se sobrar ação, tenta de novo sozinho (`reagendar`).
 */
export async function enviarFila(): Promise<void> {
  emAndamento ??= rodada().finally(() => {
    emAndamento = null;
  });
  await emAndamento;
  const restantes = (await pendentes()).length;
  publicar({ pendentes: restantes });
  // Sem login (saiu, ou a sessão caiu no meio da rodada), nada tenta de novo sozinho.
  reagendar((await lerTokens()) === null ? 0 : restantes);
}

/**
 * Antes de ler o Início: se há ações paradas na fila, manda primeiro. Senão a resposta da API, ainda
 * sem elas, desfaria o avanço da tela, e o motoboy tocaria de novo (ação em dobro).
 */
export async function enviarFilaAntesDeLer(): Promise<void> {
  if ((await pendentes()).length > 0) await enviarFila();
}

export type SituacaoDoEnvio = 'enviada' | 'pendente' | 'ja_resolvida';

/**
 * Guarda a ação (com a chave e a hora do toque) e tenta enviar. "pendente": ficou esperando o
 * sinal, e a tela avança de forma otimista. "ja_resolvida": a entrega já foi confirmada no painel
 * (não é erro; o aviso informativo já foi publicado). Conflito vira o erro da API, como numa chamada direta.
 */
export async function enfileirar(acao: NovaAcao): Promise<SituacaoDoEnvio> {
  const id = await guardar(acao);
  publicar({ pendentes: estado.pendentes + 1 });
  await enviarFila();
  const desfecho = desfechos.get(id);
  desfechos.delete(id);
  if (desfecho === undefined) return 'pendente';
  if ('erro' in desfecho) throw desfecho.erro;
  return desfecho.situacao === 'ja_resolvida' ? 'ja_resolvida' : 'enviada';
}
