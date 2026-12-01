import { describe, expect, it } from 'vitest';
import { precisaBuscar, situacaoDaBusca, type RetratoDaConsulta } from '../busca-no-inicio';

const ABERTA_EM = 10_000;
const ANTES = ABERTA_EM - 500;
const DEPOIS = ABERTA_EM + 500;

const consulta = (mudanca: Partial<RetratoDaConsulta>): RetratoDaConsulta => ({
  achou: false,
  dadosEm: ANTES,
  erroEm: 0,
  falhas: 0,
  rede: 'idle',
  ...mudanca,
});

describe('situação da busca de um item do Início', () => {
  it('com o item no cache, mostra na hora, mesmo com dados antigos ou sem rede', () => {
    expect(situacaoDaBusca(consulta({ achou: true }), ABERTA_EM, false)).toEqual({ situacao: 'encontrado' });
    expect(situacaoDaBusca(consulta({ achou: true, rede: 'paused' }), ABERTA_EM, true)).toEqual({
      situacao: 'encontrado',
    });
  });

  it('cache anterior à abertura sem o item não diz "indisponível": espera a busca nova', () => {
    expect(situacaoDaBusca(consulta({}), ABERTA_EM, false)).toEqual({ situacao: 'buscando' });
    expect(situacaoDaBusca(consulta({ rede: 'fetching' }), ABERTA_EM, false)).toEqual({
      situacao: 'buscando',
    });
  });

  it('sem nenhum dado ainda (primeira carga), continua buscando', () => {
    expect(situacaoDaBusca(consulta({ dadosEm: 0, rede: 'fetching' }), ABERTA_EM, false)).toEqual({
      situacao: 'buscando',
    });
  });

  it('só uma resposta chegada depois da abertura confirma que o item não existe', () => {
    expect(situacaoDaBusca(consulta({ dadosEm: DEPOIS }), ABERTA_EM, false)).toEqual({
      situacao: 'nao_encontrado',
    });
    expect(situacaoDaBusca(consulta({ dadosEm: ABERTA_EM }), ABERTA_EM, false)).toEqual({
      situacao: 'nao_encontrado',
    });
  });

  it('a resposta nova (que zera as falhas) vale mais que um prazo esgotado ou um erro anterior', () => {
    expect(situacaoDaBusca(consulta({ dadosEm: DEPOIS, erroEm: DEPOIS - 100 }), ABERTA_EM, true)).toEqual({
      situacao: 'nao_encontrado',
    });
  });

  it('erro da busca nova vira falha com "Tentar de novo"; erro antigo não conta', () => {
    expect(situacaoDaBusca(consulta({ erroEm: DEPOIS, falhas: 2 }), ABERTA_EM, false)).toEqual({
      situacao: 'falhou',
      causa: 'erro',
    });
    expect(situacaoDaBusca(consulta({ erroEm: ANTES, falhas: 2 }), ABERTA_EM, false)).toEqual({
      situacao: 'buscando',
    });
  });

  it('dados gravados à mão durante a busca (dadosEm depois, rede fetching) continuam buscando', () => {
    const gravadoNaBusca = consulta({ dadosEm: DEPOIS, rede: 'fetching' });
    expect(situacaoDaBusca(gravadoNaBusca, ABERTA_EM, false)).toEqual({ situacao: 'buscando' });
    expect(situacaoDaBusca(gravadoNaBusca, ABERTA_EM, true)).toEqual({ situacao: 'falhou', causa: 'demora' });
  });

  it('erro da busca nova depois de uma gravação manual vira falha', () => {
    const errouDepois = consulta({ dadosEm: DEPOIS, erroEm: DEPOIS + 100, falhas: 2 });
    expect(situacaoDaBusca(errouDepois, ABERTA_EM, false)).toEqual({ situacao: 'falhou', causa: 'erro' });
  });

  it('gravação manual depois do erro não vira "não encontrado": a falha continua', () => {
    const gravouDepois = consulta({ dadosEm: DEPOIS + 100, erroEm: DEPOIS, falhas: 2 });
    expect(situacaoDaBusca(gravouDepois, ABERTA_EM, false)).toEqual({ situacao: 'falhou', causa: 'erro' });
  });

  it('sem rede, gravação manual não esconde a falta de sinal', () => {
    expect(situacaoDaBusca(consulta({ dadosEm: DEPOIS, rede: 'paused' }), ABERTA_EM, false)).toEqual({
      situacao: 'falhou',
      causa: 'sem_sinal',
    });
  });

  it('parada sem nada novo nunca espera para sempre: o prazo vira falha', () => {
    expect(situacaoDaBusca(consulta({}), ABERTA_EM, true)).toEqual({ situacao: 'falhou', causa: 'demora' });
  });

  it('enquanto ainda tenta de novo (retry), não mostra a falha', () => {
    expect(
      situacaoDaBusca(consulta({ erroEm: DEPOIS, falhas: 1, rede: 'fetching' }), ABERTA_EM, false),
    ).toEqual({
      situacao: 'buscando',
    });
  });

  it('sem rede, a busca fica parada: mostra a falha em vez de carregar para sempre', () => {
    expect(situacaoDaBusca(consulta({ rede: 'paused' }), ABERTA_EM, false)).toEqual({
      situacao: 'falhou',
      causa: 'sem_sinal',
    });
  });

  it('busca que não responde no prazo vira falha', () => {
    expect(situacaoDaBusca(consulta({ rede: 'fetching' }), ABERTA_EM, true)).toEqual({
      situacao: 'falhou',
      causa: 'demora',
    });
  });

  it('o "Tentar de novo" move o marco: o que veio antes dele deixa de valer', () => {
    const retentativaEm = DEPOIS + 1_000;
    const depoisDaFalha = consulta({ erroEm: DEPOIS, falhas: 2 });
    expect(situacaoDaBusca(depoisDaFalha, retentativaEm, false)).toEqual({ situacao: 'buscando' });
    expect(precisaBuscar(depoisDaFalha, retentativaEm)).toBe(true);
  });
});

describe('quando buscar o Início de novo', () => {
  it('busca se o item falta e os dados são de antes do pedido', () => {
    expect(precisaBuscar(consulta({}), ABERTA_EM)).toBe(true);
    expect(precisaBuscar(consulta({ dadosEm: 0 }), ABERTA_EM)).toBe(true);
  });

  it('não busca com o item no cache nem com dados já pedidos depois da abertura', () => {
    expect(precisaBuscar(consulta({ achou: true }), ABERTA_EM)).toBe(false);
    expect(precisaBuscar(consulta({ dadosEm: DEPOIS }), ABERTA_EM)).toBe(false);
  });
});
