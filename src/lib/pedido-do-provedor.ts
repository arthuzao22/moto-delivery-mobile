/** Nome que o motoboy reconhece para cada provedor de pedidos (docs/07 da API). */
const NOMES: Readonly<Record<string, string>> = { ifood: 'iFood' };

export interface PedidoDoProvedor {
  readonly provedor: string;
  readonly codigoPedido: string;
  readonly localizador?: string | null | undefined;
}

/** Rótulo do selo da entrega que veio de um provedor: "iFood #1234". */
export function seloDoPedido(pedido: PedidoDoProvedor): string {
  return `${NOMES[pedido.provedor] ?? pedido.provedor} #${pedido.codigoPedido}`;
}

/**
 * O localizador que o motoboy digita ao ligar para o número do provedor (o iFood mascara o telefone
 * do cliente num 0800). Sai em blocos de 4 para ler e digitar sem errar; null quando não há.
 */
export function localizadorDoPedido(pedido: PedidoDoProvedor | null): string | null {
  const bruto = pedido?.localizador?.replace(/\s+/g, '') ?? '';
  if (bruto === '') return null;
  return bruto.match(/.{1,4}/g)?.join(' ') ?? bruto;
}
