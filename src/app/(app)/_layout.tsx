import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { useInicio } from '@/api/turno';
import { TelaDeLocalizacao } from '@/components/app/tela-de-localizacao';
import { useGpsDoTurno } from '@/gps/use-gps-do-turno';
import { useLocalizacaoObrigatoria } from '@/gps/use-localizacao-obrigatoria';
import { useFilaEmSegundoPlano } from '@/fila/use-fila-em-segundo-plano';
import { useAberturaPeloPush } from '@/notificacoes/use-abertura-pelo-push';
import { useTempoReal } from '@/tempo-real/use-tempo-real';

/**
 * Telas de quem está logado. O socket e o GPS ficam ligados enquanto o turno estiver aberto (o GPS é
 * religado aqui, em qualquer aba, se o sistema o tiver encerrado); a oferta abre em
 * tela cheia, sem o gesto de voltar do iOS (documento 05 §4.6), para não ser descartada sem querer.
 */
export default function LayoutDoApp(): ReactNode {
  const inicio = useInicio();
  const localizacao = useLocalizacaoObrigatoria();
  const turnoAberto = inicio.data?.turno?.status === 'aberto';
  useTempoReal(turnoAberto);
  useGpsDoTurno(turnoAberto);
  useAberturaPeloPush();
  useFilaEmSegundoPlano();
  // Sem localização ligada e permitida, nenhuma tela do app abre (a fila e o socket seguem acima).
  if (localizacao.bloqueio) {
    return <TelaDeLocalizacao bloqueio={localizacao.bloqueio} liberar={localizacao.liberar} />;
  }
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* As abas trocam sem animação, como numa barra de abas (documento 02 §1). */}
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Screen name="entregas" options={{ animation: 'none' }} />
      <Stack.Screen name="caixa" options={{ animation: 'none' }} />
      <Stack.Screen name="extrato" options={{ animation: 'none' }} />
      <Stack.Screen name="perfil" options={{ animation: 'none' }} />
      <Stack.Screen name="entrega/[id]/pagamento" options={{ presentation: 'modal' }} />
      <Stack.Screen name="ocorrencia" options={{ presentation: 'modal' }} />
      <Stack.Screen name="entrega/[id]/recusa" options={{ presentation: 'modal' }} />
      <Stack.Screen name="entrega/[id]/devolucao" options={{ presentation: 'modal' }} />
      <Stack.Screen
        name="oferta/[id]"
        options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', gestureEnabled: false }}
      />
    </Stack>
  );
}
