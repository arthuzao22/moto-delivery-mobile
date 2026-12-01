import * as Battery from 'expo-battery';
import { Linking, Platform } from 'react-native';
import { segundoPlanoDisponivel } from './rastreamento';

/**
 * Só no Android e fora do Expo Go (lá não há GPS em segundo plano). Se a leitura falhar, conta como
 * fora da economia: um erro do aparelho não pode impedir o turno.
 */
export async function emEconomiaDeBateria(): Promise<boolean> {
  if (Platform.OS !== 'android' || !segundoPlanoDisponivel()) return false;
  return Battery.isBatteryOptimizationEnabledAsync().catch(() => false);
}

/**
 * A lista "Otimização de bateria" do sistema. Não usa o pedido direto de exceção
 * (REQUEST_IGNORE_BATTERY_OPTIMIZATIONS): exige permissão no manifesto e a Play restringe o uso.
 * Aparelho sem essa tela cai nos Ajustes do app.
 */
export async function abrirEconomiaDeBateria(): Promise<void> {
  await Linking.sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS').catch(async () =>
    Linking.openSettings(),
  );
}
