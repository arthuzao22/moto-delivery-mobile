import { MapPin } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import type { ParadaNoMapa } from '@/lib/marcadores-da-rota';
import { useCores } from '@/lib/provedor-de-tema';

/** Altura do mapa no topo do Início em rota: dá para ler a rota sem empurrar as paradas da tela. */
export const ALTURA_DO_ESPACO_DO_MAPA = 180;

/**
 * O topo do Início durante a rota: o próximo destino em texto. O mapa com a posição do aparelho, a
 * coleta e as paradas entra na versão 1.1.0 (código nativo).
 */
export function EspacoDoMapa({
  rotulo,
  endereco,
}: {
  /** "Restaurante", "Próxima parada". */
  readonly rotulo: string;
  readonly endereco: string | null;
  readonly paradas: readonly ParadaNoMapa[];
}): ReactNode {
  return (
    <View
      className="mx-4 mt-4 justify-center rounded-2xl border border-border bg-card px-4"
      style={{ minHeight: ALTURA_DO_ESPACO_DO_MAPA }}
    >
      <ProximoDestino rotulo={rotulo} endereco={endereco} />
    </View>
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
