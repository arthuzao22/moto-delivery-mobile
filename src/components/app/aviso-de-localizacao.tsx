import { MapPin } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { NOME_DO_PRODUTO } from '@/lib/marca';
import { useCores } from '@/lib/provedor-de-tema';

/**
 * Divulgação exigida pelo Google Play antes do pedido de localização em segundo plano: o que é
 * coletado, para quê e que segue com o app fechado. O mesmo texto vai na declaração do Play Console
 * e nas notas da revisão da Apple. O botão diz "Continuar", não "Permitir" (Apple 5.1.1(iv)): quem
 * pergunta é o sistema, logo depois. Sem `cancelar` (iOS) não há "Agora não": a Apple exige que o aviso
 * leve sempre ao pedido do sistema, onde a pessoa pode recusar.
 */
export const TEXTO_DA_DIVULGACAO = `O ${NOME_DO_PRODUTO} coleta a localização do seu celular para mostrar à central e aos restaurantes parceiros onde você está e para registrar o trajeto das entregas, inclusive com o app fechado ou fora de uso. A coleta acontece só enquanto o turno estiver aberto e para quando você encerra o turno.`;

const TAMANHO_DO_ICONE = 22;

export function AvisoDeLocalizacao({
  continuar,
  cancelar,
}: {
  readonly continuar: () => void;
  readonly cancelar?: () => void;
}): ReactNode {
  const cores = useCores();
  return (
    <View accessibilityLiveRegion="polite" className="gap-4 rounded-2xl border border-border bg-card p-4">
      <View className="flex-row items-center gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
          <MapPin color={cores.brandText} size={TAMANHO_DO_ICONE} />
        </View>
        <Text variante="titulo" className="flex-1">
          Sua localização no turno
        </Text>
      </View>
      <Text variante="secundario">{TEXTO_DA_DIVULGACAO}</Text>
      <Text variante="secundario">
        A seguir, o celular vai pedir a permissão. Escolha a localização precisa e, quando perguntar,
        &quot;Permitir o tempo todo&quot;.
      </Text>
      <View className="gap-2">
        <Button onPress={continuar}>
          <Text>Continuar</Text>
        </Button>
        {cancelar === undefined ? null : (
          <Button variante="fantasma" onPress={cancelar}>
            <Text>Agora não</Text>
          </Button>
        )}
      </View>
    </View>
  );
}
