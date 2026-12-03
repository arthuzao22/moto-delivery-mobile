import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, type ReactNode } from 'react';
import { BackHandler } from 'react-native';
import { TelaDeLocalizacao } from '@/components/app/tela-de-localizacao';
import { useLocalizacaoDoApp } from '@/gps/contexto-da-localizacao';

/**
 * Bloqueio de localização como tela em tela cheia, por cima de tudo (também das telas modais do
 * iPhone, como o pagamento e a oferta), sem desmontar as telas de baixo: o que estava sendo digitado
 * continua lá quando a localização volta. O voltar do Android não a fecha.
 */
export default function BloqueioDeLocalizacao(): ReactNode {
  const router = useRouter();
  const navegacao = useNavigation();
  const { bloqueio, liberar } = useLocalizacaoDoApp();

  useFocusEffect(
    useCallback(() => {
      const assinatura = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => assinatura.remove();
    }, []),
  );

  // Liberado: esta tela tira a si mesma (o `goBack` da própria tela leva a rota dela). Pode haver
  // duas cópias na pilha (uma oferta abriu por cima do bloqueio); com o `router.back()` global cada
  // uma tiraria a tela do topo, e a oferta sumiria junto.
  const liberado = bloqueio === null;
  useEffect(() => {
    if (!liberado) return;
    if (navegacao.canGoBack()) navegacao.goBack();
    else router.replace('/');
  }, [liberado, navegacao, router]);

  if (bloqueio === null || bloqueio === undefined) return null;
  return <TelaDeLocalizacao bloqueio={bloqueio} liberar={liberar} />;
}
