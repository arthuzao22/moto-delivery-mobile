import { useMutation } from '@tanstack/react-query';
import { api } from './cliente';
import { dadosDe } from './executar';

/**
 * POST /auth/senha/esqueci: a API manda o link de redefinição por e-mail. A resposta é a mesma
 * exista o e-mail ou não (não revela quem tem conta); a nova senha é criada na página do painel.
 */
export function useEsqueciASenha() {
  return useMutation({
    mutationFn: async (email: string) =>
      dadosDe(api.POST('/auth/senha/esqueci', { body: { email: email.trim() } })),
  });
}
