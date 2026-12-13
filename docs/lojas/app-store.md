# App Store: caminho mais curto para publicar o ZGo no iPhone

Escrito em 10/12/2026. Complementa o [README](README.md) desta pasta (rótulos de privacidade, notas
para a revisão, checklist) e o [google-play.md](google-play.md), que já está em revisão.

## O caminho: EAS do Windows, sem Mac

O EAS compila o iOS na nuvem e o `--auto-submit` manda a build direto para o App Store Connect.
Ele mesmo cria o certificado de distribuição, o perfil de provisionamento, a chave de push (APNs) e
o registro do app no App Store Connect, e liga no App ID as capacidades do `app.config.js`
(notificação *time-sensitive* e localização em segundo plano). Não precisa de Mac nem de Xcode.

O que já está pronto no código para a Apple:

| Exigência | Onde |
| --- | --- |
| Identificador `tec.zanart.zgo`, versão 1.2.0, só iPhone (`supportsTablet: false`) | `app.config.js` |
| Textos de permissão de localização e modo de segundo plano `location` | plugin `expo-location` no `app.config.js` |
| Privacy Manifest (UserDefaults) e entitlement *time-sensitive* | `app.config.js` |
| Isenção de criptografia (`ITSAppUsesNonExemptEncryption = false`): a build não para na pergunta de exportação | `app.config.js` (`ios.config.usesNonExemptEncryption`) |
| Exclusão de conta dentro do app (diretriz 5.1.1(v)) | `src/app/(app)/excluir-conta.tsx` |
| Capturas 1290×2796 (iPhone 6,7"/6,9"; o App Store Connect reduz para os outros tamanhos) | `app-store/capturas/` (geradas por `google-play/montar-capturas.py app-store`) |
| Push no iOS: sai pelo Expo com a chave APNs que o EAS cria (não usa Firebase) | — |

## Passo 1: conta Apple Developer (o que mais demora)

US$ 99/ano em https://developer.apple.com/programs/enroll/, com o Apple ID que vai ser o dono e
verificação em duas etapas ligada.

| Tipo | Prazo típico | Nome do vendedor na loja | Exige |
| --- | --- | --- | --- |
| **Pessoa física** | 1–2 dias | Nome da pessoa | Documento e cartão |
| **Organização** | 1–2 semanas | Razão social | Número D-U-N-S (gratuito, pedido pela própria Apple), site da empresa, e-mail no domínio |

A Apple não aceita nome fantasia e costuma recusar MEI como organização (o MEI é pessoa física
para ela). Para ir mais rápido: pessoa física agora. Dá para migrar para organização depois pelo
suporte da Apple, sem perder o app.

## Passo 2: build e envio (um comando)

Dentro de `moto-delivery-mobile`, num terminal (o login da Apple pede o código de duas etapas):

```powershell
npx eas-cli@latest build --platform ios --profile production --auto-submit
```

Respostas: entrar com o Apple ID da conta de desenvolvedor; deixar o EAS gerar e guardar tudo
(certificado, perfil, chave de push: "Yes" em todas). Se o nome **ZGo** já existir na App Store, o
envio falha ao criar o app: crie o app à mão no App Store Connect (*Apps → +*, nome "ZGo
Entregador", pacote `tec.zanart.zgo`, SKU `zgo`) e rode o comando de novo.

A build leva de 15 a 40 minutos; depois, o App Store Connect processa por mais 10 a 30 minutos e ela
aparece no **TestFlight**.

## Passo 3: testar pelo TestFlight

App Store Connect → o app → TestFlight → *Teste interno* → adicionar o próprio Apple ID. Instalar o
TestFlight no iPhone e conferir, contra a produção:

- login com a conta de demonstração;
- "Iniciar turno": a explicação, o pedido de localização e o "Sempre";
- chegada da oferta pelo push com a tela bloqueada (som e *time-sensitive*);
- excluir conta com uma conta descartável.

## Passo 4: página da loja (preencher enquanto a build processa)

| Campo | Valor |
| --- | --- |
| Nome / subtítulo | ZGo / "Entregas do seu turno" (até 30 caracteres cada) |
| Categoria | Negócios (principal), Navegação (secundária) |
| Descrição e palavras-chave | as mesmas do Play (`google-play.md`); palavras-chave: `motoboy,entregas,motofrete,rota,turno,entregador` |
| URL de suporte / marketing | `https://zgo.zanart.com.br/suporte` |
| Política de privacidade | `https://zgo.zanart.com.br/privacidade` |
| Capturas (iPhone 6,9") | as 5 de `app-store/capturas/` |
| Classificação etária | questionário com "Não" em tudo → 4+ |
| Preço e disponibilidade | Gratuito, Brasil |
| Privacidade do app | a tabela "App Store: Privacidade do app" do README (sem rastreamento) |
| Informações da revisão | a mesma conta de demonstração usada no Play e o texto "App Store: notas para a revisão" do README; contato com telefone |
| Lançamento da versão | "Manualmente" se quiser escolher a hora; "Automaticamente" para entrar assim que aprovar |

Escolher a build no campo *Build* da versão 1.2.0 e **Enviar para revisão**. A revisão leva em
geral de 24 a 48 horas.

## Onde a Apple costuma recusar e a resposta pronta

| Diretriz | Risco | Resposta |
| --- | --- | --- |
| 2.1 (informação) | Revisor não consegue entrar | Conta de demonstração com entregas e turno funcionando na produção |
| 5.1.1 / 2.5.4 (localização "Sempre") | Pedir para explicar o uso em segundo plano | Só com turno aberto; a central e o restaurante acompanham a entrega com a tela apagada. Pode pedir vídeo: o do Play serve |
| 3.2 / 4.2 (app de uso restrito) | "App só para funcionários" | O ZGo atende várias empresas de motofrete (SaaS), as contas vêm por convite. Se insistirem, pedir **distribuição não listada** |

Correções só de JavaScript depois de aprovado vão por `eas update` no canal `production`, sem nova
revisão; mudança nativa ou de versão exige build e revisão novas.
