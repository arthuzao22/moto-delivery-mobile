# Exclusão de conta: página pública e o que a API precisa

## Por que

- **Google Play:** todo app com conta precisa informar no formulário "Segurança dos dados" um link
  público para pedir a exclusão da conta e dos dados, que funcione sem o app instalado.
- **Apple (diretriz 5.1.1(v)):** o app precisa permitir **iniciar** a exclusão por dentro dele. Pode
  levar a uma página na web, desde que o caminho seja direto.

No app, o caminho já existe: Perfil → Privacidade e ajuda → Excluir minha conta → confirmação →
abre `https://zgo.zanart.com.br/excluir-conta`.

## Texto da página `/excluir-conta` (rascunho)

> **Excluir sua conta do ZGo**
>
> Informe o e-mail da sua conta. Vamos mandar um link de confirmação para esse e-mail. Depois de
> confirmar, sua conta é desativada na hora e seus dados pessoais são apagados em até [15] dias.
>
> **O que é apagado:** nome, e-mail, senha, tokens de notificação e a trilha de localização.
>
> **O que fica, sem ligação com você:** as entregas, os pagamentos e os repasses que a empresa
> precisa guardar pelo prazo legal (fiscal e trabalhista). Neles, seu nome é trocado por
> "Entregador removido".
>
> Com um turno aberto ou valores a acertar com a empresa, a exclusão fica pendente até o acerto.
>
> [campo de e-mail] [Pedir exclusão]

## O que a API precisa ter (`moto-delivery-api`)

1. `POST /conta/exclusao` (público): recebe o e-mail e manda o link de confirmação. Responde igual
   exista o e-mail ou não, como o `/auth/senha/esqueci`.
2. `POST /conta/exclusao/confirmar` (com o token do link): desativa o usuário, revoga as sessões e
   os tokens de push, e agenda a anonimização.
3. Tarefa de anonimização: apaga nome, e-mail, senha e trilha de GPS; troca o nome nas entregas por
   "Entregador removido".
4. Aviso para a empresa (painel) de que o entregador pediu a exclusão.
5. Regras de bloqueio: turno aberto ou caixa com valores a acertar.

Opcional depois: `POST /app/conta/exclusao` autenticado, para o app fazer o pedido sem passar pela
página. A Apple aceita o caminho pela página.
