import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { BuscaPendente } from '@/api/item-do-inicio';
import { BarraDeAcao } from '@/components/app/barra-de-acao';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

/**
 * Carregando e erro de uma tela aberta pelo id (documento 02 §5): sempre diz o que está
 * acontecendo e deixa voltar; depois de falhar, "Tentar de novo" busca outra vez.
 */
export function BuscaDoItem({
  busca,
  oQue,
  rotuloDoVoltar,
  aoVoltar,
}: {
  readonly busca: BuscaPendente;
  /** "a oferta", "a parada": completa "Buscando …". */
  readonly oQue: string;
  readonly rotuloDoVoltar: string;
  readonly aoVoltar: () => void;
}): ReactNode {
  return (
    <>
      <View accessibilityLiveRegion="polite" className="flex-1 justify-center gap-2 px-4">
        {busca.situacao === 'falhou' ? (
          <>
            <Text variante="titulo">Sem resposta</Text>
            <Text variante="secundario">{busca.falha}</Text>
          </>
        ) : (
          <>
            <Text variante="titulo">{`Buscando ${oQue}…`}</Text>
            <Text variante="secundario">Só um instante.</Text>
          </>
        )}
      </View>
      <BarraDeAcao>
        {busca.situacao === 'falhou' ? (
          <Button onPress={busca.tentarDeNovo}>
            <Text>Tentar de novo</Text>
          </Button>
        ) : null}
        <Button variante="fantasma" onPress={aoVoltar}>
          <Text>{rotuloDoVoltar}</Text>
        </Button>
      </BarraDeAcao>
    </>
  );
}
