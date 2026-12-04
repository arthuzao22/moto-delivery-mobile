import { describe, expect, it } from 'vitest';
import { motivoDoSairTravado, situacaoDoSair, type ConsultaDoTurno } from '../pode-sair';

const consulta = (parcial: Partial<ConsultaDoTurno>): ConsultaDoTurno => ({
  statusDoTurno: undefined,
  statusDoErro: null,
  temErro: false,
  pausada: false,
  ...parcial,
});

describe('sair da conta', () => {
  it('com os dados do Início (inclusive do cache), decide pelo turno', () => {
    expect(situacaoDoSair(consulta({ statusDoTurno: 'aberto' }))).toBe('turno_aberto');
    expect(situacaoDoSair(consulta({ statusDoTurno: 'aberto', temErro: true, statusDoErro: 0 }))).toBe(
      'turno_aberto',
    );
    expect(situacaoDoSair(consulta({ statusDoTurno: 'encerrado' }))).toBe('livre');
    expect(situacaoDoSair(consulta({ statusDoTurno: null }))).toBe('livre');
  });

  it('sem dados e sem sinal (abertura a frio), não sabe do turno e trava', () => {
    expect(situacaoDoSair(consulta({ pausada: true }))).toBe('sem_conexao');
    expect(situacaoDoSair(consulta({ temErro: true, statusDoErro: 0 }))).toBe('sem_conexao');
    expect(situacaoDoSair(consulta({ temErro: true, statusDoErro: null }))).toBe('sem_conexao');
    expect(situacaoDoSair(consulta({ temErro: true, statusDoErro: 503 }))).toBe('sem_conexao');
    expect(situacaoDoSair(consulta({ temErro: true, statusDoErro: 408 }))).toBe('sem_conexao');
    expect(situacaoDoSair(consulta({ temErro: true, statusDoErro: 429 }))).toBe('sem_conexao');
  });

  it('sem dados, ainda carregando, espera conferir', () => {
    expect(situacaoDoSair(consulta({}))).toBe('conferindo');
  });

  it('erro definitivo da API (sessão, permissão) não prende o motoboy na conta', () => {
    expect(situacaoDoSair(consulta({ temErro: true, statusDoErro: 401 }))).toBe('livre');
    expect(situacaoDoSair(consulta({ temErro: true, statusDoErro: 403 }))).toBe('livre');
  });

  it('explica por que o Sair está travado', () => {
    expect(motivoDoSairTravado('turno_aberto')).toBe('Encerre o turno antes de sair');
    expect(motivoDoSairTravado('sem_conexao')).toBe('Conecte-se para conferir o turno antes de sair');
    expect(motivoDoSairTravado('livre')).toBeNull();
  });
});
