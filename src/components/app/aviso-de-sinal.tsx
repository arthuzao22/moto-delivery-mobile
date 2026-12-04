import { CloudOff, Info } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useInicio } from '@/api/turno';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useEstadoDaFila, useSemSinal } from '@/fila/conexao';
import { dispensarConfirmadas, dispensarConflito } from '@/fila/envio-da-fila';
import type { ConfirmacaoNoPainel } from '@/fila/regras';
import { useCores } from '@/lib/provedor-de-tema';
import { COR_DO_CHROME } from '@/lib/tema';

/**
 * Faixa discreta sob o topo (documento 02 §5): sem sinal, nada bloqueia; as ações esperam na fila.
 * Com ações pendentes, o selo conta quantas ("Aguardando sinal (2)").
 */
export function AvisoDeSinal(): ReactNode {
  const semSinal = useSemSinal();
  const { pendentes } = useEstadoDaFila();
  if (!semSinal && pendentes === 0) return null;
  const texto = semSinal
    ? 'Sem sinal: suas ações serão enviadas quando voltar.'
    : 'Enviando as ações que esperavam o sinal…';
  return (
    <View
      accessibilityLiveRegion="polite"
      className="flex-row items-center gap-2 border-b border-chrome-border bg-chrome px-4 py-2"
    >
      <CloudOff color={COR_DO_CHROME.texto} size={18} strokeWidth={2} />
      <Text className="flex-1 text-sm text-chrome-foreground">{texto}</Text>
      {pendentes > 0 ? (
        <Text variante="mono" className="text-chrome-foreground">{`${pendentes} na fila`}</Text>
      ) : null}
    </View>
  );
}

/**
 * Quando uma ação enviada depois foi recusada (ex.: a central cancelou a entrega enquanto o
 * motoboy estava sem sinal): a tela já foi lida de novo; aqui ele fica sabendo o que aconteceu.
 */
export function AvisoDeConflito(): ReactNode {
  const { conflito } = useEstadoDaFila();
  if (conflito === null) return null;
  return (
    <View
      accessibilityLiveRegion="assertive"
      className="gap-3 rounded-2xl border border-destructive bg-card p-4"
    >
      <Text variante="tituloDeCard">{`Não foi aceito: ${conflito.descricao}`}</Text>
      <Text variante="secundario">{`${conflito.mensagem} A situação foi mudada enquanto você estava sem sinal; a tela já mostra o que vale agora.`}</Text>
      <Button variante="secundario" onPress={dispensarConflito}>
        <Text>Entendi</Text>
      </Button>
    </View>
  );
}

/** "E-1041 (Maria)" pela parada que o Início ainda mostra; sem ela, só "Uma entrega da sua rota". */
function nomeDaEntrega(
  confirmacao: ConfirmacaoNoPainel,
  paradas: readonly { entregaId: string; codigo: string; cliente: string }[],
): string {
  const parada = paradas.find((item) => item.entregaId === confirmacao.entregaId);
  return parada === undefined ? 'Uma entrega da sua rota' : `Entrega ${parada.codigo} (${parada.cliente})`;
}

/**
 * A entrega que o restaurante (ou a central) confirmou no painel enquanto o motoboy estava sem sinal
 * (documento 01 §4.2.1 da API): não é erro dele. Aviso informativo, em tom neutro, sem o vermelho
 * do conflito; a tela já mostra a rota atualizada.
 */
export function AvisoDeEntregaConfirmada(): ReactNode {
  const { confirmadas } = useEstadoDaFila();
  const inicio = useInicio();
  const cores = useCores();
  if (confirmadas.length === 0) return null;
  const paradas = inicio.data?.rotaAtiva?.paradas ?? [];
  const divergente = confirmadas.some((item) => item.divergente);
  return (
    <View accessibilityLiveRegion="polite" className="gap-3 rounded-2xl border border-border bg-card p-4">
      <View className="flex-row gap-3">
        <Info color={cores.foreground} size={20} strokeWidth={2} />
        <View className="flex-1 gap-1">
          {confirmadas.map((confirmacao, indice) => (
            <Text key={confirmacao.entregaId ?? `sem-id-${indice}`} variante="tituloDeCard">
              {`${nomeDaEntrega(confirmacao, paradas)} já foi confirmada pelo restaurante ou pela central`}
            </Text>
          ))}
          <Text variante="secundario">
            {divergente
              ? 'O pagamento que você registrou ficou para a central conferir.'
              : 'Não precisa fazer mais nada nela: a rota já está atualizada.'}
          </Text>
        </View>
      </View>
      <Button variante="secundario" onPress={dispensarConfirmadas}>
        <Text>Entendi</Text>
      </Button>
    </View>
  );
}
