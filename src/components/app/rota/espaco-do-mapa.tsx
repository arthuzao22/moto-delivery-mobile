import { MapPin } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { MapaDoInicio } from '@/components/app/mapa/mapa-do-inicio';
import { Text } from '@/components/ui/text';
import type { ParadaNoMapa } from '@/lib/marcadores-da-rota';
import { useCores } from '@/lib/provedor-de-tema';

/** Altura do mapa no topo do Início em rota: dá para ler a rota sem empurrar as paradas da tela. */
export const ALTURA_DO_ESPACO_DO_MAPA = 180;

/**
 * O topo do Início durante a rota: o mapa (OpenStreetMap, decisão de 03/12/2026) com a posição do
 * aparelho, a coleta e as paradas. Sem sinal ou se o mapa falhar, o próximo destino em texto.
 */
export function EspacoDoMapa({
  rotulo,
  endereco,
  paradas,
}: {
  /** "Restaurante", "Próxima parada". */
  readonly rotulo: string;
  readonly endereco: string | null;
  readonly paradas: readonly ParadaNoMapa[];
}): ReactNode {
  return (
    <MapaDoInicio
      className="mx-4 mt-4"
      altura={ALTURA_DO_ESPACO_DO_MAPA}
      paradas={paradas}
      reserva={<ProximoDestino rotulo={rotulo} endereco={endereco} />}
    />
  );
}

function ProximoDestino({
  rotulo,
  endereco,
}: {
  readonly rotulo: string;
  readonly endereco: string | null;
}): ReactNode {
  const cores = useCores();
  return (
    <View accessible accessibilityLabel={`${rotulo}: ${endereco ?? 'sem endereço'}`} className="gap-1">
      <View className="flex-row items-center gap-2">
        <MapPin color={cores.brandText} size={18} strokeWidth={2} />
        <Text variante="eyebrow">{rotulo}</Text>
      </View>
      <Text numberOfLines={2}>{endereco ?? 'Endereço não informado'}</Text>
    </View>
  );
}
