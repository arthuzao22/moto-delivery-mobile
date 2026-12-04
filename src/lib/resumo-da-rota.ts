import { feita, paradaAtual, type ParadaResumida } from './parada-atual';

/** Uma linha do resumo da rota no Início: a parada, o número dela na rota e se é a da vez. */
export interface LinhaDoResumo<P extends ParadaResumida> {
  readonly parada: P;
  /** "Parada 2": a posição entre as que contam; null para a cancelada antes da coleta. */
  readonly numero: number | null;
  readonly daVez: boolean;
  readonly feita: boolean;
}

function porOrdem(a: ParadaResumida, b: ParadaResumida): number {
  return (a.ordem ?? Number.MAX_SAFE_INTEGER) - (b.ordem ?? Number.MAX_SAFE_INTEGER);
}

/** As paradas na ordem da rota, numeradas, com a da vez marcada (a mesma regra do `paradaAtual`). */
export function linhasDoResumo<P extends ParadaResumida>(paradas: readonly P[]): LinhaDoResumo<P>[] {
  const daVez = paradaAtual(paradas);
  let contador = 0;
  return [...paradas].sort(porOrdem).map((parada) => {
    const conta = parada.status !== 'cancelada';
    if (conta) contador += 1;
    return {
      parada,
      numero: conta ? contador : null,
      daVez: daVez !== null && parada.entregaId === daVez.entregaId,
      feita: feita(parada),
    };
  });
}

/**
 * O próximo passo da parada em palavras, só pelo que a API libera (`acoesPermitidas`), na ordem do
 * fluxo: iniciar, cheguei, pagamento, entregar. Sem ação liberada, a espera que o status pede.
 */
const PASSOS: readonly { acao: string; texto: string }[] = [
  { acao: 'iniciar', texto: 'Iniciar a entrega' },
  { acao: 'cheguei', texto: 'Avisar que chegou' },
  { acao: 'recebimentos', texto: 'Registrar o pagamento' },
  { acao: 'entregar', texto: 'Entregar o pedido' },
  { acao: 'devolver', texto: 'Devolver no restaurante' },
];

const ESPERAS: Readonly<Record<string, string>> = {
  cliente_ausente: 'Aguardar o cliente',
  aguardando_decisao: 'Aguardar a decisão',
  retornando: 'Voltar ao restaurante',
};

export function proximoPasso(parada: {
  readonly status: string;
  readonly acoesPermitidas: readonly string[];
}): string | null {
  const passo = PASSOS.find(({ acao }) => parada.acoesPermitidas.includes(acao));
  return passo?.texto ?? ESPERAS[parada.status] ?? null;
}
