import { createContext, useContext, type ReactNode } from 'react';
import type { LocalizacaoObrigatoria } from './use-localizacao-obrigatoria';

const Contexto = createContext<LocalizacaoObrigatoria | null>(null);

/** A conferência da localização roda uma vez, no layout; a tela de bloqueio lê daqui. */
export function ProvedorDaLocalizacao({
  valor,
  children,
}: {
  readonly valor: LocalizacaoObrigatoria;
  readonly children: ReactNode;
}): ReactNode {
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useLocalizacaoDoApp(): LocalizacaoObrigatoria {
  const valor = useContext(Contexto);
  if (valor === null) throw new Error('useLocalizacaoDoApp fora do ProvedorDaLocalizacao');
  return valor;
}
