# Google Play Console: o que está preenchido e o que falta

Levantado no Play Console em 09/12/2026 (app **ZGo**, pacote `tec.zanart.zgo`, conta de
organização "ARTHUR DOS REIS GONCALVES"). Complementa o [README](README.md) desta pasta, que tem a
tabela de Segurança dos dados e o checklist geral.

## Teste interno no ar (09/12/2026, 18:26)

Versão **2 (1.2.0)** (build EAS `f33afb77`, keystore de upload no EAS) publicada na faixa de teste
interno para a lista "Testadores ZGo" (2 e-mails). Nome temporário para os testadores:
"tec.zanart.zgo (unreviewed)". Esta build não tem `google-services.json`: sem push no Android.

Pendentes em *Conteúdo do app* (obrigatórias antes de produção): **Permissões de localização** e
**Permissões de serviço em primeiro plano**, com o vídeo descrito abaixo.

## Situação em 09/12/2026: 12 de 12 (configuração inicial concluída)

Imagens enviadas em 09/12: ícone, gráfico e as 5 capturas de `google-play/capturas/` (geradas por
`montar-capturas.py`, com nomes de cliente, restaurante e endereço desfocados). Declaração de IA:
"Não rotular recursos". Próxima fase: teste interno com a primeira build de produção (.aab).

## Situação anterior: 11 de 12

Preenchido e salvo no Console nesta data: URL da política corrigida para `/privacidade`; ID de
publicidade (não); status de comerciante (sim, termos em `/termos`); classificação de conteúdo
(ClassInd **Livre**, "Compartilha localização"); Segurança dos dados (tabela abaixo; contas
"criadas fora do app, por contas corporativas"; IDs do dispositivo como obrigatórios); categoria
**Empresa**; contato `zanarttec@gmail.com` e site `https://zgo.zanart.com.br/suporte`; página da
loja com nome **ZGo** e as descrições abaixo, salva como **rascunho**.

Falta só subir as imagens na página da loja: `google-play/icone-512.png`,
`google-play/grafico-1024x500.png` (nesta pasta) e de 2 a 8 capturas de tela.

## Revisão inicial (7 de 12)

| Seção | Resposta no Console | Situação |
| --- | --- | --- |
| Política de Privacidade | `https://zgo.zanart.com.br/politica-de-privacidade` | **Corrigir.** Essa rota não existe: cai na tela de login. Trocar por `https://zgo.zanart.com.br/privacidade` |
| Público-alvo | Maiores de 18 anos | Ok |
| Detalhes do login | Sim, restrito; "Conta Motoboy" (usuário + senha) | Ok, desde que a conta exista na **produção** (`motofrete-api-uesv`), numa organização de teste, com entregas para o revisor ver. Na instrução, avisar que "Excluir minha conta" apaga a conta de teste |
| Apps de saúde | Não tem | Ok |
| Recursos financeiros | Não oferece | Ok (o app só registra o valor recebido na porta; não movimenta dinheiro) |
| Apps governamentais | Não é | Ok |
| Anúncios | Não tem | Ok |

A página `/privacidade` está no ar, mas ainda mostra **"[a definir]"** em três lugares (canal de
privacidade, endereço e no texto de direitos). Preencher `endereco` e `emailDePrivacidade` em
`moto-delivery-web/src/features/privacidade/dados-legais.ts` e publicar o painel antes de enviar
para revisão.

## O que falta

### 1. ID de publicidade
- O app usa um ID de publicidade? **Não.**
- Depois de subir o primeiro `.aab`, conferir em *Explorador de pacotes → Manifesto* se aparece a
  permissão `com.google.android.gms.permission.AD_ID`. Se aparecer (alguma biblioteca do Google pode
  trazê-la), bloquear com `android.blockedPermissions` no `app.config.js` e gerar a build de novo.

### 2. Classificação de conteúdo (questionário IARC)
- E-mail de contato: o e-mail da empresa.
- Categoria: **Todos os outros tipos de app** (não é jogo, rede social nem loja).
- Violência, sexo, linguagem, drogas, apostas, terror: **Não** em tudo.
- Usuários interagem ou trocam conteúdo entre si? **Não** (não há chat nem conteúdo do usuário).
- Compartilha a localização física do usuário com outros usuários? **Sim** (a central e o
  restaurante veem o entregador durante o turno).
- Compras digitais? **Não.**
- Resultado esperado: classificação livre, com o aviso "Compartilha a localização".

