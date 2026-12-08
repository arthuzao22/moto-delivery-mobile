import Constants, { ExecutionEnvironment } from 'expo-constants';
import { lazy, Suspense, type ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import type { PropsDoMapa } from './mapa-maplibre';

/**
 * O MapLibre é módulo nativo e não existe no Expo Go: lá o Início mostra um aviso e, em rota, a
 * `reserva` (o próximo destino em texto). O import é tardio para o Expo Go nem carregar o módulo.
 */
const NO_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

const MapaMapLibre = lazy(() =>
  import('./mapa-maplibre').then((modulo) => ({ default: modulo.MapaDoInicio })),
);

const MOLDURA = 'overflow-hidden rounded-2xl border border-border bg-secondary';

export function MapaDoInicio(props: PropsDoMapa): ReactNode {
  const { altura, reserva, paradas, className } = props;
  if (NO_EXPO_GO) {
    // A reserva de sinal ("ele volta quando o sinal voltar") engana no Expo Go; em rota ela traz o
    // próximo destino, que continua útil.
    const emRota = paradas !== undefined && paradas.length > 0;
    return (
      <View className={cn(MOLDURA, className)} style={{ height: altura }}>
        <View className="flex-1 justify-end gap-2 p-4">
          {emRota ? reserva : null}
          <Text variante="secundario">O mapa não aparece no Expo Go, só no app instalado.</Text>
        </View>
      </View>
    );
  }
  return (
    <Suspense fallback={<View className={cn(MOLDURA, className)} style={{ height: altura }} />}>
      <MapaMapLibre {...props} />
    </Suspense>
  );
}
