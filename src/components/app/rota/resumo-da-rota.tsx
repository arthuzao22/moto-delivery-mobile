import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import type { Parada, RotaAtiva } from '@/api/rota';
import { BarraDeAcao } from '@/components/app/barra-de-acao';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { aparenciaDoEstado, CONFIRMADA_NO_PAINEL } from '@/lib/estados-da-entrega';
import { progresso } from '@/lib/parada-atual';
import { useCores } from '@/lib/provedor-de-tema';
import { seloDoPedido } from '@/lib/pedido-do-provedor';
import { linhasDoResumo, proximoPasso, type LinhaDoResumo } from '@/lib/resumo-da-rota';
import { cn } from '@/lib/utils';
import { AvisarACentral } from './acoes-comuns';
import { EspacoDoMapa } from './espaco-do-mapa';
import { ProgressoDasParadas } from './progresso-das-paradas';

/**
 * A rota depois da coleta, no Início (decisão de 03/12/2026): o resumo com todas as paradas, o
 * status de cada uma e o próximo passo da da vez. Cada parada abre em detalhe
 * (`/entrega/[id]`), onde ficam as ações; as abas continuam livres.
 */
export function ResumoDaRota({ rota }: { readonly rota: RotaAtiva }): ReactNode {
  const router = useRouter();
  const linhas = linhasDoResumo(rota.paradas);
  const daVez = linhas.find((linha) => linha.daVez);
  const { feitas, total } = progresso(rota.paradas);
  const passo = daVez === undefined ? null : proximoPasso(daVez.parada);
  const abrir = (entregaId: string): void =>
    router.push({ pathname: '/entrega/[id]', params: { id: entregaId } });
  const destino =
    daVez?.parada.status === 'retornando' ? daVez.parada.coleta.endereco : daVez?.parada.destino;
  return (
    <>
      <EspacoDoMapa
        rotulo={daVez?.parada.status === 'retornando' ? 'Restaurante' : 'Próxima parada'}
        endereco={destino ?? null}
        paradas={rota.paradas}
      />
      <ScrollView contentContainerClassName="gap-4 px-4 py-4">
        <View className="gap-2">
          <Text variante="eyebrow">{`Rota ${rota.codigo} · ${feitas} de ${total} ${feitas === 1 ? 'concluída' : 'concluídas'}`}</Text>
          <ProgressoDasParadas paradas={rota.paradas} atualId={daVez?.parada.entregaId ?? null} />
        </View>
        {daVez === undefined ? (
          <View
            accessibilityLiveRegion="polite"
            className="gap-1 rounded-2xl border border-border bg-card p-4"
          >
            <Text variante="titulo">Fechando a rota…</Text>
            <Text variante="secundario">Todas as paradas foram atendidas.</Text>
          </View>
        ) : null}
        <View className="gap-2">
          {linhas.map((linha) => (
            <LinhaDaParada
              key={linha.parada.entregaId}
              linha={linha}
              passo={linha.daVez ? passo : null}
              aoAbrir={() => abrir(linha.parada.entregaId)}
            />
          ))}
        </View>
      </ScrollView>
      <BarraDeAcao>
        {daVez === undefined ? null : (
          <Button onPress={() => abrir(daVez.parada.entregaId)}>
            <Text>{daVez.numero === null ? 'Abrir a parada' : `Abrir a parada ${daVez.numero}`}</Text>
          </Button>
        )}
        <AvisarACentral />
      </BarraDeAcao>
    </>
  );
}

function LinhaDaParada({
  linha,
  passo,
  aoAbrir,
}: {
  readonly linha: LinhaDoResumo<Parada>;
  readonly passo: string | null;
  readonly aoAbrir: () => void;
}): ReactNode {
  const cores = useCores();
  const { parada, numero, daVez, feita } = linha;
  const estado = aparenciaDoEstado(parada.status);
  const rotulo = [
    numero === null ? null : `Parada ${numero}`,
    parada.cliente,
    parada.destino,
    estado.rotulo,
    parada.confirmadaNoPainel ? CONFIRMADA_NO_PAINEL.rotulo : null,
    daVez ? 'É a parada da vez' : null,
    passo === null ? null : `Próximo passo: ${passo}`,
  ]
    .filter((parte): parte is string => parte !== null)
    .join('. ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityHint="Abre a parada"
      onPress={aoAbrir}
      className={cn(
        'min-h-16 flex-row items-center gap-3 rounded-2xl border bg-card p-4 active:opacity-70',
        daVez ? 'border-primary' : 'border-border',
        feita ? 'opacity-70' : '',
      )}
    >
      <View
        className={cn(
          'h-9 w-9 items-center justify-center rounded-full',
          daVez ? 'bg-primary' : 'bg-secondary',
        )}
      >
        <Text className={cn('font-semibold', daVez ? 'text-primary-foreground' : 'text-foreground')}>
          {numero === null ? '–' : String(numero)}
        </Text>
      </View>
      <View className="flex-1 gap-1">
        <Text className="font-semibold" numberOfLines={1}>
          {parada.cliente}
        </Text>
        <Text variante="secundario" numberOfLines={1}>
          {parada.destino}
        </Text>
        <View className="flex-row flex-wrap gap-1.5">
          <Badge rotulo={estado.rotulo} variante={estado.variante} icone={estado.icone} />
          {parada.confirmadaNoPainel ? <Badge {...CONFIRMADA_NO_PAINEL} /> : null}
          {parada.integracao === null ? null : <Badge rotulo={seloDoPedido(parada.integracao)} />}
        </View>
        {passo === null ? null : (
          <Text className="font-semibold text-brand-text">{`Próximo passo: ${passo}`}</Text>
        )}
      </View>
      <ChevronRight color={cores.muted} size={20} strokeWidth={2} />
    </Pressable>
  );
}
