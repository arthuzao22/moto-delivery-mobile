import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { BASE_DA_API, renovador } from '@/api/cliente';
import { lerTokens } from '@/sessao/armazem';
import { avisarSessaoPerdida } from '@/sessao/aviso-de-sessao';

/** Eventos que mudam o que o Início mostra: o app só invalida e lê o /app/inicio de novo. */
const EVENTOS_DO_INICIO = [
  'oferta.nova',
  'oferta.expirada',
  'oferta.retirada',
  'rota.atualizada',
  'rota.transferida',
  'entrega.atualizada',
  'turno.aberto',
  'turno.encerrado',
] as const;

/** O Socket.IO escuta na raiz do servidor, não em /api/v1. */
function origemDoServidor(): string | null {
  return BASE_DA_API === null ? null : BASE_DA_API.replace(/\/api\/v1$/, '');
}

function idDaOferta(dados: unknown): string | null {
  if (typeof dados !== 'object' || dados === null) return null;
  const id: unknown = Reflect.get(dados, 'id');
  return typeof id === 'string' ? id : null;
}

/** Espera para religar o socket quando a renovação do token não deu certo por falta de sinal. */
const ESPERA_PARA_RELIGAR_MS = 15_000;

/**
 * O handshake só diz `nao_autenticado`, inclusive com o token vencido: renova e tenta de novo. Com a
 * recusa do servidor o socket.io não reconecta sozinho; se a renovação falhou por falta de sinal,
 * `tentarDeNovo` religa mais tarde (antes, o tempo real morria até reiniciar o app).
 */
async function aoRecusarConexao(
  erro: Error,
  { religar, tentarDeNovo }: { religar: () => void; tentarDeNovo: () => void },
): Promise<void> {
  if (erro.message !== 'nao_autenticado') return;
  const renovacao = await renovador.renovar();
  if (renovacao.tipo === 'perdida') avisarSessaoPerdida();
  if (renovacao.tipo === 'renovada') religar();
  if (renovacao.tipo === 'sem_rede') tentarDeNovo();
}

/**
 * Tempo real com o turno aberto (documento 04 §2.6): o socket só invalida o Início. Uma oferta
 * nova com o app aberto já abre a tela da oferta. Com o app em segundo plano, quem avisa é o push.
 */
export function useTempoReal(ativo: boolean): void {
  const clienteDeConsultas = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    const origem = origemDoServidor();
    if (!ativo || origem === null) return;
    const socket = io(origem, {
      transports: ['websocket'],
      auth: (responder) => {
        void lerTokens().then((tokens) => responder({ token: tokens?.accessToken }));
      },
    });
    const atualizar = (): void => void clienteDeConsultas.invalidateQueries({ queryKey: ['inicio'] });
    EVENTOS_DO_INICIO.forEach((evento) => socket.on(evento, atualizar));
    socket.on('oferta.nova', (dados: unknown) => {
      const id = idDaOferta(dados);
      if (id !== null) router.push({ pathname: '/oferta/[id]', params: { id } });
    });
    socket.on('connect', atualizar);
    // A renovação pode terminar depois que o efeito acabou (turno fechado, saiu da conta): aí nada
    // religa, senão sobraria um socket conectado e sem ouvintes.
    let encerrado = false;
    let relogio: ReturnType<typeof setTimeout> | null = null;
    const religar = (): void => {
      if (!encerrado && !socket.connected) socket.connect();
    };
    const tentarDeNovo = (): void => {
      if (encerrado) return;
      if (relogio !== null) clearTimeout(relogio);
      relogio = setTimeout(() => {
        relogio = null;
        religar();
      }, ESPERA_PARA_RELIGAR_MS);
    };
    socket.on('connect_error', (erro) => void aoRecusarConexao(erro, { religar, tentarDeNovo }));
    return () => {
      encerrado = true;
      if (relogio !== null) clearTimeout(relogio);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [ativo, clienteDeConsultas, router]);
}
