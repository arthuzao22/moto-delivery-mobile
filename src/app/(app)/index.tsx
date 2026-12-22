import { useState, type ReactNode } from 'react';
import { useRouter } from 'expo-router';
import { Linking, Platform, ScrollView, View } from 'react-native';
import { ehErroDaApi } from '@/api/erro-da-api';
import {
  EconomiaDeBateria,
  PermissaoDeLocalizacao,
  useAcoesDoTurno,
  useInicio,
  type Inicio as DadosDoInicio,
} from '@/api/turno';
import { AvisoDeEconomiaDeBateria } from '@/components/app/aviso-de-economia-de-bateria';
import { AvisoDeLocalizacao } from '@/components/app/aviso-de-localizacao';
import { AvisoDeConflito, AvisoDeEntregaConfirmada } from '@/components/app/aviso-de-sinal';
import { TelaDeAba } from '@/components/app/barra-de-abas';
import { BarraDeAcao } from '@/components/app/barra-de-acao';
import { CartaoDeNotificacoes } from '@/components/app/cartao-de-notificacoes';
import { DeslizarParaConfirmar } from '@/components/app/deslizar-para-confirmar';
import { CabecalhoDoDia } from '@/components/app/inicio/cabecalho-do-dia';
import { MetricasDoDia } from '@/components/app/inicio/metricas-do-dia';
import { SituacaoDoTurno, type EstadoDoTurno } from '@/components/app/inicio/situacao-do-turno';
import { TelaDaRota } from '@/components/app/rota/tela-da-rota';
import { FaixaDoTopo } from '@/components/app/faixa-do-topo';
import { MapaDoInicio } from '@/components/app/mapa/mapa-do-inicio';
import { NOME_DO_PRODUTO } from '@/lib/marca';
import { Aviso } from '@/components/ui/aviso';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { AVISO_DE_BATERIA } from '@/gps/aviso-de-bateria';
import { abrirEconomiaDeBateria } from '@/gps/economia-de-bateria';
import { segundoPlanoDisponivel, situacaoDaPermissao, type SituacaoDaPermissao } from '@/gps/rastreamento';

type Estado = EstadoDoTurno;

/** O mapa do Início com o turno aberto e sem rota: só a posição do aparelho. */
const ALTURA_DO_MAPA = 180;

/** O estado da tela sai do /app/inicio (documento 02 §2); nada aqui guarda estado próprio. */
function estadoDo(inicio: DadosDoInicio): Estado {
  const { turno } = inicio;
  if (turno === null || turno.status !== 'aberto') return 'sem_turno';
  if (inicio.rotaAtiva !== null || turno.disponibilidade === 'ocupado') return 'em_rota';
  return turno.disponibilidade === 'pausa' ? 'pausa' : 'disponivel';
}

const PERMISSAO: Readonly<Record<PermissaoDeLocalizacao['situacao'], string>> = {
  negada: 'Para abrir o turno, permita a localização: é assim que a central vê onde você está.',
  aproximada:
    'A localização está como aproximada. Ative a localização precisa nos Ajustes: com a aproximada, você some do mapa da central.',
  sem_segundo_plano:
    'Permita a localização "o tempo todo" nos Ajustes: assim a central te vê mesmo com a tela apagada. Só enquanto o turno estiver aberto.',
};

/** Para onde o botão do erro leva: os Ajustes do app, a economia de bateria ou lugar nenhum. */
type CaminhoDoErro = 'ajustes' | 'bateria' | null;

/** Mensagem do último erro de uma ação do turno, com o caminho para resolver quando é do aparelho. */
function mensagemDoErro(erro: unknown): { texto: string; caminho: CaminhoDoErro } | null {
  if (erro === null || erro === undefined) return null;
  if (erro instanceof PermissaoDeLocalizacao) return { texto: PERMISSAO[erro.situacao], caminho: 'ajustes' };
  if (erro instanceof EconomiaDeBateria) {
    return { texto: `Para abrir o turno: ${AVISO_DE_BATERIA.texto}`, caminho: 'bateria' };
  }
  return { texto: ehErroDaApi(erro) ? erro.message : 'Não deu certo. Tente de novo.', caminho: null };
}

export default function Inicio(): ReactNode {
  const inicio = useInicio();
  const estado = inicio.data === undefined ? null : estadoDo(inicio.data);
  const rota = inicio.data?.rotaAtiva ?? null;
  if (estado === 'em_rota' && rota !== null) {
    return (
      <TelaDeAba>
        <FaixaDoTopo titulo={NOME_DO_PRODUTO} />
        <View className="gap-4 px-4 pt-4 empty:hidden">
          <AvisoDeConflito />
          <AvisoDeEntregaConfirmada />
          <AvisoDeEconomiaDeBateria turnoAberto />
        </View>
        <TelaDaRota rota={rota} />
      </TelaDeAba>
    );
  }
  return (
    <TelaDeAba>
      <FaixaDoTopo titulo={NOME_DO_PRODUTO} />
      <ScrollView contentContainerClassName="gap-4 px-4 py-6">
        <AvisoDeConflito />
        <AvisoDeEntregaConfirmada />
        <AvisoDeEconomiaDeBateria turnoAberto={estado !== null && estado !== 'sem_turno'} />
        <CabecalhoDoDia />
        <MetricasDoDia />
        <Conteudo consulta={inicio} estado={estado} />
        <CartaoDeNotificacoes />
      </ScrollView>
      {estado === null || estado === 'em_rota' ? null : <Acoes estado={estado} />}
    </TelaDeAba>
  );
}

