import { Stack, usePathname, useRouter } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { useInicio } from '@/api/turno';
import { ProvedorDaLocalizacao } from '@/gps/contexto-da-localizacao';
import { useGpsDoTurno } from '@/gps/use-gps-do-turno';
import { useLocalizacaoObrigatoria } from '@/gps/use-localizacao-obrigatoria';
import { useFilaEmSegundoPlano } from '@/fila/use-fila-em-segundo-plano';
import { useAberturaPeloPush } from '@/notificacoes/use-abertura-pelo-push';
import { useTempoReal } from '@/tempo-real/use-tempo-real';

const TELA_DE_BLOQUEIO = '/localizacao';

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
  // Só com o turno aberto: fora dele o app não usa a localização, e as lojas não aceitam um app que
  // trava inteiro sem uma permissão (Apple 5.1.1; Google, localização em segundo plano).
  useBloqueioPorCima(turnoAberto && localizacao.bloqueio !== null && localizacao.bloqueio !== undefined);
  return (
    <ProvedorDaLocalizacao valor={localizacao}>
      <Stack screenOptions={{ headerShown: false }}>
        {/* As abas trocam sem animação, como numa barra de abas (documento 02 §1). */}
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="entregas" options={{ animation: 'none' }} />
        <Stack.Screen name="caixa" options={{ animation: 'none' }} />
        <Stack.Screen name="extrato" options={{ animation: 'none' }} />
        <Stack.Screen name="perfil" options={{ animation: 'none' }} />
        {/* A parada em detalhe: tela empilhada com voltar, aberta pelo resumo da rota no Início. */}
        <Stack.Screen name="entrega/[id]/index" />
        <Stack.Screen name="entrega/[id]/pagamento" options={{ presentation: 'modal' }} />
        <Stack.Screen name="ocorrencia" options={{ presentation: 'modal' }} />
        <Stack.Screen name="excluir-conta" options={{ presentation: 'modal' }} />
        <Stack.Screen name="entrega/[id]/recusa" options={{ presentation: 'modal' }} />
        <Stack.Screen name="entrega/[id]/devolucao" options={{ presentation: 'modal' }} />
        <Stack.Screen
          name="oferta/[id]"
          options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', gestureEnabled: false }}
        />
        <Stack.Screen
          name="localizacao"
          options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }}
        />
      </Stack>
    </ProvedorDaLocalizacao>
  );
}

/**
 * Com o turno aberto e sem localização ligada e permitida, nenhuma tela do app pode ser usada (a fila
 * e o socket seguem acima). O bloqueio é uma tela empilhada por cima de tudo, inclusive das modais do iPhone, sem
 * desmontar as de baixo: desligar o GPS por um instante não apaga o pagamento que estava sendo
 * digitado. Se outra tela abrir por cima dele (oferta pelo socket), o bloqueio volta para o topo.
 */
function useBloqueioPorCima(bloqueado: boolean): void {
  const router = useRouter();
  const caminho = usePathname();
  const abrindo = useRef(false);
  useEffect(() => {
    if (caminho === TELA_DE_BLOQUEIO || !bloqueado) abrindo.current = false;
    if (!bloqueado || caminho === TELA_DE_BLOQUEIO || abrindo.current) return;
    abrindo.current = true;
    router.push({ pathname: TELA_DE_BLOQUEIO });
  }, [bloqueado, caminho, router]);
}
