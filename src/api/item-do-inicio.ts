import { useEffect, useState } from 'react';
import { precisaBuscar, situacaoDaBusca, type CausaDaFalha } from '@/lib/busca-no-inicio';
import { ehErroDaApi } from './erro-da-api';
import { mensagemDoErro } from './mensagens-de-erro';
import { useInicio, type Inicio } from './turno';

/** Depois disso sem resposta, a tela para de esperar e oferece tentar de novo. */
const PRAZO_DA_BUSCA_MS = 10_000;

/** Enquanto busca ou depois de falhar: a tela mostra o aviso, nunca um fundo vazio. */
export type BuscaPendente =
  | { readonly situacao: 'buscando' }
  | { readonly situacao: 'falhou'; readonly falha: string; readonly tentarDeNovo: () => void };

export type ItemDoInicio<T> =
  | { readonly situacao: 'encontrado'; readonly item: T }
  | { readonly situacao: 'nao_encontrado' }
  | BuscaPendente;

function textoDaFalha(causa: CausaDaFalha, erro: unknown): string {
  if (causa === 'sem_sinal') return mensagemDoErro('sem_conexao', 'Sem sinal com o servidor.');
  if (causa === 'erro' && ehErroDaApi(erro)) return erro.message;
  if (causa === 'erro') return mensagemDoErro('erro_inesperado', 'Não deu certo. Tente de novo.');
  return 'O servidor está demorando para responder. Tente de novo.';
}

/**
 * Um item do /app/inicio pelo id (a oferta, a parada). Se ele não está no cache, a tela lê o Início
 * de novo e espera essa resposta antes de dizer que não existe; a falha mostra "Tentar de novo"
 * em vez de buscar em loop (uma busca automática por abertura, as outras pelo toque).
 */
export function useItemDoInicio<T>(escolher: (inicio: Inicio) => T | null): ItemDoInicio<T> {
  const inicio = useInicio();
  const { refetch } = inicio;
  const [desde, setDesde] = useState(() => Date.now());
  const [prazoEsgotado, setPrazoEsgotado] = useState(false);
  const item = inicio.data === undefined ? null : escolher(inicio.data);
  const retrato = {
    achou: item !== null,
    dadosEm: inicio.dataUpdatedAt,
    erroEm: inicio.errorUpdatedAt,
    falhas: inicio.failureCount,
    rede: inicio.fetchStatus,
  };
  const busca = situacaoDaBusca(retrato, desde, prazoEsgotado);
  const buscar = precisaBuscar(retrato, desde);

  // O refetch cancela uma busca que já estava no ar: a resposta que vale começou depois de `desde`.
  useEffect(() => {
    if (buscar) void refetch();
  }, [buscar, desde, refetch]);

  const esperando = busca.situacao === 'buscando';
  useEffect(() => {
    if (!esperando) return undefined;
    const prazo = setTimeout(() => setPrazoEsgotado(true), PRAZO_DA_BUSCA_MS);
    return () => clearTimeout(prazo);
  }, [esperando, desde]);

  if (item !== null) return { situacao: 'encontrado', item };
  if (busca.situacao === 'nao_encontrado') return { situacao: 'nao_encontrado' };
  if (busca.situacao === 'falhou') {
    return {
      situacao: 'falhou',
      falha: textoDaFalha(busca.causa, inicio.error),
      tentarDeNovo: () => {
        setPrazoEsgotado(false);
        setDesde(Date.now());
      },
    };
  }
  return { situacao: 'buscando' };
}
