import type { ReactNode } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { COR_DA_MARCA } from '@/lib/tema';

/**
 * O símbolo do ZGo (o mesmo dos ícones em `assets/`): um "Z" com riscos de movimento, em laranja.
 * Provisório até a marca final do designer; trocar aqui e nos PNGs juntos.
 */
export function MarcaZgo({ tamanho = 56 }: { readonly tamanho?: number }): ReactNode {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="100 270 680 480" accessibilityElementsHidden>
      <Path
        d="M332,300 H772 V404 L492,620 H772 V724 H332 V620 L612,404 H332 Z"
        fill={COR_DA_MARCA}
        stroke={COR_DA_MARCA}
        strokeWidth={28}
        strokeLinejoin="round"
      />
      <Rect x={190} y={340} width={110} height={36} rx={18} fill={COR_DA_MARCA} />
      <Rect x={150} y={494} width={150} height={36} rx={18} fill={COR_DA_MARCA} />
      <Rect x={190} y={648} width={110} height={36} rx={18} fill={COR_DA_MARCA} />
    </Svg>
  );
}
