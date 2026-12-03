import * as Battery from 'expo-battery';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { api } from '@/api/cliente';
import { dadosDe } from '@/api/executar';
import { enviarPendentes, guardarPontos } from './envio';
import { afinar, INTERVALO_ENTRE_PONTOS_MS, pontoDe, semPosicoesAntigas } from './fila-de-pontos';
import { deveReligar, type Momento } from './religar';

export const TAREFA_DO_GPS = 'gps-do-turno';

/**
 * Um ponto a cada 15 s, por tempo e não por distância: na entrega o motoboy fica parado (no portão,
 * subindo o prédio) e, com um mínimo de metros, nenhum ponto chegaria e a central acharia que o GPS
 * morreu. O Android respeita o intervalo; o iOS não tem intervalo e manda vários pontos por segundo
 * (juntados pelo `deferredUpdatesInterval`), então `afinar` guarda no máximo um a cada ~15 s.
 */
const INTERVALO_MS = 15_000;
const DISTANCIA_M = 0;
const ENVIO_MINIMO_MS = 15_000;
const CEM = 100;

let ultimoEnvio = 0;
/** Instante (ms) do último ponto guardado; zera se o sistema recriar o contexto JS (só sobra um ponto). */
let ultimoGuardadoEm: number | null = null;
let assinaturaNoExpoGo: Location.LocationSubscription | null = null;
/**
 * Instante (ms) em que o GPS foi ligado, só até a primeira entrega de posições: é nela que vem a
 * posição guardada de antes. Depois volta a `null` e nada é filtrado (com o relógio do celular
 * errado, comparar todo ponto com ele descartaria posições boas).
 */
let ligadoEm: number | null = null;

async function bateriaPct(): Promise<number | null> {
  const nivel = await Battery.getBatteryLevelAsync().catch(() => -1);
  return nivel < 0 ? null : Math.round(nivel * CEM);
}

/**
 * Guarda os pontos e manda no máximo um lote a cada 15 s: o rádio do celular gasta bateria.
 * 'turno_fechado' quer dizer que nem os pontos mais novos cabem num turno (o turno acabou, talvez
 * pela central): o GPS para. A fila já saiu inteira; nada válido é descartado.
 */
export async function receberPontos(locais: readonly Location.LocationObject[]): Promise<void> {
  const recentes = semPosicoesAntigas(locais, ligadoEm);
  ligadoEm = null;
  const afinados = afinar(recentes, ultimoGuardadoEm);
  ultimoGuardadoEm = afinados.ultimoGuardadoEm;
  if (afinados.mantidos.length === 0) return;
  const bateria = await bateriaPct();
  await guardarPontos(afinados.mantidos.map((local) => pontoDe(local, bateria)));
  if (Date.now() - ultimoEnvio < ENVIO_MINIMO_MS) return;
  ultimoEnvio = Date.now();
  if ((await enviarPendentes()) === 'turno_fechado' && (await turnoFechadoNaApi())) await pararRastreamento();
}

/**
 * Confere com a API antes de desligar o GPS por um 422: o lote pode ter sido recusado só por ter
 * pontos de antes da abertura. Sem resposta, o GPS segue ligado (desligar sem ter certeza deixava o
 * motoboy sumido do mapa pelo resto do turno).
 */
async function turnoFechadoNaApi(): Promise<boolean> {
  try {
    const { turno } = await dadosDe(api.GET('/app/inicio'));
    return turno === null || turno.status !== 'aberto';
  } catch {
    return false;
  }
}

/** Precisa estar no escopo do módulo: o sistema acorda o app só para rodar esta tarefa. */
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TAREFA_DO_GPS, async ({ data, error }) => {
  if (error !== null || data === undefined) return;
  await receberPontos(data.locations);
});

/** No Expo Go do Android não há localização em segundo plano: só com o app aberto. */
export function segundoPlanoDisponivel(): boolean {
  return Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
}

export type SituacaoDaPermissao = 'ok' | 'negada' | 'sem_segundo_plano' | 'aproximada';

/**
 * A API descarta ponto com precisão pior que 100 m: com a localização aproximada, o motoboy sumiria
 * do mapa sem ninguém saber por quê. Por isso a aproximada impede abrir o turno (documento 05 §4.2).
 */
function precisa(permissao: Location.LocationPermissionResponse): boolean {
  if (Platform.OS === 'android') return permissao.android?.accuracy !== 'coarse';
  return permissao.ios?.accuracy !== 'reduced';
}

export async function situacaoDaPermissao(): Promise<SituacaoDaPermissao> {
  const primeiroPlano = await Location.getForegroundPermissionsAsync();
  if (!primeiroPlano.granted) return 'negada';
  if (!precisa(primeiroPlano)) return 'aproximada';
  if (!segundoPlanoDisponivel()) return 'ok';
  const segundoPlano = await Location.getBackgroundPermissionsAsync();
  return segundoPlano.granted ? 'ok' : 'sem_segundo_plano';
}

