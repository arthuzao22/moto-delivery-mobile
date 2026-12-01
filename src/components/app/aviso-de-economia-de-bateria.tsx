import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { AVISO_DE_BATERIA } from '@/gps/aviso-de-bateria';
import { abrirEconomiaDeBateria } from '@/gps/economia-de-bateria';
import { useEconomiaDeBateria } from '@/gps/use-economia-de-bateria';

/**
 * Com o turno aberto e o app na economia de bateria (Android): avisa sem bloquear, com o caminho
 * para o ajuste. Some sozinho quando o motoboy volta dos Ajustes com o app fora da economia.
 */
export function AvisoDeEconomiaDeBateria({ turnoAberto }: { readonly turnoAberto: boolean }): ReactNode {
  const emEconomia = useEconomiaDeBateria(turnoAberto);
  if (!emEconomia) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      className="gap-3 rounded-2xl border border-destructive bg-card p-4"
    >
      <Text variante="tituloDeCard">{AVISO_DE_BATERIA.titulo}</Text>
      <Text variante="secundario">{AVISO_DE_BATERIA.texto}</Text>
      <Button variante="secundario" onPress={() => void abrirEconomiaDeBateria()}>
        <Text>{AVISO_DE_BATERIA.botao}</Text>
      </Button>
    </View>
  );
}
