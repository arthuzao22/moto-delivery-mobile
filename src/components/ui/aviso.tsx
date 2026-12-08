import { AlertCircle, AlertTriangle, Info, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useCores } from '@/lib/provedor-de-tema';
import { cn } from '@/lib/utils';
import { Text } from './text';

type Tom = 'erro' | 'atencao' | 'info';

const ESTILO: Readonly<Record<Tom, { icone: LucideIcon; caixa: string; texto: string }>> = {
  erro: { icone: AlertCircle, caixa: 'border-destructive/40 bg-destructive/10', texto: 'text-destructive' },
  atencao: { icone: AlertTriangle, caixa: 'border-primary/40 bg-primary/10', texto: 'text-foreground' },
  info: { icone: Info, caixa: 'border-border bg-card', texto: 'text-foreground' },
};

const TAMANHO_DO_ICONE = 20;

/**
 * Aviso dentro da tela (erro de uma ação, atenção, informação): ícone, título opcional, texto e
 * ações embaixo. Um só desenho para todos, no lugar das caixas feitas à mão em cada tela.
 */
export function Aviso({
  tom = 'erro',
  titulo,
  texto,
  children,
  className,
}: {
  readonly tom?: Tom;
  readonly titulo?: string;
  readonly texto: string;
  /** Botões do aviso (ex.: "Abrir Ajustes"). */
  readonly children?: ReactNode;
  readonly className?: string;
}): ReactNode {
  const { icone: Icone, caixa, texto: corDoTexto } = ESTILO[tom];
  const cores = useCores();
  const corDoIcone = tom === 'erro' ? cores.destructive : tom === 'atencao' ? cores.brandText : cores.muted;
  return (
    <View
      accessibilityLiveRegion={tom === 'erro' ? 'assertive' : 'polite'}
      className={cn('gap-3 rounded-2xl border p-4', caixa, className)}
    >
      <View className="flex-row gap-3">
        <Icone color={corDoIcone} size={TAMANHO_DO_ICONE} strokeWidth={2} />
        <View className="flex-1 gap-1">
          {titulo === undefined ? null : <Text variante="tituloDeCard">{titulo}</Text>}
          <Text className={cn('text-[15px] leading-[21px]', corDoTexto)}>{texto}</Text>
        </View>
      </View>
      {children}
    </View>
  );
}
