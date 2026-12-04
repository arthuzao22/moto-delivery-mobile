import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { enviarPendentes } from '@/gps/envio';
import { enviarFila, lerEstado, ouvirFila } from './envio-da-fila';
import { enviarNaOrdem } from './ordem-de-envio';

/**
 * A fila também é enviada sem ninguém esperando (sinal voltando, app abrindo). Quando ela anda
 * (ações enviadas, recusadas ou já confirmadas no painel), a previsão otimista da tela deixa de
 * valer: o Início é lido de novo na API. Sem isso, a tela ficaria presa ao que o app previu offline.
 */
export function useFilaEmSegundoPlano(): void {
  const clienteDeConsultas = useQueryClient();

  useEffect(() => {
    let anterior = lerEstado();
    const pararDeOuvir = ouvirFila(() => {
      const atual = lerEstado();
      const andou =
        atual.pendentes < anterior.pendentes ||
        (atual.conflito !== null && atual.conflito !== anterior.conflito) ||
        atual.confirmadas.some((item, indice) => item !== anterior.confirmadas[indice]);
      anterior = atual;
      if (andou) void clienteDeConsultas.invalidateQueries({ queryKey: ['inicio'] });
    });
    // Ao abrir o app logado, manda o que ficou da última vez: GPS primeiro, depois as ações.
    void enviarNaOrdem(enviarPendentes, enviarFila).catch(() => undefined);
    // Ao voltar para o app, tenta de novo o que ficou (o relógio da nova tentativa para em segundo plano).
    const assinatura = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') void enviarNaOrdem(enviarPendentes, enviarFila).catch(() => undefined);
    });
    return () => {
      pararDeOuvir();
      assinatura.remove();
    };
  }, [clienteDeConsultas]);
}
