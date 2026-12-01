import { NOME_DO_PRODUTO } from '@/lib/marca';

/**
 * No Android, a economia de bateria encerra o GPS do app com a tela apagada em muitos aparelhos
 * (Samsung, Xiaomi, Motorola): a central perde o motoboy no meio da entrega. Não bloqueia o app; é
 * exigida para abrir o turno e avisada com o turno aberto.
 */
export const AVISO_DE_BATERIA = {
  titulo: 'Tire o app da economia de bateria',
  texto:
    `Com a economia de bateria, o celular desliga o GPS do app quando a tela apaga e a central perde você no meio da entrega. ` +
    `Na tela que abrir, mostre todos os apps, encontre o ${NOME_DO_PRODUTO} e escolha "Não otimizar" (ou "Sem restrições"). ` +
    `Em alguns aparelhos isso fica em Ajustes do app, em "Bateria do app".`,
  botao: 'Abrir economia de bateria',
} as const;
