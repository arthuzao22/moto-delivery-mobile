import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useItemDoInicio } from '@/api/item-do-inicio';
import { BarraDeAcao } from '@/components/app/barra-de-acao';
import { BuscaDoItem } from '@/components/app/comum/busca-do-item';
import { FaixaDoTopo } from '@/components/app/faixa-do-topo';
import { DetalheDaParada } from '@/components/app/rota/parada-da-vez';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

/**
 * Uma parada da rota em detalhe (decisão de 03/12/2026): o Início mostra o resumo e cada parada
 * abre aqui, numa tela empilhada com voltar. Os dados saem do /app/inicio (cache e avanço
 * otimista da fila incluídos), como o pagamento e a recusa.
 */
export default function TelaDaParada(): ReactNode {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const voltar = (): void => (router.canGoBack() ? router.back() : router.replace('/'));
  const busca = useItemDoInicio((inicio) => {
    const rota = inicio.rotaAtiva;
    return rota !== null && rota.paradas.some((parada) => parada.entregaId === id) ? rota : null;
  });
  const codigo =
    busca.situacao === 'encontrado'
      ? busca.item.paradas.find((parada) => parada.entregaId === id)?.codigo
      : undefined;
  return (
    <View className="flex-1 bg-background">
      <FaixaDoTopo titulo={codigo === undefined ? 'Parada' : `Parada ${codigo}`} aoVoltar={voltar} />
      {busca.situacao === 'encontrado' ? <DetalheDaParada rota={busca.item} entregaId={id} /> : null}
      {busca.situacao === 'nao_encontrado' ? (
        <>
          <View accessibilityLiveRegion="polite" className="flex-1 justify-center gap-2 px-4">
            <Text variante="titulo">Esta entrega saiu da sua rota</Text>
            <Text variante="secundario">
              A rota pode ter terminado ou a entrega foi retirada dela. Confira no Início.
            </Text>
          </View>
          <BarraDeAcao>
            <Button onPress={voltar}>
              <Text>Voltar ao Início</Text>
            </Button>
          </BarraDeAcao>
        </>
      ) : null}
      {busca.situacao === 'buscando' || busca.situacao === 'falhou' ? (
        <BuscaDoItem busca={busca} oQue="a parada" rotuloDoVoltar="Voltar" aoVoltar={voltar} />
      ) : null}
    </View>
  );
}
