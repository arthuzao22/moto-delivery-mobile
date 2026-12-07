import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  MapPin,
  MessageSquareText,
  type LucideIcon,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { useAcoesDaRota, type Parada, type RotaAtiva } from '@/api/rota';
import { BarraDeAcao } from '@/components/app/barra-de-acao';
import { DeslizarParaConfirmar } from '@/components/app/deslizar-para-confirmar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { formatarReais } from '@/lib/dinheiro';
import { aparenciaDoEstado, CONFIRMADA_NO_PAINEL } from '@/lib/estados-da-entrega';
import { useCores } from '@/lib/provedor-de-tema';
import { linkDoDiscador, linkDoWhatsapp } from '@/lib/navegacao';
import { paradaAtual } from '@/lib/parada-atual';
import { localizadorDoPedido, seloDoPedido } from '@/lib/pedido-do-provedor';
import { linhasDoResumo } from '@/lib/resumo-da-rota';
import { BotoesDeNavegacao } from './botoes-de-navegacao';
import { ProgressoDasParadas } from './progresso-das-paradas';
import { SituacaoDaPorta } from './situacao-da-porta';
import { AvisarACentral, ErroDaAcao } from './acoes-comuns';

const TAMANHO_DO_ICONE = 18;

const FORMA_PREVISTA: Readonly<Record<string, string>> = {
  pago_online: 'Pago online',
  dinheiro: 'Dinheiro',
  cartao_maquininha: 'Cartão na maquininha',
  pix_na_entrega: 'Pix na entrega',
  misto: 'Pagamento misto',
};

const MAQUININHA: Readonly<Record<string, string>> = {
  restaurante: 'Maquininha do restaurante',
  empresa: 'Maquininha da empresa',
  motoboy: 'Sua maquininha',
};

/**
 * O detalhe de uma parada da rota, pelo id (aberto a partir do resumo no Início): o motoboy entra
 * e sai quando quiser. Os botões vêm só do `acoesPermitidas` da própria parada.
 */
export function DetalheDaParada({
  rota,
  entregaId,
}: {
  readonly rota: RotaAtiva;
  readonly entregaId: string;
}): ReactNode {
  const linhas = linhasDoResumo(rota.paradas);
  const linha = linhas.find((item) => item.parada.entregaId === entregaId);
  if (linha === undefined) return null;
  const { parada, numero } = linha;
  const total = linhas.filter((item) => item.numero !== null).length;
  const daVez = paradaAtual(rota.paradas);
  return (
    <>
      <ScrollView contentContainerClassName="gap-4 px-4 py-6">
        <ProgressoDasParadas paradas={rota.paradas} atualId={parada.entregaId} />
        <Text variante="eyebrow">
          {numero === null ? parada.codigo : `Parada ${numero} de ${total} · ${parada.codigo}`}
        </Text>
        <CartaoDaParada parada={parada} />
        {parada.confirmadaNoPainel ? (
          <Aviso
            icone={CONFIRMADA_NO_PAINEL.icone}
            texto={
              parada.pagamento.recebimentoStatus === 'divergente'
                ? 'O restaurante ou a central confirmou esta entrega pelo painel. O pagamento que você registrou ficou para a central conferir.'
                : 'O restaurante ou a central confirmou esta entrega pelo painel. Não precisa fazer mais nada nela.'
            }
            neutro
          />
        ) : null}
        <Pagamento parada={parada} />
        {parada.comprovante.pendente ? (
          <Aviso texto="Esta entrega exige comprovante. A foto pelo app chega na próxima etapa; até lá, fale com a central." />
        ) : null}
        <SituacaoDaPorta parada={parada} />
        {parada.status === 'a_caminho' ? (
          <BotoesDeNavegacao destino={{ endereco: parada.destino, coordenada: parada.coordenadaDestino }} />
        ) : null}
        <Contato parada={parada} />
      </ScrollView>
      {linha.feita ? (
        <ParadaConcluida
          proximaId={daVez === null || daVez.entregaId === entregaId ? null : daVez.entregaId}
        />
      ) : (
        <AcoesDaParada parada={parada} />
      )}
    </>
  );
}