function Conteudo({
  consulta,
  estado,
}: {
  readonly consulta: ReturnType<typeof useInicio>;
  readonly estado: Estado | null;
}): ReactNode {
  if (consulta.isPending) return <Cartao titulo="Carregando…" texto="Buscando sua situação." />;
  if (consulta.isError || estado === null) {
    const texto = ehErroDaApi(consulta.error) ? consulta.error.message : 'Não deu para carregar.';
    return (
      <Cartao titulo="Sem resposta" texto={texto}>
        <Button variante="secundario" onPress={() => void consulta.refetch()}>
          <Text>Tentar de novo</Text>
        </Button>
      </Cartao>
    );
  }
  const turno = consulta.data?.turno ?? null;
  const oferta = consulta.data?.ofertas[0];
  return (
    <>
      {oferta === undefined ? null : <OfertaAberta id={oferta.id} paradas={oferta.paradas.length} />}
      <SituacaoDoTurno
        estado={estado}
        abertoEm={turno !== null && turno.status === 'aberto' ? turno.abertoEm : null}
        {...(estado !== 'sem_turno' && !segundoPlanoDisponivel()
          ? { aviso: 'No Expo Go, o GPS só funciona com o app aberto.' }
          : {})}
      />
      {estado === 'sem_turno' ? null : (
        <MapaDoInicio
          altura={ALTURA_DO_MAPA}
          reserva={<Text variante="secundario">Sem o mapa agora: ele volta quando o sinal voltar.</Text>}
        />
      )}
    </>
  );
}

function Acoes({ estado }: { readonly estado: Estado }): ReactNode {
  const { abrir, disponibilidade, encerrar } = useAcoesDoTurno();
  const [divulgando, setDivulgando] = useState(false);
  const ocupado = abrir.isPending || disponibilidade.isPending || encerrar.isPending;
  const erro = mensagemDoErro(abrir.error ?? disponibilidade.error ?? encerrar.error);
  // Sem a permissão ainda, a divulgação vem antes do pedido do sistema (Google Play).
  const iniciar = async (): Promise<void> => {
    const situacao = await situacaoDaPermissao().catch((): SituacaoDaPermissao => 'negada');
    if (situacao === 'ok') abrir.mutate();
    else setDivulgando(true);
  };
  if (estado === 'sem_turno' && divulgando) {
    return (
      <BarraDeAcao>
        <AvisoDeLocalizacao
          continuar={() => {
            setDivulgando(false);
            abrir.mutate();
          }}
          {...(Platform.OS === 'ios' ? {} : { cancelar: () => setDivulgando(false) })}
        />
      </BarraDeAcao>
    );
  }
  return (
    <BarraDeAcao>
      {erro === null ? null : <AvisoDeErro texto={erro.texto} caminho={erro.caminho} />}
      {estado === 'sem_turno' ? (
        <Button disabled={ocupado} onPress={() => void iniciar()}>
          <Text>{abrir.isPending ? 'Abrindo…' : 'Iniciar turno'}</Text>
        </Button>
      ) : null}
      {estado === 'disponivel' ? (
        <Button variante="secundario" disabled={ocupado} onPress={() => disponibilidade.mutate('pausa')}>
          <Text>Pausar</Text>
        </Button>
      ) : null}
      {estado === 'pausa' ? (
        <Button disabled={ocupado} onPress={() => disponibilidade.mutate('disponivel')}>
          <Text>Voltar a receber ofertas</Text>
        </Button>
      ) : null}
      {estado === 'disponivel' || estado === 'pausa' ? (
        <DeslizarParaConfirmar
          texto="Deslize para encerrar o turno"
          desabilitado={ocupado}
          aoConfirmar={() => encerrar.mutate()}
        />
      ) : null}
    </BarraDeAcao>
  );
}

/** A oferta aberta no Início: o motoboy pode ter perdido o evento ou voltado pelo push. */
function OfertaAberta({ id, paradas }: { readonly id: string; readonly paradas: number }): ReactNode {
  const router = useRouter();
  return (
    <View className="gap-3 rounded-2xl border border-primary bg-card p-4">
      <Text variante="eyebrow" className="text-brand-text">
        Nova rota
      </Text>
      <Text variante="titulo">{`${paradas} ${paradas === 1 ? 'parada' : 'paradas'} esperando você`}</Text>
      <Button onPress={() => router.push({ pathname: '/oferta/[id]', params: { id } })}>
        <Text>Ver oferta</Text>
      </Button>
    </View>
  );
}

function AvisoDeErro({
  texto,
  caminho,
}: {
  readonly texto: string;
  readonly caminho: CaminhoDoErro;
}): ReactNode {
  return (
    <Aviso texto={texto}>
      {caminho === 'ajustes' ? (
        <Button variante="contorno" onPress={() => void Linking.openSettings()}>
          <Text>Abrir Ajustes</Text>
        </Button>
      ) : null}
      {caminho === 'bateria' ? (
        <Button variante="contorno" onPress={() => void abrirEconomiaDeBateria()}>
          <Text>{AVISO_DE_BATERIA.botao}</Text>
        </Button>
      ) : null}
    </Aviso>
  );
}

function Cartao({
  titulo,
  texto,
  children,
}: {
  readonly titulo: string;
  readonly texto: string;
  readonly children?: ReactNode;
}): ReactNode {
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <View className="gap-1">
        <Text variante="titulo">{titulo}</Text>
        <Text variante="secundario">{texto}</Text>
      </View>
      {children}
    </View>
  );
}
