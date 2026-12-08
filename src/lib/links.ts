import { Linking } from 'react-native';

/**
 * Páginas públicas exigidas pelas lojas (Google Play e App Store), servidas pelo painel web
 * (`moto-delivery-web/src/features/privacidade/`) no domínio `zgo.zanart.com.br`. As mesmas URLs
 * vão no Play Console e no App Store Connect: precisam estar no ar antes do envio (`docs/lojas/`).
 */
const SITE = 'https://zgo.zanart.com.br';

export const LINKS = {
  privacidade: `${SITE}/privacidade`,
  termos: `${SITE}/termos`,
  /** Pedido de exclusão da conta e dos dados (Google: link obrigatório; Apple 5.1.1(v)). */
  exclusaoDeConta: `${SITE}/excluir-conta`,
  suporte: `${SITE}/suporte`,
} as const;

export type Link = keyof typeof LINKS;

/** Abre a página no navegador do aparelho. Nunca leva dado pessoal na URL. */
export async function abrirLink(link: Link): Promise<void> {
  await Linking.openURL(LINKS[link]).catch(() => undefined);
}
