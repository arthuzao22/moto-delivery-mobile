import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  iniciarRastreamento,
  pararRastreamento,
  pedirPermissao,
  situacaoDaPermissao,
  type SituacaoDaPermissao,
} from '@/gps/rastreamento';
import { emEconomiaDeBateria } from '@/gps/economia-de-bateria';
import { enviarFilaAntesDeLer } from '@/fila/envio-da-fila';
import { comPrazo, ESPERA_MAXIMA_DO_GPS_MS } from '@/fila/ordem-de-envio';
import { useAcaoDeCampo } from '@/fila/use-acao-de-campo';
import { agoraIso, novaChave } from './chave';
import { api } from './cliente';
import { dadosDe } from './executar';

const CHAVE_DO_INICIO = ['inicio'] as const;

/** GET /app/inicio: a fonte da tela inicial (documento 04 §2.5). Nenhuma tela guarda estado próprio. */
export function useInicio() {
  return useQuery({
    queryKey: CHAVE_DO_INICIO,
    queryFn: async () => {
      // No máximo uns segundos: com a fila lenta, o Início não fica esperando por ela.
      await comPrazo(
        enviarFilaAntesDeLer().catch(() => undefined),
        ESPERA_MAXIMA_DO_GPS_MS,
        undefined,
      );
      return dadosDe(api.GET('/app/inicio'));
    },
  });
}

export type Inicio = NonNullable<ReturnType<typeof useInicio>['data']>;

const idempotente = (prefixo: string) => ({ header: { 'Idempotency-Key': novaChave(prefixo) } });

/** O GPS só liga com a localização precisa e, fora do Expo Go, com o "o tempo todo". */
export class PermissaoDeLocalizacao extends Error {
  constructor(readonly situacao: Exclude<SituacaoDaPermissao, 'ok'>) {
    super(situacao);
    this.name = 'PermissaoDeLocalizacao';
  }
}

/**
 * No Android, com o app na economia de bateria o GPS para quando a tela apaga: o turno só abre fora
 * dela (com o turno aberto, o Início avisa sem bloquear).
 */
export class EconomiaDeBateria extends Error {
  constructor() {
    super('economia_de_bateria');
    this.name = 'EconomiaDeBateria';
  }
}

async function garantirPermissao(): Promise<void> {
  const atual = await situacaoDaPermissao();
  const situacao = atual === 'ok' ? atual : await pedirPermissao();
  if (situacao !== 'ok') throw new PermissaoDeLocalizacao(situacao);
  if (await emEconomiaDeBateria()) throw new EconomiaDeBateria();
}

/** Abrir, pausar, voltar e encerrar o turno. Depois de cada ação, o Início é lido de novo. */
export function useAcoesDoTurno() {
  const clienteDeConsultas = useQueryClient();
  const atualizar = async (): Promise<void> =>
    clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DO_INICIO });

  const abrir = useMutation({
    mutationFn: async () => {
      await garantirPermissao();
      await dadosDe(
        api.POST('/app/turnos/abrir', { params: idempotente('turno-abrir'), body: { eventoEm: agoraIso() } }),
      );
      await iniciarRastreamento();
    },
    onSettled: atualizar,
  });

  // Pausar, voltar e encerrar passam pela fila offline (M6): sem sinal, a tela já muda.
  const disponibilidade = useAcaoDeCampo(async (nova: 'disponivel' | 'pausa') => ({
    prefixo: 'disponibilidade',
    caminho: '/app/disponibilidade',
    corpo: { disponibilidade: nova, eventoEm: agoraIso() },
    grupo: 'turno',
    descricao: nova === 'pausa' ? 'Pausa' : 'Volta da pausa',
    avanco: { tipo: 'disponibilidade', valor: nova },
  }));

  const encerrar = useAcaoDeCampo(async () => ({
    prefixo: 'turno-fechar',
    caminho: '/app/turnos/fechar',
    corpo: { eventoEm: agoraIso() },
    grupo: 'turno',
    descricao: 'Encerrar turno',
    avanco: { tipo: 'encerrar_turno' },
    depois: pararRastreamento,
  }));

  return { abrir, disponibilidade, encerrar };
}