/** Em duas etapas: "durante o uso" e depois "o tempo todo" (no Android 11+, só em Ajustes). */
export async function pedirPermissao(): Promise<SituacaoDaPermissao> {
  const primeiroPlano = await Location.requestForegroundPermissionsAsync();
  if (!primeiroPlano.granted) return 'negada';
  if (!precisa(primeiroPlano)) return 'aproximada';
  if (!segundoPlanoDisponivel()) return 'ok';
  const segundoPlano = await Location.requestBackgroundPermissionsAsync();
  return segundoPlano.granted ? 'ok' : 'sem_segundo_plano';
}

/**
 * Geração do GPS: sobe a cada `pararRastreamento`. Quem vai ligar guarda a geração antes dos `await`;
 * se ela mudou no meio (o turno foi encerrado enquanto conferia a permissão), não liga, ou desliga
 * logo depois de ligar. Sem isso, um religar atrasado deixaria o GPS ligado depois do encerramento.
 */
let geracao = 0;
/** As opções atuais já foram passadas ao GPS neste processo (religar refaz o pedido de posição). */
let opcoesAplicadas = false;

async function iniciarNoExpoGo(minha: number): Promise<void> {
  if (assinaturaNoExpoGo !== null) return;
  const assinatura = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.High, timeInterval: INTERVALO_MS, distanceInterval: DISTANCIA_M },
    (local) => void receberPontos([local]),
  );
  if (geracao !== minha) return assinatura.remove();
  assinaturaNoExpoGo = assinatura;
  opcoesAplicadas = true;
}

async function desligarTarefa(): Promise<void> {
  const ligado = await Location.hasStartedLocationUpdatesAsync(TAREFA_DO_GPS).catch(() => false);
  if (ligado) await Location.stopLocationUpdatesAsync(TAREFA_DO_GPS);
}

/**
 * Chamar com a tarefa já ligada é seguro: o expo-location (Android e iOS) só troca as opções da
 * tarefa existente e refaz o pedido de posição; no Android também sobe de novo o serviço em primeiro
 * plano se o sistema o tiver encerrado.
 */
async function ligar(minha: number): Promise<void> {
  if (geracao !== minha) return;
  ligadoEm = Date.now();
  if (!segundoPlanoDisponivel()) return iniciarNoExpoGo(minha);
  await Location.startLocationUpdatesAsync(TAREFA_DO_GPS, {
    accuracy: Location.Accuracy.High,
    timeInterval: INTERVALO_MS,
    distanceInterval: DISTANCIA_M,
    // iOS: junta os pontos e acorda o JS uma vez a cada ~14 s, não a cada segundo.
    deferredUpdatesInterval: INTERVALO_ENTRE_PONTOS_MS,
    // iOS: sem isso, o GPS pausa quando a moto para no semáforo.
    pausesUpdatesAutomatically: false,
    activityType: Location.ActivityType.OtherNavigation,
    showsBackgroundLocationIndicator: true,
    // Android: a notificação fixa é obrigatória para o serviço em primeiro plano.
    foregroundService: {
      notificationTitle: 'Turno aberto',
      notificationBody: 'A central vê sua posição enquanto o turno estiver aberto.',
      // O serviço segue quando o motoboy tira o app da lista de recentes.
      killServiceOnDestroy: false,
    },
  });
  if (geracao !== minha) return desligarTarefa();
  opcoesAplicadas = true;
}

/** Liga o GPS do turno, logo depois de abrir o turno na API. */
export async function iniciarRastreamento(): Promise<void> {
  await ligar(geracao);
}

async function gpsLigado(): Promise<boolean> {
  if (!segundoPlanoDisponivel()) return assinaturaNoExpoGo !== null;
  return Location.hasStartedLocationUpdatesAsync(TAREFA_DO_GPS).catch(() => false);
}

/**
 * Com o turno aberto, religa o GPS ao abrir o app ou ao voltar para ele, quando `deveReligar` manda
 * (o sistema o encerrou, ou as opções de uma atualização ainda não foram aplicadas neste processo).
 */
export async function religarRastreamento(momento: Momento): Promise<void> {
  const minha = geracao;
  if ((await situacaoDaPermissao()) !== 'ok') return;
  if (!deveReligar(momento, { ligado: await gpsLigado(), opcoesAplicadas })) return;
  await ligar(minha);
}

/**
 * Desliga o GPS. Os pontos que sobraram ficam na fila: a API os associa ao turno do instante em
 * que foram registrados, então o trajeto até o encerramento (inclusive offline) entra na trilha.
 * Eles saem agora, se houver sinal, ou quando o sinal voltar.
 */
export async function pararRastreamento(): Promise<void> {
  geracao += 1;
  opcoesAplicadas = false;
  assinaturaNoExpoGo?.remove();
  assinaturaNoExpoGo = null;
  await desligarTarefa();
  void enviarPendentes().catch(() => undefined);
}
