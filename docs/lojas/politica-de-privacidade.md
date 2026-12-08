# Política de Privacidade do ZGo (app do entregador)

> **RASCUNHO para revisão jurídica.** Escrito em 07/12/2026 a partir do que o código do app coleta
> de fato. Antes de publicar em `https://zgo.zanart.com.br/privacidade`, preencha os campos entre
> colchetes e confirme com um advogado o papel de cada parte (controlador e operador) na LGPD.

Última atualização: [data da publicação]

## 1. Quem somos

O ZGo é um sistema de gestão de entregas desenvolvido pela **Zanart Tecnologia** ([razão social],
CNPJ [número], [endereço]). O app do entregador é usado por motoboys convidados por uma empresa de
entregas que contrata o ZGo (a "Empresa").

- A **Empresa** que convidou você decide para que seus dados são usados no trabalho: é a
  **controladora** (LGPD, art. 5º, VI).
- A **Zanart** trata os dados em nome da Empresa, para fazer o ZGo funcionar: é a **operadora**
  (LGPD, art. 5º, VII).

Encarregado de dados (DPO) da Zanart: [nome], [e-mail].

## 2. Quais dados o app coleta

| Dado | Quando | Para quê |
| --- | --- | --- |
| Nome e e-mail | No convite e no login | Identificar você e dar acesso à conta |
| **Localização precisa** (posição, velocidade e precisão do GPS) | **Só com o turno aberto**, inclusive com o app fechado ou a tela apagada | Mostrar à central e aos restaurantes onde você está, distribuir as entregas por proximidade e registrar o trajeto |
| Nível da bateria | Junto com cada ponto de localização, no turno | Avisar a central quando o celular pode desligar |
| Token de notificação, sistema (Android ou iOS), versão do app e um identificador da instalação | A cada abertura do app (o token, com a notificação permitida) e no login (o identificador) | Enviar as ofertas de rota e os avisos |
| Registros das entregas | Ao usar o app no turno | Situação de cada parada, horários, posição no momento de cada ação, pagamentos recebidos e ocorrências |
| Dados de clientes das entregas (nome, telefone, endereço) | Recebidos da Empresa, durante a rota | Fazer a entrega. Você vê esses dados só enquanto a parada está em andamento |

O app **não** acessa contatos, fotos da galeria, microfone ou outros apps. Também não usa os dados
para publicidade e não os vende.

## 3. Localização fora do turno

Com o turno fechado, o app **não envia** sua localização. Em pausa, o turno continua aberto e a
localização continua sendo enviada. A coleta começa quando você
inicia o turno e para quando você o encerra. Enquanto ela acontece, o Android mostra a notificação
fixa "Turno aberto" e o iPhone mostra o indicador azul na barra de status.

## 4. Com quem os dados são compartilhados

- **A Empresa** que convidou você: todos os dados acima.
- **Restaurantes parceiros** vinculados à Empresa: sua localização enquanto você está disponível no
  turno, e o restaurante de cada pedido, do aceite até a entrega. A lista fica no app, em
  Perfil → "Restaurantes que veem sua localização".
- **Fornecedores de infraestrutura** que hospedam e entregam o serviço, só para isso: [hospedagem da
  API, banco de dados, armazenamento de arquivos, Expo (notificações e atualizações), Google/Apple
  (envio de notificações), e-mail transacional, OpenFreeMap (mapas do Início: recebe o endereço IP e a
  área vista no mapa, nunca a sua posição)]. [Conferir a lista com a infraestrutura atual.]

## 5. Por quanto tempo guardamos

- Conta e dados de acesso: enquanto você estiver vinculado à Empresa.
- Trilha de localização: [prazo, ex.: 90 dias], salvo quando a Empresa precisar dela para resolver
  uma ocorrência ou disputa.
- Entregas, pagamentos e repasses: pelo prazo que a lei exige (fiscal e trabalhista), mesmo depois
  da exclusão da conta.

## 6. Seus direitos (LGPD, art. 18)

Você pode pedir confirmação do tratamento, acesso, correção, anonimização, portabilidade,
informações sobre o compartilhamento e **exclusão** dos seus dados. Para excluir a conta, use o app
(Perfil → Privacidade e ajuda → Excluir minha conta) ou a página
`https://zgo.zanart.com.br/excluir-conta`. Para os demais pedidos, escreva para [e-mail].

## 7. Segurança

A comunicação entre o app e o servidor é criptografada (HTTPS). As credenciais ficam guardadas no
armazenamento seguro do celular (Keychain no iPhone e Keystore no Android). O acesso é por e-mail e
senha, com sessão que expira e pode ser encerrada.

## 8. Crianças

O app é para entregadores adultos e não é destinado a menores de 18 anos.

## 9. Mudanças nesta política

Avisaremos no app quando houver mudança relevante. A data no topo mostra a versão em vigor.

## 10. Contato

[E-mail de privacidade] · [site] · [endereço da Zanart]
