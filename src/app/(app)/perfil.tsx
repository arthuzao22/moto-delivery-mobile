import {
  AlertTriangle,
  Building2,
  ChevronRight,
  FileText,
  LifeBuoy,
  Mail,
  MapPinOff,
  Moon,
  Server,
  ShieldCheck,
  Smartphone,
  Store,
  Sun,
  Trash2,
  type LucideIcon,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { BASE_DA_API, VERSAO_DO_APP } from '@/api/cliente';
import { ehErroDaApi } from '@/api/erro-da-api';
import { useEu } from '@/api/eu';
import { useInicio } from '@/api/turno';
import { useVinculos } from '@/api/vinculos';
import { TelaDeAba } from '@/components/app/barra-de-abas';
import { BarraDeAcao } from '@/components/app/barra-de-acao';
import { EstadoVazio } from '@/components/app/comum/estado-vazio';
import { Secao } from '@/components/app/comum/secao';
import { FaixaDoTopo } from '@/components/app/faixa-do-topo';
import { Button } from '@/components/ui/button';
import { Card, LinhaDoCard } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { formatarDataDoInstante } from '@/lib/datas';
import { abrirLink, type Link } from '@/lib/links';
import { motivoDoSairTravado, situacaoDoSair } from '@/lib/pode-sair';
import { PREFERENCIAS_DE_TEMA, type PreferenciaDeTema } from '@/lib/preferencia-de-tema';
import { useCores, useTema } from '@/lib/provedor-de-tema';
import { cn } from '@/lib/utils';
import { useSessao } from '@/sessao/provedor-de-sessao';

const TEMAS: Readonly<Record<PreferenciaDeTema, { rotulo: string; icone: LucideIcon }>> = {
  escuro: { rotulo: 'Escuro', icone: Moon },
  claro: { rotulo: 'Claro', icone: Sun },
  sistema: { rotulo: 'Sistema', icone: Smartphone },
};

const TAMANHO_DO_ICONE = 18;

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  return `${partes[0]?.[0] ?? ''}${partes.length > 1 ? (partes.at(-1)?.[0] ?? '') : ''}`.toUpperCase();
}

/**
 * Perfil (documento 02 §1): conta, quem vê a localização, aparência, diagnóstico e o sair, que
 * fica impedido enquanto o turno estiver aberto (decisão de 03/12/2026).
 */
export default function Perfil(): ReactNode {
  const eu = useEu();
  const vinculos = useVinculos();
  const { sair } = useSessao();
  const [saindo, setSaindo] = useState(false);
  // Com o turno aberto (também pelo cache, sem sinal), sair largaria o GPS e a fila no meio do turno.
  // Sem os dados do Início (abertura a frio sem sinal), não dá para saber: o Sair fica travado.
  const inicio = useInicio();
  const situacao = situacaoDoSair({
    statusDoTurno: inicio.data === undefined ? undefined : (inicio.data.turno?.status ?? null),
    statusDoErro: ehErroDaApi(inicio.error) ? inicio.error.status : null,
    temErro: inicio.isError,
    pausada: inicio.fetchStatus === 'paused',
  });
  const motivo = motivoDoSairTravado(situacao);
  const travado = motivo !== null;
  const nome = eu.data?.usuario.nome ?? '';
  return (
    <TelaDeAba>
      <FaixaDoTopo titulo="Perfil" />
      <ScrollView
        contentContainerClassName="gap-5 px-4 py-6"
        refreshControl={
          <RefreshControl
            refreshing={vinculos.isRefetching}
            onRefresh={() => {
              void eu.refetch();
              void vinculos.refetch();
            }}
          />
        }
      >
        <View className="items-center gap-2 py-2">
          <View className="h-20 w-20 items-center justify-center rounded-full border border-border bg-secondary">
            <Text className="font-bold text-2xl text-heading">{iniciais(nome)}</Text>
          </View>
          <Text variante="titulo">{nome === '' ? ' ' : nome}</Text>
          <Text variante="secundario">Motoboy</Text>
        </View>
        <Secao titulo="Conta">
          <Card>
            <Linha icone={Mail} rotulo="E-mail" valor={eu.data?.usuario.email ?? ''} primeira />
            <Linha icone={Building2} rotulo="Empresa" valor={eu.data?.organizacaoAtiva?.nome ?? ''} />
          </Card>
        </Secao>
        <Secao titulo="Restaurantes que veem sua localização">
          <Text variante="secundario">
            Os vinculados veem enquanto você está disponível no turno. O restaurante de cada pedido vê do
            aceite até a entrega.
          </Text>
          <Vinculos consulta={vinculos} />
        </Secao>
        <Secao titulo="Aparência">
          <SeletorDeTema />
        </Secao>
        <Secao titulo="Privacidade e ajuda">
          <Card>
            <LinhaDeLink icone={ShieldCheck} rotulo="Política de privacidade" link="privacidade" primeira />
            <LinhaDeLink icone={FileText} rotulo="Termos de uso" link="termos" />
            <LinhaDeLink icone={LifeBuoy} rotulo="Ajuda e suporte" link="suporte" />
            <LinhaDeLink
              icone={Trash2}
              rotulo="Excluir minha conta"
              link="exclusaoDeConta"
              destrutiva
              aoTocar={confirmarExclusao}
            />
          </Card>
        </Secao>
        <Secao titulo="Diagnóstico">
          <Card>
            <Linha icone={Smartphone} rotulo="Versão do app" valor={VERSAO_DO_APP} primeira mono />
            <Linha icone={Server} rotulo="Servidor" valor={BASE_DA_API ?? 'não configurado'} mono />
          </Card>
        </Secao>
      </ScrollView>
      <BarraDeAcao>
        <Button
          variante="contorno"
          disabled={saindo || travado}
          accessibilityState={{ disabled: saindo || travado }}
          {...(motivo === null ? {} : { accessibilityHint: motivo })}
          onPress={() => {
            setSaindo(true);
            void sair();
          }}
        >
          <Text>{saindo ? 'Saindo…' : 'Sair da conta'}</Text>
        </Button>
        {motivo !== null ? (
          <Text accessibilityLiveRegion="polite" className="text-center font-semibold text-brand-text">
            {motivo}
          </Text>
        ) : (
          <Text variante="secundario" className="text-center text-xs">
            Sair desliga o GPS do turno e apaga o que ainda esperava o sinal.
          </Text>
        )}
      </BarraDeAcao>
    </TelaDeAba>
  );
}