### 3. Segurança dos dados
Respostas na tabela do [README](README.md#google-play-segurança-dos-dados). Resumo do caminho:
- Coleta ou compartilha algum dos tipos de dados exigidos? **Sim.**
- Todos os dados são criptografados em trânsito? **Sim.**
- Forma de pedir exclusão: **pelo app** e pela URL `https://zgo.zanart.com.br/excluir-conta`.
- Tipos: Localização precisa; Informações pessoais (nome, e-mail); Atividade no app (interações no
  app); Informações financeiras (outras informações financeiras: valores recebidos); Informações e
  desempenho do app (outros: nível de bateria); IDs do dispositivo ou outros (token de push).
- Para cada um: coletado e compartilhado conforme a tabela; **não** é processado de forma efêmera;
  finalidade **Funcionalidade do app** (nome e e-mail também **Gerenciamento da conta**).
- Não marque Fotos, Contatos, Mensagens, Arquivos, Áudio nem Saúde: o app não coleta.

### 4. Status de comerciante e Termos de Serviço
- A conta foi declarada como comerciante; este app: **Sim, sou comerciante** (é um serviço da
  empresa, com CNPJ).
- Link dos Termos de Serviço: `https://zgo.zanart.com.br/termos`.

### 5. Configurações da loja (categoria e contato)
- App ou jogo: **App** (já está). Categoria: **Empresas**.
- Tags: escolher as mais próximas de entrega/logística/gestão de equipe que o Console oferecer.
- E-mail de contato (público, obrigatório): uma caixa que alguém lê. O mesmo que for para
  `emailDeSuporte` em `dados-legais.ts`.
- Site: `https://zgo.zanart.com.br/suporte`. Telefone: opcional.
- Marketing externo: pode deixar ligado.

### 6. Página "Detalhes do app" (ainda não criada)

**Nome do app (30):** `ZGo Entregador`  — ou só `ZGo`, se preferir igual ao ícone.

**Descrição breve (80):**
> App do entregador ZGo: receba entregas, siga a rota e registre cada parada.

**Descrição completa (até 4000):**
> O ZGo é o aplicativo dos entregadores das empresas de motofrete e restaurantes que usam o sistema
> ZGo para gerenciar entregas.
>
> Com o app você:
> • abre e encerra o seu turno;
> • recebe as ofertas de entrega e aceita com um toque, com aviso sonoro;
> • vê no mapa a rota, as paradas e o endereço de cada cliente;
> • registra a coleta, a chegada, a entrega e o valor recebido na porta;
> • continua trabalhando sem sinal: as ações ficam guardadas e são enviadas quando a conexão volta;
> • acompanha o histórico das suas entregas.
>
> Localização: durante o turno aberto, o ZGo usa a localização do celular, inclusive com o app em
> segundo plano ou a tela apagada, para a central e o restaurante acompanharem a entrega e para
> distribuir as corridas por proximidade. Fora do turno, a localização não é coletada.
>
> Acesso: as contas são criadas pela empresa ou restaurante em que você trabalha. Não há cadastro
> aberto no app. Se você é entregador e ainda não tem acesso, fale com a sua empresa.
>
> Você pode excluir a sua conta a qualquer momento em Perfil → Excluir minha conta.
>
> ZGo, por Zanart.

**Imagens exigidas:**

| Item | Formato | Origem |
| --- | --- | --- |
| Ícone | PNG 512×512, até 1 MB | reduzir `assets/icon.png` (1024×1024) |
| Gráfico de recursos | PNG/JPG 1024×500 | criar (logo ZGo sobre fundo `#0A0A0A`) |
| Capturas de celular | 2 a 8, PNG/JPG, 9:16, lado entre 320 e 3840 px | tirar do build `preview` contra a organização de teste: Início com mapa, oferta, rota/parada, histórico, perfil |

Não use dados reais de clientes nas capturas.

## Depois de subir a primeira build (.aab)

O Console abre mais duas declarações em *Conteúdo do app*, por causa das permissões:

- **Permissões de localização (segundo plano):** recurso principal "rastrear o entregador durante
  o turno"; justificativa e texto da divulgação no [README](README.md#google-play-localização-em-segundo-plano);
  **vídeo** (até 30 s, link do YouTube não listado) mostrando: login → Iniciar turno → aviso de
  localização → pedido de permissão "Permitir o tempo todo" → notificação fixa "Turno aberto" →
  app em segundo plano.
- **Serviços em primeiro plano:** tipo **Localização**; o mesmo vídeo serve.

Caminho de lançamento: começar pelo **teste interno** (sem revisão) para validar a build de
produção, depois **produção**. Por ser conta de organização, não há exigência de teste fechado com
12 testadores.
