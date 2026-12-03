import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { novaChave } from './chave';
import { api } from './cliente';
import { dadosDe } from './executar';
import { useItemDoInicio, type ItemDoInicio } from './item-do-inicio';
import type { Inicio } from './turno';

export type Oferta = Inicio['ofertas'][number];

/**
 * A oferta vem do /app/inicio: nada de cópia própria do estado. A tela abre pelo socket ou pelo
 * push antes de o Início em cache ter a oferta nova; sem ela no cache, o Início é lido de novo.
 */
export function useOferta(id: string): ItemDoInicio<Oferta> {
  return useItemDoInicio((inicio) => inicio.ofertas.find((oferta) => oferta.id === id) ?? null);
}

const comId = (id: string, prefixo: string) => ({
  path: { id },
  header: { 'Idempotency-Key': novaChave(prefixo) },
});

/**
 * Visualizar, aceitar e recusar (documento 04 M3). Aceitar e recusar precisam de rede: a disputa é
 * decidida na hora e não entra na fila offline. Depois de cada uma, o Início é lido de novo.
 */
export function useAcoesDaOferta(id: string) {
  const clienteDeConsultas = useQueryClient();
  const atualizar = async (): Promise<void> => clienteDeConsultas.invalidateQueries({ queryKey: ['inicio'] });
  // Uma chave por tela de oferta: se o aceite chegou à API mas a resposta se perdeu, tocar de novo
  // repete o mesmo pedido e recebe o mesmo "aceito", em vez de "outro motoboy aceitou antes".
  const [chaveDoAceite] = useState(() => novaChave('oferta-aceitar'));

  const visualizar = useMutation({
    mutationFn: async () =>
      dadosDe(api.POST('/app/ofertas/{id}/visualizar', { params: comId(id, 'oferta-ver') })),
  });
  const aceitar = useMutation({
    mutationFn: async () =>
      dadosDe(
        api.POST('/app/ofertas/{id}/aceitar', {
          params: { path: { id }, header: { 'Idempotency-Key': chaveDoAceite } },
        }),
      ),
    onSettled: atualizar,
  });
  const recusar = useMutation({
    mutationFn: async (motivo: string | null) =>
      dadosDe(
        api.POST('/app/ofertas/{id}/recusar', {
          params: comId(id, 'oferta-recusar'),
          body: motivo === null ? {} : { motivo },
        }),
      ),
    onSettled: atualizar,
  });
  return { visualizar, aceitar, recusar };
}
