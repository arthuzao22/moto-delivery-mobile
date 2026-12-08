import {
  Camera,
  LocationManager,
  Map as MapaMapLibre,
  Marker,
  UserLocation,
  useCurrentPosition,
  type CameraRef,
} from '@maplibre/maplibre-react-native';
import Constants from 'expo-constants';
import { useIsFocused } from 'expo-router';
import { LocateFixed, Store } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useSemSinal } from '@/fila/conexao';
import { aparenciaDoEstado } from '@/lib/estados-da-entrega';
import { ATRIBUICAO_DO_MAPA, estilosDoMapa } from '@/lib/mapa';
import {
  assinaturaDosPontos,
  enquadramento,
  marcadoresDaRota,
  type Coordenada,
  type Enquadramento,
  type MarcadorDaRota,
  type ParadaNoMapa,
} from '@/lib/marcadores-da-rota';
import { useCores, useTema } from '@/lib/provedor-de-tema';
import { cn } from '@/lib/utils';

const ESTILOS = estilosDoMapa(Constants.expoConfig?.extra);
/** A bolinha anda a cada 10 m: mais que isso só gasta bateria (o GPS do turno é outro, o do envio). */
const DESLOCAMENTO_MINIMO = 10;
const ZOOM_EM_MIM = 16;
const MARGEM = { top: 32, right: 32, bottom: 32, left: 32 };
const SEM_PARADAS: readonly ParadaNoMapa[] = [];

type SituacaoDoMapa = 'carregando' | 'pronto' | 'erro';

/**
 * A posição do mapa só vale com o Início na frente: com outra tela por cima (a entrega) ou com o app
 * em segundo plano, a bolinha para de pedir GPS. No iOS o gerenciador nativo do mapa não pausa
 * sozinho; o GPS do turno é outro e continua.
 */
function usePosicaoVisivel(): boolean {
  const focado = useIsFocused();
  const [ativo, setAtivo] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const assinatura = AppState.addEventListener('change', (estado) => setAtivo(estado === 'active'));
    return () => assinatura.remove();
  }, []);
  return focado && ativo;
}

/** A última posição conhecida para enquadrar; se o GPS falhar, enquadra só os lugares. */
async function posicaoParaEnquadrar(): Promise<Coordenada | null> {
  try {
    const atual = await LocationManager.getCurrentPosition();
    return atual === undefined ? null : { lat: atual.coords.latitude, lng: atual.coords.longitude };
  } catch {
    return null;
  }
}

function moverCamera(camera: CameraRef | null, alvo: Enquadramento | null): void {
  if (camera === null || alvo === null) return;
  try {
    if (alvo.tipo === 'centro') {
      camera.easeTo({ center: [alvo.centro[0], alvo.centro[1]], zoom: ZOOM_EM_MIM - 1, duration: 600 });
      return;
    }
    const [oeste, sul, leste, norte] = alvo.limites;
    camera.fitBounds([oeste, sul, leste, norte], { padding: MARGEM, duration: 600, easing: 'ease' });
  } catch {
    // A câmera nativa ainda não existe (mapa desmontando): fica onde está.
  }
}

/**
 * O mapa do Início (decisão de 03 e 04/12/2026): OpenStreetMap pelo OpenFreeMap, a posição do
 * aparelho direto do GPS local (não passa pelo servidor) e, em rota, a coleta e as paradas com o
 * status. Sem sinal ou com falha ao carregar, mostra a `reserva` (o próximo destino em texto).
 */
export interface PropsDoMapa {
  readonly paradas?: readonly ParadaNoMapa[];
  readonly altura: number;
  /** O que aparece no lugar do mapa sem sinal ou com erro. */
  readonly reserva: ReactNode;
  readonly className?: string;
}

