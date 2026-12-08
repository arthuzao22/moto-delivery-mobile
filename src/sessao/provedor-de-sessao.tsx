import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { novaChave } from '@/api/chave';
import { api } from '@/api/cliente';
import { dadosDe } from '@/api/executar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { esvaziar as esvaziarFila } from '@/fila/armazem-da-fila';
import { enviarFila, pararNovasTentativas } from '@/fila/envio-da-fila';
import { enviarPendentes, limparFila as limparFilaDoGps } from '@/gps/envio';
import { pararRastreamento } from '@/gps/rastreamento';
import {
  apagarSessao,
  dispositivoId,
  guardarTokens,
  lerTokenDePush,
  lerTokens,
  prepararArmazem,
} from './armazem';
import { ouvirSessaoPerdida } from './aviso-de-sessao';

/** `carregando` até ler o cofre: a splash espera, para não piscar a tela de login. */
export type SituacaoDaSessao = 'carregando' | 'anonima' | 'ativa';

interface Sessao {
  readonly situacao: SituacaoDaSessao;
  entrar(credenciais: { readonly email: string; readonly senha: string }): Promise<void>;
  sair(): Promise<void>;
  /** Exclui a conta na API (POST /app/conta/excluir) e só então esquece a sessão no aparelho. */
  excluirConta(senha: string): Promise<void>;
}

const ContextoDaSessao = createContext<Sessao | null>(null);

/**
 * Dono das ações e dos pontos de GPS que ficaram no aparelho quando a sessão caiu sozinha (refresh
 * recusado). Não é segredo: é o id do motoboy, para saber se quem entra de novo é o mesmo.
 */
const CHAVE_DO_DONO_DOS_PENDENTES = 'sessao.dono-dos-pendentes';

async function descartarPendentes(): Promise<void> {
  await limparFilaDoGps().catch(() => undefined);
  await esvaziarFila().catch(() => undefined);
  await AsyncStorage.removeItem(CHAVE_DO_DONO_DOS_PENDENTES).catch(() => undefined);
}

/**
 * Antes de guardar o login novo: se quem entra não é o motoboy da sessão que caiu, o que ficou na
 * fila some antes de existir um token com que enviar (os pontos de um nunca vão na conta do outro).
 */
async function prepararPendentes(motoboyId: string | null): Promise<void> {
  const dono = await AsyncStorage.getItem(CHAVE_DO_DONO_DOS_PENDENTES).catch(() => null);
  if (dono !== null && dono !== motoboyId) await descartarPendentes();
  await AsyncStorage.removeItem(CHAVE_DO_DONO_DOS_PENDENTES).catch(() => undefined);
}

/** Depois de guardar o login: o pagamento, a entrega e os pontos que ficaram seguem para a API. */
function enviarPendentesGuardados(): void {
  void enviarFila().catch(() => undefined);
  void enviarPendentes().catch(() => undefined);
}

/** Marca de quem são os pendentes; se nem isso der para guardar, eles são descartados. */
async function guardarDono(motoboyId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(CHAVE_DO_DONO_DOS_PENDENTES, motoboyId);
  } catch {
    await descartarPendentes();
  }
}

/** Sair funciona até sem rede: o que falhar no servidor expira sozinho; o aparelho esquece na hora. */
async function encerrarNoServidor(): Promise<void> {
  const tokenDePush = await lerTokenDePush();
  if (tokenDePush !== null) {
    await api.POST('/app/dispositivo/desativar', {
      params: { header: { 'Idempotency-Key': `sair-${tokenDePush}-${Date.now()}` } },
      body: { expoToken: tokenDePush },
    });
  }
  await api.POST('/auth/logout');
}

export function ProvedorDeSessao({ children }: { readonly children: ReactNode }): ReactNode {
  const clienteDeConsultas = useQueryClient();
  const [situacao, setSituacao] = useState<SituacaoDaSessao>('carregando');

  useEffect(() => {
    const iniciar = async (): Promise<void> => {
      try {
        await prepararArmazem();
        setSituacao((await lerTokens()) === null ? 'anonima' : 'ativa');
      } catch {
        setSituacao('anonima');
      }
    };
    void iniciar();
  }, []);

  /**
   * Sair (`manterPendentes` falso) descarta o que está na fila. A sessão que caiu sozinha não: o
   * motoboy não escolheu sair, e o que ele registrou sem sinal ainda vale depois de entrar de novo.
   */
  const esquecer = useCallback(
    async (manterPendentes: boolean) => {
      const tokens = await lerTokens().catch(() => null);
      // Sessão que caiu sem token guardado: outro aviso de sessão perdida já tratou (as chamadas em
      // voo tomam 401 em sequência); repetir aqui apagaria o que o primeiro decidiu guardar.
      if (manterPendentes && tokens === null) return;
      const motoboyId = tokens?.motoboyId ?? null;
      pararNovasTentativas();
      await pararRastreamento().catch(() => undefined);
      if (manterPendentes && motoboyId !== null) await guardarDono(motoboyId);
      else await descartarPendentes();
      await apagarSessao();
      clienteDeConsultas.clear();
      setSituacao('anonima');
    },
    [clienteDeConsultas],
  );

  useEffect(() => ouvirSessaoPerdida(() => void esquecer(true)), [esquecer]);

  const entrar = useCallback<Sessao['entrar']>(async ({ email, senha }) => {
    const corpo = { email: email.trim(), senha, dispositivoId: await dispositivoId() };
    const tokens = await dadosDe(api.POST('/auth/app/login', { body: corpo }));
    await prepararPendentes(tokens.motoboyId);
    await guardarTokens(tokens);
    enviarPendentesGuardados();
    setSituacao('ativa');
  }, []);

  const sair = useCallback(async () => {
    await encerrarNoServidor().catch(() => undefined);
    await esquecer(false);
  }, [esquecer]);

  // A API já derrubou as sessões e apagou o token de push: aqui só falta esquecer o aparelho.
  // Erro (senha errada, turno aberto) sobe para a tela e a sessão continua.
  const excluirConta = useCallback(
    async (senha: string) => {
      const cabecalho = { 'Idempotency-Key': novaChave('excluir-conta') };
      await dadosDe(api.POST('/app/conta/excluir', { params: { header: cabecalho }, body: { senha } }));
      await esquecer(false);
    },
    [esquecer],
  );

  const valor = useMemo<Sessao>(
    () => ({ situacao, entrar, sair, excluirConta }),
    [situacao, entrar, sair, excluirConta],
  );
  return <ContextoDaSessao.Provider value={valor}>{children}</ContextoDaSessao.Provider>;
}

export function useSessao(): Sessao {
  const sessao = useContext(ContextoDaSessao);
  if (sessao === null) throw new Error('useSessao fora do ProvedorDeSessao');
  return sessao;
}
