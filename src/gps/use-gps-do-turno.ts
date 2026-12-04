import { useEffect } from 'react';
import { AppState } from 'react-native';
import { ehAvisoDeGpsParado } from '@/notificacoes/aviso-de-gps';
import { moduloDeNotificacoes } from '@/notificacoes/push';
import { religarRastreamento } from './rastreamento';

interface Conteudo {
  readonly request: { readonly content: { readonly data?: Record<string, unknown> | null } };
}

const religarPeloAviso = (notificacao: Conteudo): void => {
  if (!ehAvisoDeGpsParado(notificacao.request.content.data)) return;
  void religarRastreamento('aviso').catch(() => undefined);
};

/**
 * O push `rota.gps_parado` religa o GPS quando chega com o app aberto e quando o motoboy toca nele.
 * Se o toque abriu o app do zero, quem religa é a abertura. No Expo Go não há push.
 */
function ouvirAvisoDeGpsParado(): () => void {
  let cancelar = (): void => undefined;
  let ativo = true;
  const ouvir = async (): Promise<void> => {
    const notificacoes = await moduloDeNotificacoes();
    if (notificacoes === null || !ativo) return;
    const recebido = notificacoes.addNotificationReceivedListener(religarPeloAviso);
    const tocado = notificacoes.addNotificationResponseReceivedListener((toque) =>
      religarPeloAviso(toque.notification),
    );
    cancelar = () => {
      recebido.remove();
      tocado.remove();
    };
  };
  void ouvir().catch(() => undefined);
  return () => {
    ativo = false;
    cancelar();
  };
}

/**
 * Com o turno aberto, religa o GPS ao abrir o app e ao voltar para ele (regras em `deveReligar`): o
 * sistema pode ter encerrado o serviço, e uma atualização do app só aplica as opções novas do GPS
 * quando ele é religado. Também religa no aviso de GPS parado da API. Fica no layout do app porque
 * as abas trocam com `router.replace`: um cuidado preso a uma tela só roda nela.
 */
export function useGpsDoTurno(turnoAberto: boolean): void {
  useEffect(() => {
    if (!turnoAberto) return;
    void religarRastreamento('abertura').catch(() => undefined);
    const assinatura = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') void religarRastreamento('volta').catch(() => undefined);
    });
    const pararDeOuvir = ouvirAvisoDeGpsParado();
    return () => {
      assinatura.remove();
      pararDeOuvir();
    };
  }, [turnoAberto]);
}