function Linha(props: {
  readonly icone: LucideIcon;
  readonly rotulo: string;
  readonly valor: string;
  readonly primeira?: boolean;
  readonly mono?: boolean;
}): ReactNode {
  const { icone: Icone } = props;
  const cores = useCores();
  return (
    <LinhaDoCard primeira={props.primeira === true} className="flex-row items-center gap-3">
      <Icone color={cores.muted} size={TAMANHO_DO_ICONE} strokeWidth={2} />
      <View className="flex-1">
        <Text variante="secundario" className="text-xs">
          {props.rotulo}
        </Text>
        <Text variante={props.mono === true ? 'mono' : 'corpo'} numberOfLines={1}>
          {props.valor}
        </Text>
      </View>
    </LinhaDoCard>
  );
}

/**
 * Exclusão da conta e dos dados (Google Play e Apple 5.1.1(v)): o pedido é feito na página pública,
 * que também serve a quem já desinstalou o app. A empresa precisa guardar parte do histórico
 * (entregas e valores) pelo prazo legal; a página explica o que é apagado e o que fica.
 */
function confirmarExclusao(): void {
  Alert.alert(
    'Excluir sua conta?',
    'Vamos abrir a página de exclusão. Lá você confirma o pedido, e sua conta e seus dados pessoais são apagados. Entregas e valores que a lei manda guardar ficam com a empresa pelo prazo legal.',
    [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Continuar', style: 'destructive', onPress: () => void abrirLink('exclusaoDeConta') },
    ],
  );
}

function LinhaDeLink(props: {
  readonly icone: LucideIcon;
  readonly rotulo: string;
  readonly link: Link;
  readonly primeira?: boolean;
  readonly destrutiva?: boolean;
  readonly aoTocar?: () => void;
}): ReactNode {
  const { icone: Icone } = props;
  const cores = useCores();
  const cor = props.destrutiva === true ? cores.destructive : cores.muted;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={props.aoTocar ?? (() => void abrirLink(props.link))}
      className="active:opacity-70"
    >
      <LinhaDoCard primeira={props.primeira === true} className="min-h-12 flex-row items-center gap-3">
        <Icone color={cor} size={TAMANHO_DO_ICONE} strokeWidth={2} />
        <Text className={cn('flex-1', props.destrutiva === true ? 'text-destructive' : '')}>
          {props.rotulo}
        </Text>
        <ChevronRight color={cores.muted} size={TAMANHO_DO_ICONE} strokeWidth={2} />
      </LinhaDoCard>
    </Pressable>
  );
}

/** Transparência (LGPD): os restaurantes parceiros que veem a localização do motoboy no turno. */
function Vinculos({ consulta }: { readonly consulta: ReturnType<typeof useVinculos> }): ReactNode {
  const cores = useCores();
  if (consulta.isPending) return <Skeleton className="h-16" />;
  if (consulta.isError) {
    const texto = ehErroDaApi(consulta.error) ? consulta.error.message : 'Puxe a tela para tentar de novo.';
    return <EstadoVazio icone={AlertTriangle} titulo="Não deu para carregar os restaurantes" texto={texto} />;
  }
  if (consulta.data.length === 0) {
    return (
      <EstadoVazio
        icone={MapPinOff}
        titulo="Nenhum restaurante vinculado"
        texto="Sua empresa vê sua localização durante o turno, e o restaurante de cada pedido, do aceite até a entrega."
      />
    );
  }
  return (
    <Card>
      {consulta.data.map((vinculo, indice) => (
        <LinhaDoCard
          key={vinculo.restauranteId}
          primeira={indice === 0}
          className="flex-row items-center gap-3"
        >
          <Store color={cores.muted} size={TAMANHO_DO_ICONE} strokeWidth={2} />
          <View className="flex-1">
            <Text numberOfLines={1}>{vinculo.nome}</Text>
            <Text variante="secundario" className="text-xs">
              desde {formatarDataDoInstante(vinculo.vinculadoEm)}
            </Text>
          </View>
        </LinhaDoCard>
      ))}
    </Card>
  );
}

function SeletorDeTema(): ReactNode {
  const { preferencia, escolher } = useTema();
  const cores = useCores();
  return (
    <View className="flex-row gap-2" accessibilityRole="radiogroup">
      {PREFERENCIAS_DE_TEMA.map((opcao) => {
        const { rotulo, icone: Icone } = TEMAS[opcao];
        const ativo = preferencia === opcao;
        return (
          <Pressable
            key={opcao}
            accessibilityRole="radio"
            accessibilityState={{ selected: ativo }}
            onPress={() => escolher(opcao)}
            className={cn(
              'h-20 flex-1 items-center justify-center gap-1 rounded-2xl border',
              ativo ? 'border-primary bg-primary/10' : 'border-border bg-card',
            )}
          >
            <Icone color={ativo ? cores.brandText : cores.muted} size={22} strokeWidth={2} />
            <Text className={ativo ? 'font-semibold text-brand-text' : 'text-foreground'}>{rotulo}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