/** Parada terminada: segue para a da vez ou volta ao resumo no Início. */
function ParadaConcluida({ proximaId }: { readonly proximaId: string | null }): ReactNode {
  const router = useRouter();
  const voltar = (): void => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <BarraDeAcao>
      {proximaId === null ? null : (
        <Button onPress={() => router.replace({ pathname: '/entrega/[id]', params: { id: proximaId } })}>
          <Text>Próxima parada</Text>
        </Button>
      )}
      <Button variante={proximaId === null ? 'primario' : 'fantasma'} onPress={voltar}>
        <Text>Voltar à rota</Text>
      </Button>
    </BarraDeAcao>
  );
}

function CartaoDaParada({ parada }: { readonly parada: Parada }): ReactNode {
  const cores = useCores();
  const extras = [parada.complemento, parada.referencia].filter((texto): texto is string => Boolean(texto));
  const estado = aparenciaDoEstado(parada.status);
  return (
    <Card className="gap-3 p-4">
      <View className="flex-row items-start justify-between gap-3">
        <Text variante="titulo" className="flex-1">
          {parada.cliente}
        </Text>
        <View className="items-end gap-1.5">
          <Badge rotulo={estado.rotulo} variante={estado.variante} icone={estado.icone} />
          {parada.confirmadaNoPainel ? <Badge {...CONFIRMADA_NO_PAINEL} /> : null}
          {parada.integracao === null ? null : <Badge rotulo={seloDoPedido(parada.integracao)} />}
        </View>
      </View>
      <View className="flex-row gap-3">
        <MapPin color={cores.brandText} size={TAMANHO_DO_ICONE} strokeWidth={2} />
        <View className="flex-1 gap-0.5">
          <Text>{parada.destino}</Text>
          {extras.length > 0 ? <Text variante="secundario">{extras.join(' · ')}</Text> : null}
        </View>
      </View>
      {parada.observacoes ? (
        <View className="flex-row gap-3 rounded-xl bg-secondary p-3">
          <MessageSquareText color={cores.muted} size={TAMANHO_DO_ICONE} strokeWidth={2} />
          <Text variante="secundario" className="flex-1">
            {parada.observacoes}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

/** Valores prontos da API: o app não calcula troco nem total (documento 04 §2.8). */
function Pagamento({ parada }: { readonly parada: Parada }): ReactNode {
  const { forma, valorACobrar, trocoNecessario, maquininhaDe, recebimentoStatus } = parada.pagamento;
  if (forma === 'pago_online') {
    return <Aviso icone={CreditCard} texto="Pago online: não há nada a receber." neutro />;
  }
  return (
    <Card className="gap-2 p-4">
      <View className="flex-row items-center justify-between">
        <Text variante="eyebrow">A receber</Text>
        <Badge rotulo={FORMA_PREVISTA[forma] ?? forma} icone={Banknote} />
      </View>
      <Text variante="valor">{formatarReais(valorACobrar)}</Text>
      {trocoNecessario === null ? null : (
        <View className="flex-row items-center justify-between rounded-xl bg-attention/10 px-3 py-2">
          <Text className="font-semibold text-brand-text">Leve de troco</Text>
          <Text className="font-semibold tabular-nums text-brand-text">{formatarReais(trocoNecessario)}</Text>
        </View>
      )}
      {maquininhaDe === null ? null : (
        <Text variante="secundario">{MAQUININHA[maquininhaDe] ?? maquininhaDe}</Text>
      )}
      {recebimentoStatus === 'recebido' ? <Badge rotulo="Pagamento registrado" icone={CheckCircle2} /> : null}
      {recebimentoStatus === 'divergente' ? (
        <Badge
          rotulo="Diferente do previsto: a central vai conferir"
          variante="destrutivo"
          icone={AlertTriangle}
        />
      ) : null}
    </Card>
  );
}

/** Ligar e WhatsApp registram o contato na API (vale para o cliente ausente) e abrem o app. */
function Contato({ parada }: { readonly parada: Parada }): ReactNode {
  const { contato } = useAcoesDaRota();
  const { telefone } = parada;
  if (telefone === null || !parada.acoesPermitidas.includes('contato')) return null;
  const localizador = localizadorDoPedido(parada.integracao);
  const chamar = (canal: 'ligacao' | 'whatsapp'): void => {
    contato.mutate({ entregaId: parada.entregaId, canal });
    void Linking.openURL(canal === 'ligacao' ? linkDoDiscador(telefone) : linkDoWhatsapp(telefone));
  };
  const botoes = (
    <View className="flex-row gap-3">
      <View className="flex-1">
        <Button variante="contorno" onPress={() => chamar('ligacao')}>
          <Text>Ligar</Text>
        </Button>
      </View>
      <View className="flex-1">
        <Button variante="contorno" onPress={() => chamar('whatsapp')}>
          <Text>WhatsApp</Text>
        </Button>
      </View>
    </View>
  );
  if (localizador === null) return botoes;
  // O iFood mascara o telefone do cliente num 0800: a ligação só chega a ele com o localizador.
  return (
    <Card className="gap-3 p-4">
      <View className="gap-1">
        <Text variante="eyebrow">Localizador do pedido</Text>
        <Text variante="valor" className="tabular-nums" selectable>
          {localizador}
        </Text>
        <Text variante="secundario">Ao ligar, digite este código quando a ligação pedir.</Text>
      </View>
      {botoes}
    </Card>
  );
}

/** Uma ação principal por vez, na ordem do fluxo: iniciar, cheguei, pagamento, entregar. */
function AcoesDaParada({ parada }: { readonly parada: Parada }): ReactNode {
  const router = useRouter();
  const { iniciar, chegar, entregar, ausente } = useAcoesDaRota();
  const pode = (acao: Parada['acoesPermitidas'][number]): boolean => parada.acoesPermitidas.includes(acao);
  const enviando = iniciar.isPending || chegar.isPending || entregar.isPending || ausente.isPending;
  const id = parada.entregaId;
  return (
    <BarraDeAcao>
      <ErroDaAcao erro={iniciar.error ?? chegar.error ?? entregar.error ?? ausente.error} />
      {pode('iniciar') ? (
        <Button disabled={enviando} onPress={() => iniciar.mutate(id)}>
          <Text>{iniciar.isPending ? 'Enviando…' : 'Iniciar esta entrega'}</Text>
        </Button>
      ) : null}
      {pode('cheguei') ? (
        <Button disabled={enviando} onPress={() => chegar.mutate(id)}>
          <Text>{chegar.isPending ? 'Conferindo…' : 'Cheguei'}</Text>
        </Button>
      ) : null}
      {pode('recebimentos') ? (
        <Button onPress={() => router.push({ pathname: '/entrega/[id]/pagamento', params: { id } })}>
          <Text>Registrar pagamento</Text>
        </Button>
      ) : null}
      {pode('corrigir_recebimento') ? (
        <Button
          variante="contorno"
          onPress={() => router.push({ pathname: '/entrega/[id]/pagamento', params: { id } })}
        >
          <Text>Corrigir pagamento</Text>
        </Button>
      ) : null}
      {pode('entregar') ? (
        <DeslizarParaConfirmar
          texto="Deslize para entregar"
          desabilitado={enviando}
          aoConfirmar={() => entregar.mutate(id)}
        />
      ) : null}
      {pode('devolver') ? (
        <Button onPress={() => router.push({ pathname: '/entrega/[id]/devolucao', params: { id } })}>
          <Text>Devolver no restaurante</Text>
        </Button>
      ) : null}
      {/* Um gesto deslizante por vez: com o entregar liberado, o ausente não aparece. */}
      {pode('ausente') && !pode('entregar') ? (
        <DeslizarParaConfirmar
          texto="Deslize: cliente ausente"
          desabilitado={enviando}
          aoConfirmar={() => ausente.mutate(id)}
        />
      ) : null}
      {pode('recusada_pelo_cliente') ? (
        <Button
          variante="fantasma"
          onPress={() => router.push({ pathname: '/entrega/[id]/recusa', params: { id } })}
        >
          <Text>Cliente recusou o pedido</Text>
        </Button>
      ) : null}
      <AvisarACentral entregaId={id} />
    </BarraDeAcao>
  );
}

function Aviso(props: {
  readonly texto: string;
  readonly icone?: LucideIcon;
  readonly neutro?: boolean;
}): ReactNode {
  const { texto, icone: Icone = AlertTriangle, neutro = false } = props;
  const cores = useCores();
  return (
    <Card className={neutro ? 'flex-row gap-3 p-4' : 'flex-row gap-3 border-attention/50 bg-attention/5 p-4'}>
      <Icone color={neutro ? cores.muted : cores.brandText} size={TAMANHO_DO_ICONE} strokeWidth={2} />
      <Text variante={neutro ? 'secundario' : 'corpo'} className="flex-1">
        {texto}
      </Text>
    </Card>
  );
}
