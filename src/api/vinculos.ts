import { useQuery } from '@tanstack/react-query';
import { api } from './cliente';
import { dadosDe } from './executar';

/**
 * GET /app/vinculos: os restaurantes parceiros a que a empresa vinculou o motoboy. Eles veem a
 * localização dele durante o turno, fora da pausa (transparência da LGPD, no Perfil).
 */
export function useVinculos() {
  return useQuery({ queryKey: ['vinculos'], queryFn: async () => dadosDe(api.GET('/app/vinculos')) });
}

export type Vinculo = NonNullable<ReturnType<typeof useVinculos>['data']>[number];