export function MapaDoInicio({ paradas = SEM_PARADAS, altura, reserva, className }: PropsDoMapa): ReactNode {
  const semSinal = useSemSinal();
  const [situacao, setSituacao] = useState<SituacaoDoMapa>('carregando');
  const [tentativa, setTentativa] = useState(0);
  const mostrarReserva = situacao === 'erro' || (semSinal && situacao !== 'pronto');
  return (
    <View
      className={cn('overflow-hidden rounded-2xl border border-border bg-secondary', className)}
      style={{ height: altura }}
    >
      {mostrarReserva ? (
        <View className="flex-1 justify-end gap-2 p-4">
          {reserva}
          {situacao === 'erro' && !semSinal ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tentar carregar o mapa de novo"
              onPress={() => {
                setSituacao('carregando');
                setTentativa((atual) => atual + 1);
              }}
              className="min-h-11 justify-center self-start active:opacity-70"
            >
              <Text className="font-semibold text-brand-text">Tentar carregar o mapa</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <MapaComPosicao
          key={tentativa}
          paradas={paradas}
          situacao={situacao}
          aoCarregar={() => setSituacao('pronto')}
          aoFalhar={() => setSituacao('erro')}
        />
      )}
    </View>
  );
}

function MapaComPosicao({
  paradas,
  situacao,
  aoCarregar,
  aoFalhar,
}: {
  readonly paradas: readonly ParadaNoMapa[];
  readonly situacao: SituacaoDoMapa;
  readonly aoCarregar: () => void;
  readonly aoFalhar: () => void;
}): ReactNode {
  const { esquema } = useTema();
  const cores = useCores();
  const camera = useRef<CameraRef>(null);
  const visivel = usePosicaoVisivel();
  const posicao = useCurrentPosition({ enabled: visivel, minDisplacement: DESLOCAMENTO_MINIMO });
  const temPosicao = posicao !== undefined;
  const marcadores = useMemo(() => marcadoresDaRota(paradas), [paradas]);

  // A câmera reenquadra só quando os lugares mudam (ou a posição aparece pela primeira vez), não a
  // cada consulta do Início nem a cada passo do motoboy: senão briga com quem arrasta o mapa.
  const [lugares, setLugares] = useState<readonly Coordenada[]>(() => marcadores.map((m) => m.coordenada));
  const novosLugares = marcadores.map((m) => m.coordenada);
  if (assinaturaDosPontos(novosLugares) !== assinaturaDosPontos(lugares)) setLugares(novosLugares);

  const pronto = situacao === 'pronto';
  useEffect(() => {
    if (!pronto) return;
    let cancelado = false;
    const enquadrar = async (): Promise<void> => {
      const eu = temPosicao ? await posicaoParaEnquadrar() : null;
      if (cancelado) return;
      moverCamera(camera.current, enquadramento([...lugares, eu]));
    };
    void enquadrar();
    return () => {
      cancelado = true;
    };
  }, [pronto, lugares, temPosicao]);

  const centralizar = (): void => {
    if (posicao === undefined) return;
    moverCamera(camera.current, {
      tipo: 'centro',
      centro: [posicao.coords.longitude, posicao.coords.latitude],
    });
  };

  const paradasNoMapa = marcadores.filter((m) => m.tipo === 'parada').length;
  const inicial = enquadramento(lugares);
  return (
    <View
      className="flex-1"
      accessibilityLabel={
        paradasNoMapa === 0
          ? 'Mapa com a sua posição'
          : `Mapa com a sua posição e ${paradasNoMapa} ${paradasNoMapa === 1 ? 'parada' : 'paradas'}`
      }
    >
      <MapaMapLibre
        style={{ flex: 1 }}
        mapStyle={esquema === 'dark' ? ESTILOS.escuro : ESTILOS.claro}
        logo={false}
        attribution
        attributionPosition={{ bottom: 2, right: 2 }}
        compass={false}
        touchPitch={false}
        touchRotate={false}
        tintColor={cores.muted}
        onDidFinishLoadingMap={aoCarregar}
        onDidFailLoadingMap={aoFalhar}
      >
        <Camera
          ref={camera}
          {...(inicial === null
            ? {}
            : {
                initialViewState:
                  inicial.tipo === 'centro'
                    ? { center: [inicial.centro[0], inicial.centro[1]], zoom: ZOOM_EM_MIM - 1 }
                    : {
                        bounds: [
                          inicial.limites[0],
                          inicial.limites[1],
                          inicial.limites[2],
                          inicial.limites[3],
                        ],
                        padding: MARGEM,
                      },
              })}
        />
        {visivel ? <UserLocation accuracy minDisplacement={DESLOCAMENTO_MINIMO} /> : null}
        {marcadores.map((marcador) => (
          <Marker
            key={marcador.id}
            id={marcador.id}
            lngLat={[marcador.coordenada.lng, marcador.coordenada.lat]}
          >
            <Alfinete marcador={marcador} />
          </Marker>
        ))}
      </MapaMapLibre>
      <View pointerEvents="none" className="absolute bottom-0.5 left-1 rounded bg-card/80 px-1">
        <Text className="text-[10px] leading-3 text-muted-foreground">{ATRIBUICAO_DO_MAPA}</Text>
      </View>
      {situacao === 'carregando' ? (
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center bg-secondary">
          <Text variante="secundario" accessibilityLiveRegion="polite">
            Carregando o mapa…
          </Text>
        </View>
      ) : null}
      {pronto && !temPosicao ? (
        <View pointerEvents="none" className="absolute left-2 top-2 rounded-full bg-card/90 px-3 py-1">
          <Text variante="secundario">Procurando sua posição…</Text>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Centralizar em mim"
        accessibilityState={{ disabled: !temPosicao }}
        disabled={!temPosicao}
        onPress={centralizar}
        hitSlop={4}
        className={cn(
          'absolute right-2 top-2 h-11 w-11 items-center justify-center rounded-full border border-border bg-card active:opacity-70',
          temPosicao ? '' : 'opacity-50',
        )}
      >
        <LocateFixed color={cores.foreground} size={20} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

/** Restaurante com a loja; parada com o número, a da vez em laranja e maior, as feitas apagadas. */
function Alfinete({ marcador }: { readonly marcador: MarcadorDaRota }): ReactNode {
  const cores = useCores();
  if (marcador.tipo === 'coleta') {
    return (
      <View
        accessible
        accessibilityLabel="Restaurante, local da coleta"
        className="h-8 w-8 items-center justify-center rounded-full border-2 border-card bg-foreground"
      >
        <Store color={cores.background} size={16} strokeWidth={2} />
      </View>
    );
  }
  const estado = aparenciaDoEstado(marcador.status);
  return (
    <View
      accessible
      accessibilityLabel={[
        `Parada ${marcador.numero}`,
        marcador.cliente,
        estado.rotulo,
        marcador.daVez ? 'É a parada da vez' : null,
      ]
        .filter((parte): parte is string => parte !== null)
        .join('. ')}
      className={cn(
        'items-center justify-center rounded-full border-2 border-card',
        marcador.daVez ? 'h-10 w-10 bg-primary' : 'h-8 w-8 bg-secondary',
        marcador.feita ? 'opacity-60' : '',
      )}
    >
      <Text className={cn('font-semibold', marcador.daVez ? 'text-primary-foreground' : 'text-foreground')}>
        {String(marcador.numero)}
      </Text>
    </View>
  );
}
