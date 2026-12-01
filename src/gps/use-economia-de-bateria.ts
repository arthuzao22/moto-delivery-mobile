import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { emEconomiaDeBateria } from './economia-de-bateria';

/**
 * Se o app está na economia de bateria, conferido ao montar e a cada volta para o app (o motoboy
 * volta dos Ajustes depois de mudar). Com `ativo` falso, nem confere e responde `false`.
 */
export function useEconomiaDeBateria(ativo: boolean): boolean {
  const [emEconomia, setEmEconomia] = useState(false);

  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    const conferir = (): void => {
      void emEconomiaDeBateria().then((valor) => {
        if (vivo) setEmEconomia(valor);
      });
    };
    conferir();
    const assinatura = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') conferir();
    });
    return () => {
      vivo = false;
      assinatura.remove();
    };
  }, [ativo]);

  return ativo && emEconomia;
}
