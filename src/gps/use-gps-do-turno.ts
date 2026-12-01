import { useEffect } from 'react';
import { AppState } from 'react-native';
import { religarRastreamento } from './rastreamento';

/**
 * Com o turno aberto, religa o GPS ao abrir o app e ao voltar para ele (regras em `deveReligar`): o
 * sistema pode ter encerrado o serviço, e uma atualização do app só aplica as opções novas do GPS
 * quando ele é religado. Fica no layout do app porque as abas trocam com `router.replace`: um
 * cuidado preso a uma tela só roda nela.
 */
export function useGpsDoTurno(turnoAberto: boolean): void {
  useEffect(() => {
    if (!turnoAberto) return;
    void religarRastreamento('abertura').catch(() => undefined);
    const assinatura = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') void religarRastreamento('volta').catch(() => undefined);
    });
    return () => assinatura.remove();
  }, [turnoAberto]);
}
